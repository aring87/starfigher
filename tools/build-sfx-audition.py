"""Audition the installed effects and combat music with the browser game's mixer."""
from pathlib import Path
import base64,hashlib,json,re

root=Path(__file__).resolve().parent.parent
source=(root/'game.js').read_text(encoding='utf-8')
start=source.index('  class SFX{');end=source.index('  const sfx=new SFX();',start)
native=source[start:end]
tracks=[
    {'title':'Galaxy Groove','path':'music/galaxy-groove.ogg','start':12.7},
    {'title':'Deep Space 808','path':'music/bosses/deep-space-808.ogg','start':39.1},
    {'title':'Galactic House','path':'music/bosses/galactic-house.ogg','start':12.7},
]
tracks=[t for t in tracks if (root/t['path']).is_file()] # Songs can leave the game.
def default_volume(name):
    return float(re.search(r"savedVolume\('starfighter"+name+r"Volume',([.\d]+)\)",source)[1])

music_volume=default_volume('Music')
sfx_volume=default_volume('Sfx')
bank=re.search(r'src="(sfx-samples[.]js[?]v=[0-9]+)"',(root/'index.html').read_text(encoding='utf-8'))[1]
assert bank in (root/'flight-school.html').read_text(encoding='utf-8'), 'Both entry pages must use the same sound bank'
html=r'''<!doctype html><html lang="en"><head>
<base href="../"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Starfighter | Sound check</title>
<style>
*{box-sizing:border-box}html{color-scheme:dark;background:radial-gradient(ellipse at top right,#112e42,transparent 55%),#07111c}
body{margin:0 auto;padding:32px 5%;max-width:1020px;color:#d2e9f4;font:16px/1.5 system-ui}
h1{font-size:clamp(30px,5vw,46px);letter-spacing:-.035em;line-height:1.16;margin:7px 0}
h2,summary{font-size:18px;font-weight:650;color:#e9f7ff;margin:24px 0 10px}
header{display:flex;align-items:center;justify-content:space-between;gap:1rem}
.brand{color:#78e7e5;font:bold 12px/1.4 monospace;letter-spacing:.14em;text-transform:uppercase}
p{margin:0;color:#adc4d4}button,a{cursor:pointer;font:600 15px/1.4 system-ui;padding:11px 15px;background:#132636;color:#deeffd;border:1px solid #355268;border-radius:7px}
button:hover,a:hover,button:focus-visible{background:#20415b;border-color:#78e7e5}button:disabled,select:disabled{opacity:.6}
button:focus-visible,a:focus-visible,summary:focus-visible,select:focus-visible{outline:2px solid #fff;outline-offset:4px}
#picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:10px}
#picks button{display:flex;gap:10px;align-items:center;text-align:left;min-height:66px}
#picks button:before{content:"▶";color:#78e7e5;font-size:13px}#picks button small{margin-left:auto;color:#89b0c5;font:12px monospace}
#picks button[data-selected]{border-color:#78e7e5;background:#123848}
#cues,.transport{display:flex;flex-wrap:wrap;gap:8px}.transport{margin-top:12px;align-items:center}
#sequence{color:#062731;background:#79e4df;border-color:#79e4df}#sequence:hover{background:#b4fbef}
audio{display:block;width:100%;margin:12px 0}output{display:block;color:#f3d88f;margin:12px 0;font:14px/1.5 monospace;overflow-wrap:anywhere}
small{color:#9fbac9;overflow-wrap:anywhere}summary{cursor:pointer}
.compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:10px}
section{background:#102231;padding:16px;border-radius:8px;overflow-wrap:anywhere}
details{border-top:1px solid #2b4455;margin-top:24px}
.combat{margin-top:22px;border:1px solid #315269;padding:18px 20px;background:linear-gradient(115deg,#102b3f,#0c2030)}
.combat h2{margin:0;font-size:21px}.combat .transport{margin-top:0;justify-content:space-between}
.combat label{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#adc4d4}
select{padding:10px 12px;font:600 15px system-ui;border-radius:6px;background:#071824;border:1px solid #47798b;color:#92f3ed;max-width:100%}
.combat a{font-size:14px;padding:8px 12px;text-decoration:none}
.combat details{margin-top:12px}.combat summary{margin:10px 0 0;font-size:14px;color:#adc4d4}
.combat output{color:#acd6db;font-size:13px;margin:0}.combat ol{font-size:14px;padding-left:24px}
.combat audio{margin:14px 0}.combat #render{padding:7px 10px;font-size:13px}
</style></head><body>
<header><div><div class="brand">Starfighter &nbsp; / &nbsp; Last Signal</div><h1>Sound check</h1></div><button id="stop">Stop audio</button></header>
<p>Compare the same 21 seconds of combat with level music, boss music or effects alone.</p>
<section class="combat" aria-labelledby="combat-title">
<div class="transport"><div><h2 id="combat-title">Combat mix</h2><small id="levels"></small></div>
<label>Soundtrack <select id="music-track"></select></label>
<a id="download" hidden download="starfighter-combat-mix.wav">Download WAV</a></div>
<audio id="mix-audio" aria-label="Combat mix" controls preload="auto"></audio>
<output id="render-status" role="status">Preparing the combat mix…</output>
<details><summary>Timing and sound check</summary>
<ol><li>0.01 s &ndash; Peregrine launch &middot; Twin Thunder</li><li>0.10 s &ndash; Force and Bit blocks</li><li>0.62 s &ndash; Combat powerup &middot; Bit Rush</li><li>1.00 s &ndash; Heavy Slate armor hits</li><li>1.50 s &ndash; Rotary Gate opens</li><li>1.80 s &ndash; Clear Quartz core hits</li>
<li>2.35 s &ndash; Deadbolt detaches</li><li>2.80 s &ndash; Static Sting and Carapace Crack</li><li>3.10 s &ndash; Shield hit over routine fire</li>
<li>3.60 s &ndash; Deadbolt returns and locks at 3.95 s</li><li>3.75 s &ndash; Prism Beam &middot; Gravity Well until 6.15 s</li><li>4.30 s &ndash; Hull hit over routine fire</li>
<li>5.60 s &ndash; Core break over routine fire</li><li>6.15 s &ndash; Boiler Vent as Gravity Well overheats</li><li>6.18 s &ndash; Stitchwing Cure</li><li>6.70 s &ndash; Gear pickup</li>
<li>6.90 s &ndash; Three Flux Pulse shots with Carapace Crack hits</li>
<li>7.33 s &ndash; Shell Burst on the final hit</li>
<li>7.40 s &ndash; Charge, hold and discharge at 9.30 s</li>
<li>9.76 s &ndash; Miniboss entrance &middot; Red Alert</li>
<li>11.34 s &ndash; Enemy laser sweep &middot; Solar Lance</li>
<li>11.76 s &ndash; Two Leviathan heavy shots</li>
<li>12.30 s &ndash; Delta &middot; Depth Charge</li>
<li>13.94 s &ndash; Bell Buoy pulse &middot; Deep Current A (+2 dB)</li>
<li>14.30 s &ndash; Boss destruction</li><li>15.30 s &ndash; Upgrade screen &middot; Level Up</li><li>16.00 s &ndash; Last Signal</li><li>18.10 s &ndash; Menu button</li><li>18.40 s &ndash; New skill &middot; Star Skill</li><li>19.30 s &ndash; Game over &middot; Continue</li></ol>
<button id="render">Render 21 seconds</button>
<output id="metrics"></output></details>
</section>
<h2>Force Pod &middot; Deadbolt</h2>
<div class="transport" id="deadbolt"></div>
<h2>Selected takes</h2>
<div id="picks"></div>
<div class="transport"><button id="sequence">Charge and fire</button><small>Full power at 1.25 s, then a short hold and release.</small></div>
<output id="cue-status" role="status">Select a sound to see which file played.</output>
<h2>Other game sounds</h2><div id="cues"></div>
<details><summary>Compare the original recordings and earlier takes</summary>
<p>These players bypass the game mix. Start at a low volume.</p>
<div class="compare" id="originals"></div></details>
<small>__BANK__ · SFX class SHA-256 __SHA__</small>
__BANK_SCRIPT__<script>
const recordings=__RECORDINGS__;
const mediaPath=src=>recordings?.[src]||src;
if(recordings){
 const api=window.StarfighterSfxSamples;
 window.StarfighterSfxSamples={...api,create:()=>api.create({fetcher:src=>fetch(recordings[src])})};
}
const tracks=__TRACKS__,musicVolume=__MUSIC_VOLUME__;
let muted=false,sfxVolume=__SFX_VOLUME__;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),rand=(a,b)=>a+Math.random()*(b-a);
__SFX__
let liveSound,releaseTimer,playId=0;
const picks=[['Cannon charge','startCharge','cannon-charging'],['Charged shot','shot','charged-cannon-discharge'],['Boss destruction','enemyBreak','boss-destruction'],['Hull damage','hurt','hull-hit'],['Shield hit','shield','shield-hit'],['Last Signal','lastSignal','last-signal']];
const cues=[['Peregrine launch · Twin Thunder','launch'],['Prism Beam · Gravity Well','beam'],['Beam overheat · Boiler Vent','beamOverheat'],['Primary cannon · Flux Pulse','primary'],['Light enemy fire · Static Sting','enemyShot'],['Heavy enemy fire · Leviathan','heavyShot'],['Enemy hit · Carapace Crack','impact'],['Small enemy destroyed · Shell Burst','smallBreak'],['Miniboss entrance · Red Alert','miniboss'],['Enemy laser sweep · Solar Lance','laser'],['Bell Buoy pulse · Deep Current A (+2 dB)','bellBuoyPulse'],['Stitchwing Cure','stitchwingRepair'],['Delta · Depth Charge','delta'],['Armor hit · Heavy Slate','armorHit'],['Core opens · Rotary Gate','weakOpen'],['Core hit · Clear Quartz','coreHit'],['Core break','weakBreak'],['Force / Bit block','podBlock'],['Gear pickup','pickup'],['Combat powerup · Bit Rush','powerup'],['Recovery and upgrades · Level Up','upgrade'],['Skill or perk learned · Star Skill','skill'],['Menu button','menu'],['Game over · Continue','gameover']];
const deadbolt=[['Play pair','podPair'],['Detach','podDetach'],['Attach','podRecall']];
const manifest=window.StarfighterSfxSamples.manifest;
const statusLine=document.querySelector('#cue-status');
const old=['assets/audio/sfx/hull-hit-004.mp3','assets/audio/sfx/shield-hit-003.mp3','assets/audio/sfx/core-hit-004.mp3'];
for(const path of [manifest['hull-hit'],old[0],manifest['shield-hit'],old[1],manifest['primary-cannon'],manifest['enemy-shot'],manifest['enemy-shot-heavy'],manifest['field-impact'],manifest['miniboss-entrance'],manifest['enemy-laser-sweep'],manifest['bell-buoy-pulse'],manifest['stitchwing-repair'],manifest['peregrine-launch'],manifest['sustained-beam'],manifest['beam-overheat'],manifest['combat-powerup'],manifest['recovery-upgrade'],manifest['skill-unlock'],manifest['menu-button'],manifest['game-over'],manifest['enemy-break'],...picks.slice(0,3).map(c=>manifest[c[2]]),manifest['last-signal'],manifest['delta-activation'],manifest['armor-hit'],manifest['core-open'],manifest['core-hit'],old[2],manifest['core-break']]){
 const card=document.createElement('section'),player=document.createElement('audio');
 card.textContent=(old.includes(path)?'Earlier · ':'')+path.split('/').pop();player.controls=true;player.preload='none';player.src=mediaPath(path);
 card.append(player);document.querySelector('#originals').append(card);
}
function stop(except){
 playId++;clearTimeout(releaseTimer);liveSound?.setMuted(true);
 for(const audio of document.querySelectorAll('audio'))if(audio!==except&&!audio.paused){audio.pause();audio.currentTime=0}
 for(const node of document.querySelectorAll('[data-selected]'))node.removeAttribute('data-selected');
}
document.querySelector('#stop').onclick=()=>{stop();statusLine.textContent='Stopped'};
for(const audio of document.querySelectorAll('audio'))audio.onplay=()=>stop(audio);
for(const[label,method,key]of [...picks,...cues,...deadbolt,['Charge and fire','sequence']]){
 const sequence=method==='sequence',button=sequence?document.querySelector('#sequence'):document.createElement('button');
 if(!sequence){
  button.textContent=label;button.id='cue-'+method;
  if(key){const take=document.createElement('small');take.textContent=manifest[key].slice(-7,-4);take.setAttribute('aria-hidden','true');button.append(take)}
  document.querySelector(deadbolt.some(c=>c[1]===method)?'#deadbolt':key?'#picks':'#cues').appendChild(button);
 }
 button.onclick=async()=>{
  stop();const id=playId,status=statusLine;button.disabled=true;button.dataset.selected='';
  try{
   liveSound||=new SFX();liveSound.setMuted(false);liveSound.init();await liveSound.samples.prepare(liveSound.c);
   if(id!==playId)return;
   let played;const sample=liveSound.sample;
   liveSound.sample=function(key,gain){const used=sample.call(this,key,gain);played={key,used};return used};
   try{
    if(sequence||method==='startCharge'){
     liveSound.startCharge();
     played={key:'cannon-charging',used:!!liveSound.chargeNodes?.source};
     releaseTimer=setTimeout(()=>{
      if(id!==playId)return;
      liveSound.stopCharge();
      if(sequence){liveSound.shot(1);status.textContent=label+' / '+manifest['charged-cannon-discharge']}
     },1900);
    }else if(method==='beam'){
     liveSound.beam();
     releaseTimer=setTimeout(()=>{if(id===playId)liveSound.stopBeam()},2400);
    }else if(method==='podPair'||method==='podRecall'){
     // The preview uses a fixed return time. In play the pod's arrival fires the click.
     const lock=()=>{if(id===playId){liveSound.podAttach();status.textContent='Deadbolt locked / '+manifest['pod-attach']}};
     const recall=()=>{
       if(id!==playId)return;
       liveSound.podRecall();status.textContent='Returning / '+manifest['pod-recall'];
       releaseTimer=setTimeout(lock,205);
     };
     if(method==='podPair'){liveSound.podDetach();releaseTimer=setTimeout(recall,1250)}
     else recall();
    }else if(method==='primary')liveSound.shot(0);
    else if(method==='enemyShot')liveSound.enemyShot(false);
    else if(method==='heavyShot')liveSound.enemyShot(true);
    else if(method==='miniboss')liveSound.bossIntro(false);
    else if(method==='smallBreak')liveSound.enemyBreak(false);
    else liveSound[method](1);
   }finally{liveSound.sample=sample}
   status.textContent=label+' / '+(played?.used?manifest[played.key]:played?'Synth fallback':'On cooldown');
   status.dataset.last=played?.key||'';status.dataset.sampled=String(!!played?.used);
   status.dataset.count=String(Number(status.dataset.count||0)+(played?.used?1:0));
  }catch(error){status.textContent=error.message}finally{button.disabled=false}
 };
}
function wav(buffer){
 const channels=buffer.numberOfChannels,length=buffer.length,bytes=new ArrayBuffer(44+length*channels*2),view=new DataView(bytes),rate=buffer.sampleRate;
 const str=(at,text)=>{for(let i=0;i<text.length;i++)view.setUint8(at+i,text.charCodeAt(i))};
 str(0,'RIFF');view.setUint32(4,36+length*channels*2,true);str(8,'WAVE');str(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,length*channels*2,true);
 let at=44,peak=0,sum=0,clipped=0;for(let i=0;i<length;i++)for(let ch=0;ch<channels;ch++){const raw=buffer.getChannelData(ch)[i];peak=Math.max(peak,Math.abs(raw));sum+=raw*raw;if(Math.abs(raw)>1)clipped++;const value=clamp(raw,-1,1);view.setInt16(at,Math.round(value*(value<0?32768:32767)),true);at+=2}
 return{href:URL.createObjectURL(new Blob([bytes],{type:'audio/wav'})),peak,rms:Math.sqrt(sum/(length*channels)),clipped};
}
async function renderEffects(){
  const NativeAudio=window.AudioContext,offline=new OfflineAudioContext(2,48000*21,48000);
  Object.defineProperty(offline,'state',{get:()=>'running'});
  const sound=new SFX();
  try{window.AudioContext=function(){return offline};sound.init()}finally{window.AudioContext=NativeAudio}
  await sound.samples.prepare(offline);let used=0,missed=0;const sample=sound.sample;sound.sample=function(key,gain){const ok=sample.call(this,key,gain);if(ok)used++;else missed++;return ok};
  const timeline=[],add=(time,work)=>timeline.push([time,work]);
  add(.01,()=>sound.launch());
  for(let i=0;i<4;i++){add(.1+i*.12,()=>sound.podBlock());add(1+i*.12,()=>sound.armorHit());add(1.8+i*.12,()=>sound.coreHit())}
  add(.62,()=>sound.powerup());add(1.50,()=>sound.weakOpen());
  add(3.75,()=>sound.beam());add(6.15,()=>{sound.stopBeam();sound.beamOverheat()});
  add(2.35,()=>sound.podDetach());add(3.6,()=>sound.podRecall());add(3.95,()=>sound.podAttach());
  for(const start of[2.8,4,5.3])for(let i=0;i<17;i++)add(start+i*.05,()=>{sound.impact();sound.enemyShot()});
  add(3.1,()=>sound.shield());add(4.3,()=>sound.hurt());add(5.6,()=>sound.weakBreak());add(6.18,()=>sound.stitchwingRepair());add(6.7,()=>sound.pickup(2));
  for(let i=0;i<3;i++){
    add(6.9+i*.16,()=>sound.shot(0));
    add(7.01+i*.16,()=>{sound.impact();if(i===2)sound.enemyBreak(false)});
  }
  add(7.4,()=>{sound.startCharge();if(sound.chargeNodes?.source)used++;else missed++});
  add(7.7,()=>sound.chargeReady());add(9.3,()=>sound.shot(1));
  add(9.76,()=>sound.bossIntro(false));
  add(11.34,()=>sound.laser());
  add(11.76,()=>sound.enemyShot(true));add(12.02,()=>sound.enemyShot(true));
  add(12.3,()=>sound.delta());
  add(13.94,()=>sound.bellBuoyPulse());
  add(14.3,()=>sound.enemyBreak(true));add(15.3,()=>sound.upgrade());add(16,()=>sound.lastSignal());add(18.1,()=>sound.menu());add(18.4,()=>sound.skill());add(19.3,()=>sound.gameover());
  const groups=new Map();for(const[time,work]of timeline){const key=Math.round(time*1000);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(work)}
  const pending=[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([ms,work])=>offline.suspend(ms/1000).then(()=>{for(const fire of work)fire();return offline.resume()}));
  const buffer=await offline.startRendering();await Promise.all(pending);
  return {buffer,used,missed};
}
// In the game the music plays independently of the effects EQ and limiter.
async function addMusic(effects,track){
  if(!track)return effects;
  const mix=new OfflineAudioContext(2,effects.length,effects.sampleRate);
  const response=await fetch(mediaPath(track.path));
  if(!response.ok)throw Error('Could not load '+track.title);
  const song=await mix.decodeAudioData(await response.arrayBuffer());
  if(song.duration<track.start+effects.duration)throw Error('Music excerpt is too short');
  const fx=mix.createBufferSource(),music=mix.createBufferSource(),level=mix.createGain();
  fx.buffer=effects;fx.connect(mix.destination);fx.start();
  music.buffer=song;music.connect(level).connect(mix.destination);
  level.gain.setValueAtTime(0,0);
  level.gain.linearRampToValueAtTime(musicVolume,.08);
  level.gain.setValueAtTime(musicVolume,effects.duration-.7);
  level.gain.linearRampToValueAtTime(0,effects.duration);
  music.start(0,track.start,effects.duration);
  return mix.startRendering();
}
const soundtrack=document.querySelector('#music-track'),audio=document.querySelector('#mix-audio');
const download=document.querySelector('#download'),render=document.querySelector('#render');
const statusText=document.querySelector('#render-status'),metrics=document.querySelector('#metrics');
tracks.forEach((track,i)=>soundtrack.add(new Option(track.title+(track.path.includes('/bosses/')?' · Boss':' · Level'),i)));
soundtrack.add(new Option('Effects only','off'));
let effects,clipURL;
async function prepareMix(){
  const track=tracks[soundtrack.value],title=track?.title||'Effects only';
  const position=audio.currentTime,playing=!audio.paused;
  stop();const id=playId;
  soundtrack.disabled=render.disabled=true;
  audio.removeAttribute('src');audio.load();download.hidden=true;
  if(clipURL)URL.revokeObjectURL(clipURL);
  statusText.textContent='Preparing '+title+'…';statusText.dataset.ready='false';metrics.textContent='';
  document.querySelector('#levels').textContent=`Music ${track?Math.round(musicVolume*100)+'%':'off'} · Effects ${Math.round(sfxVolume*100)}%`;
  try{
    // Reuse the exact same hits, including randomized noise, for each comparison.
    effects??=await renderEffects();
    const {buffer,used,missed}=effects,result=wav(await addMusic(buffer,track));
    clipURL=result.href;audio.src=download.href=clipURL;
    download.download='starfighter-combat-'+title.toLowerCase().replaceAll(' ','-')+'.wav';
    download.hidden=false;
    statusText.textContent=title+' · 21 seconds'+(missed?' · Some recordings are unavailable.':'')+(result.clipped?' · Clipping detected.':'');
    metrics.textContent=`READY / 21 s / SAMPLED ${used} / FALLBACK ${missed} / PEAK ${result.peak.toFixed(4)} / RMS ${result.rms.toFixed(4)} / CLIPPED ${result.clipped}`;
    Object.assign(statusText.dataset,{ready:'true',sampled:used,fallback:missed,peak:result.peak,clipped:result.clipped});
    if(playing&&id===playId){audio.currentTime=position;audio.play().catch(()=>{})}
  }catch(error){statusText.textContent='Could not prepare '+title+'. '+error.message+' Choose another track or retry.'}
  finally{soundtrack.disabled=render.disabled=false}
}
soundtrack.onchange=prepareMix;
render.onclick=()=>{effects=null;prepareMix()};
if(document.hidden)document.addEventListener('visibilitychange',prepareMix,{once:true});
else prepareMix();
</script></body></html>'''
html=html.replace('__BANK__',bank).replace('__SFX__',native).replace('__SHA__',hashlib.sha256(native.encode()).hexdigest())
html=html.replace('__TRACKS__',json.dumps(tracks)).replace('__MUSIC_VOLUME__',str(music_volume)).replace('__SFX_VOLUME__',str(sfx_volume))
(root/'artifacts').mkdir(exist_ok=True)
served=html.replace('__BANK_SCRIPT__',f'<script src="{bank}"></script>').replace('__RECORDINGS__','null')
(root/'artifacts/installed-sfx-preview.html').write_text(served,encoding='utf-8')
# The single-file copy can be opened directly without a running game server.
code=(root/'sfx-samples.js').read_text(encoding='utf-8')
files=set(re.findall(r"""['"](assets/audio/sfx/[^'"]+)['"]""",code+html))
recordings={}
for name in sorted(files)+[track['path'] for track in tracks]:
    mime={'.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg'}[Path(name).suffix]
    recordings[name]='data:'+mime+';base64,'+base64.b64encode((root/name).read_bytes()).decode('ascii')
standalone=html.replace('<base href="../">','').replace('__BANK_SCRIPT__',f'<script>{code}</script>').replace('__RECORDINGS__',json.dumps(recordings))
(root/'artifacts/Starfighter-Sound-Test.html').write_text(standalone,encoding='utf-8')
print(f'Built browser and offline sound checks with {len(files)} effects including three earlier takes and {len(tracks)} music tracks.')
