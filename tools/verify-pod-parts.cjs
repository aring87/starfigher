#!/usr/bin/env node
'use strict';
// The five new pods in Dev Lab: what each one and each extra does, that they
// fly with every gun, and that nothing leaks into real pilots. Fun needs a person.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),Guns=require('../gun-parts.js'),Pods=require('../pod-parts.js');let failed=0,passed=0;
let support=fs.readFileSync(file,'utf8').split('const game = createGame();')[0];
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  startWeaponLab,startGunLab,swapTestPart,gunKit,podKit,gunHits,weaponStudyActive,togglePod,togglePodMount,
  get weaponStudy(){return weaponStudy},
  field(list){enemies=list;shots=[];enemyShots=[];stageHazards=[];pickups=[];spawn=stageHazardClock=999;stageIntro=0;if(weaponStudy.target.startsWith('range:'))weaponStudy.rangeWait=999;player.x=100;player.y=270;player.inv=0},
`);
const loader=new Module(file,module);loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',file);
const createGame=loader.exports.createGame,only=process.argv[2];
// "fights" flies the long fights, "rules" checks the rest, and no word runs both.
function check(name,fn){if(only&&(only==='fights')!==name.includes('every kind of fight')||!name.includes(process.env.STARFIGHTER_TEST_FILTER||''))return;try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}}
const boot=(pod,tier=0,extras=null,target='range:0',gun='peregrine')=>{const g=createGame({ruleset:'streamlined-v1'});assert.equal(g.api.startGunLab(Guns.make(gun,0),target,Pods.make(pod,tier,extras)),true);return g};
const foe=(x,y=270,hp=60,more={})=>({x,y,r:14,hp,maxHp:hp,speed:0,phase:0,cool:1e9,coolScale:1,contactDamage:0,type:'turret',c:'#55ffff',stageStyle:'drift',animOffset:0,...more});
const pink=(x,y=270,vx=-190,vy=0,more={})=>({x,y,vx,vy,r:5,damage:1,...more});
const run=(a,seconds,each)=>{for(let n=0;n<Math.round(seconds*60)&&a.state==='playing';n++){a.update(1/60);each?.(n)}};
const ready=(pod,tier,extras,list=[])=>{const{api:a}=boot(pod,tier,extras);a.field(list);run(a,.1);return a};
const mine=a=>a.shots.filter(s=>s.gunPart==='pod'),ids=Pods.pods.map(p=>p.id);

check('pods use the same five colors: 0, 1, 2, 3 extras, and 3 plus the gold one',()=>{
  assert.equal(ids.length,5);for(const id of ids)Guns.tiers.forEach((t,i)=>{const item=Pods.roll(id,i),d=Pods.describe(item);assert.equal(item.pod,id);assert.equal(new Set(item.extras).size,[0,1,2,3,3][i]);assert.equal(!!d.gold,i===4);assert.equal(d.color,t.color);for(const text of[d.does,...d.extras,d.gold||''])assert.ok(text.length<=60,text);assert.ok(fs.existsSync(path.join(root,'assets/parts',id+'.webp')))});
  const seen=new Set();for(let i=0;i<4000;i++){const d=Pods.drop();seen.add(d.pod+d.tier)}assert.equal(seen.size,25)
});
check('every pod with every gun survives every kind of fight',()=>{
  let fights=0,throws=0,turn=0;
  for(const target of['range:1','range:0','field:2','mini:2','boss:0','epic:0'])for(const pod of ids)for(const tier of[0,4]){
    const gun=Guns.guns[turn++%5].id,{api:a}=boot(pod,tier,null,target,gun);
    for(let n=0;n<6&&a.state==='playing'&&a.weaponStudyActive();n++){
      a.player.hp=a.player.maxHp;a.player.y=130+n*55;a.keys.add('KeyZ');run(a,.9);a.keys.delete('KeyZ');if(a.state==='playing'){a.releaseCharge();const was=a.player.pod.mode;a.togglePod();if(a.player.pod.mode!==was)throws++;if(n===3)a.togglePodMount()}
      run(a,.4);a.draw();a.hud()
    }
    for(const s of[...a.shots,...a.enemies,...a.enemyShots,a.player.pod])assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.y),pod+target);if(a.boss)assert.ok(Number.isFinite(a.boss.hp));fights++
  }
  assert.ok(throws>fights*3,'pods really were thrown: '+throws);return`${fights} fights, ${throws} throws and calls`
});
check('every pod still blocks a pink shot in front, and goes out and back',()=>{
  for(const id of ids){const a=ready(id);a.enemyShots.push(pink(260));const hp=a.player.hp+a.player.shield;run(a,1.2);assert.equal(a.enemyShots.length,0);assert.equal(a.player.hp+a.player.shield,hp,id);
    a.togglePod();run(a,1.5);assert.equal(a.player.pod.mode,'deployed',id);assert.ok(a.player.pod.x>a.player.x+150,id);a.togglePod();run(a,1.5);assert.equal(a.player.pod.mode,'docked',id);a.togglePodMount();run(a,1);assert.ok(a.player.pod.x<a.player.x,id)}
});
check('all pods look the same size, never longer than the ship, never over it',()=>{
  // How much of its picture each pod fills, measured from the art.
  const fill={force:.796,saw:.86,jaw:.865,mirror:.86,bell:.925},sizes=[];for(const id of ids)for(const extras of[[],...Pods.pods.find(p=>p.id===id).extras.map(e=>[e.id])]){
    const a=ready(id,extras.length,extras),drawn=[],ctx=new Proxy({},{get:(_,k)=>k==='drawImage'?(i,x,y,w)=>drawn.push(w):k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
    assert.equal(a.podKit().drawPod(ctx,{}),true);const size=Math.max(...drawn)*fill[id],bigger=extras[0]==='big'||extras[0]==='long';sizes.push(size);assert.ok(Math.abs(size-(bigger?40:33)*(id==='force'?.92:1))<1,id+' '+extras+' looks '+size);assert.ok(a.player.pod.x-size/2>=a.player.x+33,id+' '+extras+' covers the ship')
  }
  return`${Math.round(Math.min(...sizes))} to ${Math.round(Math.max(...sizes))} with bigger extras, ship is about 70`
});
check('Force: bigger, shoots while out, second pod, gold huge shot',()=>{
  const blocks=extras=>{const a=ready('force',1,extras);a.enemyShots.push(pink(300,290));run(a,.8);return a.enemyShots.length===0};assert.equal(blocks(['shoot']),false);assert.equal(blocks(['big']),true);
  let a=ready('force',1,['shoot']);run(a,1);assert.equal(mine(a).length,0);a.togglePod();run(a,1);assert.ok(mine(a).length>0);
  const behind=extras=>{const b=ready('force',1,extras);b.enemyShots.push(pink(10,270,120));const hp=b.player.hp+b.player.shield;run(b,1);return hp-b.player.hp-b.player.shield};assert.ok(behind(['big'])>0);assert.equal(behind(['twin']),0);
  a=ready('force',4);for(let i=0;i<7;i++){a.enemyShots.push(pink(210));run(a,.3)}assert.equal(a.podKit().counts.stored,7);assert.ok(mine(a).every(s=>s.r<10));a.enemyShots.push(pink(210));run(a,.3);assert.ok(mine(a).some(s=>s.r>=19));assert.equal(a.podKit().counts.stored,0)
});
check('Saw: cuts, longer blades, cuts pink shots, rolls out and back, gold loose blade',()=>{
  const cut=(extras,y)=>{const a=ready('saw',1,extras,[foe(170,y)]);run(a,.5);return 60-a.enemies[0].hp};
  assert.ok(cut(['grind'],290)>3);assert.equal(cut(['grind'],302),0);assert.ok(cut(['long'],302)>3);
  const grind=extras=>{const a=ready('saw',1,extras);a.enemyShots.push(pink(300,291));run(a,.75);return a.enemyShots.length};assert.equal(grind(['long']),1);assert.equal(grind(['grind']),0);
  let a=ready('saw',1,['roll']),far=0;a.togglePod();run(a,4.5,()=>far=Math.max(far,a.player.pod.x));assert.ok(far>880,'reached '+far);assert.equal(a.player.pod.mode,'docked');
  a=ready('saw',4,null,[foe(170,270,3),foe(600,150,60)]);run(a,2);assert.ok(a.enemies.some(e=>e.x>500&&e.hp<60),'the loose blade reached the next enemy')
});
check('Jaw: hunts, shoots, faster, eats pink shots, gold small jaws',()=>{
  let a=ready('jaw',0,[],[foe(620,120)]);run(a,1);assert.equal(a.enemies[0].hp,60,'it waits until thrown');a.togglePod();run(a,3);assert.ok(a.enemies[0].hp<60);
  const until=extras=>{const b=ready('jaw',1,extras,[foe(700,120,500)]);b.togglePod();let n=0;while(b.enemies[0].hp>=500&&n++<600)b.update(1/60);return n/60};const slow=until(['eat']),fast=until(['fast']);assert.ok(slow/fast>1.6,slow+' '+fast);
  a=ready('jaw',1,['shoot'],[foe(620,120)]);a.togglePod();run(a,.8);assert.ok(mine(a).length>0);
  const eat=extras=>{const b=ready('jaw',1,extras);b.enemyShots.push(pink(300,320));run(b,.9);return b.enemyShots.length};assert.equal(eat(['fast']),1);assert.equal(eat(['eat']),0);
  a=ready('jaw',4,null,[foe(500,270,500),foe(600,120,500),foe(600,420,500)]);assert.equal(a.podKit().counts.pups,2);a.togglePod();run(a,3);assert.ok(a.enemies.every(e=>e.hp<500),'three jaws, three enemies');return`first bite ${slow.toFixed(1)}s, fast ${fast.toFixed(1)}s`
});
check('Jaw limit: comes home by itself, must rest, and quick tapping gains nothing',()=>{
  let a=ready('jaw',4,null,[foe(620,120,9000)]);a.togglePod();let out=0;while(a.player.pod.mode==='deployed'&&out++<900)a.update(1/60);assert.ok(out/60>5.5&&out/60<6.5,'hunts '+out/60);run(a,1.5);assert.equal(a.player.pod.mode,'docked');
  for(let i=0;i<5;i++){a.togglePod();assert.equal(a.player.pod.mode,'docked','no throw while resting')}a.togglePodMount();run(a,1.2);a.togglePod();assert.equal(a.player.pod.mode,'docked','changing sides does not wake it');
  let rest=0;while(!a.podKit().ready&&rest++<900)a.update(1/60);a.togglePod();assert.equal(a.player.pod.mode,'deployed');
  // Called back early, it needs less rest.
  const b=ready('jaw',0,[],[foe(620,120,9000)]);b.togglePod();run(b,1.5);b.togglePod();let short=0;while((b.player.pod.mode!=='docked'||!b.podKit().ready)&&short++<900)b.update(1/60);assert.ok(short/60<4,'short rest '+short/60);
  // One minute each: throwing whenever possible, and tapping the button all the time.
  const minute=tap=>{const c=ready('jaw',4,null,[foe(330,270,99999)]);let away=0;for(let n=0;n<3600;n++){if(c.player.pod.mode==='docked'||tap&&n%30===0)c.togglePod();c.player.hp=c.player.maxHp;c.update(1/60);if(c.player.pod.mode==='deployed')away++}return[99999-c.enemies[0].hp,away/36]};
  const calm=minute(false),tapping=minute(true);assert.ok(calm[1]<50,'out '+calm[1]);assert.ok(tapping[0]<=calm[0]*1.05,'tapping '+tapping[0]+' '+calm[0]);
  for(const id of ids)if(id!=='jaw')assert.equal(ready(id,4).podKit().ready,true,id);
  return`hunts ${(out/60).toFixed(1)}s, out ${calm[1].toFixed(0)}% of the time, tapping does ${(tapping[0]/calm[0]*100).toFixed(0)}% of the damage`
});
check('Mirror: sends shots back, chasing, three at once, bigger, gold turn-around',()=>{
  let a=ready('mirror',0);a.enemyShots.push(pink(260));run(a,.6);assert.equal(mine(a).length,1);assert.ok(mine(a)[0].vx>0);
  a=ready('mirror',1,['fan']);a.enemyShots.push(pink(260));run(a,.6);assert.equal(mine(a).length,3);
  const hurt=extras=>{const b=ready('mirror',1,extras,[foe(520,120)]);b.enemyShots.push(pink(230));run(b,2.4);return 60-b.enemies[0].hp};assert.equal(hurt(['big']),0);assert.ok(hurt(['chase'])>0);
  const tall=extras=>{const b=ready('mirror',1,extras);b.enemyShots.push(pink(300,292));run(b,.8);return mine(b).length};assert.equal(tall(['chase']),0);assert.equal(tall(['big']),1);
  a=ready('mirror',4);for(const y of[150,200,340])a.enemyShots.push(pink(240,y,-60));a.enemyShots.push(pink(800,60,-10));a.togglePod();run(a,.05);assert.equal(a.enemyShots.length,1);assert.ok(mine(a).length>=9)
});
check('Bell: rings on the call back, on the throw, hurts, wider, gold saves you',()=>{
  let a=ready('bell',0);a.togglePod();run(a,.1);assert.equal(a.podKit().counts.rings,0);run(a,1.4);for(const y of[200,340,400])a.enemyShots.push(pink(330,y,-5));a.enemyShots.push(pink(900,60,-5));a.togglePod();run(a,.5);assert.equal(a.enemyShots.length,1);
  a=ready('bell',1,['throw']);run(a,1);a.togglePod();run(a,.05);assert.equal(a.podKit().counts.rings,1);
  const ring=(extras,x)=>{const b=ready('bell',1,extras,[foe(x,300)]);b.togglePod();run(b,1.5);b.togglePod();run(b,.7);return 60-b.enemies[0].hp};assert.equal(ring(['wide'],400),0);assert.ok(ring(['hurt'],400)>0);
  const wide=extras=>{const b=ready('bell',1,extras);b.togglePod();run(b,1.5);b.enemyShots.push(pink(600,270,-1));b.togglePod();run(b,.8);return b.enemyShots.length};assert.equal(wide(['hurt']),1);assert.equal(wide(['wide']),0);
  a=ready('bell',4);const hp=a.player.hp+a.player.shield;a.enemyShots.push(pink(100,130,0,200));run(a,1);assert.equal(a.player.hp+a.player.shield,hp,'saved');a.enemyShots.push(pink(100,130,0,200));run(a,1);assert.ok(a.player.hp+a.player.shield<hp,'then it must rest')
});
check('armored shots still get through, as they do today',()=>{
  for(const id of ids){const a=ready(id,4);a.enemyShots.push(pink(300,270,-190,0,{piercing:true}));const hp=a.player.hp+a.player.shield;run(a,1.4);assert.ok(a.player.hp+a.player.shield<hp,id)}
});
check('keys 2 and 5 change the pod, 7 can drop either, and the gun stays',()=>{
  const{api:a}=boot('force',1);a.swapTestPart('Digit2');assert.equal(a.podKit().kind,'saw');assert.equal(a.podKit().item.tier,1);a.swapTestPart('Digit5');assert.equal(a.podKit().item.tier,2);assert.equal(a.gunKit().kind,'peregrine');
  const got=new Set();for(let i=0;i<60;i++){const g=a.gunKit(),p=a.podKit();a.swapTestPart('Digit7');got.add(a.gunKit()!==g?'gun':a.podKit()!==p?'pod':'none')}assert.deepEqual([...got].sort(),['gun','pod']);run(a,1)
});
check('leaving, restarting and pausing are clean, and real pilots keep the old pod',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api,before=JSON.stringify(a.profile),garage=JSON.stringify(a.garage);
  for(const id of ids){assert.equal(a.startGunLab(Guns.drop(),'range:1',Pods.make(id,4)),true);a.togglePod();run(a,1.5);a.pause();a.draw();a.pause();a.togglePod();run(a,.3);a.goMenu();assert.equal(a.podKit(),null);assert.equal(a.gunKit(),null)}
  assert.equal(JSON.stringify(a.profile),before);assert.equal(JSON.stringify(a.garage),garage);
  a.start();assert.equal(a.podKit(),null);assert.ok(a.player.podDamage>=1);assert.equal(a.player.pod.owned,false);assert.ok(a.player.pod.r>=13&&a.player.pod.r<=20);
  a.startWeaponLab('cannon','boss:0');assert.equal(a.podKit(),null);assert.ok(a.player.podDamage>=1)
});
console.log(`${passed} pod groups passed, ${failed} failed`);process.exitCode=failed?1:0;
