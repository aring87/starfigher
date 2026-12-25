#!/usr/bin/env node
'use strict';
// Disposable native game pilots. These checks measure emitted budgets, paths,
// collision contracts and canvas commands, not human aim, GPU pixels or balance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),harnessFile=path.join(__dirname,'verify-game.cjs'),arg=process.argv.find(v=>v.startsWith('--source=')),sourcePath=arg?arg.slice(9):'game.js';
const source=fs.readFileSync(path.resolve(root,sourcePath),'utf8'),results=[],DT=1/120;
let support=fs.readFileSync(harnessFile,'utf8').split('const game = createGame();')[0];
support=support.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');",()=>`const source = ${JSON.stringify(source)};`);
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  fireForceLaser,fireMissiles,movePlayerShot,updateForceFireCadence,combatProgressionCaps,enforceCombatProgression,chargeOutput,podDirection,bitPositions,
  sweptHit,sweptWeakPointHit,snapshotWeakPointFrame,playerHomingTargets,drawPlayerShot,diagnosticSource,
  get forceInterval(){return FORCE_EMISSION_INTERVAL},get forceLifetime(){return FORCE_SHOT_LIFETIME},
  forceFixture(){boss=miniBoss=null;enemies=[];shots=[];enemyShots=[];pickups=[];epicHeavies=[];stageHazards=[];stageIntro=0;stageHazardClock=spawn=999;stageApexIntro=stagePostEliteClock=-1;victoryDelay=null;miniBossSpawned=false;t=0;wave=4;player.inv=999;player.critChance=0;player.missileLevel=player.bits=0;player.gun=1;player.pod.owned=true;player.laserLevel=1;player.laserColor='red';return player},
  setVictory(value){victoryDelay=value},setGuardians(value){epicHeavies=value},
  coreFixture(){const e=boss;Object.assign(e,{x:715,y:180,intro:0,phaseTransition:0,hidden:false,ritual:null,clock:3,cool:999,weakOpen:true,weakTelegraph:0,weakTimer:999,hitFlash:0,visualAngle:0});return e},
  setPresentation(options){Object.assign(settings,options)},
