'use strict';
// Silent Embassy, the story level between Long Vigil and Mission 8. Run: node tools/verify-silent-embassy.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'currentStage,startStoryLab,beginEpicRitual,epicRitualObjective,togglePodMount,checkpointLabel,addEmbassyHazard,addHusk,wakeHusk,sendFleet,sendStrings,hangHusk,habitShip,startOrder,defeatEnemy,get story(){return storyLevel},get clock(){return t},get line(){return radio.current},get wave(){return wave},get foe(){return boss},get heavies(){return epicHeavies},get stats(){return runStats},');
// The real length of every recorded line, so the talking is timed as it will be heard.
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const step=1/60;
function game(seed=1){
  const films=[],made=holder.exports.createGame({ruleset:'streamlined-v1',prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));
  return{...made,a:made.api,films,pack:made.sandbox.StarfighterEmbassy}
}
const run=(a,until,look=()=>{},max=240)=>{let n=0;while(!until()&&a.state==='playing'&&n++<max*60){a.update(step);look()}};
// Arrives the way a player does: right after Long Vigil.
const visit=seed=>{const g=game(seed);g.a.start('story');g.a.player.hp=g.a.player.maxHp=8;g.a.advanceAfterApex(8);g.a.finishVigil();return g};
const lab=(clock,seed)=>{const g=game(seed);g.a.startStoryLab(true,clock,'embassy');g.a.player.shield=0;g.a.player.hp=g.a.player.maxHp=8;return g};
const safe=a=>()=>{a.player.inv=1};
// An empty sky: only what the test puts there.
const still=a=>{const s=a.story;s.next=1e9;s.husks=[];s.strings=[];s.orders=9;s.order=null;a.stageHazards.length=a.enemies.length=a.enemyShots.length=a.shots.length=0;return s};
const finish=a=>{for(let i=0;i<4000&&a.foe;i++){if(!a.foe.ritual)a.foe.hp=Math.min(a.foe.hp,1);a.player.inv=1;a.foe.hp-=a.foe.ritual?0:1;if(a.foe.hp<=0)a.defeatEnemy(a.foe);a.update(step)}};
let passed=0,failed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};
test('each court backdrop loads once and the original art covers failed plates',()=>{
  const {a,pack,assetRequests,sandbox}=visit(),s=a.story,c=a.drawingContext;
  const paint=(art,zone)=>{
    c.trace=[];art.far({ctx:c,story:{...s,zone,now:[24,68,113][zone]},heroX:180,heroY:240},pack.stage.zones[zone]);
    const images=c.trace.filter(e=>e.op==='drawImage').map(e=>e.args[0]);c.trace=null;return images
  };
  s.art.prepare();s.art.prepare();assert.ok(s.art.ready);
  for(const [zone,name] of ['quiet','loom','court'].entries())
    assert.ok(paint(s.art,zone).some(f=>f.endsWith('/'+name+'-v323.webp')));
  assert.equal(assetRequests.filter(e=>e.endsWith('-v323.webp')).length,5);
  const Original=sandbox.Image;
  try{
    sandbox.Image=class extends Original{
      set src(file){if(file.endsWith('-v323.webp')){this.naturalWidth=0;this.onerror?.()}else super.src=file}
      get src(){return super.src}
    };
    const backup=pack.create({W:960,H:540});backup.prepare();assert.ok(backup.ready);
    for(const [zone,name] of ['fleet','strings','court'].entries())
      assert.ok(paint(backup,zone).some(f=>f.endsWith('/'+name+'.jpg')))
  }finally{sandbox.Image=Original}
});
test('Embassy relays, contact lights and the five warnings respect both display settings',()=>{
  const {a}=lab(47),s=still(a),c=a.drawingContext;
  const hazards=[
    {type:'guardmine',r:11,seed:.2,reach:52,fuse:.24,full:.7},
    {type:'reactor',r:19,fuse:1.2,full:5.4,burst:0,reach:122,flash:.04},
    {type:'swing',tip:[507,251],wide:.69,long:272},
    {type:'spark',side:1,wide:31,long:335,warn:.4,full:1.25},
    {type:'spark',side:-1,wide:31,long:335,warn:0,active:.7},
    {type:'derelict',kind:5,size:196,rot:.15}
  ].map(h=>({x:441,y:270,phase:3,...h}));
  a.hangHusk('top',736,210,3);s.strings.push({x:271,kind:'silent',y0:-10,y1:550,seed:.3,shake:.8});
  const before=()=>JSON.stringify([hazards,s.husks,s.strings]),matrix=()=>Object.values(c.getTransform()).slice(0,6);
  const baseline=matrix();
  for(const calm of [false,true])for(const clear of [false,true]){
    const initial=before();c.trace=[];
    const view={ctx:c,story:s,heroX:188,heroY:270,calm,clear};
    s.art.far(view,s.stage.zones[1]);s.art.glow(view);
    for(const h of hazards)s.art.hazard(c,h,s,a.player,{calm,clear});
    assert.deepEqual(matrix(),baseline);assert.equal(initial,before());
    assert.ok(c.trace.filter(e=>e.op==='drawImage'&&e.args[0].endsWith('relics-v323.webp')).length>=17);
    assert.equal(c.trace.filter(e=>e.op==='fillRect'&&e.args[2]===8&&e.args[3]===4).length,3);
    // Local charge effects replace projected blast radii and swing paths.
    for(const r of [52,122,272])assert.ok(!c.trace.some(e=>e.op==='arc'&&e.args[2]===r));
    c.trace=[];
    s.art.hazard(c,{...hazards[1],burst:.1},s,a.player,{calm,clear});
    assert.ok(c.trace.some(e=>e.op==='arc'&&e.args[2]===122),'The live reactor burst still reaches its full radius');
    c.trace=null
  }
});
test('rear puppet brackets close only after rear docking, without altering the firing clock',()=>{
  const {a,p,back}=guardianTrial(2,'blue',1,true),ctx=a.drawingContext;
  const bracket=()=>{
    const before=JSON.stringify(back);ctx.trace=[];a.drawEpicHeavy(back);
    const row=ctx.trace.find(e=>e.op==='lineTo'&&e.args[0]===0&&e.args[1]>25&&e.args[1]<40);
    assert.equal(before,JSON.stringify(back));
    if(row)assert.ok(ctx.trace.indexOf(row)>ctx.trace.findLastIndex(e=>e.op==='drawImage'&&e.args[0].endsWith('/hulls.webp')));
    ctx.trace=null;return row?.args[1]
  };
  assert.equal(bracket(),36);a.togglePodMount();assert.equal(bracket(),36);
  run(a,()=>p.pod.mode==='docked',safe(a),1);assert.equal(bracket(),29);
  back.rearForceOnly=false;assert.equal(bracket(),undefined)
});

