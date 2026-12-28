'use strict';
// Long Vigil, the story level between Mission 7 and Mission 8. Run: node tools/verify-long-vigil.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'startStoryLab,beginEpicRitual,epicRitualObjective,togglePodMount,get guardians(){return epicHeavies},checkpointLabel,addVigilHazard,sendVigil,defeatEnemy,get story(){return storyLevel},get clock(){return t},get line(){return radio.current},get wave(){return wave},get foe(){return boss},get stats(){return runStats},currentStage,stageCountdown,');
// The real length of every recorded line, so the talking is timed as it will be heard.
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const step=1/60;
function game(seed=1){
  const films=[],made=holder.exports.createGame({ruleset:'streamlined-v1',prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));
  return{...made,a:made.api,films,pack:made.sandbox.StarfighterVigil}
}
const run=(a,until,look=()=>{},max=240)=>{let n=0;while(!until()&&a.state==='playing'&&n++<max*60){a.update(step);look()}};
// Arrives the way a player does: right after Mission 7.
const visit=seed=>{const g=game(seed);g.a.start('story');g.a.player.hp=g.a.player.maxHp=8;g.a.advanceAfterApex(8);return g};
const lab=(clock,seed)=>{const g=game(seed);g.a.startStoryLab(true,clock,'vigil');g.a.player.shield=0;g.a.player.hp=g.a.player.maxHp=8;return g};
const safe=a=>()=>{a.player.inv=1};
// Reads every page: flies into each light and back out again.
const reader=(a,look=()=>{})=>()=>{const s=a.story,p=a.player;p.inv=1;if(!s)return;const gx=s.page?.mode==='wait'?s.page.lamp.at-s.pan:200;p.x+=Math.max(-5,Math.min(5,gx-p.x));p.y+=Math.max(-5,Math.min(5,300-p.y));look(s)};
const finish=a=>{for(let i=0;i<4000&&a.foe;i++){if(!a.foe.ritual)a.foe.hp=Math.min(a.foe.hp,1);a.player.inv=1;a.foe.hp-=a.foe.ritual?0:1;if(a.foe.hp<=0)a.defeatEnemy(a.foe);a.update(step)}};
let passed=0,failed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};
test('quarantine hazards and guardian charge stay aligned under every display setting',()=>{
  const {a}=lab(360),s=a.story,c=a.drawingContext;
  const list=[
    {variant:'floe',x:450,y:365,r:22,rot:.8,seed:32},
    {type:'watch',x:631,y:119,long:345,half:.19,aim:2.7,seen:.5,flash:0},
    {type:'watch',x:533,y:141,lock:{angle:2.71,time:.34},seen:1,flash:.03},
    {type:'pod',x:410,y:297,fuse:.33,full:.85,phase:1,r:17},
    {type:'clean',half:1,active:.68,warn:0,long:1.15},
    {type:'clean',half:0,phase:.54,warn:.6,full:1.7},
    {type:'bulkhead',x:710,wide:46,gapY:260,gap:158,topEdge:181,lowEdge:339,phase:2,shut:1}
  ];
  const guard={x:236,y:241,r:31,active:true,dead:false,hp:16,max:28,cool:.09,clock:1,color:'#78ff56'};
  const initial=JSON.stringify([guard,list]),matrix=()=>Object.values(c.getTransform()).slice(0,6);
  for(const calm of [false,true])for(const clear of [false,true]){
    Object.assign(a.settings,{reducedMotion:calm,clearCombat:clear});
    for(const h of [...list,guard]){
      const before=matrix();c.trace=[];
      if(h===guard)a.drawEpicHeavy(h);else s.art.hazard(c,h,s,a.player,{calm,clear});
      assert.deepEqual(matrix(),before);
      const stamps=c.trace.filter(r=>r.op==='drawImage'&&String(r.args[0]).includes('-v322.webp'));
      assert.ok(stamps.length,h.type||h.variant||'guardian');
      if(h.type==='bulkhead')for(const r of stamps){
        const [x,y,w,d]=r.args.slice(5),m=r.matrix;
        const ends=[y,y+d].map(v=>m[3]*v+m[5]);assert.ok(Math.max(...ends)<=181||Math.min(...ends)>=339)
      }
      c.trace=null
    }
    assert.equal(JSON.stringify([guard,list]),initial)
  }
});

