#!/usr/bin/env node
'use strict';
// Private native pilots: admission budgets, committed movement and warning
// contracts. These checks do not judge final pixels or human campaign balance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),harnessFile=path.join(__dirname,'verify-game.cjs'),arg=process.argv.find(v=>v.startsWith('--source=')),sourcePath=arg?arg.slice(9):'game.js';
const source=fs.readFileSync(path.resolve(root,sourcePath),'utf8'),results=[],DT=1/120,plain=value=>JSON.parse(JSON.stringify(value));
const near=(actual,expected,epsilon=1e-8)=>assert.ok(Math.abs(actual-expected)<=epsilon,`${actual} != ${expected}`);
function check(name,work){try{const details=work();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
const RELEASE=Number(fs.readFileSync(path.join(root,'index.html'),'utf8').match(/game\.js\?v=(\d+)/)[1]);
// A group that compares the game with the frozen v177 build can only hold up to v207; later releases changed encounters on purpose.
function checkThrough(lastRelease,reason,name,work){if(RELEASE<=lastRelease)return check(name,work);results.push({name,passed:null,retired:true,reason});console.log('RETIRED '+name+' ('+reason+')')}
function factory(input,disable=false){
 let body=input;
 if(disable){const hook='function assignEnemyRoles(firstIndex){';assert.ok(body.includes(hook),'Native role admission hook remains available');body=body.replace(hook,hook+'return;')}
 body=body.replaceAll('enemies.push(','roleEnemyPush(').replaceAll('enemyShots.push(','roleShotPush(');
 let support=fs.readFileSync(harnessFile,'utf8');const cut=support.indexOf('const game = createGame();');assert.ok(cut>0,'Shared native pilot boundary remains available');support=support.slice(0,cut);
 const sourceHook="const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');";assert.ok(support.includes(sourceHook));support=support.replace(sourceHook,()=>`const source=${JSON.stringify(body)};`);
 support=support.replace('globalThis.__gameTest = {',`
 let roleProbe={births:[],shots:[]};
 function roleEnemyPush(...items){roleProbe.births.push(...items);return enemies.push(...items)}
 function roleShotPush(...items){roleProbe.shots.push(...items);return enemyShots.push(...items)}
 globalThis.__gameTest = {
  assignEnemyRoles,enemyRoleCanTell,updateEnemyRole,updateOrdinaryEnemyFire,enemyRoleBank,drawEnemyRoleAccent,drawHostileWarning,updateHostileShot,currentFieldBeat,
  get roleProbe(){return roleProbe},get stageIntro(){return stageIntro},
  roleFixture(stage=4,post=false,clock=26,options={}){
   wave=stage;t=(post?48:0)+clock;beginStage(false,false);stageIntro=options.intro||0;
   miniBossSpawned=post;stagePostEliteClock=post?clock:-1;miniBoss=boss=null;
   enemies=[];enemyShots=[];shots=[];pickups=[];stageHazards=[];particles=[];debris=[];
   stageApexIntro=-1;stageEncounterCursor=0;stageEvent=0;stageHazardClock=999;spawn=999;
   victoryDelay=null;state='playing';bossLab=!!options.lab;bossLabLevel=!!options.levelLab;
   runMode=options.mode||'story';runActive=true;trainingSession=options.training?{id:'move',observed:new Set(),clock:0,shotClock:99}:null;
   window.STARFIGHTER_TRAINING_SANDBOX=!!options.practice;
   player.x=145;player.y=H/2;player.hp=1000;player.maxHp=3;player.inv=999;player.pod.owned=false;player.bits=player.missileLevel=0;player.podAuto=false;
   roleProbe={births:[],shots:[]};return currentFieldBeat();
  },
  roleAllowSpawns(){spawn=.8;stageHazardClock=5.4},roleSetVictory(value){victoryDelay=value},roleSetApex(value){stageApexIntro=value},
 `);
 const loader=new Module(harnessFile,module);loader.filename=harnessFile;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',harnessFile);
 return(seed=18003)=>{let value=seed,calls=0;const g=loader.exports.createGame({ruleset:'streamlined-v1',prepare(sandbox){const math=Object.create(Math);math.random=()=>{calls++;value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296};sandbox.Math=math}});g.api.start('story');g.seed=n=>{value=n;calls=0};g.rng=()=>({value,calls});return g};
}
const boot=factory(source),baseBoot=factory(source,true);
function unit(a,type='turret',extra={}){const threat=a.sectorThreat();return{x:520,y:200,r:type==='turret'?17:10,hp:type==='turret'?5:1,maxHp:type==='turret'?5:1,speed:0,type,stageStyle:'drift',threat,phase:0,cool:0,coolScale:threat.fireScale,contactDamage:1,c:'#fff',...(type==='wing'?{formationIndex:3,formationCount:4,formationKind:'stagger'}:{}),...extra}}
function admit(a,type='turret',extra={}){const e=unit(a,type,extra),start=a.enemies.length;a.enemies.push(e);a.assignEnemyRoles(start);return e}
function roleStep(a,e,dt){e.x-=e.speed*dt;e.phase+=dt;return a.updateEnemyRole(e,dt)}
function advance(a,seconds,hz=120){for(let n=0;n<Math.round(seconds*hz);n++)a.update(1/hz)}
const roles=a=>a.enemies.filter(e=>e.combatRole&&!e.dead&&e.hp>0);

check('seeded native batches preserve enemy count, HP, support metadata and exact admission RNG draws',()=>{
 let batches=0,enemies=0,hp=0;const counts={};
 for(const stage of[1,2,3,4,7,10])for(const clock of[8,26])for(const seed of[1103,2026]){
  const before=baseBoot(seed),after=boot(seed);before.api.roleFixture(stage,false,clock);after.api.roleFixture(stage,false,clock);before.seed(seed);after.seed(seed);
  for(let n=0;n<40;n++){
   const oldStart=before.api.enemies.length,newStart=after.api.enemies.length,rngStart=before.rng().calls;before.api.spawnEnemy();after.api.spawnEnemy();
   const oldBatch=before.api.enemies.slice(oldStart),newBatch=after.api.enemies.slice(newStart);assert.equal(newBatch.length,oldBatch.length);assert.deepEqual(after.rng(),before.rng());
   const draws=before.rng().calls-rngStart;assert.equal(draws,oldBatch.length===4?(stage===1?2:3):4);
   for(let i=0;i<oldBatch.length;i++){const expected=plain(oldBatch[i]),actual=plain(newBatch[i]);for(const key of Object.keys(expected))assert.deepEqual(actual[key],expected[key],`mission ${stage} native ${key}`);if(actual.formationIndex===0)assert.equal(actual.combatRole,undefined);enemies++;hp+=actual.hp;counts[actual.type]=(counts[actual.type]||0)+1}batches++;
  }
 }
 return{batches,enemies,totalHp:hp,nativeTypes:counts,scope:'Exact admission draws and native metadata; behavior changes may alter later shared combat/cosmetic RNG.'};
});

check('mission and field-beat introductions exclude quiet beats, Practice, Rush and direct encounter labs',()=>{
 const cases=[];
 for(const row of[
  {stage:1,clock:26,allow:[]},{stage:2,clock:2,allow:[]},{stage:2,clock:8,allow:['sentry']},{stage:2,clock:20,allow:[]},{stage:2,clock:26,allow:['sentry']},{stage:2,clock:43,allow:[]},
  {stage:3,clock:26,allow:['sentry']},{stage:4,clock:26,allow:['sentry','interceptor']},{stage:4,post:true,clock:5,allow:['sentry','interceptor']},{stage:4,post:true,clock:12,allow:[]},{stage:4,post:true,clock:22,allow:['sentry','interceptor']},
  {stage:4,clock:26,intro:1,allow:[]},{stage:4,clock:26,training:true,allow:[]},{stage:4,clock:26,practice:true,allow:[]},{stage:4,clock:26,mode:'rush',allow:[]},
  {stage:4,clock:26,lab:true,allow:[]},{stage:4,clock:26,lab:true,levelLab:true,allow:['sentry','interceptor']},{stage:4,clock:26,mode:'replay',allow:['sentry','interceptor']}
 ]){const{api:a}=boot();a.roleFixture(row.stage,!!row.post,row.clock,row);admit(a);admit(a,'wing');assert.deepEqual(plain(roles(a).map(e=>e.combatRole)),row.allow,JSON.stringify(row));cases.push({stage:row.stage,post:!!row.post,clock:row.clock,roles:row.allow})}
 const{api:a}=boot();a.roleFixture(3,false,26);assert.equal(admit(a,'wing').combatRole,'interceptor');return{contexts:cases.length,mission3:'One role at a time; either role can be introduced.'};
});

check('role caps stay at one through mission3 and two thereafter, with one of each role',()=>{
 const rows=[];for(let stage=2;stage<=10;stage++){
  const{api:a}=boot();a.roleFixture(stage,false,26);for(let n=0;n<10;n++){admit(a);admit(a,'wing')}
  const assigned=roles(a),cap=stage<4?1:2;assert.equal(assigned.length,cap);assert.equal(new Set(assigned.map(e=>e.combatRole)).size,cap);rows.push({stage,roles:assigned.map(e=>e.combatRole)});
 }return{missions:rows};
});

check('formation leaders and earlier wings retain native behavior and new-batch admission never retries old births',()=>{
 const{api:a}=boot();a.roleFixture(4,false,26);const leader=admit(a,'drone',{formationIndex:0,formationCount:4}),wing=admit(a,'wing',{formationIndex:2});assert.equal(leader.combatRole,undefined);assert.equal(wing.combatRole,undefined);
 const sentry=admit(a),interceptor=admit(a,'wing'),blocked=admit(a);assert.equal(blocked.combatRole,undefined);sentry.dead=true;interceptor.dead=true;const fresh=admit(a);assert.equal(fresh.combatRole,'sentry');assert.equal(blocked.combatRole,undefined,'A rejected birth stays ordinary when a later birth is admitted');return{preservedLeader:true,rejectedBirthRetries:0,scope:'Native admission is called only for newly created batch indices.'};
});

check('sentries replace ordinary fire with one locked amber warning and at least1.8-second recovery cadence',()=>{
 const{api:a}=boot();a.roleFixture();const e=admit(a);a.player.y=410;roleStep(a,e,DT);assert.equal(a.roleProbe.shots.length,1);const b=a.enemyShots[0];assert.equal(b.pressureLance,true);assert.equal(b.piercing,true);assert.equal(b.localEmitter,true);assert.equal(b.sentry,true);near(b.warn,.65);near(b.targetY,410);assert.ok(e.cool>=1.8);assert.equal(e.pressureCycle,undefined);
 a.player.y=70;for(let n=0;n<77;n++){a.updateHostileShot(b,DT);roleStep(a,e,DT)}assert.ok(b.warn>0);assert.equal(a.roleProbe.shots.length,1);near(b.targetY,410);a.updateHostileShot(b,DT);assert.equal(b.owner,null);near(b.warn,0);assert.ok(b.vy>0,'The shot aims at the saved lower lane, not the moved pilot');
 for(let n=0;n<110;n++)roleStep(a,e,DT);assert.equal(a.roleProbe.shots.length,1);return{warningSeconds:.65,ordinaryShots:0,amberShots:1,minCadence:1.8};
});

check('specialists never begin attacks offscreen, behind the pilot or inside220 pixels',()=>{
 let cases=0;for(const type of['turret','wing'])for(const x of[1000,100,340]){const{api:a}=boot();a.roleFixture();const e=admit(a,type,{x});roleStep(a,e,DT);assert.equal(e.roleState.mode,'approach');assert.equal(a.roleProbe.shots.length,0);cases++}const{api:a}=boot();a.roleFixture();const wing=admit(a,'wing',{x:600});roleStep(a,wing,DT);assert.equal(wing.roleState.mode,'approach','Interceptor must enter the220–380 pixel start band');return{positions:cases+1,interceptorStartDx:[220,380]};
});

check('interceptors show0.55-second tell, commit once to a bounded saved lane and never shoot',()=>{
 const{api:a}=boot();a.roleFixture();const e=admit(a,'wing',{x:480,y:200});a.player.y=450;roleStep(a,e,DT);assert.equal(e.roleState.mode,'windup');const from=e.roleState.fromY,target=e.roleState.toY;near(target-from,96);a.player.y=65;
 for(let n=0;n<65;n++)roleStep(a,e,DT);assert.equal(e.roleState.mode,'windup');near(e.y,from);roleStep(a,e,DT);assert.equal(e.roleState.mode,'commit');near(e.roleState.toY,target);for(let n=0;n<48;n++)roleStep(a,e,DT);near(e.y,(from+target)/2,1.1);for(let n=0;n<55;n++)roleStep(a,e,DT);assert.equal(e.roleState.mode,'exit');near(e.y,target);for(let n=0;n<240;n++)roleStep(a,e,DT);near(e.y,target);assert.equal(a.roleProbe.shots.length,0);return{tell:.55,commit:.8,laneDelta:target-from,shotCount:0};
});

check('interceptor lane endpoints and leftover-time movement match30/60/120Hz',()=>{
 const rows=[];for(const startY of[65,200,475]){
  const endpoints=[];for(const hz of[30,60,120]){const{api:a}=boot();a.roleFixture();const e=admit(a,'wing',{x:480,y:startY});a.player.y=startY<270?495:45;roleStep(a,e,DT);const from=e.roleState.fromY;const snapshots=[];for(let n=0;n<hz*2;n++){roleStep(a,e,1/hz);if((n+1)%(hz/10)===0)snapshots.push({time:(n+1)/hz,y:e.y,mode:e.roleState.mode})}assert.equal(e.roleState.mode,'exit');assert.ok(e.y>=64&&e.y<=476);assert.ok(Math.abs(e.y-from)<=96+1e-8);endpoints.push({hz,y:e.y,toY:e.roleState.toY,snapshots})}for(const row of endpoints.slice(1)){near(row.y,endpoints[0].y);near(row.toY,endpoints[0].toY);row.snapshots.forEach((point,i)=>{near(point.y,endpoints[0].snapshots[i].y);assert.equal(point.mode,endpoints[0].snapshots[i].mode)})}rows.push({startY,endpoints});
 }return{trajectories:rows};
});

check('specialist attack tells serialize with each other and with existing amber warnings',()=>{
 const{api:a}=boot();a.roleFixture();const sentry=admit(a),interceptor=admit(a,'wing',{x:480});roleStep(a,sentry,DT);roleStep(a,interceptor,DT);assert.equal(interceptor.roleState.mode,'approach');assert.equal(a.roleProbe.shots.length,1);
 a.enemyShots[0].dead=true;roleStep(a,sentry,.9);roleStep(a,interceptor,DT);assert.equal(interceptor.roleState.mode,'windup');sentry.cool=0;roleStep(a,sentry,DT);assert.equal(a.roleProbe.shots.length,1,'Sentry waits during the interceptor tell/commit');return{simultaneousSpecialistTells:1};
});

check('destroyed or removed sentries cancel their warnings without a posthumous shot',()=>{
 let cases=0;for(const change of['dead','zeroHp','removed']){const{api:a}=boot();a.roleFixture();const e=admit(a);roleStep(a,e,DT);const b=a.enemyShots[0];if(change==='dead')e.dead=true;else if(change==='zeroHp')e.hp=0;else a.enemies.length=0;a.updateHostileShot(b,1);assert.equal(b.dead,true);assert.ok(b.warn>0);cases++}return{cancelCases:cases};
});

check('ordinary enemies retain the existing pink stream and third-cycle amber pressure',()=>{
 const{api:a}=boot();a.roleFixture();const e=unit(a,'drone',{cool:0});a.enemies.push(e);for(let n=0;n<1200;n++){e.cool=Math.min(e.cool,0);a.updateOrdinaryEnemyFire(e,DT);if(a.roleProbe.shots.length>=4)break}const shots=a.roleProbe.shots;assert.equal(shots.filter(b=>!b.pressureLance).length,3);assert.equal(shots.filter(b=>b.pressureLance).length,1);assert.equal(e.combatRole,undefined);return{pink:3,amber:1};
});

check('pause freezes specialist movement, warning, cooldown and field clocks',()=>{
 const{api:a}=boot();a.roleFixture();const e=admit(a),wing=admit(a,'wing',{x:480});a.update(DT);a.loop(1000);a.pause();const snapshot=JSON.stringify({e,wing,shots:a.enemyShots,t:a.time,post:a.postEliteClock});for(let n=0;n<30;n++)a.loop(1100+n*100);assert.equal(JSON.stringify({e,wing,shots:a.enemyShots,t:a.time,post:a.postEliteClock}),snapshot);a.pause();a.update(DT);assert.ok(a.time>JSON.parse(snapshot).t);return{pausedNativeFrames:30};
});

check('local accents and sentry warnings preserve drawing state without adding target lines',()=>{
 const g=boot(),a=g.api,ctx=a.drawingContext;a.roleFixture();const sentry=admit(a),wing=admit(a,'wing',{x:480});roleStep(a,sentry,DT);const warning=a.enemyShots[0];
 wing.roleState={mode:'windup',time:.3,fromY:200,toY:296};
 for(const e of[sentry,wing]){const before=JSON.stringify(e),random=g.rng();ctx.globalAlpha=.73;ctx.globalCompositeOperation='screen';ctx.shadowBlur=17;ctx.filter='brightness(.8)';ctx.trace=[];a.drawEnemyRoleAccent(e);assert.equal(JSON.stringify(e),before);assert.deepEqual(g.rng(),random);near(ctx.globalAlpha,.73);near(ctx.shadowBlur,17);assert.equal(ctx.globalCompositeOperation,'screen');assert.equal(ctx.filter,'brightness(.8)');assert.ok(ctx.trace.length>0);assert.ok(ctx.trace.filter(row=>['moveTo','lineTo'].includes(row.op)).every(row=>Math.abs(row.args[0])<40&&Math.abs(row.args[1])<40));ctx.trace=null}
 const before=JSON.stringify(warning);ctx.trace=[];a.drawHostileWarning(warning);const path=ctx.trace.filter(row=>['moveTo','lineTo'].includes(row.op));assert.ok(!path.some(row=>row.args[0]===warning.targetX&&row.args[1]===warning.targetY),'Sentry tells remain at the emitter');assert.equal(JSON.stringify(warning),before);ctx.trace=null;/* v300.7: the lean follows the steadied heading, not the attack step. */for(const[mode,time]of[['windup',.3],['commit',.4],['exit',0]]){Object.assign(wing.roleState,{mode,time});wing.heading=wing.previousHeading=0;near(a.enemyRoleBank(wing),0);wing.heading=wing.previousHeading=-.12;near(a.enemyRoleBank(wing),-.12)}return{roles:2,localWarning:true,limit:'Native canvas commands establish locality/state only; they do not prove final pixels.'};
});

checkThrough(207,'compares with the frozen v177 build; encounters changed on purpose in v208/v209','Mission1 authored definitions remain exact against the trackedv177 fixture',()=>{
 const frozen=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/core-feedback-v177-game.js.gz'))).toString('utf8');
 function span(text,start,end){const from=text.indexOf(start),to=text.indexOf(end,from);assert.ok(from>=0&&to>from);return text.slice(from,to).replace(/\r\n/g,'\n')}
 for(const[start,end]of[['const levelOneTimeline=','function spawnLevelOneUnit'],['function spawnLevelOneUnit','function setStageCue'],['function spawnMeridianWreckBeat','function spawnLevelOneBeat'],['function spawnLevelOneBeat','function updateLevelOneTimeline'],['function updateLevelOneTimeline','function beginApexArrival']])assert.equal(span(source,start,end),span(frozen,start,end),start);
 const before=baseBoot(1103),after=boot(1103);before.api.roleFixture(1);after.api.roleFixture(1);before.seed(1103);after.seed(1103);let count=0;for(const beat of[...after.api.levelOneTimeline,...after.api.levelOnePostMiniTimeline]){before.api.spawnLevelOneBeat(beat);after.api.spawnLevelOneBeat(beat);assert.deepEqual(plain(after.api.enemies),plain(before.api.enemies));assert.deepEqual(plain(after.api.stageHazards),plain(before.api.stageHazards));assert.deepEqual(after.rng(),before.rng());count++}return{authoredBeats:count,fixture:'tracked frozen v177'};
});

check('all native field clocks remain48/36 seconds and quiet windows admit no catch-up specialists',()=>{
 const sections=[];
 for(let stage=1;stage<=10;stage++)for(const post of[false,true]){
  const{api:a}=boot(1103);a.roleFixture(stage,post,0);a.roleAllowSpawns();
  const duration=post?36:48;let peakRoles=0,peakTells=0;
  for(let n=0;n<Math.round((duration-DT*2)/DT);n++){
   a.update(DT);
   const live=roles(a);
   // Stitchwing counts toward the specialist cap, but its safe heal can overlap one attack.
   const tells=live.filter(e=>e.combatRole!=='splice-moth'&&['windup','commit','burst'].includes(e.roleState?.mode));
   peakRoles=Math.max(peakRoles,live.length);peakTells=Math.max(peakTells,tells.length);
   assert.ok(live.length<=(stage===1?0:stage<4?1:2));
   assert.equal(new Set(live.map(e=>e.combatRole)).size,live.length,'Each specialist role may appear only once at a time');
   assert.ok(tells.length<=1,`Mission ${stage} overlapping attacks: ${tells.map(e=>e.combatRole).join(', ')}`);
  }
  assert.equal(!!a.miniBoss,false);assert.ok(a.stageApexIntro<0);
  const births=a.roleProbe.births;
  sections.push({stage,post,duration,enemies:births.length,totalHp:births.reduce((sum,e)=>sum+e.maxHp,0),shots:a.roleProbe.shots.length,amber:a.roleProbe.shots.filter(b=>b.pressureLance).length,roleBirths:{sentry:births.filter(e=>e.combatRole==='sentry').length,interceptor:births.filter(e=>e.combatRole==='interceptor').length},peakRoles,peakTells});
  advance(a,DT*4);assert.ok(post?a.stageApexIntro>=0:!!a.miniBoss)
 }
 const{api:a}=boot();a.roleFixture(4,false,20);a.roleAllowSpawns();advance(a,3.6);/* v300.4 shortened the empty gaps, so a few ordinary enemies may come. */const quiet=a.roleProbe.births;assert.ok(quiet.length<=3,'Still a quiet window: '+quiet.length);assert.ok(quiet.every(e=>!e.combatRole),'No catch-up specialists');assert.equal(roles(a).length,0);return{sections,quietBirths:quiet.length};
});

const passed=results.filter(v=>v.passed===true).length,failed=results.filter(v=>v.passed===false).length,retired=results.filter(v=>v.retired).length;
const report={source:sourcePath,sourceHash:crypto.createHash('sha256').update(source).digest('hex'),passed,failed,results,limits:'Isolated memory-only native pilots. Admission RNG parity is not whole-campaign RNG parity. Bounded HP, body count, emitted shots and locked paths do not establish human difficulty, actual input usability, final pixels or animation taste. No real pilot save is read or changed.'};
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts/enemy-roles-v180-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} enemy role groups passed, ${failed} failed`+(retired?`, ${retired} retired`:''));if(failed)process.exitCode=1;
