#!/usr/bin/env node
'use strict';
// Exercise the actual production SFX class with the actual sample bank and
// shipped sample bytes. Recording nodes prove scheduling/routing, not audition quality.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),Samples=require('../sfx-samples.js');
const assetReport=JSON.parse(fs.readFileSync(path.join(root,'artifacts/final-sfx-assets.json'),'utf8'));
const keys=Object.keys(Samples.manifest),files=new Map();
for(const key of keys)files.set(key,fs.readFileSync(path.join(root,Samples.manifest[key])));

function decodeWav(bytes){
  const data=Buffer.from(bytes);
  const mp3Key=keys.find(name=>Samples.manifest[name].endsWith('.mp3')&&files.get(name).equals(data));
  if(mp3Key){
    assert.ok(data.toString('ascii',0,3)==='ID3'||(data[0]===255&&(data[1]&224)===224),'MP3 header exists');
    if(mp3Key==='cannon-charging'){
      // A time ramp makes the exact cut and loop positions observable without an MP3 decoder.
      const channel=Float32Array.from({length:48000*4},(_,i)=>i/48000);
      return {key:mp3Key,sampleRate:48000,numberOfChannels:2,length:channel.length,getChannelData:()=>channel};
    }
    return {key:mp3Key};
  }
  assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WAVE');
  let format,pcm;
  for(let at=12;at+8<=data.length;){
    const kind=data.toString('ascii',at,at+4),size=data.readUInt32LE(at+4),end=at+8+size;
    assert.ok(end<=data.length,'WAV chunk fits its file');
    if(kind==='fmt ')format=data.subarray(at+8,end);
    if(kind==='data')pcm=data.subarray(at+8,end);
    at=end+(size%2);
  }
  assert.ok(format&&pcm,'WAV format and PCM chunks exist');
  assert.equal(format.readUInt16LE(0),1,'Shipped sample is PCM');assert.equal(format.readUInt16LE(14),16);
  const numberOfChannels=format.readUInt16LE(2),sampleRate=format.readUInt32LE(4),blockAlign=format.readUInt16LE(12);
  assert.equal(blockAlign,numberOfChannels*2);
  const length=pcm.length/blockAlign;
  assert.ok(Number.isInteger(length)&&length>0);
  const key=keys.find(name=>files.get(name).equals(data));assert.ok(key,'Decoded bytes came from a shipped sample');
  return{key,numberOfChannels,sampleRate,length,duration:length/sampleRate};
}

// Reuse the old suite's class extraction and graph fixture without running its
// tests or modifying its source. Only the mock gets decoding and disconnection.
const clarityPath=path.join(__dirname,'verify-audio-clarity.cjs');
const clarity=fs.readFileSync(clarityPath,'utf8'),fixtureEnd=clarity.indexOf('let passed=0;');
assert.ok(fixtureEnd>0,'Native audio suite exposes its fixture before its tests');
function replaceOnce(source,before,after){assert.ok(source.includes(before),'Fixture marker exists: '+before);return source.replace(before,after)}
let fixtureSource=clarity.slice(0,fixtureEnd);
fixtureSource=replaceOnce(fixtureSource,'function fixture(){','function fixture(sampleAPI){');
fixtureSource=replaceOnce(fixtureSource,'window:{AudioContext}','window:{AudioContext,StarfighterSfxSamples:sampleAPI}');
fixtureSource=replaceOnce(fixtureSource,"'gain','frequency','Q'","'playbackRate','gain','frequency','Q'");
fixtureSource=replaceOnce(fixtureSource,"const node=new Node(kind);this.nodes.push(node);return node","const node=new Node(kind);node.context=this;this.nodes.push(node);return node");
fixtureSource=replaceOnce(fixtureSource,"resume(){this.state='running';return Promise.resolve()}","decodeAudioData(bytes){this.decodeCount=(this.decodeCount||0)+1;return Promise.resolve(decodeWav(bytes))}\n    resume(){this.state='running';return Promise.resolve()}");
const shared={exports:{}};
vm.runInNewContext(fixtureSource+'\nNode.prototype.disconnect=function(){this.disconnects=(this.disconnects||0)+1};\nmodule.exports={fixture};',{
  require,module:shared,__dirname,__filename:clarityPath,decodeWav,console,
},{filename:clarityPath});
const fixture=shared.exports.fixture;
const response=url=>{
  const key=keys.find(name=>Samples.manifest[name]===url);assert.ok(key,'Only local manifest paths are requested');
  const bytes=files.get(key);
  return{ok:true,arrayBuffer:()=>Promise.resolve(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))};
};
function makeFixture(fetcher=response){
  const requests=[];
  const f=fixture({create:()=>Samples.create({fetcher:url=>{requests.push(url);return fetcher(url)}})});
  return Object.assign(f,{requests});
}
async function ready(){const f=makeFixture();f.sfx.init();assert.equal(await f.sfx.samples.prepare(f.sfx.c),true);return f}
const sampleNodes=c=>c.nodes.filter(node=>node.kind==='buffer'&&node.buffer?.key);
const oscillators=c=>c.nodes.filter(node=>node.kind==='oscillator');
const outputOf=source=>source.connections[0].connections[0];
const activeSamples=c=>sampleNodes(c).filter(node=>node.onended&&!node.stops.length);
const mapped=[
  ['impact','field-impact',.12,'detail'],['armorHit','armor-hit',.11,'detail'],['weakOpen','core-open',.096,'detail'],['coreHit','core-hit',.135,'detail'],
  ['podBlock','force-block',.18,'detail'],['shield','shield-hit',.115,'master'],
  ['podDetach','pod-detach',.18,'detail'],['podRecall','pod-recall',.18,'detail'],['podAttach','pod-attach',.18,'detail'],
  ['hurt','hull-hit',.15,'master'],['weakBreak','core-break',.16,'master'],
  ['tentacleBreak','core-break',.16,'master'],['pickup','pickup-confirm',.11,'detail'],
  ['enemyBreak','boss-destruction',.19,'master'],['shot','charged-cannon-discharge',.15,'detail'],
  ['lastSignal','last-signal',.46,'master'],['delta','delta-activation',.12,'master'],
  ['laser','enemy-laser-sweep',.132,'detail'],
  ['bellBuoyPulse','bell-buoy-pulse',.153*10**(2/20),'detail'],
  ['stitchwingRepair','stitchwing-repair',.14,'detail'],
  ['launch','peregrine-launch',.138,'detail'],
  ['beam','sustained-beam',.204,'detail'],
  ['beamOverheat','beam-overheat',.13,'detail'],
  ['powerup','combat-powerup',.13,'detail'],
  ['upgrade','recovery-upgrade',.119,'detail'],
  ['skill','skill-unlock',.121,'detail'],
  ['menu','menu-button',.088,'detail'],
  ['gameover','game-over',.145,'master'],
];
const deferred=()=>{let resolve;return{promise:new Promise(done=>resolve=done),resolve:value=>resolve(value)}};
let passed=0;
async function test(name,work){await work();passed++;console.log('PASS '+name)}

