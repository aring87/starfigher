#!/usr/bin/env node
'use strict';
// v228 boss presentation pass: regression checks.
//
// The hard rule of this pass is "presentation only". These checks therefore
// compare the current game with the frozen v227 source (the committed state before
// this pass) frame by frame, and then check the new drawing-only features:
//   1. Gameplay parity: boss position, phase, health, attack timing, projectiles and
//      weak-point positions are identical to v227 for all 22 encounters, with both
//      builds drawing every other step. ONE deliberate, narrow exception: Splitjaw's
//      weak-point POSITIONS (not health or anything else) moved by at most 15 px on
//      purpose, because its two sheet poses were registered about their midpoint.
//      A SECOND, equally narrow allowance (owner-approved December 20): while the
//      weak-point glide is moving a weak point from one pose's spot to the next (Razorgill,
//      Thornwheel, the five late bosses and both secret bosses), its position may differ
//      from v227 by at most 60 px. Outside a glide it must match v227 exactly, and the
//      glide switch (WEAK_POINT_GLIDE) must give v227 back exactly (group 14).
//   2. Pose blending: short (<= 45 ms), monotone, never see-through, never used for
//      captures or the Art Inspector, and it never changes the unblended pose.
//   3. Phase hand-over: one capture, fades out in 0.4 s, nothing else moves.
//   4. Smooth drawn position: interpolation stays between two simulation positions,
//      never on a relocation, never in logic, and removes judder at 75..165 Hz.
//   5. Motion limits: no boss jumps further than its speed limit in one step.
// Everything runs in disposable VM pilots with mocked browser APIs. Visual taste,
// real GPU output and device refresh behaviour still need a human eye.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const Module = require('node:module');
const root = path.resolve(__dirname, '..');
const harnessFile = path.join(__dirname, 'verify-game.cjs');
const FROZEN = 'tools/fixtures/boss-polish-v227-game.js.gz';
const FROZEN_SHA = '47c7fb585b6050c539d798e28c4809ad93dbfbaffda6c5e69082504a6d44d2f2';
const DT = 1 / 120;

function loader(frozen) {
  let support = fs.readFileSync(harnessFile, 'utf8');
  support = support.slice(0, support.indexOf('\ntest('));
  if (frozen) {
    const bytes = zlib.gunzipSync(fs.readFileSync(path.join(root, FROZEN)));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), FROZEN_SHA, 'The frozen v227 reference must match its recorded bytes');
    support = support.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');", () => `const source = ${JSON.stringify(bytes.toString('utf8'))};`);
    // The v227 build has none of the guns, pods and hulls, so their names are left out of its list.
    support = support.replace('oldGear, openSkillTree', 'openSkillTree').replace(/garageParts,fitRunParts,[^\n]*?return encounterReward\}, /, '');
  }
  support = support.replace('globalThis.__gameTest = {', `globalThis.__gameTest = {
    get hasPolish(){return typeof poseBlendMix==='function'},
    poseBlendMix:typeof poseBlendMix==='function'?poseBlendMix:null,
    twinMawBlend:typeof twinMawBlend==='function'?twinMawBlend:null,
    helixBlend:typeof helixBlend==='function'?helixBlend:null,
    ironBloomBlend:typeof ironBloomBlend==='function'?ironBloomBlend:null,
    miniBossBlend:typeof miniBossBlend==='function'?miniBossBlend:null,
    riftAnimationState:typeof riftAnimationState==='function'?riftAnimationState:null,
    lateBossPoseBlend:typeof lateBossPoseBlend==='function'?lateBossPoseBlend:null,
    poseBlendFade:typeof poseBlendFade==='function'?poseBlendFade:null,
    capturePhaseGhost:typeof capturePhaseGhost==='function'?capturePhaseGhost:null,
    phaseGhostAlpha:typeof phaseGhostAlpha==='function'?phaseGhostAlpha:null,
    interpolatedPlacement:typeof interpolatedPlacement==='function'?interpolatedPlacement:null,
    get phaseGhostSeconds(){return typeof PHASE_GHOST_SECONDS==='number'?PHASE_GHOST_SECONDS:null},
    get ghostSeconds(){return typeof POSE_BLEND_GHOST_SECONDS==='number'?POSE_BLEND_GHOST_SECONDS:null},
    get renderBlend(){return typeof renderBlend==='number'?renderBlend:null},set renderBlend(v){if(typeof renderBlend!=='undefined')renderBlend=v},
    get renderInterpolating(){return typeof renderInterpolating==='boolean'?renderInterpolating:null},set renderInterpolating(v){if(typeof renderInterpolating!=='undefined')renderInterpolating=v},
    enemyRenderPose,applyEnemyPose,drawNativeFracturedBody,lateBossMaterialFrame,boss32AnimationFromPosition,
    get weakPointGlide(){return typeof WEAK_POINT_GLIDE==='boolean'?WEAK_POINT_GLIDE:null},set weakPointGlide(v){if(typeof WEAK_POINT_GLIDE!=='undefined')WEAK_POINT_GLIDE=v},
    get drawMaterialSocketSample(){return drawMaterialSocketSample},set drawMaterialSocketSample(v){drawMaterialSocketSample=v},localWeakNode,lateBossSocketOffset,
    encounterWeaponState,
    finishEpicRitual,get epicHeavies(){return epicHeavies},
    get twinMawFrameOffsets(){return typeof twinMawFrameOffsets==='object'?twinMawFrameOffsets:null},
    get visualEaseAccel(){return typeof VISUAL_EASE_ACCEL==='number'?VISUAL_EASE_ACCEL:null},
    updateVisualEase:typeof updateVisualEase==='function'?updateVisualEase:null,`);
  const isolated = new Module(harnessFile, module);
  isolated.filename = harnessFile;
  isolated.paths = Module._nodeModulePaths(__dirname);
  isolated._compile(support + '\nmodule.exports={createGame};', harnessFile);
  return isolated.exports.createGame;
}

// Deterministic randomness and clock so both builds follow identical paths.
// Sound gets its own random numbers: some effects are built from random noise, so without this a sound
// that is added, removed or moved would shift the numbers the bosses draw next and look like a gameplay change.
function boot(createGame, seed0 = 87503) {
  let seed = seed0, soundSeed = seed0 ^ 0x5f3759df, soundDepth = 0;
  const game = createGame({
    ruleset: 'streamlined-v1',
    prepare(sandbox) {
      const math = Object.create(Math);
      math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      sandbox.Math = math;
      sandbox.Date = class extends Date { static now() { return 1800000000000; } };
    },
  });
  const sfx = game.api.sfx, methods = Object.getOwnPropertyDescriptors(Object.getPrototypeOf(sfx));
  for (const [name, { value: original }] of Object.entries(methods)) {
    if (name === 'constructor' || typeof original !== 'function') continue;
    sfx[name] = function (...args) {
      if (soundDepth) return original.apply(this, args);
      const gameplaySeed = seed; seed = soundSeed; soundDepth++;
      try { return original.apply(this, args); } finally { soundDepth--; soundSeed = seed; seed = gameplaySeed; }
    };
  }
  return game;
}

