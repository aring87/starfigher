#!/usr/bin/env node
'use strict';
// Production combat/update/save handlers in disposable VM pilots. Fixtures only
// position actors and suppress unrelated spawns; they do not replace damage hooks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(file,'utf8');support=support.slice(0,support.indexOf('\ntest('));
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  beginEpicRitual,finishEpicRitual,get diagnosticGuardians(){return epicHeavies},
  get diagnosticRetrofits(){return tacticalRetrofits},
  diagnosticFieldFixture(){
    enemies=[];shots=[];enemyShots=[];pickups=[];boss=null;miniBoss=null;epicHeavies=[];stageHazards=[];
    miniBossSpawned=false;stageIntro=0;stageHazardClock=spawn=999;stageApexIntro=-1;stagePostEliteClock=-1;victoryDelay=null;
    Object.assign(player,{x:145,y:270,inv:999,laserLevel:0,laserColor:null,missileLevel:0,bits:0});player.pod.owned=false;
  },
  diagnosticBossFixture(){
    makeBoss();Object.assign(boss,{x:715,y:270,intro:0,phaseTransition:0,weakOpen:false,weakTimer:999,cool:999,clock:1});
    stageApexIntro=-1;stageIntro=0;stageHazards=[];stageHazardClock=spawn=999;victoryDelay=null;player.inv=999;return boss;
  },
`);
const isolated=new Module(file,module);isolated.filename=file;isolated.paths=Module._nodeModulePaths(__dirname);isolated._compile(support+'\nmodule.exports={createGame};',file);
const{createGame}=isolated.exports,results=[],plain=value=>JSON.parse(JSON.stringify(value)),near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`),step=1/120;
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
function boot({enabled=true,initialStorage}={}){
 let seed=12497,calls=0;
 const g=createGame({ruleset:'streamlined-v1',initialStorage,prepare(sandbox){const math=Object.create(Math);math.random=()=>{calls++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};sandbox.Math=math;sandbox.Date=class extends Date{static now(){return 1800000000000}}}});
 g.rng=()=>({seed,calls});g.api.diagnostics.setEnabled(enabled);return g;
}
function field(options){const g=boot(options);g.api.start('story');g.api.diagnosticFieldFixture();return g}
const combat=g=>g.api.diagnostics.snapshot().sessions.at(-1).combat;
function enemy(a,{x=350,y=120,hp=2,...rest}={}){const target={x,y,hp,maxHp:hp,r:10,speed:0,type:'wing',phase:0,cool:999,c:'#fff',...rest};a.enemies.push(target);return target}
function shot(a,target,{d=20,...rest}={}){const view={x:target.x,y:target.y,vx:0,vy:0,r:3,d,...rest};a.shots.push(view);return view}
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value)}return value}

check('ordinary overkill records one native hit, full spawn health, and actual HP removed',()=>{
 const g=field(),a=g.api,target=enemy(a,{hp:2});shot(a,target);shot(a,target);a.update(step);
 const c=combat(g),group=c.groups.find(row=>row.kind==='enemy');assert.equal(target.dead,true);assert.equal(c.totals.hits,1);assert.equal(c.totals.killed,1);assert.equal(c.totals.hpRemoved,2);assert.equal(c.totals.attemptedDamage,20);assert.equal(c.totals.unappliedDamage,18);assert.equal(group.maxHp,2);assert.equal(group.killTimed,1);assert.equal(c.dropped.invalidHits,0);assert.equal(c.dropped.untrackedHits,0);
});

check('escaped and contact removals never become weapon kills or kill-time samples',()=>{
 const g=field(),a=g.api,escaped=enemy(a,{x:20,hp:3});a.update(step);escaped.x=-41;
 const contact=enemy(a,{x:a.player.x,y:a.player.y,hp:3});shot(a,contact);a.update(step);const c=combat(g);
 assert.equal(c.totals.escaped,1);assert.equal(c.totals.contact,1);assert.equal(c.totals.killed,0);assert.equal(c.totals.hits,0);assert.equal(c.totals.hpRemoved,0);assert.equal(c.groups.reduce((sum,row)=>sum+row.killTimed,0),0);assert.equal(a.enemies.includes(escaped),false);assert.equal(contact.dead,true);
});