(async()=>{
  await test('all shipped samples match the asset report and prefetch defers device/decode work',async()=>{
    assert.equal(keys.length,39);assert.equal(Object.keys(assetReport.assets).length,keys.length);
    for(const key of keys){
      const bytes=files.get(key),record=assetReport.assets[key],decoded=decodeWav(bytes);
      assert.equal(record.output,Samples.manifest[key]);assert.equal(record.bytes,bytes.length);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256);
      if(Samples.manifest[key].endsWith('.mp3'))continue;
      const stereo=['armor-hit','core-hit','delta-activation','pod-detach','pod-recall','pod-attach','primary-cannon','enemy-shot','enemy-shot-heavy','field-impact','enemy-break','core-open','miniboss-entrance','enemy-laser-sweep','bell-buoy-pulse','stitchwing-repair','peregrine-launch','sustained-beam','beam-overheat','combat-powerup','recovery-upgrade','skill-unlock','menu-button','game-over'].includes(key);
      assert.equal(decoded.numberOfChannels,stereo?2:1);
      assert.equal(decoded.sampleRate,stereo?44100:48000);
      assert.equal(decoded.length,record.outputInfo.frames);assert.equal(decoded.duration,record.outputInfo.duration);
    }
    const f=makeFixture();assert.equal(await f.sfx.samples.prefetch(),true);
    assert.equal(f.contexts.length,0);assert.equal(f.requests.length,keys.length);
    f.sfx.init();await f.sfx.samples.prepare(f.sfx.c);f.sfx.init();await f.sfx.samples.prepare(f.sfx.c);
    assert.equal(f.requests.length,keys.length);assert.equal(f.sfx.c.decodeCount,keys.length,'Decode once per asset/context');
  });

  await test('each ready production cue schedules one correct sample with no synth layer',async()=>{
    for(const[method,key,gain,route]of mapped){
      const{sfx}=await ready();sfx.c.currentTime=1;
      const before=sfx.c.nodes.length;sfx[method](1);
      const fresh=sfx.c.nodes.slice(before),sources=fresh.filter(node=>node.kind==='buffer');
      assert.equal(sources.length,1,method+' has exactly one sample source');assert.equal(sources[0].buffer.key,key);
      assert.equal(fresh.filter(node=>node.kind==='oscillator').length,0,method+' does not layer its old synth');
      assert.equal(sources[0].connections[0].gain.value,gain);assert.equal(outputOf(sources[0]),sfx[route]);
      assert.equal(sources[0].starts.length,1);assert.equal(sfx.cueOutput,null);
    }
  });

  await test('Gravity Well fires once per hold, fades on release and leaves other sounds alone',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    sfx.launch();
    for(let i=1;i<=24;i++){c.currentTime=i/120;sfx.beam(i/288)}
    const [launch,beam]=sampleNodes(c);
    assert.equal(sampleNodes(c).length,2);
    assert.equal(beam.buffer.key,'sustained-beam');
    assert.equal(beam.buffer.duration,require('../beam-weapon.js').policy.sustain);
    assert.equal(!!beam.loop,false);
    sfx.stopBeam();sfx.stopBeam();
    assert.equal(sfx.beamNodes,null);assert.equal(launch.stops.length,0);
    assert.deepEqual([...beam.stops],[c.currentTime+.018]);
    const fade=beam.connections[0].gain.events.at(-1);
    assert.ok(fade.kind==='target'&&fade.value===0&&fade.time===c.currentTime);
    sfx.beam(.1);
    beam.onended();
    assert.equal(beam.disconnects,1);
    assert.equal(activeSamples(c).length,2,'The old fade cannot stop a new press');
    const next=sampleNodes(c).at(-1);
    next.onended();sfx.beam(.99);
    assert.equal(sampleNodes(c).length,3,'Natural playback end cannot retrigger a held beam');
    sfx.stopBeam();sfx.beam(0);sfx.setMuted(true);
    assert.equal(sfx.beamNodes,null);assert.equal(activeSamples(c).length,0);
    const gate=deferred(),loading=makeFixture(url=>gate.promise.then(()=>response(url))).sfx;
    loading.beam(0);gate.resolve();await loading.samples.prepare(loading.c);loading.beam(.4);
    assert.equal(oscillators(loading.c).length,1);assert.equal(sampleNodes(loading.c).length,0);
    loading.stopBeam();loading.beam(.2);
    assert.equal(sampleNodes(loading.c).length,1,'Use the decoded recording on the next press');
  });

  await test('Red Alert plays only for miniboss entrances and falls back to the old cue if missing',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    sfx.bossIntro(false);
    const [alarm]=sampleNodes(c);
    assert.equal(alarm.buffer.key,'miniboss-entrance');
    assert.equal(alarm.buffer.duration,1.44);
    assert.equal(alarm.connections[0].gain.value,.156);
    assert.equal(outputOf(alarm),sfx.detail);
    assert.equal(oscillators(c).length,0);
    assert.equal(c.nodes.filter(n=>n.kind==='buffer').length,1,'Only the alarm, without synth noise');
    sfx.bossIntro();
    assert.equal(sampleNodes(c).length,1,'The main boss never plays the alarm');
    assert.equal(oscillators(c).length,2);
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['miniboss-entrance']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.bossIntro(false);
    assert.equal(sampleNodes(missing.c).length,0);
    assert.equal(oscillators(missing.c).length,1);
    missing.weakOpen();assert.equal(sampleNodes(missing.c)[0].buffer.key,'core-open');
  });

  await test('boss phases keep their synth and Delta uses it only if Depth Charge is unavailable',async()=>{
    const {sfx}=await ready();
    sfx.phase();assert.equal(sampleNodes(sfx.c).length,0);assert.equal(oscillators(sfx.c).length,2);
    sfx.delta();assert.equal(oscillators(sfx.c).length,2);assert.equal(sampleNodes(sfx.c)[0].buffer.key,'delta-activation');
    const missing=makeFixture(url=>url===Samples.manifest['delta-activation']?{ok:false}:response(url));
    missing.sfx.init();await missing.sfx.samples.prepare(missing.sfx.c);
    missing.sfx.delta();assert.equal(sampleNodes(missing.sfx.c).length,0);assert.equal(oscillators(missing.sfx.c).length,2);
  });

  await test('routine cooldowns survive sample replacement and dense bursts respect voice caps',async()=>{
    for(const[method,key,interval]of[['impact','field-impact',.045],['armorHit','armor-hit',.07],['coreHit','core-hit',.06],['podBlock','force-block',.09]]){
      const{sfx}=await ready();sfx[method]();const count=sfx.c.nodes.length;
      for(let i=0;i<40;i++)sfx[method]();assert.equal(sfx.c.nodes.length,count,method+' rejects same-time contacts');
      sfx.c.currentTime=interval-.001;sfx[method]();assert.equal(sfx.c.nodes.length,count);
      for(let i=1;i<=7;i++){sfx.c.currentTime=i*(interval+.001);sfx[method]()}
      assert.equal(sampleNodes(sfx.c).length,8);assert.equal(activeSamples(sfx.c).length,Samples.voiceLimits[key]);
      assert.ok(sampleNodes(sfx.c).slice(0,-2).every(node=>node.stops.length===1&&node.disconnects===1));
    }
    const{sfx}=await ready();for(let i=0;i<16;i++)sfx[i%2?'weakBreak':'tentacleBreak']();
    assert.equal(activeSamples(sfx.c).length,3,'Both destruction methods share the core-break cap');
    const last=activeSamples(sfx.c).at(-1);last.onended();assert.equal(last.disconnects,1);
    sfx.setMuted(true);assert.equal(activeSamples(sfx.c).length,0);
  });

  await test('foreground samples retain overlapping ducks while preserving the existing charge loop',async()=>{
    const{sfx}=await ready();sfx.startCharge();const charge=sfx.chargeNodes;
    sfx.hurt();assert.equal(sfx.focusUntil,.36);
    sfx.c.currentTime=.04;sfx.shield();assert.equal(sfx.focusUntil,.36);
    sfx.c.currentTime=.3;sfx.weakBreak();assert.equal(sfx.focusUntil,.54);
    sfx.c.currentTime=.4;sfx.tentacleBreak();assert.equal(sfx.focusUntil,.66);
    assert.equal(sfx.detail.gain.events.at(-1).time,.66);
    assert.ok(sampleNodes(sfx.c).every(node=>outputOf(node)===sfx.master));
    assert.equal(sfx.chargeNodes,charge);assert.equal(oscillators(sfx.c).length,0);
    assert.equal(charge.source.stops.length,0);assert.equal(charge.gain.connections[0],sfx.detail);
    sfx.updateCharge(.8,1.2);assert.equal(charge.source.playbackRate.value,1.2);
    sfx.pickup(2);assert.equal(outputOf(sampleNodes(sfx.c).at(-1)),sfx.detail);assert.equal(sfx.cueOutput,null);
  });

  await test('Rotary Gate can overlap Clear Quartz and falls back independently of core hits',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    c.currentTime=1;sfx.weakOpen();
    const [door]=sampleNodes(c);
    assert.equal(door.buffer.key,'core-open');
    assert.ok(door.buffer.duration>.39&&door.buffer.duration<.40);
    c.currentTime=1.08;sfx.coreHit();
    assert.deepEqual(Array.from(activeSamples(c),n=>n.buffer.key),['core-open','core-hit']);
    assert.equal(oscillators(c).length,0);
    c.currentTime=1.2;sfx.weakBreak();
    assert.equal(sampleNodes(c).at(-1).buffer.key,'core-break');
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['core-open']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.weakOpen();assert.equal(oscillators(missing.c).length,2);
    missing.coreHit();assert.deepEqual(Array.from(sampleNodes(missing.c),n=>n.buffer.key),['core-hit']);
  });

  await test('Carapace Crack stays distinct from armor, core and destruction, with a local synth fallback',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    sfx.impact();sfx.armorHit();sfx.coreHit();
    assert.deepEqual(Array.from(sampleNodes(c),n=>n.buffer.key),['field-impact','armor-hit','core-hit']);
    assert.equal(oscillators(c).length,0);
    sfx.enemyBreak(false);
    assert.deepEqual(Array.from(sampleNodes(c),n=>n.buffer.key),['field-impact','armor-hit','core-hit','enemy-break']);
    sfx.weakBreak();sfx.enemyBreak(true);
    assert.deepEqual(Array.from(sampleNodes(c).slice(-2),n=>n.buffer.key),['core-break','boss-destruction']);
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['field-impact']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.impact();
    assert.equal(sampleNodes(missing.c).length,0);
    assert.equal(oscillators(missing.c).length,2);
    missing.shot(0);assert.equal(sampleNodes(missing.c)[0].buffer.key,'primary-cannon');
  });

  await test('bloody deaths play under the explosion, vary in pitch, stay bounded and make room for speech',async()=>{
    const {sfx}=await ready(),c=sfx.c,gore=()=>sampleNodes(c).filter(n=>n.buffer.key.startsWith('gore-'));
    for(const [i,kind] of ['small','medium','large','boss','armor'].entries()){
      c.currentTime=i*10;sfx.enemyBreak(kind==='large'||kind==='boss');sfx.gore(kind);
      const node=gore().find(n=>n.buffer.key==='gore-'+kind);assert.ok(node,kind);
      assert.equal(outputOf(node),sfx.speech,'Radio lines still lower it');
      assert.ok(node.connections[0].gain.value>.1&&node.connections[0].gain.value<.2);
      assert.ok(node.playbackRate.value>=.92&&node.playbackRate.value<=1.08);
      assert.equal(sfx.cueOutput,null);
    }
    const from=gore().length;c.currentTime=100;for(let i=0;i<40;i++){c.currentTime=100+i*.05;sfx.gore('small')}
    const swarm=gore().slice(from),small=swarm.filter(n=>n.buffer.key==='gore-small'),cries=swarm.filter(n=>n.buffer.key==='gore-shriek');
    assert.ok(small.length<=18,'A swarm cannot stack one on every frame');assert.equal(cries.length,1,'Shrieks stay rare');
    assert.ok(activeSamples(c).filter(n=>n.buffer.key==='gore-small').length<=3);
    assert.ok(new Set(small.map(n=>n.playbackRate.value)).size>10,'Repeated kills differ');
    const {sfx:missing}=makeFixture(url=>url.includes('/gore-')?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);missing.enemyBreak(false);missing.gore('small');
    assert.deepEqual(Array.from(sampleNodes(missing.c),n=>n.buffer.key),['enemy-break'],'The normal explosion never depends on them');
  });

  await test('each bloody sound follows the blood on screen and the Combat Blood switch',async()=>{
    const game=fs.readFileSync(path.join(root,'game.js'),'utf8'),head=game.match(/function bloodBurst\([^\n]+\{\r?\n[^\n]+\n[^\n]+\n/)[0];
    const run=(args,more={})=>{const heard=[];vm.runInNewContext(head+'}\nbloodBurst(...args)',{args,settings:{},trainingSession:null,artInspection:null,sfx:{gore:k=>heard.push(k)},...more});return heard.join()};
    for(const [scale,kind] of [[.84,'small'],[1,'medium'],[1.24,'medium'],[1.38,'large'],[1.8,'large'],[1.9,'large'],[2.6,'boss'],[2.65,'boss'],[3.25,'boss']])assert.equal(run([0,0,scale,{}]),kind);
    assert.equal(run([0,0,1.28,{},1]),'armor','A part comes off');
    for(const scale of [.36,.62,.72])assert.equal(run([0,0,scale,{},1]),'','A wound is not a death');
    assert.equal(run([0,0,1.34,{},null,null,'armor']),'armor');assert.equal(run([0,0,2.35,{},null,null,false]),'');
    for(const more of [{settings:{combatBlood:false}},{trainingSession:{}},{artInspection:{}}])assert.equal(run([0,0,1,{}],more),'');
  });

  await test('Shell Burst respects the small-enemy cooldown, preserves tails and falls back independently',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    c.currentTime=0;sfx.enemyBreak(false);
    const [first]=sampleNodes(c);
    assert.equal(first.buffer.key,'enemy-break');
    assert.equal(first.connections[0].gain.value,.118);
    assert.equal(outputOf(first),sfx.detail);
    assert.equal(first.starts.length,1);
    c.currentTime=.054;sfx.enemyBreak();
    assert.equal(sampleNodes(c).length,1);
    for(let i=1;i<=5;i++){
      c.currentTime=i*.056;sfx.enemyBreak(false);
      assert.equal(sampleNodes(c).length,i+1);
      assert.equal(activeSamples(c).length,Math.min(4,i+1));
    }
    assert.equal(oscillators(c).length,0);
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['enemy-break']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.impact();missing.enemyBreak(false);missing.enemyBreak(true);
    assert.deepEqual(Array.from(sampleNodes(missing.c),n=>n.buffer.key),['field-impact','boss-destruction']);
    assert.equal(oscillators(missing.c).length,2,'Missing small break falls back to the two original tones');
  });

  await test('Static Sting and Leviathan use distinct samples and respect their shared firing timer',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    c.currentTime=0;sfx.enemyShot(false);
    const [shot]=sampleNodes(c);
    assert.equal(shot.buffer.key,'enemy-shot');
    assert.ok(shot.buffer.duration<.11);
    assert.equal(shot.connections[0].gain.value,.107);
    assert.equal(outputOf(shot),sfx.detail);
    c.currentTime=.109;sfx.enemyShot();
    assert.equal(sampleNodes(c).length,1);
    assert.equal(oscillators(c).length,0);
    c.currentTime=.111;sfx.enemyShot();
    assert.equal(sampleNodes(c).length,2);
    c.currentTime=.19;sfx.enemyShot(true);
    assert.equal(sampleNodes(c).length,3);
    const heavy=sampleNodes(c).at(-1);
    assert.equal(heavy.buffer.key,'enemy-shot-heavy');
    assert.equal(heavy.buffer.duration,10055/44100);
    assert.equal(heavy.connections[0].gain.value,.136);
    assert.equal(outputOf(heavy),sfx.detail);
    c.currentTime=.264;sfx.enemyShot(true);
    assert.equal(sampleNodes(c).length,3);
    c.currentTime=.266;sfx.enemyShot(true);
    assert.equal(sampleNodes(c).length,4);
    assert.equal(oscillators(c).length,0);
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['enemy-shot']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.c.currentTime=1;missing.enemyShot();
    assert.equal(sampleNodes(missing.c).length,0);
    assert.equal(oscillators(missing.c).length,2,'Unavailable light sample uses the original sound');
  });

  await test('Leviathan allows overlapping tails and falls back independently of light fire',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    for(let i=0;i<6;i++){
      c.currentTime=i*.0755;sfx.enemyShot(true);
      assert.equal(sampleNodes(c).length,i+1);
      assert.equal(activeSamples(c).length,Math.min(4,i+1));
    }
    assert.equal(oscillators(c).length,0);
    const {sfx:missing}=makeFixture(url=>url===Samples.manifest['enemy-shot-heavy']?{ok:false}:response(url));
    missing.init();await missing.samples.prepare(missing.c);
    missing.c.currentTime=1;missing.enemyShot(true);
    assert.equal(sampleNodes(missing.c).length,0);
    assert.equal(oscillators(missing.c).length,2,'Unavailable heavy sample uses the original sound');
    missing.c.currentTime=1.12;missing.enemyShot(false);
    assert.equal(sampleNodes(missing.c)[0].buffer.key,'enemy-shot');
  });

  await test('quick fire plays one Flux Pulse per shot and falls back immediately if missing',async()=>{
    const {sfx}=await ready(),c=sfx.c;
    for(let i=0;i<7;i++){
      c.currentTime=1+i*.16;sfx.shot(0);
      const shots=sampleNodes(c),shot=shots.at(-1);
      assert.equal(shots.length,i+1);
      assert.equal(shot.buffer.key,'primary-cannon');
      assert.ok(shot.buffer.duration<.16,'Pulse ends before the next stock shot');
      assert.equal(shot.connections[0].gain.value,.13);
      assert.equal(outputOf(shot),sfx.detail);
      assert.equal(shot.starts.length,1);
    }
    assert.equal(oscillators(c).length,0,'A loaded quick shot never doubles the synth');
    c.currentTime+=.05;sfx.shot();
    assert.equal(sampleNodes(c).at(-1).connections[0].gain.value,.13*.72);
    assert.equal(activeSamples(c).length,Samples.voiceLimits['primary-cannon']);
    const missing=makeFixture(url=>url===Samples.manifest['primary-cannon']?{ok:false}:response(url));
    const fallback=missing.sfx;fallback.init();await fallback.samples.prepare(fallback.c);
    fallback.shot(0);assert.ok(oscillators(fallback.c).length>0);
    assert.equal(sampleNodes(fallback.c).length,0);
    fallback.shot(1);assert.equal(sampleNodes(fallback.c).at(-1).buffer.key,'charged-cannon-discharge');
  });

  await test('holding fire uses one rising charge and a seamless sustain, then stops on release or mute',async()=>{
    const{sfx}=await ready();sfx.startCharge(1.1);
    const {source}=sfx.chargeNodes;
    const rise=sfx.chargeNodes.gain.gain.events.at(-1);
    assert.equal(rise.value,.22,'The recorded charge leaves room for the release');
    assert.equal(rise.time,.055,'Short taps still suppress the wind-up');
    assert.equal(source.loop,true);assert.equal(source.playbackRate.value,1.1);assert.equal(source.loopStart,1.274);
    assert.ok(source.loopEnd>1.59&&source.loopEnd<1.60,'The loop ends before the recording fades');
    for(let ch=0;ch<2;ch++){
      const data=source.buffer.getChannelData(ch);
      assert.ok(Math.abs(data[6000]-0.125)<.0001);
      assert.ok(data[60000]>2.25,'Full charge reaches the high portion of the recording');
      assert.ok(Math.abs(data.at(-1)-data[Math.round(source.loopStart*48000)])<.0001,'Loop boundary is continuous');
    }
    sfx.startCharge();assert.equal(sfx.chargeNodes.source,source);
    sfx.c.currentTime=3;sfx.shot(1);
    assert.deepEqual([...source.stops],[3.05]);assert.equal(sfx.chargeNodes,null);
    assert.equal(sampleNodes(sfx.c).at(-1).buffer.key,'charged-cannon-discharge');
    source.onended();assert.equal(source.disconnects,1);
    sfx.startCharge();const again=sfx.chargeNodes.source;
    assert.equal(again.buffer,source.buffer,'The edit is cached per context');
    sfx.setMuted(true);assert.equal(again.stops.length,1);assert.equal(sfx.chargeNodes,null);
    const missing=makeFixture(url=>url===Samples.manifest['cannon-charging']?{ok:false}:response);
    missing.sfx.init();await missing.sfx.samples.prepare(missing.sfx.c);missing.sfx.startCharge();
    assert.ok(missing.sfx.chargeNodes.osc,'Missing charge recording uses the original synth');
    assert.equal(missing.sfx.chargeNodes.gain.gain.value,.037,'The backup charge follows the adjusted mix');
    missing.sfx.stopCharge();
  });

  await test('mute and visibility stop samples, block new voices and retain the chosen mixer level',async()=>{
    const{sfx,sandbox}=await ready();sfx.setVolume(.4);sfx.hurt();sfx.pickup();sfx.startCharge();
    const playing=sampleNodes(sfx.c);sfx.setMuted(true);const count=sfx.c.nodes.length;
    assert.ok(playing.every(node=>node.stops.length===1&&node.disconnects===1));assert.equal(sfx.chargeNodes,null);
    for(const[method]of mapped)sfx[method]();assert.equal(sfx.c.nodes.length,count);
    sfx.setVolume(.23);assert.equal(sfx.master.gain.events.at(-1).value,0);
    sfx.setMuted(false);assert.equal(sfx.master.gain.events.at(-1).value,.23);sfx.hurt();
    sandbox.document.hidden=true;sfx.setMuted(true);sfx.setVolume(.9);
    assert.equal(sfx.master.gain.events.at(-1).value,0);const hiddenCount=sfx.c.nodes.length;
    for(const[method]of mapped)sfx[method]();assert.equal(sfx.c.nodes.length,hiddenCount);
    sandbox.document.hidden=false;sfx.setMuted(false);assert.equal(sfx.master.gain.events.at(-1).value,.9);
    for(const mode of['muted','hidden','silent']){
      const f=makeFixture();if(mode==='hidden')f.sandbox.document.hidden=true;else if(mode==='muted')f.sandbox.muted=true;else f.sfx.setMuted(true);
      for(const[method]of mapped)f.sfx[method]();await f.sfx.samples.prefetch();assert.equal(f.contexts.length,0,mode+' opens no device');
    }
  });

  await test('missing, loading and failed sample data use immediate synth fallback without late replay',async()=>{
    const absent=fixture();
    for(const[method]of mapped){
      const before=absent.sfx.c?.nodes.length||0;absent.sfx[method]();
      const kind=method==='podRecall'?'buffer':'oscillator';
      assert.ok(absent.sfx.c.nodes.slice(before).some(n=>n.kind===kind&&n.starts.length),method+' starts its fallback');
      absent.sfx.c.currentTime++;
    }
    const gate=deferred(),loading=makeFixture(url=>gate.promise.then(()=>response(url)));
    loading.sfx.hurt();assert.ok(oscillators(loading.sfx.c).length>0);assert.equal(sampleNodes(loading.sfx.c).length,0);
    const before=loading.sfx.c.nodes.length;gate.resolve();await loading.sfx.samples.prepare(loading.sfx.c);
    assert.equal(loading.sfx.c.nodes.length,before,'Completing load never replays an earlier cue');
    const oscCount=oscillators(loading.sfx.c).length;loading.sfx.c.currentTime=1;loading.sfx.hurt();
    assert.equal(sampleNodes(loading.sfx.c).length,1);assert.equal(oscillators(loading.sfx.c).length,oscCount);
    for(const mode of['fetch','decode']){
      const f=makeFixture(mode==='fetch'?()=>Promise.reject(Error('offline')):response);f.sfx.init();
      if(mode==='decode')f.sfx.c.decodeAudioData=()=>Promise.reject(Error('invalid WAV'));
      assert.equal(await f.sfx.samples.prepare(f.sfx.c),false);f.sfx.hurt();
      assert.ok(oscillators(f.sfx.c).length>0);assert.equal(sampleNodes(f.sfx.c).length,0);
    }
    const partial=makeFixture(url=>url===Samples.manifest['armor-hit']?{ok:false}:response(url));
    partial.sfx.init();await partial.sfx.samples.prepare(partial.sfx.c);partial.sfx.armorHit();partial.sfx.coreHit();
    assert.equal(sampleNodes(partial.sfx.c).length,1);assert.equal(sampleNodes(partial.sfx.c)[0].buffer.key,'core-hit');
    assert.ok(oscillators(partial.sfx.c).length>0,'One unavailable file preserves its own synth fallback');
  });

  await test('selected volume and limiter remain shared, with rejected resume producing no stale sample',async()=>{
    const{sfx}=await ready();sfx.setVolume(.41);sfx.hurt();
    const source=sampleNodes(sfx.c).at(-1),gain=source.connections[0];
    assert.equal(gain.gain.value,.15);assert.equal(sfx.master.gain.value,.41);
    let node=outputOf(source);const chain=[];
    while(node&&chain.length<8){chain.push(node);node=node.connections[0]}
    assert.equal(chain[0],sfx.master);assert.equal(chain.at(-1),sfx.c.destination);
    const limiter=chain.find(item=>item.kind==='compressor');assert.ok(limiter);assert.equal(limiter.ratio.value,12);
    const drive=chain[chain.indexOf(limiter)-1];assert.equal(drive.kind,'gain');
    assert.ok(Math.abs(drive.gain.value-1.65)<1e-6,'The shared effects boost runs before the limiter');
    sfx.setVolume(0);assert.equal(sfx.master.gain.value,0);sfx.setVolume(.41);
    sfx.c.state='suspended';sfx.c.resume=()=>Promise.reject(Error('gesture required'));
    const count=sampleNodes(sfx.c).length;sfx.hurt();await Promise.resolve();await Promise.resolve();
    assert.equal(sampleNodes(sfx.c).length,count,'Suspended context never queues a sampled cue');
    sfx.c.state='running';await Promise.resolve();assert.equal(sampleNodes(sfx.c).length,count);
    sfx.c.currentTime=1;sfx.hurt();assert.equal(sampleNodes(sfx.c).length,count+1);
  });

  const createNativeGame=(()=>{
    const harnessPath=path.join(__dirname,'verify-game.cjs'),harness=fs.readFileSync(harnessPath,'utf8');
    const marker='\nconst game = createGame();',split=harness.indexOf(marker);assert.ok(split>0);
    let prefix=harness.slice(0,split);
    prefix=replaceOnce(prefix,'globalThis.__gameTest = {','globalThis.__gameTest = {updateBossFight,togglePod,togglePodMount,startWeaponLab,updateBeamWeapon,');
    const sharedGame={exports:{}};
    vm.runInNewContext(prefix+'\nmodule.exports={createGame};',{
      require,module:sharedGame,__dirname,__filename:harnessPath,console,process,Buffer,URLSearchParams,
    },{filename:harnessPath});
    return sharedGame.exports.createGame;
  })();

  await test('Dev Lab plays Boiler Vent once per overheat, never on early release or during cooldown',async()=>{
    const {api}=createNativeGame({ruleset:'streamlined-v1'}),heard=[];
    api.startWeaponLab('beam','range:0');
    api.sfx.samples={prepare(){},stopAll(){},play(key,{gain}){
      if(key==='sustained-beam')heard.push('beam');
      if(key==='beam-overheat'){assert.equal(gain,.13);heard.push('vent')}
      return true},
      stop(key){assert.equal(key,'sustained-beam');heard.push('stop')}};
    const hold=frames=>{for(let i=0;i<frames;i++)api.updateBeamWeapon(1/120,true)};
    hold(287);assert.deepEqual(heard,['beam']);
    hold(1);assert.deepEqual(heard,['beam','stop','vent']);
    hold(192);assert.deepEqual(heard,['beam','stop','vent']);
    hold(1);api.updateBeamWeapon(1/120,false);
    assert.deepEqual(heard,['beam','stop','vent','beam','stop']);
    hold(288);assert.deepEqual(heard,['beam','stop','vent','beam','stop','beam','stop','vent']);
    api.startWeaponLab('cannon','range:0');hold(8);
    assert.equal(heard.length,8);
  });

  await test('Level Up plays once when the upgrade screen opens after a miniboss',async()=>{
    for(const ruleset of [undefined,'streamlined-v1']){
      const {api}=createNativeGame(ruleset?{ruleset}:undefined),heard=[];
      api.start();api.makeMiniBoss();
      api.sfx.sample=(key,gain)=>{if(key==='recovery-upgrade')heard.push(gain);return true};
      api.miniBoss.hp=0;api.update(1/120);
      for(let i=0;i<240&&!heard.length;i++)api.update(1/120);
      if(!heard.length&&api.garageRunContext)api.finishRoundGarage();
      assert.equal(api.profile.checkpoint.segment,'module');
      assert.deepEqual(heard,[.119],String(ruleset));
    }
  });

  await test('Star Skill plays once for each skill unlock or perk choice',async()=>{
    const listen=api=>{const heard=[];api.sfx.sample=(key,gain)=>{if(key==='skill-unlock')heard.push(gain);return true};return heard};
    {
      const {api}=createNativeGame();
      api.start();const heard=listen(api),node=api.skillPaths[0].nodes[0];
      api.player.skillPoints=0;api.learnSkill(node);assert.deepEqual(heard,[]);
      api.player.skillPoints=2;api.learnSkill(node);assert.deepEqual(heard,[.121]);
      api.learnSkill(node);assert.deepEqual(heard,[.121],'A skill you already have stays silent');
    }
    {
      const {api,find}=createNativeGame({ruleset:'streamlined-v1'}),all=node=>[node,...(node.children||[]).flatMap(all)];
      api.start('story');const heard=listen(api);
      api.presentBossDoctrine('TEST APEX',()=>api.advanceAfterApex(2),false);
      if(api.garageRunContext)api.finishRoundGarage();
      assert.equal(api.state,'skilltree');assert.deepEqual(heard,[]);
      const card=all(find('#skill-paths')).find(node=>node.dataset?.perk);assert.ok(card);
      card.onclick();assert.equal(api.state,'playing');assert.deepEqual(heard,[.121]);
      card.onclick();assert.deepEqual(heard,[.121],'A second click on the same perk stays silent');
    }
  });

  await test('A destroyed boss plays its bloody and destruction sounds and any gear pickup, with no victory jingle',async()=>{
    const listen=api=>{const heard=[];api.sfx.sample=key=>{heard.push(key);return true};api.sfx.voice=()=>{heard.push('synth note')};return heard};
    {
      const {api}=createNativeGame({ruleset:'streamlined-v1'});
      api.startMiniBossLab(0);api.miniBoss.intro=0;api.miniBoss.hp=0;
      const heard=listen(api);api.update(1/120);
      assert.equal(api.miniBoss,null);assert.deepEqual(heard,['gore-large','core-break'],'Scrapper tears open first');
      for(let i=0;i<120;i++)api.update(1/120);
      assert.deepEqual(heard.filter(key=>/gore|break|destruction/.test(key)),['gore-large','core-break','boss-destruction'],'Then its drive explodes, with no second bloody sound');
    }
    for(const mode of ['story','rush']){
      const {api}=createNativeGame();
      api.start(mode);if(mode==='story')api.makeBoss();else api.flushBossArrival();
      const heard=listen(api);api.boss.hp=0;api.handleBossDefeat(api.boss);
      // The boss also drops gear, which keeps its own pickup sound.
      // Redlash tears open first and its reactor explodes a moment later; the other bosses explode at once.
      assert.equal(api.boss,null);assert.deepEqual(heard,['gore-boss',heard.includes('core-break')?'core-break':'boss-destruction','pickup-confirm'],mode+' boss');
      heard.length=0;api.completeRun();
      assert.deepEqual(heard,mode==='story'?['last-signal']:[],mode+' run complete');
    }
    {
      const {api}=createNativeGame(),notes=[];
      api.sfx.sample=()=>false;api.sfx.voice=(...note)=>{notes.push(note)};api.sfx.lastSignal();
      assert.equal(notes.length,4,'The Story ending keeps its backup notes if the recording cannot load');
    }
  });

  await test('The menu button sound plays once per press with a mouse, keyboard or controller',async()=>{
    const {api,document,find}=createNativeGame(),heard=[],button=find('#audio-btn'),canvas=find('#game');
    api.sfx.sample=(key,gain)=>{heard.push([key,gain]);return true};
    const once=(label,...events)=>{heard.length=0;for(const event of events)document.dispatchEvent(event);assert.deepEqual(heard,[['menu-button',.088]],label)};
    once('A mouse press and the click that follows it',{type:'pointerdown',target:button},{type:'click',target:button,detail:1});
    once('Enter, Space or the controller',{type:'click',target:button,detail:0});
    heard.length=0;
    document.dispatchEvent({type:'pointerdown',target:canvas});document.dispatchEvent({type:'click',target:canvas,detail:0});
    assert.deepEqual(heard,[],'Pressing anything else stays silent');
    const beeps=[];api.sfx.sample=()=>false;api.sfx.tone=(...tone)=>{beeps.push(tone)};
    document.dispatchEvent({type:'pointerdown',target:button});
    assert.deepEqual(beeps,[[690,.045,'square',.012,-160]],'The original beep covers a recording that is still loading');
  });

  await test('Continue plays once, with the last hull hit, when the ship is destroyed',async()=>{
    for(const mode of ['story','rush']){
      const {api}=createNativeGame(),heard=[];
      api.start(mode);api.sfx.sample=(key,gain)=>{heard.push([key,gain]);return true};
      Object.assign(api.player,{hp:2,shield:0,inv:0});api.damage(1);
      assert.equal(api.state,'playing');assert.deepEqual(heard,[['hull-hit',.15]],'A hit you survive');
      heard.length=0;api.player.inv=0;api.damage(1);
      assert.equal(api.state,'gameover');assert.deepEqual(heard,[['hull-hit',.15],['game-over',.145]],mode);
      for(let i=0;i<240;i++)api.update(1/120);
      assert.equal(heard.filter(([key])=>key==='game-over').length,1,'It never repeats on the game over screen');
    }
  });

  await test('Twin Thunder plays once per launch and stays silent between levels',async()=>{
    function beforeLaunch(){
      const {api,find}=createNativeGame(),heard=[];
      api.sfx.samples={
        prepare(){heard.push('prepare')},stopAll(){},
        play(key,{gain}){if(key==='peregrine-launch')heard.push(gain);return true}
      };
      return {api,find,heard};
    }
    for(const mode of ['story','rush']){
      const {api,find,heard}=beforeLaunch();
      api.openMissionBriefing(mode,1);
      if(mode==='story')find('#briefing-skip-intro-btn').onclick();
      assert.deepEqual(heard,['prepare']);
      api.departMission();
      assert.deepEqual(heard,['prepare',.138]);
      api.advanceAfterApex(2);
      assert.equal(api.wave,2);
      assert.deepEqual(heard,['prepare',.138]);
    }
    for(const method of ['startLevelLab','startBossLab','startEpicBossLab']){
      const {api,find,heard}=beforeLaunch();
      find('#boss-lab-menu-btn').onclick();
      assert.deepEqual(heard,['prepare']);
      api[method](0);
      assert.deepEqual(heard,['prepare',.138]);
    }
  });

  await test('Stitchwing Cure plays once per completed group heal and stays silent on a last-frame interruption',async()=>{
    for(const interrupt of [false,true]){
      const {api,find}=createNativeGame({ruleset:'streamlined-v1'}),cues=[];
      find('#boss-lab-menu-btn').onclick();
      find('#splice-moth-btn').onclick();
      api.sfx.sample=(key,gain)=>{if(key==='stitchwing-repair')cues.push(gain);return true};
      const moth=()=>api.enemies.find(e=>e.combatRole==='splice-moth');
      for(let i=0;i<480&&moth()?.roleState.mode!=='windup';i++)api.update(1/60);
      const caster=moth();
      assert.equal(caster.roleState.mode,'windup');
      const allies=api.enemies.filter(e=>e!==caster);
      assert.equal(allies.length,2);
      for(let i=0;i<65;i++)api.update(1/60);
      assert.deepEqual(cues,[]);
      if(interrupt)api.shots.push({x:caster.x,y:caster.y,vx:120,vy:0,r:3,d:1});
      api.update(1/60);
      assert.ok(allies.every(e=>e.hp===(interrupt?2:4)));
      assert.deepEqual(cues,interrupt?[]:[.14]);
      for(let i=0;i<36;i++)api.update(1/60);
      assert.equal(cues.length,interrupt?0:1);
    }
  });

  await test('Deep Current A plays once at ring release unless the buoy was shot first',async()=>{
    for(const clear of [false,true]){
      const {api}=createNativeGame(),cues=[];
      api.startLevelLab(2);
      api.player.inv=10;
      api.sfx.sample=(key,gain)=>{if(key==='bell-buoy-pulse')cues.push(gain);return true};
      const buoy={type:'bell-buoy',x:480,y:130,r:16,hp:1,phase:.87,life:3,color:'#ff977e'};
      api.stageHazards.push(buoy);
      api.update(.02);
      assert.deepEqual(cues,[],'Silent while arming');
      if(clear)api.shots.push({x:460,y:130,r:3,vx:1500,vy:0,d:1,pierce:0});
      api.update(.02);
      assert.ok(buoy.phase>=.9);
      if(clear)assert.ok(buoy.dead);
      assert.deepEqual(cues,clear?[]:[.153*10**(2/20)]);
      for(let n=0;n<30;n++)api.update(.02);
      assert.equal(cues.length,clear?0:1,'Never retrigger on ring expansion');
    }
  });

  await test('Solar Lance plays once at beam ignition, never during aim or after emitter loss',async()=>{
    for(const [type,phase,delay,cancel] of [[3,1,1.35,false],[3,2,1.35,false],[8,2,.93,false],[8,2,.93,true]]){
      const {api}=createNativeGame(),cues=[];
      api.startBossLab(type);
      api.player.inv=10;
      const b=api.boss;
      Object.assign(b,{intro:0,phase,x:715,y:263,weakOpen:true,weakTimer:5,attackCycle:type===3?1:0});
      api.sfx.sample=(key,gain)=>{if(key==='enemy-laser-sweep')cues.push(gain);return true};
      api.bossAttack(b);
      assert.ok(type===3?b.refractionLance:b.laser,'The attack starts in its warning period');
      b.cool=5;
      api.updateBossFight(b,delay-.01);
      assert.deepEqual(cues,[],'Silent while aiming');
      if(cancel){
        const head=api.activeWeakNodes(b)[1];
        api.damageWeakNode(b,head,head.hp);
        assert.equal(b.laser,null);
      }
      api.updateBossFight(b,.02);
      assert.deepEqual(cues,cancel?[]:[.132],'The beam sound starts with the visible shot');
      api.updateBossFight(b,.02);
      assert.deepEqual(cues,cancel?[]:[.132],'A sustained beam never retriggers the clip');
    }
  });

  await test('native gameplay distinguishes real gear, supplies, exposed cores, armor and damage',async()=>{
    for(const lethal of [false,true]){
      const field=createNativeGame().api,cues=[];
      field.startLevelLab(0);
      field.sfx.sample=key=>{cues.push(key);return true};
      field.enemies.push({x:300,y:100,r:10,hp:lethal?1:2,speed:0,type:'wing',phase:0,cool:999,c:'#fff'});
      field.shots.push({x:200,y:100,r:3,vx:10000,vy:0,d:1,pierce:0});
      field.update(.02);
      assert.equal(field.kills,lethal?1:0);
      assert.deepEqual(cues,lethal?['field-impact','gore-small','enemy-break']:['field-impact'],'Only a killing shot adds Shell Burst and its bloody half');
    }
    const iris=createNativeGame().api,openCues=[];
    iris.sfx.sample=key=>{openCues.push(key);return true};
    iris.startMiniBossLab(0);iris.update(.02);
    assert.deepEqual(openCues,['peregrine-launch','miniboss-entrance'],'One launch followed by one Red Alert as the miniboss enters');
    openCues.length=0;
    Object.assign(iris.miniBoss,{intro:0,weakOpen:false,weakTelegraph:.03,cool:1});
    iris.update(.02);assert.deepEqual(openCues,[],'No opening cue during the warning');
    iris.update(.02);assert.equal(iris.miniBoss.weakOpen,true);
    iris.update(.02);assert.deepEqual(openCues,['core-open'],'One Rotary Gate when the core opens');
    const practice=createNativeGame().api,deltaCues=[];
    const podLab=createNativeGame().api,podCues=[];
    podLab.startMiniBossLab(0);
    podLab.sfx.sample=key=>{if(key.startsWith('pod-'))podCues.push([key,podLab.player.pod.mode]);return true};
    podLab.togglePod();
    for(let i=0;i<60;i++)podLab.update(1/120);
    podLab.togglePod();
    assert.deepEqual(podCues,[['pod-detach','deployed'],['pod-recall','returning']]);
    for(let i=0;i<140;i++)podLab.update(1/120);
    assert.deepEqual(podCues.slice(2),[['pod-attach','docked']],'Click once, only on contact');
    podLab.togglePodMount();
    for(let i=0;i<140;i++)podLab.update(1/120);
    assert.deepEqual(podCues.slice(3),[['pod-recall','returning'],['pod-attach','docked']],'Rear docking also plays one catch');
    assert.equal(podLab.player.pod.dockSide,'rear');
    practice.startLevelLab(0);practice.sfx.sample=key=>{deltaCues.push(key);return true};
    practice.player.dose=99;practice.activateDelta();assert.deepEqual(deltaCues,[]);
    practice.player.dose=100;practice.activateDelta();assert.equal(practice.player.dose,0);
    practice.activateDelta();assert.deepEqual(deltaCues,['delta-activation'],'One Depth Charge per successful Delta');
    const{api,storage}=createNativeGame({ruleset:'streamlined-v1'}),heard=[];
    api.sfx.sample=key=>{heard.push(key);return true};api.startMiniBossLab(0);heard.length=0;
    const privateStorage=JSON.stringify([...storage]);
    api.collectPart(api.garageParts.made('lash',1,['five']));assert.deepEqual(heard,['pickup-confirm']);heard.length=0;
    for(const type of ['missile','bit','shield','power','crystal']){
      api.collectCombatPickup({type,color:'blue'});
      assert.deepEqual(heard,['combat-powerup'],type+' plays Bit Rush once, never the gear sound');heard.length=0;
    }
    const enemy=api.miniBoss;enemy.intro=0;const node=api.activeWeakNodes(enemy)[0];
    api.damageWeakNode(enemy,node,0);assert.deepEqual(heard,[],'Zero damage has no core-hit sample');
    api.damageWeakNode(enemy,node,1);assert.deepEqual(heard,['core-hit']);heard.length=0;
    assert.equal(api.damageBossArmor(enemy,{y:enemy.y,d:1}),true);assert.deepEqual(heard,['armor-hit']);heard.length=0;
    api.damageWeakNode(enemy,node,node.hp+1);assert.deepEqual(heard,['gore-armor','core-break'],'Lethal core damage emits one break, without core-hit');heard.length=0;
    api.player.inv=0;api.player.shield=1;const hp=api.player.hp;api.damage(1);
    assert.equal(api.player.hp,hp);assert.deepEqual(heard,['shield-hit']);heard.length=0;
    api.player.inv=0;api.damage(1);assert.equal(api.player.hp,hp-1);assert.deepEqual(heard,['hull-hit']);heard.length=0;
    api.player.fire=0;api.player.charge=.239;api.releaseCharge();
    assert.deepEqual(heard,['primary-cannon'],'Quick release fires Flux Pulse once');heard.length=0;
    api.player.charge=.1;api.releaseCharge();
    assert.deepEqual(heard,[],'Rejected shots do not fire the cannon');
    api.player.charge=.24;api.releaseCharge();assert.deepEqual(heard,['charged-cannon-discharge']);heard.length=0;
    enemy.hp=0;api.update(1/120);for(let i=0;i<120;i++)api.update(1/120); // Scrapper explodes a moment after it tears open.
    assert.equal(heard.filter(k=>k==='boss-destruction').length,1,'Elite defeat plays once');assert.equal(heard.filter(k=>k==='gore-large').length,1);heard.length=0;
    api.beginApexArrival();assert.deepEqual(heard,[],'Apex arrival adds no alarm sample');assert.equal(api.bossAudioFade.phase,'out');
    assert.equal(JSON.stringify([...storage]),privateStorage,'Read-only lab events leave private profile storage unchanged');
    for(const mode of ['story','rush']){
      const run=createNativeGame().api;
      run.sfx.sample=key=>{heard.push(key);return true};run.start(mode);
      if(mode==='story')run.makeBoss();else run.flushBossArrival();
      heard.length=0;run.boss.hp=0;run.handleBossDefeat(run.boss);
      assert.equal(heard.filter(k=>k==='gore-boss').length,1,'Apex defeat plays once');assert.equal(heard.filter(k=>k==='boss-destruction'||k==='core-break').length,1);
      heard.length=0;run.completeRun();run.completeRun();
      assert.equal(heard.filter(k=>k==='last-signal').length,mode==='story'?1:0,'Radio exchange is exclusive to Story completion');
    }
  });

  console.log(`${passed} sampled SFX integration checks passed, 0 failed.`);
  console.log('Scope: native game/class and bank with shipped sample bytes and recording nodes; browser decoding and listening are separate checks.');
})().catch(error=>{console.error(error);process.exitCode=1});
