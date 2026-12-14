#!/usr/bin/env node
'use strict';
// Tests for the v175 "torn edge" destroyed-boss art (see BOSS_DESTRUCTION_AUDIT.md). When every part of the Prism Warden,
// the Iron Bloom or the two hydra atlases (Solar Hydra and the Miasma Throne) is gone, the hull that is left must not have
// a ruler-straight cut, a joint cap must sit on the visible hull, and a destroyed socket must fade out instead of being a
// hard-cornered tile. Works on the real prepared atlases and the game source; nothing is drawn.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { readPng } = require('./build-bloodstar-masks.cjs');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets/destruction/manifest.json'), 'utf8'));
const results = [];
function check(name, fn) { try { const details = fn(); results.push({ name, passed: true, details }); console.log('PASS ' + name); } catch (error) { results.push({ name, passed: false }); console.error('FAIL ' + name + '\n' + error.stack); } }

const source = key => { const file = Object.keys(manifest.sources).find(name => name.includes(key)); assert.ok(file, 'manifest has ' + key); return manifest.sources[file]; };
const solid = (png, x, y) => png.rgba[(y * png.width + x) * 4 + 3] > 40;
function longestRun(values) { let best = 0, run = 1; for (let i = 1; i < values.length; i++) { run = values[i] !== null && values[i] === values[i - 1] ? run + 1 : 1; if (run > best) best = run; } return best; }
// Longest stretch of the outline that lies on exactly one row (horizontal) or one column (vertical), over every pose.
function straightestEdges(entry) {
  const png = readPng(entry.core); let horizontal = 0, vertical = 0;
  for (let tile = 0; tile < entry.cols * entry.rows; tile++) {
    const col = tile % entry.cols, row = Math.floor(tile / entry.cols), ox = Math.round(col * entry.cellW), oy = Math.round(row * entry.cellH), W = Math.round((col + 1) * entry.cellW) - ox, H = Math.round((row + 1) * entry.cellH) - oy;
    const top = [], bottom = [], left = [], right = [];
    for (let x = 0; x < W; x++) { let a = null, b = null; for (let y = 0; y < H; y++) if (solid(png, ox + x, oy + y)) { if (a === null) a = y; b = y; } top.push(a); bottom.push(b); }
    for (let y = 0; y < H; y++) { let a = null, b = null; for (let x = 0; x < W; x++) if (solid(png, ox + x, oy + y)) { if (a === null) a = x; b = x; } left.push(a); right.push(b); }
    horizontal = Math.max(horizontal, longestRun(top), longestRun(bottom)); vertical = Math.max(vertical, longestRun(left), longestRun(right));
  }
  return { horizontal, vertical };
}

// Limits are the measured results of this build with a little room; the ruler-cut art they replace measured 49 / 27 / 22 px.
const limits = [['prism-warden-phase1-granular', 40, 12], ['prism-warden-phase2-granular', 40, 14], ['iron-bloom-phase1-4frame-alpha-v2', 36, 24], ['iron-bloom-phase2-4frame-alpha-v2', 40, 24], ['solar-hydra-phase1', 28, 16], ['solar-hydra-phase2', 16, 18]];
for (const [key, maxHorizontal, maxVertical] of limits) {
  check(`${key}: the hull left behind has no long ruler-straight edge`, () => {
    const found = straightestEdges(source(key));
    assert.ok(found.horizontal <= maxHorizontal, `a ${found.horizontal} px horizontal straight edge (limit ${maxHorizontal})`);
    assert.ok(found.vertical <= maxVertical, `a ${found.vertical} px vertical straight edge (limit ${maxVertical})`);
    return found;
  });
}

check('Prism Warden: every broken-joint cap sits on the hull, not on a thin sliver beside it', () => {
  let weakest = Infinity;
  // Hull pixels within 10 px of the cap's joint point. Caps that floated beside the hull measured 0 to 16 here; every cap now
  // measures at least 32 (a cap on the very edge of the hull sees about half of the 314-pixel circle at most).
  for (const key of ['prism-warden-phase1-granular', 'prism-warden-phase2-granular', 'prism-warden-phase1-inbetweens', 'prism-warden-phase2-inbetweens']) {
    const entry = source(key), png = readPng(entry.core);
    for (const part of entry.parts) part.capFrames.forEach((joint, tile) => {
      if (!joint) return;
      const ox = Math.round((tile % entry.cols) * entry.cellW), oy = Math.round(Math.floor(tile / entry.cols) * entry.cellH); let count = 0;
      for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const x = Math.round(ox + joint.x + dx), y = Math.round(oy + joint.y + dy); if (dx * dx + dy * dy <= 100 && x >= 0 && y >= 0 && x < png.width && y < png.height && solid(png, x, y)) count++; }
      weakest = Math.min(weakest, count);
      assert.ok(count >= 25, `${key} ${part.id} pose ${tile}: only ${count} hull pixels around its cap`);
    });
  }
  return { weakestCapSupport: weakest };
});

check('the part sprites and the hull still partition the original art exactly (no pixel lost or doubled)', () => {
  const { spawnSync } = require('node:child_process');
  const run = spawnSync(process.execPath, [path.join(__dirname, 'verify-destruction-sprites.cjs')], { encoding: 'utf8', timeout: 240000 });
  assert.equal(run.status, 0, run.stdout.slice(-600) + run.stderr.slice(-600));
  assert.match(run.stdout, /PASS exclusive source partition/);
});

check('a destroyed weak-point socket fades out in a soft round edge instead of stamping a dark rectangle', () => {
  const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8'), at = game.indexOf('function drawAnatomicalSocketSample');
  assert.ok(at > 0); const body = game.slice(at, game.indexOf('const boundedMaterialSamples', at));
  assert.match(body, /if\(destroyed\)\{const scorch=c\.createRadialGradient/, 'the destroyed branch builds a radial fade');
  assert.match(body, /globalCompositeOperation='destination-in'[^;]*;c\.globalAlpha=1;c\.fillStyle=scorch/, 'the fade is applied to the socket sample itself');
  assert.ok(body.indexOf('scorch') < body.indexOf('target.save()'), 'the fade is applied before the sample is drawn on the boss');
  assert.match(body, /if\(destroyed\)target\.filter='brightness\(\.2\)'/, 'the destroyed socket is still darkened');
});

const failed = results.filter(r => !r.passed).length;
console.log(`${results.length - failed} torn-edge checks passed, ${failed} failed`);
console.log('Scope: the prepared atlases and the game source. How the destroyed bosses look in play still needs a person looking at them (see docs/boss-audit/).');
process.exit(failed ? 1 : 0);
