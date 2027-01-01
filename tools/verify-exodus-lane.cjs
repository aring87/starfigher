'use strict';
// Exodus Lane, the first level of a new story run. Run: node tools/verify-exodus-lane.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'currentStage,startStoryLab,checkpointLabel,addExodusHazard,addRider,sendShip,sendBus,addPod,startReach,defeatEnemy,get story(){return storyLevel},get clock(){return t},get line(){return radio.current},get wave(){return wave},get foe(){return boss},get stats(){return runStats},get points(){return score},');
// The real length of every recorded line, so the talking is timed as it will be heard.
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const step=1/60;
function game(seed=1){
  const films=[],made=holder.exports.createGame({ruleset:'streamlined-v1',exodus:true,prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));
  return{...made,a:made.api,films,pack:made.sandbox.StarfighterExodus}
}
const run=(a,until,look=()=>{},max=240)=>{let n=0;while(!until()&&a.state==='playing'&&n++<max*60){a.update(step);look()}};
const visit=seed=>{const g=game(seed);g.a.start('story');return g};
const lab=(clock,seed)=>{const g=game(seed);g.a.startStoryLab(true,clock,'exodus');g.a.player.shield=0;g.a.player.hp=g.a.player.maxHp=8;return g};
const safe=a=>()=>{a.player.inv=1};
// An empty sky: only what the test puts there.
const still=a=>{const s=a.story;s.act=99;s.ships=[];s.wall=null;s.pods=[];s.buses=[];a.stageHazards.length=a.enemies.length=a.enemyShots.length=a.shots.length=0;return s};
const flee=a=>{run(a,()=>a.foe,safe(a),40);run(a,()=>a.foe?.intro<=0,safe(a),6);a.foe.hp=a.foe.max*.49;run(a,()=>a.story?.step==='after',safe(a),12)};
let passed=0,failed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};

test('the evacuation art loads and Redlash draws finite geometry from the first frame',()=>{
  const loads=new Set(),seen=new Set(),noop=()=>{};
  const ctx=new Proxy({
    createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),
    drawImage(image,...args){if(image.src)seen.add(image.src);assert.ok(args.every(Number.isFinite))}
  },{get:(obj,k)=>obj[k]??((...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),String(k))})});
  const window={document:{createElement:()=>({getContext:()=>ctx})},
    Image:class{set src(p){loads.add(p);this.path=p;this.complete=true;this.naturalWidth=960;this.naturalHeight=540}get src(){return this.path}}};
  vm.runInNewContext(read('exodus-lane.js'),{window});
  const pack=window.StarfighterExodus,art=pack.create({W:960,H:540});
  art.prepare();assert.ok(art.ready);assert.ok(loads.has(pack.stage.art));
  const count=loads.size;
  for(const calm of [false,true])for(const [zone,now] of [[0,6],[1,57],[2,106]]){
    const story={now,zone,ships:[],pods:[],buses:[],notes:[],buoys:[],ring:132},view={ctx,story,calm,clear:calm,heroX:180,heroY:260};
    if(!zone){story.wall={x:210,near:.6};story.ships=['ferry','bus','hauler','tanker'].map(kind=>({x:610,y:150,kind,seed:2,left:1}))}
    if(zone===1){story.pods=[{state:'held',x:110,y:260,seed:1}];story.buses=[{x:595,goal:595,y:104,high:true,stay:4,seed:1}]}
    if(zone===2){story.mercy={x:176,y:296,light:.3};story.buoys=[{x:210,y:432,on:0}]}
    art.far(view,pack.stage.zones[zone]);
    for(const u of [0,.01,.43,1]){
      if(zone===2)story.reach={mode:u===1?'hold':'go',x0:680,y0:272,x1:250,y1:296,cx:445,cy:460,bend:176,u,hp:4,max:6};
      art.glow(view)
    }
  }
  for(const calm of [false,true])for(const burst of [0,.4,.23,.01]){
    art.hazard(ctx,{type:'drum',x:400,y:200,rot:.9,full:.75,fuse:.23,flash:0,burst,reach:98},{now:4},{},{calm,clear:calm});
  }
  assert.ok(seen.has('assets/story/exodus/propellant.png'));
  assert.equal(loads.size,count,'no unprepared art during flight');
  for(const name of loads)assert.ok(fs.statSync(path.join(root,name)).size>800,name);
  for(const name of loads)if(name.endsWith('-v314.webp'))assert.ok(seen.has(name),name);
});