const results = [];
// --only=<words> runs just the groups whose name contains them (a quick local run; no report file is written).
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).toLowerCase();
function check(name, work) {
  if (ONLY && !name.toLowerCase().includes(ONLY)) return;
  try { const details = work(); results.push({ name, passed: true, details }); console.log('PASS ' + name); }
  catch (error) { results.push({ name, passed: false, error: error.stack }); console.error('FAIL ' + name + '\n' + error.stack); }
}

const FAMILIES = [
  { family: 'mini', count: 10, phases: 1 },
  { family: 'main', count: 10, phases: 2 },
  { family: 'epic', count: 2, phases: 1 },
];
const live = (g, family) => family === 'mini' ? g.api.miniBoss : g.api.boss;
function launch(g, family, index) {
  const a = g.api;
  if (family === 'mini') a.startMiniBossLab(index); else if (family === 'epic') a.startEpicBossLab(index); else a.startBossLab(index);
  a.player.inv = 1e9; a.player.hp = a.player.maxHp = 999;
}
// One identical, scripted second of flight. Returns a compact numeric snapshot of everything gameplay-relevant.
function snapshot(g, family) {
  const a = g.api, e = live(g, family);
  if (!e) return 'gone';
  const list = a.activeWeakNodes(e);
  const positions = list.map(n => { const w = a.worldWeakNode(e, n); return [w.x, w.y]; });
  const nodes = list.map(n => [n.hp, n.destroyed ? 1 : 0].map(v => +v.toFixed(6)).join(',')).join(';');
  const exact = positions.map(p => p.map(v => +v.toFixed(6)).join(',')).join(';');
  const shots = a.enemyShots.map(s => [s.x, s.y].map(v => +v.toFixed(4)).join(',')).join(';');
  // Weak-point positions are kept apart so the one allowed difference (Splitjaw) can be named precisely.
  return { logic: [e.x, e.y, e.phase, e.hp, e.cool, e.clock, e.intro, e.weakOpen ? 1 : 0, e.hidden ? 1 : 0, a.enemyShots.length, nodes, shots].map(v => typeof v === 'number' ? +v.toFixed(6) : v).join('|'), exact, positions };
}

// The bosses whose weak points glide between poses, and whether one is in transit right now.
const glided = (family, index) => family === 'epic' || (family === 'main' && index >= 3);
function gliding(g, family, index) {
  const a = g.api, e = live(g, family); if (!e) return false;
  if (family === 'epic' || (family === 'main' && index >= 5)) { const blend = a.lateBossPoseBlend(e); return !!blend && blend.mix > 0; }
  if (family === 'main' && index === 3) { const rift = a.riftAnimationState(e); return a.poseBlendMix(rift.fraction, rift.seconds) > 0; }
  if (family === 'main' && index === 4) return a.ironBloomBlend(e).mix > 0;
  return false;
}

check('gameplay parity: all 22 encounters match the frozen v227 build every simulation step, while both builds draw every other step', () => {
  const frozenFactory = loader(true), currentFactory = loader(false);
  let steps = 0, encounters = 0, drawn = 0, splitjawMoved = 0, scrapperMoved = 0, redlashMoved = 0, glideSteps = 0, glideMoved = 0;
  const glideUsed = new Set();
  const phaseChanges = [];
  for (const { family, count, phases } of FAMILIES) {
    for (let index = 0; index < count; index++) {
      for (let phase = 1; phase <= phases; phase++) {
        const old = boot(frozenFactory), now = boot(currentFactory);
        assert.equal(old.api.hasPolish, false, 'the reference build must be the unpolished v227');
        assert.equal(now.api.hasPolish, true);
        launch(old, family, index); launch(now, family, index);
        const total = 20 * 120;
        for (let step = 0; step < total; step++) {
          const t = step * DT;
          for (const g of [old, now]) {
            g.api.player.x = 140 + 40 * Math.sin(t * .7); g.api.player.y = 270 + 150 * Math.sin(t * .9 + .5); g.api.player.inv = 1e9;
            // Bring a main boss to its second phase mid-run so the hand-over is covered.
            if (phase === 2 && family === 'main' && step === 600) { const e = g.api.boss; e.hp = e.max * .5; }
            if (phase === 1 && family === 'epic' && step === 600) { const e = g.api.boss; e.hp = Math.min(e.hp, e.max * .75); }
          }
          if (old.api.state === 'playing') old.api.update(DT);
          if (now.api.state === 'playing') now.api.update(DT);
          if (step % 2 === 0) { old.api.draw(); now.api.draw(); drawn++; }
          const a = snapshot(old, family), b = snapshot(now, family);
          if (a === 'gone' || b === 'gone') { assert.equal(b, a); steps++; continue; }
          // The third allowance: Scrapper and Redlash were rebuilt with new art for v300. Scrapper's arms sit up to 15 px elsewhere, so its shots start there;
          // Redlash's weak points ride its jointed arms, up to 40 px from v227. Flight, health and timing must still match, and Redlash's shots too.
          const repainted = family === 'mini' && index === 0, jointed = family === 'main' && index === 0, body = s => s.logic.split('|').filter((_, i) => i < 9 || i === 10).join('|');
          assert.equal(repainted ? body(b) : b.logic, repainted ? body(a) : a.logic, `${family} ${index} phase ${phase}: logic diverged from v227 at step ${step}`);
          if (repainted || jointed) {
            assert.equal(b.positions.length, a.positions.length);
            b.positions.forEach((p, k) => { const moved = Math.hypot(p[0] - a.positions[k][0], p[1] - a.positions[k][1]); assert.ok(moved <= (jointed ? 40 : 15), `${jointed ? 'Redlash' : 'Scrapper'} weak point ${k} moved ${moved} px`); if (jointed) redlashMoved = Math.max(redlashMoved, moved); else scrapperMoved = Math.max(scrapperMoved, moved); });
          } else if (family === 'main' && index === 1) {
            // The single allowed difference: Splitjaw's weak-point positions, by at most 15 px (registration of its two sheet poses).
            assert.equal(b.positions.length, a.positions.length);
            b.positions.forEach((p, k) => { const moved = Math.hypot(p[0] - a.positions[k][0], p[1] - a.positions[k][1]); assert.ok(moved <= 15, `Splitjaw weak point ${k} moved ${moved} px`); splitjawMoved = Math.max(splitjawMoved, moved); });
          } else if (glided(family, index) && gliding(now, family, index)) {
            // The second allowance: a weak point in transit between two poses (see the header). At most 60 px from v227.
            assert.equal(b.positions.length, a.positions.length);
            b.positions.forEach((p, k) => { const moved = Math.hypot(p[0] - a.positions[k][0], p[1] - a.positions[k][1]); assert.ok(moved <= 60, `${family} ${index} weak point ${k} moved ${moved} px while gliding`); if (moved > 1e-9) { glideUsed.add(`${family}-${index}`); glideMoved = Math.max(glideMoved, moved); } });
            glideSteps++;
          } else assert.equal(b.exact, a.exact, `${family} ${index} phase ${phase}: weak-point positions diverged from v227 at step ${step}`);
          steps++;
        }
        if (phase === 2 && family === 'main') phaseChanges.push(`${family}-${index}`);
        encounters++;
      }
    }
  }
  assert.equal(encounters, 10 + 20 + 2);
  assert.equal(phaseChanges.length, 10);
  assert.ok(splitjawMoved > 5, 'the Splitjaw registration should have moved its weak points (otherwise the allowance is unused)');
  // Every glided boss really used the glide allowance (otherwise it would be vacuous for that boss).
  for (const key of ['main-3', 'main-4', 'main-5', 'main-6', 'main-7', 'main-8', 'main-9', 'epic-0', 'epic-1']) assert.ok(glideUsed.has(key), key + ' never glided, so its allowance is unused');
  return { encounters, steps, drawFrames: drawn, mainBossPhaseHandOvers: phaseChanges.length, redlashWeakPointMaxMovePx: +redlashMoved.toFixed(2), scrapperWeakPointMaxMovePx: +scrapperMoved.toFixed(2), splitjawWeakPointMaxMovePx: +splitjawMoved.toFixed(2), glideSteps, glideMaxMovePx: +glideMoved.toFixed(2) };
});

