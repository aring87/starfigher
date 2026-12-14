#!/usr/bin/env node
'use strict';
// Builds the v3 Bloodstar tentacle removal masks.
//
// The v2 masks (tools/build_bloodstar_weakpoint_atlases.py) hug the body of each claw, with two visible faults:
//   1. the game stores masks at half the sprite's resolution and blows them back up, so their soft edge leaves a thin
//      ghost outline of the claw behind;
//   2. the thin tip of a claw was not in the mask at all and was left floating where the claw used to be.
// For every phase, pose and tentacle this (a) grows the mask by DILATE pixels, but never into the solid body (pixels
// deeper than PROTECT pixels inside the sprite once every claw is gone), which covers the soft edge, then (b) finds the
// pieces of the sprite that become disconnected from the hull and adds them, plus a one-pixel fringe. Loose pieces that were
// already separate in the art but sit within NEAR pixels of a claw (its drawn tip) go with that claw. A final pass tries
// every combination of destroyed tentacles and fixes any piece that only becomes disconnected by a combination.
//
//   node tools/build-bloodstar-masks.cjs            writes assets/bosses/weakpoint-atlases/*-remove-mask-v3.png
//   node tools/build-bloodstar-masks.cjs --check    verifies the committed v3 masks and writes nothing
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const dir = 'assets/bosses/weakpoint-atlases';
const THRESHOLD = 8, TENTACLES = 6, PHASES = [1, 2], POSES = 4, DILATE = 6, PROTECT = 4, NEAR = 14, MIN_PIECE = 12;
const atlasPath = phase => `assets/bosses/boss-01-bloodstar-phase${phase}-4frame-alpha-v4.png`;
const maskPath = (phase, k, version) => `${dir}/bloodstar-phase${phase}-tentacle${k + 1}-remove-mask-${version}.png`;

// ---- PNG (8-bit RGBA, not interlaced) ----
function crc32(data) { let c = 0xffffffff; for (const byte of data) { c ^= byte; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const name = Buffer.from(type), length = Buffer.alloc(4), crc = Buffer.alloc(4); length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([name, data]))); return Buffer.concat([length, name, data, crc]); }
function writePng(file, width, height, rgba) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const rows = Buffer.alloc(height * (width * 4 + 1)); for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(rows, y * (width * 4 + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
function readPng(file) {
  const data = fs.readFileSync(path.join(root, file)); let pos = 8, width = 0, height = 0; const idat = [];
  while (pos < data.length) { const length = data.readUInt32BE(pos), type = data.toString('latin1', pos + 4, pos + 8), body = data.subarray(pos + 8, pos + 8 + length); if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) throw new Error(file + ': need 8-bit RGBA, not interlaced'); } else if (type === 'IDAT') idat.push(body); pos += length + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = width * 4, out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= 4 && y ? out[(y - 1) * stride + x - 4] : 0;
      let v = line[x]; if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1; else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 255;
    }
  }
  return { width, height, rgba: new Uint8Array(out.buffer, out.byteOffset, out.length) };
}

