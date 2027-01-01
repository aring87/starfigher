'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');
const {readPng}=require('./build-bloodstar-masks.cjs');

const sheet=readPng('assets/enemies/pelagic-shoal.png');
assert.equal(sheet.width,8*192);
assert.equal(sheet.height,4*192);
for(let i=3;i<sheet.rgba.length/2;i+=4)
  assert.equal(sheet.rgba[i],sheet.rgba[i+sheet.rgba.length/2]);

const g=game('?pelagic');
g.film.launch();
const a=g.api;
function tick(n=1){
  for(let i=0;i<n;i++){a.player.inv=1;a.update(1/120)}
}
function until(ok,seconds){
  for(let i=0;i<120*seconds&&!ok();i++)tick();
  assert.ok(ok(),'Timed out at '+a.time)
}
function render(){
  const c=a.drawingContext;c.trace=[];
  try{
    a.draw();
    const calls=c.trace.filter(p=>p.op==='drawImage');
    for(const p of calls)assert.ok(p.matrix.every(Number.isFinite));
    return calls
  }finally{c.trace=null}
}
function flight(hz,id,bridge){
  const e={x:990,y:132,type:id?'wing':'drone',speed:135,formationIndex:id,swarm:id?10:11};
  const m={clock:0,originY:e.y,phase:id*.6},path=[];
  for(let i=1;i<=hz*6;i++){
    const x=e.x,y=e.y;
    e.x-=e.speed/hz;
    a.rescue.fly(e,m,1/hz,false,1,bridge);
    assert.ok(Math.hypot(x-e.x,y-e.y)<300/hz);
    if(i%hz===0)path.push([e.x,e.y])
  }
  return path
}
for(const bridge of [false,true])for(let slot=0;slot<4;slot++){
  const ref=flight(120,slot,bridge);
  for(const hz of [30,60])flight(hz,slot,bridge).forEach(([x,y],i)=>{
    assert.ok(Math.hypot(x-ref[i][0],y-ref[i][1])<1e-6)
  })
}
console.log('PASS diving and banking at 30, 60 and 120 Hz');
until(()=>a.stageHazards.some(h=>h.mine&&h.x<877),5);
function strike(e){
  a.shots.push({x:e.x,y:e.y,vx:0,vy:0,r:5,d:24,life:1,pierce:0});tick()
}
const mine=a.stageHazards.find(h=>h.mine&&h.x<877);
strike(mine);assert.ok(mine.dead);
const plates=a.debris.find(d=>d.plates?.mine);
assert.ok(plates&&plates.vx<0);render();tick(30);render();
assert.ok(!a.bloodSprays.length);
tick(80);assert.ok(!a.debris.includes(plates));
console.log('PASS mechanical mine fragments and cleanup');
for(const row of [10,11]){
  const find=()=>a.enemies.find(e=>e.swarm===row&&e.x<867&&e.x>410);
  until(find,18);
  const fish=find(),calls=render().filter(p=>p.args[0].endsWith('pelagic-shoal.png')&&p.args[2]===(row-10)*192);
  assert.equal(new Set(calls.map(p=>p.args[1])).size,8);
  strike(fish);
  const wreck=a.debris.find(d=>d.swarmWreck?.pose.row===row);
  assert.ok(wreck&&wreck.swarmWreck.vx<0);
  tick(41);
  const cold=render().filter(p=>p.args[0].endsWith('pelagic-shoal.png')&&p.args[2]===(row-8)*192);
  assert.equal(new Set(cold.map(p=>p.args[1])).size,8);
  tick(180);assert.ok(!a.debris.includes(wreck))
}
console.log('PASS Manta and Lantern anatomy, carried momentum and cooling');
function finish(target,mini){
  target.hp=0;
  until(()=>a.bossFragments.some(f=>f.railWreck),1);
  const f=a.bossFragments.find(f=>f.railWreck),w=f.railWreck;
  assert.equal(w.panels.length,mini?8:10);
  assert.equal(w.mini,mini);
  for(const p of w.panels){
    const pose=a.rescue.panelPose(p,0,w.blast,()=>0);
    assert.equal(pose.x,p.px);assert.equal(pose.y,p.py);assert.equal(Math.abs(pose.angle),0)
  }
  render();tick(Math.floor(120*w.blast)+2);render();
  const shots=a.bloodSprays.filter(s=>s.age<.05);
  assert.equal(shots.length,1);
  tick(30);render();tick(Math.ceil(f.life*120)+2);
  assert.ok(!a.bossFragments.includes(f))
}
until(()=>a.miniBoss?.intro===0,58);
until(()=>a.enemyShots.some(s=>s.torpedoAge!=null),3);
const torpedo=a.enemyShots.find(s=>s.torpedoAge!=null);
assert.ok(torpedo.homing>0);
until(()=>torpedo.committed,2.3);
const direction=Math.atan2(torpedo.vy,torpedo.vx);
a.player.y=a.player.y<270?436:122;
tick(15);render();
assert.equal(torpedo.homing,0);
assert.ok(Math.abs(Math.atan2(torpedo.vy,torpedo.vx)-direction)<1e-6);
console.log('PASS Hound torpedo holds its heading on final approach');
finish(a.miniBoss,true);
until(()=>a.zone===2,2);
until(()=>a.boss?.intro<=0,49);
a.boss.hp=a.boss.max*.5;
until(()=>a.rescue.active,2);
a.player.y=190;
until(()=>a.rescue.locked,3);
a.player.y=330;
until(()=>a.rescue.method==='LANCE',2);
for(const n of [1,22,25,35,40,36]){
  tick(n);render();assert.equal(a.bloodSprays.length,0)
}
until(()=>!a.rescue.active,2);
assert.ok(a.boss.weakOpen);tick(38);
finish(a.boss,false);
until(()=>g.film.dive,1);g.film.dive();assert.equal(a.state,'complete');
console.log('PASS Hound and Razorgill breakups, lance rescue, single core bursts and completion');

