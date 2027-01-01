#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');

function finish(hz,{calm=false,clear=false,forced=false}={}){
  const g=game('?opening&scrapper&lab');
  g.film.launch();
  const a=g.api,e=a.miniBoss,c=a.drawingContext;
  assert.equal(e.type,0);assert.ok(!e.intercept);
  Object.assign(e,{x:670,y:270,intro:0,cool:.36,clock:1.2});
  Object.assign(a.settings,{reducedMotion:calm,clearCombat:clear});
  for(let i=0;i<14;i++)a.update(1/120);
  const rig=e.cutter;
  assert.ok(rig);
  if(!forced)for(const i of [2,0])a.damageWeakNode(e,e.weakNodes[i],e.max);
  const fins=a.bossFragments.slice();
  let blasts=0;
  a.sfx.enemyBreak=heavy=>{if(heavy)blasts++};
  if(forced)e.hp=0;else a.damageWeakNode(e,e.weakNodes[1],e.max);
  a.update(1/120);
  assert.ok(!a.miniBoss);
  const wrecks=a.bossFragments.filter(f=>f.wreck?.drive);
  assert.equal(wrecks.length,3);
  assert.equal(a.bossFragments.filter(f=>f.mount).length,2);
  for(const fin of fins)assert.ok(a.bossFragments.includes(fin));
  const panels=wrecks.flatMap(f=>f.wreck.panels),drive=wrecks[0].wreck.drive;
  assert.equal(panels.length,4);
  assert.ok(wrecks.every(f=>f.wreck.drive===drive));
  assert.equal(drive.turn,rig.turn);
  assert.equal(drive.charge,rig.charge);
  function read(){
    c.trace=[];a.draw();
    const trace=c.trace;c.trace=null;
    const transforms=panels.map(p=>trace.find(r=>r.image===p.plate||r.image===p.cold).matrix);
    // Remove only the common camera movement.
    const pose=transforms.flatMap(m=>m.map((v,k)=>k<4?v:v-transforms[0][k]));
    const bit=trace.find(r=>r.image?.src?.endsWith('/scrapper-auger.png'));
    return {pose,frame:bit&&bit.args[1]+bit.args[2]*8}
  }
  const initial=read(),samples=[];
  assert.ok(Number.isFinite(initial.frame));
  for(let i=1;i<=Math.ceil((calm?.5:1.21)*hz);i++){
    a.update(1/hz);
    assert.ok(!a.enemyShots.length&&!a.miniBoss);
    if(i===hz/5||!calm&&(i===hz/2||i===hz)){
      const {pose,frame}=read();
      if(calm)assert.deepEqual(pose,initial.pose);
      else{
        assert.notDeepEqual(pose,initial.pose);
        if(i===hz/5)assert.notEqual(frame,initial.frame,'The auger continues turning');
      }
      samples.push(...pose)
    }
    if(!calm&&i/hz+.009<.36)assert.equal(blasts,0)
  }
  assert.equal(blasts,1);
  assert.ok(!a.bossFragments.some(f=>f.wreck?.drive));
  return samples
}
const reference=finish(120);
for(const hz of [30,60]){
  const actual=finish(hz);
  assert.equal(actual.length,reference.length);
  actual.forEach((v,i)=>assert.ok(Math.abs(v-reference[i])<1e-6,'Pose '+i+' changed at '+hz+' Hz'))
}
finish(60,{calm:true});finish(60,{clear:true});finish(60,{forced:true});
console.log('PASS Scrapper drive, tool coast, fin persistence, single burst, 30/60/120 Hz poses, accessibility and cleanup');