check('boss armor, protected hits and exposed cores preserve weapon sources and exact damage pools',()=>{
 const g=field(),a=g.api,b=a.diagnosticBossFixture(),initial=b.hp;a.diagnosticTrack(b);a.damageBossArmor(b,{d:8,y:b.y,missile:true});near(b.hp,initial-2);
 const node=a.activeWeakNodes(b).find(node=>!node.destroyed);a.damageWeakNode(b,node,3,'core','charge');b.intro=1;a.damageBossArmor(b,{d:9,y:b.y,pod:true,forceColor:'#4ef5ff'});
 const c=combat(g),armor=c.sources.find(row=>row.zone==='armor'),core=c.sources.find(row=>row.zone==='core'),protectedHit=c.sources.find(row=>row.zone==='protected');assert.equal(c.totals.hits,3);near(c.totals.hpRemoved,5);assert.equal(armor.source,'missile');near(armor.hpRemoved,2);assert.equal(core.source,'charge');near(core.hpRemoved,3);assert.equal(protectedHit.hpRemoved,0);assert.equal(c.groups.find(row=>row.kind==='boss').type,0);
});

check('two native boss phases report one phase clear and one kill without combining their health pools',()=>{
 const g=field(),a=g.api,b=a.diagnosticBossFixture(),phaseHp=b.max/2;a.update(step);
 for(const node of a.activeWeakNodes(b))if(!node.destroyed)a.damageWeakNode(b,node,node.hp,'core','fighter');a.update(step);assert.equal(b.phase,2);assert.equal(combat(g).totals.phaseClears,1);
 b.phaseTransition=0;b.cool=999;a.update(step);for(const node of a.activeWeakNodes(b))if(!node.destroyed)a.damageWeakNode(b,node,node.hp,'core','force-yellow');a.update(step);
 const c=combat(g);assert.equal(a.boss,null);assert.equal(c.totals.phaseClears,1);assert.equal(c.totals.killed,1);assert.equal(c.phases.length,2);near(c.phases[0].hpRemoved,phaseHp);near(c.phases[1].hpRemoved,phaseHp);assert.equal(c.phases[0].phase,1);assert.equal(c.phases[1].phase,2);assert.equal(c.phases[0].outcome,'phase-clear');assert.equal(c.phases[1].outcome,'killed');assert.equal(c.dropped.untrackedHits,0);
});

check('Delta, native Force contact, Force blocks and Bit blocks have separate counters and sources',()=>{
 const g=field(),a=g.api;enemy(a,{hp:3});a.player.dose=100;a.activateDelta();a.update(step);let c=combat(g);assert.equal(c.eventCounts.delta.count,1);assert.equal(c.sources.find(row=>row.source==='delta').hpRemoved,3);assert.equal(c.totals.killed,1);
 a.player.pod.owned=true;a.player.pod.mode='docked';a.player.pod.dockSide='front';a.player.podDamage=2;const target=enemy(a,{x:a.player.x+50,y:a.player.y,hp:10});a.update(.01);near(target.hp,9.44);c=combat(g);near(c.sources.find(row=>row.source==='force-contact').hpRemoved,.56);
 a.enemies.length=0;a.enemyShots.push({x:a.player.x+50,y:a.player.y,r:3,vx:0,vy:0,damage:1});a.update(step);assert.equal(combat(g).eventCounts['force-block'].count,1);
 a.player.bits=1;const t=a.time+step,bit={x:a.player.x-2+Math.cos(t*2.2)*3,y:a.player.y-31+Math.sin(t*2.2)*4};a.enemyShots.push({...bit,r:3,vx:0,vy:0,damage:1});a.update(step);assert.equal(combat(g).eventCounts['bit-block'].count,1);
});

