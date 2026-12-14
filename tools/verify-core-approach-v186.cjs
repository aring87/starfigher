#!/usr/bin/env node
'use strict';
// Genuine cannon spawn and native flight integration: no shot is teleported
// onto its target. Frozen native poses isolate aim; a separate case moves them.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-core-exposure-integration-v178.cjs');
let support=fs.readFileSync(file,'utf8').split('const createGame=loader(),results=')[0];
support=support.replace('nodeIsExposed:typeof',`precisionTargetNodes,movePlayerShot,
 precisionSeamHit:typeof precisionSeamHit==='function'?precisionSeamHit:null,
 precisionReceiver:typeof precisionReceiver==='function'?precisionReceiver:null,
 nodeIsExposed:typeof`);
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(support+'\nmodule.exports=loader();',file);
const createGame=m.exports,results=[],DT=1/120;
function check(name,work){try{const details=work();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
function stage(family,type,phase=1){
 const g=createGame({ruleset:'streamlined-v1'}),a=g.api;a.start('story');a.setWave(type+1);
 if(family==='mini')a.makeMiniBoss();else if(family==='epic')a.makeEpicBoss(type,0);else a.makeBoss();
 const e=a.isolateCoreFixture(phase),trigger=a.precisionTargetNodes(e)[0];assert.ok(trigger,'A living authored trigger is required');assert.equal(typeof a.precisionReceiver,'function');
 const core=a.precisionReceiver(e,trigger);assert.ok(core,'The trigger needs an exposure receiver');return{g,a,e,trigger,core};
}
function fly(a,e,b,{motion=false}={}){
 const origin={x:b.x,y:b.y},baseY=e.y;let steps=0,identified=null;
 while(!b.dead&&steps<360){
  if(motion){e.y=baseY+Math.sin(steps*.045)*3;e.visualAngle=Math.sin(steps*.037)*.012;}
  a.movePlayerShot(b,DT);a.updateWeakPoint(e,DT);
  const candidate=a.precisionSeamHit?.(e,b);if(candidate)identified=candidate;
  a.armoredHits(e,'#fff',DT);steps++;
 }
 return{origin,end:{x:b.x,y:b.y},steps,identified};
}
function fireAt(a,e,node,charge=1,options={}){
 a.shots.length=0;const p=a.worldWeakNode(e,node);a.player.y=p.y;a.fire(charge);assert.equal(a.shots.length,1);const b=a.shots[0],hp=e.hp,flight=fly(a,e,b,options);return{...flight,b,point:p,removed:hp-e.hp};
}
function step(a,e,seconds){for(let i=0;i<Math.round(seconds/DT);i++)a.updateWeakPoint(e,DT)}

check('all 22 encounters and 38 phases accept a real incoming trigger shot and expose a different core',()=>{
 const rows=[];
 for(const[family,count]of[['mini',10],['main',10],['epic',2]])for(let type=0;type<count;type++)for(let phase=1;phase<=(family==='mini'?1:family==='main'?2:4);phase++){
  const{a,e,trigger,core}=stage(family,type,phase);assert.notEqual(core,trigger,`${family}:${type}:${phase} must use separate anatomy`);
  const hit=fireAt(a,e,trigger);assert.ok(hit.b.dead);assert.ok(hit.steps>1);assert.equal(hit.identified,trigger);assert.ok(hit.removed>=0&&hit.removed<=hit.b.d*.25+1e-6);assert.equal(a.coreExposure.view(e,core).state,'opening');assert.equal(a.nodeIsExposed(e,core),false);assert.equal(a.nodeIsExposed(e,trigger),false);assert.equal(e.weakOpen,false);
  step(a,e,.2);assert.equal(a.nodeIsExposed(e,core),false);step(a,e,.125);assert.equal(a.nodeIsExposed(e,core),true);assert.equal(a.nodeIsExposed(e,trigger),false);assert.ok(a.activeWeakNodes(e).filter(n=>n!==core).every(n=>!a.nodeIsExposed(e,n)));assert.equal(a.precisionTargetNodes(e).length,0,'An exposed receiver must not have its follow-up stolen by a sealed trigger');
  const follow=fireAt(a,e,core,0);assert.ok(follow.b.dead);assert.ok(Math.abs(follow.removed-follow.b.d*a.player.weakDamage)<1e-6,`${family}:${type}:${phase} follow-up must reach the bright receiver`);
  rows.push({family,type,phase,name:e.def.name,triggerIndex:a.activeWeakNodes(e).indexOf(trigger),coreIndex:a.activeWeakNodes(e).indexOf(core),triggerFlight:{start:hit.origin,end:hit.end,steps:hit.steps},armorDamage:hit.removed,followupDamage:follow.removed,followupSteps:follow.steps});
 }
 assert.equal(rows.length,38);return{encounters:22,phases:38,rows};
});
check('modest native pose and body motion do not require teleporting a shot into the trigger',()=>{
 const rows=[];
 for(const[family,type,phase]of[['main',0,1],['main',4,2],['main',8,1],['mini',0,1],['mini',5,1],['epic',1,4]]){
  const{a,e,trigger,core}=stage(family,type,phase),hit=fireAt(a,e,trigger,1,{motion:true});assert.equal(a.coreExposure.view(e,core).state,'opening',`${family}:${type}:${phase}`);assert.equal(hit.identified,trigger);assert.ok(hit.steps>1&&hit.b.dead);rows.push({family,type,phase,steps:hit.steps});
 }
 return{cases:rows};
});
function armorSegment(a,e,trigger,{y,flags={}}={}){
 const target=a.worldWeakNode(e,trigger),r=3,py=y??target.y,offset=py-e.y;
 assert.ok(Math.abs(offset)<e.r+r,'Probe must intersect actual coarse armor');
 const edge=e.x-Math.sqrt((e.r+r)**2-offset**2);
 return{px:edge-3,py,x:edge+3,y:py,vx:620,vy:0,r,d:1,charge:1,...flags};
}
check('off-axis armor hits cannot become an expanded invisible precision corridor',()=>{
 const{a,e,trigger,core}=stage('main',4),points=a.precisionTargetNodes(e).map(n=>a.worldWeakNode(e,n));
 const y=Array.from({length:Math.floor(e.r*2-12)},(_,i)=>e.y-e.r+6+i).find(y=>points.every(p=>Math.abs(y-p.y)>p.r+3+.5));assert.ok(Number.isFinite(y));
 const b=armorSegment(a,e,trigger,{y});assert.equal(a.precisionSeamHit(e,b),null);const hp=e.hp;a.shots.push(b);a.armoredHits(e,'#fff',DT);assert.ok(b.dead);assert.ok(e.hp<hp);assert.ok(hp-e.hp<=b.d*.25+1e-6);assert.equal(a.coreExposure.view(e,core).stress,0);
});
check('reverse, vertical, stationary and ricochet-turn packets cannot extrapolate through front armor',()=>{
 for(const kind of['reverse','vertical','stationary','ricochet']){
  const{a,e,trigger,core}=stage('mini',0),base=armorSegment(a,e,trigger),b={...base};
  if(kind==='reverse'){b.px=e.x+e.r+6;b.x=e.x+e.r-2;b.vx=-620;}
  if(kind==='vertical'){b.px=b.x=e.x;b.py=e.y-e.r-6;b.y=e.y-e.r+2;b.vx=0;b.vy=620;}
  if(kind==='stationary'){b.px=b.x=base.x;b.py=b.y=base.y;b.vx=b.vy=0;}
  if(kind==='ricochet')b.surfaceTurn={x:base.px-20,y:20,fraction:.5};
  assert.equal(a.precisionSeamHit(e,b),null,kind);assert.equal(a.coreExposure.view(e,core).stress,0);
 }
});
check('Bits, Delta and contact packets cannot prime even on aligned or direct trigger impacts',()=>{
 for(const flags of[{bit:true},{delta:true},{contact:true},{forceContact:true},{source:'delta'},{source:'force-contact'}]){
  const{a,e,trigger,core}=stage('mini',0),p=a.worldWeakNode(e,trigger),projected=armorSegment(a,e,trigger,{flags}),direct={...projected,px:p.x-1,py:p.y,x:p.x,y:p.y,...flags};
  assert.equal(a.precisionSeamHit(e,projected),null);assert.equal(a.precisionSeamHit(e,direct),null);a.shots.push(projected);a.armoredHits(e,'#fff',DT);assert.equal(a.coreExposure.view(e,core).stress,0);
 }
});
check('arrival, transition, hiding, ritual and destroyed-part guards apply to projection and direct hits',()=>{
 for(const protection of[{intro:1},{phaseTransition:1},{hidden:true},{ritual:{timer:5}}]){
  const{a,e,trigger,core}=stage('epic',0),p=a.worldWeakNode(e,trigger),projected=armorSegment(a,e,trigger),direct={...projected,px:p.x-1,py:p.y,x:p.x,y:p.y};Object.assign(e,protection);
  assert.equal(a.precisionSeamHit(e,projected),null);assert.equal(a.precisionSeamHit(e,direct),null);const hp=e.hp;a.shots.push(projected);a.armoredHits(e,'#fff',DT);assert.equal(e.hp,hp);assert.equal(a.coreExposure.view(e,core).stress,0);
 }
 for(const broken of['trigger','core']){const{a,e,trigger,core}=stage('main',4),b=armorSegment(a,e,trigger),n=broken==='trigger'?trigger:core;n.destroyed=true;n.hp=0;assert.equal(a.precisionSeamHit(e,b),null,broken);assert.equal(a.precisionTargetNodes(e).length,0,'Destroyed anatomy cannot promote another trigger');}
});
const failed=results.filter(x=>!x.passed).length,report={sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'game.js'))).digest('hex'),passed:results.length-failed,failed,results,limits:'Native cannon spawn, projectile integration and collision handlers with private pilots. Stationary anatomy and modest transform motion isolate reachability. This does not establish human aim difficulty, natural full-pattern motion or campaign balance.'};
fs.writeFileSync(path.join(root,'artifacts/core-approach-v186-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${report.passed} real projectile approach groups passed, ${failed} failed`);if(failed)process.exitCode=1;
