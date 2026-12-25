#!/usr/bin/env node
'use strict';
// Exercise production poses and field motion in a disposable pilot.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const file=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(file,'utf8');
support=support.slice(0,support.indexOf('\ntest(')).replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  advanceFragment,fragmentSeam,releaseAssembly,bloodstarStump,updateGateOpening,sectorLane,
  breakRemainingHull,clearEncounterEffects,defeatEnemy,drawScrap,drawStageForeground,
`);
const harness=new Module(file,module);harness.filename=file;harness.paths=module.paths;
harness._compile(support+'\nmodule.exports={createGame};',file);
const {api:a,sandbox:{STARFIGHTER_STAGES:stages}}=harness.exports.createGame({ruleset:'streamlined-v1'});
let passed=0;
function check(name,work){work();console.log('PASS '+name);passed++}
const near=(x,y,delta=1e-7)=>assert.ok(Math.abs(x-y)<delta,`${x} vs ${y}`);
const [W,H]=a.logicalSize;
check('off-center parts leave with parent velocity and their torn edge starts at the exact joint',()=>{
  a.startBossLab(0);
  const build=(vx,vy)=>{
    const f={x:341,y:182,pivotX:7,pivotY:-2,rot:Math.PI/2,seamX:-14,seamY:5};
    a.releaseAssembly({motionVX:vx,motionVY:vy},f,1,0,800);return f
  };
  const f=build(112,-20),p=a.fragmentSeam(f);
  near(p.x,338);near(p.y,175);near(f.vx,97);assert.ok(f.vy>30);
  const second=build(-40,0);near(second.vx,-55);
  assert.equal(a.bossFragments.length,2);a.clearEncounterEffects();
});
check('drift, spin damping and acceleration agree at 30, 60 and 120 Hz',()=>{
  const run=hz=>{
    const f={x:420,y:210,vx:-105,vy:-44,rot:.12,vr:1.6,life:2,max:2,fall:86,smoke:3};
    for(let i=0;i<hz;i++)a.advanceFragment(f,1/hz);
    assert.ok(f.vr>0&&f.vr<1.6);near(f.vy,42);near(f.y,209);return f
  };
  const expected=run(120);
  for(const hz of [30,60]){
    const actual=run(hz);
    for(const key of ['x','y','rot','vr','vx','vy','life'])near(actual[key],expected[key])
  }
});
check('all twelve Bloodstar cuts follow the animated joint and reduced motion removes spin',()=>{
  a.startBossLab(0);const b=a.boss;b.intro=0;b.x=660;b.y=270;
  const {settings}=a;settings.reducedMotion=true;
  for(const phase of [1,2]){
    b.phase=phase;
    for(const node of a.activeWeakNodes(b).filter(n=>n.tentacleIndex>=0)){
      b.clock=.4+node.tentacleIndex*.17;
      a.damageWeakNode(b,node,node.hp);const f=a.bossFragments.at(-1);
      assert.ok(f.asset.sourcePath.includes('bloodstar'));
      const seam=a.fragmentSeam(f),root=a.bloodstarStump(b,node);
      assert.ok(Math.hypot(seam.x-root.x,seam.y-root.y)<19);
      const rot=f.rot;a.advanceFragment(f,.15);near(f.rot,rot)
    }
  }
  assert.equal(a.bossFragments.length,12);settings.reducedMotion=false;a.clearEncounterEffects()
});
check('final wreckage uses one capture, never adds colliders and clears with encounter effects',()=>{
  a.startBossLab(4);const b=a.boss;b.intro=0;
  const hp=b.hp,shots=a.enemyShots.length;
  a.breakRemainingHull(b);assert.equal(a.bossFragments.length,3);
  assert.equal(new Set(a.bossFragments.map(f=>f.wreck.sheet)).size,1);
  for(const f of a.bossFragments){a.drawBossFragment(f);a.advanceFragment(f,1);assert.ok(f.life<=0)}
  assert.equal(b.hp,hp);assert.equal(a.enemyShots.length,shots);
  a.clearEncounterEffects();assert.equal(a.bossFragments.length,0)
});
check('all six gates stay navigable, telegraph before contact, and give consistent openings at every scroll position',()=>{
  for(const stage of [2,5,6,7,8,10]){
    a.startLevelLab(stage-1);
    // Hollow Engine meets the claws outside first. Its jaws start inside the Throat.
    if(stage===6)a.setTime(20);
    a.spawnStageHazard();const gate=a.stageHazards.at(-1);
    assert.equal(gate.type,'gate');assert.ok(gate.warn>=1.15);
    assert.ok(gate.entryX-gate.speed*gate.warn-gate.width*.55>W-90+a.player.r);
    const ys=[],gaps=[];
    for(let i=0;i<=180;i++){
      gate.x=gate.entryX-(gate.entryX+92)*i/180;
      a.updateGateOpening(gate);const y=gate.gapY;
      assert.ok(y-gate.gap/2>=40&&y+gate.gap/2<=H-40);assert.ok(gate.gap>=126);
      if(i)assert.ok(Math.abs(y-ys.at(-1))<3);
      ys.push(y);gaps.push(gate.gap)
    }
    if(stage===2)assert.equal(new Set(ys).size,1);
    else if(stage===6)assert.ok(Math.max(...gaps)-Math.min(...gaps)>45);
    else assert.ok(Math.max(...ys)-Math.min(...ys)>60);
    gate.x=450;a.updateGateOpening(gate);gate.warn=0;
    Object.assign(a.player,{x:450,y:gate.gapY,inv:0,shield:0,evade:0});
    const hp=a.player.hp;a.updateStageHazards(0);assert.equal(a.player.hp,hp);
    a.player.y=gate.gapY-gate.gap*.5;a.updateStageHazards(0);assert.equal(a.player.hp,hp-1)
  }
});
check('a gravity well leaves the back edge before expiry and never shifts the fighter canvas',()=>{
  a.startLevelLab(8);a.spawnStageHazard();const h=a.stageHazards.at(-1);
  assert.ok((h.x-W-h.r)/h.speed>.8);assert.ok(h.x-h.speed*h.life<-h.r);
  const c=a.drawingContext;c.resetTransform();
  const matrix=()=>{const {a,b,c:xy,d,e,f}=c.getTransform();return [a,b,xy,d,e,f]};
  for(const x of [h.x,540,120,-50]){
    h.x=x;const before=matrix();a.drawStageHazards();assert.deepEqual(matrix(),before)
  }
});
check('the charged prism line stays locked after a dodge and throughout its active interval',()=>{
  a.startLevelLab(3);a.spawnStageHazard();const h=a.stageHazards.at(-1);
  const line=[h.x,h.y,h.angle];a.player.y=95;a.player.inv=5;
  for(let j=0;j<240;j++){a.updateStageHazards(1/120);assert.deepEqual([h.x,h.y,h.angle],line)}
  assert.ok(h.warn<=0&&h.active>0)
});

check('a live elite clear restarts the mirrored route at its first obstacle',()=>{
  a.startLevelLab(9);
  a.spawnStageHazard();assert.equal(a.stageHazards[0].variant,'collapse');
  a.setTime(48);a.makeMiniBoss();a.miniBoss.hp=0;
  a.update(1/120);a.flushVictoryDelay();a.skipRecovery();a.update(1/120);
  assert.equal(a.state,'playing');assert.ok(a.postEliteClock>0);
  a.spawnStageHazard();const gate=a.stageHazards[0];
  assert.equal(gate.variant,'collapse');assert.ok(Math.abs(gate.lane-H*(1-stages[9].lanes[0]))<=10);
  a.spawnStageHazard();assert.equal(a.stageHazards.filter(h=>h.type==='debris').length,6);
  a.spawnStageHazard();assert.equal(a.stageHazards.at(-1).type,'beam')
});
check('post-elite routes mirror the same openings and field kills stay within the fragment budget',()=>{
  for(const stage of [2,3,5,6,7,8,9,10]){
    a.startLevelLab(stage-1);const y=a.sectorLane(stages[stage-1],1);
    // A place after the elite may bring a route of its own. It is mirrored all the same.
    const lanes=stages[stage-1].zones?.[2].lanes||stages[stage-1].lanes;
    a.setPostEliteClock(1);near(a.sectorLane(stages[stage-1],1),H*(1-lanes[0]));if(lanes===stages[stage-1].lanes)near(y+a.sectorLane(stages[stage-1],1),H)
  }

  a.startLevelLab(1);
  for(let i=0;i<20;i++)a.defeatEnemy({type:'wing',x:500,y:102+i*15,hp:0,speed:120,phase:i,c:'#b9ffff'});
  assert.ok(a.debris.length<=100);assert.equal(a.bossFragments.length,0);
  assert.ok(a.debris.some(d=>d.pose));for(const d of a.debris)a.drawScrap(d)
});
console.log(passed+' flight design checks passed.');
