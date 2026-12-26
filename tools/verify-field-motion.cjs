#!/usr/bin/env node
// Exercise the actual fixed-step animation logic with the existing in-memory game harness.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('const pendingTests ='));
const hook='  globalThis.__gameTest = {';
support=support.replace(hook,hook+'stepFieldPose,fieldHeading,fieldWreckPose,drawFieldFragment,beginJackalTurn,updateWakeJackal,awardPaint,readPaint,paintFighter,sampleFighterWake,drawHullPlates,fighterSheet,drawPlayerAndPod,skinIndex,selectPaint,clipIndex,flightPose,drawEnemySprite,makeWakeJackal,makeBellTender,makeIrisScarab,makeSpliceMoth,updateEnemyStageMotion,flightSheet,specialistSheet,');
const mod=new Module(harness,module);mod.filename=harness;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(support+'\nmodule.exports=createGame;',harness);
const {api:a,find}=mod.exports({ruleset:'streamlined-v1'});a.start('story');a.settings.reducedMotion=false;
const list=[{type:'wing'},{type:'drone'},{type:'turret'},a.makeWakeJackal(false),a.makeBellTender(false),a.makeIrisScarab(false),a.makeSpliceMoth(false,700,600,270)];
for(const [id,e] of list.entries()){
 Object.assign(e,{x:720,y:270,prevX:721,prevY:270,speed:110,phase:1,hp:3,r:14});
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
for(const art of [a.flightSheet,a.specialistSheet]){
 art.preload();art.ready=true;art.naturalWidth=1536
}
const c=a.drawingContext;
function traceHull(e){
 c.resetTransform();c.trace=[];a.drawEnemySprite(e);
 const rec=c.trace.find(z=>z.op==='drawImage'&&(z.image===a.flightSheet||z.image===a.specialistSheet));
 assert.ok(rec,'Missing animated hull');
 const [A,B,C,D,X,Y]=rec.matrix;
 assert.ok(Math.abs(A*D-B*C-1)<1e-6,'rigid shape throughout turn');
 assert.ok(Math.hypot(X-e.x,Y-e.y)<.001,'hull must stay centered');
 return Math.atan2(B,A)
}
for(const hz of [30,60,90,120]){
 for(const e of list){
  Object.assign(e,{x:678,y:263,heading:0,previousHeading:0,headingRate:0,hitFlash:0,kickTime:0,cool:9});
  if(e.roleState)Object.assign(e.roleState,{mode:'approach',time:0,facing:-1});
  for(let i=0;i<hz;i++){
   e.prevX=e.x;e.prevY=e.y;e.x-=138/hz;
   a.stepFieldPose(e,1/hz,false);
   assert.equal(a.fieldHeading(e),0);
   assert.ok(Math.abs(traceHull(e))<1e-6)
  }
 }
 const wing=list[0];
 for(let i=0;i<hz;i++){
  wing.prevX=wing.x;wing.prevY=wing.y;wing.x-=140/hz;wing.y+=70/hz;
  a.stepFieldPose(wing,1/hz,false);
  assert.ok(a.fieldHeading(wing)<0&&a.fieldHeading(wing)>=-Math.atan(.5)-1e-6)
 }
 assert.ok(Math.abs(traceHull(wing)+Math.atan(.5))<.001);
 for(const side of [-1,1]){
  const enemy=a.makeWakeJackal(false,98,a.player.y+side*60);
  a.beginJackalTurn(enemy,true);
  for(let i=0;i<hz/2;i++){
   enemy.prevX=enemy.x;enemy.prevY=enemy.y;a.updateWakeJackal(enemy,1/hz);a.stepFieldPose(enemy,1/hz,false);
   traceHull(enemy)
  }
  assert.ok(Math.abs(Math.abs(a.fieldHeading(enemy))-Math.PI)<.05)
 }
 console.log('PASS',hz,'Hz straight tracking, angle convergence and rigid U-turns on both sides')
}
a.fighterSheet.naturalWidth=2720;
for(let row=0;row<8;row++)for(let i=-8;i<=8;i++){
 c.trace=[];a.paintFighter(c,row,i/8,.5,false);
 const stamp=c.trace.find(z=>z.image===a.fighterSheet);
 assert.deepEqual(stamp.args.slice(1,5),[(i+8)*160,row*112,160,112])
}
console.log('PASS all 136 fighter poses');
const copy=obj=>JSON.parse(JSON.stringify(obj));
const initial=copy(a.profile);delete initial.garage.cosmetics.paint;
initial.progress.normalBossesDefeated.fill(true);
const retro=a.normalizeProfile(initial).garage.cosmetics.paint;
assert.deepEqual([...retro.owned],['signal','flare','jade','void','eclipse']);
assert.equal(a.readPaint({active:'void',owned:['void',1]},a.profile.progress).active,'signal');
assert.equal(a.awardPaint('boss',0),undefined);
for(let n=0;n<3;n++)assert.equal(a.awardPaint('elite',.99),undefined);
assert.equal(a.awardPaint('elite',.99).id,'pulse');
assert.equal(a.awardPaint('elite',.02).id,'amber');
assert.equal(a.awardPaint('elite',.12).id,'frost');
assert.equal(a.awardPaint('elite',.12),undefined);
a.profile.progress.normalBossesDefeated[0]=true;
assert.equal(a.awardPaint('boss').id,'jade');
const before=copy(a.player);
a.openGarage();find('#skin-btn').onclick();assert.ok(find('#skin-shop').open);
a.selectPaint(7);find('#skin-equip').onclick();assert.equal(a.skinIndex(),0);
a.selectPaint(1);find('#skin-equip').onclick();assert.equal(a.skinIndex(),1);
assert.equal(a.normalizeProfile(copy(a.profile)).garage.cosmetics.paint.active,'flare');
find('#skin-close').onclick();assert.ok(!find('#skin-shop').open);
assert.deepEqual(copy(a.player),before);
c.trace=[];a.drawPlayerAndPod();assert.equal(c.trace.find(z=>z.image===a.fighterSheet).args[2],112);
console.log('PASS old saves, milestone awards, elite guarantee, no duplicates, locks, Garage equip and combat skin')
for(let y=12;y<=528;y++){
 a.player.y=y;c.trace=[];a.drawHullPlates();
 const top=c.trace.find(z=>z.op==='rect').origin.y;
 assert.ok(top>=1&&top+5<=540&&(top-y>=29||y-top>=33))
}
for(const hz of [30,60,90,120]){
 a.player.y=130;
 for(let i=0;i<hz;i++){
  a.player.y+=a.player.speed/hz;
  a.sampleFighterWake(1/hz)
 }
 c.trace=[];a.drawPlayerAndPod();assert.equal(c.trace.find(z=>z.image===a.fighterSheet).args[1],16*160);
 for(let i=0;i<hz;i++)a.sampleFighterWake(1/hz);
 c.trace=[];a.drawPlayerAndPod();assert.equal(c.trace.find(z=>z.image===a.fighterSheet).args[1],8*160)
}
console.log('PASS health markers clear the new wings and banking settles at all four frame rates')
for(const [id,e] of list.entries()){
 e.kickTime=0;e.hitFlash=0;
 for(let i=-50;i<=50;i++){
  e.heading=i/50;e.previousHeading=e.heading;
  const pose=a.flightPose(e,id);
  if(id<2&&Math.abs(i)>4)assert.ok(pose>=96+id*32&&pose<128+id*32);
  const wreck=a.fieldWreckPose(e);assert.equal(wreck.cell,pose);
  c.trace=[];a.drawFieldFragment({pose:wreck,x:e.x,y:e.y,side:1,rot:e.heading,life:1,max:1});
  const stamp=c.trace.find(z=>z.image===wreck.image);
  assert.deepEqual(stamp.args.slice(1,5),[pose%16*96+2,Math.floor(pose/16)*96+2,92,92])
 }
 a.settings.reducedMotion=true;e.deploy=1;
 assert.equal(a.flightPose(e,id),id<3?id*32:(id-3)*64+48);
 a.settings.reducedMotion=false;e.deploy=0;e.heading=0;
}
console.log('PASS bank ranges, matching debris frames and reduced-motion attack silhouettes')
