'use strict';
// Kite Station, the story level between Missions 9 and 10. Run: node tools/verify-kite-station.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'startStoryLab,checkpointLabel,get story(){return storyLevel},get clock(){return t},get line(){return radio.current},get wave(){return wave},addLadder,currentStage,stageCountdown,');
// The real length of every recorded line, so the talking is timed as it will be heard.
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const step=1/120;
function game(seed=1){
  const films=[],made=holder.exports.createGame({ruleset:'streamlined-v1',prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));
  return{...made,a:made.api,films,pack:made.sandbox.StarfighterKite}
}
const run=(a,until,look=()=>{},max=200)=>{const end=a.clock+max;while(!until()&&a.clock<end&&a.state==='playing'){a.update(step);look()}};
const home=(seed)=>{const g=game(seed);g.a.start('story');g.a.player.hp=g.a.player.maxHp=8;g.a.advanceAfterApex(10);return g};
// Holds the glass by shooting whatever is on the cable. It never touches the rules.
function guard(a){const e=a.enemies.filter(e=>!e.dead&&e.y>5&&e.x<900).sort((x,y)=>(y.kite?.risk||0)-(x.kite?.risk||0))[0];a.player.inv=1;if(e&&Math.round(a.clock*120)%24===0)e.hp-=1.1}
let passed=0,failed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};

