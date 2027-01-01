#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');

function missing(a,e){
  const slots=[];
  for(let i=0;i<10;i++){
    if(i<6?a.activeWeakNodes(e)[i+2].detached:e.crownBreaks?.[i]!=null)slots.push(i)
  }
  return slots
}
const {api:a}=game('?nointro');
for(const phase of [1,2])for(let slot=0;slot<10;slot++){
  a.startBossLab(0);
  const e=a.boss,c=a.drawingContext;
  Object.assign(e,{intro:0,x:700,y:270,phase,clock:2.1,hitFlash:.11,weakOpen:false,hp:e.max/phase});
  function render(){
    c.trace=[];a.draw();
    const plates=c.trace.filter(p=>p.op==='drawImage'&&p.image?.width===144);
    const eye=c.trace.find(p=>p.image?.src?.endsWith('redlash-reactor.png'));
    c.trace=null;
    return plates.map(p=>p.matrix.map((v,i)=>i<4?v:v-eye.matrix[i]))
  }
  const tip=a.redlashContacts(e).filter(p=>p.slot===slot).at(-1);
  const shoot=()=>{a.shots.push({x:tip.x,y:tip.y,vx:620,vy:0,life:1,d:e.max*.16,r:1});a.armoredHits(e,'#fff',1/120)};
  const before=render();
  shoot();
  assert.deepEqual(missing(a,e),[slot]);
  assert.equal(a.bossFragments.length,1);
  assert.ok(!a.redlashContacts(e).some(p=>p.slot===slot));
  const after=render();
  assert.equal(after.length,40);
  const start=(slot<6?slot+4:slot-6)*4;
  for(let j=0;j<4;j++)after[j].forEach((v,k)=>{
    assert.ok(Math.abs(v-before[start+j][k])<1e-5,'Release registration '+phase+'/'+slot+'/'+j+'/'+k)
  });
  shoot();
  assert.equal(a.bossFragments.length,1,'No duplicate debris from a severed tip');
  if(slot<6){
    const core=a.activeWeakNodes(e)[slot+2],p=a.worldWeakNode(e,core);
    const f=a.bossFragments[0];
    const stump={x:f.x+f.cx+f.seamX,y:f.y+f.cy+f.seamY};
    assert.ok(Math.hypot(p.x-stump.x,p.y-stump.y)<.001)
  }
}
console.log('PASS all ten moving tips can be shot off in each phase, with registered fragments and sockets');

function run(seed){
  const lab=game('?opening&redlash&lab',undefined,seed);
  lab.film.launch();
  const a=lab.api,b=a.boss,order=[];
  assert.equal(b.type,0);
  assert.ok(!a.story);
  const step=()=>{a.player.inv=1;a.update(1/60)};
  a.damageBossArmor(b,{y:b.y,d:9999});
  assert.equal(b.hp,b.max);
  for(let i=0;i<150;i++)step();
  assert.deepEqual(missing(a,b),[],'Waiting alone never severs a limb');
  let carried;
  for(let i=0;i<1200&&b.hp>0;i++){
    if(i%4===0&&!b.phaseTransition)a.damageBossArmor(b,{x:b.x,y:b.y,d:b.max*.025});
    const phase=b.phase;
    step();
    const gone=missing(a,b);
    assert.ok(order.every(slot=>gone.includes(slot)),'No regrowth');
    for(const slot of gone)if(!order.includes(slot))order.push(slot);
    if(phase!==b.phase){
      carried=gone;
      assert.equal(carried.length,5);
      assert.ok(b.weakNodes2.every(n=>n.hp===n.max&&!n.destroyed));
      assert.equal(b.hp,b.max*.5)
    }
    if(b.phaseTransition)assert.deepEqual(gone,carried);
    if(b.hp>0)assert.equal(a.redlashContacts(b).length,4*(10-gone.length))
  }
  assert.ok(carried);
  assert.equal(order.length,10);
  assert.equal(b.hp,0);
  a.startBossLab(0);
  assert.deepEqual(missing(a,a.boss),[],'Fresh encounter resets damage');
  return order
}
assert.notDeepEqual(run(47),run(132));
console.log('PASS randomized breaks across the real phase transition, protected windows, defeat and restart');

