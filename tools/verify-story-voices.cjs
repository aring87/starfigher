#!/usr/bin/env node
'use strict';
// The recorded cast: files, timing on every shot, pause, mute and missing lines, then the radio
// calls and the talks after a boss, which must never change how an encounter plays.
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto'),Module=require('module'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name));
const story=require('../assets/story/scenes.js'),record=JSON.parse(read('tools/story-voice-assets.json')),cuts=JSON.parse(read('tools/story-voice-cuts.json'));
const fileOf=id=>'assets/audio/story/voices/'+id.toLowerCase().replace('.','-')+'.ogg';
const films=story.chapters.flatMap(c=>c.shots.map((s,i)=>({...s,where:c.title+' '+(i+1)})));
const saved=[story.endings['mara-lives'].emitter,...story.endings['mara-lives'].farewell].map((s,i)=>({...s,where:'Saved ending '+(i+1)}));
const calls=Object.values(story.radio).flat();
// The six story levels bring their own calls.
const packs={};for(const name of ['exodus-lane','kite-station','tether-line','long-vigil','silent-embassy']){const window={};vm.runInNewContext(read(name+'.js').toString(),{window,Math});packs[name]=Object.values(window)[0].calls}
const levelCalls=Object.values(packs).flat();
const near=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-6,`${message}: ${a} vs ${b}`);
let passed=0;
async function test(name,run){await run();passed++;console.log('PASS '+name)}

// ---- the score alone, with a recording audio graph
class Param{
  constructor(){this.value=0;this.events=[]}
  setValueAtTime(v,t){this.events.push(['set',v,t])}linearRampToValueAtTime(v,t){this.events.push(['line',v,t])}
  exponentialRampToValueAtTime(){}setTargetAtTime(v,t){this.events.push(['target',v,t])}cancelScheduledValues(){}
}
function score({missing=[]}={}){
  const window={fetch:async url=>missing.some(name=>url.includes(name))?{ok:false}:{ok:true,arrayBuffer:async()=>Uint8Array.from(Buffer.from(url)).buffer}};
  vm.runInNewContext(read('assets/story/score.js').toString(),{window,setTimeout:()=>0});
  const nodes=[],make=kind=>{
    const node={kind,to:[],gain:new Param(),frequency:new Param(),delayTime:new Param(),Q:new Param(),
      connect(next){node.to.push(next);return next},disconnect(){},start(t,into=0){node.begin=t;node.into=into},stop(t){node.end=t}};
    nodes.push(node);return node;
  };
  const byFile=new Map(Object.keys(record).map(id=>[fileOf(id),id]));
  const context={currentTime:10,sampleRate:48000,state:'running',destination:{},
    createGain:()=>make('gain'),createOscillator:()=>make('osc'),createBufferSource:()=>make('buffer'),createDelay:()=>make('delay'),createBiquadFilter:()=>make('filter'),
    createBuffer:(ch,length)=>({getChannelData:()=>new Float32Array(length)}),
    decodeAudioData:async bytes=>{const id=byFile.get(Buffer.from(bytes).toString());return {id,duration:id?record[id].seconds:.3}}};
  for(const kind of ['Gain','Oscillator','BufferSource','Delay','BiquadFilter']){const create=context['create'+kind];context['create'+kind]=()=>Object.assign(create(),{context})}
  const api=window.StarfighterScore,player=api.create();
  return {api,context,nodes,player,
    play(s,offset=0,fx=1.025){nodes.length=0;player.play({context,music:.3,fx},s,offset)},
    spoken:()=>nodes.filter(n=>n.kind==='buffer'&&n.begin!==undefined&&n.buffer.id)};
}

// ---- the real game in a disposable pilot, with a cast that records what it was asked to say
const filename=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(filename,'utf8');support=support.slice(0,support.indexOf('\ntest('));
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  get radio(){return radio},get duck(){return sfx.speech?.gain},get stageIntro(){return stageIntro},
  seed(n){Math.random=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}},
  post(n){this.mission(n);miniBossSpawned=true;miniBoss=null;enemies.length=0;stagePostEliteClock=0},get clock(){return t},get talk(){return victoryDelay?.talk},get kite(){return kiteClock},get relay(){return relay},
  mission(n){wave=n;t=0;miniBossSpawned=false;stagePostEliteClock=-1;boss=miniBoss=null;beginStage(false);state='playing'},
  snapshot(){return JSON.stringify([t,score,stageIntro,stageApexIntro,stagePostEliteClock,spawn,stageHazardClock,player.x,player.y,player.hp,player.inv,
    enemies.map(e=>[e.x,e.y,e.hp]),enemyShots.map(s=>[s.x,s.y,s.vx,s.vy]),stageHazards.map(h=>[h.x,h.y]),
    boss&&[boss.x,boss.y,boss.hp,boss.phase,boss.cool,boss.intro],miniBoss&&[miniBoss.x,miniBoss.y,miniBoss.hp,miniBoss.cool],particles.length,debris.length])},