test('Vigil only emits poison haze while a damage tick is pending',()=>{
  const {a}=lab(360);run(a,()=>a.foe,safe(a),12);
  const ctx=a.drawingContext,b=a.foe;
  b.phase=2;b.toxinHits=0;b.toxinProtected=false;b.toxinTick=1.2;
  const paint=()=>{
    const before=[b.toxinHits,b.toxinTick,b.toxinProtected,a.player.hp];
    ctx.trace=[];a.draw();
    const bars=ctx.trace.filter(e=>e.op==='fillRect'&&e.args[1]===6&&e.args[3]===3);
    ctx.trace=null;assert.deepEqual([b.toxinHits,b.toxinTick,b.toxinProtected,a.player.hp],before);
    return bars
  };
  for(const calm of [false,true])for(const clear of [false,true]){
    Object.assign(a.settings,{reducedMotion:calm,clearCombat:clear});
    b.toxinHits=0;b.toxinTick=1.2;b.toxinProtected=false;
    const early=paint();assert.equal(early.length,2);
    b.toxinTick=.1;assert.ok(paint()[0].args[2]>early[0].args[2]);
    b.toxinHits=1;assert.equal(paint().length,2);
    b.toxinHits=2;assert.equal(paint().length,0);
    b.toxinHits=0;b.toxinProtected=true;assert.equal(paint().length,0)
  }
  b.toxinProtected=false;a.beginEpicRitual(b);assert.equal(paint().length,0)
});

test('Vigil props load once, respect the lamp positions and recede from the last wall',()=>{
  const {a,assetRequests}=visit(),s=a.story,ctx=a.drawingContext,art=s.art;
  const cast=()=>{
    ctx.trace=[];const view={ctx,story:s,heroX:174,heroY:270,clear:false,calm:false};
    art.far(view,s.stage.zones[s.zone]);art.glow(view);
    const images=ctx.trace.filter(e=>e.op==='drawImage'&&String(e.args[0]).includes('-v322.webp'));
    ctx.trace=null;return images
  };
  const count=(list,name)=>list.filter(e=>e.args[0].endsWith('/'+name+'-v322.webp')).length;
  art.prepare();art.prepare();
  assert.equal(assetRequests.filter(f=>f.includes('story/vigil/')&&f.includes('-v322.webp')).length,5);
  assert.equal(count(cast(),'orbit'),1);
  for(const zone of [1,2]){
    s.zone=zone;s.lamps=art.lampsOf(zone===1?0:3);
    for(const l of s.lamps.filter(l=>l.page>=0)){
      s.pan=l.at-560;l.level=1;
      const stamps=cast();
      assert.ok(stamps.some(e=>e.args[0].endsWith('ward-v322.webp')&&e.args[5]+e.args[7]/2===560&&e.args[7]===207));
      if(zone===2)assert.ok(count(stamps,'roots')>0)
    }
  }
  s.zone=3;s.pan=140;s.wither=0;assert.ok(count(cast(),'roots')>0);
  s.wither=1;assert.equal(count(cast(),'roots'),0)
});


