#!/usr/bin/env node
'use strict';
// Compiled Garage previews run in disposable pilots, against production gear,
// refit and checkpoint paths. They never touch a real browser save.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const filename=path.resolve(__dirname,'verify-game.cjs');
let support=fs.readFileSync(filename,'utf8');
support=support.slice(0,support.indexOf('\ntest(')).replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  compileRunEquipment,applyEquipmentLoadout,garageBuildContext,garageBuildPreview,renderGarageBuildPanel,
  openGarage,garageGearAction,applyRunPerks,
  get equipmentBase(){return equipmentBase},get diagnosticLoadoutForBuild(){return diagnosticLoadout},
  get progression(){return runProgression},get runRuleset(){return runRuleset},
  installPerks(ids){runProgression=runRewards.validate({...runRewards.fresh(),perks:ids});applyRunPerks()},
  buildFixture(){wave=5;beginStage(false,false);t=59;miniBossSpawned=true;stagePostEliteClock=11;miniBoss=boss=null;enemies=[];enemyShots=[];shots=[];pickups=[];stageHazards=[];stageIntro=0;stageApexIntro=-1;stageHazardClock=spawn=999;victoryDelay=null;player.x=145;player.y=H/2;player.inv=0;clearInput();state='playing'},
  liveGarageFixture(){garageRunContext={profile,state:'upgrade',screen:'upgrade',segment:'postElite',loadout:runLoadoutKey()};state='garage'},
