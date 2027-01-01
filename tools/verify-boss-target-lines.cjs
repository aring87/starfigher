#!/usr/bin/env node
'use strict';
// Focused production warning/beam contracts. Private harness only; no saves or
// shipped helpers are replaced. Traces prove geometry/timing, not GPU appearance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'game.js'),'utf8');
for(const helper of['drawEmitterCharge','drawBossLaser'])assert.ok(source.includes('function '+helper+'('),'Production helper is required: '+helper);
let setup=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8').replace(/^#![^\n]*\n/,'').split('const game = createGame();')[0];
setup=setup.replace('globalThis.__gameTest = {','globalThis.__gameTest = {queuePressureLance,updateHostileShot,drawHostileWarning,drawHostileShot,drawWallWarnings,drawBossLaser,drawEmitterCharge,updateBossFight,drawStageHazards,');
setup=setup.replace('shadowBlur: state.shadowBlur, ...extra','shadowBlur: state.shadowBlur, lineWidth:state.lineWidth, strokeStyle:state.strokeStyle, fillStyle:state.fillStyle, ...extra');
setup=setup.replace("beginPath() { record('beginPath'); },","setLineDash(values) { record('setLineDash', values); },beginPath() { record('beginPath'); },");
const {createGame}=new Function('require','__dirname',setup+'\nreturn{createGame};')(require,__dirname),results=[];
function test(name,run){try{const details=run();results.push({name,pass:true,details});console.log('PASS '+name)}catch(error){results.push({name,pass:false,error:error.stack});console.error('FAIL '+name+': '+error.stack)}}
function paint(a,fn){const c=a.drawingContext;c.trace=[];c.resetTransform();fn();const trace=c.trace;c.trace=null;return trace}
function point(record,x,y){const[a,b,c,d,e,f]=record.matrix;return{x:a*x+c*y+e,y:b*x+d*y+f}}
function segmentLengths(trace){let last=null;const lengths=[];for(const record of trace){if(record.op==='beginPath')last=null;else if(record.op==='moveTo')last=point(record,...record.args);else if(record.op==='lineTo'){const next=point(record,...record.args);if(last)lengths.push(Math.hypot(next.x-last.x,next.y-last.y));last=next}}return lengths}
function localFlash(trace,x,y){const rectangles=trace.filter(record=>record.op==='fillRect'&&record.alpha>0);assert.ok(rectangles.length,'Warning must retain a visible emitter flash');assert.equal(trace.some(record=>record.op==='lineTo'),false,'A charge flash cannot redraw an aiming line or target brackets');for(const rectangle of rectangles){const[rx,ry,w,h]=rectangle.args;for(const[px,py]of[[rx,ry],[rx+w,ry],[rx,ry+h],[rx+w,ry+h]]){const q=point(rectangle,px,py);assert.ok(Math.hypot(q.x-x,q.y-y)<32,'Charge paint must stay at its emitter')}}}
function encounter(family){const g=createGame(),a=g.api;if(family==='mini')a.startMiniBossLab(1);else if(family==='epic')a.startEpicBossLab(0);else a.startBossLab(8);const e=family==='mini'?a.miniBoss:a.boss;Object.assign(e,{intro:0,phaseTransition:0,hidden:false,ritual:null,x:700,y:240,cool:99,threat:a.sectorThreat(5)});a.player.x=145;a.player.y=173.25;return{...g,e}}

test('main, mini and secret pressure lances replace target lines with emitter-local charge',()=>{
  for(const family of['main','mini','epic']){const{api:a,e}=encounter(family);assert.equal(a.queuePressureLance(e),true);const shot=a.enemyShots.at(-1);assert.equal(shot.warn,.65);shot.warn=.4;const before=[shot.x,shot.y,shot.warn,shot.targetX,shot.targetY],trace=paint(a,()=>a.drawHostileWarning(shot));localFlash(trace,shot.x,shot.y);assert.deepEqual([shot.x,shot.y,shot.warn,shot.targetX,shot.targetY],before,'Drawing cannot retarget or advance the attack');assert.equal(paint(a,()=>a.drawHostileShot(shot)).length,0,'Charging shot remains stationary/invisible until release');}
  return{encounterFamilies:3};
});

