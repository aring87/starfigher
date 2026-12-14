#!/usr/bin/env node
'use strict';
// Pure opt-in telemetry contracts. No browser, real saves, network or user files.
const assert = require('node:assert/strict');
const D = require('../diagnostics.js');
const Analyzer = require('./analyze-diagnostics.cjs');
const results = [];
function check(name, fn) {
  try { fn(); results.push({ name, passed: true }); console.log('PASS ' + name); }
  catch (error) { results.push({ name, passed: false }); console.error('FAIL ' + name + '\n' + error.stack); }
}
function equipment(slot = 'weapon') {
  return { slot, rarity: 'superrare', power: 117, intrinsic: slot === 'weapon' ? 'siege' : slot === 'armor' ? 'capacitor' : slot === 'engine' ? 'vector' : 'relay', alignment: 'VANGUARD', stats: { damagePct: 5, chargePct: 6, hull: 1 } };
}
function build(extra = {}) {
  return { mode: 'story', mission: 3, diagnostic: false, runId: 7, ruleset: 'streamlined-v1', equipmentKnown: true,
    equipment: ['weapon', 'armor', 'engine', 'pod'].map(equipment), perks: ['coreSurge', 'precisionRelay'],
    sets: [{ alignment: 'VANGUARD', count: 4 }], pairs: ['chargedBastion'],
    effective: { damage: 1.12, chargeSpeed: 1.06, maxHp: 4, doseGain: 1, podAuto: false, chargeSeconds: 1.25 / 1.06,
      ablativeReady: false, secondChanceReady: true, lootSurge: 2, lootSurgeStrength: .1 },
    arsenal: { forceColor: 'red', forceLevel: 2, missiles: 1, bits: 1, weaponVariant: 'siege' }, resources: { hp: 3, maxHp: 4, shields: 1, dose: 34 }, ...extra };
}
function harness(options = {}) {
  const map = new Map(Object.entries(options.stored || {})), clock = { t: 1000 };
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key) };
  const d = D.create({ now: () => clock.t, storage, version: 'v176', sandbox: options.sandbox, download: options.download });
  let raw = build(); d.setBuild(() => raw);
  return { d, clock, map, raw: value => { if (value) raw = value; return raw; }, on: () => { d.setEnabled(true); d.captureBuild('run-start'); } };
}
const combat = h => h.d.snapshot().sessions.at(-1).combat;
const tick = (h, seconds) => { for (let i = 0; i < seconds; i++) { h.clock.t += 1000; h.d.step(1); } };
function target(h, type = 'drone', hp = 10) { const t = {}; assert.equal(h.d.trackTarget(t, { kind: 'enemy', type, maxHp: hp }), true); return t; }

check('off and practice hooks do not read build getters, store data or create target records', () => {
  for (const sandbox of [false, true]) {
    const h = harness({ sandbox }); let calls = 0; h.d.setBuild(() => { calls++; throw new Error('must stay unread'); });
    if (sandbox) assert.equal(h.d.setEnabled(true), false);
    assert.equal(h.d.step(1), false); assert.equal(h.d.captureBuild('refit'), null);
    assert.equal(h.d.trackTarget({}, { kind: 'enemy', type: 'drone' }), false);
    assert.equal(h.d.hitTarget({}, { before: 3, after: 0, attempted: 5 }), false);
    assert.equal(h.d.finishTarget({}, 'killed'), false); assert.equal(h.d.event('fire', { amount: 4 }), false);
    assert.equal(calls, 0); assert.equal(h.map.size, 0); assert.deepEqual(h.d.snapshot().sessions, []);
  }
});

check('enabling mid-run captures the real current context on its first simulation step', () => {
  const h = harness(); h.raw(build({ mission: 6 })); h.d.setEnabled(true); assert.equal(combat(h).builds.length, 0);
  assert.equal(h.d.step(.25), true); const c = combat(h);
  assert.equal(c.builds.length, 1); assert.equal(c.builds[0].reason, 'recording-start'); assert.equal(c.builds[0].mission, 6);
  assert.equal(c.contexts[0].seconds, .25); assert.equal(c.seconds, .25); h.d.step(.25); assert.equal(combat(h).builds.length, 1);
});