test('a new story run starts here, and no mission changes its number',()=>{
  const {a,sandbox}=visit();assert.equal(a.story.stage.name,'EXODUS LANE');assert.equal(a.wave,1);assert.equal(a.clock,0);assert.equal(a.currentStage(),a.story.stage);
  assert.deepEqual([...sandbox.STARFIGHTER_STAGES.map(s=>s.id)],[1,2,3,4,5,6,7,8,9,10]);assert.equal(a.profile.checkpoint.story,'exodus');assert.equal(a.profile.checkpoint.wave,1);assert.equal(a.story.stage.zones[0].note,'EVERYONE ELSE IS GOING THE OTHER WAY.');
  const rush=game().a;rush.start('rush');assert.equal(rush.story,null);const mission=game().a;mission.startLevelLab(0,true);assert.equal(mission.story,null);assert.equal(mission.currentStage().id,1);
});
test('shooting everything off a ship saves it, and the first one leaves a shield behind',()=>{
  const {a}=lab(0),s=still(a);a.sendShip('ferry',.4,2,60);const ship=s.ships[0],riders=a.enemies.filter(e=>e.rider);assert.equal(riders.length,2);run(a,()=>ship.x<700,()=>{a.player.inv=1;a.player.y=500;a.stageHazards.length=0},12);
  for(const e of riders)assert.ok(Math.hypot(e.x-ship.x,e.y-ship.y)<180,'It rides along');const before=a.points,shields=a.pickups.filter(p=>p.type==='shield').length;
  riders[0].hp=0;run(a,()=>false,safe(a),.1);assert.equal(s.thanked,0);riders[1].hp=0;run(a,()=>false,safe(a),.1);assert.equal(s.thanked,1);assert.ok(a.points>=before+250);assert.equal(a.pickups.filter(p=>p.type==='shield').length,shields+1);
  const speed=ship.speed;run(a,()=>false,safe(a),1);assert.ok(ship.speed>speed,'It gets away');
});
test('a ship that nobody helps still leaves, and it costs nothing',()=>{
  const {a}=lab(0),s=still(a);a.sendShip('hauler',.6,2,200);const points=a.points;run(a,()=>!s.ships.length,()=>{a.player.inv=1;a.player.x=60;a.player.y=40;a.stageHazards.length=0;a.enemyShots.length=0},14);assert.equal(s.ships.length,0);assert.equal(s.thanked,0);assert.ok(a.points>=points&&a.points<points+200,'No reward, no fine');run(a,()=>false,safe(a),.2);assert.equal(a.enemies.filter(e=>!e.dead).length,0,'Its riders went with it');
});
test('riders show their shots first, and the shots are slow',()=>{
  const {a}=lab(0),s=still(a);a.sendShip('bus',.5,1,20);a.story.ships[0].x=700;const seen=new Set();let told=0;
  run(a,()=>seen.size>=2,()=>{a.player.inv=1;a.player.x=150;a.player.y=300;a.stageHazards.length=0;if(a.enemies.some(e=>e.fireAnim>0))told+=step;for(const q of a.enemyShots)if(!seen.has(q)){seen.add(q);assert.ok(Math.hypot(q.vx,q.vy)<200)}},12);assert.ok(seen.size>=2);assert.ok(told>=.9,'Told for '+told.toFixed(2));
});
test('lifepods follow her like a string, a hit lets them go, and they can be picked up again',()=>{
  const {a}=lab(50),s=still(a),p=a.player;a.addPod(4);const calm=()=>{a.stageHazards.length=a.enemies.length=a.enemyShots.length=0};
  const gather=()=>{for(const q of s.pods){run(a,()=>q.state==='held',()=>{p.inv=1;p.x=q.x;p.y=q.y;calm()},6);assert.equal(q.state,'held')}};gather();
  p.x=400;p.y=270;run(a,()=>false,()=>{p.inv=1;calm()},2);for(const q of s.pods)assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<150,'It keeps up');
  p.shield=0;p.hp-=1;run(a,()=>false,calm,.1);assert.equal(s.pods.filter(q=>q.state==='drift').length,4);run(a,()=>false,()=>{p.inv=1;p.x=60;p.y=60;calm()},3);for(const q of s.pods)assert.ok(q.x>30&&q.x<960&&q.y>30&&q.y<510,'It stays in reach');gather();assert.equal(s.pods.length,4,'None is ever lost');
});
test('tow spacing survives a turn at the edge and a drop resets the pickup size',()=>{
  const {a}=lab(53),s=still(a),p=a.player;
  p.x=402;p.y=241;
  a.addPod(4);
  const [sx,sy]=s.art.ferryGap(s.now,p.y,a.settings.reducedMotion);
  for(const pod of s.pods){
    assert.ok(Math.abs(pod.x-sx)<=14&&Math.abs(pod.y-sy)<=14,'Launch follows the moving fracture without a draw');
    Object.assign(pod,{x:p.x,y:p.y,wait:0,vx:0,vy:0})
  }
  const move=()=>{p.inv=1;a.stageHazards.length=a.enemies.length=a.enemyShots.length=0};
  const check=()=>{
    let prev=p;
    for(const pod of s.pods){
      assert.equal(pod.state,'held');
      assert.ok(Math.hypot(pod.x-prev.x,pod.y-prev.y)>=(prev===p?53:22));
      assert.ok(pod.x>0&&pod.y>0&&pod.y<540&&pod.link===1);prev=pod
    }
  };
  run(a,()=>false,move,1);check();
  p.x=40;run(a,()=>false,move,1);check();
  p.shield=0;p.hp--;run(a,()=>false,move,.4);
  assert.ok(s.pods.every(pod=>pod.state==='drift'&&!pod.link))
});
test('a shuttle takes the pods she leads to it, and the last one takes everybody else',()=>{
  const {a}=lab(50),s=still(a),p=a.player;a.addPod(3);const calm=()=>{a.stageHazards.length=a.enemies.length=a.enemyShots.length=0;p.inv=1};for(const q of s.pods)run(a,()=>q.state==='held',()=>{p.x=q.x;p.y=q.y;calm()},6);
  a.sendBus();const bus=s.buses[0];run(a,()=>s.home===3,()=>{p.x=Math.min(700,bus.x-40);p.y=bus.y+(bus.high?70:-70);calm()},14);assert.equal(s.home,3);assert.equal(s.carried,3);
  const idle=lab(46,3).a;run(idle,()=>idle.story.zone===2,()=>{idle.player.inv=1;idle.player.x=60;idle.player.y=500},60);assert.equal(idle.story.home,12,'Nobody is left behind');assert.ok(idle.story.carried<12);
});
test('every danger shows itself first and leaves a way past',()=>{
  const {a}=lab(12),pick=kind=>{a.stageHazards.length=0;assert.ok(a.addExodusHazard(kind,kind),kind);return[...a.stageHazards]};
  for(let i=0;i<25;i++){
    a.player.x=190;a.player.y=60+i*17;const [d]=pick('dart');assert.ok(d.warn>=1.2&&d.x>=1000);assert.ok(d.y>=70&&d.y<=470);
    const boxes=pick('box').sort((m,n)=>m.y-n.y);assert.ok(boxes.every(b=>b.x>=1000));let gap=boxes[0].y;for(let k=1;k<boxes.length;k++)gap=Math.max(gap,boxes[k].y-boxes[k-1].y);assert.ok(gap>=190,'Gap '+gap.toFixed(0));
    const [w]=pick('wash');assert.ok(w.warn>=1.2);const [f]=pick('fuel');assert.ok(f.warn>=1.2&&!f.armed);assert.ok(f.drops.every(o=>o.y>60&&o.y<480));
    const drums=pick('drum');assert.equal(drums.length,2);assert.ok(drums.every(q=>q.full>=.6&&q.reach<120&&q.y>40&&q.y<500));assert.ok(Math.abs(drums[0].y-drums[1].y)>=150)
  }
  const D=game().sandbox.StarfighterCombatLoss;for(const [type,label] of [['dart','PANICKED SHUTTLE'],['box','LOST CARGO'],['fuel','BURNING FUEL'],['drum','LOOSE FUEL DRUM'],['arm','REDLASH REACHED OUT']])assert.equal(D.describe({kind:'hazard',hazardType:type}).label,label);
});
test('a big ship only pushes her, and never costs hull',()=>{
  const {a}=lab(12),s=still(a),p=a.player;p.x=300;p.y=270;p.inv=0;const hull=p.hp;assert.ok(a.addExodusHazard('wash','wash'));let far=300;run(a,()=>!a.stageHazards.some(h=>h.type==='wash'),()=>{a.enemies.length=a.enemyShots.length=0;for(const h of a.stageHazards)if(h.type!=='wash')h.dead=true;p.inv=0;far=Math.max(far,p.x)},16);assert.equal(p.hp,hull);assert.ok(far>330,'Pushed to '+far.toFixed(0));assert.ok(p.x<940);
});
test('the random dangers differ from flight to flight, and only where they belong',()=>{
  const orders=new Set(),kinds=new Set();for(const seed of [1,2,3,4,5,6]){const {a}=lab(0,seed),seen=[],known=new Set();run(a,()=>a.story.zone===2,()=>{a.player.inv=1;for(const h of a.stageHazards)if(!known.has(h)){known.add(h);kinds.add(h.type);assert.ok(a.story.zone||!['fuel','drum'].includes(h.type));if(h.type!==seen.at(-1))seen.push(h.type)}},120);orders.add(seen.join())}
  assert.ok(orders.size>=4,[...orders].join(' | '));for(const kind of ['dart','box','wash','fuel','drum'])assert.ok(kinds.has(kind),kind);
});
test('at the back of the line the lamps go out first, and nothing shoots until Kira has seen it',()=>{
  const {a}=lab(96),said=[];let quiet=0;assert.ok(a.story.buoys.every(b=>b.on));run(a,()=>a.foe,()=>{quiet+=step;const c=a.line;if(c&&c.voice!==said.at(-1))said.push(c.voice);assert.equal(a.enemyShots.length,0);assert.equal(a.enemies.length,0)},40);
  assert.deepEqual(said,['E.2','E.3']);assert.ok(a.story.buoys.every(b=>!b.on));assert.ok(quiet>6&&quiet<18,quiet.toFixed(1));assert.equal(a.player.hp,8);
});
test('Redlash reaches for the hospital ship: it warns, it can be shot, and it can never end the run',()=>{
  const {a}=lab(96),s=a.story;run(a,()=>a.foe,safe(a),40);run(a,()=>s.reach,()=>{a.player.inv=1;a.foe.hp=a.foe.max},14);let aimed=0;run(a,()=>s.reach.mode!=='aim',()=>{aimed+=step;a.player.inv=1},4);assert.ok(aimed>=1.1,'Shown for '+aimed.toFixed(2));
  run(a,()=>s.reach.mode==='hold',safe(a),3);assert.equal(s.reach.mode,'hold');run(a,()=>false,()=>{a.player.inv=1;a.player.x=60;a.player.y=510;a.shots.length=0},20);assert.equal(a.state,'playing');assert.ok(s.mercy.x>100&&s.mercy.x<360);assert.ok(s.mercy.light>0);
  const hp=a.foe.hp,[x,y]=s.art.armAt(s.reach,.5);a.shots.push({x,y,vx:0,vy:0,r:5,d:50,life:1,pierce:0});a.update(step);assert.equal(s.reach,null);assert.ok(a.foe.hp<hp,'It hurts Redlash too');
});
test('Redlash gets away hurt, the ship blinks, everything is said, and Mission 1 begins with a full hull',()=>{
  const {a,films}=visit(4);run(a,()=>a.story.zone===2,safe(a),110);assert.equal(a.profile.checkpoint.stageClock,96);const bosses=a.stats.bosses,said=[];flee(a);assert.equal(a.story.step,'after');assert.equal(a.foe,null);assert.equal(a.stats.bosses,bosses,'It is not beaten yet');
  let blinked=false;run(a,()=>!a.story,()=>{a.player.inv=1;a.player.x=220;const c=a.line;if(c&&c.voice!==said.at(-1))said.push(c.voice);if(a.story){blinked=blinked||a.story.mercy.thanks!==undefined;assert.equal(a.enemyShots.length,0)}},60);
  assert.ok(blinked);assert.deepEqual(said,['E.4','E.5']);assert.equal(a.story,null);assert.equal(a.currentStage().id,1);assert.equal(a.wave,1);assert.ok(a.clock<.1);assert.equal(a.player.hp,a.player.maxHp);assert.equal(a.profile.checkpoint.story,undefined);assert.equal(a.profile.checkpoint.wave,1);assert.deepEqual(films,[]);
});
test('it hands out no crystals, so the first one is still found in Mission 1',()=>{
  const {a}=visit(7),kinds=new Set();a.player.damage=30;run(a,()=>a.story.zone===2,()=>{a.player.inv=1;for(const e of a.enemies)if(e.x<800)e.hp=0;for(const p of a.pickups)kinds.add(p.type)},110);assert.deepEqual([...kinds],['shield']);assert.equal(a.player.laserLevel,0);assert.ok(a.story.thanked===0||a.story.zone===2);
});
test('nobody can leave before she has answered, but then flying right is enough',()=>{
  const {a}=lab(96);flee(a);let last='',time=0;run(a,()=>!a.story,()=>{time+=step;if(a.line)last=a.line.voice;a.player.inv=1;a.player.x=920},60);assert.equal(last,'E.5');assert.ok(time>6&&time<26,time.toFixed(1));assert.equal(a.state,'bosslab');
});
test('both later places are checkpoints, and they load back there',()=>{
  const {a}=visit(6);for(const [zone,clock,label] of [[1,46,/EXODUS LANE · THE BROKEN FERRY/],[2,96,/EXODUS LANE · THE BACK OF THE LINE/]]){
    run(a,()=>a.story.zone===zone,safe(a),130);const saved=JSON.parse(JSON.stringify(a.profile.checkpoint));assert.equal(saved.story,'exodus');assert.equal(saved.stageClock,clock);assert.ok(a.validateRunCheckpoint(saved));assert.match(a.checkpointLabel(saved),label);
    for(const change of [{story:'other'},{wave:8},{mode:'rush'}])assert.equal(a.validateRunCheckpoint({...saved,...change}),null,JSON.stringify(change));
    a.loadGame();assert.equal(a.story.stage.story,'exodus');assert.equal(a.story.zone,zone)
  }
  const old=JSON.parse(JSON.stringify(a.profile.checkpoint));delete old.story;old.stageClock=0;assert.ok(a.validateRunCheckpoint(old),'A save inside Mission 1 still loads');a.profile.checkpoint=old;a.loadGame();assert.equal(a.story,null);assert.equal(a.currentStage().id,1);
});
test('the Dev Lab can start it, skip through it and come back, without touching a save',()=>{
  const {a}=game();a.startStoryLab(false,0,'exodus');const before=JSON.stringify(a.profile.checkpoint);
  for(let i=0;i<60&&a.story;i++){if(a.foe&&a.foe.leaving===undefined)a.foe.hp=Math.min(a.foe.hp,a.foe.max*.49);else if(!a.foe)a.skipBossLabSegment();run(a,()=>false,safe(a),1.2)}
  assert.ok(!a.story,'It ends');assert.equal(a.state,'bosslab');assert.equal(JSON.stringify(a.profile.checkpoint),before);
});
test('its inside number is never written, and its pictures and script are shipped',()=>{
  const {a,sandbox,pack}=visit();a.pause();assert.doesNotMatch(sandbox.document.querySelector('#pause-sector').textContent,/117/);assert.match(sandbox.document.querySelector('#pause-sector').textContent,/ 01 /);
  for(const zone of pack.stage.zones)assert.ok(zone.note.length<=48,zone.note);assert.equal(pack.calls.length,5);
  for(const f of ['lane.jpg','storm.jpg','dark.jpg','far.webp','near.webp','wall.webp','ferry.webp','hauler.webp','bus.webp','tanker.webp','mercy.webp','mercy-lit.webp','pod.webp','drum.webp','buoy.webp','crates.webp','bow.webp','stern.webp'])assert.ok(fs.statSync(path.join(root,'assets/story/exodus',f)).size>800,f);
  const html=read('index.html');assert.ok(html.indexOf('exodus-lane.js')>0&&html.indexOf('exodus-lane.js')<html.indexOf('"game.js'));assert.match(read('tools/build-windows-playtest.py'),/'exodus-lane\.js'/);
});
console.log(`${passed}/${passed+failed} Exodus Lane checks passed`);process.exitCode=failed?1:0;