test('it comes right after Mission 7, before Mission 8, and changes no mission number',()=>{
  const {a,films,sandbox}=visit();assert.equal(a.story.stage.name,'LONG VIGIL');assert.equal(a.wave,8);assert.equal(a.currentStage(),a.story.stage);assert.deepEqual(films,[]);
  assert.deepEqual([...sandbox.STARFIGHTER_STAGES.map(s=>s.id)],[1,2,3,4,5,6,7,8,9,10]);assert.equal(a.profile.checkpoint.story,'vigil');assert.equal(a.profile.checkpoint.wave,8);
  for(const next of [2,7,9]){const g=game();g.a.start('story');g.a.advanceAfterApex(next);assert.equal(g.a.story,null,'After mission '+(next-1))}
  const rush=game();rush.a.start('rush');rush.a.advanceAfterApex(8);assert.equal(rush.a.story,null);
});
test('six pages open in order, stay long enough to read, and nothing attacks meanwhile',()=>{
  const {a,pack}=visit(3),open=new Map(),said=[];let shotsAtReader=0;
  run(a,()=>a.story?.zone===3,reader(a,s=>{const c=a.line;if(c&&c.voice!==said.at(-1)?.voice)said.push(c);if(s.page?.show>=1){open.set(s.page.i,(open.get(s.page.i)||0)+step);if(s.page.age>1.5)shotsAtReader+=a.enemyShots.length+a.stageHazards.filter(h=>!h.dead).length}}),260);
  assert.equal(a.story.zone,3);assert.deepEqual([...open.keys()],[0,1,2,3,4,5]);
  for(const [i,time] of open)assert.ok(time>1.5+pack.pages[i].text.length*.05,pack.pages[i].night+' '+time.toFixed(1));
  assert.equal(shotsAtReader,0);assert.deepEqual(said.map(c=>c.voice),['K.34','K.35','K.117']);for(const c of said)assert.equal(c.length,record[c.voice].seconds,c.line);
});
test('a player who never touches a light still reaches the end of the notes',()=>{
  const {a}=visit(5);run(a,()=>a.story?.zone===3,()=>{a.player.inv=1;a.player.x=120;a.player.y=470},330);assert.equal(a.story.zone,3);assert.equal(a.story.read,6);
});
test('the lamps come on one after another and stay on',()=>{
  const {a,pack}=lab(0);const order=[];run(a,()=>a.story.zone===1,safe(a),40);const lamps=a.story.lamps;assert.equal(lamps.length,7);
  run(a,()=>a.story.zone!==1,reader(a,()=>{lamps.forEach((l,i)=>{if(l.since>=0&&!order.includes(i))order.push(i);if(l.since>2)assert.equal(l.level,1)})}),140);
  assert.deepEqual(order,[0,1,2,3,4,5,6]);assert.equal(pack.PAGE_AT.length,3);
});
test('her voice turns every ship around, and none of them fires until it stops',()=>{
  const {a,pack}=lab(pack0().TIME.garden,2),s=a.story;assert.equal(s.zone,2);
  s.pan=1950;s.waves=[];s.read=5;for(const l of s.lamps)if(l.page>=0&&l.page<5)l.done=true;for(const sp of s.speakers)sp.live=true;a.enemies.length=0;a.stageHazards.length=0;
  a.sendVigil('crowd');assert.equal(a.enemies.length,9);run(a,()=>false,()=>{a.player.inv=1;a.stageHazards.length=0;s.speed=0;s.pan=1950},5);
  const sp=s.speakers.find(q=>q.at-s.pan>60&&q.at-s.pan<900);a.shots.push({x:sp.at-s.pan,y:sp.y,vx:0,vy:0,r:4,d:1,life:1,pierce:0});a.update(step);assert.ok(s.voice);a.enemyShots.length=0;
  let fired=0,turned=0;run(a,()=>!s.voice,()=>{a.player.inv=1;a.stageHazards.length=0;s.speed=0;s.pan=1950;fired+=a.enemyShots.length;if(s.voice?.age>2)turned=Math.max(turned,a.enemies.filter(e=>e.about===1).length)},8);
  assert.equal(fired,0);assert.equal(turned,a.enemies.length);assert.ok(sp.rest>5,'The speaker needs a rest');run(a,()=>false,()=>{a.player.inv=1;a.stageHazards.length=0},.6);assert.ok(a.enemies.every(e=>e.dead||e.about===0));
});
test('every danger shows itself first and leaves a way past',()=>{
  const {a}=lab(0);run(a,()=>a.story.zone===1&&a.story.pan>60,safe(a),40);const pick=kind=>{a.stageHazards.length=0;assert.ok(a.addVigilHazard(kind,kind),kind);return[...a.stageHazards]};
  for(let i=0;i<25;i++){a.player.y=60+i*17;const [d]=pick('bulkhead');assert.ok(d.gap>=150);assert.ok(d.gapY-d.gap/2>40&&d.gapY+d.gap/2<500);assert.ok((d.x-a.player.x)/d.speed>2,'Time to see it');const [c]=pick('clean');assert.ok(c.warn>=1.5);assert.equal(c.half,a.player.y>270?1:0)}
  for(const w of pick('watch')){assert.equal(w.seen,0);assert.ok(w.x>=960&&w.hp<10)}
  for(const p of pick('pods')){assert.ok(p.full>=.8&&p.fuse<0&&p.x>=960)}
  // Standing still in the light is seen, then aimed at, then shot at. Never at once.
  const [w]=pick('watch');a.stageHazards.length=1;w.x=500;w.speed=0;w.rest=0;a.player.inv=99;let seen=0,aimed=0;run(a,()=>a.enemyShots.length,()=>{a.enemies.length=0;w.aim=0;a.stageHazards.length=1;a.player.x=w.x+Math.cos(w.aim)*200;a.player.y=w.y;w.lock?aimed+=step:seen+=step;w.phase=0;w.turn=(0-Math.PI)*2;},6);assert.ok(seen>.5,'seen '+seen.toFixed(2));assert.ok(aimed>.5,'aimed '+aimed.toFixed(2));
  // The marked half burns, the other half is safe.
  a.stageHazards.length=0;a.enemyShots.length=0;a.player.inv=0;const hull=a.player.hp;a.player.x=200;a.player.y=400;const [c]=pick('clean');run(a,()=>c.dead,()=>{a.enemies.length=a.enemyShots.length=0;a.stageHazards.length=Math.min(1,a.stageHazards.length);a.player.y=c.half?150:400},9);assert.equal(a.player.hp,hull);
  const D=game().sandbox.StarfighterCombatLoss;for(const [type,label] of [['watch','GUARD BUOY'],['bulkhead','LOCKDOWN DOOR'],['clean','CLEANING LIGHT'],['pod','SPORE POD']])assert.equal(D.describe({kind:'hazard',hazardType:type}).label,label);
});
test('Blight wakes in the last room, and its poison can hurt only twice after a failed ritual',()=>{
  const {a}=lab(360),p=a.player;run(a,()=>a.foe,safe(a),12);assert.equal(a.foe.epicId,1);assert.equal(a.story.step,'fight');
  const b=a.foe;b.phase=2;b.ritual=null;b.toxinProtected=false;b.toxinHits=0;b.toxinTick=2.6;p.hp=8;p.inv=0;let time=0;const falls=[];let hp=8;
  run(a,()=>b.toxinProtected||time>20,()=>{time+=step;a.enemyShots.length=0;a.stageHazards.length=0;b.cool=9;b.x=1400;p.x=120;p.y=500;b.phase=2;if(p.hp<hp){falls.push(+time.toFixed(1));hp=p.hp}},25);
  assert.equal(falls.length,2,falls.join());assert.equal(p.hp,6);assert.ok(falls[1]-falls[0]>4);
});
// Previous coverage skipped intermissions by reducing boss HP directly. These
// tests use the actual mount recall, shot trajectories, cadence and timer.
function guardianTrial(phase,color,level=1,pod=true){
  const {a}=lab(360),p=a.player;run(a,()=>a.foe,safe(a),12);
  const b=a.foe;b.phase=phase;b.hp=b.max*(1-phase*.25);b.intro=0;b.buildScale=1.45;
  p.x=500;p.y=270;p.inv=99;p.gun=3;p.damage=1;p.critChance=0;p.bits=0;p.missileLevel=0;
  Object.assign(p,{laserColor:color,laserLevel:pod?level:0,podDamage:1,rearForce:1,redForce:1,blueForce:1,blueVelocity:1,yellowForce:1,yellowGuidance:1,forceFireTimer:0,forcePendingCharge:0});
  Object.assign(p.pod,{owned:pod,mode:'docked',dockSide:'front',returnSide:'front',x:p.x+50,y:p.y});
  a.beginEpicRitual(b);return{a,p,b,back:a.guardians.find(h=>h.side==='rear')};
}
for(const phase of [2,3])for(const color of ['red','blue','yellow']){
  test(`Vigil phase ${phase}: level-one ${color} rear Force breaks the ritual with time to spare`,()=>{
    const {a,p,b,back}=guardianTrial(phase,color);
    assert.ok(back.rearForceOnly&&back.rearForceVulnerability>1);
    const hp=back.hp;a.shots.push({x:back.x,y:back.y,vx:0,vy:0,r:3,d:500});a.update(step);
    assert.equal(back.hp,hp,'A forward shot cannot bypass the rear shield');
    assert.match(a.epicRitualObjective(b),/FLIP/);
    a.togglePodMount();let waited=0;while(p.pod.mode!=='docked'&&waited<2){a.update(step);waited+=step}
    assert.equal(p.pod.dockSide,'rear');assert.equal(p.pod.mode,'docked');
    assert.match(a.epicRitualObjective(b),/REAR FORCE BONUS/);
    let time=0,next=0;while(b.ritual?.result===null&&time<30){
      p.inv=99;p.y=270;if(time>=next){a.releaseCharge();next+=.36}a.update(step);time+=step
    }
    assert.equal(b.ritual.result,true,`remaining ${b.ritual.timer.toFixed(2)}, rear health ${back.hp.toFixed(2)}`);
    assert.ok(b.ritual.timer>1,`Only ${b.ritual.timer.toFixed(2)} seconds left`);
    console.log(`  ${color} phase ${phase}: cleared in ${(b.ritual.max-b.ritual.timer).toFixed(2)}s of ${b.ritual.max}s`);
    run(a,()=>!b.ritual,safe(a),2);assert.equal(b.toxinProtected,true,'The poison stays off');
  });
}
test('Vigil rear guardian remains vulnerable to the fighter when no Force laser is owned',()=>{
  const {a,p,b,back}=guardianTrial(2,'red',1,false);assert.equal(back.rearForceOnly,false);p.x=back.x-90;
  let time=0,next=0;while(b.ritual?.result===null&&time<20){p.inv=99;if(time>=next){a.releaseCharge();next+=.3}a.update(step);time+=step}
  assert.equal(b.ritual.result,true);
});
test('ordinary Epic encounters retain the original ritual rules and rear-only shield',()=>{
  const {a}=game();a.startEpicBossLab(1);const b=a.boss,p=a.player;b.phase=2;p.pod.owned=true;p.laserLevel=1;a.beginEpicRitual(b);
  assert.equal(b.ritual.max,10);assert.equal(a.guardians[0].rearForceOnly,true);assert.equal(a.guardians[0].rearForceVulnerability,1);
});
test('when it falls, the wall is cleared, everything is said, and Silent Embassy begins',()=>{
  const {a,films}=visit(4);a.player.hp=8;run(a,()=>a.story.zone===3,reader(a),260);assert.equal(a.profile.checkpoint.stageClock,360);run(a,()=>a.foe,safe(a),12);const epics=a.stats.epicBosses,gear=a.profile.inventory?.length||0;finish(a);run(a,()=>a.story.step==='after',safe(a),12);
  assert.equal(a.stats.epicBosses,epics+1);const said=[];run(a,()=>a.story.stage.story!=='vigil',()=>{a.player.inv=1;a.player.x=220;const c=a.line;if(c&&c.voice!==said.at(-1)?.voice)said.push(c);if(a.story)assert.equal(a.enemies.length,0)},90);
  assert.deepEqual(said.map(c=>c.voice),['K.36','K.118','K.37','K.38','K.39','K.40','K.41']);assert.equal(a.story.stage.story,'embassy');assert.equal(a.wave,8);assert.equal(a.clock,0);assert.deepEqual(films,[]);
  assert.equal(a.profile.checkpoint.story,'embassy');assert.equal(a.profile.checkpoint.wave,8);assert.ok(gear>=0);
});
test('a player in a hurry can leave through the hatch',()=>{
  const {a}=lab(360);run(a,()=>a.foe,safe(a),12);finish(a);run(a,()=>a.story?.step==='after',safe(a),12);let time=0;run(a,()=>!a.story,()=>{time+=step;a.player.x=Math.min(860,a.player.x+4)},60);assert.ok(time>5&&time<12,time.toFixed(1));assert.equal(a.state,'bosslab');
});
test('the growing room and the last room are checkpoints, and they load back there',()=>{
  const {a}=visit(6);run(a,()=>a.story.zone===2,reader(a),200);const saved=JSON.parse(JSON.stringify(a.profile.checkpoint));
  assert.equal(saved.story,'vigil');assert.equal(saved.stageClock,180);assert.ok(a.validateRunCheckpoint(saved));assert.match(a.checkpointLabel(saved),/LONG VIGIL · THE GROWING ROOM/);assert.doesNotMatch(a.checkpointLabel(saved),/115/);
  for(const change of [{story:'other'},{wave:10},{mode:'rush'}])assert.equal(a.validateRunCheckpoint({...saved,...change}),null,JSON.stringify(change));
  a.loadGame();assert.equal(a.story.stage.story,'vigil');assert.equal(a.story.zone,2);assert.equal(a.story.read,3);
});
test('the Dev Lab can start it, skip through it and come back, without touching a save',()=>{
  const {a}=game();a.startStoryLab(false,0,'vigil');const before=JSON.stringify(a.profile.checkpoint);
  for(let i=0;i<60&&a.story;i++){if(a.foe)finish(a);else a.skipBossLabSegment();run(a,()=>false,safe(a),1.2)}
  assert.ok(!a.story,'It ends');assert.equal(a.state,'bosslab');assert.equal(JSON.stringify(a.profile.checkpoint),before);
});
test('its inside number is never written, and its pictures and script are shipped',()=>{
  const {a,sandbox,pack}=visit();a.pause();assert.doesNotMatch(sandbox.document.querySelector('#pause-sector').textContent,/115/);assert.match(sandbox.document.querySelector('#pause-sector').textContent,/ 09 /);
  for(const zone of pack.stage.zones)assert.ok(zone.note.length<=48,zone.note);assert.equal(pack.stage.zones[0].note,'THIS STATION IS NOT ON ANY MAP.');
  assert.ok(!pack.calls.some(c=>/knock/i.test(c.line))&&!pack.pages.some(p=>/knock/i.test(p.text)),'Nobody may mention the knocking yet');
  for(const f of ['station.webp','ward-dark.jpg','ward-lit.jpg','garden-dark.jpg','garden-lit.jpg','room-grown.jpg','room-bare.jpg'])assert.ok(fs.statSync(path.join(root,'assets/story/vigil',f)).size>40000,f);
  const html=read('index.html');assert.ok(html.indexOf('long-vigil.js')>0&&html.indexOf('long-vigil.js')<html.indexOf('"game.js'));assert.match(read('tools/build-windows-playtest.py'),/'long-vigil\.js'/);
});
function pack0(){return game().pack}
test('losing in it offers the checkpoint, and names the right level',()=>{
  const {a,sandbox,find=id=>sandbox.document.querySelector(id)}=visit();a.player.shield=0;a.player.hp=1;a.player.inv=0;a.damage();
  assert.equal(a.state,'gameover');assert.match(find('#loss-sector').textContent,/STORY +\/ +09 +\/ +LONG VIGIL/);
  assert.equal(find('#retry-btn').textContent,'RETRY CHECKPOINT');assert.match(find('#retry-details').textContent,/^Long Vigil /);
});
console.log(`${passed}/${passed+failed} Long Vigil checks passed`);process.exitCode=failed?1:0;