check('equipped metadata and effective stats are copied through a deep allowlist', () => {
  const h = harness(), raw = h.raw();
  raw.name = 'PRIVATE PILOT'; raw.spotify = { track: 'PRIVATE TRACK' }; raw.save = raw; raw.inventory = [raw];
  raw.equipment[0].name = 'PRIVATE ITEM'; raw.equipment[0].path = 'C:\\Private\\game.js'; raw.equipment[0].stats.privateField = 'PRIVATE ROLL';
  raw.effective.privateField = 'PRIVATE EFFECT'; raw.perks.push('PRIVATE PERK'); raw.pairs.push('PRIVATE PAIR');
  h.on(); let b = combat(h).builds[0];
  assert.equal(b.equipmentKnown, true); assert.equal(b.equipmentBasis, 'applied'); assert.equal(b.equipment[0].rarity, 'superrare');
  assert.equal(b.equipment[0].stats.damagePct, 5); assert.equal(b.effective.secondChanceReady, true); assert.equal(b.effective.lootSurgeStrength, .1);
  const text = h.d.exportText(); for (const marker of ['PRIVATE', 'spotify', 'inventory', 'privateField', 'C:\\Private']) assert.ok(!text.includes(marker), marker);
  raw.equipment[0].stats.damagePct = 999; raw.perks.length = 0; raw.effective.damage = 99;
  b.equipment[0].stats.damagePct = 123; b.effective.damage = 5;
  b = combat(h).builds[0]; assert.equal(b.equipment[0].stats.damagePct, 5); assert.equal(b.effective.damage, 1.12); assert.equal(b.perks.length, 2);
});

check('checkpoint equipment is explicitly unknown without discarding accurate effective stats', () => {
  const h = harness(); h.raw(build({ equipmentKnown: false, equipmentBasis: 'checkpoint-unknown' })); h.on();
  const b = combat(h).builds[0]; assert.equal(b.equipmentKnown, false); assert.equal(b.equipmentBasis, 'checkpoint-unknown');
  assert.deepEqual(b.equipment, []); assert.deepEqual(b.sets, []); assert.deepEqual(b.pairs, []);
  assert.equal(b.effective.damage, 1.12); assert.equal(b.arsenal.weaponVariant, 'siege'); assert.equal(b.perks.length, 2);
});

check('actual HP removal excludes overkill; pause wall time is absent from both kill clocks', () => {
  const h = harness(); h.on(); const t = target(h); tick(h, 2);
  h.d.hitTarget(t, { source: 'fighter', zone: 'body', before: 10, after: 7, attempted: 3 });
  h.clock.t += 60000; h.d.idle(); tick(h, 3);
  h.d.hitTarget(t, { source: 'charge', zone: 'body', before: 7, after: -2, attempted: 9 }); h.d.finishTarget(t, 'killed');
  const c = combat(h), g = c.groups[0];
  assert.equal(c.seconds, 5); assert.equal(c.totals.hpRemoved, 10); assert.equal(c.totals.attemptedDamage, 12); assert.equal(c.totals.unappliedDamage, 2);
  assert.equal(g.killTimed, 1); assert.equal(g.killEngagedSec, 3); assert.equal(g.killSeenSec, 5); assert.equal(g.killDamage, 10);
  assert.equal(c.sources.find(x => x.source === 'charge').hpRemoved, 7); assert.equal(c.contexts[0].hpRemoved, 10);
});

check('protected, armor and core sources remain separate and phase HP is metadata, not global-HP clamp', () => {
  const h = harness(); h.on(); const t = {};
  h.d.trackTarget(t, { kind: 'boss', type: 6, phase: 1, maxHp: 10 });
  h.d.hitTarget(t, { source: 'fighter', zone: 'protected', before: 20, after: 20, attempted: 8 });
  h.d.hitTarget(t, { source: 'force-red', zone: 'armor', before: 20, after: 18, attempted: 8 });
  tick(h, 2); h.d.hitTarget(t, { source: 'missile', zone: 'core', before: 18, after: 10, attempted: 8 }); h.d.finishTarget(t, 'phase-clear');
  const c = combat(h); assert.equal(c.totals.hpRemoved, 10); assert.equal(c.totals.attemptedDamage, 24);
  assert.deepEqual(c.sources.map(x => [x.source, x.zone, x.hpRemoved]), [['fighter', 'protected', 0], ['force-red', 'armor', 2], ['missile', 'core', 8]]);
  assert.equal(c.phases[0].maxHp, 10); assert.equal(c.phases[0].hpRemoved, 10); assert.equal(c.totals.phaseClears, 1); assert.equal(c.totals.killed, 0);
});

