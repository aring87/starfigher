#!/usr/bin/env node
'use strict';
// Boss motion recorder (v228 presentation pass). Drives the production game
// loop in the Node harness at a fixed 60 Hz, records where each boss is
// DRAWN every frame (the drawn pose, body layers and weak-point sockets) and
// reports teleports, speed spikes and layer pops. It changes nothing in the
// game and writes only artifacts/boss-motion-audit-v228.json.
//
//   node tools/audit-boss-motion.cjs            -> measure and print a table
//   node tools/audit-boss-motion.cjs --json=path -> also write the raw summary
//
// Units: logical game pixels (the canvas is 960x540 logical) and seconds.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Module = require('node:module');
const root = path.resolve(__dirname, '..');

function loadHarness() {
  const filename = path.join(__dirname, 'verify-game.cjs');
  let harness = fs.readFileSync(filename, 'utf8');
  harness = harness.slice(0, harness.indexOf('\ntest('));
  const isolated = new Module(filename, module);
  isolated.filename = filename;
  isolated.paths = Module._nodeModulePaths(__dirname);
  isolated._compile(harness + '\nmodule.exports={createGame};\n', filename);
  return isolated.exports;
}

// Deterministic Math.random inside the game's own realm so runs are repeatable.
function seedRandom(sandbox, seed) {
  sandbox.__seed = seed >>> 0;
  vm.runInContext(`Math.random=function(){let t=(globalThis.__seed+=0x6D2B79F5)>>>0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}`, sandbox);
}

const DT = 1 / 60;
const FAMILIES = [
  { family: 'mini', count: 10, phases: [1] },
  { family: 'main', count: 10, phases: [1, 2] },
  { family: 'epic', count: 2, phases: [1, 2, 3, 4] },
];

function worldCenter(rec) {
  // Centre of the destination rectangle in world space for a recorded drawImage.
  const [, sx, sy, sw, sh, dx, dy, dw, dh] = rec.args.length >= 9 ? rec.args : [rec.args[0], 0, 0, 0, 0, rec.args[1], rec.args[2], rec.args[3], rec.args[4]];
  const cx = dx + dw / 2, cy = dy + dh / 2, m = rec.matrix;
  return { x: m[0] * cx + m[2] * cy + m[4], y: m[1] * cx + m[3] * cy + m[5], src: [sx, sy, sw, sh], dst: [dx, dy, dw, dh], angle: Math.atan2(m[1], m[0]), sx: Math.hypot(m[0], m[1]), sy: Math.hypot(m[2], m[3]) };
}

function recordScenario(options) {
  const { createGame } = loadHarness();
  const { api, sandbox } = createGame();
  seedRandom(sandbox, options.seed || 1);
  const ctx = api.drawingContext;
  const { family, index, phase, seconds, setup, label } = options;
  if (family === 'mini') api.startMiniBossLab(index);
  else if (family === 'main') api.startBossLab(index);
  else api.startEpicBossLab(index);
  const player = api.player;
  player.inv = 1e9; player.hp = player.maxHp = 999;
  const getEnemy = () => family === 'mini' ? api.miniBoss : api.boss;
  let e = getEnemy();
  if (phase > 1 && family !== 'mini') { setup?.(api, e, phase); }
  const frames = [];
  const total = Math.ceil(seconds / DT);
  let prev = null;
  for (let f = 0; f < total; f++) {
    // The fighter weaves slowly so tracking attacks and lunges follow a moving target.
    const t = f * DT;
    player.x = 140 + 40 * Math.sin(t * .7);
    player.y = 270 + 150 * Math.sin(t * .9 + .5);
    player.inv = 1e9;
    options.beforeFrame?.(api, getEnemy(), f, t);
    if (api.state === 'playing') api.update(DT);
    e = getEnemy();
    if (!e) { frames.push({ f, gone: true }); break; }
    const pose = api.renderPose(e);
    const nodes = api.activeWeakNodes(e).map(n => { const w = api.worldWeakNode(e, n); return [w.x, w.y, n.destroyed ? 1 : 0]; });
    let layers = [];
    if (!e.hidden) {
      ctx.trace = []; ctx.resetTransform(); ctx.save(); api.applyPose(e, false);
      try { api.drawNativeFracturedBody(e, () => e.kind === 'mini' ? api.paintMiniBossNativeBody(e) : api.paintNativeBossBody(e, e.hitFlash || 0)); } catch (error) { /* a layer may be unavailable in the mock */ }
      ctx.restore();
      layers = ctx.trace.filter(r => r.op === 'drawImage' && r.alpha > .02 && !r.filter?.includes('brightness')).map(worldCenter);
      ctx.trace = null;
    }
    const frame = {
      f, t, x: e.x, y: e.y, phase: e.phase, intro: e.intro || 0, transition: e.phaseTransition || 0, hidden: !!e.hidden,
      px: pose.x, py: pose.y, angle: pose.angle, sx: pose.scaleX, sy: pose.scaleY, layers, nodes,
    };
    frames.push(frame);
    prev = frame;
  }
  return { label, family, index, phase, name: (getEnemy() || prevEnemy(api, family, index))?.def?.name, frames };
}
function prevEnemy() { return null; }

