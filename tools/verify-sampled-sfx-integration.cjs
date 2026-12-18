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
  ['armorHit','armor-hit',.11,'detail'],['coreHit','core-hit',.135,'detail'],
  ['podBlock','force-block',.18,'detail'],['shield','shield-hit',.115,'master'],
  ['podDetach','pod-detach',.18,'detail'],['podRecall','pod-recall',.18,'detail'],['podAttach','pod-attach',.18,'detail'],
  ['hurt','hull-hit',.15,'master'],['weakBreak','core-break',.16,'master'],
  ['tentacleBreak','core-break',.16,'master'],['pickup','pickup-confirm',.11,'detail'],
  ['enemyBreak','boss-destruction',.19,'master'],['shot','charged-cannon-discharge',.15,'detail'],
  ['lastSignal','last-signal',.46,'master'],['delta','delta-activation',.12,'master'],
];
const deferred=()=>{let resolve;return{promise:new Promise(done=>resolve=done),resolve:value=>resolve(value)}};
let passed=0;
async function test(name,work){await work();passed++;console.log('PASS '+name)}

(async()=>{
  await test('all shipped samples match the asset report and prefetch defers device/decode work',async()=>{
    assert.equal(keys.length,15);assert.equal(Object.keys(assetReport.assets).length,keys.length);
    for(const key of keys){
      const bytes=files.get(key),record=assetReport.assets[key],decoded=decodeWav(bytes);
      assert.equal(record.output,Samples.manifest[key]);assert.equal(record.bytes,bytes.length);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256);
      if(Samples.manifest[key].endsWith('.mp3'))continue;
      const stereo=['armor-hit','core-hit','delta-activation','pod-detach','pod-recall','pod-attach'].includes(key);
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

  await test('boss phases keep their synth and Delta uses it only if Depth Charge is unavailable',async()=>{
    const {sfx}=await ready();
    sfx.phase();assert.equal(sampleNodes(sfx.c).length,0);assert.equal(oscillators(sfx.c).length,2);
    sfx.delta();assert.equal(oscillators(sfx.c).length,2);assert.equal(sampleNodes(sfx.c)[0].buffer.key,'delta-activation');
    const missing=makeFixture(url=>url===Samples.manifest['delta-activation']?{ok:false}:response(url));
    missing.sfx.init();await missing.sfx.samples.prepare(missing.sfx.c);
    missing.sfx.delta();assert.equal(sampleNodes(missing.sfx.c).length,0);assert.equal(oscillators(missing.sfx.c).length,2);
  });

  await test('routine cooldowns survive sample replacement and dense bursts respect voice caps',async()=>{
    for(const[method,key,interval]of[['armorHit','armor-hit',.07],['coreHit','core-hit',.06],['podBlock','force-block',.09]]){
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

  await test('holding fire uses one rising charge and a seamless sustain, then stops on release or mute',async()=>{
    const{sfx}=await ready();sfx.startCharge(1.1);
    const {source}=sfx.chargeNodes;
    const rise=sfx.chargeNodes.gain.gain.events.at(-1);
    assert.equal(rise.value,.262,'The recorded charge leaves room for the release');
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
    assert.equal(missing.sfx.chargeNodes.gain.gain.value,.044,'The backup charge follows the adjusted mix');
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

  await test('native gameplay distinguishes real gear, supplies, exposed cores, armor and damage',async()=>{
    const harnessPath=path.join(__dirname,'verify-game.cjs'),harness=fs.readFileSync(harnessPath,'utf8');
    const marker='\nconst game = createGame();',split=harness.indexOf(marker);assert.ok(split>0);
    let prefix=harness.slice(0,split);
    prefix=replaceOnce(prefix,'globalThis.__gameTest = {','globalThis.__gameTest = {damageBossArmor,activateDelta,togglePod,togglePodMount,');
    const sharedGame={exports:{}};
    vm.runInNewContext(prefix+'\nmodule.exports={createGame};',{
      require,module:sharedGame,__dirname,__filename:harnessPath,console,process,Buffer,URLSearchParams,
    },{filename:harnessPath});
    const practice=sharedGame.exports.createGame().api,deltaCues=[];
    const podLab=sharedGame.exports.createGame().api,podCues=[];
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
    const{api,storage}=sharedGame.exports.createGame({ruleset:'streamlined-v1'}),heard=[];
    api.sfx.sample=key=>{heard.push(key);return true};api.startMiniBossLab(0);heard.length=0;
    const privateStorage=JSON.stringify([...storage]);
    api.collectGear(api.generateGear(1));assert.deepEqual(heard,['pickup-confirm']);heard.length=0;
    api.collectCombatPickup({type:'missile'});assert.deepEqual(heard,[],'Combat supplies keep their distinct powerup sound');
    const enemy=api.miniBoss;enemy.intro=0;const node=api.activeWeakNodes(enemy)[0];
    api.damageWeakNode(enemy,node,0);assert.deepEqual(heard,[],'Zero damage has no core-hit sample');
    api.damageWeakNode(enemy,node,1);assert.deepEqual(heard,['core-hit']);heard.length=0;
    assert.equal(api.damageBossArmor(enemy,{y:enemy.y,d:1}),true);assert.deepEqual(heard,['armor-hit']);heard.length=0;
    api.damageWeakNode(enemy,node,node.hp+1);assert.deepEqual(heard,['core-break'],'Lethal core damage emits one break, without core-hit');heard.length=0;
    api.player.inv=0;api.player.shield=1;const hp=api.player.hp;api.damage(1);
    assert.equal(api.player.hp,hp);assert.deepEqual(heard,['shield-hit']);heard.length=0;
    api.player.inv=0;api.damage(1);assert.equal(api.player.hp,hp-1);assert.deepEqual(heard,['hull-hit']);heard.length=0;
    api.player.fire=0;api.player.charge=.1;api.releaseCharge();api.sfx.enemyBreak(false);
    assert.deepEqual(heard,[],'Ordinary shots and enemies keep their sounds');
    api.player.charge=.25;api.releaseCharge();assert.deepEqual(heard,['charged-cannon-discharge']);heard.length=0;
    enemy.hp=0;api.update(1/120);
    assert.equal(heard.filter(k=>k==='boss-destruction').length,1,'Elite defeat plays once');heard.length=0;
    api.beginApexArrival();assert.deepEqual(heard,[],'Apex arrival adds no alarm sample');assert.equal(api.bossAudioFade.phase,'out');
    assert.equal(JSON.stringify([...storage]),privateStorage,'Read-only lab events leave private profile storage unchanged');
    for(const mode of ['story','rush']){
      const run=sharedGame.exports.createGame().api;
      run.sfx.sample=key=>{heard.push(key);return true};run.start(mode);
      if(mode==='story')run.makeBoss();else run.flushBossArrival();
      heard.length=0;run.handleBossDefeat(run.boss);
      assert.equal(heard.filter(k=>k==='boss-destruction').length,1,'Apex defeat plays once');
      heard.length=0;run.completeRun();run.completeRun();
      assert.equal(heard.filter(k=>k==='last-signal').length,mode==='story'?1:0,'Radio exchange is exclusive to Story completion');
    }
  });

  console.log(`${passed} sampled SFX integration checks passed, 0 failed.`);
  console.log('Scope: native game/class and bank with shipped sample bytes and recording nodes; browser decoding and listening are separate checks.');
})().catch(error=>{console.error(error);process.exitCode=1});
