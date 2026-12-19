/* Helpers injected into the private boss polish review page (see build-boss-polish-review.py).
 * They run in the browser against window.__polish and the production renderer.
 * Nothing here is shipped with the game. */
(function () {
  'use strict';
  const S = 512;                       // isolated render buffer (logical game pixels)
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Repeatable randomness so before/after runs follow the same boss paths.
  function seed(n) { let s = n >>> 0; Math.random = function () { let t = (s += 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = S;
  const bctx = buffer.getContext('2d', { willReadFrequently: true });
  window.__bpCtx = bctx;               // read by __polish.ev code below

  function paint(family) {
    // Render only the live encounter body, centred, on a transparent buffer.
    const p = window.__polish;
    p.ev(`(()=>{const e=${family === 'mini' ? 'miniBoss' : 'boss'};const pose=enemyRenderPose(e);const saved=ctx;ctx=window.__bpCtx;try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,${S},${S});ctx.translate(${S / 2}-pose.x,${S / 2}-pose.y);ctx.save();applyEnemyPose(e);drawNativeFracturedBody(e,()=>${family === 'mini' ? 'paintMiniBossNativeBody(e)' : 'paintNativeBossBody(e,0)'});if(typeof drawPhaseGhost==='function'&&e.phaseGhost)drawPhaseGhost(e);ctx.restore()}finally{ctx=saved}})()`);
    return bctx.getImageData(0, 0, S, S).data;
  }
  function stats(d) {
    let sw = 0, sx = 0, sy = 0, minx = S, maxx = 0, miny = S, maxy = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = d[(y * S + x) * 4 + 3];
      if (a > 48) { sw += a; sx += x * a; sy += y * a; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    }
    return sw ? { cx: sx / sw - S / 2, cy: sy / sw - S / 2, bx: (minx + maxx) / 2 - S / 2, by: (miny + maxy) / 2 - S / 2, w: maxx - minx, h: maxy - miny, area: sw / 255 } : null;
  }
  function components(d, minArea = 40) {
    const W2 = S / 2, mask = new Uint8Array(W2 * W2);
    for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { const i = ((y * 2) * S + x * 2) * 4 + 3; mask[y * W2 + x] = Math.max(d[i], d[i + 4], d[i + S * 4], d[i + S * 4 + 4]) > 48 ? 1 : 0; }
    const lab = new Int32Array(W2 * W2), sizes = [], stack = []; let n = 0, total = 0;
    for (let i = 0; i < mask.length; i++) {
      total += mask[i];
      if (mask[i] && !lab[i]) {
        n++; let c = 0; stack.push(i); lab[i] = n;
        while (stack.length) {
          const j = stack.pop(); c++; const x = j % W2, y = (j / W2) | 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue; const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= W2 || yy >= W2) continue; const k = yy * W2 + xx;
            if (mask[k] && !lab[k]) { lab[k] = n; stack.push(k); }
          }
        }
        sizes.push(c);
      }
    }
    return { total, big: sizes.filter(s => s >= minArea).sort((a, b) => b - a) };
  }
  async function ready(family) {            // wait until the body textures have loaded
    for (let k = 0; k < 80; k++) { const s = stats(paint(family)); if (s && s.area > 500) return true; await sleep(100); }
    return false;
  }
  // Frame-to-frame jump of the drawn body's alpha centroid, in logical pixels.
  async function pops(family, index, phase, o = {}) {
    seed(o.seed ?? 1); const p = window.__polish; p.launch(family, index, phase); p.step(o.warm ?? .5); await ready(family);
    const dt = o.dt ?? 1 / 60, dur = o.seconds ?? 5, series = [];
    for (let t = 0; t < dur; t += dt) { series.push(stats(paint(family))); p.step(dt); }
    let maxC = 0, maxB = 0, maxA = 0, at = -1; const steps = [];
    for (let i = 1; i < series.length; i++) {
      const a = series[i - 1], b = series[i]; if (!a || !b) continue;
      const dc = Math.hypot(b.cx - a.cx, b.cy - a.cy), db = Math.hypot(b.bx - a.bx, b.by - a.by), da = Math.abs(b.area - a.area) / Math.max(1, a.area);
      steps.push(dc); if (dc > maxC) { maxC = dc; at = i; } if (db > maxB) maxB = db; if (da > maxA) maxA = da;
    }
    steps.sort((a, b) => a - b);
    return { n: series.length, maxCentroid: +maxC.toFixed(2), p95: +(steps[Math.floor(steps.length * .95)] || 0).toFixed(2), median: +(steps[steps.length >> 1] || 0).toFixed(3), maxBBox: +maxB.toFixed(2), maxAreaFrac: +maxA.toFixed(3), at: +(at * dt).toFixed(2) };
  }
  // Separate-piece count over time (attachment check on the drawn silhouette).
  async function attach(family, index, phase, o = {}) {
    const p = window.__polish; p.launch(family, index, phase); p.step(o.warm ?? .4); await ready(family);
    const dt = o.dt ?? .1, dur = o.seconds ?? 6, out = [];
    for (let t = 0; t < dur; t += dt) { const c = components(paint(family), o.minArea || 40); out.push([+(p.frames / 120).toFixed(2), c.big.length, c.total, c.big.slice(0, 6).join('/')]); p.step(dt); }
    return out;
  }
  // A contact sheet of isolated bodies on a labelled grid, shown over the page.
  async function sheet(family, index, phase, o = {}) {
    const p = window.__polish, count = o.count || 8, interval = o.interval || .1, size = o.size || 256, cols = o.cols || 4, zoom = o.zoom || 1;
    p.launch(family, index, phase); p.step(o.warm ?? .4); await ready(family);
    if (o.setup) p.ev(o.setup);
    let c = document.getElementById('polish-sheet');
    if (!c) { c = document.createElement('canvas'); c.id = 'polish-sheet'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#0b1220'; document.body.appendChild(c); }
    const rows = Math.ceil(count / cols); c.width = cols * size; c.height = rows * size;
    const g = c.getContext('2d'); g.fillStyle = '#202c3c'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < count; i++) {
      const d = paint(family), col = i % cols, row = Math.floor(i / cols);
      g.save(); g.beginPath(); g.rect(col * size, row * size, size, size); g.clip(); g.fillStyle = (i % 2 ? '#26354a' : '#202c3c'); g.fillRect(col * size, row * size, size, size);
      const half = size / 2 / zoom; g.drawImage(buffer, S / 2 - half, S / 2 - half, half * 2, half * 2, col * size, row * size, size, size); g.restore();
      g.fillStyle = '#fff'; g.font = '12px monospace'; g.fillText(i + ' t=' + (p.frames / 120).toFixed(3) + ' parts=' + components(d, 40).big.length, col * size + 4, row * size + 13);
      p.step(interval);
    }
    return 'ok';
  }

  // A one-row frame strip as a PNG data URL (for before/after evidence).
  async function strip(family, index, phase, o = {}) {
    seed(o.seed ?? 1);
    const p = window.__polish, count = o.count || 8, interval = o.interval || 1 / 60, size = o.size || 220, zoom = o.zoom || 1;
    p.launch(family, index, phase); p.step(o.warm ?? .4); await ready(family);
    if (o.setup) p.ev(o.setup);
    const c = document.createElement('canvas'); c.width = count * size; c.height = size + 22;
    const g = c.getContext('2d'); g.fillStyle = '#16202e'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < count; i++) {
      paint(family); g.save(); g.beginPath(); g.rect(i * size, 22, size, size); g.clip(); g.fillStyle = i % 2 ? '#26354a' : '#202c3c'; g.fillRect(i * size, 22, size, size);
      const half = size / 2 / zoom; g.drawImage(buffer, S / 2 - half, S / 2 - half, half * 2, half * 2, i * size, 22, size, size); g.restore();
      g.fillStyle = '#cfe6ff'; g.font = '12px monospace'; g.fillText((o.label || '') + ' +' + Math.round(i * interval * 1000) + ' ms', i * size + 4, 15);
      p.step(interval);
    }
    return c.toDataURL('image/png');
  }
  async function save(name, dataUrl) {
    const r = await fetch('http://127.0.0.1:8772/', { method: 'POST', body: JSON.stringify({ name, dataUrl }) });
    return r.text();
  }

  // Whole-roster browser audit: drawn-silhouette jumps (5 s each) and piece counts
  // (intact, each part broken alone, every part broken) for all 22 encounters.
  async function fullAudit(onProgress) {
    const p = window.__polish, out = { game: p.version, sourceSha256: p.hash, pops: {}, pieces: {} };
    const jobs = [];
    for (let i = 0; i < 10; i++) jobs.push(['mini', i, 1]);
    for (let i = 0; i < 10; i++) { jobs.push(['main', i, 1]); jobs.push(['main', i, 2]); }
    for (let i = 0; i < 2; i++) for (let ph = 1; ph <= 4; ph++) jobs.push(['epic', i, ph]);
    for (const [family, index, phase] of jobs) {
      const key = `${family}-${index}-p${phase}`;
      out.pops[key] = await pops(family, index, phase, { seconds: 5 });
      seed(5); p.launch(family, index, phase); p.step(.9); await ready(family);
      const live = family === 'mini' ? 'miniBoss' : 'boss', nodes = p.ev(`activeWeakNodes(${live}).length`);
      const run = async () => { const c = []; for (let t = 0; t < 2.4; t += .1) { c.push(components(paint(family), 40).big.length); p.step(.1); } return [Math.min(...c), Math.max(...c)]; };
      const breakOnly = list => p.ev(`(()=>{const e=${live};activeWeakNodes(e).forEach((n,i)=>{const dead=(${JSON.stringify(list)}).includes(i);n.destroyed=dead;n.hp=dead?0:n.max;n.detached=dead})})()`);
      const piece = { nodes, intact: await run(), single: [], all: null };
      for (let k = 0; k < nodes; k++) { breakOnly([k]); await sleep(40); piece.single.push(await run()); }
      breakOnly(Array.from({ length: nodes }, (_, i) => i)); await sleep(40); piece.all = await run();
      out.pieces[key] = piece;
      onProgress?.(key);
    }
    return out;
  }
  window.__bp = { fullAudit, strip, save, S, seed, sleep, paint, stats, components, ready, pops, attach, sheet };
})();