test('pressure lance keeps its full windup, locked target, attached origin and visible released projectile',()=>{
  const{api:a,e}=encounter('mini');a.queuePressureLance(e);const shot=a.enemyShots.at(-1),locked=[shot.targetX,shot.targetY];e.x+=21;e.y+=9;a.player.x+=40;a.player.y+=100;a.updateHostileShot(shot,.25);assert.ok(Math.abs(shot.warn-.4)<1e-10);const port=a.miniBossMuzzle(e,shot.portSide);assert.ok(Math.hypot(shot.x-port.x,shot.y-port.y)<1e-9,'Warning follows the moving authored weapon port');assert.deepEqual([shot.targetX,shot.targetY],locked);a.updateHostileShot(shot,.4);assert.equal(shot.warn,0);assert.equal(shot.owner,null);const launch=[shot.x,shot.y],angle=Math.atan2(locked[1]-launch[1],locked[0]-launch[0]);assert.ok(Math.abs(shot.vx-Math.cos(angle)*shot.speed)<1e-8&&Math.abs(shot.vy-Math.sin(angle)*shot.speed)<1e-8,'Released projectile aims at its original locked target');a.updateHostileShot(shot,.1);assert.ok(Math.abs(shot.x-launch[0]-shot.vx*.1)<1e-8&&Math.abs(shot.y-launch[1]-shot.vy*.1)<1e-8);const trace=paint(a,()=>a.drawHostileShot(shot));assert.ok(trace.some(t=>t.op==='fill')&&trace.some(t=>t.op==='stroke'),'Released piercing lance remains visibly rendered');return{windup:.65,targetLocked:true};
});

test('invalidated boss owners cancel their charging pressure shot',()=>{
  for(const change of[e=>{e.dead=true},e=>{e.hp=0},e=>{e.hidden=true},e=>{e.phaseTransition=.4},e=>{e.ritual={timer:1}}]){const{api:a,e}=encounter('main');a.queuePressureLance(e);const shot=a.enemyShots.at(-1);change(e);a.updateHostileShot(shot,.1);assert.equal(shot.dead,true,'An unavailable owner cannot release an unseen delayed attack');assert.equal(paint(a,()=>a.drawHostileWarning(shot)).length,0)}return{cancellationCases:5};
});

test('Hydra prefire keeps a local emitter cue while its active damaging beam stays visible',()=>{
  const{api:a,e}=encounter('main');e.phase=2;e.laser={y:187.125,t:1.3};localFlash(paint(a,()=>a.drawBossLaser(e)),e.x-14,e.y);e.laser.t=.71;const active=paint(a,()=>a.drawBossLaser(e)),strokes=active.filter(t=>t.op==='stroke');assert.equal(strokes.length,2);assert.deepEqual(strokes.map(t=>[t.strokeStyle,t.lineWidth]),[['#ffffff',22],['#ff3d81',8]],'The actual beam retains its luminous width and core');assert.ok(active.some(t=>t.op==='moveTo'&&t.args[0]===0&&t.args[1]===e.laser.y));assert.ok(active.some(t=>t.op==='lineTo'&&t.args[0]===e.x&&t.args[1]===e.laser.y));e.laser=null;assert.equal(paint(a,()=>a.drawBossLaser(e)).length,0);return{prefireGuideRemoved:true,activeBeamPasses:2};
});

