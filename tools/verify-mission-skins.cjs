'use strict';
// Exercise actual objective events with the game's existing isolated browser fixtures.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const fixture=path.join(__dirname,'verify-game.cjs'),source=fs.readFileSync(fixture,'utf8');
const hooks=`missionPaint,liveries,goalFor,goalProgress,creditGoal,activeGoal,levelList,readPaint,awardPaint,
  updatePods,defeatEnemy,fireFrom,activeWeakNodes,updateEgg,updateDish,updateVigilVoice,
  breakHusk,updateStorm,addHerd,updateHerd,finishStoryLevel,releaseShip,selectPaint,
  get story(){return storyLevel}, setEnding(){endingShown=true},`;
const mod=new Module(fixture,module);mod.filename=fixture;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(source.slice(0,source.indexOf('const pendingTests')).replace('globalThis.__gameTest = {','globalThis.__gameTest = {'+hooks)+'\nmodule.exports=createGame;',fixture);
const game=initialStorage=>mod.exports({exodus:true,ruleset:'streamlined-v1',initialStorage});
const {api:a,find,storage}=game();
const paint=()=>a.garage.cosmetics.paint,dt=1/120;
a.profile.progress.missionsCleared.fill(true);
assert.equal(a.liveries.length,24);
assert.equal(new Set(a.liveries.map(l=>l.id)).size,24);
const begin=n=>{
 const l=a.levelList[n-1],goal=a.goalFor(l);
 assert.equal(goal.mission,n);a.goMenu();a.start('replay',l.wave,undefined,l.story);
 assert.equal(a.activeGoal(),goal);a.creditGoal('other');return goal
};
const done=n=>{
 const goal=a.missionPaint[n-1];
 assert.equal(a.goalProgress(goal),goal.target,goal.name);
 a.creditGoal(goal.event);
 assert.equal(paint().owned.filter(id=>id===goal.id).length,1);
 assert.ok(a.readProfileSlot(0).garage.cosmetics.paint.owned.includes(goal.id));
 console.log('PASS',n,goal.task,'→',goal.name)
};
begin(1);
a.story.pods=Array.from({length:5},(_,i)=>({state:'board',go:1,fromX:0,fromY:0,bus:{x:500,y:200,count:0},swept:i===0}));
a.updatePods(dt);assert.equal(a.story.carried,4);done(1);
for(const n of [2,4]){
 const goal=begin(n);
 for(let i=0;i<goal.target;i++){
   const e={type:'drone',x:700,y:230,r:12,hp:1,c:'#abcdef'};a.defeatEnemy(e);a.defeatEnemy(e);
   assert.equal(a.goalProgress(goal),i+1);
   if(!i){
     a.pause();assert.match(find('#pause-goal').textContent,/1\//);
     const copy=game([...storage]).api;assert.equal(copy.goalProgress(goal),1);a.pause();
     begin(n);assert.equal(a.goalProgress(goal),1)
   }
 }
 done(n)
}
begin(3);const pod=a.player.pod;pod.owned=true;pod.mode='docked';a.update(dt);
for(let i=0;i<5;i++){a.fireFrom(pod.x,pod.y,0,0);a.update(dt)}
done(3);
begin(5);a.makeBoss();
for(const node of a.activeWeakNodes(a.boss).slice(0,3)){
 a.damageWeakNode(a.boss,node,node.hp);const count=a.goalProgress(a.missionPaint[4]);
 a.damageWeakNode(a.boss,node,100);assert.equal(a.goalProgress(a.missionPaint[4]),count)
}
done(5);
begin(6);for(let i=0;i<2;i++){a.player.dose=100;a.activateDelta();a.activateDelta();assert.equal(a.goalProgress(a.missionPaint[5]),i+1)}done(6);
begin(7);for(let i=0;i<3;i++)a.updateEgg({x:420,y:180,speed:0,hp:0,color:'#fff'},dt);done(7);
begin(8);for(let i=0;i<6;i++)a.updateDish({x:650,y:270,jolt:0,speed:0,hp:0,row:{lit:0,count:3}},dt);done(8);
begin(9);a.story.pan=0;a.story.speakers=[{at:330,y:200,live:true,rest:0}];a.shots.push({x:330,y:200,r:3});a.updateVigilVoice(dt);done(9);
begin(10);for(let i=0;i<6;i++)a.breakHusk({x:600,y:320});done(10);
begin(11);for(const touched of [true,false,false])a.updateStorm({rows:[],active:dt,touched},dt);done(11);
begin(12);a.addHerd();const wall=a.stageHazards.at(-1);wall.warn=0;wall.ships.forEach(s=>s.hp=0);
for(let i=0;i<300&&!wall.slipped;i++)a.updateHerd(wall,dt);done(12);
for(const whole of [2,2,3]){
 const goal=begin(13);a.story.panes=[0,0,whole===3?0:1,1,1];a.finishStoryLevel();assert.equal(a.goalProgress(goal),whole)
}
done(13);
begin(14);for(const phase of ['hold1','hold2']){a.story.step=phase;a.releaseShip(true)}done(14);
begin(15);a.makeBoss();a.handleBossDefeat(a.boss);done(15);
const last=require('../assets/story/last-flight.js');
const flight=last.create({getContext:()=>null},()=>a.creditGoal('loop'));
a.goMenu();a.creditGoal('loop');assert.equal(a.goalProgress(a.missionPaint[15]),0);
a.openMissionSelect();flight.enter('glide');flight.step(dt,{loop:true});
assert.equal(a.goalProgress(a.missionPaint[15]),0);
for(let i=0;i<200;i++)flight.step(dt);
done(16);
a.goMenu();a.openGarage();find('#skin-btn').onclick();a.selectPaint(23);
find('#skin-equip').onclick();assert.equal(paint().active,'daybreak');
const saved=game([...storage]).api;
assert.equal(saved.garage.cosmetics.paint.active,'daybreak');
assert.ok(saved.missionPaint.every(g=>saved.goalProgress(g)===g.target));
assert.ok(saved.readPaint({owned:['pulse'],active:'pulse',misses:2},saved.profile.progress).active==='pulse');
assert.equal(saved.readPaint({owned:['daybreak'],goals:{daybreak:'1'},active:'daybreak'},saved.profile.progress).active,'signal');
const lab=game().api;lab.startLevelLab(0);lab.creditGoal('kill');assert.equal(lab.activeGoal(),null);
const rush=game().api;rush.start('rush');rush.creditGoal('kill');assert.equal(rush.activeGoal(),null);
const story=game().api;story.start('story');assert.equal(story.activeGoal().mission,1);
story.setWave(10);story.setEnding();story.creditGoal('loop');assert.ok(story.garage.cosmetics.paint.owned.includes('daybreak'));
console.log('PASS equip, reload, old profiles, lab and rush exclusions, story and replay');
const second=game().api;
second.start('story');second.story.pods=[{state:'board',go:1,fromX:0,fromY:0,bus:{x:400,y:230,count:0},swept:true}];
second.updatePods(dt);assert.equal(second.goalProgress(second.activeGoal()),0);
second.goMenu();second.profile.progress.missionsCleared.fill(true);
second.start('replay',1);second.creditGoal('kill');second.pause();second.goMenu();second.activateProfile(1);
assert.equal(second.goalProgress(second.missionPaint[1]),0);
second.activateProfile(0);assert.equal(second.goalProgress(second.missionPaint[1]),1);
const legacy=second.readPaint({active:'pulse',owned:['signal','pulse'],misses:3},second.profile.progress);
assert.equal(legacy.misses,3);assert.equal(legacy.active,'pulse');
const before=JSON.stringify(second.profile.garage.fitted);
second.start('replay',1);for(let i=0;i<14;i++)second.creditGoal('kill');
assert.equal(JSON.stringify(second.profile.garage.fitted),before);
assert.ok(second.awardPaint('elite',0).drop);assert.equal(second.goalProgress(second.missionPaint[1]),15);
assert.ok(second.garage.cosmetics.paint.owned.includes('wreck'));
console.log('PASS automatic rescues excluded, separate pilots, retained gear, elite drop compatibility');
