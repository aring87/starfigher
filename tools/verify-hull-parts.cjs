#!/usr/bin/env node
'use strict';
// The five new hulls in Dev Lab: what each one and each extra does, that they
// fly with every gun and pod, and that nothing leaks into real pilots.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),Guns=require('../gun-parts.js'),Pods=require('../pod-parts.js'),Hulls=require('../hull-parts.js');let failed=0,passed=0;
let support=fs.readFileSync(file,'utf8').split('const game = createGame();')[0];
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  startWeaponLab,startGunLab,swapTestPart,gunKit,podKit,hullKit,weaponStudyActive,togglePod,damage,
  get weaponStudy(){return weaponStudy},
  // No pod in the way, so every shot reaches the hull.
  field(list){enemies=list;shots=[];enemyShots=[];stageHazards=[];pickups=[];spawn=stageHazardClock=999;stageIntro=0;if(weaponStudy.target.startsWith('range:'))weaponStudy.rangeWait=999;weaponStudy.rangeFire=1e9;player.pod.owned=false;player.x=200;player.y=270;player.inv=0},
`);
const loader=new Module(file,module);loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',file);
const createGame=loader.exports.createGame,only=process.argv[2];
// "fights" flies the long fights, "rules" checks the rest, and no word runs both.
function check(name,fn){if(only&&(only==='fights')!==name.includes('every kind of fight')||!name.includes(process.env.STARFIGHTER_TEST_FILTER||''))return;try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}}
const boot=(hull,tier=0,extras=null,target='range:1',gun='peregrine',pod='force')=>{const g=createGame({ruleset:'streamlined-v1'});assert.equal(g.api.startGunLab(Guns.make(gun,0),target,Pods.make(pod,0),Hulls.make(hull,tier,extras)),true);return g};
const foe=(x,y=270,hp=60,more={})=>({x,y,r:14,hp,maxHp:hp,speed:0,phase:0,cool:1e9,coolScale:1,contactDamage:0,type:'turret',c:'#55ffff',stageStyle:'drift',animOffset:0,rangeTarget:true,...more});
const pink=(x,y=270,vx=-190,vy=0,more={})=>({x,y,vx,vy,r:5,damage:1,...more});
const run=(a,seconds,each)=>{for(let n=0;n<Math.round(seconds*60)&&a.state==='playing';n++){a.update(1/60);each?.(n)}};
const ready=(hull,tier,extras,list=[],target)=>{const{api:a}=boot(hull,tier,extras,target);a.field(list);return a};
// One shot straight at the ship. Returns once it is gone.
const strike=(a,more)=>{a.player.inv=0;a.enemyShots.push(pink(a.player.x+90,a.player.y,-300,0,more));run(a,.4)};
const mine=a=>a.shots.filter(s=>s.gunPart==='hull'),ids=Hulls.hulls.map(h=>h.id),n=a=>a.hullKit().counts;

check('hulls use the same five colors: 0, 1, 2, 3 extras, and 3 plus the gold one',()=>{
  assert.equal(ids.length,5);for(const id of ids)Guns.tiers.forEach((t,i)=>{const item=Hulls.roll(id,i),d=Hulls.describe(item);assert.equal(item.hull,id);assert.equal(new Set(item.extras).size,[0,1,2,3,3][i]);assert.equal(!!d.gold,i===4);assert.equal(d.color,t.color);for(const text of[d.does,...d.extras,d.gold||''])assert.ok(text.length<=60&&!/[0-9%]/.test(text),text);assert.ok(fs.existsSync(path.join(root,'assets/parts',id+'.webp')))});
  const seen=new Set();for(let i=0;i<4000;i++){const d=Hulls.drop();seen.add(d.hull+d.tier)}assert.equal(seen.size,25);
  assert.equal(new Set([...Guns.guns,...Pods.pods,...Hulls.hulls].map(p=>p.id)).size,15,'fifteen different pictures')
});
check('every hull with every gun and pod survives every kind of fight',()=>{
  let fights=0,hits=0,turn=0;
  for(const target of['range:1','range:0','field:2','mini:2','boss:0','epic:0'])for(const hull of ids)for(const tier of[0,4]){
    const gun=Guns.guns[turn%5].id,pod=Pods.pods[(turn+Math.floor(turn/5))%5].id,{api:a}=boot(hull,tier,null,target,gun,pod);turn++;
    for(let i=0;i<5&&a.state==='playing'&&a.weaponStudyActive();i++){
      a.player.y=130+i*60;a.keys.add('KeyZ');run(a,.8);a.keys.delete('KeyZ');if(a.state!=='playing')break;a.releaseCharge();if(i%2)a.togglePod();
      const before=a.player.hp+a.player.shield;a.player.inv=0;a.enemyShots.push(pink(a.player.x+5,a.player.y+70,0,-240));run(a,.5);if(a.player.hp+a.player.shield!==before)hits++;if(target!=='range:1')a.player.hp=Math.max(3,a.player.hp);a.draw();a.hud()
    }
    for(const s of[...a.shots,...a.enemies,...a.enemyShots,a.player])assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.y),hull+target);assert.ok(Number.isFinite(a.player.hp)&&a.player.hp<=a.player.maxHp);fights++
  }
  assert.ok(hits>20,'the ship really was hit: '+hits);return`${fights} fights, hit ${hits} times`
});
check('nothing on the ship is longer than the ship, even with bigger extras',()=>{
  const sizes=[];for(const id of ids)for(const tier of[0,4]){
    const a=ready(id,tier),xs=[],ys=[],put=(x,y)=>{xs.push(x);ys.push(y)};
    const ctx=new Proxy({},{get:(_,k)=>k==='createRadialGradient'?()=>({addColorStop(){}}):k==='moveTo'||k==='lineTo'?put:k==='quadraticCurveTo'?(_x,_y,x,y)=>put(x,y):k==='fillRect'?(x,y,w,h)=>{put(x,y);put(x+w,y+h)}:k==='arc'?(x,y,r)=>{put(x-r,y-r);put(x+r,y+r)}:()=>{},set:()=>true});
    a.hullKit().drawUnder(ctx);a.hullKit().drawOn(ctx);if(!xs.length)continue;const wide=Math.max(...xs)-Math.min(...xs),tall=Math.max(...ys)-Math.min(...ys);sizes.push(Math.round(Math.max(wide,tall)));assert.ok(wide<=70&&tall<=70,`${id} ${wide} ${tall}`)
  }
  return`${Math.min(...sizes)} to ${Math.max(...sizes)}, ship is about 70`
});
check('target practice: three hull, no free shields, and you cannot lose',()=>{
  const a=ready('razor',0);assert.equal(a.player.maxHp,3);assert.equal(a.player.shield,0);strike(a);assert.equal(a.player.hp,2);strike(a);assert.equal(a.player.hp,1);strike(a);assert.equal(a.state,'playing');assert.equal(a.player.hp,3);
  const b=ready('razor',0,null,[],'boss:0');assert.equal(b.player.maxHp,8);assert.equal(b.player.shield,0)
});
check('Living Armor: grows back, faster, feeds, lashes out, gold shell',()=>{
  const until=(extras,kills=0)=>{const a=ready('living',1,extras);a.player.hp=1;let t=0;for(let i=0;i<kills;i++){const e=foe(600,100+i*40,1);a.enemies.push(e)}if(kills)for(const e of a.enemies)a.shots.push({x:e.x-20,y:e.y,vx:400,vy:0,r:5,d:9,pierce:0});while(a.player.hp<2&&t++<1500)a.update(1/60);return t/60};
  const slow=until(['lash']),fast=until(['quick']),fed=until(['feed'],4);assert.ok(slow>11&&slow<13,'slow '+slow);assert.ok(fast<7,'fast '+fast);assert.ok(fed<slow-5,'fed '+fed);
  let a=ready('living',0);a.player.hp=2;run(a,10);strike(a);assert.equal(a.player.hp,1);assert.ok(n(a).grown<.1,'a hit starts it over');
  a=ready('living',1,['lash'],[foe(290,200),foe(700,200)]);strike(a);assert.ok(a.enemies[0].hp<60);assert.equal(a.enemies[1].hp,60);
  a=ready('living',4);run(a,9);assert.equal(n(a).shell,true);strike(a);assert.equal(a.player.hp,3);assert.equal(n(a).shell,false);strike(a);assert.equal(a.player.hp,2);return`${slow.toFixed(0)}s, fast ${fast.toFixed(0)}s, after four kills ${fed.toFixed(0)}s`
});
check('Mercy: the drone brings a shield, two at the start, more often, burst, gold safety',()=>{
  let a=ready('mercy',0);assert.equal(a.player.shield,0);run(a,5);assert.equal(a.player.shield,1);run(a,20);assert.equal(a.player.shield,1,'never more than one waiting');
  const again=extras=>{const b=ready('mercy',1,extras);run(b,5);strike(b);assert.equal(b.player.shield,0);let t=0;while(!b.player.shield&&t++<1500)b.update(1/60);return t/60};const slow=again(['burst']),fast=again(['often']);assert.ok(slow-fast>5,slow+' '+fast);
  a=ready('mercy',1,['start']);assert.equal(a.player.shield,2);
  const burst=extras=>{const b=ready('mercy',2,extras);b.enemyShots.push(pink(240,380,-2),pink(800,60,-2));strike(b);return b.enemyShots.length};assert.equal(burst(['start','often']),2);assert.equal(burst(['start','burst']),1);
  a=ready('mercy',4);strike(a);assert.equal(a.player.shield,1);assert.ok(a.player.inv>1.5);a.enemyShots.push(pink(290,270,-300));run(a,.5);assert.equal(a.player.shield,1,'safe for a moment');return`next shield after ${slow.toFixed(0)}s, often ${fast.toFixed(0)}s`
});
check('Razor: near misses charge Delta, sparks, cutting, reach, gold slow',()=>{
  const pass=(a,y)=>{a.enemyShots.push(pink(300,y,-300));run(a,.9)};
  let a=ready('razor',0);pass(a,300);assert.equal(n(a).misses,1);assert.ok(a.player.dose>0);assert.equal(a.player.hp,3);pass(a,335);assert.equal(n(a).misses,1,'too far');strike(a);assert.equal(n(a).misses,1,'a hit is not a miss');
  a=ready('razor',0);a.enemyShots.push(pink(210,300,300));run(a,.5);assert.equal(n(a).misses,0,'a shot flying away does not count');
  a=ready('razor',1,['reach']);pass(a,328);assert.equal(n(a).misses,1);
  a=ready('razor',1,['spark'],[foe(600,200)]);a.enemyShots.push(pink(300,300,-300));run(a,.6);assert.equal(mine(a).length,1);run(a,1.4);assert.ok(a.enemies[0].hp<60);
  const cut=extras=>{const b=ready('razor',1,extras,[foe(200,226)]);run(b,.5);return 60-b.enemies[0].hp};assert.equal(cut(['spark']),0);assert.ok(cut(['cut'])>0);
  a=ready('razor',4);for(let i=0;i<4;i++)pass(a,300);assert.equal(a.hullKit().pinkSpeed,1);pass(a,300);assert.equal(a.hullKit().pinkSpeed,.4);a.enemyShots.push(pink(800,60,-200));const x=a.enemyShots.at(-1).x;run(a,.5);assert.ok(x-a.enemyShots.at(-1).x<50,'slowed');run(a,3);assert.equal(a.hullKit().pinkSpeed,1)
});
check('Heart: saves once, clears the screen, half hull, rage ends, gold beats again',()=>{
  let a=ready('heart',0,null,[],'range:0');a.player.hp=1;strike(a);assert.equal(a.state,'playing');assert.equal(a.player.hp,1);strike(a);assert.notEqual(a.state,'playing','only once');
  const wiped=extras=>{const b=ready('heart',1,extras,[],'range:0');b.player.hp=1;b.enemyShots.push(pink(700,60,-2));strike(b);return b.enemyShots.length};assert.equal(wiped(['half']),1);assert.equal(wiped(['wipe']),0);
  a=ready('heart',1,['half'],[],'boss:0');a.player.hp=1;a.damage(1);assert.equal(a.player.hp,4);
  a=ready('heart',1,['rage'],[],'range:0');const base=a.player.damage;a.player.hp=1;strike(a);assert.equal(a.player.damage,base*2);run(a,6);assert.equal(a.player.damage,base);
  a=ready('heart',4,null,[],'range:0');a.player.hp=1;strike(a);assert.equal(n(a).ready,false);
  for(let i=0;i<20;i++){const e=foe(500,270,1);a.enemies.push(e);a.shots.push({x:480,y:270,vx:400,vy:0,r:5,d:9,pierce:0});run(a,.15)}assert.equal(n(a).ready,true,'twenty kills: '+n(a).tally);a.player.hp=1;strike(a);assert.equal(a.state,'playing');
  // Swapping parts in the middle of the rage must not leave the guns stronger.
  a=ready('heart',1,['rage'],[],'range:0');a.player.hp=1;strike(a);a.swapTestPart('Digit3');assert.equal(a.player.damage,base)
});
check('Glass: panes stop shots, five of them, faster, shards, gold storm',()=>{
  let a=ready('glass',0);assert.equal(n(a).panes,3);for(let i=0;i<3;i++)strike(a);assert.equal(a.player.hp,3);assert.equal(n(a).panes,0);strike(a);assert.equal(a.player.hp,2);
  for(const[vx,vy]of[[-240,0],[0,-240],[0,240],[-170,170],[170,-170]]){const b=ready('glass',0);b.enemyShots.push(pink(200-vx*.8,270-vy*.8,vx,vy));run(b,1);assert.equal(b.player.hp,3,`from ${vx},${vy}`);assert.equal(n(b).panes,2)}
  a=ready('glass',0);a.enemyShots.push(pink(400,312,-300));run(a,1);assert.equal(n(a).panes,3,'a shot that misses breaks nothing');
  assert.equal(n(ready('glass',1,['five'])).panes,5);
  const back=extras=>{const b=ready('glass',1,extras);strike(b);let t=0;while(n(b).panes<3&&t++<1500)b.update(1/60);return t/60};const slow=back(['shard']),fast=back(['quick']);assert.ok(slow/fast>1.7,slow+' '+fast);
  a=ready('glass',1,['shard'],[foe(500,270)]);strike(a);assert.equal(mine(a).length,3);run(a,1.5);assert.ok(a.enemies[0].hp<60);
  a=ready('glass',4);a.enemyShots.push(pink(800,60,-1),pink(800,460,-1));for(let i=0;i<4;i++)strike(a);assert.equal(a.enemyShots.length,2);strike(a);assert.equal(a.enemyShots.length,0,'the last pane turns them all');assert.equal(a.player.hp,3);return`a pane is back after ${slow.toFixed(0)}s, fast ${fast.toFixed(0)}s`
});
check('armored shots and rammed enemies still hurt, except through the Living shell',()=>{
  for(const id of['razor','glass']){const a=ready(id,4);strike(a,{piercing:true});assert.equal(a.player.hp,2,id)}
  const a=ready('living',4);run(a,9);strike(a,{piercing:true});assert.equal(a.player.hp,3)
});
check('keys 3 and 6 change the hull, 7 can drop any of the three, the rest stays',()=>{
  const{api:a}=boot('living',1);a.swapTestPart('Digit3');assert.equal(a.hullKit().kind,'mercy');assert.equal(a.hullKit().item.tier,1);a.swapTestPart('Digit6');assert.equal(a.hullKit().item.tier,2);assert.equal(a.gunKit().kind,'peregrine');assert.equal(a.podKit().kind,'force');
  a.swapTestPart('Digit2');a.swapTestPart('Digit1');assert.equal(a.podKit().kind,'saw');assert.equal(a.gunKit().kind,'lash');assert.equal(a.hullKit().kind,'mercy');
  const got=new Set();for(let i=0;i<90;i++){const was=[a.gunKit(),a.podKit(),a.hullKit()];a.swapTestPart('Digit7');const now=[a.gunKit(),a.podKit(),a.hullKit()];got.add(now.findIndex((k,j)=>k!==was[j]))}assert.deepEqual([...got].sort(),[0,1,2]);for(const key of['Digit8','Digit9','Digit0','KeyA'])a.swapTestPart(key);run(a,1)
});
check('leaving, restarting and pausing are clean, and real pilots keep their old ship',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api,before=JSON.stringify(a.profile),garage=JSON.stringify(a.garage);
  for(const id of ids){assert.equal(a.startGunLab(Guns.drop(),'range:1',Pods.drop(),Hulls.make(id,4)),true);run(a,3);a.pause();a.draw();a.pause();run(a,.3);a.goMenu();assert.equal(a.hullKit(),null)}
  assert.equal(JSON.stringify(a.profile),before);assert.equal(JSON.stringify(a.garage),garage);
  a.start();assert.equal(a.hullKit(),null);const hp=a.player.hp,shield=a.player.shield;a.player.inv=0;a.damage(1);assert.equal(a.player.hp+a.player.shield,hp+shield-1);
  a.startWeaponLab('cannon','boss:0');assert.equal(a.hullKit(),null);assert.equal(a.player.shield,3);assert.equal(a.player.maxHp,8)
});
console.log(`${passed} hull groups passed, ${failed} failed`);process.exitCode=failed?1:0;
