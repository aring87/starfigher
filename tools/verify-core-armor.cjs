#!/usr/bin/env node
// Verify armor animation against the actual steering, target positions and exposure model.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('const pendingTests ='));
const hook='  globalThis.__gameTest = {';
support=support.replace(hook,hook+'armorAtlas,drawSignalShutters,coreExposure,nodeIsExposed,lightArmor,armorType,armorLoaded,')
 .replace('  return item;', '  drawingContext.canvas=item;return item;');
const mod=new Module(harness,module);mod.filename=harness;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(support+'\nmodule.exports=createGame;',harness);
const {api:a}=mod.exports({ruleset:'streamlined-v1'}),atlas=a.armorAtlas,c=a.drawingContext;
atlas.preload();atlas.ready=true;atlas.naturalWidth=1024;atlas.naturalHeight=1536;
assert.ok(a.armorLoaded());
a.settings.clearCombat=false;
const families=new Set();let phases=0,targets=0;
for(let id=0;id<22;id++){
 if(id<10)a.startMiniBossLab(id);else if(id<20)a.startBossLab(id-10);else a.startEpicBossLab(id-20);
 const e=id<10?a.miniBoss:a.boss;
 for(let phase=1;phase<=(id<10?1:id<20?2:4);phase++){
  a.coreExposure.reset(e);
  Object.assign(e,{x:615,y:270,phase,intro:0,ritual:null,phaseTransition:0,hidden:false,clock:2,weakTimer:1,weakTelegraph:0,weakOpen:false,hitFlash:0});
  a.settings.reducedMotion=false;
  const nodes=a.activeWeakNodes(e),live=nodes.filter(n=>!n.destroyed&&n.hp>0);
  assert.ok(live.length,'missing live targets '+id+' phase '+phase);
  const n=live[0],initial=live.map(p=>p.hp),hp=e.hp;
  function draws(){
   c.resetTransform();c.trace=[];a.drawSignalShutters(e);
   return c.trace.filter(r=>r.image===atlas)
  }
  function check(){
   const seen=draws(),left=nodes.filter(n=>!n.destroyed&&n.hp>0);
   assert.equal(seen.length,left.length);
   return seen.map(({origin,args},i)=>{
    const node=left[i],p=a.worldWeakNode(e,node),family=a.armorType(e,nodes.indexOf(node));
    assert.ok(Math.hypot(origin.x-p.x,origin.y-p.y)<.001);
    families.add(family);
    assert.equal((args[2]-2)/64,family*2+Number(a.nodeIsExposed(e,node)));
    const col=(args[1]-2)/64;
    assert.ok(Number.isInteger(col)&&col>=0&&col<16);
    return col
   })
  }
  assert.ok(check().every(f=>f===0));
  c.trace=[];a.draw();assert.ok(c.trace.some(s=>s.image===atlas),"full draw "+id+" "+phase);c.trace=null;
  for(const prop of ['intro','ritual','phaseTransition','hidden']){
   const was=e[prop];e[prop]=1;assert.equal(draws().length,0);e[prop]=was
  }
  e.clock+=.02;e.weakTimer=.08;if(id<=10)e.weakTelegraph=.08;
  assert.ok(check().every(f=>f>0&&f<10));
  e.clock+=.08;e.weakTimer=1;e.weakTelegraph=0;e.weakOpen=true;
  assert.ok(check().every(f=>f===10));
  e.clock+=.1;assert.ok(check().every(f=>f===15));
  e.clock+=.02;e.weakOpen=false;assert.ok(check().every(f=>f>0&&f<15));
  e.clock+=.18;assert.ok(check().every(f=>f===0));
  for(let hit=0;hit<4;hit++){
   assert.ok(a.coreExposure.registerHit(e,n,{}).accepted,'precision shot '+id+' '+phase);
   a.coreExposure.update(e,nodes,.13);e.clock+=.13
  }
  assert.ok(check()[0]>0);assert.ok(!a.nodeIsExposed(e,n));
  a.coreExposure.update(e,nodes,.21);e.clock+=.21;
  assert.ok(a.nodeIsExposed(e,n));assert.ok(check().slice(1).every(f=>f===0));
  a.settings.reducedMotion=true;assert.equal(check()[0],15);
  a.coreExposure.update(e,nodes,2);e.clock+=2;assert.ok(check().every(f=>f===0));
  e.weakOpen=true;assert.ok(check().every(f=>f===15));
  n.destroyed=true;assert.equal(check().length,live.length-1);n.destroyed=false;
  assert.equal(a.lightArmor(e,()=>true),true);assert.equal(a.drawingContext,c);
  assert.equal(e.hp,hp);assert.deepEqual(live.map(p=>p.hp),initial);
  phases++;targets+=live.length
 }
}
assert.equal(phases,38);assert.equal(families.size,12);
atlas.ready=false;assert.ok(!a.armorLoaded());assert.equal(a.lightArmor(a.boss,()=>false),false);
console.log('PASS 22 encounters, '+phases+' phases, '+targets+' targets, 12 finishes, timed and precision fire, reduced motion and removal');
