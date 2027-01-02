'use strict';
// Tether Line, the story level between the last film and Mission 10. Run: node tools/verify-tether-line.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'startStoryLab,checkpointLabel,finishStoryLevel,addTetherHazard,get story(){return storyLevel},get clock(){return t},get line(){return radio.current},get wave(){return wave},currentStage,stageCountdown,');
// The real length of every recorded line, so the talking is timed as it will be heard.
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const step=1/60;
function game(seed=1){
  const films=[],made=holder.exports.createGame({ruleset:'streamlined-v1',prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));
  return{...made,a:made.api,films,pack:made.sandbox.StarfighterTether}
}
const run=(a,until,look=()=>{},max=200)=>{const end=a.clock+max;let n=0;while(!until()&&a.clock<end&&a.state==='playing'&&n++<max*60+60){a.update(step);look()}};
// Arrives the way a player does: Mission 9, Kite Station, then the cable.
const climb=seed=>{const g=game(seed);g.a.start('story');g.a.player.hp=g.a.player.maxHp=8;g.a.advanceAfterApex(10);g.a.finishStoryLevel();return g};
const press=(a,times=1,gap=.2)=>{for(let i=0;i<times;i++){a.keys.add('KeyZ');a.update(step);a.keys.delete('KeyZ');for(let n=0;n<gap*60;n++)a.update(step)}};
const seat=seed=>{const g=game(seed);g.a.startStoryLab(true,g.pack.TIME.seat,'tether');g.a.player.shield=0;g.a.player.hp=g.a.player.maxHp=8;return g};
const safe=a=>()=>{a.player.inv=1};
let passed=0,failed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};