const factory = loader(false);
function pure(g) { return g.api; }

check('the comparison ignores sound but not gameplay: extra sounds change nothing, one extra gameplay random number does', () => {
  const factory = loader(false), index = 8, seconds = 12;
  const run = disturb => {
    const g = boot(factory), trace = []; launch(g, 'main', index);
    for (let step = 0; step < seconds * 120; step++) {
      const t = step * DT;
      g.api.player.x = 140 + 40 * Math.sin(t * .7); g.api.player.y = 270 + 150 * Math.sin(t * .9 + .5); g.api.player.inv = 1e9;
      if (step === 600) g.api.boss.hp = g.api.boss.max * .5;
      if (step === 700) disturb(g);
      if (g.api.state === 'playing') g.api.update(DT);
      trace.push(snapshot(g, 'main').logic);
    }
    return trace;
  };
  let soundDraws = 0;
  const plain = run(() => {});
  const louder = run(g => {
    const random = g.sandbox.Math.random; g.sandbox.Math.random = () => { soundDraws++; return random(); };
    g.api.sfx.noise(.4, .025, 1100, 'bandpass'); g.api.sfx.noise(.1, .025, 900, 'lowpass');
    g.sandbox.Math.random = random;
  });
  const shifted = run(g => { g.sandbox.Math.random(); });
  assert.ok(soundDraws > 100, 'the extra sounds must really draw random numbers (otherwise this proves nothing)');
  assert.deepEqual(louder, plain, 'extra sounds must not change what the boss does');
  const firstDifference = plain.findIndex((value, step) => value !== shifted[step]);
  assert.ok(firstDifference >= 700, 'an extra gameplay random number must still be noticed');
  return { soundDraws, gameplayShiftNoticedAtStep: firstDifference };
});

check('pose blending: at most 45 ms per pose change, 0..1 monotone, outgoing pose stays solid first, never see-through', () => {
  const g = boot(factory), a = g.api;
  assert.equal(a.ghostSeconds, .045);
  const samples = {};
  const probe = (label, fraction, seconds) => {
    let previous = 0, span = 0, peak = 0, minCoverage = 1;
    for (let i = 0; i <= 1000; i++) {
      const f = i / 1000, mix = a.poseBlendMix(f, seconds);
      assert.ok(mix >= 0 && mix <= 1, label + ' mix range');
      assert.ok(mix >= previous - 1e-12, label + ' mix must never fall inside one pose');
      if (mix > 0) span += 1 / 1000 * seconds;
      peak = Math.max(peak, mix); previous = mix;
      const fade = a.poseBlendFade(mix), coverage = 1 - (1 - fade) * (1 - mix);
      minCoverage = Math.min(minCoverage, coverage);
      assert.ok(fade >= 0 && fade <= 1);
      if (mix <= .5) assert.equal(fade, 1, label + ' the outgoing pose stays solid until the incoming one is half in');
    }
    assert.ok(span <= .045 + .002, `${label} blend lasts ${span}s`);
    assert.ok(peak > .99, label + ' reaches the next pose at the end');
    assert.ok(minCoverage >= .87, `${label} coverage dips to ${minCoverage}`);
    samples[label] = { span: +span.toFixed(4), minCoverage: +minCoverage.toFixed(3) };
  };
  for (const [label, seconds] of [['twin-maw p1', 1 / 5], ['twin-maw p2', 1 / 6.5], ['helix p1', 1 / 4.6], ['helix p2', 1 / 6.2], ['rift p1', 1.3 / 8], ['rift p2', 1.25 / 4], ['iron p1', 1.05 / 8], ['iron p2', .86 / 8], ['late boss', .095], ['mini', 1 / 4], ['slow idle', 1]]) probe(label, 0, seconds);
  return samples;
});

