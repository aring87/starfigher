#!/usr/bin/env node
'use strict';
// Actual production collision/update/inspection paths in disposable VM pilots.
// Staged target positions isolate geometry; genuine fire() still creates shots.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),DT=1/120;
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
const sourceArg=process.argv.find(arg=>arg.startsWith('--source=')),currentSource=sourceArg?sourceArg.slice(9):'game.js';
function loader(sourcePath=currentSource){
 let support=fs.readFileSync(file,'utf8');support=support.slice(0,support.indexOf('\ntest('));
 if(sourcePath.endsWith('.gz')){
  const frozenSource=zlib.gunzipSync(fs.readFileSync(path.join(root,sourcePath))).toString('utf8');
  assert.equal(crypto.createHash('sha256').update(frozenSource).digest('hex'),'171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5','Frozen v177 source must match its recorded bytes');
  support=support.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');",()=>`const source = ${JSON.stringify(frozenSource)};`);
 }else if(sourcePath!=='game.js')support=support.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');",`const source = fs.readFileSync(path.join(root, ${JSON.stringify(sourcePath)}), 'utf8');`);
 support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  nodeIsExposed:typeof nodeIsExposed==='function'?nodeIsExposed:null,
  nodeMaterialCue:typeof nodeMaterialCue==='function'?nodeMaterialCue:null,
  startPrecisionBreachLab:typeof startPrecisionBreachLab==='function'?startPrecisionBreachLab:null,
  get coreExposure(){return typeof coreExposure==='undefined'?null:coreExposure},
  updateWeakPoint,snapshotWeakPointFrame,sweptWeakPointHit,sweptHit,bossDamageAllowed,buildCombatReadabilityAnchors,
  isolateCoreFixture(phase=1){
   const e=boss||miniBoss;Object.assign(e,{x:715,y:270,phase,intro:0,phaseTransition:0,hidden:false,ritual:null,clock:3,cool:999,weakOpen:false,weakTelegraph:0,weakTimer:999,attackCycle:0,ironCycle:0,hitFlash:0,visualAngle:0});
   const arrays=e.kind==='mini'?[e.weakNodes]:e.epic?e.weakNodesByPhase:[e.weakNodes1,e.weakNodes2];for(const nodes of arrays)for(const node of nodes){node.hp=node.max;node.destroyed=false;node.detached=false;node.hitTime=-100}
   e.hp=e.kind==='mini'?e.max:e.epic?e.max*(1-(phase-1)*.25):phase===2?e.max*.5:e.max;
   enemies=[];shots=[];enemyShots=[];pickups=[];epicHeavies=[];stageHazards=[];stageIntro=0;stageHazardClock=spawn=999;stageApexIntro=-1;stagePostEliteClock=-1;victoryDelay=null;
   Object.assign(player,{x:145,y:270,inv:999,critChance:0,laserLevel:0,laserColor:null,missileLevel:0,bits:0,gun:1});player.pod.owned=false;
   return e;
  },
  setPrototypeContext(lab,practice=false){bossLab=lab;trainingSession=practice?{id:'cores'}:null},
 `);
 const isolated=new Module(file,module);isolated.filename=file;isolated.paths=Module._nodeModulePaths(__dirname);isolated._compile(support+'\nmodule.exports={createGame};',file);return isolated.exports.createGame;
}
const createGame=loader(),results=[],plain=value=>JSON.parse(JSON.stringify(value)),near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
function check(name,work){try{const details=work();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
const RELEASE=Number(fs.readFileSync(path.join(root,'index.html'),'utf8').match(/game\.js\?v=(\d+)/)[1]);
// A group that compares the game with the frozen v177 build can only hold up to v207; later releases changed encounters on purpose.
function checkThrough(lastRelease,reason,name,work){if(RELEASE<=lastRelease)return check(name,work);results.push({name,passed:null,retired:true,reason});console.log('RETIRED '+name+' ('+reason+')')}
function boot(factory=createGame){let seed=87503,calls=0;const g=factory({ruleset:'streamlined-v1',prepare(sandbox){const math=Object.create(Math);math.random=()=>{calls++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};sandbox.Math=math;sandbox.Date=class extends Date{static now(){return 1800000000000}}}});g.rng=()=>({seed,calls});return g}
function prototype(phase=1){const g=boot(),a=g.api;assert.equal(typeof a.startPrecisionBreachLab,'function','Install root prototype integration before running this test');a.startPrecisionBreachLab();const e=a.isolateCoreFixture(phase);assert.equal(e.type,4);return{...g,e}}
function advance(a,seconds){for(let tick=0;tick<Math.ceil(seconds/DT);tick++)a.update(DT)}
function view(a,e,node){return plain(a.coreExposure.view(e,node))}
function shotAt(a,e,node,charge=0){
 a.shots.length=0;a.player.pod.owned=false;a.player.missileLevel=0;a.player.bits=0;
 const p=a.worldWeakNode(e,node),before=e.hp,nodeHp=node.hp;a.fire(charge);assert.equal(a.shots.length,1,'Use an actual lone fighter packet');const shot=a.shots[0];
 Object.assign(shot,{px:p.x-2,py:p.y,x:p.x,y:p.y});a.armoredHits(e,'#fff',DT);const result={shot,before,removed:before-e.hp,nodeRemoved:nodeHp-node.hp};a.shots.length=0;return result;
}
function waitForOpen(a,e,node){for(let tick=0;tick<120&&!a.nodeIsExposed(e,node);tick++)a.update(DT);assert.equal(a.nodeIsExposed(e,node),true,'Authored tell must lead to one local opening')}
function prime(a,e,node){const hit=shotAt(a,e,node,1);assert.equal(a.nodeIsExposed(e,node),false,'The priming shot cannot skip the opening tell');assert.ok(hit.removed<=hit.shot.d*.25+1e-6,'Priming cannot grant early full core damage');waitForOpen(a,e,node);return hit}

check('genuine charged fire primes only the forward beak, with a tell before full core damage',()=>{
 const{api:a,e}=prototype(),nodes=a.activeWeakNodes(e),node=nodes[1],hit=shotAt(a,e,node,1);assert.equal(hit.shot.charge,1);assert.equal(view(a,e,node).state,'opening');assert.equal(e.weakOpen,false);assert.equal(a.nodeIsExposed(e,node),false);assert.equal(view(a,e,nodes[0]).stress,0);assert.ok(hit.removed<=hit.shot.d*.25+1e-6);waitForOpen(a,e,node);assert.equal(e.weakOpen,false);assert.equal(a.nodeIsExposed(e,nodes[0]),false);const full=shotAt(a,e,node);near(full.removed,full.shot.d*a.player.weakDamage);return{primingDamage:hit.removed,exposedDamage:full.removed};
});

check('actual mixed-arsenal shot order cannot let an auxiliary packet steal the full-charge breach',()=>{
 const{api:a,e}=prototype(),node=a.activeWeakNodes(e)[1],p=a.worldWeakNode(e,node);
 Object.assign(a.player,{laserColor:'red',laserLevel:3,missileLevel:2,missileTimer:0,bits:2,forceFireTimer:0});Object.assign(a.player.pod,{owned:true,mode:'docked',dockSide:'front',x:a.player.x+50,y:a.player.y});
 a.fire(1);assert.ok(a.shots.some(shot=>shot.pod));assert.ok(a.shots.some(shot=>shot.missile));assert.ok(a.shots.some(shot=>shot.bit));assert.ok(a.shots.some(shot=>shot.charge===1&&!shot.pod&&!shot.missile&&!shot.bit));
 a.shots.sort((x,y)=>Number(!x.pod)-Number(!y.pod));assert.equal(a.shots[0].pod,true);
 const attempted=a.shots.reduce((total,shot)=>total+shot.d,0),before=e.hp;for(const shot of a.shots)Object.assign(shot,{px:p.x-2,py:p.y,x:p.x,y:p.y});a.armoredHits(e,'#fff',DT);
 assert.equal(view(a,e,node).state,'opening');near(view(a,e,node).stress,1);assert.equal(a.nodeIsExposed(e,node),false);assert.ok(before-e.hp<=attempted*.25+1e-6,'Every same-step collision remains armor damage during the tell');return{packets:a.shots.length,removed:before-e.hp};
});

check('a local core opening retains armor damage and closed Force contact on neighboring nodes',()=>{
 const{api:a,e}=prototype(),nodes=a.activeWeakNodes(e);prime(a,e,nodes[1]);const armor=shotAt(a,e,nodes[0]);near(armor.removed,armor.shot.d*.25);assert.equal(a.nodeIsExposed(e,nodes[0]),false);
 const closedHp=nodes[0].hp,p=a.worldWeakNode(e,nodes[0]);Object.assign(a.player.pod,{owned:true,x:p.x,y:p.y});a.armoredHits(e,'#fff',DT);near(nodes[0].hp,closedHp);a.player.pod.owned=false;
 const points=a.buildCombatReadabilityAnchors(),open=a.worldWeakNode(e,nodes[1]);assert.ok(points.some(point=>Math.hypot(point.x-open.x,point.y-open.y)<1e-6),'An individually open core must clear damage smoke');return{neighborArmorDamage:armor.removed};
});

check('normal shared windows still expose every living core and the internal phase-two reactor stays optional',()=>{
 const{api:a,e}=prototype(2),nodes=a.activeWeakNodes(e);e.weakOpen=true;for(const node of nodes)assert.equal(a.nodeIsExposed(e,node),true);const internal=shotAt(a,e,nodes[3]);near(internal.removed,internal.shot.d*a.player.weakDamage);e.weakOpen=false;for(const node of nodes)assert.equal(a.nodeIsExposed(e,node),false);
 const attempt=shotAt(a,e,nodes[3],1);assert.equal(view(a,e,nodes[3]).stress,0,'The rear internal core cannot become a required closed-armor breach');assert.ok(attempt.removed<=attempt.shot.d*.25+1e-6);
});

check('relative sweeps cover a continuously local-open core but never a neighbor that opens mid-step',()=>{
 const{api:a,e}=prototype(),nodes=a.activeWeakNodes(e),local=nodes[1],neighbor=nodes[0];prime(a,e,local);
 a.snapshotWeakPointFrame(e,DT);const old=a.worldWeakNode(e,local),oldNeighbor=a.worldWeakNode(e,neighbor);e.y+=35;e.clock+=DT;
 const crossing=(old,node)=>{const current=a.worldWeakNode(e,node),x=(old.x+current.x)/2,y=(old.y+current.y)/2;return{px:x-.5,py:y,x:x+.5,y,r:.1,d:1,vx:120,vy:0}};
 const shot=crossing(old,local);assert.equal(a.sweptHit(shot,a.worldWeakNode(e,local)),false);assert.equal(a.sweptWeakPointHit(shot,e,local,DT),true);
 e.weakOpen=true;const newShot=crossing(oldNeighbor,neighbor);assert.equal(a.sweptHit(newShot,a.worldWeakNode(e,neighbor)),false);assert.equal(a.sweptWeakPointHit(newShot,e,neighbor,DT),false,'Newly open neighbors cannot reuse a previous closed pose');
 e.intro=1;a.snapshotWeakPointFrame(e,DT);assert.equal(a.sweptWeakPointHit(shot,e,local,DT),false);e.intro=0;assert.equal(a.sweptWeakPointHit(shot,e,local,DT*2),false,'Stale or mismatched snapshots must be rejected');
});

check('arrival protection rejects priming, and destroyed or new-phase cores cannot inherit an opening',()=>{
 const{api:a,e}=prototype(),nodes=a.activeWeakNodes(e),node=nodes[1];e.intro=1;const protectedHit=shotAt(a,e,node,1);near(protectedHit.removed,0);assert.equal(view(a,e,node).stress,0);e.intro=0;prime(a,e,node);a.damageWeakNode(e,node,node.hp);assert.equal(a.nodeIsExposed(e,node),false);assert.equal(view(a,e,node).state,'destroyed');
 e.phase=2;e.hp=e.max*.5;a.updateWeakPoint(e,DT);for(const fresh of a.activeWeakNodes(e)){assert.equal(a.nodeIsExposed(e,fresh),false);assert.equal(view(a,e,fresh).stress,0)}
});

check('a local opening expires through recovery and subsequent precise fire can prime it again',()=>{
 const{api:a,e}=prototype(),node=a.activeWeakNodes(e)[1];prime(a,e,node);advance(a,2.7);assert.equal(a.nodeIsExposed(e,node),false);assert.equal(view(a,e,node).state,'sealed');near(view(a,e,node).stress,0);
 for(let n=0;n<4;n++){if(n)advance(a,.13);shotAt(a,e,node)}assert.equal(view(a,e,node).state,'opening');assert.equal(a.nodeIsExposed(e,node),false);waitForOpen(a,e,node);assert.equal(e.weakOpen,false);
});

check('inactive runs, invalid flagged test actors, practice and replacement encounters cannot inherit a breach',()=>{
 const{api:a,e}=prototype(),node=a.activeWeakNodes(e)[1];a.setPrototypeContext(false);assert.equal(a.coreExposure.registerHit(e,node,{charge:1}).accepted,false);a.updateWeakPoint(e,.5);assert.equal(a.nodeIsExposed(e,node),false);
 a.setPrototypeContext(true,true);assert.equal(a.coreExposure.registerHit(e,node,{charge:1}).accepted,false);a.setPrototypeContext(true,false);const oldType=e.type;e.type=3;assert.equal(a.coreExposure.registerHit(e,node,{charge:1}).accepted,false);e.type=oldType;
 a.startBossLab(4);const replacement=a.isolateCoreFixture();assert.notEqual(replacement,e);assert.equal(view(a,replacement,a.activeWeakNodes(replacement)[1]).stress,0);assert.equal(a.nodeIsExposed(replacement,a.activeWeakNodes(replacement)[1]),false);
});

check('Art Inspector uses its requested material and restores the exact frozen transient opening',()=>{
 const{api:a,e,rng}=prototype(),node=a.activeWeakNodes(e)[1];prime(a,e,node);const original={view:view(a,e,node),nodes:plain(a.activeWeakNodes(e)),hp:e.hp,clock:e.clock};
 a.openArtInspection();a.setInspectionMaterial('closed');assert.equal(a.nodeIsExposed(e,node),false,'Closed art preview must override a live local exposure');a.advanceArtInspection(.4);a.setInspectionMaterial('exposed');assert.equal(a.nodeIsExposed(e,node),true);a.closeArtInspection();near(e.hp,original.hp);near(e.clock,original.clock);assert.deepEqual(plain(a.activeWeakNodes(e)),original.nodes);assert.deepEqual(view(a,e,node),original.view);
 a.pause();const paused=view(a,e,node);for(let n=0;n<4;n++)a.loop(1000+n*1000);assert.deepEqual(view(a,e,node),paused);a.pause();a.update(DT);assert.ok(view(a,e,node).remaining<paused.remaining);return{remainingAfterPreview:original.view.remaining};
});

check('core material descriptions are immutable reads and map individual health without advancing breach timers',()=>{
 const{api:a,e,rng}=prototype(),nodes=a.activeWeakNodes(e),node=nodes[1];prime(a,e,node);const before=JSON.stringify({e,player:a.player}),state=view(a,e,node),random=rng();
 for(let n=0;n<20;n++){const cue=a.nodeMaterialCue(e,node,1);assert.equal(typeof cue,'object');assert.ok(cue);assert.equal(JSON.stringify({e,player:a.player}),before)}assert.deepEqual(view(a,e,node),state);assert.deepEqual(rng(),random);
});

check('all 22 encounters and 38 phases retain their existing global exposure contract',()=>{
 const g=boot(),a=g.api;let phases=0,cores=0;
 for(const[family,count]of[['mini',10],['main',10],['epic',2]])for(let type=0;type<count;type++){
  if(family==='mini')a.startMiniBossLab(type);else if(family==='main')a.startBossLab(type);else a.startEpicBossLab(type);
  for(let phase=1;phase<=(family==='mini'?1:family==='main'?2:4);phase++){
   const e=a.isolateCoreFixture(phase),nodes=a.activeWeakNodes(e);e.weakOpen=false;for(const[nodeIndex,node]of nodes.entries()){assert.equal(a.nodeIsExposed(e,node),false);assert.equal(a.nodeMaterialCue(e,node,nodeIndex).sealed,true);assert.equal(view(a,e,node).stress,0)}
   e.weakOpen=true;for(const[nodeIndex,node]of nodes.entries()){assert.equal(a.nodeIsExposed(e,node),true);assert.equal(a.nodeMaterialCue(e,node,nodeIndex).highlight,true);node.destroyed=true;node.hp=0;assert.equal(a.nodeIsExposed(e,node),false);node.destroyed=false;node.hp=node.max;cores++}phases++;
  }
 }
 assert.equal(phases,38);return{encounters:22,phases,cores};
});

checkThrough(207,'compares with the frozen v177 build; encounters changed on purpose in v208/v209','untargeted Story armor and ordinary exposed damage retain the frozen v177 resources and RNG',()=>{
 const baseline='tools/fixtures/core-feedback-v177-game.js.gz';assert.equal(fs.existsSync(path.join(root,baseline)),true,'Keep the frozen pre-pass game for parity evidence');
 const run=factory=>{const g=boot(factory),a=g.api;a.start('story');a.setWave(5);a.makeBoss();const e=a.isolateCoreFixture();for(let n=0;n<12;n++){shotAt(a,e,a.activeWeakNodes(e)[2],n%4===0?1:0);advance(a,.13)}e.weakOpen=true;for(let n=0;n<3;n++)shotAt(a,e,a.activeWeakNodes(e)[n]);for(let n=0;n<20;n++)a.update(DT);return{rng:g.rng(),player:plain(a.player),boss:plain(e),shots:plain(a.shots),enemyShots:plain(a.enemyShots),particles:plain(a.particles),debris:plain(a.debris),stats:plain(a.runStats)}};
 const before=run(loader(baseline)),after=run(createGame);assert.deepEqual(after,before);return{rngCalls:after.rng.calls};
});

const passed=results.filter(row=>row.passed===true).length,failed=results.filter(row=>row.passed===false).length,retired=results.filter(row=>row.retired).length,hash=name=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
const report={source:currentSource,sourceHash:hash(currentSource),modelHash:hash('core-exposure.js'),passed,failed,results,limits:'Native handlers in temporary VM pilots. Staged source positions isolate collision correctness, not human skill, actual input hardware, rendered pixels, frame rate or campaign difficulty.'};
fs.writeFileSync(path.join(root,'artifacts/core-exposure-integration-v178-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} core-exposure integration groups passed, ${failed} failed`+(retired?`, ${retired} retired`:''));if(failed)process.exitCode=1;
