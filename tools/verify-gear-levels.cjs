#!/usr/bin/env node
'use strict';
// Gear levels, which are not connected to the game yet: the rules, the switch,
// and a quick simulation of how fair a fight stays. The simulation uses the
// game's own hull and shot numbers but a made-up pilot. It can show that the
// rules hold together. It cannot show that levels are fun, or fair to a person.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),L=require('../gear-levels.js'),Guns=require('../gun-parts.js'),Pods=require('../pod-parts.js'),Hulls=require('../hull-parts.js');let failed=0,passed=0;
function check(name,fn,on=true){L.turn(on);try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}finally{L.turn(false)}}
// The same "random" numbers every time, so a pass today is a pass tomorrow.
const seeded=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gun=(n,id='lash',tier=2)=>L.withLevel(Guns.make(id,tier),n),pod=n=>L.withLevel(Pods.make('saw',2),n),hull=(n,id='living')=>L.withLevel(Hulls.make(id,2),n);
const kit=n=>({gun:gun(n),pod:pod(n),hull:hull(n)}),done={story:16,open:17},huge=[1e3,1e6,1e12,Number.MAX_SAFE_INTEGER];
const near=(a,b,by=1e-9)=>assert.ok(Math.abs(a-b)<=by,a+' is not '+b);

check('switched off by default, and then nothing is different from today',()=>{
  delete require.cache[require.resolve('../gear-levels.js')];assert.equal(require('../gear-levels.js').on,false);
  assert.equal(L.on,false);const strong=gun(90),foe={hp:5,maxHp:5};
  assert.equal(L.levelOf(strong),1);assert.equal(L.partStrength(strong),1);assert.equal(L.power(strong,3),1);assert.equal(L.pace(hull(1),40),1);
  assert.equal(L.blow(foe,1.7,.5),1.7);assert.deepEqual(foe,{hp:5,maxHp:5});const next=L.hitCounter(hull(1),60);for(let i=0;i<50;i++)assert.equal(next(),1);
  assert.equal(L.runLevel({mode:'story',place:9}),1);assert.equal(L.win(done,{mode:'replay',place:3,level:17}).opened,0);assert.equal(L.feed(gun(1),gun(9)).ok,false);assert.deepEqual(L.fightChanges(80).now,[]);
  for(const yes of[1,'true',{},null])assert.equal(L.turn(yes),false,'only true switches it on');assert.equal(L.turn(true),true)
},false);
check('no page of the game loads it yet',()=>{for(const file of['index.html','flight-school.html','game.js'])assert.ok(!/gear-levels|StarfighterGearLevels/.test(fs.readFileSync(path.join(root,file),'utf8')),file+' is connected. Remove this check once that is on purpose.')});
check('a part without a level, or with a broken one, counts as Level 1',()=>{
  for(const bad of[undefined,null,0,-4,NaN,Infinity,'12',{},.5])assert.equal(L.levelOf({gun:'lash',level:bad}),1,String(bad));assert.equal(L.levelOf(null),1);assert.equal(L.levelOf(Guns.make('lash',4)),1);
  assert.equal(L.levelOf({level:7.9}),7);const plain=Guns.make('lash',4),raised=L.withLevel(plain,20);assert.equal(plain.level,undefined);assert.ok(Object.isFrozen(raised));assert.deepEqual({...raised},{...plain,level:20});assert.deepEqual(Guns.describe(raised),Guns.describe(plain))
});
check('level decides strength, color does not',()=>{
  assert.equal(L.partStrength(gun(20,'lash',2)),L.partStrength(gun(20,'lash',4)));assert.ok(L.partStrength(gun(20,'lash',2))>2*L.partStrength(gun(12,'lash',4)),'a Level 20 Rare hits harder than a Level 12 Exotic');
  assert.ok(Guns.describe(gun(12,'lash',4)).gold,'the Exotic keeps its gold power');
  for(let n=1;n<300;n++){assert.ok(L.strength(n+1)>L.strength(n));near(L.enemyStrength(n).toughness,L.strength(n));near(L.power(gun(n),n),1);near(L.power(gun(n+3),n)/(L.strength(n+3)/L.strength(n)),1)}
  return`Level 20 against Level 12: ${(L.strength(20)/L.strength(12)).toFixed(1)} times as strong`
});
check('a hit always takes whole hull points, and the average is right',()=>{
  const total=(own,fight,story)=>{const next=L.hitCounter(hull(own),fight,story);let sum=0;for(let i=0;i<1000;i++){const n=next();assert.ok(Number.isInteger(n)&&n>=0);if(!i)assert.ok(n>=1,'the first hit always counts');sum+=n}return sum};
  assert.equal(total(30,30),1000);for(const[own,fight]of[[29,30],[27,30],[20,30],[31,30],[35,30],[99,30],[1,99]])near(total(own,fight),1000/L.power(hull(own),fight),1.01);
  assert.ok(total(500,1)>=230,'even the best hull is never safe')
});
check('one level behind does not double the shots a small enemy needs',()=>{
  const shots=(hp,own)=>{const e={hp,maxHp:hp};let n=0;while(e.hp>0&&n<999){e.hp-=L.blow(e,1,L.power(gun(own),40));n++}return n};
  for(const hp of[1,1.3,1.9,2,2.6,3.8,5,6.5,9.5]){const fair=shots(hp,40);assert.equal(fair,Math.ceil(hp-1e-9),'a fair match is what the game does today');
    for(let own=39;own>9;own--)assert.ok(shots(hp,own)>=shots(hp,own+1),hp+' hull at '+own);assert.ok(shots(hp,39)<=fair+1);assert.ok(shots(hp,45)<=fair)}
  assert.equal(shots(1,39),1);assert.equal(shots(1,38),1);assert.equal(shots(2,39),2);return`a turret takes ${[40,39,37,35,30].map(n=>shots(5,n)).join(', ')} shots at 0, 1, 3, 5 and 10 levels behind`
});
check('the story gives Level 1 to 16, then replays open one level at a time',()=>{
  let p=L.progress(null);assert.deepEqual({...p},{story:0,open:0});
  for(let place=1;place<=16;place++){assert.equal(L.range(p,place),null,'locked');assert.equal(L.runLevel({mode:'story',place}),place);const w=L.win(p,{mode:'story',place});assert.equal(w.opened,place===16?17:0);p=w.progress;if(place<16)assert.deepEqual({...L.range(p,place)},{from:place,to:place})}
  assert.deepEqual({...p},{story:16,open:17});assert.deepEqual({...L.range(p,2)},{from:1,to:17});
  let w=L.win(p,{mode:'replay',place:2,level:17});assert.equal(w.opened,18);assert.equal(L.runLevel({mode:'replay',place:2,level:17}),17);
  for(const level of[1,16,18,99,NaN,'17'])assert.equal(L.win(p,{mode:'replay',place:2,level}).progress.open,17,'level '+level+' opens nothing');
  assert.equal(L.win(p,{mode:'story',place:4}).progress.open,17);p=w.progress;for(let i=0;i<500;i++)p=L.win(p,{mode:'replay',place:1+i%9,level:p.open}).progress;assert.equal(p.open,518,'no top level');
  assert.deepEqual({...L.progress({story:'x',open:-3})},{story:0,open:0});assert.deepEqual({...L.progress({story:99,open:2})},{story:16,open:17})
});
check('a level without a fight is no free ride to the top',()=>{
  const quiet=L.missions.filter(m=>m.quiet).map(m=>m.place);assert.deepEqual(quiet,[14,16]);
  for(const place of quiet){assert.deepEqual({...L.range({story:16,open:60},place)},{from:place,to:place});assert.equal(L.win({story:16,open:60},{mode:'replay',place,level:60}).opened,0);assert.equal(L.runLevel({mode:'replay',place,level:60}),place)}
  const levels=fs.readFileSync(path.join(root,'levels.js'),'utf8'),own=[...levels.matchAll(/^\s+id:\d+,name:'([^']+)'/gm)].map(m=>m[1]);assert.equal(own.length,10);assert.deepEqual(L.missions.map(m=>m.name).filter(n=>own.includes(n)),own,'same names and order as the game')
});
check('feeding lifts the same part, eats nothing for free, and cannot invent a level',()=>{
  const favorite=gun(12,'lash',4),f=L.feed(favorite,gun(15,'lash',0));assert.equal(f.ok,true);assert.equal(f.part.level,15);assert.equal(f.part.tier,4);assert.deepEqual(f.part.extras,favorite.extras);assert.equal(favorite.level,12);
  assert.equal(L.feed(favorite,gun(50,'lash',0)).to,17,'five levels at most');
  for(const[spare,why]of[[gun(12,'lash'),'not higher'],[gun(3,'lash'),'not higher'],[gun(50,'prism'),'other part'],[pod(50),'other part'],[favorite,'itself'],[null,'other part'],[{},'other part']]){const no=L.feed(favorite,spare);assert.equal(no.ok,false);assert.equal(no.why,why);assert.equal(no.part,favorite)}
  assert.equal(L.feed(Pods.make('jaw',4),L.withLevel(Pods.make('jaw',0),4)).to,4);assert.equal(L.feed(hull(3,'glass'),hull(9,'glass')).to,8);
  const random=seeded(4);let bag=Array.from({length:60},()=>gun(1+Math.floor(random()*40),'lash'));const best=Math.max(...bag.map(L.levelOf));while(bag.length>1){const a=bag.shift(),b=bag.shift(),r=L.feed(a,b);bag.push(r.ok?r.part:L.levelOf(a)>L.levelOf(b)?a:b)}assert.ok(L.levelOf(bag[0])<=best)
});
check('old parts are lifted to where the story is on the day levels start',()=>{
  const old=Guns.make('hole',4,['boom','long']);assert.equal(L.catchUp(old,{story:16}).level,16);assert.equal(L.catchUp({...old,level:1},{story:7}).level,7);assert.equal(L.catchUp({...old,level:30},{story:16,open:31}).level,30);assert.equal(L.catchUp(old,null).level,1);assert.deepEqual(L.catchUp(old,{story:16}).extras,old.extras)
});
check('three extras from a list of six, so two Exotics are rarely the same',()=>{
  const six=['a','b','c','d','e','f'].map(id=>({id})),random=seeded(9),seen=new Map();
  for(let i=0;i<6000;i++)for(const tier of[0,1,2,3,4]){const got=L.pickExtras(six,tier,random);assert.equal(got.length,Guns.tiers[tier].extras);assert.equal(new Set(got).size,got.length);if(tier===4)seen.set(got.join(''),(seen.get(got.join(''))||0)+1)}
  assert.equal(seen.size,20);assert.ok(Math.min(...seen.values())>220&&Math.max(...seen.values())<390,'all about equally likely');
  for(const list of[...Guns.guns,...Pods.pods,...Hulls.hulls].map(p=>p.extras)){const got=L.pickExtras(list,4,random);assert.equal(got.length,3);assert.ok(got.every(id=>list.some(e=>e.id===id)));if(list.length===3)assert.deepEqual(got,list.map(e=>e.id),'today every Exotic of a part is the same')}
  for(let i=0;i<200;i++){const had=L.pickExtras(six,2,random),now=L.pickExtras(six,3,random,had);assert.equal(now.length,3);assert.ok(had.every(id=>now.includes(id)),'a better color keeps what the part had')}
  assert.deepEqual(L.pickExtras(six,4,()=>.9999999,['zz','a','a']).length,3);assert.deepEqual(L.pickExtras([],4),[]);return'20 different Exotics of every part instead of 1'
});
check('the fight itself changes every five levels, three changes at most',()=>{
  for(const n of[1,16,17,19])assert.deepEqual(L.fightChanges(n).now,[]);assert.equal(L.fightChanges(17).next.level,20);
  let last='';for(let n=20;n<400;n++){const c=L.fightChanges(n),ids=c.now.map(x=>x.id);assert.ok(ids.length>=1&&ids.length<=3);assert.equal(new Set(ids).size,ids.length);assert.equal(c.isNew,n%5===0);assert.equal(ids.join()!==last,n%5===0,'level '+n);last=ids.join();assert.ok(c.next.level>n&&c.next.level<=n+5);assert.equal(L.fightChanges(c.next.level).now.at(-1).id,c.next.change.id)}
  assert.deepEqual(new Set(L.changes.map(c=>c.kind)),new Set(['group','boss','place']));for(const c of L.changes)assert.ok(c.text.length<=60&&!/[0-9%]/.test(c.text),c.text)
});

