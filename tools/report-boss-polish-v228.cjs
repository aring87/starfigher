#!/usr/bin/env node
'use strict';
// Turns the two private browser audits (v227 before, current after) into the
// markdown tables used by BOSS_POLISH_AUDIT.md. Read-only; prints to the console.
//   node tools/report-boss-polish-v228.cjs
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'artifacts', name), 'utf8'));
const before = read('boss-polish-v228-browser-before.json'), after = read('boss-polish-v228-browser-after.json');
const names = {
  mini: ['Scrapper', 'Smelter', 'Hound', 'Splinter', 'Briar', 'Gullet', 'Static', 'Torch', 'Slingshot', 'Blackout'],
  main: ['Redlash (Bloodstar art)', 'Splitjaw (Twin Maw art)', 'Spindle (Helix Crown art)', 'Razorgill (Rift Wraith art)', 'Thornwheel (Iron Bloom art)', 'Undertow (Void Leviathan art)', 'Shatterwing (Prism Warden art)', 'Deathknell (Gravebell art)', 'Sunfang (Solar Hydra art)', 'Conductor (Omega Heart art)'],
  epic: ['Requiem (Null Cathedral)', 'Blight (Miasma Throne)'],
};
const rows = [];
for (const key of Object.keys(after.pops)) {
  const [family, index, phase] = key.split('-'), i = Number(index), p = phase.slice(1);
  const b = before.pops[key], a = after.pops[key], pa = after.pieces[key], pb = before.pieces[key];
  const worstSingle = Math.max(...pa.single.map(s => s[1]), pa.all[1]);
  const worstSingleBefore = Math.max(...pb.single.map(s => s[1]), pb.all[1]);
  rows.push(`| ${family === 'mini' ? 'Elite' : family === 'main' ? 'Apex' : 'Secret'} · ${names[family][i]} | ${p} | ${b.maxCentroid.toFixed(1)} → ${a.maxCentroid.toFixed(1)} | ${b.p95.toFixed(1)} → ${a.p95.toFixed(1)} | ${pb.intact[0]}–${pb.intact[1]} → ${pa.intact[0]}–${pa.intact[1]} | ${worstSingleBefore} → ${worstSingle} |`);
}
console.log('| Encounter | Phase | Biggest one-frame jump of the drawn body (px) | Typical big jump, 95th percentile (px) | Separate pieces, intact (min–max over time) | Most separate pieces with any part(s) broken |');
console.log('| --- | --- | --- | --- | --- | --- |');
console.log(rows.join('\n'));
console.log(`\nbefore: v227 game.js ${before.sourceSha256.slice(0, 12)}; after: ${after.sourceSha256.slice(0, 12)}`);
