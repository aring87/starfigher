'use strict';
const assert=require('node:assert/strict');
const {game}=require('./open-wide-fixture.cjs');
function step(a,count){
  for(let i=0;i<count;i++){a.player.inv=1;a.update(1/120)}
}
function droplets(a){
  const c=a.drawingContext;c.trace=[];
  try{
    a.draw();
    const beads=c.trace.filter(p=>p.op==='drawImage'&&p.image===a.bloodBead);
    assert.ok(beads.every(p=>p.matrix.every(Number.isFinite)&&p.alpha>0&&p.alpha<=1));
    return beads.length
  }finally{c.trace=null}
}
function boarder(on,options={}){
  const g=game('?opening');g.film.launch();
  const a=g.api;Object.assign(a.settings,{combatBlood:on},options);
  step(a,100);const unit=a.enemies.find(e=>e.rider);
  assert.equal(droplets(a),0);
  a.shots.push({x:unit.x,y:unit.y,vx:0,vy:0,r:5,d:10,life:1,pierce:0});
  step(a,14);assert.ok(unit.dead);
  const count=droplets(a);
  assert.equal(count>0,on);
  assert.equal(a.bloodSprays.length,on?1:0);
  step(a,94);
  assert.equal(droplets(a),0);assert.equal(a.bloodSprays.length,0);
  return {count,result:JSON.stringify([a.score,a.story.thanked,a.pickups,a.debris,a.particles])}
}
const live=boarder(true);
assert.equal(live.result,boarder(false).result);
for(const mode of ['reducedMotion','clearCombat'])assert.ok(boarder(true,{[mode]:true}).count<live.count);
console.log('PASS boarder kill, visual settings, cleanup, identical drops, score, sparks and fragments');

const ui=game('?opening'),toggle=ui.find('#combat-blood');
assert.equal(toggle.checked,true);
toggle.checked=false;toggle.dispatchEvent({type:'change'});
assert.equal(game('?opening',ui.storage).api.settings.combatBlood,false);
console.log('PASS combat blood defaults on and the preference survives reload');

for(const slot of [0,1,2]){
  const g=game('?opening&scrapper');g.film.launch();
  const a=g.api;step(a,250);
  const b=a.miniBoss,node=b.weakNodes[slot];
  a.damageWeakNode(b,node,node.max*.5);
  assert.equal(a.bloodSprays.length,0,'No spray on an intact socket');
  a.damageWeakNode(b,node,node.max);
  step(a,12);
  assert.ok(b.intercept.out>0);
  assert.equal(a.bloodSprays.length,1);
  assert.ok(droplets(a)>0)
}
console.log('PASS single spray at each Scrapper interception socket');
for(const mini of [true,false]){
  const g=game(mini?'?opening&scrapper&lab':'?nointro'),a=g.api;
  if(mini)g.film.launch();else a.startBossLab(0);
  const b=mini?a.miniBoss:a.boss;
  if(!mini)b.phase=2;
  Object.assign(b,{x:680,y:250,intro:0,cool:5,clock:2});
  step(a,12);
  const node=a.activeWeakNodes(b)[mini?0:3];
  a.damageWeakNode(b,node,node.max);
  assert.ok(a.bloodSprays.length>0);
  step(a,12);assert.ok(droplets(a)>0);
  b.hp=0;if(!mini)a.handleBossDefeat(b);
  step(a,13);assert.ok(droplets(a)>0);
  step(a,49);
  assert.ok(a.bloodSprays.some(s=>s.age<.2),'Separate final pressure burst');
  assert.ok(droplets(a)>0);
  a.settings.combatBlood=false;
  assert.equal(droplets(a),0);
  step(a,1);assert.equal(a.bloodSprays.length,0);
  console.log('PASS '+(mini?'Scrapper':'Redlash')+' seam, hull break and final burst')
}
{
  const g=game('?opening&redlash');g.film.launch();const a=g.api;
  for(let i=0;i<2700&&a.story.reach?.mode!=='hold';i++)step(a,1);
  const r=a.story.reach;assert.equal(r.mode,'hold');
  const [x,y]=a.story.art.armAt(r,.5);
  a.shots.push({x,y,vx:0,vy:0,r:5,d:12,life:1,pierce:0});
  step(a,14);
  assert.equal(a.story.severed,1);assert.ok(droplets(a)>0);
  assert.ok(a.bloodSprays.some(s=>Math.hypot(s.x-x,s.y-y)<22));
  console.log('PASS Mercy Four cut originates at the hit on Redlash’s arm')
}
