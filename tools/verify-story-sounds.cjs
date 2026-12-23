'use strict';
// Story Theater's recorded effects: files, timing on every shot, pause, mute, slow loading and the synthesized fallback.
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name));
const {chapters}=require(path.join(root,'assets/story/scenes.js'));
const report=JSON.parse(read('artifacts/final-sfx-assets.json')).storyAssets;
const shots=chapters.flatMap((c,chapter)=>c.shots.map((shot,index)=>({chapter,index,shot,name:c.title+' '+(index+1)})));
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(setImmediate)};
const near=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-6,`${message}: ${a} vs ${b}`);
const FX=.82*1.25; // The game's default effects volume.
class Param{
  constructor(){this.value=0;this.events=[]}
  setValueAtTime(v,t){this.events.push(['set',v,t])}linearRampToValueAtTime(v,t){this.events.push(['line',v,t])}
  exponentialRampToValueAtTime(v,t){this.events.push(['curve',v,t])}setTargetAtTime(v,t){this.events.push(['target',v,t])}cancelScheduledValues(){}
}
function setup({missing=[],hold=false}={}){
  const requests=[],waiting=[];
  const window={fetch(url){
    requests.push(url);
    const reply=missing.some(name=>url.includes(name))?{ok:false}:{ok:true,arrayBuffer:async()=>{const b=read(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}};
    return hold?new Promise(done=>waiting.push(()=>done(reply))):Promise.resolve(reply);
  }};
  vm.runInNewContext(read('assets/story/score.js').toString(),{window,setTimeout:()=>0});
  const nodes=[];
  const make=kind=>{
    const node={kind,to:[],gain:new Param(),frequency:new Param(),delayTime:new Param(),Q:new Param(),
      connect(next){node.to.push(next);return next},disconnect(){},start(t,into=0){node.begin=t;node.into=into},stop(t){node.end=t}};
    nodes.push(node);return node;
  };
  const context={currentTime:10,sampleRate:48000,state:'running',destination:{},
    createGain:()=>make('gain'),createOscillator:()=>make('osc'),createBufferSource:()=>make('buffer'),createDelay:()=>make('delay'),createBiquadFilter:()=>make('filter'),
    createBuffer:(ch,length)=>({noise:true,getChannelData:()=>new Float32Array(length)}),
    decodeAudioData:async bytes=>{const b=Buffer.from(bytes);return {duration:(b.length-44)/4/44100,hash:crypto.createHash('sha256').update(b).digest('hex')}}};
  for(const kind of ['Gain','Oscillator','BufferSource','Delay','BiquadFilter']){
    const create=context['create'+kind];context['create'+kind]=()=>Object.assign(create(),{context});
  }
  const score=window.StarfighterScore.create();
  return {api:window.StarfighterScore,score,context,requests,waiting,nodes,
    play(s,offset=0,fx=FX,music=.3){nodes.length=0;score.play({context,music,fx},s.shot,offset)},
    // Only sources that were started can be heard.
    clips:()=>nodes.filter(n=>n.begin!==undefined&&n.kind==='buffer'&&!n.buffer.noise),
    synth:()=>nodes.filter(n=>n.begin!==undefined&&(n.kind==='osc'||n.kind==='buffer'&&n.buffer.noise))};
}
const first=cue=>shots.find(s=>s.shot.cue===cue);
let passed=0;
async function test(name,run){await run();passed++;console.log('PASS '+name)}
(async()=>{
  await test('All 14 recordings are shipped, unchanged and named by the scenes that use them',()=>{
    const {api}=setup(),cues=new Set(shots.map(s=>s.shot.cue).filter(cue=>cue&&cue!=='hush'));
    assert.equal(cues.size,14);
    assert.deepEqual(Object.keys(api.clips).sort(),[...cues].sort());assert.deepEqual(Object.keys(report).sort(),[...cues].sort());
    for(const [cue,[slug]] of Object.entries(api.clips)){
      const bytes=read(`assets/audio/story/${slug}.wav`),record=report[cue];
      assert.equal(record.output,`assets/audio/story/${slug}.wav`);assert.equal(bytes.length,record.bytes);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256);
      assert.equal(bytes.readUInt16LE(20),1);assert.equal(bytes.readUInt16LE(22),2);assert.equal(bytes.readUInt32LE(24),44100);assert.equal(bytes.readUInt16LE(34),16);
    }
    for(const cue of ['three','two','five'])assert.equal(api.clips[cue][1],api.taps[cue],'Sound and signal lamps share one clock');
  });
  await test('Every shot plays its own recording on time, at the approved level, with no synthesized effect beside it',async()=>{
    const t=setup();await t.score.prepare(t.context);
    assert.equal(t.requests.length,14);
    for(const s of shots){
      t.play(s,0,0);const musicOnly=t.synth().length;
      t.play(s);const clips=t.clips(),spec=t.api.clips[s.shot.cue];
      assert.equal(t.synth().length,musicOnly,s.name+' adds no synthesized effect');
      assert.equal(clips.length,spec?spec[1].length:0,s.name);
      clips.forEach((clip,i)=>{
        const begin=10.025+(s.shot.cueAt||0)+spec[1][i],amp=clip.to[0];
        assert.equal(clip.buffer.hash,report[s.shot.cue].sha256,s.name);
        near(clip.begin,begin,s.name+' start');assert.equal(clip.into,0);
        near(amp.gain.events[0][1],.48,s.name+' level');
        const over=(s.shot.cueAt||0)+spec[1][i]+clip.buffer.duration>s.shot.seconds+.001,close=amp.gain.events.at(-1);
        if(over){assert.deepEqual(close.slice(0,2),['line',0],s.name+' fades');near(close[2],10.025+s.shot.seconds,s.name+' ends with its shot')}
        else assert.equal(amp.gain.events.length,1,s.name+' plays in full');
        assert.ok(clip.end<=10.025+s.shot.seconds+.031,s.name);
      });
    }
    assert.equal(t.requests.length,14,'Each file loads once');
  });
  await test('Pausing resumes a long sound where it stopped and never repeats a tap',async()=>{
    const t=setup();await t.score.prepare(t.context);
    t.play(first('wind'),2);let [wind]=t.clips();
    near(wind.begin,10.025,'wind');near(wind.into,2,'wind position');assert.equal(wind.to[0].gain.events[0][1],0,'It fades back in');
    t.play(first('three'),.5);assert.deepEqual(t.clips().map(c=>+(c.begin-10.025).toFixed(6)),[.18,.52]);
    t.play(first('alarm'),1.6);const calls=t.clips();assert.equal(calls.length,2);near(calls[0].into,.15,'second call');near(calls[1].begin,10.025+1.3,'third call');
    t.play(first('hull'),3.77);assert.equal(t.clips().length,0,'A finished sound stays finished');
  });
  await test('Volume follows the effects slider, and at zero nothing loads or plays',async()=>{
    const quiet=setup();quiet.play(first('water'),0,0);await settle();
    assert.equal(quiet.requests.length,0);assert.equal(quiet.clips().length,0);
    const t=setup();await t.score.prepare(t.context);t.play(first('water'),0,FX/2);near(t.clips()[0].to[0].gain.events[0][1],.24,'half volume');
  });
  await test('A slow load joins the shot on time, and stays silent once the shot has gone',async()=>{
    const t=setup({hold:true}),s=first('wind');t.play(s);await settle();
    assert.equal(t.clips().length,0);assert.equal(t.waiting.length,1);
    t.context.currentTime=11.025;t.waiting[0]();await settle();
    const [wind]=t.clips();near(wind.into,1,'It joins one second in');near(wind.begin,11.025,'It starts now');
    const gone=setup({hold:true});gone.play(s);await settle();gone.score.stop();gone.waiting[0]();await settle();
    assert.equal(gone.clips().length,0);
  });
  await test('A recording that cannot load falls back to the original effect and is tried again later',async()=>{
    const t=setup({missing:['distant-hull-strain']}),s=first('hull');
    t.play(s,0,0);const musicOnly=t.synth().length;
    t.play(s);await settle();assert.equal(t.clips().length,0);assert.ok(t.synth().length>musicOnly,'The synthesized hull plays');
    const tries=t.requests.length;t.play(s);await settle();assert.equal(t.requests.length,tries+1);
    const offline=setup();offline.api.clips.wind[0]='not-there';
    await offline.score.prepare(null);assert.equal(offline.requests.length,14,'Opening the theater with sound off only fetches the files');
  });
  console.log(`${passed} story sound checks passed, 0 failed.`);
  console.log('Scope: the shipped score and files with a recording audio graph. Listening is a separate check.');
})().catch(error=>{console.error(error);process.exitCode=1});