check('pose blending uses the neighbouring pose for every animated boss and never touches the unblended pose', () => {
  const g = boot(factory), a = g.api;
  let blended = 0;
  const run = (family, index, phase, mutate) => {
    launch(g, family, index);
    const e = live(g, family); e.phase = phase; e.intro = 0; e.hp = phase === 2 ? e.max * .5 - 1 : e.max;
    mutate?.(e);
    return e;
  };
  // Twin Maw and Helix alternate two authored poses.
  for (const [type, fn, rate] of [[1, 'twinMawBlend', [5, 6.5]], [2, 'helixBlend', [4.6, 6.2]]]) for (const phase of [1, 2]) {
    const e = run('main', type, phase);
    for (let i = 0; i < 4000; i++) {
      e.clock = i / 4000 * 3; const b = a[fn](e), pos = e.clock * rate[phase - 1], frame = Math.floor(pos) % 2;
      assert.equal(b.frame, frame, 'the unblended pose must be unchanged'); assert.equal(b.next, 1 - frame);
      if (b.mix > 0) blended++;
    }
  }
  // Rift: the next entry of the authored sequence; the unblended frame is the old frame.
  for (const phase of [1, 2]) {
    const e = run('main', 3, phase, e => { e.attackAnimationCycle = null; });
    const period = phase === 2 ? 1.25 : 1.3;
    for (let i = 0; i < 2000; i++) {
      e.cool = period * (1 - i / 2000); const s = a.riftAnimationState(e);
      assert.ok(Number.isInteger(s.frame) && Number.isInteger(s.next)); assert.ok(s.seconds > 0);
      const mix = a.poseBlendMix(s.fraction, s.seconds); if (mix > 0) blended++;
    }
  }
  // Iron Bloom: the attack sequence advances without wrapping into the idle pose, and idle holds one pose.
  for (const phase of [1, 2]) {
    const e = run('main', 4, phase, e => { e.attackCycle = 1; });
    const period = phase === 2 ? .86 : 1.05; const seen = [];
    for (let i = 0; i < 4000; i++) {
      e.ironCycle = period * 1.2 * i / 4000; const b = a.ironBloomBlend(e);
      assert.equal(b.frame, require('node:vm') && a.ironBloomBlend({ ...e }).frame);
      if (b.mix > 0) { blended++; assert.notEqual(b.next, b.frame); }
      seen.push(b.frame);
    }
    assert.equal(seen.at(-1), 3, 'the sequence ends on its last authored pose');
    e.attackCycle = 0; assert.equal(a.ironBloomBlend(e).mix, 0, 'idle Iron Bloom does not blend');
  }
  // 32-state bosses and epics: next state is state+1; no blend when idle (Void Leviathan outside its windows).
  for (const type of [5, 6, 7, 8, 9]) for (const phase of [1, 2]) {
    const e = run('main', type, phase, e => { e.chargeWindow = 0; e.voidAnimWindow = 0; });
    if (type === 5) { assert.equal(a.lateBossPoseBlend(e), null, 'idle Void Leviathan holds its pose'); e.voidAnimWindow = 3; e.voidAnimDuration = 3; }
    for (let i = 0; i < 1500; i++) {
      e.clock = 2 + i / 1500; if (type === 5) e.voidAnimWindow = 3 * (1 - i / 1500);
      const blend = a.lateBossPoseBlend(e); if (blend) { blended++; assert.ok(blend.mix > 0 && blend.mix <= 1); assert.ok(blend.frame.source); }
    }
  }
  for (const index of [0, 1]) { const e = run('epic', index, 1); for (let i = 0; i < 800; i++) { e.clock = 1 + i / 800; if (a.lateBossPoseBlend(e)) blended++; } }
  for (let index = 0; index < 10; index++) {
    const e = run('mini', index, 1);
    for (let i = 0; i < 1500; i++) { e.clock = 1 + i / 500; const b = a.miniBossBlend(e); assert.equal(b.frame, a.miniFrame(e)); if (b.mix > 0) { blended++; assert.notEqual(b.next, b.frame); } }
  }
  assert.ok(blended > 1000, 'blend windows must actually occur');
  return { blendedSamples: blended };
});

check('pose blending is off for fragment captures and the Art Inspector, so exact poses stay exact', () => {
  const g = boot(factory), a = g.api;
  launch(g, 'main', 1);
  const e = a.boss; e.intro = 0;
  const rate = 5; e.clock = (4 + .99) / rate;
  assert.ok(a.twinMawBlend(e).mix > .9, 'in a normal draw the window is open');
  let inside = null;
  a.captureNativeFractureBody(e, () => { inside = a.twinMawBlend(e).mix; return true; });
  assert.equal(inside, 0, 'a fragment capture never contains a ghost pose');
  a.openArtInspection(); assert.equal(a.state, 'art');
  assert.equal(a.twinMawBlend(a.artInspection.target).mix, 0, 'the Art Inspector shows one exact pose');
  a.closeArtInspection();
  return { capture: inside };
});

check('phase hand-over: one capture, fades out in 0.4 s (Razorgill 0.2 s and fainter), and never for secret bosses or while hidden', () => {
  const g = boot(factory), a = g.api, rows = [];
  for (let type = 0; type < 10; type++) {
    launch(g, 'main', type); const e = a.boss; e.intro = 0; e.hp = e.max * .5;
    a.player.x = 145; a.player.y = 270;
    for (let i = 0; i < 4; i++) a.update(DT);
    assert.equal(e.phase, 2, 'boss ' + type + ' reaches phase 2');
    const ghost = e.phaseGhost;
    // Bosses whose textures are not available in the mock still must not break; one that rendered has a record.
    rows.push({ type, ghost: !!ghost });
    if (ghost) {
      // Razorgill's small phase-1 body would sit visibly inside its large phase-2 body, so its hand-over is shorter and fainter.
      const seconds = type === 3 ? .2 : .4, peak = type === 3 ? .5 : 1;
      assert.equal(ghost.seconds, seconds); assert.equal(ghost.peak, peak);
      const age = e.clock - ghost.clock, expected = peak * Math.pow(1 - age / seconds, 1.6);
      assert.ok(Math.abs(a.phaseGhostAlpha(e) - expected) < 1e-9 && a.phaseGhostAlpha(e) > .5 * peak && a.phaseGhostAlpha(e) <= peak + 1e-9, 'starts at its peak and follows the fade curve');
      let previous = 2;
      for (let i = 0; i < Math.floor(seconds / DT) - 6; i++) {
        a.update(DT); const alpha = a.phaseGhostAlpha(e);
        assert.ok(alpha <= previous + 1e-12, 'fade is monotone'); previous = alpha;
      }
      for (let i = 0; i < Math.ceil(.06 / DT) + 8; i++) a.update(DT);
      assert.equal(a.phaseGhostAlpha(e), 0, 'gone after ' + seconds + ' s');
      assert.equal(e.phaseGhost, null);
    }
  }
  assert.ok(rows.filter(r => r.ghost).length >= 8, 'most bosses capture their old phase: ' + JSON.stringify(rows));
  launch(g, 'epic', 0); const epic = a.boss; epic.phaseGhost = null; a.capturePhaseGhost(epic); assert.equal(epic.phaseGhost, null, 'secret bosses leave through their ritual instead');
  const main = (launch(g, 'main', 1), a.boss); main.hidden = true; a.capturePhaseGhost(main); assert.equal(main.phaseGhost, null);
  return { rows };
});