test('it comes after Kite Station and its film, before Mission 10, and changes no mission number',()=>{
  const {a,films,sandbox}=climb();assert.equal(a.story.stage.name,'TETHER LINE');assert.equal(a.wave,10);assert.equal(a.currentStage(),a.story.stage);assert.deepEqual(films,[10]);
  assert.deepEqual([...sandbox.STARFIGHTER_STAGES.map(s=>s.id)],[1,2,3,4,5,6,7,8,9,10]);assert.equal(a.profile.checkpoint.story,'tether');
  const rush=game();rush.a.start('rush');rush.a.advanceAfterApex(10);assert.equal(rush.a.story,null);
});
test('only the Lodestar pair attacks between holds and all dialogue stays in order',()=>{
  for(const seed of [1,2]){
    const {a,films}=climb(seed),said=[];let foes=0,volleys=0;
    run(a,()=>!a.story,()=>{a.player.inv=1;
      if(a.story?.duel){
        assert.equal(a.story.step,'free2');assert.equal(a.story.hold,null);
        assert.ok(a.enemies.every(e=>e.pairRole));assert.ok(a.enemyShots.every(b=>b.pairShot));
        if(a.enemyShots.length)volleys++
      }else foes+=a.enemies.length+a.enemyShots.length;
      const c=a.line;if(c&&c.voice!==said.at(-1)?.voice)said.push(c);if(a.story?.hold&&a.story.hold.age>1.5)press(a,2)});
    assert.equal(foes,0);assert.ok(volleys>0);assert.deepEqual([...said.map(c=>c.voice)],['K.101','K.102','K.103','K.104','K.105','K.106','K.107','K.108','K.109']);
    for(const c of said){assert.equal(c.length,record[c.voice].seconds,c.line)}
    assert.equal(a.story,null);assert.equal(a.currentStage().id,10);assert.equal(a.clock,0);assert.deepEqual(films,[10],'The film does not play twice');
    assert.equal(a.profile.checkpoint.story,undefined);assert.equal(a.profile.checkpoint.wave,10);
  }
});
test('two fresh presses give the ship back, and a held button is not an answer',()=>{
  const {a}=seat();a.keys.add('KeyZ');run(a,()=>a.story.hold,safe(a),60);assert.equal(a.story.step,'hold1');
  const from=a.player.x;run(a,()=>a.story.hold.age>4,()=>{},10);assert.equal(a.story.hold.count,0,'Held fire does not count');assert.ok(a.player.x>from+60,'The ship drifts to the seat');assert.equal(a.shots.length,0,'A held ship does not shoot');
  a.keys.delete('KeyZ');a.update(step);press(a,1);assert.equal(a.story.hold.count,1);run(a,()=>a.story.hold.count===0,()=>{},2);assert.ok(a.story.hold,'One knock is not enough');
  const hull=a.player.hp;press(a,2);assert.equal(a.story.hold,null);assert.equal(a.story.step,'free2');assert.equal(a.player.hp,hull);
});
test('a full ring costs one hull point, lets go, and comes back',()=>{
  const {a,pack}=seat();run(a,()=>a.story.hold,safe(a),60);const hull=a.player.hp;a.player.inv=0;
  run(a,()=>!a.story.hold,()=>{},12);assert.equal(a.player.hp,hull-1);assert.equal(a.story.step,'hold1');assert.equal(a.story.misses,1);
  let free=0;run(a,()=>a.story.hold,()=>{free+=step},8);assert.ok(free>2.5);assert.ok(pack.HOLD.ring.every(v=>v>=5.5),'Time to hear three taps and answer');
  a.player.hp=1;a.player.inv=0;run(a,()=>false,()=>{},12);assert.equal(a.state,'gameover');
  assert.equal(game().sandbox.StarfighterCombatLoss.describe({kind:'seat'}).label,'YOU SAT DOWN');
});
test('the ship is only ever taken twice, and briefly',()=>{
  const {a}=seat(4);let held=0,times=0,was=null;run(a,()=>!a.story,()=>{a.player.inv=1;const h=a.story?.hold;if(h&&!was)times++;was=h;if(h){held+=step;if(h.age>2)press(a,2)}});
  assert.equal(times,2);assert.ok(held<6,held.toFixed(1));
});
test('the quiet moments and the held ship are never mixed with a hazard',()=>{
  for(const seed of [1,2,3]){const {a}=seat(seed);let seen=0;run(a,()=>!a.story,()=>{a.player.inv=1;const s=a.story;if(!s)return;if(s.hold||s.step==='lean'&&s.age>.1||['answer','turn'].includes(s.step)||s.step.startsWith('quiet')&&s.age>2)seen+=a.stageHazards.filter(h=>!h.dead).length;if(s.hold?.age>1.5)press(a,2)});assert.equal(seen,0)}
});
test('every hazard shows itself first and leaves a way past',()=>{
  const {a,pack}=seat();const pick=(kind)=>{a.stageHazards.length=0;assert.ok(a.addTetherHazard(kind,kind),kind);return[...a.stageHazards]};
  run(a,()=>a.story.step==='free1',safe(a),40);
  for(let i=0;i<20;i++){const [w]=pick('whip');assert.ok(w.warn>=1.2);const y=pack.cableY({now:a.clock},a.player.x);assert.ok(w.amp<0?y<480:y+w.amp>0);assert.ok(Math.abs(w.amp)<=140,'The other side of the cable stays open')}
  for(let i=0;i<20;i++){const [s]=pick('static');assert.ok(s.x>=960&&!s.live);assert.ok(s.y1>110||s.y2<430,'Open sky on one side')}
  for(const h of pick('reach'))assert.ok(h.warn>=1.1);
  for(const h of pick('heartring')){assert.ok(h.warn>=1.3);assert.ok(h.gap>=150);assert.ok(h.row>=110&&h.row<=430)}
  const [thread]=pick('reach');let warned=0;a.player.inv=0;const hull=a.player.hp;run(a,()=>thread.warn<=0||thread.dead,()=>{warned+=step;a.player.y=thread.delay>0?200:380;a.stageHazards.length=1},3);assert.ok(warned>1.1);run(a,()=>thread.dead,()=>{a.stageHazards.length=Math.min(1,a.stageHazards.length)},2);assert.equal(a.player.hp,hull,'Moving off the line is safe');
});
test('the empty seat is a checkpoint, and it loads back there',()=>{
  const {a,pack}=climb();run(a,()=>a.clock>pack.TIME.seat+3,safe(a));const saved=JSON.parse(JSON.stringify(a.profile.checkpoint));
  assert.equal(saved.story,'tether');assert.ok(Math.abs(saved.stageClock-pack.TIME.seat)<.1);assert.ok(a.validateRunCheckpoint(saved));assert.match(a.checkpointLabel(saved),/TETHER LINE/);assert.doesNotMatch(a.checkpointLabel(saved),/10|114/);
  for(const change of [{story:'other'},{wave:9},{mode:'rush'}])assert.equal(a.validateRunCheckpoint({...saved,...change}),null,JSON.stringify(change));
  a.loadGame();assert.equal(a.story.stage.story,'tether');assert.equal(a.story.zone,2);assert.equal(a.story.step,'offer');
});
test('the crowd makes room for her and turns only at the end',()=>{
  const {a}=climb(2);let close=1e9,early=0,last=0;run(a,()=>!a.story,()=>{a.player.inv=1;const s=a.story;if(!s)return;if(s.hold?.age>1.5)press(a,2);
    if(a.clock>40&&s.zone>0&&!s.back)for(const one of s.art.crowd)if(Math.abs(one.x-a.player.x)<20&&one.x>0)close=Math.min(close,Math.abs(one.py-a.player.y));
    if(s.step!=='turn')early=Math.max(early,s.turn);else last=s.turn});
  assert.ok(close>30,'Nearest ship: '+close.toFixed(0));assert.equal(early,0);assert.equal(last,1);
});
test('the Dev Lab can start it, skip through it and come back, without touching a save',()=>{
  const {a}=game();a.startStoryLab(false,0,'tether');const before=JSON.stringify(a.profile.checkpoint);
  for(let i=0;i<16&&a.story;i++){a.skipBossLabSegment();run(a,()=>false,safe(a),.3)}
  assert.equal(a.story,null);assert.equal(a.state,'bosslab');assert.equal(JSON.stringify(a.profile.checkpoint),before);
});
test('its inside number is never written, and its pictures and script are shipped',()=>{
  const {a,sandbox,pack}=climb();a.pause();assert.doesNotMatch(sandbox.document.querySelector('#pause-sector').textContent,/114/);assert.match(sandbox.document.querySelector('#pause-sector').textContent,/ 14 /);
  for(const zone of pack.stage.zones)assert.ok(zone.note.length<=48,zone.note);
  for(const f of ['ships.webp','ball.webp','limb.webp','moon.webp','haze.webp','beacon.webp','chair.webp'])assert.ok(fs.statSync(path.join(root,'assets/story/tether',f)).size>1000,f);
  const html=read('index.html');assert.ok(html.indexOf('tether-line.js')>0&&html.indexOf('tether-line.js')<html.indexOf('"game.js'));assert.match(read('tools/build-windows-playtest.py'),/'tether-line\.js'/);
});
test('Tether Line loads its orbital artwork once and only requests the old planet on error',()=>{
  const images=new Map(),box={Image:class{
    set src(path){assert.ok(!images.has(path),path);images.set(path,this);this.complete=true;this.naturalWidth=512}
  }};
  vm.runInNewContext(read('tether-line.js'),{window:box});
  const art=box.StarfighterTether.create({W:960,H:540}),base='assets/story/tether/';
  art.prepare();art.prepare();
  for(const name of ['dawn','choir','kite','fragments']){
    const f=base+name+'-v327.webp';
    assert.ok(images.has(f),f);
    const bytes=fs.readFileSync(path.join(root,f));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  assert.ok(!images.has(base+'ball.webp')&&!images.has(base+'limb.webp'));
  images.get(base+'kite-v327.webp').onerror();
  assert.ok(images.has(base+'ball.webp')&&images.has(base+'limb.webp'));
  for(const page of ['index.html','flight-school.html'])assert.match(read(page),/tether-line\.js\?v=33[1-9]/);
});
test('satellite and ice variants use separate frames without changing debris geometry',()=>{
  const calls=[],box={Image:class{set src(path){this.complete=true;this.naturalWidth=560;this.path=path}}};
  const ctx=new Proxy({drawImage(img,...args){if(img.path?.includes('fragments-'))calls.push(args)}},{get:(o,k)=>o[k]??(()=>{})});
  box.document={createElement:()=>({getContext:()=>null})};
  vm.runInNewContext(read('tether-line.js'),{window:box});
  const art=box.StarfighterTether.create({W:960,H:540});
  for(const variant of ['satellite','cableice'])for(const seed of [0,1]){
    const h=Object.freeze({variant,seed,r:variant==='satellite'?24:11,x:120,y:240,rot:.3,phase:.5});
    art.hazard(ctx,h,{},null,{calm:!!seed});
  }
  assert.deepEqual(calls.map(a=>a.slice(0,4)),[[0,0,280,152],[280,0,280,152],[0,152,280,152],[280,152,280,152]]);
  assert.ok(calls.every(a=>a.every(Number.isFinite)));
});
console.log(`${passed}/${passed+failed} Tether Line checks passed`);process.exitCode=failed?1:0;
