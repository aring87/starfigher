'use strict';
// Both Engines Out, the flight inside the ending. Run: node tools/verify-last-flight.cjs
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const flight=require('../assets/story/last-flight.js'),story=require('../assets/story/scenes.js');
const source=read('assets/story/last-flight.js'),theater=read('assets/story/theater.js'),game=read('game.js'),html=read('index.html');
const shots=story.chapters.flatMap(c=>c.shots),flown=shots.filter(s=>s.flight),lengths=flown.map(s=>s.seconds);
let failed=0,passed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};
const canvas=()=>({width:960,height:540,getContext:()=>null});
// Fly the whole thing with one pilot and look at the ship in every frame.
function fly(pilot,look=()=>{},rate=60){
  const f=flight.create(canvas());let t=0;
  flown.forEach((s,k)=>{f.enter(s.flight);for(let i=0;i<Math.round(s.seconds*rate);i++){f.step(1/rate,pilot(t,f));t+=1/rate;look(f.state,t,k)}});
  return f;
}
function inTheAir(s,t){
  const {x,y}=s.ship;assert.ok([x,y,s.at[0],s.at[1],s.angle,s.lit,s.pace].every(Number.isFinite),'A number broke at '+t.toFixed(2));
  if(t>2.6)assert.ok(x>=150&&x<=800&&y>=96&&y<=448,`The ship left the picture at ${t.toFixed(2)}: ${x.toFixed(0)}, ${y.toFixed(0)}`);
}
test('the six parts come in order, in one piece, between the last joke and the silence after it',()=>{
  assert.deepStrictEqual(flown.map(s=>s.flight),flight.order);
  const from=shots.indexOf(flown[0]);assert.deepStrictEqual(shots.slice(from,from+6),flown);
  assert.strictEqual(shots[from+6].line,'Mara? Mara.');
  assert.deepStrictEqual(flown.map(s=>s.voice||''),['5.12','','5.13','','5.14','']);
  const total=lengths.reduce((a,b)=>a+b);assert.strictEqual(total,32);
  assert.deepStrictEqual(lengths,[8.6,3,3,1.6,4.8,11]);
  const voice=JSON.parse(read('tools/story-voice-assets.json'));
  for(const s of flown)if(s.voice)assert.ok((s.voiceAt??.25)+voice[s.voice].seconds<s.seconds,s.voice);
});
test('nothing can be lost: wild pilots, held keys and mouse flying all stay in the picture',()=>{
  fly(()=>({}),inTheAir);
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]])fly(()=>({x,y,loop:true}),inTheAir);
  for(let n=1;n<=25;n++){let s=n*7919;const r=()=>(s=s*16807%2147483647)/2147483647;let hold={x:0,y:0},next=0;
    fly(t=>{if(t>=next){next=t+r()*.7;hold={x:r()*2-1,y:r()*2-1}}return {...hold,loop:r()<.02,target:r()<.3?[r()*1400-200,r()*900-200]:null}},inTheAir,n%3?60:24)}
  for(const word of ['localStorage','score','damage','Math.random'])assert.ok(!source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g,'').includes(word),'The flight must not touch '+word);
});
test('the ship answers: it goes where it is sent, sinks when it is left alone, and the clouds give it back',()=>{
  const pilot=(x,y)=>{let at=null;fly((t)=>t>9&&t<11?{x,y}:{},(s,t)=>{if(!at&&t>11)at=s.ship});return at};
  const rest=pilot(0,0),right=pilot(1,0),up=pilot(0,-1),down=pilot(0,1);
  assert.ok(right.x>rest.x+150&&up.y<rest.y-100&&down.y>rest.y+30);
  let lowest=0,start=0;fly(()=>({}),(s,t,k)=>{if(k===1){start=start||s.ship.y;lowest=Math.max(lowest,s.ship.y)}});assert.ok(lowest>start+30,'A ship with no engines sinks');
  let deep=0,after=0;fly(t=>t<20?{y:1}:{},(s,t)=>{if(t<20)deep=Math.max(deep,s.ship.y);else if(t<22)after=s.ship.y});assert.ok(deep>400&&after<deep-15,'The clouds push it back up');
});
test('one engine lights during its own shot, and the ship ends upright, high and in view of the greenhouse',()=>{
  const f=flight.create(canvas());
  flown.forEach((s,k)=>{f.enter(s.flight);const from=f.oneEngine;for(let i=0;i<s.seconds*60;i++)f.step(1/60,{});assert.strictEqual(f.oneEngine,k>=3,s.flight);if(k===3)assert.ok(!from,'It has to cough first')});
  assert.strictEqual(f.state.ship.roll,-1);assert.ok(f.state.lit>.98);
  let y=0;fly(()=>({}),(s,t,k)=>{if(k===5&&s.age<4.48)y=s.ship.y});assert.ok(y<285,'With no hands on the stick it climbs above the gap by itself, not '+y.toFixed(0));
  let held=0;fly(()=>({y:1}),(s,t,k)=>{if(k===5)held=s.ship.y});assert.ok(held>390,'A player who wants to skim the clouds still can');
});
test('the five panes flash in the rhythm of the five taps',()=>{
  const taps=read('assets/story/score.js').match(/five:\[([^\]]+)\]/)[1],flashes=source.match(/flashes=\[([^\]]+)\]/)[1];
  assert.strictEqual(flashes,taps);assert.strictEqual(JSON.parse(source.match(/panes=(\[\[.+?\]\])/)[1]).length,5);
});
test('the recovery draws the full roll in order and can still fly with the original art',()=>{
  for(const offline of [false,true]){
    const poses=new Set(),drawn=new Set();
    class Image{
      set src(file){
        if(offline&&file.includes('-v329'))return this.onerror();
        this.file=path.basename(file);this.complete=true;this.naturalWidth=2688;this.naturalHeight=1344;
      }
    }
    const window={Image};require('vm').runInNewContext(source,{window});
    const ctx=new Proxy({
      createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
      drawImage(im,x,y,w,h){
        drawn.add(im.file);
        if(im.file==='roll-v329.webp'){assert.strictEqual(w,336);assert.strictEqual(h,336);poses.add(x/w+8*y/h)}
      }
    },{get:(obj,key)=>obj[key]??(()=>{})});
    const f=window.StarfighterLastFlight.create({...canvas(),getContext:()=>ctx});
    f.enter('up');for(let i=0;i<180;i++){f.step(1/120);f.draw()}
    if(offline)assert.ok(drawn.has('ship.webp')&&!poses.size);
    else assert.deepStrictEqual([...poses],Array.from({length:32},(_,i)=>i));
    f.enter('sun');
    for(let i=0;i<110;i++){f.step(.1);f.draw()}
    assert.ok(drawn.has(offline?'gap.webp':'gap-v329.webp'));
    assert.ok(Math.abs(f.state.age-11)<1e-8);
    assert.strictEqual(ctx.fillStyle,'rgba(255,243,218,1)');
  }
});
test('its sound follows the game volume and stops when the film is paused, muted or closed',()=>{
  const made=[];const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(v){this.value=v},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
  const node=()=>{const n={gain:param(),frequency:param(),Q:param(),playing:false,connect(){},disconnect(){},start(){n.playing=true},stop(){n.playing=false}};made.push(n);return n};
  const context={sampleRate:8000,currentTime:0,state:'running',destination:{},createGain:node,createBufferSource:node,createBiquadFilter:node,createOscillator:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})};
  const f=flight.create(canvas()),playing=()=>made.filter(n=>n.playing).length;f.enter('glide');f.step(.05,{});
  f.sound({context,fx:0});assert.strictEqual(playing(),0,'No sound at volume zero');
  f.sound({context,fx:1});assert.ok(playing()>=4);const loud=made[0].gain.value;f.sound({context,fx:.5});assert.ok(Math.abs(made[0].gain.value-loud/2)<1e-9);
  f.sound({context,fx:1},true);assert.ok(made[0].gain.value<=loud*.5+1e-9,'It steps back under a voice');
  f.silence();assert.strictEqual(playing(),0);
  assert.match(theater,/if\(paused\|\|awaiting\|\|muted\|\|!playing\(\)\)flight\.silence\(\)/);assert.match(theater,/function endFlight\(\)\{\s*flight\?\.silence\(\)/);
});
test('the film still works without the flight, and every picture it needs is in the game folder',()=>{
  assert.match(theater,/if\(!s\.flight\|\|!root\.StarfighterLastFlight\)\{endFlight\(\)/);
  let size=0;for(const file of flight.files)size+=fs.statSync(path.join(root,file)).size;assert.ok(size<1.2e6,'The pictures weigh '+size);
  assert.match(read('tools/PlaytestLauncher.cs'),/case "\.webp":return "image\/webp"/);
  assert.ok(html.indexOf('last-flight.js')>0&&html.indexOf('last-flight.js')<html.indexOf('story/theater.js'));
  assert.match(game,/10:\[theater\?\.flight&&\['BOTH ENGINES OUT',\(\)=>theater\.flight\(\)\]\]/);
});
test('in a square or tall window the flight still has a height, so it can never be a black screen',()=>{
  const css=read('assets/story/theater.css'),at=css.indexOf('@media(max-aspect-ratio:4/3){'),block=css.slice(at,css.indexOf('\n@media',at+10));assert.ok(at>0);
  const film=block.indexOf('#ls-film[data-view="film"]{height:fit-content'),flying=block.indexOf('#ls-film[data-view="film"][data-flight="on"]{');assert.ok(film>0&&flying>film);
  assert.match(block.slice(flying,block.indexOf('}',flying)),/height:min\(100dvh,\d+vw\)/);
});
console.log(`${passed} last flight checks passed, ${failed} failed`);
console.log('Scope: the flying, the order and the sound switches. Whether it is moving to play needs a person.');
process.exit(failed?1:0);
