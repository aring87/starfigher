#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');

function pass(hz,index){
  const g=game('?opening&scrapper'),a=g.api;
  g.film.launch();
  const e=a.miniBoss,node=e.weakNodes[index];
  function step(dt){a.player.inv=1;a.update(dt)}
  // Give all three simulations the same lead-in and launch velocity.
  for(let i=0;i<378;i++)step(1/120);
  assert.ok(e.weakOpen);
  a.damageWeakNode(e,node,8);
  a.draw();
  assert.ok(!node.destroyed&&a.bossFragments.length===0);
  a.damageWeakNode(e,node,8);
  a.damageWeakNode(e,node,8);
  const detached=a.bossFragments.filter(f=>f.mount);
  assert.equal(detached.length,1);
  const f=detached[0];
  assert.equal(f.mount.side,index-1);
  assert.equal(f.nativeChunk.nodeIndex,index);
  assert.ok(f.mount.cold.width===f.nativeChunk.canvas.width);
  assert.ok(!e.weakNodes[1].destroyed);
  const start=f.y;
  for(let i=0;i<hz/2;i++)step(1/hz);
  a.draw();
  assert.ok((f.y-start)*(index-1)>20);
  assert.ok(!a.enemyShots.length);
  return [f.x,f.y,f.rot,f.vx,f.vy,f.vr]
}
for(const index of [0,2]){
  const reference=pass(120,index);
  for(const hz of [30,60]){
    const pose=pass(hz,index);
    pose.forEach((v,i)=>assert.ok(Math.abs(v-reference[i])<1e-6,
      'Fin '+index+' changed motion at '+hz+' Hz, component '+i));
  }
}
console.log('PASS independent fin release and matching position, rotation and velocity at 30, 60 and 120 Hz');

const {api:a}=game('?nointro');
a.startMiniBossLab(0);
const e=a.miniBoss;
Object.assign(e,{x:720,y:270,intro:0,cool:2});
a.update(1/60);
for(const i of [2,0,1])a.damageWeakNode(e,e.weakNodes[i],e.max);
a.update(1/60);
a.draw();
const wrecks=a.bossFragments.filter(f=>f.wreck);
assert.equal(wrecks.length,3);
assert.equal(a.bossFragments.filter(f=>f.mount).length,2);
assert.equal(wrecks.filter(f=>Number.isFinite(f.wreck.race)).length,2);
for(const f of wrecks){
  assert.ok(Number.isFinite(f.wreck.px));
  assert.equal(f.wreck.sheet,wrecks[0].wreck.sheet)
}
console.log('PASS final drive breaks into three assemblies without restoring the two missing fins');