// ---- connected components (8-neighbour) of alpha > threshold ----
function components(alpha, w, h, threshold = THRESHOLD) {
  const label = new Int32Array(w * h).fill(-1), sizes = [], queue = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (label[s] >= 0 || alpha[s] <= threshold) continue;
    let head = 0, tail = 0; queue[tail++] = s; label[s] = sizes.length; let n = 0;
    while (head < tail) {
      const p = queue[head++]; n++; const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const q = ny * w + nx; if (label[q] < 0 && alpha[q] > threshold) { label[q] = sizes.length; queue[tail++] = q; } }
    }
    sizes.push(n);
  }
  return { label, sizes, main: sizes.indexOf(Math.max(...sizes)) };
}
function slide(src, w, h, r, wantMax) { // running max (dilate) or min (erode) over a (2r+1) window, rows then columns
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), pick = wantMax ? (a, b) => (b > a ? b : a) : (a, b) => (b < a ? b : a), edge = wantMax ? 0 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = wantMax ? 0 : 1; for (let d = -r; d <= r; d++) { const nx = x + d, a = nx < 0 || nx >= w ? edge : src[y * w + nx]; v = pick(v, a); } tmp[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = wantMax ? 0 : 1; for (let d = -r; d <= r; d++) { const ny = y + d, a = ny < 0 || ny >= h ? edge : tmp[ny * w + x]; v = pick(v, a); } out[y * w + x] = v; }
  return out;
}
const dilateSquare = (a, w, h, r) => slide(a, w, h, r, true), erodeSquare = (a, w, h, r) => slide(a, w, h, r, false);
const without = (alpha, masks) => { const out = alpha.slice(); for (const m of masks) for (let i = 0; i < out.length; i++) if (m[i]) out[i] = 0; return out; };

// Pieces that were part of the hull in the intact sprite and are cut off from it once `masks` are removed.
function newlyOrphaned(S, intact, masks, w, h) {
  const comp = components(without(S, masks), w, h), orphan = new Uint8Array(w * h); let count = 0, pixels = 0;
  const attached = new Set(); for (let i = 0; i < S.length; i++) if (comp.label[i] >= 0 && comp.label[i] !== comp.main && intact.label[i] === intact.main) attached.add(comp.label[i]);
  for (let i = 0; i < S.length; i++) if (comp.label[i] >= 0 && attached.has(comp.label[i])) { orphan[i] = 1; pixels++; }
  count = attached.size; return { orphan, count, pixels, hull: comp };
}
// Pieces that were already separate from the hull in the art, at least MIN_PIECE pixels, touching the NEAR-pixel zone around `mask`.
function loosePieces(intact, mask, w, h) {
  const zone = dilateSquare(mask, w, h, NEAR), hit = new Set(); for (let i = 0; i < zone.length; i++) if (zone[i] && intact.label[i] >= 0 && intact.label[i] !== intact.main && intact.sizes[intact.label[i]] >= MIN_PIECE) hit.add(intact.label[i]);
  const out = new Uint8Array(w * h); for (let i = 0; i < out.length; i++) if (intact.label[i] >= 0 && hit.has(intact.label[i])) out[i] = 1; return out;
}
function fringe(orphan, S, hullLabel, hull, w, h) { // one pixel around each orphan piece, never into the hull
  const out = orphan.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (!orphan[p]) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const q = ny * w + nx; if (S[q] > 0 && hull.label[q] !== hullLabel) out[q] = 1; } }
  return out;
}

// The solid body: opaque pixels more than PROTECT pixels from anything transparent once every v2 claw mask is applied.
function protectedBody(frame, w, h) {
  const all = new Uint8Array(w * h); for (let i = 0; i < all.length; i++) { let kept = frame.S[i] > THRESHOLD ? 1 : 0; for (const m of frame.M) if (m[i]) kept = 0; all[i] = kept; }
  return erodeSquare(all, w, h, PROTECT);
}
function load(phase) {
  const atlas = readPng(atlasPath(phase)), masks = Array.from({ length: TENTACLES }, (_, k) => readPng(maskPath(phase, k, 'v2')));
  const w = atlas.width / 2, h = atlas.height / 2, frames = [];
  for (let frame = 0; frame < POSES; frame++) {
    const ox = (frame % 2) * w, oy = Math.floor(frame / 2) * h, plane = img => { const a = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = img.rgba[((oy + y) * img.width + ox + x) * 4 + 3]; return a; };
    const S = plane(atlas), M = masks.map(m => { const a = plane(m); return a.map(v => (v > 0 ? 1 : 0)); });
    frames.push({ S, M, intact: components(S, w, h) });
  }
  return { atlas, masks, w, h, frames };
}