check('a finished phase cannot reopen, and later protection/ritual waiting never changes its TTK', () => {
  const h = harness(); h.on(); const t = {};
  h.d.trackTarget(t, { kind: 'epic', type: 11, phase: 1, maxHp: 20 }); tick(h, 1);
  h.d.hitTarget(t, { source: 'force-contact', zone: 'core', before: 80, after: 60, attempted: 20 }); tick(h, 1); h.d.finishTarget(t, 'phase-clear');
  tick(h, 10); assert.equal(h.d.trackTarget(t, { kind: 'epic', type: 11, phase: 1, maxHp: 20 }), false);
  assert.equal(h.d.hitTarget(t, { source: 'delta', before: 60, after: 40, attempted: 20 }), false);
  assert.equal(h.d.trackTarget(t, { kind: 'epic', type: 11, phase: 2, maxHp: 20 }), true); tick(h, 2);
  h.d.hitTarget(t, { source: 'delta', zone: 'core', before: 60, after: 40, attempted: 20 }); tick(h, 2); h.d.finishTarget(t, 'phase-clear');
  const c = combat(h); assert.equal(c.phases.length, 2); assert.deepEqual(c.phases.map(x => [x.phase, x.seenSec, x.engagedSec]), [[1, 2, 1], [2, 4, 2]]);
  assert.equal(c.totals.hpRemoved, 40); assert.equal(c.totals.phaseClears, 2); assert.equal(c.dropped.untrackedHits, 1);
});

check('automatic phase changes close the prior phase once without duplicate kills', () => {
  const h = harness(); h.on(); const t = {}; h.d.trackTarget(t, { kind: 'boss', type: 1, phase: 1, maxHp: 5 });
  h.d.hitTarget(t, { source: 'fighter', before: 10, after: 5, attempted: 5 }); tick(h, 1);
  h.d.trackTarget(t, { kind: 'boss', type: 1, phase: 2, maxHp: 5 });
  assert.equal(combat(h).totals.phaseClears, 1); h.d.finishTarget(t, 'killed'); assert.equal(h.d.finishTarget(t, 'killed'), false);
  assert.equal(combat(h).totals.killed, 1); assert.equal(combat(h).activeTargets, 0);
});

check('escaped, contact, scripted and abandoned outcomes never enter weapon-kill means', () => {
  const h = harness(); h.on();
  for (const outcome of ['escaped', 'contact', 'scripted', 'abandoned']) {
    const t = target(h); h.d.hitTarget(t, { source: 'fighter', before: 10, after: 9, attempted: 1 }); tick(h, 1); h.d.finishTarget(t, outcome);
  }
  const c = combat(h), g = c.groups[0];
  for (const outcome of ['escaped', 'contact', 'scripted', 'abandoned']) assert.equal(c.totals[outcome], 1);
  assert.equal(c.totals.killed, 0); assert.equal(g.killTimed, 0);
  assert.equal(h.d.finishTarget({}, 'killed'), false); assert.equal(combat(h).totals.seen, 4);
});

check('build, mission, mode, run and diagnostic contexts are not silently merged', () => {
  const h = harness(); h.on();
  for (let i = 0; i < 4; i++) {
    h.raw(build({ mission: i < 2 ? 3 : 4, mode: i === 3 ? 'dev' : 'story', diagnostic: i === 3 })); h.d.event('run-start');
    const t = target(h); tick(h, 1); h.d.hitTarget(t, { source: 'fighter', before: 10, after: 0, attempted: 10 }); h.d.finishTarget(t, 'killed');
  }
  const c = combat(h); assert.equal(c.groups.length, 4); assert.equal(new Set(c.groups.map(x => x.run)).size, 4); assert.equal(new Set(c.groups.map(x => x.build)).size, 1, 'The unchanged configuration is reused, while run/mode/mission groups stay separate');
  const a = Analyzer.analyzeCombat([{ id: 1, combat: c }]); assert.equal(a.campaignContexts.length, 3); assert.equal(a.diagnosticContexts.length, 1);
  assert.equal(a.contexts.filter(x => x.actualHpPerCombatSecond === 10).length, 4);
});