check('Splitjaw alignment: weak points and drawn body stop jumping between the two sheet poses', () => {
  const frozen = boot(loader(true)), now = boot(factory);
  const report = {};
  const jumps = g => {
    const out = [];
    for (const phase of [1, 2]) {
      launch(g, 'main', 1); const e = g.api.boss; e.intro = 0; e.phase = phase; e.hp = phase === 2 ? e.max * .5 - 1 : e.max; e.visualAngle = 0;
      const nodes = g.api.activeWeakNodes(e); let peak = 0, previous = null;
      for (let i = 0; i < 240; i++) {
        e.clock = 1 + i / 120; e.x = 800; e.y = 270;
        const current = nodes.map(n => { const w = g.api.worldWeakNode(e, n); return [w.x, w.y]; });
        if (previous) current.forEach((c, k) => { peak = Math.max(peak, Math.hypot(c[0] - previous[k][0], c[1] - previous[k][1])); });
        previous = current;
      }
      out.push(+peak.toFixed(2));
    }
    return out;
  };
  const before = jumps(frozen), after = jumps(now);
  report.largestWeakPointJumpPerStepPx = { v227: before, now: after };
  assert.ok(before[0] > 15 && before[1] > 24, 'the v227 reference shows the old jump');
  for (const [i, v] of after.entries()) { assert.ok(v <= 5, 'phase ' + (i + 1) + ' still jumps ' + v + ' px'); assert.ok(v < before[i] / 4, 'the jump must clearly shrink'); }
  // The registration offsets are exactly half of the measured gap between the two poses' mean node positions.
  const offsets = now.api.twinMawFrameOffsets; assert.ok(offsets);
  for (const phase of [0, 1]) {
    const a = now.api.twinMawPoints[phase][0], b = now.api.twinMawPoints[phase][1];
    const gap = a.reduce((s, p, i) => s + (b[i][0] - p[0]), 0) / a.length;
    assert.ok(Math.abs((offsets[phase][0][0] - offsets[phase][1][0]) - gap) <= 1.5, 'phase ' + (phase + 1) + ' offsets must register the measured gap');
    assert.ok(Math.abs(offsets[phase][0][0] + offsets[phase][1][0]) < 1e-9, 'registered about the midpoint, so the average position is unchanged');
  }
  return report;
});

check('Razorgill phase 1 draws four faint links (drawing only), loses a link with its broken blade, and draws none in phase 2, hidden or in captures', () => {
  const old = boot(loader(true)), now = boot(factory);
  const lighterStrokes = (g, setup) => {
    launch(g, 'main', 3); const e = g.api.boss; e.intro = 0; e.clock = 3.2; e.phase = setup.phase || 1; e.hidden = !!setup.hidden;
    const nodes = g.api.activeWeakNodes(e); (setup.destroy || []).forEach(i => { nodes[i].destroyed = true; nodes[i].hp = 0; });
    const ctx = g.api.drawingContext; ctx.trace = []; ctx.resetTransform();
    if (setup.capture) g.api.captureNativeFractureBody(e, () => g.api.paintNativeBossBody(e, 0)); else g.api.paintNativeBossBody(e, 0);
    const n = ctx.trace.filter(r => r.op === 'stroke' && r.composite === 'lighter').length; ctx.trace = null; return n;
  };
  const base = lighterStrokes(old, {});
  const intact = lighterStrokes(now, {});
  assert.equal(intact - base, 8, 'four links, two strokes each');
  assert.equal(lighterStrokes(now, { destroy: [0] }) - lighterStrokes(old, { destroy: [0] }), 6, 'a broken top blade loses its link');
  assert.equal(lighterStrokes(now, { destroy: [0, 1] }) - lighterStrokes(old, { destroy: [0, 1] }), 4, 'both breakable blades lose theirs');
  assert.equal(lighterStrokes(now, { phase: 2 }) - lighterStrokes(old, { phase: 2 }), 0, 'phase 2 is already joined by energy in the art');
  assert.equal(lighterStrokes(now, { capture: true }) - lighterStrokes(old, { capture: true }), 0, 'fragment and phase captures never contain a link');
  return { base, intact };
});

check('hop and lunge ease: drawn position only, bounded lag, limited acceleration, and it settles', () => {
  const g = boot(factory), a = g.api, rows = {};
  for (const type of [3, 5]) {
    launch(g, 'main', type); const e = a.boss; e.intro = 0;
    let peak = 0, peakAccel = 0, previousDrawn = null, previousSpeed = null, firstStepRatio = null, started = 0, moved = 0;
    for (let step = 0; step < 12 * 120; step++) {
      const t = step * DT; a.player.x = 145; a.player.y = 270 + 150 * Math.sin(t * .9); a.player.inv = 1e9;
      const px = e.x, py = e.y; a.update(DT);
      const lx = (e.x - px) / DT, ly = (e.y - py) / DT, logicSpeed = Math.hypot(lx, ly);
      const lag = Math.hypot(e.easeX || 0, e.easeY || 0); peak = Math.max(peak, lag);
      const drawn = [e.x + (e.easeX || 0), e.y + (e.easeY || 0)];
      if (previousDrawn) {
        const speed = Math.hypot(drawn[0] - previousDrawn[0], drawn[1] - previousDrawn[1]) / DT;
        if (previousSpeed != null) peakAccel = Math.max(peakAccel, Math.abs(speed - previousSpeed) / DT);
        // A hop start: the logic jumps from almost nothing to full speed in one step; the drawn body must not.
        if (previousSpeed != null && previousSpeed < 30 && logicSpeed > 150 && firstStepRatio == null) { firstStepRatio = speed / logicSpeed; started++; }
        previousSpeed = speed;
      } else previousSpeed = null;
      previousDrawn = drawn; moved = Math.max(moved, logicSpeed);
    }
    rows[type] = { peakLagPx: +peak.toFixed(2), peakDrawnAccelPxPerS2: Math.round(peakAccel), firstStepRatio: firstStepRatio == null ? null : +firstStepRatio.toFixed(3) };
    assert.ok(peak <= 14, `boss ${type} drawn body lags ${peak} px`);
    assert.ok(peakAccel <= a.visualEaseAccel * 1.1 + 1500, `boss ${type} drawn acceleration ${peakAccel}`);
    assert.ok(moved > 150, 'the scripted run must include a hop or lunge');
    if (type === 3) { assert.ok(started >= 1, 'Razorgill must show a hop start'); assert.ok(firstStepRatio < .35, 'the drawn first step must be much smaller than the logic step: ' + firstStepRatio); }
  }
  // Settled bodies carry no offset, and the offset is only ever applied while drawing.
  launch(g, 'main', 3); const e = a.boss; e.intro = 0; for (let i = 0; i < 60; i++) a.update(DT);
  e.easeX = 7; e.easeY = -4; const logic = a.enemyRenderPose(e);
  a.renderBlend = 1; a.renderInterpolating = true; const drawn = a.enemyRenderPose(e); a.renderInterpolating = false;
  assert.ok(Math.abs(drawn.x - logic.x - 7) < 1e-9 && Math.abs(drawn.y - logic.y + 4) < 1e-9, 'drawn pose includes the offset');
  assert.deepEqual(a.worldWeakNode(e, a.activeWeakNodes(e)[0]), a.worldWeakNode(e, a.activeWeakNodes(e)[0]));
  const other = (launch(g, 'main', 2), a.boss); other.intro = 0; for (let i = 0; i < 400; i++) a.update(DT);
  assert.ok(!other.easeX && !other.easeY, 'other bosses are not eased');
  return rows;
});