// Returns the extended masks (per frame, per tentacle) and a report.
function extend(data) {
  const { w, h } = data, report = { frames: [], combinations: 0, fixes: 0 }, out = [];
  data.frames.forEach((f, frameIndex) => {
    const protect = protectedBody(f, w, h);
    const base = f.M.map(m => { const grown = dilateSquare(m, w, h, DILATE), loose = loosePieces(f.intact, grown, w, h); return grown.map((v, i) => ((v && (m[i] || !protect[i])) || loose[i] ? 1 : 0)); });
    const extra = base.map((m, k) => { const o = newlyOrphaned(f.S, f.intact, [m], w, h); return { ...o, mask: fringe(o.orphan, f.S, o.hull.main, o.hull, w, h) }; });
    const M2 = base.map((m, k) => m.map((v, i) => (v || extra[k].mask[i] ? 1 : 0)));
    const single = extra.map(e => ({ pieces: e.count, pixels: e.pixels }));
    // Combinations: a piece may only be cut off when two tentacles are gone together.
    let fixes = 0;
    for (let round = 0; round < 6; round++) {
      let changed = false;
      for (let bits = 1; bits < (1 << TENTACLES); bits++) {
        const members = []; for (let k = 0; k < TENTACLES; k++) if (bits & (1 << k)) members.push(k);
        const o = newlyOrphaned(f.S, f.intact, members.map(k => M2[k]), w, h); if (!o.count) continue;
        // give the stray piece to the member whose mask lies closest to it
        const px = []; for (let i = 0; i < o.orphan.length; i++) if (o.orphan[i]) px.push(i);
        let best = members[0], bestD = Infinity;
        for (const k of members) { let d = Infinity; for (const i of px.slice(0, 400)) { const x = i % w, y = (i / w) | 0; for (let r = 1; r < 40 && d > r; r++) { let hit = false; for (let dy = -r; dy <= r && !hit; dy++) for (let dx = -r; dx <= r && !hit; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && M2[k][ny * w + nx]) hit = true; } if (hit) d = Math.min(d, r); } } if (d < bestD) { bestD = d; best = k; } }
        const add = fringe(o.orphan, f.S, o.hull.main, o.hull, w, h); for (let i = 0; i < add.length; i++) if (add[i]) M2[best][i] = 1; fixes++; changed = true;
      }
      if (!changed) break;
    }
    out.push(M2); report.frames.push({ frame: frameIndex, single, added: M2.map((m, k) => m.reduce((n, v, i) => n + (v && !f.M[k][i] ? 1 : 0), 0)) }); report.fixes += fixes;
  });
  return { masks: out, report };
}

// Every combination of destroyed tentacles must leave the hull intact and nothing floating.
function verify(data, masks3) {
  const { w, h } = data, problems = []; let checked = 0;
  data.frames.forEach((f, frameIndex) => {
    for (let bits = 1; bits < (1 << TENTACLES); bits++) {
      const members = []; for (let k = 0; k < TENTACLES; k++) if (bits & (1 << k)) members.push(k);
      const o = newlyOrphaned(f.S, f.intact, members.map(k => masks3[frameIndex][k]), w, h);
      checked++;
      if (o.count) problems.push(`frame ${frameIndex} tentacles ${members.map(k => k + 1)}: ${o.count} piece(s), ${o.pixels} px still floating`);
      const after = components(without(f.S, members.map(k => masks3[frameIndex][k])), w, h), zone = dilateSquare(members.reduce((u, k) => u.map((v, i) => (v || f.M[k][i] ? 1 : 0)), new Uint8Array(w * h)), w, h, NEAR - DILATE);
      const left = new Set(); for (let i = 0; i < zone.length; i++) if (zone[i] && after.label[i] >= 0 && after.label[i] !== after.main && after.sizes[after.label[i]] >= MIN_PIECE) left.add(after.label[i]);
      if (left.size) problems.push(`frame ${frameIndex} tentacles ${members.map(k => k + 1)}: ${left.size} loose piece(s) left beside a removed claw`);
    }
    const protect = protectedBody(f, w, h);
    for (let k = 0; k < TENTACLES; k++) {
      let dropped = 0, intoBody = 0, growth = 0;
      for (let i = 0; i < w * h; i++) { if (f.M[k][i] && !masks3[frameIndex][k][i]) dropped++; if (masks3[frameIndex][k][i] && !f.M[k][i]) { growth++; if (protect[i]) intoBody++; } }
      if (dropped) problems.push(`frame ${frameIndex} tentacle ${k + 1}: v3 dropped ${dropped} v2 pixel(s)`);
      if (intoBody > 150) problems.push(`frame ${frameIndex} tentacle ${k + 1}: v3 cuts ${intoBody} px into the solid body`); // a few px are thick claw chunks that were cut off from the hull
      if (growth > 14000) problems.push(`frame ${frameIndex} tentacle ${k + 1}: v3 grew by ${growth} px, more than a claw's margin`);
    }
  });
  return { problems, checked };
}