check('bounded event history preserves global fire/block/Delta/retry totals without inventing accuracy', () => {
  const h = harness(); h.on(); const n = D.limits.combatEvents + 7;
  for (let i = 0; i < n; i++) h.d.event('force-block', { amount: 1, source: 'force-red' });
  h.d.event('fire', { source: 'fighter', amount: 7 }); h.d.event('delta', { amount: 1 }); h.d.event('retry', { reason: 'checkpoint' });
  h.d.event('guard', { source: 'ablative' }); h.d.event('guard', { source: 'second-chance' });
  const c = combat(h); assert.equal(c.events.length, D.limits.combatEvents); assert.equal(c.dropped.events, 12);
  assert.deepEqual(c.eventCounts['force-block'], { count: n, amount: n }); assert.equal(c.eventCounts.fire.amount, 7);
  assert.equal(c.eventCounts.guard.count, 2); assert.equal(c.eventCounts.retry.count, 1); assert.equal(c.eventCounts.delta.count, 1);
  assert.equal('accuracy' in c, false); assert.equal('hitRatio' in c, false);
});
check('precision events retain bounded part and encounter identity without accepting arbitrary payload data', () => {
  const h=harness();h.on();
  for(const kind of ['mini','boss','epic'])h.d.event('precision-prime',{source:'charge',part:1,target:{kind,type:4,phase:2,name:'PRIVATE NAME',position:'PRIVATE DATA'},secret:'PRIVATE DATA'});
  h.d.event('precision-open',{part:1,target:{kind:'boss',type:4,phase:2}});
  for(const part of [-1,16,NaN,'1'])h.d.event('precision-prime',{part,target:{kind:'boss',type:4,phase:2}});
  const c=combat(h);assert.equal(c.eventCounts['precision-prime'].count,7);assert.equal(c.eventTotals.filter(x=>x.name==='precision-prime'&&x.part===1).length,3);assert.deepEqual(c.events[0].target,{kind:'mini',type:4,phase:2});assert.equal(c.events[3].name,'precision-open');assert.ok(c.events.slice(4).every(x=>!('part' in x)&&!('target' in x)));assert.doesNotMatch(JSON.stringify(c),/PRIVATE/);
});

check('incoming projectile/contact/beam/hazard/toxin and both guard sources survive sanitization', () => {
  const h = harness(); h.on();
  for (const source of ['projectile', 'contact', 'beam', 'hazard', 'toxin', 'unknown']) h.d.event('player-damage', { source, amount: 1 });
  const rows = combat(h).eventTotals; assert.deepEqual(rows.map(x => x.source), ['projectile', 'contact', 'beam', 'hazard', 'toxin', 'unknown']);
  assert.equal(combat(h).eventCounts['player-damage'].amount, 6);
});

check('runtime recovery/perk choices, crystal colors and standard weapon identity remain identifiable', () => {
  const h = harness(); h.raw(build({ arsenal: { forceColor: null, forceLevel: 0, missiles: 0, bits: 0, weaponVariant: 'standard' } })); h.on();
  h.d.event('reward', { type: 'recovery', reason: 'repair' }); h.d.event('reward', { type: 'perk', reason: 'coreSurge' }); h.d.event('pickup', { type: 'crystal', source: 'blue' });
  const c = combat(h); assert.equal(c.builds[0].arsenal.weaponVariant, 'standard');
  assert.deepEqual(c.eventTotals.map(row => [row.name, row.type, row.reason ?? row.source]), [['reward', 'recovery', 'repair'], ['reward', 'perk', 'coreSurge'], ['pickup', 'crystal', 'blue']]);
});

