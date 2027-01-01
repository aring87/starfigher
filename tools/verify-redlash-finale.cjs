#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');

function finish(hz,calm=false,clear=false){
  const {api:a}=game('?nointro');
  a.startBossLab(0);
  const b=a.boss,c=a.drawingContext;
  Object.assign(b,{phase:2,x:700,y:260,clock:2.3,intro:0,cool:10,visualAngle:.09,motionVX:-24,motionVY:48});
  Object.assign(a.settings,{reducedMotion:calm,clearCombat:clear});
  // A dead drive and a destroyed jaw must not appear a second time.
  const tail=a.activeWeakNodes(b)[3];
  a.damageWeakNode(b,tail,tail.max);
  const jaw=a.redlashContacts(b).filter(p=>p.slot===8).at(-1);
  a.shots.push({x:jaw.x,y:jaw.y,d:b.max*.16,r:1,vx:620,vy:0,life:1});
  a.armoredHits(b,'#fff',1/hz);
  assert.equal(a.bossFragments.length,2);
  const surviving=a.redlashContacts(b).length/4;
  assert.equal(surviving,8);
  const old=a.bossFragments.slice();
  let bangs=0;
  a.sfx.enemyBreak=heavy=>{if(heavy)bangs++};
  b.hp=0;
  a.handleBossDefeat(b);
  assert.ok(!a.boss);
  assert.equal(a.bossFragments.length,old.length+surviving+1);
  old.forEach((f,i)=>assert.equal(f,a.bossFragments[i]));
  const f=a.bossFragments.at(-1),w=f.redlashWreck;
  assert.equal(w.panels.length,6);
  assert.equal(w.carry.x,-24);assert.equal(w.carry.y,48);
  assert.equal(new Set(w.panels.map(p=>p.delay)).size,6);
  assert.ok(w.panels.every(p=>p.plate!==p.cold&&p.cold.width===p.plate.width));
  function matrices(){
    c.trace=[];a.draw();
    const trace=c.trace;c.trace=null;
    // Use local transforms to remove camera translation from the comparison.
    const list=w.panels.map(p=>trace.find(record=>record.image===p.plate||record.image===p.cold).matrix);
    return list.flatMap(m=>m.map((v,i)=>i<4?v:v-list[0][i]))
  }
  const initial=matrices(),poses=[];
  for(let i=1;i<=Math.ceil(hz*(calm?.55:1.55));i++){
    a.player.inv=1;a.update(1/hz);
    assert.ok(!a.boss&&!a.shots.length&&!a.enemyShots.length);
    if(i===hz/5||!calm&&(i===hz/2||i===hz)){
      const pose=matrices();
      if(calm)assert.deepEqual(pose,initial);
      else assert.notDeepEqual(pose,initial);
      poses.push(...pose)
    }
    if(!calm&&i/hz<.42)assert.equal(bangs,0);
  }
  assert.equal(bangs,1);
  assert.ok(!a.bossFragments.includes(f));
  return poses
}
const reference=finish(120);
for(const hz of [30,60]){
  const poses=finish(hz);
  assert.equal(poses.length,reference.length);
  poses.forEach((v,i)=>assert.ok(Math.abs(v-reference[i])<1e-6,'Changed trajectory at '+hz+' Hz, component '+i))
}
finish(60,true);finish(60,false,true);
console.log('PASS six independent sections, surviving limbs only, one blast, matching 30/60/120 Hz motion, accessibility and cleanup');