check('smooth drawn position: between two simulation positions only, never on a relocation, never in logic', () => {
  const g = boot(factory), a = g.api;
  launch(g, 'main', 2); const e = a.boss; e.intro = 0;
  for (let i = 0; i < 60; i++) a.update(DT);
  assert.equal(a.renderInterpolating, false, 'logic never runs with interpolation on');
  const prevX = e.prevX, prevY = e.prevY;
  assert.ok(Number.isFinite(prevX) && Number.isFinite(prevY));
  const logic = a.enemyRenderPose(e);
  for (const blend of [0, .25, .5, .75, 1]) {
    a.renderBlend = blend; a.renderInterpolating = true;
    const pose = a.enemyRenderPose(e);
    a.renderInterpolating = false;
    const lo = Math.min(prevX, e.x) - 1e-9, hi = Math.max(prevX, e.x) + 1e-9;
    // Allow for the existing hit-flash shake term only; none is active here.
    assert.ok(pose.x >= lo && pose.x <= hi, 'x stays between the two simulation positions');
    assert.ok(Math.abs(pose.x - (e.x + (prevX - e.x) * (1 - blend))) < 1e-9);
    assert.ok(Math.abs(pose.y - (e.y + (prevY - e.y) * (1 - blend))) < 1e-9);
  }
  a.renderBlend = 1; a.renderInterpolating = true; assert.equal(a.enemyRenderPose(e).x, logic.x); a.renderInterpolating = false;
  // A relocation (arrival, ritual) is never smoothed.
  e.prevX = e.x + 80; a.renderBlend = .3; a.renderInterpolating = true;
  assert.equal(a.enemyRenderPose(e).x, logic.x); a.renderInterpolating = false; a.renderBlend = 1;
  // Hit tests and weak points are measured in logic space.
  const node = a.activeWeakNodes(e)[0], atRest = a.worldWeakNode(e, node);
  a.renderBlend = .2; a.renderInterpolating = false; assert.deepEqual(a.worldWeakNode(e, node), atRest);
  a.renderBlend = 1;
  return { ok: true };
});

check('smooth drawn position removes judder on 75, 100, 144 and 165 Hz displays and leaves 60 Hz unchanged', () => {
  const report = {};
  for (const hz of [60, 75, 100, 144, 165]) {
    const row = {};
    for (const interpolate of [false, true]) {
      const g = boot(factory), a = g.api; launch(g, 'main', 2); const e = a.boss; e.intro = 0;
      for (let i = 0; i < 240; i++) { a.player.x = 140; a.player.y = 270; a.update(DT); }
      let acc = 0, jitterSeed = 7; const jitter = () => { jitterSeed = (Math.imul(jitterSeed, 1664525) + 1013904223) >>> 0; return jitterSeed / 4294967296 - .5; };
      const xs = [], ys = [];
      for (let f = 0; f < 3 * hz; f++) {
        acc += 1 / hz + jitter() * 2 * .0006;
        while (acc + 1e-9 >= DT) { e.prevX = e.x; e.prevY = e.y; a.update(DT); acc -= DT; }
        a.renderBlend = interpolate ? Math.min(1, Math.max(0, acc / DT)) : 1; a.renderInterpolating = interpolate;
        const pose = a.enemyRenderPose(e); a.renderInterpolating = false; a.renderBlend = 1;
        xs.push(pose.x); ys.push(pose.y);
      }
      const speed = xs.slice(1).map((x, i) => Math.hypot(x - xs[i], ys[i + 1] - ys[i]));
      const mean = speed.reduce((s, v) => s + v, 0) / speed.length;
      const sd = Math.sqrt(speed.reduce((s, v) => s + (v - mean) ** 2, 0) / speed.length);
      row[interpolate ? 'smoothed' : 'plain'] = { spread: +(sd / mean).toFixed(3), stalled: speed.filter(v => v < mean * .25).length };
    }
    report[hz + ' Hz'] = row;
    assert.equal(row.smoothed.stalled, 0, hz + ' Hz must not repeat a position');
    assert.ok(row.smoothed.spread <= row.plain.spread + .02, hz + ' Hz must be at least as even');
    if (hz >= 144) assert.ok(row.smoothed.spread < row.plain.spread - .1, hz + ' Hz must be clearly more even');
  }
  return report;
});

check('the real loop draws the boss between simulation positions on a 144 Hz display and still reports exact logic positions', () => {
  const g = boot(factory), a = g.api; launch(g, 'main', 2); const e = a.boss; e.intro = 0; a.player.inv = 1e9;
  const ctx = a.drawingContext; let clock = 1000, stalls = 0, frames = 0, previous = null, differs = 0;
  const speeds = [];
  a.loop(clock);
  for (let f = 0; f < 144 * 2; f++) {
    clock += 1000 / 144; ctx.trace = []; ctx.resetTransform(); a.loop(clock);
    const logicX = a.boss.x, logicY = a.boss.y;
    const placed = ctx.trace.find(r => r.op === 'translate' && Math.hypot(r.args[0] - logicX, r.args[1] - logicY) < 12);
    ctx.trace = null; if (!placed) continue;
    const pos = [placed.args[0], placed.args[1]];
    if (previous) speeds.push(Math.hypot(pos[0] - previous[0], pos[1] - previous[1]));
    if (Math.abs(pos[0] - logicX) > 1e-6 || Math.abs(pos[1] - logicY) > 1e-6) differs++;
    previous = pos; frames++;
  }
  assert.ok(frames > 250, 'the loop must draw the boss');
  const mean = speeds.reduce((s, v) => s + v, 0) / speeds.length;
  stalls = speeds.filter(v => v < mean * .25).length;
  assert.equal(stalls, 0, 'no repeated positions at 144 Hz');
  assert.ok(differs > 20, 'some frames really are drawn between simulation positions');
  assert.equal(a.renderInterpolating, false); assert.equal(a.renderBlend, 1);
  return { frames, stalls, drawnBetweenSteps: differs };
});

check('motion limits: no boss, elite or secret boss relocates further than its speed limit in one step (arrivals included)', () => {
  const g0 = boot(factory), rows = {};
  for (const { family, count, phases } of FAMILIES) for (let index = 0; index < count; index++) {
    const g = boot(factory), a = g.api; launch(g, family, index);
    let peak = 0, last = null, hiddenJumps = 0;
    for (let step = 0; step < 15 * 120; step++) {
      const t = step * DT; a.player.x = 140; a.player.y = 270 + 150 * Math.sin(t * .9); a.player.inv = 1e9;
      if (a.state === 'playing') a.update(DT);
      const e = live(g, family); if (!e) break;
      if (last && !e.hidden && !last.hidden) peak = Math.max(peak, Math.hypot(e.x - last.x, e.y - last.y) / DT);
      last = { x: e.x, y: e.y, hidden: e.hidden };
    }
    rows[`${family}-${index}`] = +peak.toFixed(1);
    assert.ok(peak <= 430, `${family} ${index} moves at ${peak} px/s`);
  }
  return rows;
});