check('ten missions with fifty resource captures each retain stable configs and complete target/source groups', () => {
  const h = harness(); h.d.setEnabled(true); const ids = new Set();
  for (let mission = 1; mission <= 10; mission++) {
    const raw = build({ mission, arsenal: { forceColor: 'red', forceLevel: Math.min(3, mission), missiles: mission < 3 ? 1 : 2, bits: mission < 3 ? 1 : 2, weaponVariant: 'siege' } });
    h.raw(raw); const config = h.d.captureBuild('stage-start'); ids.add(config);
    for (let i = 0; i < 50; i++) {
      raw.resources.dose = i * 2; raw.resources.hp = i % 4; raw.resources.shields = i % 5;
      raw.effective.lootSurge = i % 7; raw.effective.lootSurgeStrength = i % 2 ? .1 : .06; raw.effective.ablativeReady = !!(i % 2); raw.effective.secondChanceReady = !!(i % 3);
      assert.equal(h.d.captureBuild('combat-pickup'), config); h.d.step(.1);
    }
    for (const type of ['drone', 'wing', 'turret']) { const t = target(h, type, 2); h.d.hitTarget(t, { source: 'fighter', before: 2, after: 0, attempted: 2 }); h.d.finishTarget(t, 'killed'); }
    for (const kind of ['mini', 'boss']) for (let phase = 1; phase <= (kind === 'boss' ? 2 : 1); phase++) {
      const t = {}; h.d.trackTarget(t, { kind, type: mission - 1, phase, maxHp: 10 }); h.d.hitTarget(t, { source: 'force-red', zone: 'core', before: 10, after: 0, attempted: 10 }); h.d.finishTarget(t, phase === 1 && kind === 'boss' ? 'phase-clear' : 'killed');
    }
  }
  const c = combat(h); assert.equal(ids.size, 3); assert.equal(c.builds.length, 3); assert.equal(c.groups.length, 60); assert.equal(c.sources.length, 60); assert.equal(c.contexts.length, 10);
  assert.equal(c.dropped.builds, 0); assert.equal(c.dropped.targetGroups, 0); assert.equal(c.dropped.sourceGroups, 0); assert.equal(c.dropped.contexts, 0);
  assert.equal(c.buildSnapshots.length, D.limits.combatBuildSnapshots); assert.equal(c.dropped.buildSnapshots, 510 - D.limits.combatBuildSnapshots);
  assert.equal(c.totals.hpRemoved, 360); assert.equal(c.totals.killed, 50); assert.equal(c.totals.phaseClears, 10);
});

check('gear/perk/arsenal changes allocate configs and returning to the old config reuses its ID', () => {
  const h = harness(); h.d.setEnabled(true); const first = h.d.captureBuild('run-start');
  h.raw(build({ perks: ['coreSurge'] })); const second = h.d.captureBuild('perk-choice'); assert.notEqual(second, first);
  h.raw(build({ effective: { damage: 1.5 } })); const third = h.d.captureBuild('refit'); assert.notEqual(third, second);
  h.raw(build()); assert.equal(h.d.captureBuild('refit'), first); assert.equal(combat(h).builds.length, 3);
});

check('a mid-target weapon pickup attributes connected damage to the impact build and flags mixed TTK', () => {
  const h = harness(); h.on(); const initial = combat(h).currentBuild, t = target(h); tick(h, 1);
  h.d.hitTarget(t, { source: 'force-red', before: 10, after: 7, attempted: 3 });
  h.raw(build({ arsenal: { forceColor: 'blue', forceLevel: 2, missiles: 1, bits: 1, weaponVariant: 'siege' } }));
  const updated = h.d.captureBuild('combat-pickup'); assert.notEqual(updated, initial); tick(h, 2);
  h.d.hitTarget(t, { source: 'force-blue', before: 7, after: 0, attempted: 7 }); h.d.finishTarget(t, 'killed');
  const c = combat(h); assert.deepEqual(c.sources.map(x => [x.build, x.source, x.hpRemoved]), [[initial, 'force-red', 3], [updated, 'force-blue', 7]]);
  assert.deepEqual(c.contexts.map(x => [x.build, x.hpRemoved]), [[initial, 3], [updated, 7]]);
  assert.equal(c.totals.killed, 1); assert.equal(c.totals.mixedBuildKills, 1); assert.equal(c.groups.reduce((sum, g) => sum + g.killTimed, 0), 0);
  assert.equal(c.groups.find(g => g.build === updated).killed, 1); assert.equal(c.totals.hpRemoved, 10);
});