function analyse(run) {
  const frames = run.frames.filter(fr => !fr.gone);
  const out = { label: run.label, frames: frames.length, maxLogicStep: 0, maxPoseStep: 0, maxAccel: 0, maxNodeStep: 0, maxLayerStep: 0, maxAngleStep: 0, maxScaleStep: 0, firstFrameSpeed: 0, spikes: [] };
  let lastSpeed = null, lastStep = null;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    const step = Math.hypot(b.x - a.x, b.y - a.y), poseStep = Math.hypot(b.px - a.px, b.py - a.py);
    out.maxLogicStep = Math.max(out.maxLogicStep, step); out.maxPoseStep = Math.max(out.maxPoseStep, poseStep);
    if (i === 1) out.firstFrameSpeed = step / DT;
    if (lastStep != null) { const accel = Math.abs(step - lastStep) / DT; if (accel > out.maxAccel) out.maxAccel = accel; }
    lastStep = step;
    out.maxAngleStep = Math.max(out.maxAngleStep, Math.abs(b.angle - a.angle));
    out.maxScaleStep = Math.max(out.maxScaleStep, Math.abs(b.sx - a.sx), Math.abs(b.sy - a.sy));
    if (a.nodes.length === b.nodes.length) for (let n = 0; n < a.nodes.length; n++) { const d = Math.hypot(b.nodes[n][0] - a.nodes[n][0], b.nodes[n][1] - a.nodes[n][1]); if (d > out.maxNodeStep) out.maxNodeStep = d; }
    if (a.layers.length === b.layers.length) for (let n = 0; n < a.layers.length; n++) {
      const relative = Math.hypot((b.layers[n].x - b.px) - (a.layers[n].x - a.px), (b.layers[n].y - b.py) - (a.layers[n].y - a.py));
      if (relative > out.maxLayerStep) out.maxLayerStep = relative;
    }
  }
  return out;
}

module.exports = { loadHarness, seedRandom, recordScenario, analyse, worldCenter, DT, FAMILIES };

if (require.main === module) {
  const jsonArg = process.argv.find(a => a.startsWith('--json='))?.slice(7);
  const results = [];
  for (const { family, count, phases } of FAMILIES) {
    for (let index = 0; index < count; index++) {
      for (const phase of phases) {
        const run = recordScenario({ family, index, phase, seconds: 12, label: `${family}-${index}-p${phase}`, setup(api, e, p) { e.phase = p; e.hp = e.max * (p === 2 ? .5 : 1 - (p - 1) * .25) - 1; } });
        const summary = analyse(run);
        summary.name = run.name;
        results.push(summary);
        console.log(`${summary.label.padEnd(14)} ${String(summary.name).padEnd(16)} logicStep ${summary.maxLogicStep.toFixed(2)} poseStep ${summary.maxPoseStep.toFixed(2)} accel ${summary.maxAccel.toFixed(0)} node ${summary.maxNodeStep.toFixed(2)} layerRel ${summary.maxLayerStep.toFixed(2)} ang ${summary.maxAngleStep.toFixed(4)}`);
      }
    }
  }
  if (jsonArg) fs.writeFileSync(jsonArg, JSON.stringify(results, null, 2) + '\n');
}