check('run, refit and checkpoint snapshots describe applied stats and mark unknown historical equipment honestly',()=>{
 const g=boot(),a=g.api,item=a.normalizeGearItem({id:'private-weapon',slot:'weapon',tier:2,rarity:'rare',name:'PRIVATE NAME MUST NOT EXPORT',gunVariant:'siege',alignment:'VANGUARD',power:112,stats:{damagePct:5,chargePct:6}});a.garage.inventory.push(item);a.garage.equipped.weapon=item.id;a.start('story');let build=combat(g).builds.at(-1);assert.equal(build.equipmentKnown,true);assert.equal(build.equipment[0].intrinsic,'siege');assert.equal(build.equipment[0].stats.damagePct,5);near(build.effective.damage,a.player.damage);near(build.effective.chargeSpeed,a.player.chargeSpeed);
 const replacement=a.normalizeGearItem({id:'private-new-weapon',slot:'weapon',tier:3,gunVariant:'core',alignment:'AEGIS',power:120,stats:{damagePct:6}});a.garage.inventory.push(replacement);a.garage.equipped.weapon=replacement.id;a.rebuildRunLoadout();build=combat(g).builds.at(-1);assert.equal(build.reason,'refit');assert.equal(build.equipment[0].intrinsic,'core');assert.equal(build.equipment[0].rarity,'superrare');assert.equal(build.equipment[0].stats.damagePct,replacement.stats.damagePct);near(build.effective.damage,a.player.damage);
 a.saveRunCheckpoint('mission');const recordedDamage=a.player.damage;a.garage.equipped.weapon=item.id;a.saveProfile();const resumed=boot({initialStorage:[...g.storage]});resumed.api.loadGame();build=combat(resumed).builds.at(-1);assert.equal(build.reason,'checkpoint-load');assert.equal(build.equipmentKnown,false);assert.equal(build.equipmentBasis,'checkpoint-unknown');assert.equal(build.equipment.length,0);assert.equal(build.sets.length,0);assert.equal(build.pairs.length,0);near(build.effective.damage,recordedDamage);assert.ok(!JSON.stringify(combat(resumed)).includes('PRIVATE NAME MUST NOT EXPORT'));assert.ok(!JSON.stringify(combat(resumed)).includes('private-weapon'));
});

check('build descriptions are read-only even with frozen player and gear',()=>{
 const g=field(),a=g.api,prior=JSON.stringify({player:a.player,garage:a.garage,profile:a.profile,storage:[...g.storage]}),rng=g.rng();freeze(a.player);freeze(a.garage);for(let n=0;n<10;n++){const view=a.diagnosticBuild();assert.equal(view.resources.hp,a.player.hp);assert.equal(view.effective.damage,a.player.damage)}assert.equal(JSON.stringify({player:a.player,garage:a.garage,profile:a.profile,storage:[...g.storage]}),prior);assert.deepEqual(g.rng(),rng);
});

check('diagnostics off and on preserve RNG consumption and native combat outcomes',()=>{
 const run=enabled=>{const g=field({enabled}),a=g.api;a.player.pod.owned=true;a.player.podDamage=1.05;a.player.pod.mode='docked';a.player.pod.dockSide='front';a.player.laserColor='blue';a.player.laserLevel=1;a.player.bits=1;enemy(a,{x:350,y:120,hp:2});shot(a,a.enemies[0],{d:9});enemy(a,{x:a.player.x+50,y:a.player.y,hp:10});a.fire(.5);for(let i=0;i<30;i++)a.update(step);a.player.inv=0;a.player.shield=0;a.damage(1,{kind:'projectile'});return{rng:g.rng(),player:plain(a.player),enemies:plain(a.enemies),shots:plain(a.shots),pickups:plain(a.pickups),stats:plain(a.runStats),profile:plain(a.profile)}};
 const off=run(false),on=run(true);assert.deepEqual(on,off);return{randomCalls:on.rng.calls};
});