function readV3(phase, data) { // the committed v3 masks as 0/1 planes
  const frames = Array.from({ length: POSES }, () => []);
  for (let k = 0; k < TENTACLES; k++) { const img = readPng(maskPath(phase, k, 'v3')); for (let frame = 0; frame < POSES; frame++) { const ox = (frame % 2) * data.w, oy = Math.floor(frame / 2) * data.h, a = new Uint8Array(data.w * data.h); for (let y = 0; y < data.h; y++) for (let x = 0; x < data.w; x++) a[y * data.w + x] = img.rgba[((oy + y) * img.width + ox + x) * 4 + 3] > 0 ? 1 : 0; frames[frame][k] = a; } }
  return frames;
}

function main() {
  const check = process.argv.includes('--check'); let bad = 0;
  for (const phase of PHASES) {
    const data = load(phase);
    if (check) { const result = verify(data, readV3(phase, data)); console.log(`phase ${phase}: ${result.checked} combinations checked, ${result.problems.length} problems`); result.problems.slice(0, 10).forEach(p => console.log('  ' + p)); bad += result.problems.length; continue; }
    const { masks, report } = extend(data), result = verify(data, masks);
    console.log(`phase ${phase}: pixels added per frame and tentacle`, JSON.stringify(report.frames.map(f => f.added)), `combination fixes ${report.fixes}; verify ${result.checked} combinations, ${result.problems.length} problems`);
    bad += result.problems.length;
    // Write each tentacle's atlas: same colour as the v2 mask, alpha 255 where the new mask covers.
    for (let k = 0; k < TENTACLES; k++) {
      const v2 = data.masks[k], rgba = new Uint8Array(v2.width * v2.height * 4); let colour = [255, 255, 255];
      for (let i = 0; i < v2.rgba.length; i += 4) if (v2.rgba[i + 3] > 0) { colour = [v2.rgba[i], v2.rgba[i + 1], v2.rgba[i + 2]]; break; }
      for (let frame = 0; frame < POSES; frame++) { const ox = (frame % 2) * data.w, oy = Math.floor(frame / 2) * data.h; for (let y = 0; y < data.h; y++) for (let x = 0; x < data.w; x++) if (masks[frame][k][y * data.w + x]) { const q = ((oy + y) * v2.width + ox + x) * 4; rgba[q] = colour[0]; rgba[q + 1] = colour[1]; rgba[q + 2] = colour[2]; rgba[q + 3] = 255; } }
      writePng(path.join(root, maskPath(phase, k, 'v3')), v2.width, v2.height, rgba);
    }
  }
  process.exit(bad ? 1 : 0);
}
module.exports = { readPng, writePng, components, newlyOrphaned, load, readV3, verify, constants: { THRESHOLD, TENTACLES, PHASES, POSES, maskPath, atlasPath } };
if (require.main === module) main();