test('it comes right after Long Vigil, before Mission 8, and changes no mission number',()=>{
  const {a,films,sandbox}=visit();assert.equal(a.story.stage.name,'SILENT EMBASSY');assert.equal(a.wave,8);assert.equal(a.clock,0);assert.equal(a.currentStage(),a.story.stage);assert.deepEqual(films,[]);
  assert.deepEqual([...sandbox.STARFIGHTER_STAGES.map(s=>s.id)],[1,2,3,4,5,6,7,8,9,10]);assert.equal(a.profile.checkpoint.story,'embassy');assert.equal(a.profile.checkpoint.wave,8);assert.equal(a.story.stage.zones[0].note,'NO SHIPS. NO ORDERS. ONE CHAIR.');
});
test('dead ships do nothing for as long as nobody shoots, touches or orders them',()=>{
  const {a}=lab(0,3),s=a.story;let shots=0,most=0;s.orders=9;run(a,()=>a.clock>40,()=>{a.player.inv=1;a.player.x=60;a.player.y=267;a.stageHazards.length=0;shots+=a.enemyShots.length;most=Math.max(most,s.husks.length);for(const h of s.husks)if(Math.abs(h.y-267)<70&&h.x<150)h.dead=true});
  assert.equal(shots,0);assert.equal(a.enemies.length,0);assert.ok(most>=10,'A crowd of '+most);assert.equal(s.answers,0);
});
test('a dead ship answers a shot once, warns first, and then stays dark',()=>{
  const {a}=lab(12),s=still(a),p=a.player;p.x=200;p.y=270;const h=a.addHusk(0,620,270,{speed:0,hp:99});let warned=0,fired=[];
  a.shots.push({x:600,y:270,vx:500,vy:0,r:4,d:1,life:1,pierce:0});
  run(a,()=>false,()=>{p.inv=1;p.y=270;s.next=1e9;a.stageHazards.length=0;if(h.fuse>0)warned+=step;for(const q of a.enemyShots)if(!fired.includes(q))fired.push(q)},3);
  assert.ok(warned>.6,'Warned for '+warned.toFixed(2));assert.equal(fired.length,1);assert.equal(h.state,'spent');assert.ok(Math.abs(fired[0].vy)<30,'Aimed at where she was');
  a.shots.push({x:600,y:270,vx:500,vy:0,r:4,d:1,life:1,pierce:0});a.enemyShots.length=0;run(a,()=>false,()=>{p.inv=1;s.next=1e9;assert.equal(a.enemyShots.length,0)},2);assert.equal(h.state,'spent');
});
test('breaking a small one in time means no answer, and a big hull is cover that cannot be destroyed',()=>{
  const {a}=lab(12),s=still(a);const small=a.addHusk(1,600,120,{speed:0});a.shots.push({x:590,y:120,vx:500,vy:0,r:4,d:50,life:1,pierce:0});run(a,()=>false,()=>{a.player.inv=1;s.next=1e9;assert.equal(a.enemyShots.length,0)},1.5);assert.ok(small.dead);
  const big=a.addHusk(3,520,270,{speed:0,size:200});big.state='spent';a.player.x=200;a.player.y=270;a.player.inv=0;const hull=a.player.hp;
  for(let i=0;i<20;i++)a.enemyShots.push({x:760+i*12,y:270,vx:-300,vy:0,r:5,damage:1});for(let i=0;i<20;i++)a.shots.push({x:300+i*3,y:270,vx:500,vy:0,r:4,d:50,life:1,pierce:0});
  run(a,()=>false,()=>{s.next=1e9;a.stageHazards.length=0},2.4);assert.equal(a.player.hp,hull,'It stopped every shot');assert.ok(!big.dead);assert.equal(a.enemyShots.length,0);
});
test('the last order is announced, and between the rows nothing hits you',()=>{
  for(const seed of [2,5,9]){
    const {a}=lab(18,seed),s=a.story;let warned=0,answered=0,hull=8;a.player.hp=8;s.now=18;s.row=6;
    run(a,()=>s.zone===1,()=>{a.stageHazards.length=0;a.player.x=190;a.player.y=267;for(const h of s.husks)if(h.big||Math.abs(h.rot)>.05||Math.abs(h.y-267)<50)h.dead=true;if(s.order?.warn>0)warned+=step;answered=s.answers;hull=a.player.hp;a.player.inv=0},40);
    assert.ok(warned>3.5&&warned<4.5,'Two warnings of two seconds: '+warned.toFixed(1));assert.ok(answered>12,'Only '+answered+' answered');assert.equal(hull,8,'seed '+seed)
  }
});
test('silent strings play a note, pink strings wake the ship on them, and three shots cut one loose',()=>{
  const {a}=lab(60),s=still(a),p=a.player;p.x=300;p.y=300;s.strings.push({kind:'silent',side:'top',x:340,y0:-10,y1:550,note:2,shake:0,hp:9,seed:1,ship:null});
  const hold=()=>{p.inv=1;s.next=1e9;s.orders=9;a.stageHazards.length=0;a.enemies.length=0};run(a,()=>!s.strings.length,hold,8);assert.equal(s.notes,1);assert.equal(a.enemyShots.length,0);assert.equal(s.answers,0);
  a.hangHusk('top',340,420,3);const ship=s.strings[0].ship;p.x=300;p.y=200;run(a,()=>ship.state==='spent',hold,4);assert.equal(s.answers,1);assert.equal(a.enemyShots.length,3,'It answers with three');
  still(a);a.hangHusk('top',700,300,3);const cut=s.strings[0];p.x=100;p.y=500;for(let i=0;i<3;i++){a.shots.push({x:cut.x-14,px:cut.x-20,y:80,vx:600,vy:0,r:4,d:1,life:1,pierce:0});run(a,()=>false,hold,.15)}
  assert.ok(cut.dead,'The string is cut');assert.ok(cut.ship.falls>0);const from=cut.ship.y;run(a,()=>false,hold,.6);assert.ok(cut.ship.y>from+30||cut.ship.dead,'Its ship falls away');
});
test('the ones that never stopped fire on a beat, at nobody',()=>{
  const {a}=lab(60),s=still(a),p=a.player;for(let i=0;i<5;i++)a.habitShip('wing',560+i*62,200,{kind:'march',beat:0,every:2.1});p.x=200;p.y=460;const seen=new Set();let told=0;
  run(a,()=>false,()=>{p.inv=1;s.next=1e9;a.stageHazards.length=0;if(a.enemies[0]?.fireAnim>0)told+=step;for(const q of a.enemyShots)if(!seen.has(q)){seen.add(q);assert.ok(Math.abs(q.vy)<1,'Straight ahead, not at her')}},2.4);
  assert.ok(seen.size>=4);assert.ok(told>.4,'It shows before it fires');
});
test('every danger shows itself first and leaves a way past',()=>{
  const {a}=lab(12),pick=kind=>{a.stageHazards.length=0;assert.ok(a.addEmbassyHazard(kind,kind),kind);return[...a.stageHazards]};
  for(let i=0;i<25;i++){
    a.player.y=60+i*17;const [d]=pick('derelict');assert.ok(d.x>=1000&&(d.x-a.player.x)/d.speed>3);const [r]=pick('reactor');assert.ok(r.full>3&&r.reach<140&&r.y>=120&&r.y<=420);
    const mines=pick('guard'),top=mines.filter((m,k)=>k%2===0),low=mines.filter((m,k)=>k%2);assert.equal(mines.length,14);top.forEach((m,k)=>assert.ok(low[k].y-m.y>=150,'A lane down the middle'));assert.ok(mines.every(m=>m.full>=.6&&m.x>=1000));
    const [w]=pick('swing');assert.ok(w.long<=300&&-20+w.long<300,'The lower half stays free');const sparks=pick('spark');assert.equal(sparks.length,3);assert.ok(sparks.every(q=>q.warn>=1.2&&q.long<360));assert.notEqual(sparks[0].side,sparks[1].side)
  }
  const D=game().sandbox.StarfighterCombatLoss;for(const [type,label] of [['husk','DEAD SHIP'],['derelict','DRIFTING CRUISER'],['reactor','DYING REACTOR'],['guardmine','HONOR GUARD MINE'],['swing','LOOSE CABLE'],['spark','SPARKS FROM A CUT END']])assert.equal(D.describe({kind:'hazard',hazardType:type}).label,label);
});
test('the random dangers differ from flight to flight, and none starts just before the order',()=>{
  const orders=new Set(),kinds=new Set();for(const seed of [1,2,3,4,5,6]){const {a}=lab(0,seed),seen=[],known=new Set();let early=0;run(a,()=>a.story.zone===2,()=>{a.player.inv=1;const next=a.story.orders===0?21:a.story.orders===1&&a.clock<47?32.5:a.story.orders===1?80:1e9;for(const h of a.stageHazards)if(!known.has(h)){known.add(h);if(h.type!==seen.at(-1)){seen.push(h.type);kinds.add(h.type)}if(next-a.clock<3.2)early++}},130);orders.add(seen.join());assert.equal(early,0)}
  assert.ok(orders.size>=4,[...orders].join(' | '));for(const kind of ['derelict','reactor','guardmine','swing','spark'])assert.ok(kinds.has(kind),kind);
});
test('she turns to face Kira, says her piece, and only then starts to shoot',()=>{
  const {a}=lab(108),said=[];let quiet=0;run(a,()=>a.foe,()=>{quiet+=step;const c=a.line;if(c&&c.voice!==said.at(-1))said.push(c.voice);assert.equal(a.enemyShots.length,0);assert.equal(a.enemies.length,0)},30);
  assert.deepEqual(said,['S.43','S.44']);assert.equal(a.foe.epicId,0);assert.equal(a.player.hp,8);assert.ok(quiet>8&&quiet<20,quiet.toFixed(1));assert.ok(Math.abs(a.foe.x-794)<20&&Math.abs(a.foe.y-270)<20,'She fights from where she hung');
  run(a,()=>a.line?.voice==='S.48',()=>{a.player.inv=1;const c=a.line;if(c&&c.voice!==said.at(-1))said.push(c.voice)},40);assert.deepEqual(said.slice(2),['S.45','S.46','S.47','S.48']);
  let turns=0,was=null;run(a,()=>turns>=3,()=>{a.player.inv=1;if(a.story.gesture&&a.story.gesture!==was){was=a.story.gesture;turns++}},30);assert.ok(turns>=3,'Her light goes out over them');assert.equal(a.enemies.length,0,'Nobody answers it');
});
// Exercise the real shot and pod mount loop, not a forced guardian kill.
function guardianTrial(phase,color,level=1,deployed=false,pod=true){
  const {a}=lab(108),p=a.player;run(a,()=>a.foe,safe(a),30);
  const b=a.foe;b.phase=phase;b.hp=b.max*(1-phase*.25);b.intro=0;b.buildScale=1.45;
  p.x=500;p.y=270;p.inv=99;p.gun=3;p.damage=1;p.critChance=0;p.bits=0;p.missileLevel=0;
  Object.assign(p,{laserColor:color,laserLevel:pod?level:0,podDamage:1,rearForce:1,redForce:1,blueForce:1,blueVelocity:1,yellowForce:1,yellowGuidance:1,forceFireTimer:0,forcePendingCharge:0});
  Object.assign(p.pod,{owned:pod,mode:deployed?'deployed':'docked',dockSide:'front',returnSide:'front',x:p.x+(deployed?205:50),y:p.y});
  a.beginEpicRitual(b);return{a,p,b,back:a.heavies.find(h=>h.side==='rear')};
}
for(const phase of [2,3])for(const color of ['red','blue','yellow']){
  test(`Embassy ritual ${phase}: level-one ${color} rear Force clears with time to spare`,()=>{
    const {a,p,b,back}=guardianTrial(phase,color,1,true);
    const hp=back.hp;a.shots.push({x:back.x,y:back.y,vx:0,vy:0,r:3,d:500});a.update(step);assert.equal(back.hp,hp);
    assert.match(a.epicRitualObjective(b),/FLIP/);a.togglePodMount();assert.equal(p.pod.mode,'returning');
    let waiting=0;while(p.pod.mode!=='docked'&&waiting<1){a.update(step);waiting+=step}
    assert.equal(p.pod.mode,'docked');assert.equal(p.pod.dockSide,'rear');assert.ok(waiting<.4,`one FLIP re-docks in ${waiting.toFixed(2)}s`);
    let time=0,next=0;while(b.ritual?.result===null&&time<30){p.inv=99;p.y=270;if(time>=next){a.releaseCharge();next+=.36}a.update(step);time+=step}
    assert.equal(b.ritual.result,true);assert.ok(b.ritual.timer>1);
    console.log(`  ${color} phase ${phase}: docked in ${waiting.toFixed(2)}s, cleared in ${(b.ritual.max-b.ritual.timer).toFixed(2)}s of ${b.ritual.max}s`);
    run(a,()=>!b.ritual,safe(a),2);assert.equal(b.toxinProtected,true);
  });
}
test('Embassy rear guardian can be cleared by a pilot without a Force laser',()=>{
  const {a,p,b,back}=guardianTrial(2,'red',1,false,false);assert.equal(back.rearForceOnly,false);p.x=back.x-90;
  let time=0,next=0;while(b.ritual?.result===null&&time<20){p.inv=99;if(time>=next){a.releaseCharge();next+=.3}a.update(step);time+=step}assert.equal(b.ritual.result,true)
});
test('when it stops, the wreck opens, nobody speaks over it, and the film follows before Mission 8',()=>{
  const {a,films}=visit(4);run(a,()=>a.story.zone===2,safe(a),130);assert.equal(a.profile.checkpoint.stageClock,108);run(a,()=>a.foe,safe(a),30);const epics=a.stats.epicBosses;let said=0,time=0,lit=0;
  finish(a);run(a,()=>a.story.step==='after',safe(a),12);assert.equal(a.stats.epicBosses,epics+1);assert.deepEqual(films,[]);
  run(a,()=>!a.story,()=>{time+=step;a.player.inv=1;if(a.line)said++;if(a.story){lit=Math.max(lit,a.story.beam);assert.equal(a.enemies.length,0);assert.equal(a.enemyShots.length,0)}},30);
  assert.equal(said,0);assert.equal(lit,1,'Her light finds the chair');assert.ok(time>6&&time<11,time.toFixed(1));
  assert.equal(a.story,null);assert.equal(a.currentStage().id,8);assert.equal(a.wave,8);assert.equal(a.clock,0);assert.deepEqual(films,[8]);assert.equal(a.profile.checkpoint.story,undefined);assert.equal(a.profile.checkpoint.wave,8);
});
test('the film is the whole talk with the Ambassador, line 50 to line 63, and it ends at Kite Station',()=>{
  const {chapters}=require(path.join(root,'assets/story/scenes.js')),film=chapters.find(c=>c.before===8);assert.equal(film.title,'Keep Recording');
  assert.deepEqual(film.shots.map(s=>s.voice).filter(Boolean),[50,51,52,53,54,55,56,57,58,59,60,61,62,63].map(n=>'S.'+n));
  const quiet=film.shots.filter(s=>!s.voice);assert.deepEqual(quiet.map(s=>s.art),['hand','asking']);assert.equal(film.shots.at(-1),quiet[1]);assert.ok(!film.shots.some(s=>s.action));
  const total=film.shots.reduce((sum,s)=>sum+s.seconds,0);assert.ok(total>60&&total<80,total.toFixed(1));
});
test('Dev Lab shows the film too, because it is the end of the level',()=>{
  const {a,films}=lab(108);run(a,()=>a.foe,safe(a),30);finish(a);run(a,()=>a.story?.step==='after',safe(a),12);assert.deepEqual(films,[]);run(a,()=>!a.story,safe(a),30);assert.equal(a.state,'bosslab');assert.deepEqual(films,[8]);
});
test('both later places are checkpoints, and they load back there',()=>{
  const {a}=visit(6);for(const [zone,clock,label] of [[1,47,/SILENT EMBASSY · THE CUT STRINGS/],[2,108,/SILENT EMBASSY · THE EMPTY COURT/]]){
    run(a,()=>a.story.zone===zone,safe(a),130);const saved=JSON.parse(JSON.stringify(a.profile.checkpoint));assert.equal(saved.story,'embassy');assert.equal(saved.stageClock,clock);assert.ok(a.validateRunCheckpoint(saved));assert.match(a.checkpointLabel(saved),label);assert.doesNotMatch(a.checkpointLabel(saved),/116/);
    for(const change of [{story:'other'},{wave:10},{mode:'rush'}])assert.equal(a.validateRunCheckpoint({...saved,...change}),null,JSON.stringify(change));
    a.loadGame();assert.equal(a.story.stage.story,'embassy');assert.equal(a.story.zone,zone)
  }
});
test('the Dev Lab can start it, skip through it and come back, without touching a save',()=>{
  const {a}=game();a.startStoryLab(false,0,'embassy');const before=JSON.stringify(a.profile.checkpoint);
  for(let i=0;i<60&&a.story;i++){if(a.foe)finish(a);else a.skipBossLabSegment();run(a,()=>false,safe(a),1.2)}
  assert.ok(!a.story,'It ends');assert.equal(a.state,'bosslab');assert.equal(JSON.stringify(a.profile.checkpoint),before);
});
test('its inside number is never written, and its pictures and script are shipped',()=>{
  const {a,sandbox,pack}=visit();a.pause();assert.doesNotMatch(sandbox.document.querySelector('#pause-sector').textContent,/116/);assert.match(sandbox.document.querySelector('#pause-sector').textContent,/ 10 /);
  for(const zone of pack.stage.zones)assert.ok(zone.note.length<=48,zone.note);assert.equal(pack.calls.length,8);assert.ok(!pack.calls.some(c=>/knock|tap/i.test(c.line)),'Nobody may mention the knocking yet');
  for(const f of ['fleet.jpg','rows.webp','strings.jpg','cables.webp','court.jpg','court-lit.jpg','hulls.webp','machine.webp','seat.webp','open.webp'])assert.ok(fs.statSync(path.join(root,'assets/story/embassy',f)).size>15000,f);
  const html=read('index.html');assert.ok(html.indexOf('silent-embassy.js')>0&&html.indexOf('silent-embassy.js')<html.indexOf('"game.js'));assert.match(read('tools/build-windows-playtest.py'),/'silent-embassy\.js'/);
});
console.log(`${passed}/${passed+failed} Silent Embassy checks passed`);process.exitCode=failed?1:0;