check('accepted classic midfight skill changes capture their actual config before the next hit',()=>{
 const g=field(),a=g.api;a.start('story',1,'classic-v1');a.diagnosticFieldFixture();const target=enemy(a,{hp:5});shot(a,target,{d:1});a.update(step);const initial=combat(g).currentBuild;
 a.player.skillPoints=2;a.openSkillTree();a.learnSkill(a.skillPaths[0].nodes[0]);a.learnSkill(a.skillPaths[0].nodes[1]);a.closeSkillTree();a.update(step);
 const current=combat(g).builds.find(build=>build.id===combat(g).currentBuild);assert.notEqual(current.id,initial);near(current.effective.damage,a.player.damage);near(current.effective.weakDamage,a.player.weakDamage);near(a.player.damage,1.04);near(a.player.weakDamage,1.04);
 a.fire(1);const emitted=a.shots.at(-1);emitted.x=target.x;emitted.y=target.y;a.update(step);const c=combat(g);assert.equal(c.totals.mixedBuildKills,1);assert.equal(c.groups.reduce((sum,row)=>sum+row.killTimed,0),0);assert.equal(c.sources.find(row=>row.source==='charge').build,current.id);
 const count=c.builds.length;a.learnSkill(a.skillPaths[0].nodes[1]);assert.equal(combat(g).builds.length,count,'Rejected or already owned choices cannot create a configuration');
});

check('accepted classic retrofit captures the resumed kit immediately without a pickup or encounter change',()=>{
 const g=field(),a=g.api;a.start('story',1,'classic-v1');a.diagnosticFieldFixture();a.update(step);const initial=combat(g).currentBuild;a.presentTacticalRetrofit();const choice=a.diagnosticRetrofits.find(item=>item.key==='chargeBaffle');a.chooseTacticalRetrofit(choice);
 const c=combat(g),current=c.builds.find(build=>build.id===c.currentBuild);assert.notEqual(current.id,initial);near(current.effective.chargeSpeed,a.player.chargeSpeed);near(a.player.chargeSpeed,1.06);assert.equal(current.reason,'reward');
});

check('visible active epic guardians start seen timing before damage and timeout closes their measurement',()=>{
 const g=boot(),a=g.api;a.startEpicBossLab(0);const b=a.boss;Object.assign(b,{x:715,y:270,intro:0,clock:1,cool:999,toxinProtected:true});a.update(step);a.beginEpicRitual(b);const guardian=a.diagnosticGuardians.find(heavy=>heavy.active);for(let n=0;n<20;n++)a.update(step);
 const before=combat(g),observed=before.groups.find(row=>row.type==='guardian');assert.ok(observed,'An active visible guardian must be tracked before its first hit');assert.equal(observed.seen,1);assert.equal(observed.hits,0);assert.equal(before.activeTargets,1);
 shot(a,guardian,{d:1});a.update(step);a.finishEpicRitual(b,false);for(let n=0;n<115;n++)a.update(step);const c=combat(g),group=c.groups.find(row=>row.type==='guardian');assert.equal(a.diagnosticGuardians.length,0);assert.equal(b.phase,2);assert.equal(group.abandoned,1);assert.equal(group.killed,0);assert.equal(group.killTimed,0);assert.equal(c.activeTargets,0,'Timed-out guardian cannot remain active after it is removed');
});

const passed=results.filter(row=>row.passed).length,failed=results.length-passed;
const report={sourceHashes:Object.fromEntries(['game.js','diagnostics.js'].map(name=>[name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')])),passed,failed,results,limits:'Native VM integration with staged targets and private saves. Not human difficulty, real browser timing or physical-controller validation.'};fs.writeFileSync(path.join(root,'artifacts/playtest-hooks-v176-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} playtest hook groups passed, ${failed} failed`);if(failed)process.exitCode=1;