check('active target registrations have an exact cap and free capacity after a finish', () => {
  const h = harness(); h.on(); const entries = [];
  for (let i = 0; i < D.limits.combatActiveTargets; i++) entries.push(target(h));
  for (let i = 0; i < 3; i++) assert.equal(h.d.trackTarget({}, { kind: 'enemy', type: 'wing', maxHp: 1 }), false);
  assert.equal(combat(h).activeTargets, D.limits.combatActiveTargets); assert.equal(combat(h).dropped.activeTargets, 3);
  h.d.finishTarget(entries[0], 'abandoned'); target(h); assert.equal(combat(h).activeTargets, D.limits.combatActiveTargets);
  assert.equal(combat(h).totals.seen, D.limits.combatActiveTargets + 1);
});

check('build and phase histories retain exact newest limits with explicit discarded counts', () => {
  const h = harness(); h.d.setEnabled(true);
  for (let i = 0; i < D.limits.combatBuilds + 3; i++) { h.raw(build({ effective: { damage: 1 + i / 1000 } })); h.d.captureBuild('refit'); }
  let c = combat(h); assert.equal(c.builds.length, D.limits.combatBuilds); assert.equal(c.dropped.builds, 3); assert.equal(c.builds[0].id, 4);
  for (let i = 0; i < D.limits.combatPhases + 4; i++) { const t = {}; h.d.trackTarget(t, { kind: 'boss', type: 0, phase: 1, maxHp: 1 }); h.d.finishTarget(t, 'scripted'); }
  c = combat(h); assert.equal(c.phases.length, D.limits.combatPhases); assert.equal(c.dropped.phases, 4); assert.equal(c.totals.scripted, D.limits.combatPhases + 4);
});

check('target/source/context aggregate caps remain exact while session totals continue', () => {
  const h = harness(); h.d.setEnabled(true);
  for (let i = 0; i < D.limits.combatGroups + 5; i++) {
    h.raw(build({ effective: { damage: 1 + i / 1000 } })); h.d.captureBuild('refit'); const t = target(h); tick(h, 1);
    for (const source of ['fighter', 'charge']) h.d.hitTarget(t, { source, zone: 'body', before: 10, after: 9, attempted: 1 });
    h.d.finishTarget(t, 'killed');
  }
  const c = combat(h); assert.equal(c.groups.length, D.limits.combatGroups); assert.equal(c.sources.length, D.limits.combatSources); assert.equal(c.contexts.length, D.limits.combatGroups);
  assert.equal(c.dropped.targetGroups, 5); assert.equal(c.dropped.sourceGroups, (D.limits.combatGroups + 5) * 2 - D.limits.combatSources);
  assert.equal(c.totals.hpRemoved, (D.limits.combatGroups + 5) * 2); assert.equal(c.totals.killed, D.limits.combatGroups + 5);
});

check('malformed measurements and throwing callbacks cannot interrupt gameplay or write arbitrary strings', () => {
  const h = harness({ download: () => { throw new Error('download failure'); } }); h.on(); const t = target(h);
  for (const value of [NaN, Infinity, -1, 0, 2, '1']) assert.equal(h.d.step(value), false);
  assert.equal(h.d.hitTarget(t, { before: NaN, after: 0, attempted: 1 }), false);
  const hostile = new Proxy({}, { get() { throw new Error('private value'); } });
  assert.doesNotThrow(() => h.d.trackTarget({}, hostile)); assert.doesNotThrow(() => h.d.hitTarget(t, hostile)); assert.doesNotThrow(() => h.d.event('pickup', hostile));
  const count = combat(h).builds.length; h.d.setBuild(() => { throw new Error('private build'); }); assert.equal(h.d.captureBuild('refit'), null);
  h.d.setBuild(() => hostile); assert.equal(h.d.captureBuild('refit'), null); assert.equal(combat(h).builds.length, count);
  assert.equal(h.d.save(), null); assert.equal(combat(h).totals.hpRemoved, 0); assert.equal(combat(h).dropped.invalidSteps, 6);
  assert.equal(h.d.event('PRIVATE EVENT', { amount: 10 }), false); assert.ok(!h.d.exportText().includes('private value'));
});