// One flight: groups of small enemies, a miniboss, more groups, the main boss.
// Enemies that live longer get more chances to hit. Hull, shots and small enemies
// use the game's own numbers, bosses are close to them. How often the made-up pilot gets hit (`danger`,
// `scenery`) was set once, so that a fair match at Level 1 is won about three
// times in four. Everything else follows from the rules.
function fly(random,parts,fight,story=false){
  const g=L.power(parts.gun,fight,story),p=L.power(parts.pod,fight,story),cost=L.hitCounter(parts.hull,fight,story),has=new Set(L.fightChanges(fight).now.map(c=>c.id));
  const beat=.16,health=1.45,danger=.001;let hp=3,shields=2,safe=0,time=0,foes=[];
  const foe=(hp,leaves=7,threat=1)=>({hp:hp*health,maxHp:hp*health,leaves,threat});
  const step=(scenery=.0008)=>{
    time+=beat;safe-=beat;const e=foes[0];
    if(e){if(random()<.55)e.hp-=L.blow(e,1,g);if(e.hp>0&&random()<.16)e.hp-=L.blow(e,1,p);if(e.hp<=0)foes.shift()}
    let risk=scenery*(has.has('storm')?1.5:1);for(const e of foes){risk+=danger*e.threat;e.leaves-=beat}foes=foes.filter(e=>e.leaves>0);
    if(safe<=0&&random()<risk){let n=cost();safe=1.2;if(shields>0&&n>0){shields--;n--}hp-=n}
    return hp>0
  };
  const groups=count=>{for(let i=0;i<count;i++){foes.push(foe(has.has('leader')?4:2),foe(1),foe(1),foe(1));if(i%3===2)foes.push(foe(5));if(has.has('hunters')&&i%5===4)foes.push(foe(4.5));for(let n=0;n<20;n++)if(!step())return false}return true};
  const boss=(hull,threat)=>{foes=[{hp:hull,maxHp:hull,leaves:1e9,threat}];if(has.has('guards'))foes.unshift(foe(5,20),foe(5,20));while(foes.some(e=>e.leaves>1e6))if(!step()||time>900)return false;return true};
  const won=groups(9)&&boss(170,3)&&(hp=Math.min(3,hp+1),groups(6+(has.has('ambush')?1:0)))&&boss(300,has.has('second')?3.6:3.2);return{won,time}
}
const odds=(parts,fight,story)=>{const random=seeded(7);let won=0;for(let i=0;i<1500;i++)if(fly(random,parts,fight,story).won)won++;return won/15},show=n=>n.toFixed(0)+'%';

