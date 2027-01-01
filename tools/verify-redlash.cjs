#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {readPng}=require('./build-bloodstar-masks.cjs');
const {game}=require('./open-wide-fixture.cjs');
const sheets={reactor:[192,6,4],pincers:[192,6,4],grapple:[256,3,2],mantle:[176,4,4],sleeve:[112,4,2],joint:[128,4,3]};
const file=id=>'assets/bosses/redlash-'+id+'.png';
for(const [id,[side,cols,rows]] of Object.entries(sheets)){
  const {width,height,rgba}=readPng(file(id));
  assert.equal(width,cols*side);assert.equal(height,rows*side);
  const poses=new Set();
  for(let i=0;i<cols*rows;i++){
    let count=0,hash=0;
    for(let y=0;y<side;y++){
      const start=4*((Math.floor(i/cols)*side+y)*width+i%cols*side);
      for(let p=start;p<start+side*4;p+=4){
        if(rgba[p+3]>128)count++;
        hash=Math.imul(hash,31)+rgba[p]
      }
    }
    const hook=id==='grapple'&&(i===3||i===4);
    assert.ok(count>side*side*(hook?.04:.08)&&count<side*side*.9,id+' has transparent margins and visible art');
    poses.add(hash)
  }
  assert.equal(poses.size,cols*rows,id+' frames are distinct')
}
const a=game('?nointro').api;
a.startBossLab(0);
const b=a.boss,c=a.drawingContext;
Object.assign(b,{intro:0,x:750,y:260,weakOpen:false,phaseTransition:0,hitFlash:0});
function pose(clock,windup=false,recoil=0){
  Object.assign(b,{clock,queuedAttack:windup?{phase:b.phase,pattern:1}:null,attackCue:.025,bloodstarRecoil:recoil});
  c.trace=[];a.draw();
  const cells=c.trace.filter(e=>e.op==='drawImage'&&e.image?.src===file('reactor'));
  assert.equal(cells.length,1);
  const [,x,y,w,h]=cells[0].args;
  assert.ok(x%192===0&&x>=0&&x<1152&&y%192===0&&y>=0&&y<768&&w===192&&h===192);
  const limbs=limbPlates();
  const result={reactor:(x+y*6)/192};
  // Measure the separation of each opposing pair at the final hinge.
  function separation(start){
    const at=i=>{
      const {args:[,x,y],matrix:[a,b,c,d,e,f]}=limbs[i];
      return b*(x+72)+d*(y+72)+f
    };
    return at(start+7)-at(start+3)
  }
  result.shoulders=separation(0);result.jaws=separation(8);  c.trace=null;return result
}
for(const phase of [1,2]){
  b.phase=phase;
  a.settings.reducedMotion=false;
  const idle=pose(.11),wind=pose(.11,true),kick=pose(.11,false,1);
  assert.ok(wind.reactor>idle.reactor);
  for(const id of ['jaws','shoulders'])assert.ok(wind[id]>idle[id]&&kick[id]<idle[id],id+' open and recoil');
  a.settings.reducedMotion=true;
  assert.deepEqual(pose(.11),pose(.98),'Idle plates stay still with reduced motion');
  assert.ok(pose(.11,true).reactor>pose(.11).reactor,'The attack signal remains visible')
}
console.log('PASS 90 distinct Redlash cells, two phases, charge, recoil and reduced motion');