test('Kira goes home after Mission 9, only in Story, and no mission changes its number',()=>{
  const {a,films}=home();assert.equal(a.story.stage.name,'KITE STATION');assert.equal(a.wave,10);assert.equal(a.currentStage(),a.story.stage);
  assert.deepEqual(films,[],'The film before Mission 10 waits');
  const stages=game().sandbox.STARFIGHTER_STAGES;assert.equal(stages.length,10);assert.deepEqual([...stages.map(s=>s.id)],[1,2,3,4,5,6,7,8,9,10]);
  const rush=game();rush.a.start('rush');rush.a.advanceAfterApex(10);assert.equal(rush.a.story,null);
  const early=game();early.a.start('story');early.a.advanceAfterApex(9);assert.equal(early.a.story,null);
});
test('the search is quiet: no enemies anywhere, and nothing that can hurt inside the rooms',()=>{
  for(const seed of [1,2,3]){
    const {a,pack}=home(seed);let foes=0,inside=0,dangers=new Set();a.player.maxHp=a.player.hp=90;let hull=90;
    run(a,()=>a.clock>=pack.TIME.garden-.1,()=>{foes+=a.enemies.length;for(const h of a.stageHazards)dangers.add(h.type);if(a.clock>pack.TIME.radio+3&&a.player.hp<hull)inside++;hull=a.player.hp});
    assert.equal(foes,0);assert.equal(inside,0);assert.ok(dangers.size>=1&&[...dangers].every(d=>['ladder','fall','gust'].includes(d)),[...dangers].join());
  }
});
test('every line is read once, in order, for long enough, and none asks for a recording that does not exist',()=>{
  const {a,pack}=home(),said=[];let age=0;run(a,()=>a.clock>=pack.TIME.watch,()=>{const c=a.line;if(c&&c.voice!==said.at(-1)?.voice)said.push(c);if(c)age=c.length});
  assert.deepEqual([...said.map(c=>c.voice)],['K.93','K.94','K.95','K.96','K.97','K.115','K.116']);
  for(const c of said){assert.equal(c.length,record[c.voice].seconds,c.line)}
  const story=require('../assets/story/scenes.js');assert.ok(!story.lines?.some?.(l=>/^K\./.test(l.voice||'')));
  for(const zone of pack.stage.zones)assert.ok(zone.note.length<=48,zone.note);for(const find of pack.finds)assert.ok(find.note.length<=48,find.note);
});
test('the greenhouse is a checkpoint, and it loads back with every pane whole',()=>{
  const {a,pack}=home();a.player.inv=100;run(a,()=>a.clock>=pack.TIME.watch+4);
  const saved=a.profile.checkpoint;assert.equal(saved.story,'kite');assert.ok(Math.abs(saved.stageClock-pack.TIME.garden)<.1);assert.ok(a.validateRunCheckpoint(JSON.parse(JSON.stringify(saved))));
  assert.match(a.checkpointLabel(saved),/KITE STATION/);assert.doesNotMatch(a.checkpointLabel(saved),/10|15/);
  for(const change of [{story:'other'},{wave:9},{mode:'rush'},{segment:'postElite'}])assert.equal(a.validateRunCheckpoint({...JSON.parse(JSON.stringify(saved)),...change}),null,JSON.stringify(change));
  a.loadGame();assert.equal(a.story.zone,3);assert.equal(a.story.panes.filter(Boolean).length,0);assert.ok(Math.abs(a.clock-saved.stageClock)<1e-6);
  run(a,()=>a.clock>=pack.TIME.watch+1);assert.equal(a.state,'playing');
});
test('five panes are the level’s hull: they stay broken, warn first, and the fifth one loses',()=>{
  const {a,pack}=home(7);a.player.inv=1000;let broken=0,first=0,longest=new Map();
  run(a,()=>false,()=>{const s=a.story;if(!s)return;a.player.inv=1000;const n=s.panes.filter(Boolean).length;assert.ok(n>=broken&&n<=broken+1);if(n>broken&&!first)first=a.clock;broken=n;for(const e of a.enemies)if(e.kite?.hold)longest.set(e,e.kite.hold)});
  assert.equal(broken,5);assert.equal(a.state,'gameover');assert.ok(first>pack.TIME.watch+7,'Time to understand the first pull: '+(first-pack.TIME.watch).toFixed(1));
  assert.ok([...longest.values()].every(v=>v<6.6)&&Math.max(...longest.values())>=5.3,'A pull lasts over five seconds');
  const loss=game().sandbox.StarfighterCombatLoss.describe({kind:'glass'});assert.equal(loss.label,'THE LAST PANE BROKE');
});
test('a guarded cable takes about two minutes, then Kira follows it up to Tether Line',()=>{
  const {a,films,pack}=home(3);let kinds=new Set(),most=0;a.player.inv=100;
  run(a,()=>a.story?.phase==='traced',()=>{for(const e of a.enemies)if(e.kite)kinds.add(e.kite.kind);most=Math.max(most,a.enemies.length);guard(a)});
  const length=a.clock-pack.TIME.watch,whole=a.story.panes.filter(v=>!v).length;assert.ok(length>100&&length<175,length.toFixed(0));assert.ok(whole>=1);assert.ok(most<=16,String(most));
  for(const kind of ['puller','diver','climber','wheel'])assert.ok(kinds.has(kind),kind);
  a.player.hp=3;let said='';run(a,()=>a.story?.stage.story!=='kite',()=>{if(a.story?.stage.story==='kite')said=a.line?.voice||said},30);
  assert.equal(said,'K.99');assert.equal(a.story.stage.name,'TETHER LINE');assert.equal(a.wave,10);assert.equal(a.currentStage(),a.story.stage);assert.equal(a.clock,0);
  assert.equal(a.player.hp,Math.min(8,3+whole),'Each whole pane mends one hull point');assert.deepEqual(films,[10],'Now the film plays');
  assert.equal(a.profile.checkpoint.story,'tether');assert.equal(a.profile.checkpoint.wave,10);
});
test('the dying shield always leaves a way past, and lights up before it can hurt',()=>{
  const {a}=home();run(a,()=>a.clock>=2);a.stageHazards.length=0;assert.ok(a.addLadder('DYING SHIELD'));const h=a.stageHazards.at(-1);let armed=0,arcs=0;
  run(a,()=>h.dead||!a.stageHazards.includes(h),()=>{assert.ok(h.top>=165,'Open sky above the posts');if(h.arming)armed+=step;if(h.arc!==null){arcs++;assert.ok(armed>.9,'It warns for most of a second')}else if(!h.arming)armed=0},20);
  assert.ok(arcs>100);
});
test('the Dev Lab can start it, skip through it and come back, without touching a save',()=>{
  const {a}=game();a.startStoryLab();assert.equal(a.story.zone,0);const before=JSON.stringify(a.profile.checkpoint);
  for(let i=0;i<5&&a.story;i++){a.skipBossLabSegment();run(a,()=>false,()=>{},i<3?1:6)}
  run(a,()=>!a.story,()=>{},15);assert.equal(a.story,null);assert.equal(a.state,'bosslab');assert.equal(JSON.stringify(a.profile.checkpoint),before);
});
test('its inside number 113 is never written on the screen',()=>{
  const {a,sandbox}=home();a.pause();assert.doesNotMatch(sandbox.document.querySelector('#pause-sector').textContent,/113/);assert.match(sandbox.document.querySelector('#pause-sector').textContent,/ 13 /);
});
test('station art loads once and the search follows the new footprints',()=>{
  const {a,assetRequests}=home(2),art=a.story.art;
  art.prepare();art.prepare();
  const requests=assetRequests.filter(f=>f.includes('story/kite/')&&f.endsWith('-v326.webp'));
  assert.equal(new Set(requests).size,6);
  for(const name of ['shelter','radio','garden','nursery','ascent']){
    assert.equal(requests.filter(f=>f.endsWith('/'+name+'-v326.webp')).length,1)
  }
  assert.equal(art.clues().find(f=>f.id==='boots').x,1622);
  assert.equal(art.clues().find(f=>f.id==='steps').y,519);
});
test('the greenhouse keeps five bays, damaged glass and warning marks in every display mode',()=>{
  const {a}=home(4),story=a.story,art=story.art,ctx=a.drawingContext;
  art.prepare();story.zone=3;story.phase='watch';story.now=87;story.dawn=.45;
  story.panes[1]=86.7;story.risk[3]=.81;story.pulls=[{y:130,side:-1,power:.94}];
  const before=JSON.stringify([story.panes,story.risk,story.pulls]),matrix=ctx.getTransform();
  for(const calm of [true,false])for(const clear of [true,false]){
    const view={story,ctx,stage:story.stage,zone:3,calm,clear,heroX:190,heroY:311,edge:-200};
    ctx.trace=[];art.far(view,story.stage.zones[3]);art.glow(view,{lit:()=>1});art.panel(ctx,story,calm);
    const painted=ctx.trace;ctx.trace=null;
    const planters=painted.filter(e=>e.op==='drawImage'&&String(e.args[0]).endsWith('nursery-v326.webp')&&e.args[2]===0);
    assert.equal(planters.length,10);
    assert.ok(painted.some(e=>e.op==='strokeRect'&&e.args[0]===591&&e.args[1]===403));
    assert.ok(painted.some(e=>e.op==='fillText'&&e.args[0]==='PULLED'));
    const after=ctx.getTransform();for(const k of ['a','b','c','d','e','f'])assert.equal(after[k],matrix[k]);
    assert.equal(JSON.stringify([story.panes,story.risk,story.pulls]),before)
  }
});
test('the ascent and fallback images remain available if a station sheet fails',()=>{
  const {pack,a,sandbox}=home(6),ctx=a.drawingContext,s=a.story;
  s.zone=3;s.climb=860;s.dawn=1;s.rush=420;
  ctx.trace=[];s.art.far({ctx,story:s},s.stage.zones[3]);
  assert.ok(ctx.trace.some(e=>e.op==='drawImage'&&String(e.args[0]).endsWith('ascent-v326.webp')));
  const Image=sandbox.Image;
  try{
    sandbox.Image=class {
      set src(path){this.complete=true;this.naturalWidth=path.includes('-v326')?0:960;if(!this.naturalWidth)this.onerror?.()}
    };
    const fallback=pack.create({W:960,H:540});fallback.prepare();
    assert.ok(fallback.ready);assert.equal(fallback.clues(),pack.finds)
  }finally{sandbox.Image=Image;ctx.trace=null}
});
test('the pictures and the script are on the page',()=>{
  for(const f of ['home.jpg','lamp.webp','radio.jpg','shelter.jpg','garden.jpg','sky.webp'])assert.ok(fs.statSync(path.join(root,'assets/story/kite',f)).size>1000,f);
  const html=read('index.html');assert.ok(html.indexOf('kite-station.js')>0&&html.indexOf('kite-station.js')<html.indexOf('"game.js'));assert.match(read('tools/build-windows-playtest.py'),/'kite-station\.js'/);
});
console.log(`${passed}/${passed+failed} Kite Station checks passed`);process.exitCode=failed?1:0;