check('simulation: matching gear stays a fair fight at 1, 16, 50 and 200',()=>{
  const fair=[1,16,50,200].map(n=>odds(kit(n),n));for(const n of fair)assert.ok(n>=55&&n<=90,'won '+n);assert.ok(Math.max(...fair)-Math.min(...fair)<=20,'about the same everywhere: '+fair.map(show));return'won '+fair.map(show).join(', ')
});
check('simulation: a few levels behind is hard but possible, far behind is hopeless',()=>{
  const rows=[16,50,200].map(n=>[0,1,3,5,10].map(back=>odds(kit(n-back),n)));
  for(const[even,one,three,five,ten]of rows){assert.ok(one>even*.7,'the first try at a new level is always one behind: '+one);assert.ok(three<even-10&&three>=15,'three behind '+three);assert.ok(five<three&&five>=3,'five behind '+five);assert.ok(ten<3,'ten behind '+ten)}
  assert.ok(odds(kit(55),50)>odds(kit(50),50)+4);return rows.map((r,i)=>`Level ${[16,50,200][i]}: `+r.map(show).join(' ')).join(' | ')+' (0, 1, 3, 5, 10 behind)'
});
check('simulation: bad luck with drops cannot block the story',()=>{
  const stuck=odds(kit(1),16,true),same=odds(kit(1),16);assert.ok(stuck>=20,'Level 1 parts at the last story level: '+stuck);assert.ok(same<3);return`Level 1 parts in the last story level win ${show(stuck)}, the same parts in a replay ${show(same)}`
});
check('simulation: a pilot who loves three parts can keep them while climbing',()=>{
  // Made-up drops until the game has its own: every mission has three parts of its own, one of each kind, and a win drops two of them.
  const random=seeded(12);let p=L.progress(done),wins=0,worst=0;const love={gun:16,pod:16,hull:16},keys=Object.keys(love),make={gun,pod,hull};
  while(p.open<77){
    const n=p.open,behind=n-Math.min(...Object.values(love));worst=Math.max(worst,behind);
    // Close enough: go for the next level. Otherwise fly the last beaten one again for spares.
    const climb=behind<=3,at=climb?n:n-1;if(climb)p=L.win(p,{mode:'replay',place:4,level:n}).progress;wins++;
    const skip=keys[Math.floor(random()*3)];for(const key of keys)if(key!==skip&&random()<.6)love[key]=L.levelOf(L.feed(make[key](love[key]),make[key](at)).part)
  }
  assert.ok(worst<=4,'never far behind: '+worst);assert.ok(wins/60<2.5,'wins for each new level: '+wins/60);return`${(wins/60).toFixed(1)} wins for each new level, never more than ${worst} behind`
});
check('nothing breaks at very high levels',()=>{
  for(const n of huge){for(const v of[L.strength(n),L.partStrength(gun(n)),L.power(gun(n),1),L.power(gun(1),n),L.power(gun(n),n),L.pace(hull(1),n)])assert.ok(Number.isFinite(v)&&v>0,n+': '+v);assert.equal(L.power(gun(n),n),1);assert.equal(L.feed(gun(1),gun(n)).to,6);assert.ok(L.fightChanges(n).now.length===3)}
  assert.ok(L.power(gun(1e12),1e12+3)<1);const top=L.win({story:16,open:Number.MAX_SAFE_INTEGER},{mode:'replay',place:1,level:Number.MAX_SAFE_INTEGER});assert.ok(Number.isSafeInteger(top.progress.open));
  const high=[1e6,1e12].map(n=>odds(kit(n),n));for(const n of high)assert.ok(n>=55&&n<=90);return'Level 1,000,000 is still won '+show(high[0])
});
console.log(`${passed} gear level groups passed, ${failed} failed`);process.exitCode=failed?1:0;
