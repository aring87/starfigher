#!/usr/bin/env node
'use strict';
// Tests for the v3 Bloodstar tentacle removal masks (see tools/build-bloodstar-masks.cjs for why they exist).
// Works on the real art and masks in the repository; nothing is drawn. The expensive part (every combination of
// destroyed tentacles) is sampled here (single claws, every pair, all but one, all six); the build tool checks all 63.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const lib = require('./build-bloodstar-masks.cjs');
const { TENTACLES, PHASES, POSES, maskPath } = lib.constants;
const results = [];
function check(name, fn) { try { const details = fn(); results.push({ name, passed: true, details }); console.log('PASS ' + name); } catch (error) { results.push({ name, passed: false }); console.error('FAIL ' + name + '\n' + error.stack); } }

check('the game loads native v4 masks and matching v4 fragments for both phases', () => {
  const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  for (const phase of PHASES) assert.ok(source.includes(`bloodstar-phase${phase}-tentacle\${index+1}-remove-mask-v4.png`), `phase ${phase} uses v4`);
  assert.ok(!/remove-mask-v[23]/.test(source), 'No earlier mask is referenced any more');
  assert.match(source, /tentacle\$\{index\+1\}-fragment-v4\.png/, 'The falling claws use matching complete native art');
  for (const phase of PHASES) for (let k = 0; k < TENTACLES; k++) assert.ok(fs.existsSync(path.join(root, maskPath(phase, k, 'v4'))), `phase ${phase} tentacle ${k + 1} v4 mask exists`);
});

for (const phase of PHASES) {
  const data = lib.load(phase), v3 = lib.readV3(phase, data);
  check(`phase ${phase}: every v2 pixel is still removed, the masks are wider than before, and none cuts deep into the body`, () => {
    let minGrowth = Infinity;
    data.frames.forEach((f, frame) => f.M.forEach((m, k) => { let dropped = 0, growth = 0; for (let i = 0; i < m.length; i++) { if (m[i] && !v3[frame][k][i]) dropped++; if (v3[frame][k][i] && !m[i]) growth++; } assert.equal(dropped, 0, `frame ${frame} tentacle ${k + 1} lost v2 pixels`); minGrowth = Math.min(minGrowth, growth); }));
    assert.ok(minGrowth >= 800, `Each mask grows by at least a claw's margin (smallest growth ${minGrowth} px): that margin is what removes the ghost outline left by the half-resolution mask`);
    const full = lib.verify(data, v3); assert.deepEqual(full.problems.filter(p => /dropped|solid body|grew by/.test(p)), []);
    return { minGrowth };
  });
  check(`phase ${phase}: no piece of claw is left floating after any sampled combination of destroyed tentacles`, () => {
    const { w, h } = data, problems = []; let checked = 0;
    const bitsList = [63]; for (let a = 0; a < TENTACLES; a++) { bitsList.push(1 << a, 63 ^ (1 << a)); for (let b = a + 1; b < TENTACLES; b++) bitsList.push((1 << a) | (1 << b)); }
    data.frames.forEach((f, frame) => {
      for (const bits of bitsList) {
        const members = []; for (let k = 0; k < TENTACLES; k++) if (bits & (1 << k)) members.push(k);
        const o = lib.newlyOrphaned(f.S, f.intact, members.map(k => v3[frame][k]), w, h); checked++;
        if (o.count) problems.push(`frame ${frame} tentacles ${members.map(k => k + 1)}: ${o.count} piece(s), ${o.pixels} px`);
      }
    });
    assert.deepEqual(problems, []); return { checked };
  });
}

check('the build tool agrees: its own check of all 63 combinations in every pose reports no problems', () => {
  const { spawnSync } = require('node:child_process');
  const run = spawnSync(process.execPath, [path.join(__dirname, 'build-bloodstar-masks.cjs'), '--check'], { encoding: 'utf8', timeout: 280000 });
  assert.equal(run.status, 0, run.stdout + run.stderr); assert.match(run.stdout, /phase 1: 252 combinations checked, 0 problems/); assert.match(run.stdout, /phase 2: 252 combinations checked, 0 problems/);
});

check('native v4 ownership, all break combinations and runtime resolutions pass the current verifier',()=>{
  const {spawnSync}=require('node:child_process');
  const run=spawnSync(process.execPath,[path.join(__dirname,'verify-bloodstar-parts-v182.cjs')],{encoding:'utf8',timeout:280000});
  assert.equal(run.status,0,run.stdout+run.stderr);assert.match(run.stdout,/Bloodstar v182 groups passed, 0 failed/);
});

const failed = results.filter(r => !r.passed).length;
console.log(`${results.length - failed} Bloodstar mask checks passed, ${failed} failed`);
console.log('Scope: the mask files against the sprite art. What the destroyed boss looks like on screen still needs a person looking at it.');
process.exit(failed ? 1 : 0);