check('persisted logs remain below the byte cap, discard detail explicitly and preserve live totals', () => {
  const h = harness(); h.d.setEnabled(true);
  for (let i = 0; i < 170; i++) {
    h.raw(build({ effective: { damage: 1 + i / 1000 } })); h.d.captureBuild('refit'); const t = {}; h.d.trackTarget(t, { kind: 'boss', type: i % 10, phase: 1, maxHp: 10 });
    tick(h, 1); h.d.hitTarget(t, { source: 'fighter', zone: 'core', before: 10, after: 0, attempted: 12 }); h.d.finishTarget(t, 'killed');
    for (const name of ['pickup', 'reward', 'fire']) h.d.event(name, { source: 'fighter', type: 'gear', amount: 1 });
  }
  const before = combat(h); assert.equal(h.d.persist(), true); const text = h.map.get(D.keys.sessions), saved = JSON.parse(text).at(-1).combat;
  assert.ok(text.length <= D.limits.storedBytes); assert.equal(saved.totals.hpRemoved, 1700); assert.equal(saved.totals.killed, 170);
  assert.ok(saved.dropped.storageEvents + saved.dropped.storageBuilds + saved.dropped.storageSources + saved.dropped.storageGroups > 0);
  assert.deepEqual(combat(h), before, 'Storage trimming must not mutate in-memory evidence');
});

check('historical schema-one sessions remain historical and analyzer never invents combat values', () => {
  const old = { schema: 1, id: 4, startedAt: '2026-11-21T17:21:33.303Z', frames: 10, playedSec: 1, customHistoric: { retained: true } };
  const h = harness({ stored: { [D.keys.enabled]: '1', [D.keys.sessions]: JSON.stringify([old]) } });
  const sessions = h.d.snapshot().sessions; assert.deepEqual(sessions[0], old); assert.equal('combat' in sessions[0], false);
  assert.equal(sessions[1].measurementVersion, 2); assert.equal(sessions[1].combat.schema, 1);
  const legacy = Analyzer.analyzeCombat([old]); assert.equal(legacy.available, false); assert.equal(legacy.performanceOnlySessions, 1); assert.deepEqual(legacy.contexts, []);
  const combined = Analyzer.analyzeCombat(sessions); assert.equal(combined.available, true); assert.equal(combined.performanceOnlySessions, 1);
});

check('analyzer derives connected DPS and kill means using matching contexts, with no escaped TTK', () => {
  const h = harness(); h.on(); const a = target(h); tick(h, 2); h.d.hitTarget(a, { source: 'fighter', before: 10, after: 0, attempted: 13 }); tick(h, 2); h.d.finishTarget(a, 'killed');
  const b = target(h); tick(h, 1); h.d.hitTarget(b, { source: 'fighter', before: 10, after: 8, attempted: 2 }); tick(h, 1); h.d.finishTarget(b, 'escaped');
  const report = Analyzer.analyzeCombat([{ id: 1, combat: combat(h) }]);
  assert.equal(report.targets[0].meanFirstHitToKillSec, 2); assert.equal(report.targets[0].meanSeenToKillSec, 4);
  assert.equal(report.contexts[0].actualHpPerCombatSecond, 2); assert.equal(report.totals.hpRemoved, 12); assert.equal(report.totals.attemptedDamage, 15);
  assert.equal(report.targets[0].escaped, 1); assert.equal(report.targets[0].killTimed, 1); assert.match(report.limitations.join(' '), /not accuracy/);
});

check('turning recording off freezes combat data and clear resets the combat session', () => {
  const h = harness(); h.on(); h.d.event('retry'); tick(h, 1); h.d.setEnabled(false); const c = combat(h);
  h.d.step(1); h.d.captureBuild('refit'); h.d.event('delta'); assert.deepEqual(combat(h), c);
  h.d.clear(); assert.deepEqual(h.d.snapshot().sessions, []); h.d.setEnabled(true); assert.equal(combat(h).seconds, 0); assert.equal(combat(h).totals.killed, 0);
});

const passed = results.filter(x => x.passed).length;
console.log(`${passed}/${results.length} combat diagnostics checks passed.`);
if (passed !== results.length) process.exitCode = 1;