`);
const isolated=new Module(filename,module);isolated.filename=filename;isolated.paths=Module._nodeModulePaths(__dirname);
isolated._compile(support+'\nmodule.exports={createGame};\n',filename);
const {createGame}=isolated.exports,results=[];
const plain=value=>JSON.parse(JSON.stringify(value)),near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);
function check(name,fn){try{fn();results.push({name,passed:true});console.log('PASS '+name)}catch(error){results.push({name,passed:false});console.error('FAIL '+name+'\n'+error.stack)}}
function game(ruleset='streamlined-v1'){
  let randomCalls=0,seed=314159;
  const g=createGame({ruleset:'streamlined-v1',prepare(sandbox){sandbox.Math=Object.create(Math);sandbox.Math.random=()=>{randomCalls++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}});
  g.api.start('story',1,ruleset);g.api.buildFixture();g.randomCalls=()=>randomCalls;
  g.api.garage.inventory=[];g.api.garage.equipped={weapon:null,armor:null,engine:null,pod:null};return g;
}
function gear(g,slot,id,intrinsic,stats={},alignment='VANGUARD',power=100){
  const item=g.api.normalizeGearItem({id,slot,tier:4,name:id,power,alignment,stats:{},gunVariant:slot==='weapon'?intrinsic:null,trait:slot==='weapon'?null:intrinsic});
  // Explicit fixtures also exercise over-cap math without relying on loot RNG.
  item.stats={...stats};item.power=power;g.api.garage.inventory.push(item);return item;
}
function equip(g,...items){for(const item of items)g.api.garage.equipped[item.slot]=item.id}
function items(g){return ['weapon','armor','engine','pod'].map(slot=>g.api.garage.inventory.find(item=>item.id===g.api.garage.equipped[slot])).filter(Boolean)}
function snapshot(g){return JSON.stringify({player:g.api.player,garage:g.api.garage,profile:g.api.profile,storage:[...g.storage],loadout:g.api.diagnosticLoadoutForBuild,progression:g.api.progression,ruleset:g.api.runRuleset,state:g.api.state,wave:g.api.wave,random:g.randomCalls()})}
function parity(actual,preview,keys){for(const key of keys){if(typeof preview[key]==='number')near(actual[key],preview[key]);else assert.deepEqual(plain(actual[key]),plain(preview[key]),key)}near(actual.pod.r,preview.pod.r)}
function descendants(node){return [node,...node.children.flatMap(descendants)]}

check('compiled totals use multiplicative rolls, Signal Power, sets, intrinsic pairs and real caps',()=>{
  const g=game(),a=g.api;
  const weapon=gear(g,'weapon','siege','siege',{damagePct:10,chargePct:10,critPct:12},'VANGUARD',180);
  const armor=gear(g,'armor','capacitor','capacitor',{hull:1,evadePct:11,shields:2},'VANGUARD',180);
  const engine=gear(g,'engine','vector','vector',{speedPct:10},'VANGUARD',180);
  const pod=gear(g,'pod','relay','relay',{podDamagePct:10,podSize:1},'VANGUARD',180);equip(g,weapon,armor,engine,pod);
  const source=plain(a.player),result=a.compileRunEquipment(source,items(g),{mode:'story',ruleset:'streamlined-v1',progression:a.progression,newRun:true}),p=result.player;
  near(p.damage,1.1*1.05*1.03);near(p.chargeDamage,1.12);near(p.chargeSpeed,1.1);near(p.weakDamage,1.04);near(p.podDamage,1.1*1.03);near(p.rearForce,1.08*1.08);near(p.podMove,1.12*1.06);near(p.speed,255*1.1);
  assert.equal(p.critChance,.08);assert.equal(p.evade,.08);assert.equal(p.maxHp,4);assert.equal(p.hp,4);assert.equal(p.shield,2);assert.equal(p.pod.r,14);assert.equal(p.shieldedChargeBonus,.06);assert.equal(p.signalPower,180);
  assert.deepEqual(plain(result.loadout.pairs),['chargedBastion','rearGuard']);assert.deepEqual(source,plain(a.player));
});

check('candidate comparison changes neither equipment, resources, diagnostics, progression, saves nor RNG',()=>{
  const g=game(),a=g.api;equip(g,gear(g,'weapon','old','core',{damagePct:5}));
  const candidate=gear(g,'weapon','candidate','siege',{damagePct:7,chargePct:6},'VECTOR');a.installPerks(['secondChance','precisionRelay']);
  Object.assign(a.player,{hp:2,shield:1,dose:43,secondChanceReady:false,lootSurge:3,lootSurgeStrength:.1});a.liveGarageFixture();a.renderGarage();
  const before=snapshot(g);for(let i=0;i<8;i++){const preview=a.garageBuildPreview(candidate);assert.equal(preview.context.kind,'round');assert.equal(preview.next.hp,2);assert.equal(preview.next.shield,1);assert.equal(preview.next.dose,43);assert.equal(preview.next.secondChanceReady,false)}
  assert.equal(snapshot(g),before);
  const compare=descendants(g.find('#gear-inventory')).find(node=>node.dataset.gearCompare===candidate.id);assert.ok(compare);compare.onclick();
  assert.match(g.find('#garage-build-panel').innerHTML,/IF YOU EQUIP/);assert.equal(snapshot(g),before);g.find('#garage-compare-close').onclick();assert.equal(snapshot(g),before);
});

check('live selected-loadout preview matches actual refit while current kit and spent protection survive',()=>{
  const g=game(),a=g.api;equip(g,gear(g,'weapon','original','core',{damagePct:3}),gear(g,'armor','old-ablative','ablative',{hull:1}));a.rebuildRunLoadout();a.installPerks(['secondChance','coreSurge']);
  Object.assign(a.player,{hp:2,shield:1,dose:47,laserColor:'yellow',laserLevel:2,missileLevel:2,bits:2,secondChanceReady:false,ablativeReady:false,loadoutAblativeSpentStage:5});a.player.pod.owned=true;a.player.pod.dockSide='rear';a.liveGarageFixture();
  const candidate=gear(g,'weapon','new-siege','siege',{damagePct:7,chargePct:6});const preview=a.garageBuildPreview(candidate);assert.equal(preview.context.newRun,false);assert.equal(preview.next.ablativeReady,false);assert.equal(preview.next.secondChanceReady,false);
  const live=a.player,pod=a.player.pod;equip(g,candidate);a.rebuildRunLoadout();assert.equal(a.player,live);assert.equal(a.player.pod,pod);parity(a.player,preview.next,Object.keys(a.equipmentBase));
  assert.equal(a.player.hp,2);assert.equal(a.player.shield,1);assert.equal(a.player.dose,47);assert.equal(a.player.laserColor,'yellow');assert.equal(a.player.laserLevel,2);assert.equal(a.player.missileLevel,2);assert.equal(a.player.bits,2);assert.equal(a.player.pod.dockSide,'rear');assert.equal(a.player.ablativeReady,false);assert.equal(a.player.secondChanceReady,false);
  const selected=a.garageBuildPreview();near(selected.current.damage,preview.next.damage);assert.equal(selected.current.shield,1);
});

check('menu preview starts fresh instead of importing old run perks, damage, resources or Surge',()=>{
  const g=game(),a=g.api;equip(g,gear(g,'weapon','menu-siege','siege',{damagePct:6}),gear(g,'armor','menu-armor','capacitor',{shields:1},'AEGIS'),gear(g,'engine','menu-engine','vector',{},'AEGIS'));
  a.installPerks(['secondChance','precisionRelay']);Object.assign(a.player,{damage:7,maxHp:9,hp:1,shield:4,dose:99,lootSurge:4,speed:999,chargeSpeed:8});a.goMenu();a.selectRunMode('story');a.openGarage();
  const preview=a.garageBuildPreview();assert.equal(preview.context.kind,'new');assert.equal(preview.current.maxHp,3);assert.equal(preview.current.hp,3);assert.equal(preview.current.shield,2);assert.equal(preview.current.dose,0);assert.equal(preview.current.secondChance,false);assert.equal(preview.current.weakBreakDose,0);near(preview.current.damage,1.06);assert.equal(preview.current.speed,255);assert.equal(preview.current.chargeSpeed,1);
  const expected=preview.current;a.start('story');parity(a.player,expected,Object.keys(a.equipmentBase));assert.equal(a.player.hp,expected.hp);assert.equal(a.player.shield,expected.shield);
  a.goMenu();a.selectRunMode('rush');a.openGarage();const rush=a.garageBuildPreview();assert.equal(rush.current.maxHp,8);assert.equal(rush.current.hp,8);assert.equal(rush.current.shield,3);a.start('rush');assert.equal(a.player.maxHp,rush.current.maxHp);assert.equal(a.player.shield,rush.current.shield);
});

check('checkpoint preview uses recorded hull, shields, kit and perks rather than the dead player',()=>{
  const g=game(),a=g.api;a.installPerks(['secondChance','deltaReserve']);Object.assign(a.player,{hp:2,shield:1,dose:39,secondChanceReady:false,laserColor:'blue',laserLevel:3,bits:2});a.saveRunCheckpoint('postElite');
  Object.assign(a.player,{hp:1,inv:0,shield:0,evade:0,ablativeReady:false,secondChanceReady:false});a.damage(1,{kind:'projectile',pressureLance:true,piercing:true});assert.equal(a.state,'gameover');g.find('#garage-btn').onclick();
  const candidate=gear(g,'armor','retry-hull','ablative',{hull:1,shields:2});const before=snapshot(g),preview=a.garageBuildPreview(candidate);assert.equal(preview.context.kind,'retry');assert.equal(preview.next.hp,2);assert.equal(preview.next.shield,1);assert.equal(preview.next.dose,39);assert.equal(preview.next.secondChanceReady,false);assert.equal(preview.next.surplusDose,5);assert.equal(snapshot(g),before);
  equip(g,candidate);g.find('#garage-launch-btn').onclick();assert.equal(a.state,'playing');parity(a.player,preview.next,Object.keys(a.equipmentBase));assert.equal(a.player.hp,2);assert.equal(a.player.shield,1);assert.equal(a.player.dose,39);
});

check('comparison names synergy gains/losses and applies gear only through the explicit Equip action',()=>{
  const g=game(),a=g.api;equip(g,gear(g,'weapon','sync','sync',{},'AEGIS'),gear(g,'pod','siphon','siphon',{},'AEGIS'),gear(g,'armor','capacitor','capacitor',{},'VANGUARD'));
  const candidate=gear(g,'weapon','siege-choice','siege',{damagePct:5},'VANGUARD');a.liveGarageFixture();a.renderGarage();const before=plain(a.garage.equipped),liveDamage=a.player.damage;
  const compare=descendants(g.find('#gear-inventory')).find(node=>node.dataset.gearCompare===candidate.id);assert.ok(compare);compare.onclick();const markup=g.find('#garage-build-panel').innerHTML;
  assert.match(markup,/SELECTED LOADOUT/);assert.match(markup,/data-build-effect="damage"/);assert.match(markup,/data-build-effect="shieldedChargeBonus"/);assert.match(markup,/Activates CHARGED BASTION/);assert.match(markup,/Removes ABSORPTION CIRCUIT/);assert.match(markup,/Adds VANGUARD 2-piece bonus/);assert.match(markup,/Removes AEGIS 2-piece bonus/);assert.match(markup,/Gives up POD SYNCHRONIZER/);assert.deepEqual(plain(a.garage.equipped),before);assert.equal(a.player.damage,liveDamage);
  g.find('#garage-compare-equip').onclick();assert.equal(a.garage.equipped.weapon,candidate.id);assert.equal(a.player.damage,liveDamage,'equipment applies only on leaving live Garage');assert.doesNotMatch(g.find('#garage-build-panel').innerHTML,/IF YOU EQUIP/);
});

check('real caps and lower charge time prevent misleading gains',()=>{
  const g=game(),a=g.api;equip(g,gear(g,'weapon','at-cap','siege',{critPct:8,chargePct:5}));const candidate=gear(g,'weapon','over-cap','siege',{critPct:20,chargePct:10});a.liveGarageFixture();const preview=a.garageBuildPreview(candidate),crit=preview.rows.find(row=>row.key==='critChance'),charge=preview.rows.find(row=>row.key==='chargeSeconds');
  assert.equal(crit.current,'8%');assert.equal(crit.next,'8%');assert.equal(crit.changed,false);assert.ok(charge.after<charge.before);assert.equal(charge.better,true);
  const compare=descendants((a.renderGarage(),g.find('#gear-inventory'))).find(node=>node.dataset.gearCompare===candidate.id);compare.onclick();assert.doesNotMatch(g.find('#garage-build-panel').innerHTML,/data-build-effect="critChance"/);assert.match(g.find('#garage-build-panel').innerHTML,/cap 8%/);
});

check('legacy stats preview is repeatable without regranting recovery, shields, Delta or spent guards',()=>{
  const g=game('classic-v1'),a=g.api;a.player.skills={v1:true,a1:true,a2:true,a6:true,p3:true};a.player.retrofits={fieldPatch:3,aegisReserve:1,chargeBaffle:1,doseLoop:1};Object.assign(a.player,{hp:2,shield:0,dose:17,secondChance:true,secondChanceReady:false,ablativeOwned:true,ablativeReady:false});equip(g,gear(g,'armor','classic-ablative','ablative',{shields:2}));a.liveGarageFixture();
  const candidate=gear(g,'weapon','classic-siege','siege',{damagePct:5});const before=snapshot(g);let preview;for(let i=0;i<5;i++)preview=a.garageBuildPreview(candidate);assert.equal(snapshot(g),before);assert.equal(preview.next.hp,2);assert.equal(preview.next.shield,0);assert.equal(preview.next.dose,17);assert.equal(preview.next.secondChanceReady,false);assert.equal(preview.next.ablativeReady,false);near(preview.next.chargeSpeed,1.05*1.06);near(preview.next.doseGain,1.06);assert.equal(preview.next.pod.r,14);
  equip(g,candidate);a.rebuildRunLoadout();parity(a.player,preview.next,Object.keys(a.equipmentBase));assert.equal(a.player.hp,2);assert.equal(a.player.shield,0);assert.equal(a.player.dose,17);assert.equal(a.player.secondChanceReady,false);assert.equal(a.player.ablativeReady,false);
});

const failed=results.filter(result=>!result.passed);console.log(`${results.length-failed.length} Garage build checks passed, ${failed.length} failed`);if(failed.length)process.exitCode=1;
