'use strict';
// All sixteen missions can be flown again from Mission Select. Run: node tools/verify-mission-replays.cjs [saves|flights]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'currentStage,checkpointLabel,defeatEnemy,startLevelReplay,replayOpen,levelList,restartRunFromStart,get story(){return storyLevel},get clock(){return t},get wave(){return wave},get foe(){return boss},get stats(){return runStats},get visit(){return runStory},');
const record=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const only=process.argv[2]||'',step=1/60,STORY={exodus:0,vigil:8,embassy:9,kite:12,tether:13,flight:15},KEY='starfighterProfileSlot1';
function game({seed=1,saved}={}){
  const films=[],flights=[],made=holder.exports.createGame({ruleset:'streamlined-v1',exodus:true,initialStorage:saved?[[KEY,JSON.stringify(saved)]]:[],prepare(box){box.StarfighterTheater={create:()=>({startBefore:w=>films.push(w),library(){},play(){},flight(){flights.push(1)}})};box.StarfighterScore={voice:{prepare:async()=>{},pending:()=>false,buffer:(c,id)=>({duration:record[id].seconds}),play:()=>({stop(){}})}}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));made.sandbox.confirm=()=>true;
  return{...made,a:made.api,films,flights}
}
const plain=value=>JSON.parse(JSON.stringify(value));
// A save as an older version wrote it: no word about the story levels.
function oldSave(cleared,checkpoint=null){const save=plain(game().a.profile);delete save.progress.storyCleared;save.progress.missionsCleared=Array.from({length:10},(_,i)=>i<cleared);save.checkpoint=checkpoint;return save}
const cards=g=>{g.a.openMissionSelect();return[...g.find('#mission-grid').children].slice(-16)},open=g=>cards(g).map((c,i)=>c.disabled?0:i+1).filter(Boolean);
let passed=0,failed=0;const check=(group,name,fn)=>{if(only&&only!==group)return;try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};

check('saves','a new pilot has nothing to replay, and the button stays closed',()=>{
  const g=game();assert.equal(g.find('#missions-menu-btn').disabled,true);g.a.openMissionSelect();assert.equal(g.a.state,'menu');assert.equal(g.a.levelList.length,16);
});
check('saves','sixteen cards, numbered 01 to 16 in story order',()=>{
  const g=game({saved:oldSave(10)}),list=cards(g);assert.equal(list.length,16);list.forEach((card,i)=>assert.ok(card.innerHTML.includes('MISSION '+String(i+1).padStart(2,'0')+'<'),card.innerHTML));
  for(const [name,i] of [['EXODUS LANE',0],['SHATTERED MERIDIAN',1],['LONG VIGIL',8],['SILENT EMBASSY',9],['HELIOS SCAR',10],['KITE STATION',12],['TETHER LINE',13],['BOTH ENGINES OUT',15]])assert.ok(list[i].innerHTML.includes(name),name);
  assert.equal(g.find('#mission-count').textContent,'16 / 16');assert.ok(!list.some(c=>/undefined|11[3-7]/.test(c.innerHTML)));
});
check('saves','old saves open every story level that lies behind them, and no other',()=>{
  assert.deepEqual(open(game({saved:oldSave(1)})),[1,2]);assert.deepEqual(open(game({saved:oldSave(7)})),[1,2,3,4,5,6,7,8]);
  assert.deepEqual(open(game({saved:oldSave(8)})),[1,2,3,4,5,6,7,8,9,10,11]);assert.deepEqual(open(game({saved:oldSave(9)})),[1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(open(game({saved:oldSave(10)})).length,16);
});
check('saves','a run that is waiting to be loaded also tells which story levels are done',()=>{
  const at=(cleared,point)=>open(game({saved:oldSave(cleared,{mode:'story',...point})}));
  assert.deepEqual(at(7,{wave:8,story:'vigil'}),[1,2,3,4,5,6,7,8]);assert.deepEqual(at(7,{wave:8,story:'embassy'}),[1,2,3,4,5,6,7,8,9]);assert.deepEqual(at(7,{wave:8}),[1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(at(9,{wave:10,story:'tether'}).slice(-2),[12,13]);assert.deepEqual(at(9,{wave:10}).slice(-2),[13,14]);assert.deepEqual(at(0,{wave:1}),[1]);
  for(const bad of [{wave:'8'},{wave:99},{wave:null,story:{}},{wave:8,mode:'rush'},{wave:8,story:'other'}])assert.deepEqual(open(game({saved:oldSave(7,{mode:'story',...bad})})),[1,2,3,4,5,6,7,8],JSON.stringify(bad));
  const g=game({saved:oldSave(7,{mode:'story',wave:8})});g.a.profile.checkpoint=null;g.a.saveProfile();assert.ok(open(game({saved:JSON.parse(g.storage.get(KEY))})).includes(10),'It is kept after the run is gone');
});
check('saves','a new game keeps every opened mission, with an empty Garage too',()=>{
  const g=game({saved:oldSave(8)}),before=open(g);g.a.start('story');g.a.goMenu();assert.deepEqual(open(g),before);
});
check('saves','a locked mission cannot be started or loaded in any way',()=>{
  const g=game({saved:oldSave(7)}),{a}=g;a.openMissionSelect();a.startLevelReplay(a.levelList[8]);assert.equal(a.state,'missions');a.start('replay',8,undefined,'vigil');assert.equal(a.runActive,false);a.start('replay',8);assert.equal(a.runActive,false);
  const yes=game({saved:oldSave(8)});yes.a.start('replay',8,undefined,'vigil');const point=plain(yes.a.profile.checkpoint);assert.ok(yes.a.validateRunCheckpoint(point));assert.equal(a.validateRunCheckpoint(point),null);
  for(const change of [{story:'other'},{story:'flight'},{wave:10},{mode:'rush'},{startWave:1}])assert.equal(yes.a.validateRunCheckpoint({...point,...change}),null,JSON.stringify(change));
});
check('saves','the last flight opens by itself, without a run and without replacing one',()=>{
  const g=game({saved:oldSave(10)});g.a.start('story');g.a.goMenu();const saved=JSON.stringify(g.a.profile.checkpoint);cards(g)[15].onclick();assert.deepEqual(g.flights,[1]);assert.equal(g.a.state,'missions');assert.equal(g.a.runActive,false);assert.equal(JSON.stringify(g.a.profile.checkpoint),saved);
});

// Flies one story level the way a careful player does, to its real end.
const safe=(a,look)=>{a.player.inv=1;look?.()};
const run=(a,until,look,max=300)=>{let n=0;while(!until()&&a.state==='playing'&&n++<max*60){a.update(step);safe(a,look)}return n/60};
const fell=a=>{for(let i=0;i<4000&&a.foe;i++){if(!a.foe.ritual)a.foe.hp=Math.min(a.foe.hp,1);a.player.inv=1;a.foe.hp-=a.foe.ritual?0:1;if(a.foe.hp<=0)a.defeatEnemy(a.foe);a.update(step)}};
const fly={
  exodus(a){run(a,()=>a.foe,null,150);run(a,()=>a.foe?.intro<=0,null,8);a.foe.hp=a.foe.max*.49;run(a,()=>!a.story,()=>{if(a.story?.step==='after')a.player.x=Math.min(920,a.player.x+4)},60)},
  vigil(a){run(a,()=>a.foe,()=>{const s=a.story,p=a.player,gx=s.page?.mode==='wait'?s.page.lamp.at-s.pan:200;p.x+=Math.max(-5,Math.min(5,gx-p.x));p.y+=Math.max(-5,Math.min(5,300-p.y))},420);fell(a);run(a,()=>!a.story,()=>{if(a.story?.step==='after')a.player.x=Math.min(860,a.player.x+4)},100)},
  embassy(a){run(a,()=>a.foe,null,170);fell(a);run(a,()=>!a.story,null,60)},
  kite(a){run(a,()=>!a.story,()=>{const e=a.enemies.filter(e=>!e.dead&&e.y>5&&e.x<900).sort((x,y)=>(y.kite?.risk||0)-(x.kite?.risk||0))[0];if(e&&Math.round(a.clock*60)%12===0)e.hp-=1.1},330)},
  tether(a){run(a,()=>!a.story,()=>{if(a.story?.hold?.age>1.5)for(let i=0;i<2;i++){a.keys.add('KeyZ');a.update(step);a.keys.delete('KeyZ');for(let n=0;n<12;n++)a.update(step)}},260)}
};
for(const id of Object.keys(fly))check('flights',id+': briefing, flight, end, and once more',()=>{
  const g=game({seed:4,saved:oldSave(10)}),{a,find}=g,before=plain(a.profile.progress),runs=a.profile.lifetime.runs,name=g.sandbox['Starfighter'+id[0].toUpperCase()+id.slice(1)].stage.name;
  cards(g)[STORY[id]].onclick();assert.equal(a.state,'briefing');assert.equal(find('#briefing-title').textContent,name);
  for(const part of ['mode','title','sector','copy','headline','record','hazard','elite','apex','card-label']){const text=find('#briefing-'+part).textContent;assert.ok(text&&!/undefined|null/.test(text),part+': '+text)}
  assert.match(find('#briefing-card-label').textContent,new RegExp('MISSION '+String(STORY[id]+1).padStart(2,'0')));
  find('#briefing-depart-btn').onclick();assert.equal(a.state,'playing');assert.equal(a.runMode,'replay');assert.equal(a.visit,id);assert.equal(a.story.stage.name,name);assert.equal(a.currentStage(),a.story.stage);
  const time=()=>a.clock;fly[id](a);assert.equal(a.state,'complete','It ends here: '+a.state+' '+time());assert.equal(a.story,null);assert.equal(a.runActive,false);assert.equal(a.profile.checkpoint,null);
  {const line=find('#complete-subtitle').textContent;assert.ok(line===name||line.startsWith(name+'   /   '),'The level name, then its ship skin goal (v300.13): '+line)}assert.equal(a.profile.lifetime.runs,runs+1);assert.equal(a.profile.lastRun.mode,'replay');assert.equal(a.profile.lastRun.result,'complete');
  assert.deepEqual(plain(a.profile.progress.missionsCleared),before.missionsCleared);assert.equal(a.profile.progress.storyCleared[id],true);assert.deepEqual(g.films,[],'Replays show no films');
  find('#complete-retry-btn').onclick();assert.equal(a.state,'playing');assert.equal(a.visit,id);assert.equal(a.story.stage.name,name);assert.equal(a.clock,0);return Math.round(a.profile.lastRun.duration)+' seconds'
});
check('flights','a replay can be left, loaded, restarted and lost without leaving its level',()=>{
  for(const id of Object.keys(fly)){
    const g=game({seed:2,saved:oldSave(10)}),{a}=g;cards(g)[STORY[id]].onclick();a.departMission();run(a,()=>a.clock>3,null,8);
    a.goMenu();assert.match(a.checkpointLabel(a.profile.checkpoint),/MISSION REPLAY · \d\d /);const again=game({saved:JSON.parse(g.storage.get(KEY))});assert.equal(again.find('#load-game-btn').disabled,false);
    again.a.loadGame();assert.equal(again.a.runMode,'replay');assert.equal(again.a.visit,id);assert.equal(again.a.story.stage.story,id);
    again.a.restartRunFromStart();assert.equal(again.a.visit,id);assert.equal(again.a.story.stage.story,id);assert.equal(again.a.runMode,'replay');
    again.a.player.hp=1;again.a.player.shield=0;again.a.player.inv=0;again.a.player.evade=0;again.a.damage(5);assert.equal(again.a.state,'gameover');assert.ok(!/undefined/.test(again.find('#retry-details').textContent));
    again.find('#retry-btn').onclick();assert.equal(again.a.state,'playing');assert.equal(again.a.visit,id);assert.equal(again.a.story.stage.story,id)
  }
});
check('flights','the ten numbered missions still replay as before, without a story level in front',()=>{
  const g=game({saved:oldSave(10)}),{a}=g;a.levelList.forEach(level=>{if(level.story)return;a.openMissionSelect();a.startLevelReplay(level);a.departMission();assert.equal(a.state,'playing');assert.equal(a.wave,level.wave);assert.equal(a.story,null);assert.equal(a.visit,null);a.goMenu()})
});
check('flights','in the story each one is remembered, and the story goes on',()=>{
  const g=game({seed:4}),{a}=g;a.start('story');assert.equal(a.profile.progress.storyCleared.exodus,false);fly.exodus(a);assert.equal(a.state,'playing');assert.equal(a.runMode,'story');assert.equal(a.currentStage().id,1);assert.equal(a.profile.progress.storyCleared.exodus,true);
  assert.deepEqual(open(game({saved:JSON.parse(g.storage.get(KEY))})),[1],'It is saved at once')
});
check('flights','a replay of Exodus Lane may drop crystals, and the story flight still does not',()=>{
  const kinds=mode=>{const g=game({seed:7,saved:oldSave(10)}),{a}=g,found=new Set();if(mode==='story')a.start('story');else a.start('replay',1,undefined,'exodus');a.player.pod.owned=false;run(a,()=>a.story.zone===1,()=>{for(const e of a.enemies)if(e.x<800)e.hp=0;for(const p of a.pickups)found.add(p.type)},80);return found};
  assert.ok(kinds('replay').has('crystal'));assert.ok(!kinds('story').has('crystal'))
});
console.log(`${passed} replay groups passed, ${failed} failed`);process.exitCode=failed?1:0;