// Trace the actual canvas transforms, including the parent's body motion.
function limbPlates(){
  return c.trace.filter(r=>r.op==='drawImage'&&r.image?.width===144&&r.image?.height===144)
}
function plates(time){
  b.clock=time;c.trace=[];a.draw();
  const parts=limbPlates();
  c.trace=null;return parts
}
for(const phase of [1,2]){
  b.phase=phase;
  b.weakOpen=true;b.queuedAttack=null;b.bloodstarRecoil=0;
  const nodes=a.activeWeakNodes(b);
  a.settings.reducedMotion=true;
  assert.equal(plates(0).length,16,'Calm mode keeps the four armored front blades');
  a.settings.reducedMotion=false;
  let last=[],previousDelta=[],peak=0,accel=0;
  const travel=Array(6).fill(0);
  for(let frame=0;frame<=120;frame++){
    const parts=plates(frame/60);
    assert.equal(parts.length,40);
    for(const [front,rear] of [1,4,2,3].entries())for(let plate=0;plate<4;plate++){
      assert.equal(parts[front*4+plate].image,parts[16+rear*4+plate].image,'Front blades share this phase’s hull armor');
    }
    for(let limb=0;limb<6;limb++){
      const [x,y]=parts[16+limb*4+3].matrix;
      const angle=Math.atan2(y,x);
      if(frame){
        const change=angle-last[limb];
        peak=Math.max(peak,Math.abs(change));
        if(frame>1)accel=Math.max(accel,Math.abs(change-previousDelta[limb]));
        previousDelta[limb]=change;travel[limb]+=Math.abs(change)
      }
      last[limb]=angle
    }
  }
  assert.ok(travel.every(r=>r>1),'Every tip moves independently');
  assert.ok(peak<.07&&accel<.012,'No held poses or jumps at 60 Hz');
  for(let j=0;j<6;j++){
    b.hitFlash=.11; // compare both sides of the break under identical hit compression
    const node=nodes[j+2],initial=plates(2),before=initial.slice(-4*(6-j)).slice(0,4);
    a.damageWeakNode(b,node,node.max*2);
    const f=a.bossFragments.at(-1);
    assert.ok(node.detached&&f.nativeChunk.lash,'Detached tentacle has live joints');
    const after=plates(2);
    assert.equal(after.length,40,'Each detached plate draws exactly once');
    // The camera kicks on a hit. The first crown plate tracks its translation.
    const camera=after[j*4+4].matrix.map((v,k)=>k<4?0:v-initial[j*4].matrix[k]);
    const loose=after.slice(j*4,j*4+4);
    loose.forEach((p,i)=>{
      assert.equal(p.image,before[i].image);
      p.matrix.forEach((v,k)=>assert.ok(Math.abs(v-camera[k]-before[i].matrix[k])<1e-5,
        'Plate '+i+' changed pose at release '+v+' vs '+before[i].matrix[k]))
    });
    const all=a.bossFragments.splice(0);
    assert.equal(plates(2).length,16+4*(5-j),'Hull loses exactly one limb while preserving front armor');
    a.bossFragments.push(...all)
  }
  a.bossFragments.length=0;
  console.log('PASS phase',phase,'peak tip rotation per frame at 60 Hz', (peak*180/Math.PI).toFixed(2),'degrees')
}

// Compare real fragment physics at different update cadences and sample
// relative plate rotation to distinguish live hinges from a tumbling decal.
function follow(hz,phase){
  const {api:g}=game('?nointro');
  g.startBossLab(0);
  const e=g.boss;
  Object.assign(e,{intro:0,x:680,y:270,clock:1.25,phase,hp:e.max*(phase===2?.42:1),cool:4});
  const node=g.activeWeakNodes(e)[phase===1?3:6];
  g.damageWeakNode(e,node,node.max+1);
  const f=g.bossFragments[0],c=g.drawingContext;
  const angle=p=>Math.atan2(p.matrix[1],p.matrix[0]);
  let min=Infinity,max=-Infinity,last;
  for(let i=0;i<=hz/2;i++){
    if(i){g.player.inv=1;g.update(1/hz)}
    assert.ok(g.bossFragments.includes(f));
    c.trace=[];g.draw();
    // During the power fade the cold plate shares its lit twin's transform.
    const joints=c.trace.filter(p=>p.op==='drawImage'&&p.image?.width===144);
    const at=j=>joints.find(p=>p.image===j.plate||p.image===j.cold);
    const lash=f.nativeChunk.lash,chain=lash.rig.limbs[lash.index];
    const bend=angle(at(chain[3]))-angle(at(chain[0]));
    min=Math.min(min,bend);max=Math.max(max,bend);
    if(i)assert.ok(Math.abs(bend-last)<5/hz,'Smooth relative rotation at '+hz+' Hz');
    last=bend;c.trace=null
  }
  assert.ok(max-min>.09,'Loose tip continues bending independently');
  assert.ok(f.nativeChunk.cold,'Drive loses power');
  return [f.x,f.y,f.rot,f.vx,f.vy,f.vr,last]
}
for(const phase of [1,2]){
  const reference=follow(120,phase);
  for(const hz of [30,60])follow(hz,phase).forEach((v,i)=>{
    assert.ok(Math.abs(v-reference[i])<1e-6,'Consistent motion at '+hz+' Hz, component '+i)
  })
}
console.log('PASS articulated follow-through, cooling, and matching flight at 30, 60 and 120 Hz');

