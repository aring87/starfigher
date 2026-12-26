#!/usr/bin/env node
// Exercise the actual fixed-step animation logic with the existing in-memory game harness.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('const pendingTests ='));
const hook='  globalThis.__gameTest = {';
support=support.replace(hook,hook+'stepFieldPose,clipIndex,flightPose,drawEnemySprite,makeWakeJackal,makeBellTender,makeIrisScarab,makeSpliceMoth,updateEnemyStageMotion,flightSheet,specialistSheet,');
const mod=new Module(harness,module);mod.filename=harness;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(support+'\nmodule.exports=createGame;',harness);
const {api:a}=mod.exports({ruleset:'streamlined-v1'});a.start('story');a.settings.reducedMotion=false;
const list=[{type:'wing'},{type:'drone'},{type:'turret'},a.makeWakeJackal(false),a.makeBellTender(false),a.makeIrisScarab(false),a.makeSpliceMoth(false,700,600,270)];
for(const [id,e] of list.entries()){
 Object.assign(e,{x:720,y:270,prevX:721,prevY:269,speed:110,phase:1,hp:3,r:14});
 const base=id<3?id*32:(id-3)*64;
 assert.equal(a.clipIndex(e),id);
 const frames=new Set();
 for(let i=0;i<360;i++){a.stepFieldPose(e,1/120,false);const frame=a.flightPose(e,id);assert.ok(frame>=base&&frame<base+32);frames.add(frame)}
 assert.equal(frames.size,32);
 if(id>=3){
  e.roleState.mode='windup';
  for(let i=0;i<240;i++){a.stepFieldPose(e,1/120,false);let frame=a.flightPose(e,id);assert.ok(frame>=base+32&&frame<base+64);frames.add(frame)}
  assert.equal(e.deploy,1);assert.ok(frames.size>=61);e.roleState.mode='exit';
  for(let i=0;i<36;i++)a.stepFieldPose(e,1/120,false);
  assert.equal(e.deploy,0)
 }
 assert.equal(e.x,720);assert.equal(e.y,270);assert.equal(e.hp,3);
 const prev=a.flightPose(e,id);a.stepFieldPose(e,.1,true);assert.equal(a.flightPose(e,id),prev);
 a.settings.reducedMotion=true;assert.equal(a.flightPose(e,id),base);a.settings.reducedMotion=false;
 console.log('PASS',e.combatRole||e.type,frames.size,'distinct frames, hold, rest and reduced motion')
}
for(const e of list.slice(0,3)){
 let low=540,high=0;
 for(let i=0;i<1200;i++){let y=e.y;a.updateEnemyStageMotion(e,1/120);assert.ok(Math.abs(e.y-y)<3);low=Math.min(low,e.y);high=Math.max(high,e.y)}
 assert.ok(high-low>12);console.log('PASS',e.type,'smooth bounded travel',Math.round(high-low),'px')
}