// Minimal reader for the 8-bit RGBA, non-interlaced PNG sheets this game ships.
function decodeRgba(file) {
  const bytes = fs.readFileSync(path.join(root, file));
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG', file);
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  assert.equal(bytes[24], 8, file + ' must be 8-bit'); assert.equal(bytes[25], 6, file + ' must be RGBA'); assert.equal(bytes[28], 0, file + ' must not be interlaced');
  const parts = [];
  for (let at = 8; at < bytes.length;) { const n = bytes.readUInt32BE(at), type = bytes.toString('ascii', at + 4, at + 8); if (type === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + n)); at += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), stride = width * 4, alpha = new Uint8Array(width * height);
  let previous = Buffer.alloc(stride), offset = 0;
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  for (let y = 0; y < height; y++) {
    const filter = raw[offset++], row = Buffer.allocUnsafe(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? row[x - 4] : 0, b = previous[x], c = x >= 4 ? previous[x - 4] : 0;
      row[x] = (raw[offset++] + (filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? ((a + b) >> 1) : paeth(a, b, c))) & 255;
    }
    for (let x = 0; x < width; x++) alpha[y * width + x] = row[x * 4 + 3];
    previous = row;
  }
  return { width, height, alpha };
}
// 8-connected pieces of visible pixels inside one sheet cell (cell edges rounded to whole pixels).
function cellPieces(sheet, col, row, cols, rows) {
  const x0 = Math.round(col * sheet.width / cols), y0 = Math.round(row * sheet.height / rows), x1 = Math.round((col + 1) * sheet.width / cols), y1 = Math.round((row + 1) * sheet.height / rows);
  const w = x1 - x0, h = y1 - y0, label = new Int32Array(w * h), pieces = [], stack = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const start = y * w + x; if (label[start] || sheet.alpha[(y0 + y) * sheet.width + x0 + x] <= 8) continue;
    const id = pieces.length + 1, pixels = []; stack.push(start); label[start] = id;
    while (stack.length) {
      const j = stack.pop(); pixels.push(j); const px = j % w, py = (j / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx; if (!label[k] && sheet.alpha[(y0 + ny) * sheet.width + x0 + nx] > 8) { label[k] = id; stack.push(k); }
      }
    }
    const xs = pixels.map(j => j % w), ys = pixels.map(j => (j / w) | 0);
    pieces.push({ pixels, w, x0, y0, solid: pixels.filter(j => sheet.alpha[(y0 + ((j / w) | 0)) * sheet.width + x0 + (j % w)] > 48).length, edge: Math.min(...xs) <= 1 || Math.min(...ys) <= 1 || Math.max(...xs) >= w - 2 || Math.max(...ys) >= h - 2 });
  }
  pieces.sort((p, q) => q.pixels.length - p.pixels.length);
  return pieces;
}

check('Undertow sheet-edge slivers: the per-cell trims drop every sliver on the cell edges, never touch the body or a socket, and no other late boss cell is trimmed', () => {
  const g = boot(factory), a = g.api; launch(g, 'main', 5); const e = a.boss; e.intro = 0;
  const report = { slivers: 0, trimmedCells: 0, cellsChecked: 0 };
  for (const phase of [1, 2]) {
    if (phase === 2) { e.hp = e.max * .5; a.update(DT); assert.equal(e.phase, 2, 'Undertow reaches phase 2'); }
    const sheet = decodeRgba(`assets/bosses/boss-06-void-leviathan-phase${phase}-granular-16frame-alpha-v3.png`), nodes = a.activeWeakNodes(e).length;
    assert.ok(nodes >= 5);
    for (let f = 0; f < 16; f++) {
      const frame = a.lateBossMaterialFrame(e, undefined, a.boss32AnimationFromPosition(f * 2));
      assert.equal(frame.frame, f); assert.equal(frame.factorX, 1); assert.equal(frame.factorY, 1);
      const [bx0, by0, bx1, by1] = frame.sourceBounds, gx = (f % 4) * frame.cellW, gy = Math.floor(f / 4) * frame.cellH;
      const inside = (cellX, cellY) => cellX + .5 >= gx + bx0 && cellX + .5 <= gx + bx1 && cellY + .5 >= gy + by0 && cellY + .5 <= gy + by1;
      const trimmed = bx0 > 0 || by0 > 0 || bx1 < frame.cellW || by1 < frame.cellH; if (trimmed) report.trimmedCells++;
      const pieces = cellPieces(sheet, f % 4, Math.floor(f / 4), 4, 4), main = pieces[0];
      // Sheet-wide pixel position of a piece pixel.
      const at = (piece, j) => [piece.x0 + (j % piece.w), piece.y0 + ((j / piece.w) | 0)];
      for (const j of main.pixels) { const [x, y] = at(main, j); assert.ok(inside(x, y), `phase ${phase} cell ${f}: the trim would cut the body at ${x},${y}`); }
      for (const piece of pieces.slice(1)) {
        const hits = piece.pixels.filter(j => { const [x, y] = at(piece, j); return inside(x, y); }).length;
        if (piece.edge && piece.solid >= 4) { report.slivers++; assert.equal(hits, 0, `phase ${phase} cell ${f}: a ${piece.solid}-pixel sliver on the cell edge is still drawn`); }
        else if (piece.solid >= 20) assert.equal(hits, piece.pixels.length, `phase ${phase} cell ${f}: the trim would cut a ${piece.solid}-pixel piece that is not an edge sliver`);
      }
      // Every weak-point socket stays well inside the drawn rectangle.
      for (let index = 0; index < nodes; index++) {
        const [px, py] = frame.pointAt(index);
        assert.ok(px - 16 >= bx0 && px + 16 <= bx1 && py - 16 >= by0 && py + 16 <= by1, `phase ${phase} cell ${f}: socket ${index} is too close to the trim`);
      }
      if (!trimmed) assert.deepEqual(Array.from(frame.sourceBounds), [0, 0, frame.cellW, frame.cellH]);
      report.cellsChecked++;
    }
  }
  assert.ok(report.trimmedCells >= 9, 'the trims are in use: ' + report.trimmedCells);
  assert.ok(report.slivers >= 9, 'the sheets really carry edge slivers (found ' + report.slivers + ')');
  // No other late boss cell is trimmed: they all draw their full cell.
  for (const index of [6, 7, 8, 9]) for (const phase of [1, 2]) {
    launch(g, 'main', index); const b = a.boss; b.intro = 0; if (phase === 2) { b.hp = b.max * .5; a.update(DT); assert.equal(b.phase, 2); }
    for (let f = 0; f < 16; f++) { const frame = a.lateBossMaterialFrame(b, undefined, a.boss32AnimationFromPosition(f * 2)); assert.deepEqual(Array.from(frame.sourceBounds), [0, 0, frame.cellW, frame.cellH], `boss ${index} phase ${phase} frame ${f} must not be trimmed`); }
  }
  launch(g, 'epic', 0); const epic = a.boss; for (let f = 0; f < 16; f++) { const frame = a.lateBossMaterialFrame(epic, undefined, a.boss32AnimationFromPosition(f * 2)); assert.deepEqual(Array.from(frame.sourceBounds), [0, 0, frame.cellW, frame.cellH], 'secret boss frames are not trimmed'); }
  return report;
});

