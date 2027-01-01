'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');

function flight(route){
  const g=game('?'+route);
  g.film.launch();
  return g.api
}
function tick(a,n=1,dt=1/120){
  for(let i=0;i<n;i++){a.player.inv=1;a.update(dt)}
}
function pieces(a){
  const ctx=a.drawingContext;ctx.trace=[];
  try{
    a.draw();
    const calls=ctx.trace.filter(p=>p.op==='drawImage'&&p.args[0].endsWith('exodus-swarm.png'));
    for(const p of calls)assert.ok(p.matrix.every(Number.isFinite));
    return calls
  }finally{ctx.trace=null}
}
function shoot(a,e){
  a.shots.push({x:e.x,y:e.y,vx:0,vy:0,r:5,d:20,life:1,pierce:0});
  tick(a);
  assert.ok(e.dead);
  return a.debris.find(d=>d.swarmWreck)
}

const {readPng}=require('./build-bloodstar-masks.cjs');
const sheet=readPng('assets/enemies/exodus-swarm.png');
assert.equal(sheet.width,192*8);
assert.equal(sheet.height,192*16);
const half=sheet.rgba.length/2;
for(let i=3;i<half;i+=4)assert.equal(sheet.rgba[i],sheet.rgba[i+half],'cooling changes silhouette');
const a=flight('opening');tick(a,84);
const rider=a.enemies.find(e=>e.rider);
assert.equal(rider.swarm,1);
const tail=new Set(),fin=new Set();
for(let i=0;i<24;i++){
  const parts=pieces(a);
  assert.equal(parts.length,8);
  assert.equal(new Set(parts.map(p=>p.args[1])).size,8);
  tail.add(parts.find(p=>p.args[1]===7*192).matrix[1]);
  fin.add(parts.find(p=>p.args[1]===192).matrix[1]);
  tick(a)
}
assert.equal(tail.size,24);assert.equal(fin.size,24);
const wreck=shoot(a,rider);
assert.equal(wreck.swarmWreck.pose.parts.length,8);
assert.ok(wreck.swarmWreck.vx<-90);
assert.equal(a.debris.filter(d=>d.color===rider.c).length,8);
assert.equal(pieces(a).length,8);
tick(a,34);
const cold=pieces(a).filter(p=>p.args[2]===9*192);
assert.equal(cold.length,8);
assert.ok(Math.abs(cold[3].origin.y-cold[4].origin.y)>30);
tick(a,173);
assert.ok(!a.debris.includes(wreck));
console.log('PASS boarder joints, momentum, cooling, separation and cleanup');

for(const mode of ['reducedMotion','clearCombat']){
  const b=flight('opening');b.settings[mode]=true;
  tick(b,480);
  const wing=b.enemies.find(e=>e.swarm===0);
  assert.ok(wing);
  const d=shoot(b,wing);
  assert.equal(d.swarmWreck.pose.row,0);
  assert.ok(pieces(b).length);
  tick(b,50);
  assert.ok(!pieces(b).some(p=>p.args[2]===8*192))
}
console.log('PASS wing breakup in both accessibility modes');

for(const [index,route] of ['meridian','pelagic','hollow','helios','kite','deadweight'].entries()){
  const b=flight(route),row=index+2;
  let unit;
  for(let i=0;i<2700&&!unit;i++){
    tick(b,1,1/60);
    for(const e of b.enemies){
      if(e.swarm>=0){
        const local=route==='pelagic'&&({8:'turret',10:'wing',11:'drone'})[e.swarm];
        if(local){assert.equal(e.type,local);continue}
        assert.equal(e.swarm%2? 'drone':'wing',e.type);
        assert.ok(e.swarm<=row);
        if(e.swarm===row)unit=e
      }
    }
  }
  assert.ok(unit,route+' missing strain '+row);
  assert.ok(Number.isFinite(unit.flightPhase));
  const n=b.enemyShots.length;
  b.enemyFire(unit);
  assert.equal(b.enemyShots.length,n+1);
  const shot=b.enemyShots[n];
  assert.ok(Number.isFinite(shot.vx+shot.vy));
  console.log('PASS '+route+' fielded strain '+row)
}
