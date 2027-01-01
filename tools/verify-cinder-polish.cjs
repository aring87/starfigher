'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');
const {readPng}=require('./build-bloodstar-masks.cjs');

const sheet=readPng('assets/enemies/cinder-kiln.png');
assert.equal(sheet.width,8*192);
assert.equal(sheet.height,2*192);
for(let i=3;i<sheet.rgba.length/2;i+=4)
  assert.equal(sheet.rgba[i],sheet.rgba[i+sheet.rgba.length/2]);

const g=game('?cinder');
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
function flight(hz,id,furnace){
  const e={x:990,y:132,type:id?'wing':'drone',speed:135,formationIndex:id,swarm:id?2:9};
  const m={clock:0,originY:e.y,phase:id*.6},path=[];
  for(let i=1;i<=hz*6;i++){
    const x=e.x,y=e.y;
    e.x-=e.speed/hz;
    a.train.fly(e,m,1/hz,false,1,furnace);
    assert.ok(Math.hypot(x-e.x,y-e.y)<300/hz);
    if(i%hz===0)path.push([e.x,e.y])
  }
  return path
}
for(const furnace of [false,true])for(let slot=0;slot<4;slot++){
  const ref=flight(120,slot,furnace);
  for(const hz of [30,60])flight(hz,slot,furnace).forEach(([x,y],i)=>{
    assert.ok(Math.hypot(x-ref[i][0],y-ref[i][1])<1e-6)
  })
}
console.log('PASS banked flight and furnace crossings at 30/60/120 Hz');
until(()=>a.enemies.some(e=>e.swarm===9&&e.x<840),18);
const kiln=a.enemies.find(e=>e.swarm===9&&e.x<840);
const cells=()=>render().filter(q=>q.args[0].endsWith('cinder-kiln.png'));
assert.equal(new Set(cells().map(p=>p.args[1])).size,8);
a.shots.push({x:kiln.x,y:kiln.y,vx:0,vy:0,d:22,r:5,life:1,pierce:0});tick();
const wreck=a.debris.find(d=>d.swarmWreck?.pose.row===9);
assert.ok(wreck&&wreck.swarmWreck.vx<0);
tick(40);assert.equal(cells().filter(q=>q.args[2]===192).length,8);
tick(200);assert.ok(!a.debris.includes(wreck));
console.log('PASS Kiln moving joints, momentum, cooling and cleanup');
function checkForge(target,mini){
  const prior=a.settings.clearCombat;
  a.settings.clearCombat=true;
  function parts(){
    const calls=render().filter(p=>p.args[0].includes('cinder-forge.png'));
    assert.ok(calls.length>=(mini?7:15),'Missing Cinder hardware');
    return calls
  }
  const before=parts(),spin=target.spindleAngle;
  tick(12);
  const after=parts();
  if(mini){
    const jaws=calls=>calls.filter(p=>p.args[1]===384&&p.args[2]===0);
    assert.equal(jaws(after).length,2);
    assert.notDeepEqual(jaws(before)[0].matrix,jaws(after)[0].matrix);
    for(const side of [-1,1]){
      const port=a.train.press(target,side,false);
      assert.ok(port.dx<-67&&port.dy*side>10);
      // Across the firing tick the shot must leave the same working tooth
      // that is registered to the jaw. Check a complete compression cycle.
      let last;
      for(let i=-60;i<=60;i++){
        const u=i/120,root={dx:-.89,dy:7.78};
        const press=a.train.press({clock:1+u,lastShotClock:i<0?-.22:1,
          intro:0,cool:i<0?-u:1.22-u},side,false,root);
        const t=press.angle+side*press.shoe;
        const x=root.dx+press.x-45*Math.cos(press.angle)+side*Math.sin(press.angle);
        const y=root.dy+press.y-45*Math.sin(press.angle)-side*Math.cos(press.angle);
        assert.ok(Math.abs(x-22*Math.cos(t)+10*side*Math.sin(t)-press.dx)<1e-6);
        assert.ok(Math.abs(y-22*Math.sin(t)-10*side*Math.cos(t)-press.dy)<1e-6);
        if(last)assert.ok(Math.hypot(last.dx-press.dx,last.dy-press.dy)<2);
        last=press
      }
    }
  }else{
    assert.equal(after.filter(p=>p.args[1]===0&&p.args[2]===384).length,6);
    assert.equal(Math.sign(target.spindleAngle-spin),target.phase===1?1:-1);
    if(target.phase===2)assert.equal(after.filter(p=>p.args[1]===1152&&p.args[2]===384).length,8)
  }
  a.settings.reducedMotion=true;parts();a.settings.reducedMotion=false;
  a.settings.clearCombat=prior
}
function finish(target,mini){
  target.hp=0;
  until(()=>a.bossFragments.some(f=>f.railWreck),1);
  const f=a.bossFragments.find(f=>f.railWreck),w=f.railWreck;
  assert.equal(w.panels.length,9);
  assert.equal(w.mini,mini);
  if(!mini)assert.ok(w.panels.every(p=>p.omega<0));
  for(const p of w.panels){
    const pose=a.train.panelPose(p,0,w.blast,()=>0);
    assert.equal(pose.x,p.px);assert.equal(pose.y,p.py);assert.equal(Math.abs(pose.angle),0)
  }
  render();tick(Math.floor(120*w.blast)+2);render();
  const shots=a.bloodSprays.filter(s=>s.age<.05);
  assert.equal(shots.length,1);
  tick(30);render();tick(Math.ceil(f.life*120)+2);
  assert.ok(!a.bossFragments.includes(f))
}
until(()=>a.miniBoss?.intro===0,58);
checkForge(a.miniBoss,true);
finish(a.miniBoss,true);
until(()=>a.train.active,2);
tick(80);
function shoot(){
  a.shots.push({x:605,y:132,vx:0,vy:0,d:1,r:5,life:1,pierce:0});tick()
}
shoot();tick(90);assert.equal(a.train.misses,1);assert.equal(a.bloodSprays.length,0);
until(()=>a.train.open,3);shoot();tick(44);assert.equal(a.bloodSprays.length,0);
tick(31);render();
assert.equal(a.bloodSprays.length,4);
a.settings.combatBlood=false;tick();assert.equal(a.bloodSprays.length,0);
a.settings.combatBlood=true;
until(()=>g.film.resume,1);g.film.resume();
until(()=>a.boss?.intro<=0,49);
checkForge(a.boss,false);
a.boss.hp=a.boss.max*.42;until(()=>a.boss.phase===2,2);tick(160);
checkForge(a.boss,false);
console.log('PASS Smelter press travel and Spindle crown reversal, extension and reduced motion');
finish(a.boss,false);
until(()=>g.film.dive,1);g.film.dive();assert.equal(a.state,'complete');
console.log('PASS two nine-part finales, single core bursts, missed ladle, four impacts, blood preference and completion');