`);
const loader=new Module(harnessFile,module);loader.filename=harnessFile;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',harnessFile);
const createGame=loader.exports.createGame,plain=v=>JSON.parse(JSON.stringify(v)),near=(actual,expected,epsilon=1e-8)=>assert.ok(Math.abs(actual-expected)<=epsilon,`${actual} != ${expected}`);
function check(name,work){try{const details=work();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
function boot(){let seed=17903,calls=0;const g=createGame({ruleset:'streamlined-v1',prepare(sandbox){const math=Object.create(Math);math.random=()=>{calls++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};sandbox.Math=math}});g.api.start('story');g.api.forceFixture();g.rng=()=>({seed,calls});return g}
function arm(a,color,level=1,side='front'){Object.assign(a.player,{laserColor:color,laserLevel:level,forceFireTimer:0,forcePendingCharge:0});Object.assign(a.player.pod,{owned:true,mode:'docked',dockSide:side,x:195,y:270});a.shots.length=0}
function emit(a,color,level=1,charge=0,side='front'){arm(a,color,level,side);assert.equal(a.fireForceLaser(charge),true);return a.shots.filter(b=>b.pod)}
function sum(rows){return rows.reduce((n,b)=>n+b.d,0)}
function advance(a,seconds){for(let i=0;i<Math.round(seconds/DT);i++)a.update(DT)}
function equip(a,pieces){a.oldGear.on=true;a.garage.inventory=[];a.garage.equipped={weapon:null,armor:null,engine:null,pod:null};pieces.forEach(([slot,intrinsic],i)=>{const item=a.normalizeGearItem({...a.generateGear(0),id:`force179-${slot}`,slot,stats:{},power:100,alignment:['VANGUARD','AEGIS','VECTOR'][i%3],gunVariant:intrinsic,trait:intrinsic});a.garage.inventory.push(item);a.garage.equipped[slot]=item.id})}

check('all colors preserve exact level, charge, color-stat and rear-mount emitted budgets',()=>{
 const{api:a}=boot(),budgets={red:[0,.45,.72,1.05],blue:[0,.34,.60,.87],yellow:[0,.26,.46,.66]},counts={red:[0,1,1,1],blue:[0,2,2,3],yellow:[0,1,2,3]};let volleys=0;
 Object.assign(a.player,{podDamage:1.19,rearForce:1.1664,redForce:1.04,blueForce:1.07,yellowForce:1.09,damage:1.05,chargeDamage:1.12,shieldedChargeBonus:.06,shield:1});
 for(const color of Object.keys(budgets))for(let level=1;level<=3;level++)for(const charge of[0,.24,1])for(const side of['front','rear']){
  const rows=emit(a,color,level,charge,side),factor=1.19*a.player[color+'Force']*(side==='rear'?1.1664:1)*(1+7*charge*charge);
  assert.equal(rows.length,counts[color][level]);near(sum(rows),budgets[color][level]*factor);for(const b of rows){assert.equal(b.forceKind,color);assert.equal(b.charge,false);assert.equal(Math.sign(b.vx),side==='rear'?-1:1)}volleys++;
 }
 near(a.forceInterval,.24);near(a.forceLifetime,3);return{volleys,unmodifiedForceDps:{red:budgets.red.slice(1).map(n=>n/.24),blue:budgets.blue.slice(1).map(n=>n/.24),yellow:budgets.yellow.slice(1).map(n=>n/.24)}};
});

check('Red speed and penetration, Yellow speed and steering, and Red-only Bit bonuses remain bounded',()=>{
 const{api:a}=boot();let configurations=0;
 for(let level=1;level<=3;level++){
  const red=emit(a,'red',level);near(red[0].vx,690+35*level);near(red[0].vy,0);assert.equal(red[0].pierce,level===3?1:0);
  const yellow=emit(a,'yellow',level);for(const ray of yellow){near(ray.vx,465+22*level);near(ray.homingPlayer,1.55+level*.35);assert.equal(ray.waveRay,true);assert.equal(ray.pierce,undefined)}
  for(const color of['red','blue','yellow'])for(const bits of[0,1,2]){
   a.player.bits=bits;emit(a,color,level);const bitRows=a.shots.filter(b=>b.bit);assert.equal(bitRows.length,color==='red'?bits:0);near(sum(bitRows),color==='red'?bits*[0,.07,.095,.12][level]:0);assert.ok(bitRows.every(b=>!b.pod&&!b.forceKind));configurations++;
  }
 }
 return{configurations};
});

check('actual Sync, manual fire and queued strongest charge share one emission gate',()=>{
 const{api:a}=boot();arm(a,'blue',1);Object.assign(a.player,{podAuto:true,podAutoTimer:0});Object.assign(a.player.pod,{mode:'deployed',x:310,y:270});
 const original=a.shots;
 for(let tick=0;tick<360;tick++){a.fire(0);a.update(DT)}
 assert.notEqual(a.shots,original,'Native update retains its normal filtering');
 // Output telemetry is independent of offscreen removal, so use exact total fires.
 assert.ok(a.runStats.shotsFired>=360+2*12&&a.runStats.shotsFired<=360+2*13,'Three seconds cannot add a second Sync firing channel');
 a.forceFixture();arm(a,'yellow',1);assert.equal(a.fireForceLaser(0),true);assert.equal(a.fireForceLaser(.4),false);assert.equal(a.fireForceLaser(1),false);assert.equal(a.fireForceLaser(.7),false);near(a.player.forcePendingCharge,1);
 a.updateForceFireCadence(.24);assert.equal(a.shots.length,2);near(a.shots[1].d,.26*8);near(a.player.forcePendingCharge,0);assert.equal(a.fireForceLaser(0),false);
 a.setVictory({time:1,run(){}});a.player.forcePendingCharge=1;a.updateForceFireCadence(1);near(a.player.forcePendingCharge,0);assert.equal(a.fireForceLaser(1),false);return{boundedForceVolleys:[12,13],observedTotalFirePackets:a.runStats.shotsFired};
});

check('actual gear pairs retain conditional fighter, rear Force, Sync and refit effects',()=>{
 const g=boot(),a=g.api;equip(a,[['weapon','siege'],['armor','capacitor']]);a.start('story');a.forceFixture();a.player.shield=1;arm(a,'red',1);a.fire(1);
 const fighter=a.shots.find(b=>!b.pod&&!b.bit&&!b.missile),force=a.shots.find(b=>b.pod);near(fighter.d,a.player.damage*8*1.12*1.06);near(force.d,a.player.podDamage*.45*8);assert.equal(a.gearComboStates().find(p=>p.id==='chargedBastion').active,true);
 equip(a,[['engine','vector'],['pod','relay']]);a.start('story');a.forceFixture();near(a.player.rearForce,1.08*1.08);
 for(const color of['red','blue','yellow']){const front=sum(emit(a,color,1,0,'front')),rear=sum(emit(a,color,1,0,'rear'));near(rear/front,1.08*1.08);arm(a,color,1,'rear');a.player.pod.mode='deployed';a.fireForceLaser();near(sum(a.shots.filter(b=>b.pod)),front)}
 equip(a,[['weapon','sync'],['pod','siphon']]);a.start('story');a.forceFixture();assert.equal(a.player.podAuto,true);near(a.player.podDamage,1.06);near(a.player.podBlockDose,1);
 const before={podDamage:a.player.podDamage,rearForce:a.player.rearForce,podBlockDose:a.player.podBlockDose};for(let n=0;n<4;n++)a.rebuildRunLoadout();for(const key of Object.keys(before))near(a.player[key],before[key]);return{pairs:['chargedBastion','rearGuard','absorptionCircuit']};
});

check('Story mission caps still bound Force, missile and Bit levels; Dev and Rush retain authored caps',()=>{
 const{api:a}=boot();const rows=[];for(let wave=1;wave<=10;wave++){a.setWave(wave);Object.assign(a.player,{laserLevel:99,missileLevel:99,bits:99});const caps=a.enforceCombatProgression();assert.equal(a.player.laserLevel,wave===1?1:wave<4?2:3);assert.equal(a.player.missileLevel,wave<3?1:2);assert.equal(a.player.bits,wave<3?1:2);rows.push(plain(caps))}
 a.startBossLab(0);assert.equal(a.combatProgressionCaps().force,3);a.start('rush');assert.equal(a.combatProgressionCaps().force,3);return{missionCaps:rows};
});

check('Blue banks visibly before the right boundary and retains the deliberate L1/L2 centerline tradeoff',()=>{
 const{api:a}=boot();const banks=[];
 for(let level=1;level<=3;level++){
  const rows=emit(a,'blue',level),expected=level===1?[-.42,.42]:level===2?[-.46,.46]:[-.5,0,.5];rows.forEach((b,i)=>{near(Math.atan2(b.vy,b.vx),expected[i]);assert.equal(b.surfaceBounce,level===3?2:1)});
  for(const row of rows.filter(b=>b.vy!==0)){const b={...row};let bank=null,centerHit=false;for(let n=0;n<240&&b.x<960;n++){a.movePlayerShot(b,DT,[]);if(b.surfaceTurn&&!bank)bank=plain(b.surfaceTurn);if(level<3&&a.sweptHit(b,{x:780,y:270,r:12}))centerHit=true}assert.ok(bank&&bank.x>215&&bank.x<960);assert.equal(centerHit,false);banks.push({level,x:bank.x,y:bank.y})}
 }
 return{banks,meaning:'Emitted damage is preserved; connected output depends on player aim and target placement.'};
});

check('Blue reflected overshoot produces matching 30/60/120 Hz trajectories and bounded bounce budgets',()=>{
 const{api:a}=boot();const rows=[];
 for(const side of['front','rear'])for(let level=1;level<=3;level++){
  const shot=emit(a,'blue',level,0,side)[0],endpoints=[];
  for(const hz of[30,60,120]){const b={...shot};let turns=0;for(let n=0;n<Math.round(hz*2.8);n++){a.movePlayerShot(b,1/hz,[]);if(b.surfaceTurn){turns++;assert.ok(b.surfaceTurn.fraction>=0&&b.surfaceTurn.fraction<=1);assert.ok(b.y>=42&&b.y<=498)}}endpoints.push({hz,x:b.x,y:b.y,vx:b.vx,vy:b.vy,bounces:b.surfaceBounce,turns});assert.equal(turns,level===3?2:1)}
  for(const endpoint of endpoints.slice(1))for(const key of['x','y','vx','vy','bounces','turns'])near(endpoint[key],endpoints[0][key],1e-7);rows.push({side,level,endpoints});
 }
 const nearWall={x:100,y:43,vx:500,vy:-300,r:1,pod:true,surfaceBounce:1};a.movePlayerShot(nearWall,.1,[]);near(nearWall.y,71);assert.equal(nearWall.surfaceBounce,0);assert.ok(nearWall.surfaceTurn);a.movePlayerShot(nearWall,.01,[]);assert.equal(nearWall.surfaceTurn,null);
 const bottomWall={x:100,y:497,vx:-500,vy:300,r:1,pod:true,surfaceBounce:1};a.movePlayerShot(bottomWall,.1,[]);near(bottomWall.y,469);near(bottomWall.surfaceTurn.y,498);near(bottomWall.vy,-300);near(bottomWall.surfaceTurn.x,98+1/3);
 const spent={x:100,y:43,vx:500,vy:-300,r:1,pod:true,surfaceBounce:0};a.movePlayerShot(spent,.1,[]);near(spent.y,13);near(spent.vy,-300);return{trajectories:rows.length};
});

check('piecewise swept collisions cover each bank segment and reject the false straight chord',()=>{
 const{api:a}=boot(),b={x:100,y:50,vx:500,vy:-300,r:.15,pod:true,surfaceBounce:1};a.movePlayerShot(b,.1,[]);near(b.surfaceTurn.x,113+1/3);near(b.surfaceTurn.y,42);near(b.surfaceTurn.fraction,8/30);near(b.x,150);near(b.y,64);
 const before={x:106+2/3,y:46,r:.15},after={x:131+2/3,y:53,r:.15},falseChord={x:113+1/3,y:53+11/15,r:.15};assert.equal(a.sweptHit(b,before),true);assert.equal(a.sweptHit(b,after),true);assert.equal(a.sweptHit(b,falseChord),false);
 assert.equal(a.sweptHit({...b,surfaceTurn:null},before),false);assert.equal(a.sweptHit({...b,surfaceTurn:null},falseChord),true);return{bank:plain(b.surfaceTurn)};
});

check('moving exposed cores use the bank fraction when transforming relative swept paths',()=>{
 const{api:a}=boot();a.startBossLab(4);const e=a.coreFixture(),node=a.activeWeakNodes(e)[1];a.snapshotWeakPointFrame(e,DT);const old=a.worldWeakNode(e,node);e.y+=180;e.clock+=DT;const now=a.worldWeakNode(e,node),turn={x:(old.x+now.x)/2,y:(old.y+now.y)/2,fraction:.5};
 const b={px:turn.x-100,py:turn.y-30,x:turn.x+100,y:turn.y-30,r:.1,surfaceTurn:turn};assert.equal(a.sweptHit(b,now),false);assert.equal(a.sweptWeakPointHit(b,e,node,DT),true);assert.equal(a.sweptWeakPointHit({...b,surfaceTurn:{...turn,fraction:0}},e,node,DT),false);return{nodeRadius:now.r,motion:Math.hypot(now.x-old.x,now.y-old.y)};
});

check('Force expires by three simulation seconds while fighter rounds, Bits and missiles retain lifetime behavior',()=>{
 const{api:a}=boot();const rows=[];for(const color of['red','blue','yellow'])for(const hz of[30,60,120]){const b={...emit(a,color,1)[0],x:400,y:270,vx:0,vy:0};for(let n=0;n<3*hz-1;n++)a.movePlayerShot(b,1/hz,[]);assert.ok(!b.dead);assert.ok(b.forceLife>0);a.movePlayerShot(b,1/hz,[]);assert.equal(b.dead,true);const snapshot=JSON.stringify(b);a.movePlayerShot(b,1,[]);assert.equal(JSON.stringify(b),snapshot,'Expired packets never move or revive');rows.push({color,hz,terminalLife:b.forceLife})}
 for(const extra of[{}, {bit:true}, {missile:true,homingPlayer:2.75}]){const b={x:400,y:270,vx:0,vy:0,r:3,...extra};for(let n=0;n<4*120;n++)a.movePlayerShot(b,DT,[]);assert.ok(!b.dead);assert.equal(b.forceLife,undefined)}
 const target={x:450,y:300,r:8,hp:100},before=JSON.stringify(target),b={...emit(a,'yellow',1)[0],x:400,y:270};for(let n=0;n<360;n++)a.movePlayerShot(b,DT,Object.freeze([Object.freeze(target)]));assert.equal(b.dead,true);assert.equal(JSON.stringify(target),before);return{lifetimes:rows,limit:'Terminal expiry precedes movement in its simulation step; normal 120 Hz cutoff is at most one step early.'};
});

check('pause freezes Force lifetime, expired packets cannot damage, and ordinary Force is consumed after one hit',()=>{
 const{api:a}=boot();const ray=emit(a,'yellow',1)[0];a.update(DT);const frozen=ray.forceLife;a.pause();for(let n=0;n<5;n++)a.loop(1000+n*1000);near(ray.forceLife,frozen);a.pause();a.update(DT);assert.ok(ray.forceLife<frozen);
 for(const color of['blue','yellow']){a.forceFixture();arm(a,color,1);a.fireForceLaser();const b=a.shots[0];Object.assign(b,{x:500,y:270,vx:0,vy:0,homingPlayer:0});a.shots.splice(1);const enemy={x:500,y:270,r:12,hp:100,maxHp:100,speed:0,phase:0,cool:999,type:'drone',c:'#fff',originY:270,formationX:500};a.enemies.push(enemy);a.update(DT);near(enemy.hp,100-b.d);assert.equal(b.dead,true);a.update(DT);near(enemy.hp,100-b.d)}
 a.forceFixture();const expired=emit(a,'yellow',1)[0];Object.assign(expired,{x:500,y:270,vx:0,vy:0,forceLife:DT/2});a.shots.splice(1);const victim={x:500,y:270,r:12,hp:100,maxHp:100,speed:0,phase:0,cool:999,type:'drone',c:'#fff',originY:270,formationX:500};a.enemies.push(victim);a.update(DT);near(victim.hp,100);assert.equal(expired.dead,true);return{oneHitColors:['blue','yellow']};
});

check('Red level-three penetration hits two distinct ordinary targets once each and then ends',()=>{
 const{api:a}=boot(),shot=emit(a,'red',3)[0];Object.assign(shot,{x:500,y:270});const enemies=[500,545].map(x=>({x,y:270,r:12,hp:100,maxHp:100,speed:0,phase:0,cool:999,type:'drone',c:'#fff',originY:270,formationX:x}));a.enemies.push(...enemies);advance(a,.1);for(const enemy of enemies)near(enemy.hp,100-shot.d);assert.equal(shot.pierce,0);assert.equal(shot.dead,true);advance(a,.1);for(const enemy of enemies)near(enemy.hp,100-shot.d);return{distinctHits:2};
});

check('guided rays target the active ritual guardian, preserve candidate arrays and retarget the returned boss',()=>{
 const{api:a}=boot();a.startEpicBossLab(0);const e=a.boss;Object.assign(e,{intro:0,hidden:true,ritual:{result:null}});const active={x:350,y:100,r:25,hp:100,active:true,dead:false},idle={x:900,y:270,r:25,hp:100,active:false,dead:false},spent={x:400,y:200,r:25,hp:0,active:true,dead:true};a.setGuardians([active,idle,spent]);const targets=a.playerHomingTargets();assert.ok(targets.includes(active));assert.ok(!targets.includes(e));assert.ok(!targets.includes(idle));assert.ok(!targets.includes(spent));
 const snapshot=JSON.stringify(targets),b={x:250,y:270,vx:487,vy:0,r:3.8,pod:true,homingPlayer:1.9},automatic={...b};a.movePlayerShot(b,.1,Object.freeze(targets));a.movePlayerShot(automatic,.1);assert.ok(b.vy<0);near(Math.hypot(b.vx,b.vy),487);near(automatic.vx,b.vx);near(automatic.vy,b.vy);assert.equal(JSON.stringify(targets),snapshot);
 e.ritual.result='done';assert.ok(!a.playerHomingTargets().includes(active));e.ritual=null;e.hidden=false;assert.ok(a.playerHomingTargets().includes(e));return{activeGuardians:targets.length};
});

check('in-flight color identity, deterministic silhouettes and canvas state survive color changes and accessibility settings',()=>{
 const{api:a,rng}=boot(),ctx=a.drawingContext,signatures={};for(const color of['red','blue','yellow']){
  const shot={...emit(a,color,1)[0]},snapshot=JSON.stringify(shot);a.player.laserColor=color==='red'?'yellow':'red';assert.equal(a.diagnosticSource(shot),'force-'+color);
  for(const options of[{clearCombat:false,reducedMotion:false},{clearCombat:true,reducedMotion:true}]){a.setPresentation(options);const random=rng();ctx.globalAlpha=.73;ctx.globalCompositeOperation='screen';ctx.shadowBlur=17;ctx.filter='brightness(.8)';ctx.trace=[];a.drawPlayerShot(shot);assert.equal(JSON.stringify(shot),snapshot);assert.deepEqual(rng(),random);near(ctx.globalAlpha,.73);assert.equal(ctx.globalCompositeOperation,'screen');near(ctx.shadowBlur,17);assert.equal(ctx.filter,'brightness(.8)');const signature=JSON.stringify(ctx.trace.map(v=>({op:v.op,args:v.args})));if(signatures[color])assert.equal(signature,signatures[color]);else signatures[color]=signature;ctx.trace=null}
 }
 assert.equal(new Set(Object.values(signatures)).size,3);return{distinctCommandSilhouettes:3,limit:'Canvas command traces do not prove final pixels, color readability or animation appeal.'};
});

const passed=results.filter(v=>v.passed).length,failed=results.length-passed;
const report={source:sourcePath,sourceHash:crypto.createHash('sha256').update(source).digest('hex'),passed,failed,results,limits:'Native production functions in isolated memory-only pilots. Emitted budget and staged hit/trajectory correctness are not human campaign difficulty, connected damage in a normal run, physical input, GPU performance, rendered pixels, or visual taste. No real pilot save is read or changed.'};
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts/force-identity-v179-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} Force identity groups passed, ${failed} failed`);if(failed)process.exitCode=1;
