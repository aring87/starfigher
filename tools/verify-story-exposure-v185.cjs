#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-core-exposure-integration-v178.cjs');
let support=fs.readFileSync(file,'utf8').split('const createGame=loader(),results=')[0];
support=support.replace('nodeIsExposed:typeof',`precisionTargetNodes,precisionReceiver,precisionBreach,precisionExposureAllowed,bloodstarWeakHeat,hud,
 captureBloodstarOptions(e){const old=drawMaterialSocketSample,values=[];drawMaterialSocketSample=(...args)=>values.push(args[3]);try{drawBloodstarMaterialSockets(e,0,bloodstarPhaseSprites[e.phase-1])}finally{drawMaterialSocketSample=old}return values},
 nodeIsExposed:typeof`);
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(support+'\nmodule.exports=loader();',file);
const createGame=m.exports,results=[],plain=x=>JSON.parse(JSON.stringify(x));
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL '+name+'\n'+e.stack)}}
function stage(family,type,phase=1,mode='story'){
 const g=createGame({ruleset:'streamlined-v1'}),a=g.api;if(mode==='replay')a.profile.progress.missionsCleared[type]=true;a.start(mode,mode==='replay'?type+1:1);a.setWave(type+1);
 if(family==='mini')a.makeMiniBoss();else if(family==='epic')a.makeEpicBoss(type,0);else a.makeBoss();
 const e=a.isolateCoreFixture(phase);return{g,a,e,nodes:a.activeWeakNodes(e)};
}
function hit(a,e,n,charge=1,flags={}){
 a.shots.length=0;a.fire(charge);assert.equal(a.shots.length,1);const b=a.shots[0],p=a.worldWeakNode(e,n),hp=e.hp;
 Object.assign(b,{px:p.x-1,py:p.y,x:p.x,y:p.y,...flags});a.armoredHits(e,'#fff',1/120);a.shots.length=0;
 return{removed:hp-e.hp,b};
}
function advance(a,seconds){for(let t=0;t<Math.round(seconds*120);t++)a.update(1/120)}

