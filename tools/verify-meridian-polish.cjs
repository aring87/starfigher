'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');
const {readPng}=require('./build-bloodstar-masks.cjs');
const sheet=readPng('assets/enemies/meridian-anchor.png');
assert.equal(sheet.width,8*192);
assert.equal(sheet.height,2*192);
const half=sheet.rgba.length/2;
for(let i=3;i<half;i+=4)assert.equal(sheet.rgba[i],sheet.rgba[i+half]);

function flight(mode){
  const g=game('?meridian');g.film.launch();
  if(mode)g.api.settings[mode]=true;
  return g.api
}
function tick(a,n=1){
  for(let i=0;i<n;i++){a.player.inv=1;a.update(1/120)}
}
function finish(a,e){
  a.shots.push({x:e.x,y:e.y,vx:0,vy:0,r:4,d:20,life:1,pierce:0});tick(a);
  assert.ok(e.dead)
}
function pose(a){
  const ctx=a.drawingContext;ctx.trace=[];
  try{
    a.draw();
    const parts=ctx.trace.filter(q=>q.op==='drawImage'&&q.args[0].endsWith('meridian-anchor.png'));
    assert.equal(parts.length,8);
    for(const p of parts)assert.ok(p.matrix.every(Number.isFinite));
    return parts
  }finally{ctx.trace=null}
}
const a=flight();
for(const role of ['pincerTop','pincerBottom','lancer','anchor','cross','command','sine','escort','hook']){
  const path=hz=>{
    const e={role,phase:.5,x:1000,y:120,originY:120,speed:138,swarm:2};
    const points=[];
    for(let i=1;i<=6*hz;i++){
      const {x,y}=e;
      e.phase+=1/hz;e.x-=e.speed/hz;a.trap.fly(e,1/hz);
      assert.ok(Math.hypot(x-e.x,y-e.y)<290/hz,role+' discontinuous');
      assert.ok(e.y>=46&&e.y<=494);
      if(i%hz===0)points.push([e.x,e.y])
    }
    return points
  };
  const ref=path(120);
  for(const hz of [30,60])path(hz).forEach(([x,y],i)=>{
    assert.ok(Math.hypot(x-ref[i][0],y-ref[i][1])<1e-6,role+' frame rate drift')
  })
}
console.log('PASS nine Meridian formation paths at 30, 60 and 120 Hz');
for(const mode of [null,'reducedMotion','clearCombat']){
  const b=mode?flight(mode):a;
  tick(b,8*120);
  const anchor=b.enemies.find(e=>e.role==='anchor');
  assert.ok(anchor);
  const live=pose(b);tick(b,12);
  if(!mode)assert.notEqual(live[0].matrix[1],pose(b)[0].matrix[1]);
  finish(b,anchor);
  const d=b.debris.find(q=>q.swarmWreck);
  assert.ok(d.swarmWreck.vx<0);
  assert.equal(d.swarmWreck.pose.parts.length,8);
  pose(b);tick(b,39);
  assert.ok(pose(b).every(p=>p.args[2]===192));
  const wreck=b.stageHazards.find(h=>h.scripted&&h.x<960);
  assert.ok(wreck);const before=b.bloodSprays.length;
  finish(b,wreck);
  const plate=b.debris.find(q=>q.plates);
  assert.equal(plate.vx<0,true);assert.equal(plate.vr,wreck.vr);
  assert.equal(b.bloodSprays.length,before);
  tick(b,15);b.draw();tick(b,190);
  assert.ok(!b.debris.includes(plate)&&!b.debris.includes(d))
}
console.log('PASS siege joints, cooling, metallic wrecks, motion settings and cleanup');

// Erase a mixed formation at the smallest debris budget.
const swarm=flight('clearCombat');
tick(swarm,10.5*120);
const rigs=swarm.enemies.filter(e=>e.swarm>=0);
assert.ok(rigs.length>10);
swarm.player.dose=100;swarm.activateDelta();tick(swarm);
assert.equal(swarm.debris.filter(d=>d.swarmWreck).length,rigs.length);
assert.ok(swarm.debris.length<=40);
swarm.draw();
console.log('PASS full Delta volley preserves every rig under the debris cap');

for(const enabled of [false,true]){
  const b=flight();
  b.settings.combatBlood=enabled;
  const until=(test,seconds)=>{
    for(let i=0;i<120*seconds&&!test();i++)tick(b);
    assert.ok(test())
  };
  until(()=>b.miniBoss?.intro===0,58);b.miniBoss.hp=0;
  until(()=>b.boss?.intro<=0,51);b.boss.hp=b.boss.max*.5;
  until(()=>b.trap.active,1);
  tick(b,70);
  const hit=y=>{
    b.shots.push({x:560,y,vx:0,vy:0,r:5,d:3,life:1,pierce:0});tick(b)
  };
  hit(144);hit(396);
  until(()=>b.trap.objective.includes('CYAN'),2);
  hit(270);tick(b,20);
  const spray=()=>b.bloodSprays.filter(s=>s.y===270&&Math.abs(s.x-560)===62);
  assert.equal(spray().length,0);
  tick(b,18);b.draw();
  assert.equal(spray().length,enabled?2:0)
}
console.log('PASS arm impact is synchronized with the jaws and respects combat blood');
