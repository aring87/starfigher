#!/usr/bin/env node
'use strict';
// How far does each weak point jump, relative to its boss body, in one 120 Hz simulation step?
//
// Weak points are authored per art pose, so when a boss flips to its next pose they move with the
// art. A few big jumps are the pose changes; a boss whose weak points snap far (tens of pixels)
// several times a second is hard to aim at. This is a measuring tool only: it changes nothing and
// is not part of the pass/fail suites. It was written for the v228 boss polish audit
// (BOSS_POLISH_AUDIT.md, "Weak points that snap with the art").
//
//   node tools/audit-boss-weakpoints.cjs                      table for every encounter and phase
//   node tools/audit-boss-weakpoints.cjs --detail=main:7:2    every jump over 15 px for one encounter
//   node tools/audit-boss-weakpoints.cjs --detail=main:7:2 --threshold=10 --seconds=20
//
// family:index:phase  where family is mini (0-9), main (0-9: Redlash, Splitjaw, Spindle, Razorgill,
// Thornwheel, Undertow, Shatterwing, Deathknell, Sunfang, Conductor) or epic (0 Requiem, 1 Blight).
// The numbers include genuine body motion (for example Thornwheel's spin moves its weak points
// around the body), so read the 99th percentile and the step count next to the maximum.
// Secret-boss phases 3 and 4 need their rituals driven and are not measured here.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(__dirname, '..');
const harnessFile = path.join(__dirname, 'verify-game.cjs');
const arg = name => { const hit = process.argv.find(a => a.startsWith('--' + name + '=')); return hit ? hit.slice(name.length + 3) : null; };
const SECONDS = +(arg('seconds') || 15), THRESHOLD = +(arg('threshold') || 15), DETAIL = arg('detail');
const DT = 1 / 120;
const MAIN = ['Redlash', 'Splitjaw', 'Spindle', 'Razorgill', 'Thornwheel', 'Undertow', 'Shatterwing', 'Deathknell', 'Sunfang', 'Conductor'];
const EPIC = ['Requiem', 'Blight'];

let support = fs.readFileSync(harnessFile, 'utf8');
support = support.slice(0, support.indexOf('\ntest('));
support = support.replace('globalThis.__gameTest = {', 'globalThis.__gameTest = {lateBossMaterialFrame,');
const isolated = new Module(harnessFile, module);
isolated.filename = harnessFile; isolated.paths = Module._nodeModulePaths(__dirname);
isolated._compile(support + '\nmodule.exports={createGame};', harnessFile);
const { createGame } = isolated.exports;

function boot() {
  let seed = 87503;
  return createGame({ ruleset: 'streamlined-v1', prepare(sandbox) {
    const math = Object.create(Math); math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    sandbox.Math = math; sandbox.Date = class extends Date { static now() { return 1800000000000; } };
  } });
}

// Run one encounter-phase; report every weak-point offset change per step (onJump) and the summary.
function run(family, index, phase, onJump) {
  const g = boot(), a = g.api;
  if (family === 'mini') a.startMiniBossLab(index); else if (family === 'epic') a.startEpicBossLab(index); else a.startBossLab(index);
  a.player.inv = 1e9; a.player.hp = a.player.maxHp = 999;
  const live = () => family === 'mini' ? a.miniBoss : a.boss;
  let e = live(); if (!e) return null;
  if (family === 'main' && phase === 2) e.hp = e.max * .5;
  let previous = null, previousFrame = null, max = 0, over = 0, total = 0, at = 0; const jumps = [];
  for (let step = 0; step < SECONDS * 120; step++) {
    const t = step * DT;
    a.player.x = 140 + 40 * Math.sin(t * .7); a.player.y = 270 + 150 * Math.sin(t * .9 + .5); a.player.inv = 1e9;
    if (a.state === 'playing') a.update(DT);
    e = live(); if (!e || e.hidden || e.intro > 0 || (family !== 'mini' && e.phase !== phase)) { previous = null; continue; }
    const offsets = a.activeWeakNodes(e).map(n => { const w = a.worldWeakNode(e, n); return [w.x - e.x, w.y - e.y]; });
    let frame = null; try { if (e.kind === 'boss' && (e.epic || e.type >= 5)) frame = a.lateBossMaterialFrame(e).frame; } catch (error) { /* not a late boss */ }
    if (previous && previous.length === offsets.length) offsets.forEach((o, k) => {
      const d = Math.hypot(o[0] - previous[k][0], o[1] - previous[k][1]); total++; jumps.push(d);
      if (d > max) { max = d; at = step; } if (d > 6) over++;
      if (onJump && d > THRESHOLD) onJump({ step, k, d, from: previous[k], to: o, frame: previousFrame, next: frame });
    });
    previous = offsets; previousFrame = frame;
  }
  jumps.sort((x, y) => x - y);
  return { samples: total, max, p99: jumps.length ? jumps[Math.floor(jumps.length * .99)] : 0, over6: over, at: at / 120 };
}

if (DETAIL) {
  const [family, index, phase] = DETAIL.split(':'); const names = family === 'main' ? MAIN : family === 'epic' ? EPIC : [];
  console.log(`${names[+index] || family + ' ' + index} phase ${phase}: jumps over ${THRESHOLD} px (frame = authored art pose)`);
  const summary = run(family, +index, +phase, j => console.log(`t ${(j.step / 120).toFixed(2)}s  weak point ${j.k}  ${j.d.toFixed(1)} px  (${j.from.map(v => v.toFixed(0))}) -> (${j.to.map(v => v.toFixed(0))})  pose ${j.frame ?? '-'} -> ${j.next ?? '-'}`));
  console.log(summary ? `max ${summary.max.toFixed(1)} px, 99th percentile ${summary.p99.toFixed(1)} px, ${summary.over6} of ${summary.samples} weak-point steps over 6 px` : 'encounter not available');
} else {
  const rows = [];
  for (const [family, count, phases] of [['mini', 10, 1], ['main', 10, 2], ['epic', 2, 2]]) {
    for (let index = 0; index < count; index++) for (let phase = 1; phase <= phases; phase++) {
      const r = run(family, index, phase); if (!r || !r.samples) continue;
      rows.push({ name: (family === 'main' ? MAIN[index] : family === 'epic' ? EPIC[index] : 'Elite ' + index) + ' phase ' + phase, ...r });
    }
  }
  rows.sort((p, q) => q.max - p.max);
  console.log(`Weak-point offset change relative to the body, per 120 Hz step, ${SECONDS} s of play per encounter (px):`);
  for (const r of rows) console.log(`${r.name.padEnd(20)} max ${r.max.toFixed(1).padStart(5)}  p99 ${r.p99.toFixed(1).padStart(5)}  steps over 6 px: ${String(r.over6).padStart(4)} of ${r.samples}  (worst at ${r.at.toFixed(1)} s)`);
}