`);
const isolated=new Module(filename,module);isolated.filename=filename;isolated.paths=Module._nodeModulePaths(__dirname);
isolated._compile(support+'\nmodule.exports={createGame};\n',filename);
const {createGame}=isolated.exports,STEP=1/120;
function pilot({cast=true,ready=true,storage}={}){
  const said=[],stops=[];let loaded=ready;
  const g=createGame({ruleset:'streamlined-v1',initialStorage:storage,prepare(s){
    if(!cast)return;
    s.StarfighterStory=story;
    s.StarfighterScore={voice:{
      prepare:async()=>{},pending:()=>!loaded,buffer:(c,id)=>loaded===true?{duration:record[id].seconds}:null,
      play(c,output,id,{into=0,gain=1}={}){
        if(loaded!==true)return null;
        const line={id,into,gain,output};said.push(line);
        return {stop(fade){stops.push(id);line.stopped=true;line.cut=g.api.radio.current?.age<record[id].seconds}}
      }}};
  }});
  g.api.start('story');
  const run=seconds=>{for(let i=0;i<Math.round(seconds/STEP)&&g.api.state==='playing';i++){g.api.player.inv=9;g.api.update(STEP)}};
  return {...g,a:g.api,said,stops,run,ids:()=>said.map(l=>l.id),setLoaded(v){loaded=v}};
}
function lastBoss(options={}){
  const p=pilot(options);p.a.mission(10);if(options.epic!==undefined)p.a.setEpicEncounter({id:options.epic,wave:10,used:false});
  p.a.beginApexArrival();p.run(9);assert.ok(p.a.boss,'The boss is on screen');
  // Hold the boss still at a chosen health so only the thresholds decide what is said.
  p.at=(share,seconds)=>{for(let i=0;i<Math.round(seconds/STEP);i++){p.a.boss.hp=p.a.boss.max*share;p.a.player.inv=9;p.a.update(STEP)}};
  return p;
}

(async()=>{
  await test('All 209 lines are shipped, unchanged, and used exactly once',()=>{
    const used=[...films,...saved].map(s=>s.voice).filter(Boolean).concat([...calls,...levelCalls].map(c=>c.voice)).sort();
    assert.equal(new Set(used).size,used.length,'No line plays in two places');
    assert.deepEqual(used,Object.keys(record).sort());assert.equal(used.length,209);
    // A line is either cut from a master here, or was finished elsewhere and says where it came from.
    assert.deepEqual(used.filter(id=>!record[id].from),Object.keys(cuts).sort());
    const folder=fs.readdirSync(path.join(root,'assets/audio/story/voices')).sort();
    assert.deepEqual(folder.filter(name=>!name.startsWith('ls-')),used.map(id=>path.basename(fileOf(id))).sort());
    for(const id of used){
      const bytes=read(fileOf(id)),head=bytes.indexOf('OpusHead');
      assert.equal(bytes.length,record[id].bytes,id);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record[id].sha256,id);
      assert.equal(bytes.toString('latin1',0,4),'OggS');assert.equal(bytes[head+9],1,'mono');
      const last=bytes.lastIndexOf('OggS'),length=(Number(bytes.readBigInt64LE(last+6))-bytes.readUInt16LE(head+10))/48000;
      assert.ok(Math.abs(length-record[id].seconds)<.03,`${id} runs ${length} s`);
      assert.ok(record[id].level>-26&&record[id].level<-19,id+' level');assert.ok(record[id].peak<-3.5,id+' peak');
    }
  });
  await test('Every spoken shot has its line, and the shot lasts until the line is finished',()=>{
    for(const s of [...films,...saved]){
      assert.equal(!!s.voice,!s.line.startsWith('['),s.where);
      if(!s.voice)continue;
      const end=(s.voiceAt??.25)+record[s.voice].seconds;
      assert.ok(end<=s.seconds,`${s.where} ends ${end} of ${s.seconds}`);assert.ok(s.seconds-end<2.6,s.where+' does not drag');
    }
  });
  await test('Only the sisters use her name, and the machine always says Peregrine',()=>{
    for(const s of [...films,...saved,...[...calls,...levelCalls].map(c=>({...c,speaker:c.name,where:c.voice}))]){
      const who=s.speaker.toLowerCase(),machine=who.includes('conductor')&&!who.includes('mara')||who.startsWith('mara?');
      if(/Kira/.test(s.line))assert.ok(/^(mara|kira)/.test(who)&&!machine,s.where);
      if(/Peregrine/.test(s.line))assert.ok(machine||/flight control|flight computer|dr\. sen|kira/.test(who),s.where);
    }
  });
  await test('The film ends with Mara dying, and the other ending is kept ready for a choice',()=>{
    assert.equal(story.ending,'mara-dies');
    assert.deepEqual(story.chapters.at(-1).shots,story.epilogue('mara-dies'));
    const other=story.epilogue('mara-lives');assert.equal(other[0].voice,'A.1');assert.equal(other.at(-1).cue,'two');
    for(const s of other)assert.ok(story.frames[s.art]&&s.seconds>0);
  });
  await test('In a film each line starts on time, music steps back under it, and a pause resumes mid-sentence',async()=>{
    const t=score();
    for(const s of films.filter(s=>s.voice)){
      await t.api.voice.prepare(t.context,[s.voice]);t.play(s);
      const [line]=t.spoken(),from=s.voiceAt??.25;
      assert.equal(line.buffer.id,s.voice);near(line.begin,10.025+from,s.where);assert.equal(line.into,0);
      near(line.to[0].gain.events[0][1],1.15,s.where+' level');
      const bed=t.nodes.find(n=>n.gain.events.some(e=>e[1]===.5&&e[0]!=='target'));
      near(bed.gain.events.find(e=>e[1]===.5)[2],10.025+(from<.2?0:from),s.where+' music steps back');
      near(bed.gain.events.at(-1)[2],10.025+from+record[s.voice].seconds+.25,s.where+' music returns');
      t.play(s,from+1);const again=t.spoken()[0];
      if(record[s.voice].seconds>1.1){near(again.into,1,s.where+' resumes');near(again.begin,10.025,s.where)}
      t.play(s,from+record[s.voice].seconds+.01);assert.equal(t.spoken().length,0,s.where+' never repeats');
    }
  });
  await test('With effects at zero nothing is said, and a missing line leaves its caption and effects alone',async()=>{
    const t=score({missing:['1-1.ogg']}),s=films[0];
    await t.api.voice.prepare(t.context,[s.voice]);assert.equal(t.api.voice.pending(t.context,s.voice),false,'The picture does not wait for it');
    t.play(s);assert.equal(t.spoken().length,0);
    const u=score();await u.api.voice.prepare(u.context,[s.voice]);u.play(s,0,0);assert.equal(u.spoken().length,0);
    await u.api.voice.prepare(u.context,['1.2']);assert.equal(u.api.voice.buffer(u.context,'1.1'),null,'Earlier lines leave memory');
  });
  await test('Every mission opens with its own lines, one voice at a time',()=>{
    for(let mission=1;mission<=10;mission++){
      const p=pilot();p.a.mission(mission);p.run(19.5);
      assert.deepEqual(p.ids(),[,['O.18','M.6'],['O.19'],['O.20'],['O.31','M.11'],['O.32'],['M.22','M.23','M.24'],['R.1','M.112','M.113'],['R.2','M.64','M.65'],['M.81','M.82','M.83','M.84','M.85'],['O.65']][mission],'Mission '+mission);
      assert.ok(p.said.every(l=>l.output===p.a.sfx.master&&l.into===0));
      assert.equal(p.a.radio.current,null);assert.equal(p.a.radio.duck,0);assert.equal(p.a.soundtrack.volume,.3);p.a.draw();
    }
  });
  await test('The last boss speaks on arrival, at half health, when Mara breaks in, and near the end',()=>{
    for(const epic of [undefined,0,1]){
      const p=lastBoss({epic});assert.deepEqual(p.ids(),['B.1','B.2'],'arrival');
      p.at(.6,2);assert.equal(p.said.length,2);
      p.at(.49,2);assert.equal(p.ids().at(-1),'B.3');assert.equal(p.said.at(-1).stopped,undefined);
      p.at(.34,2);assert.deepEqual(p.ids().slice(2),['B.3','B.4'],'Mara cuts the machine off');assert.ok(p.said[2].stopped);
      p.at(.1,2);assert.equal(p.ids().at(-1),'B.4','The machine waits for her to finish');
      p.at(.1,7);assert.deepEqual(p.ids(),['B.1','B.2','B.3','B.4','B.5']);
      const boss=p.a.boss;p.a.handleBossDefeat(boss);p.a.update(STEP);
      assert.ok(p.said.at(-1).stopped,'The final shot ends the line');assert.equal(p.a.radio.current,null);assert.equal(p.a.radio.duck,0);
    }
  });
  await test('A very strong build hears Mara, never a queue of old lines',()=>{
    const p=lastBoss();p.at(.05,9);assert.deepEqual(p.ids().slice(2),['B.4','B.5'].filter(id=>p.ids().includes(id)));
    assert.ok(p.ids().length<=4);
  });
  await test('Pause stops the voice at once and resuming carries on from the same word',()=>{
    const p=pilot();p.a.mission(7);p.run(3);assert.ok(p.a.radio.duck>.9);assert.ok(p.a.soundtrack.volume<.2);
    const age=p.a.radio.current.age;p.a.pause();p.a.loop(0);
    assert.ok(p.said[0].stopped);assert.equal(p.a.soundtrack.volume,.3,'Music is back at the chosen level');
    p.a.pause();p.run(.1);assert.equal(p.said.length,2);assert.ok(Math.abs(p.said[1].into-age)<.03,'into '+p.said[1].into);
  });
  await test('With sound off, or a line still loading or missing, the caption plays without the voice',()=>{
    const quiet=pilot({storage:[['starfighterMuted','true']]});quiet.a.mission(7);quiet.run(2);
    assert.equal(quiet.said.length,0);assert.ok(quiet.a.radio.current.length>2);quiet.a.draw();
    const slow=pilot({ready:false});slow.a.mission(8);slow.run(1);assert.equal(slow.a.radio.current.length,0,'It waits');slow.a.draw();
    slow.setLoaded(true);slow.run(.1);assert.deepEqual(slow.ids(),['R.2']);
    const never=pilot({ready:false});never.a.mission(8);never.run(3.2);assert.equal(never.said.length,0);assert.ok(never.a.radio.current.length>2,'Then the caption goes on alone');
    never.run(14);assert.equal(never.a.radio.current,null);
  });
  await test('Rush, replays and the boss lab stay silent, and a new mission clears an unfinished call',()=>{
    const p=pilot();p.a.start('rush');p.a.setWave(10);p.a.makeBoss();p.run(3);assert.equal(p.said.length,0);
    p.a.startBossLab();p.run(2);assert.equal(p.said.length,0);
    const q=pilot();q.a.mission(7);q.run(2);q.a.mission(2);assert.ok(q.said[0].stopped);q.run(3);assert.deepEqual(q.ids(),['R.1','O.19']);
  });
  await test('Every encounter plays exactly the same with and without the voices',()=>{
    for(const mission of [1,2,3,4,5,6,7,8,9,10]){
      const pair=[true,false].map(cast=>{
        const p=pilot({cast}),log=[];p.a.seed(77);p.a.mission(mission);
        const go=n=>{for(let i=0;i<n;i++){p.a.player.inv=9;p.a.update(STEP);if(i%60===0)log.push(p.a.snapshot())}};
        go(120*(mission<8?26:12));
        if(mission===8||mission===10){p.a.beginApexArrival();go(120*8);for(const share of [.8,.49,.34,.1]){p.a.boss.hp=p.a.boss.max*share;go(120*4)}}
        return {log,said:p.said.length};
      });
      assert.ok(pair[0].said>=1&&pair[1].said===0);assert.deepEqual(pair[0].log,pair[1].log,'Mission '+mission);
    }
  });
  // ---- lines heard on the way, and the talks after a boss
  const placed={1:{carrier:['M.7']},2:{glassworks:['M.9','M.10']},4:{lightless:['M.12'],geode:['M.13','M.14','M.15','M.16']},5:{clearing:['M.17','M.18']},6:{throat:['O.33']},7:{calls:['M.25','M.26','M.27']},8:{scar:['M.66','M.67','M.68']}};
  await test('Lines about a place are said in that place, in order, and are over before the boss arrives',()=>{
    for(const [mission,places] of Object.entries(placed))for(const [zone,ids] of Object.entries(places)){
      const p=pilot();p.a.mission(+mission);
      const late=['geode','clearing'].includes(zone);if(late)p.a.post(+mission);else p.run(18);
      if(late){p.said.length=0;p.run(35)}else p.run(29.6);
      assert.deepEqual(p.ids().filter(id=>ids.includes(id)),ids,mission+' '+zone);assert.equal(p.a.radio.current,null,mission+' '+zone+' is over');
    }
  });
  await test('Mara hears the dishes only once one is lit, and never before she has explained them',()=>{
    const p=pilot();p.a.mission(7);p.run(19);p.a.relay.lit=1;p.run(3);assert.ok(!p.ids().includes('M.28'));p.run(12);assert.equal(p.ids().at(-1),'M.28');
    const q=pilot();q.a.mission(7);q.run(44);if(!q.a.relay.lit)assert.ok(!q.ids().includes('M.28'));
  });
  const beaten=(mission,options)=>{const p=pilot(options);p.a.post(mission);p.run(2);p.a.beginApexArrival();p.run(9);assert.ok(p.a.boss);p.said.length=0;p.a.handleBossDefeat(p.a.boss);p.from=p.a.clock;return p};
  const talks={5:['M.19','M.20','M.21'],7:['M.29','M.30','M.31','M.32','M.33','M.114'],8:['M.74','M.75','M.76','M.77','M.78','M.79','M.80'],9:['M.86','M.87','M.88','M.89','M.90','M.91','M.92','R.3','R.4']};
  await test('After a boss they talk to the end, nothing can hurt the ship, and then the Garage opens',()=>{
    for(const [mission,ids] of Object.entries(talks)){
      const p=beaten(+mission);assert.ok(p.a.talk,'Mission '+mission);let most=0;
      for(let i=0;i<120*80&&p.a.state==='playing';i++){p.a.update(STEP);most=Math.max(most,p.a.enemies.length,p.a.enemyShots.length);if(p.a.talk?.open&&!p.a.talk.done)assert.ok(p.a.player.inv>0)}
      assert.deepEqual(p.ids(),ids,'Mission '+mission);assert.deepEqual(p.said.filter(l=>l.cut).map(l=>l.id),[],'Every line is finished');
      const spoken=ids.reduce((n,id)=>n+record[id].seconds,0);assert.ok(p.a.state!=='playing');assert.ok(p.a.clock-p.from<spoken+18,`Mission ${mission} takes ${(p.a.clock-p.from).toFixed(1)} s`);
      assert.equal(p.a.radio.duck,0);assert.equal(p.a.soundtrack.volume,.3,'The music is back');
    }
    for(const mission of [1,2,3,4,6]){const p=beaten(mission);assert.equal(p.a.talk,undefined);p.run(4);assert.equal(p.said.length,0);assert.ok(p.a.state!=='playing'&&p.a.clock-p.from<2.2,'Mission '+mission+' goes straight on')}
  });
  await test('Holding fire moves on, a tap or a trigger held since the fight does not',()=>{
    const p=beaten(8),fire=down=>down?p.a.keys.add('Space'):p.a.keys.delete('Space');
    fire(true);p.run(5);assert.ok(!p.a.talk.done,'The trigger was already down');fire(false);p.run(.2);
    fire(true);p.run(.3);fire(false);p.run(.2);assert.ok(!p.a.talk.done,'A tap is not enough');
    fire(true);p.run(.8);fire(false);p.run(3);assert.ok(p.a.state!=='playing');assert.ok(p.said.at(-1).cut);assert.ok(p.said.length<talks[8].length);
  });
  await test('A pause holds the talk, and without sound it can still be read',()=>{
    const p=beaten(7);p.run(4);const age=p.a.talk.age;p.a.pause();for(let i=0;i<600;i++)p.a.loop(i*16);assert.equal(p.a.talk.age,age);p.a.pause();p.run(1);assert.ok(p.a.talk.age>age);
    const q=beaten(7,{storage:[['starfighterMuted','true']]});q.run(80);assert.equal(q.said.length,0);assert.ok(q.a.state!=='playing');
  });
  await test('In Mission 9 the clock reaches four only after Kira says goodbye, and the swarm lets her go when Mara says so',()=>{
    const p=beaten(9);let four=0,parted=0;
    for(let i=0;i<120*60&&p.a.state==='playing';i++){p.a.update(STEP);if(!four&&p.a.kite.now>=28){four=1;assert.ok(p.ids().includes('M.87')&&!p.ids().includes('M.89'))}if(!parted&&p.a.kite.parted){parted=1;assert.ok(p.ids().includes('M.89'))}}
    assert.ok(four&&parted);
  });
  console.log(`${passed} story voice checks passed, 0 failed.`);
  console.log('Scope: shipped files, timing and game logic. How the acting sounds is a separate, human check.');
})().catch(error=>{console.error(error);process.exitCode=1});