check('all 22 Story encounters and 38 phases have authored relays that open a distinct native core',()=>{
 let phases=0,targets=0;
 for(const[family,count]of[['mini',10],['main',10],['epic',2]])for(let type=0;type<count;type++)for(let phase=1;phase<=(family==='mini'?1:family==='main'?2:4);phase++){
  const{a,e,nodes}=stage(family,type,phase),front=a.precisionTargetNodes(e),route=a.precisionBreach(e);assert.equal(front.length,1);assert.ok(route.triggerName&&route.coreName);assert.notEqual(route.trigger,route.core);assert.ok(nodes.includes(route.trigger)&&nodes.includes(route.core));
  const target=front[0],core=a.precisionReceiver(e,target),others=nodes.filter(n=>n!==core),hp=e.hp,priming=hit(a,e,target);assert.ok(priming.b.dead);assert.ok(priming.removed>=0&&priming.removed<=priming.b.d*.25+1e-6);assert.equal(a.coreExposure.view(e,core).state,'opening');assert.equal(a.nodeIsExposed(e,core),false);assert.equal(a.nodeIsExposed(e,target),false);assert.equal(e.weakOpen,false);
  advance(a,.2);assert.equal(a.nodeIsExposed(e,core),false);assert.ok(a.nodeMaterialCue(e,core).energy>0);assert.ok(a.nodeMaterialCue(e,target).pressure>0);
  advance(a,.125);assert.equal(a.nodeIsExposed(e,core),true,`${family}:${type}:${phase}`);assert.equal(e.weakOpen,false);assert.ok(others.every(n=>!a.nodeIsExposed(e,n)));assert.equal(a.precisionTargetNodes(e).length,0);const full=hit(a,e,core,0);assert.ok(Math.abs(full.removed-full.b.d*a.player.weakDamage)<1e-6);assert.ok(e.hp<hp);targets+=front.length;phases++;
 }
 assert.equal(phases,38);return{encounters:22,phases,targets};
});
check('four spaced quick hits open a selected emitter without extra armor damage or pellet multiplication',()=>{
 const{a,e}=stage('main',8),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n);
 for(let i=0;i<4;i++){if(i)advance(a,.125);const result=hit(a,e,n,0);assert.ok(result.removed<=result.b.d*.25+1e-6);assert.equal(a.coreExposure.view(e,core).state,i===3?'opening':'pressured')}
 assert.equal(a.nodeIsExposed(e,n),false);advance(a,.325);assert.equal(a.nodeIsExposed(e,core),true);assert.equal(a.nodeIsExposed(e,n),false);
});
check('Bloodstar passes independent local heat and exposure into its native palette compositor',()=>{
 const{a,e,nodes}=stage('main',0),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n),index=nodes.indexOf(core),relay=nodes.indexOf(n);hit(a,e,n);advance(a,.1666666667);let options=a.captureBloodstarOptions(e);assert.ok(options[index].heat>0&&options[index].heat<1);assert.equal(options[index].sealed,false);assert.equal(options[relay].sealed,true);assert.ok(options[relay].heat>0);advance(a,.4);options=a.captureBloodstarOptions(e);assert.ok(options[index].heat>1);assert.equal(options[index].highlight,true);assert.equal(options[relay].highlight,false);assert.equal(options[relay].heat,0);assert.equal(e.weakOpen,false);
});
check('one local opening at a time includes tell, exposure and recovery across different parts',()=>{
 const{a,e,nodes}=stage('main',8),first=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,first),other=nodes.find(n=>n!==core);hit(a,e,first);assert.equal(a.coreExposure.registerHit(e,other,{charge:1}).accepted,false);assert.equal(a.coreExposure.view(e,other).stress,0);
 advance(a,.325);assert.equal(a.nodeIsExposed(e,core),true);assert.equal(a.coreExposure.registerHit(e,other,{charge:1}).accepted,false);advance(a,1.8);assert.equal(a.coreExposure.view(e,core).state,'cooldown');assert.equal(a.precisionTargetNodes(e).length,0);advance(a,.75);hit(a,e,first);assert.equal(a.coreExposure.view(e,core).state,'opening');
});
check('rear/internal cores are optional and never promoted after the front is destroyed',()=>{
 const{g,a,e,nodes}=stage('main',0),front=a.precisionTargetNodes(e),rear=nodes.find(n=>n.dx>0);assert.ok(rear);hit(a,e,rear);assert.equal(a.coreExposure.view(e,rear).stress,0);for(const n of front){n.destroyed=true;n.hp=0}assert.equal(a.precisionTargetNodes(e).length,0);a.hud();assert.match(g.find('#mission-status').textContent,/ARMOR.*25%/);hit(a,e,rear);assert.equal(a.coreExposure.view(e,rear).stress,0);e.weakOpen=true;assert.equal(a.nodeIsExposed(e,rear),true);
});
check('arrival, phase transition, hiding and secret guardian rituals cannot be bypassed',()=>{
 for(const protectedState of[{intro:1},{phaseTransition:1},{hidden:true},{ritual:{timer:5}}]){
  const{a,e}=stage('epic',0),target=a.precisionTargetNodes(e)[0],hp=e.hp;Object.assign(e,protectedState);hit(a,e,target);assert.equal(e.hp,hp);assert.equal(a.coreExposure.view(e,target).stress,0);assert.equal(a.nodeIsExposed(e,target),false);
 }
});
check('Bits, Delta and Force contact cannot prime targets; gear damage never shortens the hit count',()=>{
 for(const flags of[{bit:true},{delta:true},{contact:true},{forceContact:true}]){const{a,e}=stage('main',5),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n);hit(a,e,n,1,flags);assert.equal(a.coreExposure.view(e,core).stress,0)}
 const{a,e}=stage('main',9),n=a.precisionTargetNodes(e)[0];const b={d:99999,charge:0,critical:true};assert.equal(a.coreExposure.registerHit(e,n,b).stress,.25);
});
check('phase changes, new targets and restored checkpoints cannot inherit a transient opening',()=>{
 const{g,a,e}=stage('main',4),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n);hit(a,e,n);advance(a,.325);assert.equal(a.nodeIsExposed(e,core),true);e.phase=2;const fresh=a.precisionBreach(e).core;assert.equal(a.coreExposure.view(e,fresh).stress,0);assert.equal(a.nodeIsExposed(e,fresh),false);a.saveRunCheckpoint('postElite');const serialized=JSON.stringify(a.profile.checkpoint);assert.doesNotMatch(serialized,/precisionExposure|telegraph|gatePips/);assert.ok(a.validateRunCheckpoint(a.profile.checkpoint));const reload=createGame({ruleset:'streamlined-v1',initialStorage:[...g.storage]});reload.api.loadGame();reload.api.makeBoss();const restored=reload.api.boss;for(const node of reload.api.activeWeakNodes(restored))assert.equal(reload.api.coreExposure.view(restored,node).stress,0);
});
check('Story, replay, Rush and boss practice use the same rule while Flight School and Inspector stay isolated',()=>{
 for(const mode of['story','replay','rush']){const{a,e}=stage('main',1,1,mode),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n);assert.ok(n);hit(a,e,n);assert.equal(a.coreExposure.view(e,core).state,'opening')}
 const{a}=stage('main',1);a.startBossLab(1);const e=a.isolateCoreFixture(),n=a.precisionTargetNodes(e)[0],core=a.precisionReceiver(e,n);hit(a,e,n);a.openArtInspection();assert.equal(a.precisionExposureAllowed(e),false);assert.equal(a.coreExposure.view(e,core).open,false);a.closeArtInspection();assert.equal(a.coreExposure.view(e,core).state,'opening');a.setPrototypeContext(false,true);assert.equal(a.precisionExposureAllowed(e),false);assert.equal(a.precisionTargetNodes(e).length,0);
});
const failed=results.filter(x=>!x.passed).length;fs.writeFileSync(path.join(root,'artifacts/story-exposure-v185-verification.json'),JSON.stringify({passed:results.length-failed,failed,sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'game.js'))).digest('hex'),results,limits:'Staged native handlers in disposable pilots. Does not establish human aim difficulty, campaign balance or final GPU appearance.'},null,2)+'\n');console.log(`${results.length-failed} Story exposure groups passed, ${failed} failed`);if(failed)process.exitCode=1;