{
  const preview=game('?opening&redlash');
  preview.film.launch();
  const g=preview.api,story=g.story,ctx=g.drawingContext;
  assert.equal(story.zone,2);
  for(let i=0;i<1800&&story.reach?.mode!=='hold';i++){
    g.player.inv=1;g.update(1/60)
  }
  assert.equal(story.reach.mode,'hold');
  const arm=story.reach;
  const claw=(r,age=null,calm=false)=>{
    ctx.trace=[];
    const now=story.now;
    story.art.arm(ctx,age===null?{reach:r,now}:{release:{...r,time:now,anchorX:r.x0,anchorY:r.y0},now:now+age},calm);
    const parts=ctx.trace.filter(p=>p.op==='drawImage'&&p.image?.src===file('grapple'));
    ctx.trace=null;
    assert.ok(parts.every(p=>p.matrix.every(Number.isFinite)));
    return parts.slice(-5)
  };
  for(const sign of [-1,1]){
    let prev;
    for(let i=0;i<=120;i++){
      const r={...arm,mode:'go',u:i/120,cy:arm.y1+190*sign,bend:sign*190,strike:i/240};
      const hand=claw(r);
      assert.equal(hand.length,5);
      const palm=hand.at(-1).matrix;
      if(prev)assert.ok(Math.hypot(palm[0]-prev[0],palm[1]-prev[1])<.085,'No wrist snap at sleeve boundaries');
      prev=palm;
      if(i>0&&i%12===0)assert.deepEqual(claw(r,0).map(p=>p.matrix),hand.map(p=>p.matrix),'Release preserves the live pose')
    }
  }
  const grab=claw({...arm,grippedAt:story.now-.11});
  assert.ok(Math.abs(grab[0].matrix[1]+grab[2].matrix[1])>.04,'Jaws lock sequentially');
  const hazard={type:'fuel',x:150,y:194,armed:false,warn:1.5,full:1.5,
    drops:Array.from({length:14},(_,i)=>({dx:i*40,y:194+36*Math.sin(i),burn:1,lit:0}))};
  function drawFuel(now,calm=false){
    ctx.trace=[];
    story.art.hazard(ctx,hazard,{now},g.player,{calm,clear:false});
    const cells=ctx.trace.filter(p=>p.op==='drawImage'&&p.image?.src?.endsWith('propellant.png'));
    ctx.trace=null;
    assert.ok(cells.every(p=>p.matrix.every(Number.isFinite)));
    return cells.map(p=>[p.args[1],p.args[2],...p.matrix])
  }
  const initial=JSON.stringify(hazard),drops=drawFuel(1);
  assert.ok(drops.length>14);
  assert.deepEqual(drops,drawFuel(1));
  assert.notDeepEqual(drops,drawFuel(2));
  assert.deepEqual(drawFuel(1,true),drawFuel(2,true));
  assert.equal(JSON.stringify(hazard),initial);
  Object.assign(hazard.drops.at(-1),{lit:1,burn:.54});
  assert.ok(drawFuel(2).some(p=>p[1]===256),'Ignition uses the vapor bank');
  console.log('PASS wrist tracking, independent hooks, release continuity and deterministic fuel rendering');
  function sleeves(r,age,calm=false){
    ctx.trace=[];
    const release={...r,time:story.now,anchorX:r.x0,anchorY:r.y0};
    story.art.arm(ctx,age===null?{reach:r,now:story.now}:{release,now:story.now+age},calm);
    const parts=ctx.trace.filter(p=>p.op==='drawImage'&&p.image?.src===file('sleeve'));
    ctx.trace=null;return parts
  }
  for(const u of [.016,.55,1])for(const side of [-1,1]){
    const r={...arm,mode:u===1?'hold':'go',u,strike:u*.5,cy:arm.cy+side*120,bend:190*side};
    const before=sleeves(r,null),start=sleeves(r,0),mid=sleeves(r,.2);
    assert.ok(before.length&&mid.length);
    for(const p of [...start,...mid])assert.ok(p.matrix.every(Number.isFinite));
    if(u===1){
      assert.equal(start.length,24);
      // The claw half draws last, in reverse sleeve order.
      for(let j=0;j<12;j++){
        const plate=start[12+j],later=mid.at(j-12);
        assert.ok(Math.abs(plate.args[7]-later.args[7])<1e-5,'Loose sleeve retains its length');
        plate.matrix.forEach((v,k)=>assert.ok(Math.abs(v-before[j].matrix[k])<1e-5))
      }
    }
    assert.equal(sleeves(r,.25,true).length,0);
    assert.equal(sleeves(r,1.12).length,0)
  }
  console.log('PASS Mercy Four release at short, partial and full extension, both arcs and reduced motion')
}
