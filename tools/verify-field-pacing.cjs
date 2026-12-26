#!/usr/bin/env node
'use strict';
// v300.4 pacing: native simulation with fresh in-memory saves. Run from any directory.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs'),root=path.dirname(__dirname);
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';
assert.ok(support.includes(hook));
support=support.replace(hook,hook+`
    updateFieldSpawns,updateVigilWalk,startStoryLab,enterVigil,
    get story(){return storyLevel},
    setupField(stage,post,clock=0){
      wave=stage;t=(post?48:0)+clock;beginStage(false,false);storyLevel=null;
      miniBossSpawned=post;stagePostEliteClock=post?clock:-1;
      miniBoss=boss=null;enemies=[];enemyShots=[];shots=[];pickups=[];stageHazards=[];
      stageApexIntro=-1;stageEncounterCursor=0;stageEvent=0;stageHazardClock=post?3.5:5.4;
      spawn=.4;victoryDelay=null;state='playing';bossLab=false;bossLabLevel=false;
      player.x=145;player.y=H/2;player.hp=1000;player.inv=99;
    },
    clearField(){enemies=[];enemyShots=[];stageHazards=[]},
    prepareVigil(){
      enterVigil(2);const s=storyLevel;s.pan=520;s.speed=52;s.waves=[];
      s.lamps.forEach(l=>{if(l.page===3)l.done=true});s.patrolWait=3;
      enemies=[];enemyShots=[];stageHazards=[];player.x=145;player.inv=99
    },
`);
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);
holder._compile(support+'\nmodule.exports={createGame};',harness);
const game=()=>{const {api}=holder.exports.createGame({ruleset:'streamlined-v1'});api.start('story');return api};
const rhythm=require(path.join(root,'stage-rhythm.js')),step=1/120;
const move=(a,seconds,fn=()=>a.update(step))=>{for(let i=0;i<Math.round(seconds/step);i++)fn()};
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name)}
test('Mission 1 stays authored; all other timelines retain 48/36 seconds and three-second protected recovery/approach windows',()=>{
  for(const post of [false,true]){
    assert.equal(rhythm.describe({stage:1,post,clock:20}).kind,'authored');
    const schedule=post?rhythm.schedules.postElite:rhythm.schedules.approach;
    assert.equal(schedule[0].start,0);assert.equal(schedule.at(-1).end,post?36:48);
    for(let i=1;i<schedule.length;i++)assert.equal(schedule[i-1].end,schedule[i].start);
    for(const p of schedule.filter(p=>!p.enemyScale))assert.equal(p.end-p.start,3);
    assert.equal(schedule.filter(p=>p.kind==='patrol').length,2)
  }
});
for(const post of [false,true])for(const id of ['patrol','screen']){
  const phase=(post?rhythm.schedules.postElite:rhythm.schedules.approach).find(p=>p.id===id);
  test(`${post?'post-elite':'approach'} ${id}: clear lane gains a two-ship patrol; no stacking over live enemies`,()=>{
    const a=game();a.setupField(5,post,phase.start+.1);
    move(a,.65,()=>a.updateFieldSpawns(step));
    assert.equal(a.enemies.length,2);
    assert.equal(a.enemies.filter(e=>e.type==='drone').length,1);
    for(const e of a.enemies){assert.ok(e.hp>0);assert.ok(e.x>=a.logicalSize[0]);assert.ok(e.speed>0)}
    move(a,4,()=>a.updateFieldSpawns(step));assert.equal(a.enemies.length,2)
  });
  test(`${post?'post-elite':'approach'} ${id}: danger and final approach suppress patrols`,()=>{
    const a=game();a.setupField(5,post,phase.start+.1);
    a.enemyShots.push({x:300,y:200});move(a,1,()=>a.updateFieldSpawns(step));assert.equal(a.enemies.length,0);
    a.clearField();a.stageHazards.push({type:'gate',x:500,life:8});move(a,1,()=>a.updateFieldSpawns(step));assert.equal(a.enemies.length,0);
    a.setupField(5,post,phase.end-1);move(a,1,()=>a.updateFieldSpawns(step));assert.equal(a.enemies.length,0);
    a.setupField(5,post,(post?36:48)-2);move(a,1,()=>a.updateFieldSpawns(step));assert.equal(a.enemies.length,0)
  })
}
test('native full-section clocks still trigger every elite and apex at 48/36 seconds',()=>{
  for(let stage=2;stage<=10;stage++)for(const post of [false,true]){
    const a=game(),duration=post?36:48;a.setupField(stage,post);
    move(a,duration-.025);assert.ok(!a.miniBoss&&a.stageApexIntro<0);
    move(a,.05);assert.ok(post?a.stageApexIntro>=0:!!a.miniBoss,`stage ${stage}: ${post?'apex':'elite'}`)
  }
});
test('Vigil’s open room sends a story-native formation to fill an empty stretch',()=>{
  const a=game();a.startStoryLab(true,180,'vigil');a.prepareVigil();const s=a.story;
  move(a,3.2,()=>a.updateVigilWalk(step));
  assert.equal(a.enemies.length,4);assert.ok(a.enemies.every(e=>e.vigil?.kind==='glide'));
  assert.equal(s.read,3);assert.equal(s.page,null);move(a,1,()=>a.updateVigilWalk(step));assert.equal(a.enemies.length,4)
});
test('Vigil never seeds replacement waves during pages, voice distraction or near the next authored wave',()=>{
  for(const blocked of ['page','voice','nextWave','exit']){
    const a=game();a.startStoryLab(true,180,'vigil');a.prepareVigil();const s=a.story;
    if(blocked==='page'){s.page={lamp:s.lamps.find(l=>l.page===4),i:4,mode:'wait',age:0,show:0};s.speed=0}
    if(blocked==='voice')s.voice={age:0,long:10};
    if(blocked==='nextWave')s.waves=[{at:s.pan+150,kind:'pack'}];
    if(blocked==='exit')s.lamps.forEach(l=>l.done=true);
    move(a,1,()=>a.updateVigilWalk(step));assert.equal(a.enemies.length,0,blocked);
    assert.equal(s.patrolWait,3,blocked)
  }
});
console.log(`${passed} pacing checks passed.`);