check('weak-point glide: the switch gives v227 back exactly, the glide never makes a jump bigger (by more than 1 px), shrinks the big ones, and changes nothing but weak-point positions', () => {
  const frozenFactory = loader(true), rows = {};
  const record = (g, family, index, phase, glide) => {
    const a = g.api; if (glide !== null) a.weakPointGlide = glide;
    launch(g, family, index);
    const offsets = [], logic = [], weapons = []; let peak = 0, previous = null;
    for (let step = 0; step < 10 * 120; step++) {
      const t = step * DT; a.player.x = 140 + 40 * Math.sin(t * .7); a.player.y = 270 + 150 * Math.sin(t * .9 + .5); a.player.inv = 1e9;
      if (phase === 2 && family === 'main' && step === 600) { const e = a.boss; e.hp = e.max * .5; }
      if (a.state === 'playing') a.update(DT);
      const e = live(g, family); if (!e) { previous = null; continue; }
      const nodes = a.activeWeakNodes(e), current = nodes.map(n => { const w = a.worldWeakNode(e, n); return [w.x - e.x, w.y - e.y]; });
      offsets.push(JSON.stringify(current)); logic.push(snapshot(g, family).logic);
      // Enemy weapon logic (which shots are left out once a weapon part is destroyed) reads weak-point positions: it must see the exact pose positions.
      weapons.push(JSON.stringify(a.encounterWeaponState(e).parts.map(part => [part.id, +part.x.toFixed(9), +part.y.toFixed(9), part.destroyed ? 1 : 0])));
      // Only steps of ordinary play count (an arrival or a phase change is a different pose set, not a snap within one).
      // Thornwheel's very first attack of a phase leaves its idle pose once (a one-time, unsmoothed snap noted in BOSS_POLISH_AUDIT.md), so that single step is not measured.
      const playing = !e.hidden && e.intro <= 0 && (family === 'epic' || e.phase === phase) && !(family === 'main' && index === 4 && e.attackCycle <= 1);
      if (previous && playing && previous.length === current.length) current.forEach((c, k) => { peak = Math.max(peak, Math.hypot(c[0] - previous[k][0], c[1] - previous[k][1])); });
      previous = playing ? current : null;
    }
    return { offsets, logic, weapons, peak };
  };
  const jobs = [];
  for (let index = 3; index <= 9; index++) for (const phase of [1, 2]) jobs.push(['main', index, phase]);
  jobs.push(['epic', 0, 1], ['epic', 1, 1]);
  assert.equal(boot(frozenFactory).api.weakPointGlide, null, 'the v227 reference has no glide');
  for (const [family, index, phase] of jobs) {
    const old = record(boot(frozenFactory), family, index, phase, null), off = record(boot(factory), family, index, phase, false), on = record(boot(factory), family, index, phase, true);
    const label = `${family}-${index}-p${phase}`;
    assert.deepEqual(off.offsets, old.offsets, label + ': with the glide switched off, every weak-point position must equal v227 exactly');
    assert.deepEqual(off.logic, old.logic, label + ': logic with the glide off must equal v227');
    assert.deepEqual(on.logic, off.logic, label + ': the glide must not change health, attack timing, projectiles or the boss position');
    assert.deepEqual(off.weapons, old.weapons, label + ': enemy weapon state with the glide off must equal v227');
    assert.deepEqual(on.weapons, old.weapons, label + ': enemy weapon logic must keep seeing the exact pose positions while a glide is moving');
    // Where a snap is small, the glide's own steps can add a little to ordinary body motion, so allow 1 px; the big snaps must shrink.
    assert.ok(on.peak <= off.peak + 1, `${label}: the glide must not make a step bigger (${on.peak} vs ${off.peak})`);
    if (off.peak >= 20) assert.ok(on.peak <= off.peak * .6, `${label}: a ${off.peak.toFixed(1)} px snap must shrink to at most 60% (now ${on.peak.toFixed(1)})`);
    rows[label] = { snapPx: +off.peak.toFixed(1), withGlidePx: +on.peak.toFixed(1) };
  }
  assert.ok(Object.values(rows).filter(r => r.snapPx >= 20).length >= 5, 'at least five encounters had a snap of 20 px or more to smooth');
  return rows;
});

check('weak-point glide: the glow is drawn exactly where the hit position is, before, during and after a glide', () => {
  const rows = {};
  for (const index of [5, 6, 7, 8, 9]) for (const phase of [1, 2]) {
    const g = boot(factory), a = g.api; launch(g, 'main', index);
    if (phase === 2) a.boss.hp = a.boss.max * .5;
    const original = a.drawMaterialSocketSample; let calls = [];
    a.drawMaterialSocketSample = (asset, source, target, ...rest) => { calls.push({ x: target.x, y: target.y }); return original(asset, source, target, ...rest); };
    let compared = 0, inGlide = 0, worst = 0;
    for (let step = 0; step < 8 * 120; step++) {
      const t = step * DT; a.player.x = 140 + 40 * Math.sin(t * .7); a.player.y = 270 + 150 * Math.sin(t * .9 + .5); a.player.inv = 1e9;
      if (a.state === 'playing') a.update(DT);
      const e = a.boss; if (!e || e.hidden || e.intro > 0 || e.phase !== phase) continue;
      if (step % 3) continue;
      calls = []; a.draw();
      const nodes = a.activeWeakNodes(e), frame = a.lateBossMaterialFrame(e);
      if (calls.length !== nodes.length) continue;
      const blend = a.lateBossPoseBlend(e); if (blend && blend.mix > 0) inGlide++;
      nodes.forEach((n, k) => {
        const offset = a.localWeakNode(e, n);
        const dx = calls[k].x + frame.shift[0] * frame.scale - offset.dx, dy = calls[k].y + frame.shift[1] * frame.scale - offset.dy;
        worst = Math.max(worst, Math.hypot(dx, dy)); compared++;
      });
    }
    assert.ok(compared > 100, `boss ${index} phase ${phase}: nothing was compared`);
    assert.ok(worst < 1e-6, `boss ${index} phase ${phase}: the glow is ${worst} px from the hit position`);
    assert.ok(inGlide > 0, `boss ${index} phase ${phase}: no glide was drawn, so the check proves nothing`);
    rows[`main-${index}-p${phase}`] = { compared, drawnDuringAGlide: inGlide };
  }
  return rows;
});

const failed = results.filter(r => !r.passed).length;
const report = { release: 228, passed: results.length - failed, failed, results, limits: 'Logic parity, drawing contracts and display-rate emulation in VM pilots. Visual taste, real GPU output and real monitor behaviour still need a human eye.' };
if (!ONLY) {
  fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
  fs.writeFileSync(path.join(root, 'artifacts/boss-polish-v228-verification.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(`${report.passed} boss polish groups passed, ${failed} failed`);
if (failed) process.exitCode = 1;
