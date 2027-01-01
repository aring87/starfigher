'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');
const {readPng}=require('./build-bloodstar-masks.cjs');

const sheet=readPng('assets/enemies/vesper-shards.png');
assert.equal(sheet.width,8*192);
assert.equal(sheet.height,4*192);
for(let i=3;i<sheet.rgba.length/2;i+=4)
  assert.equal(sheet.rgba[i],sheet.rgba[i+sheet.rgba.length/2]);

const g=game('?vesper');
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
function flight(hz,id,geode){
  const e={x:990,y:132,type:id?'wing':'drone',speed:135,formationIndex:id,swarm:id?12:13};
  const m={clock:0,originY:e.y,phase:id*.6},path=[];
  for(let i=1;i<=hz*6;i++){
    const x=e.x,y=e.y;
    e.x-=e.speed/hz;
    a.prism.fly(e,m,1/hz,false,1,geode);
    assert.ok(Math.hypot(x-e.x,y-e.y)<300/hz);
    if(i%hz===0)path.push([e.x,e.y])
  }
  return path
}
for(const geode of [false,true])for(let slot=0;slot<4;slot++){
  const ref=flight(120,slot,geode);
  for(const hz of [30,60])flight(hz,slot,geode).forEach(([x,y],i)=>{
    assert.ok(Math.hypot(x-ref[i][0],y-ref[i][1])<1e-6)
  })
}
console.log('PASS diving and banking at 30, 60 and 120 Hz');
function strike(e){
  a.shots.push({x:e.x,y:e.y,vx:0,vy:0,r:5,d:24,life:1,pierce:0});tick()
}
for(const row of [12,13]){
  const find=()=>a.enemies.find(e=>e.swarm===row&&e.x<867&&e.x>410);
  until(find,18);
  const unit=find(),calls=render().filter(p=>p.args[0].endsWith('vesper-shards.png')&&p.args[2]===(row-12)*192);
  assert.equal(new Set(calls.map(p=>p.args[1])).size,8);
  strike(unit);
  const wreck=a.debris.find(d=>d.swarmWreck?.pose.row===row);
  assert.ok(wreck&&wreck.swarmWreck.vx<0);
  tick(41);
  const cold=render().filter(p=>p.args[0].endsWith('vesper-shards.png')&&p.args[2]===(row-10)*192);
  assert.equal(new Set(cold.map(p=>p.args[1])).size,8);
  tick(180);assert.ok(!a.debris.includes(wreck))
}
console.log('PASS Shardwing and Prism Moth anatomy, carried momentum and cooling');
function finish(target,mini){
  target.hp=0;
  until(()=>a.bossFragments.some(f=>f.railWreck),1);
  const f=a.bossFragments.find(f=>f.railWreck),w=f.railWreck;
  assert.equal(w.panels.length,mini?7:13);
  assert.equal(w.mini,mini);
  for(const p of w.panels){
    const pose=a.prism.panelPose(p,0,w.blast,()=>0);
    assert.equal(pose.x,p.px);assert.equal(pose.y,p.py);assert.equal(Math.abs(pose.angle),0)
  }
  render();tick(Math.floor(120*w.blast)+2);render();
  const shots=a.bloodSprays.filter(s=>s.age<.05);
  assert.equal(shots.length,1);
  tick(30);render();tick(Math.ceil(f.life*120)+2);
  assert.ok(!a.bossFragments.includes(f))
}
until(()=>a.miniBoss?.intro===0,58);
function machinery(target,mini,hot=false){
  const prior=a.settings.clearCombat;
  a.settings.clearCombat=true;
  const frames=()=>render().filter(p=>p.args[0].endsWith('vesper-machinery.png'));
  const parts=frames();
  assert.ok(parts.length>=(mini?10:24),'Missing mechanical armor');
  const spin=target.crownAngle;
  tick(8);
  const later=frames();
  if(mini){
    const bit=arr=>arr.find(p=>p.args[2]>=384);
    assert.notDeepEqual(bit(parts).args.slice(1,3),bit(later).args.slice(1,3))
  }else{
    assert.ok(target.crownAngle>spin);
    assert.ok(later.some(p=>p.args[1]===(hot?3:0)*384&&p.args[2]===0))
  }
  a.settings.reducedMotion=true;frames();a.settings.reducedMotion=false;
  a.settings.clearCombat=prior
}
machinery(a.miniBoss,true);
finish(a.miniBoss,true);
until(()=>a.prism.active,3);
tick(69);render();
a.player.y=143;strike({x:425,y:143});
assert.equal(a.prism.lane,143);
tick(145);render();
const patrol=()=>a.debris.filter(d=>d.swarmWreck?.pose.scale===1.34);
until(()=>patrol().length===3,.4);
assert.ok(patrol().every(d=>d.swarmWreck.pose.row===13&&d.swarmWreck.vx<0));
render();tick(37);render();
until(()=>g.film.resume,1);
g.film.resume();tick(120);
assert.equal(patrol().length,0);
console.log('PASS high lamp and three separate patrol breakups');
until(()=>a.boss?.intro<=0,49);
machinery(a.boss,false);
a.boss.hp=a.boss.max*.5;
until(()=>a.prism.ring,1);
tick(64);render();
for(const [x,y] of [[653,154],[584,270],[653,386]]){
  strike({x,y});render();strike({x,y});render()
}
assert.ok(a.prism.broken&&a.boss.weakOpen);
tick(24);render();tick(96);
machinery(a.boss,false,true);
console.log('PASS Splinter drill frames and rotating Thornwheel blades in both phases');
finish(a.boss,false);
until(()=>g.film.dive,3);g.film.dive();assert.equal(a.state,'complete');
console.log('PASS Splinter, ring collapse, Thornwheel, single core bursts and completion');
