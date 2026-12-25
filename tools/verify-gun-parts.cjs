#!/usr/bin/env node
'use strict';
// The five new guns in Dev Lab: what each color and extra does, and that
// nothing leaks into real pilots. How a gun feels needs a person flying it.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),Parts=require('../gun-parts.js');let failed=0,passed=0;
let support=fs.readFileSync(file,'utf8').split('const game = createGame();')[0];
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  startWeaponLab,startGunLab,swapTestPart,gunKit,gunHits,weaponStudyActive,gunCard,
  get weaponStudy(){return weaponStudy},
  field(list){enemies=list;shots=[];enemyShots=[];stageHazards=[];pickups=[];spawn=stageHazardClock=999;stageIntro=0;if(weaponStudy.target.startsWith('range:'))weaponStudy.rangeWait=999;player.x=100;player.y=270;player.inv=999},
`);
const loader=new Module(file,module);loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',file);
const createGame=loader.exports.createGame;
// "fights" flies all the long fights, "rules" checks the rest, and no word runs both.
const only=process.argv[2];
function check(name,fn){if(only&&(only==='fights')!==name.includes('every kind of fight')||!name.includes(process.env.STARFIGHTER_TEST_FILTER||''))return;try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}}
const boot=(gun,tier,extras,target='range:0')=>{const g=createGame({ruleset:'streamlined-v1'});assert.equal(g.api.startGunLab(Parts.make(gun,tier,extras),target),true);return g};
const foe=(x,y=270,hp=40,more={})=>({x,y,r:14,hp,maxHp:hp,speed:0,phase:0,cool:1e9,coolScale:1,contactDamage:0,type:'drone',c:'#55ffff',stageStyle:'drift',animOffset:0,...more});
const pink=(x,y,more={})=>({x,y,vx:0,vy:0,r:5,damage:1,...more});
const run=(a,seconds)=>{for(let n=0;n<Math.round(seconds*60)&&a.state==='playing';n++)a.update(1/60)};
const hold=(a,seconds)=>{a.keys.add('KeyZ');run(a,seconds);a.keys.delete('KeyZ');if(a.state==='playing')a.releaseCharge()};
const ids=Parts.guns.map(g=>g.id),mine=a=>a.shots.filter(s=>!s.pod&&!s.missile&&!s.bit);

check('each color adds extras: 0, 1, 2, 3, and 3 plus the gold one',()=>{
  assert.deepEqual(Parts.tiers.map(t=>t.name),['COMMON','UNCOMMON','RARE','SUPER RARE','EXOTIC']);
  for(const id of ids)Parts.tiers.forEach((t,i)=>{const item=Parts.roll(id,i),d=Parts.describe(item);assert.equal(item.extras.length,[0,1,2,3,3][i]);assert.equal(new Set(item.extras).size,item.extras.length);assert.equal(!!d.gold,i===4);assert.equal(d.color,t.color);assert.ok(d.does.length<=70,d.does);for(const text of d.extras)assert.ok(text.length<=60,text)});
  const seen=new Set();for(let i=0;i<4000;i++){const d=Parts.drop();seen.add(d.gun+d.tier)}assert.equal(seen.size,25);
  assert.equal(new Set(Array.from({length:300},()=>Parts.roll('lash',2).extras.join())).size,3)
});
check('color names and colors match the ones already in the game',()=>{
  const game=fs.readFileSync(path.join(root,'game.js'),'utf8');for(const t of Parts.tiers)assert.ok(game.includes(t.color),t.name)
});
check('every gun at every color survives every kind of fight',()=>{
  let fights=0,shots=0;const fired=new Set();
  for(const target of['range:1','range:0','field:2','mini:2','boss:0','epic:0'])for(const gun of ids)for(const tier of[0,2,4]){
    const g=boot(gun,tier,null,target),a=g.api;
    for(let n=0;n<6&&a.state==='playing'&&a.weaponStudyActive();n++){a.player.hp=a.player.maxHp;a.player.y=150+n*50;const heat=a.weaponStudy.model.view().heat;hold(a,1.1);shots+=mine(a).length;if(mine(a).some(s=>s.gunPart===gun)||a.weaponStudyActive()&&a.weaponStudy.model.view().heat>heat)fired.add(gun);run(a,.35);a.draw();a.hud()}
    for(const s of[...a.shots,...a.enemies,...a.enemyShots])assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.y),gun+target);fights++
  }
  assert.deepEqual([...fired].sort(),[...ids].sort());return`${fights} fights, ${shots} shots in the air`
});
const tapped=(gun,tier,extras)=>{const{api:a}=boot(gun,tier,extras);a.field([foe(900,60)]);a.shots.length=0;a.fire(0);return mine(a)};
const charged=(gun,tier,extras,enemies=[foe(900,60)])=>{const g=boot(gun,tier,extras),a=g.api;a.field(enemies);a.shots.length=0;a.fire(1);return a};
check('Peregrine: pierce, second shot, faster charge, gold wave',()=>{
  const line=()=>[foe(300,270,3),foe(400,270,3),foe(500,270,3)];
  let a=charged('peregrine',0,[],line());run(a,1.2);const plain=a.enemies.length;a=charged('peregrine',1,['pierce'],line());run(a,1.2);assert.ok(plain>a.enemies.length);assert.equal(a.enemies.length,0);
  a=charged('peregrine',1,['double']);assert.equal(mine(a).length,1);run(a,.2);assert.equal(mine(a).length,2);
  const seconds=extras=>{const{api:b}=boot('peregrine',1,extras);b.field([foe(900,60)]);b.keys.add('KeyZ');let n=0;while(b.player.charge<1&&n<600){b.update(1/60);n++}return n/60};
  const slow=seconds(['pierce']),quick=seconds(['quick']);assert.ok(Math.abs(slow/quick-2)<.25,slow+' '+quick);
  a=charged('peregrine',4,null);a.enemyShots.push(pink(400,330),pink(400,20));run(a,1);assert.equal(a.enemyShots.length,1);assert.equal(a.enemyShots[0].y,20);return`full charge ${slow.toFixed(2)}s, quick ${quick.toFixed(2)}s`
});
check('Lash: three or five shots, bounce, back shots, gold seeking',()=>{
  assert.equal(tapped('lash',0).length,3);assert.equal(tapped('lash',1,['five']).length,5);
  const back=tapped('lash',1,['back']);assert.equal(back.length,4);assert.equal(back.filter(s=>s.vx<0).length,1);
  assert.ok(tapped('lash',1,['bounce']).every(s=>s.surfaceBounce===2));assert.ok(tapped('lash',4).every(s=>s.homingPlayer>0))
});
check('Prism: split, burning pink shots, faster cooling, gold blast',()=>{
  const group=()=>[foe(400,270,90),foe(480,170,90),foe(480,370,90)];
  let{api:a}=boot('prism',0);a.field(group());hold(a,1);assert.equal(a.enemies.filter(e=>e.hp<90).length,1);
  a=boot('prism',1,['split']).api;a.field(group());hold(a,1);assert.equal(a.enemies.filter(e=>e.hp<90).length,3);
  a=boot('prism',1,['burn']).api;a.field([]);a.enemyShots.push(pink(300,270),pink(300,100));hold(a,.2);assert.equal(a.enemyShots.length,1);
  assert.equal(boot('prism',1,['cool']).api.gunKit().speed,2);
  a=boot('prism',4).api;a.field([foe(400,270,90),foe(700,270,90)]);const far=a.enemies[1];hold(a,2.3);const before=far.hp;hold(a,.3);assert.ok(before-far.hp>=11,before+' '+far.hp)
});
check('Spore: late burst, spreading, cloud, bigger burst, gold hunter',()=>{
  const near=()=>[foe(300,270),foe(340,270)];
  const after=(tier,extras,list,t)=>{const{api:b}=boot('spore',tier,extras);b.field(list);b.shots.length=0;b.fire(0);run(b,t);return b};
  let b=after(0,[],near(),.5);const hp=b.enemies[0].hp;run(b,.8);assert.ok(b.enemies[0].hp<hp,'the spore bursts');assert.equal(b.gunKit().counts.spores,0);
  b=after(1,['spread'],near(),1.5);assert.ok(b.gunKit().counts.spores>0||b.enemies[1].hp<39);
  b=after(1,['cloud'],near(),1.6);assert.ok(b.gunKit().counts.clouds>0);
  const wide=list=>list[1].hp;b=after(0,[],[foe(300,270),foe(395,270)],1.5);assert.equal(wide(b.enemies),40);b=after(1,['big'],[foe(300,270),foe(395,270)],1.5);assert.ok(wide(b.enemies)<40);
  b=after(4,null,[foe(300,270),foe(620,180)],4);assert.ok(b.enemies[1].hp<40,'the hunter reaches the next enemy')
});
check('Black hole: pulls, lets go, swallows, explodes, lasts, gold return fire',()=>{
  const pack=()=>[foe(560,210),foe(440,330),foe(600,300)],spread=list=>Math.max(...list.map(e=>Math.hypot(e.x-500,e.y-270)));
  let a=charged('hole',0,[],pack());const wide=spread(a.enemies);run(a,2.6);const pulled=spread(a.enemies);assert.ok(pulled<wide*.5,wide+' '+pulled);run(a,6);assert.ok(a.enemies.every(e=>!e.gunPull),'released');
  // Drones bob on their own, so the whole pack may sit a little higher or lower, but in the same shape.
  const shift=a.enemies[0].y-210;assert.ok(Math.abs(shift)<20);a.enemies.forEach((e,i)=>{const[x,y]=[[560,210],[440,330],[600,300]][i];assert.ok(Math.abs(e.x-x)<.01&&Math.abs(e.y-y-shift)<.01)});
  a=charged('hole',1,['swallow'],[]);run(a,.9);a.enemyShots.push(pink(540,270),pink(100,40));run(a,1.4);assert.equal(a.enemyShots.length,1);
  const life=extras=>{const b=charged('hole',1,extras,[]);let n=0;while(!b.gunKit().counts.holes&&n++<200)b.update(1/60);n=0;while(b.gunKit().counts.holes&&n++<900)b.update(1/60);return n/60},short=life(['swallow']),long=life(['long']);assert.ok(Math.abs(long/short-2)<.1,short+' '+long);
  const hurt=extras=>{const b=charged('hole',1,extras,[foe(590,300,40)]);run(b,4.2);return 40-b.enemies[0].hp};assert.ok(hurt(['boom'])>hurt(['swallow'])+3);
  a=charged('hole',4,null,[]);let most=0;for(let n=0;n<420;n++){a.update(1/60);most=Math.max(most,mine(a).length)}assert.ok(most>=3);
  a=charged('hole',0,[],[foe(500,270,40,{combatRole:'wake-jackal',roleState:{mode:'idle'}})]);assert.equal(a.gunHits(500,270,50).length,1);return`open ${short.toFixed(1)}s`
});
check('a boss is never moved, and nearby damage finds only that boss',()=>{
  for(const gun of ids){const{api:a}=boot(gun,4,null,'boss:0');for(let n=0;n<8;n++){a.player.hp=a.player.maxHp;hold(a,1.1);run(a,.3)}assert.ok(!a.boss||!a.boss.gunPull)}
  const{api:a}=boot('spore',4,null,'boss:0');run(a,3);const hp=a.boss.hp,s=a.gunHits(a.boss.x,a.boss.y,400);assert.ok(s.every(h=>h.target===a.boss));assert.ok(a.boss.hp<=hp)
});
check('number keys swap guns only while testing guns',()=>{
  const g=boot('peregrine',2),a=g.api;for(const next of['lash','prism','spore']){a.swapTestPart('Digit1');assert.equal(a.gunKit().kind,next)}assert.equal(a.gunKit().item.tier,2);a.swapTestPart('Digit4');assert.equal(a.gunKit().item.tier,3);assert.equal(a.gunKit().kind,'spore');
  for(const key of['Digit2','Digit3','Digit5','Digit6','Digit8'])a.swapTestPart(key);assert.equal(a.gunKit().kind,'spore','no pod or hull to change');for(let i=0;i<4;i++)a.swapTestPart('Digit1');assert.equal(a.weaponStudy.mode,'beam');assert.equal(a.player.weaponVariant,'beam');a.swapTestPart('Digit1');assert.equal(a.player.weaponVariant,null);
  const base=a.player.chargeSpeed;for(let i=0;i<30;i++)a.swapTestPart('Digit7');assert.equal(a.player.chargeSpeed,base,'a gun never changes the ship itself')
});
check('leaving, restarting and pausing are clean, and no pilot changes',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api,before=JSON.stringify(a.profile),garage=JSON.stringify(a.garage);
  for(const gun of ids){assert.equal(a.startGunLab(Parts.roll(gun,4),'range:1'),true);hold(a,1.2);run(a,.5);a.pause();a.draw();a.pause();a.goMenu();assert.equal(a.gunKit(),null);assert.equal(a.weaponStudy,null)}
  assert.equal(JSON.stringify(a.profile),before);assert.equal(JSON.stringify(a.garage),garage);
  a.start();assert.equal(a.gunKit(),null);a.fire(0);assert.ok(mine(a).every(s=>!s.gunPart));assert.ok(a.enemies.every(e=>!e.gunPull))
});
console.log(`${passed} gun groups passed, ${failed} failed`);process.exitCode=failed?1:0;
