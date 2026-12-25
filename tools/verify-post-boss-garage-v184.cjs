#!/usr/bin/env node
'use strict';
// Real reward, save and refit handlers in disposable VM pilots. No real saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(file,'utf8').split('const game = createGame();')[0];
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
 get progression(){return runProgression},get garageRunContext(){return garageRunContext},get runSegment(){return runSegment},get runEpoch(){return runEpoch},
 chooseRunService,chooseRunPerk,renderRunService,renderRunPerks,
 installRoundPerks(ids){runProgression=runRewards.validate({...runRewards.fresh(),perks:ids});applyRunPerks()},
`);
const loader=new Module(file,module);loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',file);
const fitPart=(a,id,tier=0,extras=[])=>{const kept=a.garageParts.keep(a.garage,a.garageParts.made(id,tier,extras));a.garageParts.fit(a.garage,kept.id);return kept.id};
const createGame=loader.exports.createGame,results=[],plain=v=>JSON.parse(JSON.stringify(v));
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL '+name+'\n'+e.stack)}}
function game(mode='story',classic=false){const g=createGame({ruleset:'streamlined-v1'});g.api.start(mode,1,classic?'classic-v1':'streamlined-v1');return g}
function reload(g){const r=createGame({ruleset:'streamlined-v1',initialStorage:[...g.storage]});r.api.loadGame();return r}
function apex(g,epic=false){if(epic)g.api.makeEpicBoss(0,0);else g.api.makeBoss();g.api.handleBossDefeat(g.api.boss);g.api.flushVictoryDelay()}
function forward(g){g.find('#garage-launch-btn').onclick()}
function frozenRun(a){return plain({wave:a.wave,hp:a.player.hp,shield:a.player.shield,dose:a.player.dose,rank:a.player.rank,stats:a.runStats,parts:a.garage.parts.map(x=>x.id),alloy:a.garage.materials,progress:a.progression})}

check('severed parts survive the victory beat and clear on departure from the reward Garage',()=>{
 for(const mode of ['story','rush']){
  const g=game(mode),a=g.api;
  if(mode==='rush')a.flushBossArrival();else a.makeBoss();
  const b=a.boss,node=a.activeWeakNodes(b)[2];
  a.damageWeakNode(b,node,node.hp);
  assert.ok(a.bossFragments.length>0,'Breaking a Bloodstar tentacle releases its sprite');
  a.handleBossDefeat(b);assert.ok(a.bossFragments.length>0);a.flushVictoryDelay();
  assert.equal(a.state,'garage');forward(g);a.chooseRunPerk(a.progression.offer[0]);
  assert.equal(a.wave,2);assert.equal(a.state,'playing');
  assert.equal(a.bossFragments.length,0);assert.equal(a.debris.length,0);assert.equal(a.particles.length,0);
  a.update(1/120);assert.equal(a.bossFragments.length,0);
 }
});

check('an actual elite victory opens recovery directly; an optional Garage visit keeps the same paused reward',()=>{
 const g=game(),a=g.api,focus=[];g.find('#garage-return-note').focus=options=>focus.push(options);a.makeMiniBoss();a.miniBoss.hp=0;a.update(1/120);a.flushVictoryDelay();assert.equal(a.state,'upgrade');assert.equal(a.runSegment,'module');assert.equal(a.progression.pending,'service');assert.equal(a.garage.parts.length,1);assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));assert.equal(a.garageRunContext,null);assert.deepEqual(plain(focus),[]);
 const before=frozenRun(a),time=a.time;a.loop(1000);a.loop(9000);assert.equal(a.time,time);assert.deepEqual(frozenRun(a),before);assert.equal(a.openRoundGarage(),true);assert.equal(a.state,'garage');assert.equal(a.garageRunContext.state,'upgrade');assert.equal(g.find('#garage-launch-btn').textContent,'NEXT: CHOOSE RECOVERY');assert.match(g.find('#garage-return-note').textContent,/Fit parts here.*choose one recovery service.*go on to the boss.*do not refill hull or shields/);assert.deepEqual(plain(focus),[{preventScroll:true}]);forward(g);assert.equal(a.state,'upgrade');assert.deepEqual(frozenRun(a),before);a.chooseRunService('skip');assert.equal(a.state,'playing');assert.equal(a.bossFragments.length,0);assert.equal(a.debris.length,0);assert.equal(a.particles.length,0);assert.equal(a.profile.checkpoint.segment,'postElite');assert.equal(a.runStats.miniBosses,1);
});
check('an actual apex opens Garage with loot once; refit retains resources and returns to the same draft',()=>{
 const g=game(),a=g.api,focus=[];g.find('#garage-return-note').focus=options=>focus.push(options);a.player.hp=2;a.player.shield=1;a.player.dose=41;apex(g);assert.equal(a.state,'garage');assert.equal(g.find('#garage-launch-btn').textContent,'NEXT: CHOOSE RUN PERK');assert.match(g.find('#garage-return-note').textContent,/choose a perk for this run and depart for Mission 3\./);assert.deepEqual(plain(focus),[{preventScroll:true}]);assert.equal(g.find('#garage-return-note').tabIndex,-1);assert.equal(g.find('#garage').scrollTop,0);assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));const before=frozenRun(a),offers=plain(a.progression.offer),player=a.player;
 fitPart(a,'spore',2);forward(g);assert.equal(a.state,'skilltree');assert.equal(a.player,player);assert.equal(a.gunKit().kind,'spore');assert.deepEqual(plain(a.progression.offer),offers);assert.equal(a.player.hp,before.hp);assert.equal(a.player.shield,before.shield);assert.equal(a.player.dose,before.dose);assert.equal(a.runStats.normalBosses,1);assert.equal(g.find('#tree-continue').textContent,'DEPART WITH CURRENT BUILD');a.chooseRunPerk(offers[0]);assert.equal(a.wave,2);assert.equal(a.state,'playing');assert.equal(a.runStats.normalBosses,1);assert.equal(a.garage.parts.length,2);
});
check('pending elite reloads to recovery and apex reloads to Garage without rerolling or duplicating loot/resources',()=>{
 for(const kind of['elite','apex']){const g=game(),a=g.api;a.player.hp=1;a.player.shield=0;if(kind==='elite'){a.makeMiniBoss();a.miniBoss.hp=0;a.update(1/120);a.flushVictoryDelay()}else apex(g);const before=frozenRun(a),checkpoint=plain(a.profile.checkpoint),r=reload(g),b=r.api;assert.equal(b.state,kind==='elite'?'upgrade':'garage');assert.ok(b.validateRunCheckpoint(b.profile.checkpoint));assert.deepEqual(frozenRun(b),before);assert.deepEqual(plain(b.profile.checkpoint.progression),checkpoint.progression);if(kind==='elite'){assert.equal(b.garageRunContext,null);b.openRoundGarage();assert.equal(b.state,'garage')}forward(r);assert.equal(b.state,kind==='elite'?'upgrade':'skilltree');assert.deepEqual(frozenRun(b),before)}
});
check('Garage Main Menu and repeated visits preserve the same pending reward and spent stage protection',()=>{
 const g=game(),a=g.api;a.installRoundPerks(['secondChance','fieldNanites']);a.player.hp=1;a.player.secondChanceReady=false;apex(g);assert.equal(a.player.hp,2);const before=frozenRun(a);g.find('#garage-back-btn').onclick();assert.equal(a.state,'menu');assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));a.loadGame();assert.equal(a.state,'garage');assert.deepEqual(frozenRun(a),before);assert.equal(a.player.secondChanceReady,false);forward(g);assert.equal(a.state,'skilltree');a.openRoundGarage();forward(g);assert.equal(a.player.hp,2);assert.equal(a.player.secondChanceReady,false);assert.equal(a.runStats.normalBosses,1);assert.equal(a.garage.parts.length,1);
});
check('Rush, replay and final Story victories route through Garage before continuing or finishing',()=>{
 for(const route of['rush','replay','final-story','final-rush']){const g=game(route.includes('rush')?'rush':'story'),a=g.api;if(route==='replay'){a.profile.progress.missionsCleared[3]=true;a.start('replay',4)}else if(route.startsWith('final'))a.setWave(10);const wave=a.wave;apex(g);assert.equal(a.state,'garage');assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));const final=route!=='rush';assert.equal(g.find('#garage-launch-btn').textContent,final?'NEXT: FINISH RUN':'NEXT: CHOOSE RUN PERK');forward(g);assert.equal(a.state,'skilltree');a.closeSkillTree();assert.equal(a.state,final?'complete':'playing');assert.equal(a.wave,final?wave:2);assert.equal(a.runStats.normalBosses,1);if(final)assert.equal(a.profile.checkpoint,null)}
});
check('a secret boss banks its exotic once and restores the same pending Garage route',()=>{
 const g=game(),a=g.api;apex(g,true);assert.equal(a.state,'garage');assert.equal(a.garage.parts.length,1);assert.equal(a.garage.parts[0].tier,4);assert.equal(a.runStats.epicBosses,1);const r=reload(g),b=r.api;assert.equal(b.state,'garage');assert.equal(b.garage.parts.length,1);assert.equal(b.runStats.epicBosses,1);forward(r);b.closeSkillTree();assert.equal(b.wave,2);assert.equal(b.garage.parts.length,1);
});
check('classic Field Module choices keep their exact elements across optional Garage visits',()=>{
 const g=game('story',true),a=g.api;a.presentTacticalRetrofit();assert.equal(a.state,'upgrade');assert.equal(a.garageRunContext,null);const cards=[...g.find('#upgrade-cards').children],before=frozenRun(a);a.openRoundGarage();assert.equal(a.state,'garage');assert.equal(g.find('#garage-launch-btn').textContent,'NEXT: CHOOSE FIELD MODULE');forward(g);assert.equal(a.state,'upgrade');assert.deepEqual(frozenRun(a),before);assert.deepEqual([...g.find('#upgrade-cards').children],cards);a.openRoundGarage();forward(g);assert.deepEqual([...g.find('#upgrade-cards').children],cards);assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));
});
check('Dev Lab, practice and ordinary in-flight perk inspection never trigger an automatic refit',()=>{
 const g=game(),a=g.api;a.openSkillTree();assert.equal(a.state,'skilltree');assert.equal(a.openRoundGarage(),false);a.goMenu();a.startBossLab(0);a.handleBossDefeat(a.boss);a.flushVictoryDelay();assert.equal(a.state,'bosslab');a.presentTacticalRetrofit();assert.notEqual(a.state,'garage');assert.equal(a.garageRunContext,null);g.sandbox.STARFIGHTER_TRAINING_SANDBOX=true;assert.equal(a.openRoundGarage(),false);
});
const failed=results.filter(r=>!r.passed).length;fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts/post-boss-garage-v184-verification.json'),JSON.stringify({sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'game.js'))).digest('hex'),passed:results.length-failed,failed,results,limits:'Native production lifecycle with disposable VM profiles. Browser layout and real controller input require separate review.'},null,2)+'\n');console.log(`${results.length-failed} post-boss Garage groups passed, ${failed} failed`);if(failed)process.exitCode=1;