test('Hydra damage begins only in the active beam and remains bounded to its firing lane',()=>{
  const{api:a,e}=encounter('main');Object.assign(e,{phase:2,r:0,intro:0,cool:999,moveTimer:999});Object.assign(a.player,{hp:3,maxHp:3,shield:0,inv:0,evade:0,secondChance:false,secondChanceReady:false,x:145,y:187.125});a.player.pod.owned=false;a.player.bits=0;e.laser={y:a.player.y,t:1.3};a.updateBossFight(e,.1);assert.equal(a.player.hp,3,'Emitter charge is not an invisible damaging beam');e.laser.t=.73;a.updateBossFight(e,.005);assert.equal(a.player.hp,3,'Damage may not start above the active threshold');e.laser.t=.71;a.updateBossFight(e,.01);assert.equal(a.player.hp,2,'Visible active beam still deals the authored one hit');for(const mode of['outside-lane','behind-emitter']){a.player.inv=0;a.player.hp=3;a.player.y=mode==='outside-lane'?e.laser.y+30:e.laser.y;a.player.x=mode==='behind-emitter'?e.x+100:145;e.laser.t=.71;a.updateBossFight(e,.01);assert.equal(a.player.hp,3,mode+' must stay safe')}a.player.y=e.laser.y+50;e.laser.t=.005;a.updateBossFight(e,.01);assert.equal(e.laser,null,'Expired attack clears normally');return{activeDamage:1,safeCases:4};
});

test('environment warnings keep local cues without projected lanes or swing paths',()=>{
  const {api:a}=encounter('main');
  const types=['fall','runner','spear','claw','strike','saw','ring','mast','loop','hand','infall','gear','horizon','tide'];
  for(const type of types){
    const h={type,x:500,y:250,ox:900,oy:150,bx:540,by:210,ux:-1,uy:0,rx:110,ry:160,
      r:25,width:46,gap:80,side:1,top:true,long:225,swing:.65,reach:170,lean:30,phase:.25,
      seed:3,rot:0,turn:0,art:0,floor:540,spin:0,first:true,warn:.5,full:1.4,active:1,color:'#ffaabb'};
    a.stageHazards.push(h);
    const trace=paint(a,()=>a.drawStageHazards());
    a.stageHazards.pop();
    assert.ok(trace.length,type+' should still render');
    assert.ok(!trace.some(t=>t.op==='setLineDash'&&t.args.length),type+' must not project a dashed path');
    assert.ok(!trace.some(t=>t.op==='fillRect'&&(t.args[2]>=900||t.args[3]>=530)),type+' must not shade a future lane');
  }
  return {types};
});

test('ordinary shots and environmental beams charge at the source and show only live paths',()=>{
  const {api:a}=encounter('main');
  const regular={x:600,y:220,targetX:145,targetY:170,warn:.4,warnMax:.65,owner:{type:'drone',hp:4}};
  localFlash(paint(a,()=>a.drawHostileWarning(regular)),regular.x,regular.y);
  a.enemyShots.push({wall:true,warn:.8,gapY:270,gapHalf:70});
  assert.ok(paint(a,()=>a.drawWallWarnings()).some(t=>t.op==='strokeRect'),'Wall safe-gap marker remains visible');
  const hazard={type:'beam',warn:1,x:700,y:210,angle:.15,color:'#88ddff'};
  a.stageHazards.push(hazard);
  localFlash(paint(a,()=>a.drawStageHazards()),hazard.x,hazard.y);
  hazard.warn=0;
  const active=paint(a,()=>a.drawStageHazards());
  assert.ok(active.some(t=>t.op==='stroke'&&t.lineWidth===22),'Active stage hazard beam remains visible');
  assert.ok(segmentLengths(active).some(length=>length>1000),'Live beam crosses the playfield');
  return {localWarnings:2,wallGaps:1,liveBeams:1};
});

const report={date:new Date().toISOString(),scope:'Focused production pressure-lance and Solar Hydra warning geometry, windup/target ownership, active beam damage and regular shots, stage beams and wall safe gaps.',passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass).length,results};fs.writeFileSync(path.join(root,'artifacts/boss-target-lines-audit.json'),JSON.stringify(report,null,2)+'\n');console.log(`${report.passed} focused checks passed, ${report.failed} failed`);if(report.failed)process.exitCode=1;
