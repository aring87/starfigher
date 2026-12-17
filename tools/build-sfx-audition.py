"""Native Web Audio check and optional audition for the installed game effects."""
from pathlib import Path
import hashlib,re

root=Path(__file__).resolve().parent.parent
source=(root/'game.js').read_text(encoding='utf-8')
start=source.index('  class SFX{');end=source.index('  const sfx=new SFX();',start)
native=source[start:end]
bank=re.search(r'src="(sfx-samples[.]js[?]v=[0-9]+)"',(root/'index.html').read_text(encoding='utf-8'))[1]
assert bank in (root/'flight-school.html').read_text(encoding='utf-8'), 'Both entry pages must use the same sound bank'
html=r'''<!doctype html><html lang="en"><head>
<base href="../"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Starfighter | Sound check</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:32px 5%;max-width:1080px;background:#07121d;color:#d2e9f4;font:16px/1.5 system-ui}
h1{font-size:30px;margin:0}h2{font-size:20px;color:#a6e9ee;margin:28px 0 8px}
button,a{cursor:pointer;font:inherit;padding:10px 14px;background:#102f42;color:#b7f7ff;border:1px solid #3e8494;border-radius:5px}
button:hover,a:hover,button:focus-visible{background:#1b4b64}button:disabled{opacity:.6}
audio{display:block;width:100%;margin:12px 0}output{display:block;color:#f3d88f;margin:12px 0}
small{color:#9fbac9;overflow-wrap:anywhere}#cues{display:flex;flex-wrap:wrap;gap:8px}
.compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:18px}
section{background:#102231;padding:16px;border-radius:8px}
</style></head><body>
<h1>Starfighter sound check</h1>
<p>Use the buttons to hear each effect at its game volume. This page never opens a pilot save.</p>
<div id="cues"></div><output id="cue-status" role="status">Choose a sound to see which file played.</output>
<h2>Compare the original clips</h2>
<div class="compare" id="originals"></div>
<h2>Combat mix</h2>
<button id="render">Render 8.5 seconds</button>
<a id="download" hidden download="starfighter-combat-mix.wav">Download WAV</a>
<audio id="mix-audio" controls></audio><output id="render-status" role="status">Press play after rendering.</output>
<ol><li>0.10 s &ndash; Force and Bit blocks</li><li>1.00 s &ndash; Armor hits</li><li>1.80 s &ndash; Exposed core hits</li>
<li>3.10 s &ndash; Shield hit over routine fire</li><li>4.30 s &ndash; Hull hit over routine fire</li>
<li>5.60 s &ndash; Core break over routine fire</li><li>6.70 s &ndash; Gear pickup</li>
<li>7.40 s &ndash; Charge ready</li><li>8.00 s &ndash; Core opening</li></ol>
<small>__BANK__ · SFX class SHA-256 __SHA__</small>
<script src="__BANK__"></script><script>
let muted=false,sfxVolume=.82;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),rand=(a,b)=>a+Math.random()*(b-a);
__SFX__
let liveSound;
const cues=[['Core hit','coreHit'],['Core break','weakBreak'],['Force / Bit block','podBlock'],['Armor hit','armorHit'],['Shield hit','shield'],['Hull hit','hurt'],['Gear pickup','pickup']];
const manifest=window.StarfighterSfxSamples.manifest;
for(const key of ['core-hit','core-break']){
 const card=document.createElement('section'),player=document.createElement('audio');
 card.textContent=manifest[key].split('/').pop();player.controls=true;player.preload='metadata';player.src=manifest[key];
 card.append(player);document.querySelector('#originals').append(card);
}
for(const[label,method]of cues){
 const button=document.createElement('button');button.textContent=label;button.id='cue-'+method;
 button.onclick=async()=>{
  const status=document.querySelector('#cue-status');button.disabled=true;
  try{
   liveSound||=new SFX();liveSound.setMuted(false);liveSound.init();await liveSound.samples.prepare(liveSound.c);
   let played;const sample=liveSound.sample;
   liveSound.sample=function(key,gain){const used=sample.call(this,key,gain);played={key,used};return used};
   try{liveSound[method]()}finally{liveSound.sample=sample}
   status.textContent=label+' / '+(played?.used?manifest[played.key]:played?'Synth fallback':'On cooldown');
   status.dataset.last=played?.key||'';status.dataset.sampled=String(!!played?.used);
   status.dataset.count=String(Number(status.dataset.count||0)+(played?.used?1:0));
  }catch(error){status.textContent=error.message}finally{button.disabled=false}
 };
 document.querySelector('#cues').appendChild(button);
}
function wav(buffer){
 const channels=buffer.numberOfChannels,length=buffer.length,bytes=new ArrayBuffer(44+length*channels*2),view=new DataView(bytes),rate=buffer.sampleRate;
 const str=(at,text)=>{for(let i=0;i<text.length;i++)view.setUint8(at+i,text.charCodeAt(i))};
 str(0,'RIFF');view.setUint32(4,36+length*channels*2,true);str(8,'WAVE');str(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,length*channels*2,true);
 let at=44,peak=0,sum=0,clipped=0;for(let i=0;i<length;i++)for(let ch=0;ch<channels;ch++){const raw=buffer.getChannelData(ch)[i];peak=Math.max(peak,Math.abs(raw));sum+=raw*raw;if(Math.abs(raw)>1)clipped++;const value=clamp(raw,-1,1);view.setInt16(at,Math.round(value*(value<0?32768:32767)),true);at+=2}
 let binary='';const array=new Uint8Array(bytes);for(let i=0;i<array.length;i+=16384)binary+=String.fromCharCode(...array.subarray(i,i+16384));
 return{href:'data:audio/wav;base64,'+btoa(binary),peak,rms:Math.sqrt(sum/(length*channels)),clipped};
}
document.querySelector('#render').onclick=async()=>{
 const button=document.querySelector('#render'),status=document.querySelector('#render-status');button.disabled=true;status.textContent='Decoding installed samples and rendering native mix...';
 liveSound?.setMuted(true);const NativeAudio=window.AudioContext,offline=new OfflineAudioContext(1,48000*8.5,48000);Object.defineProperty(offline,'state',{get:()=>'running'});window.AudioContext=function(){return offline};
 try{
  const sound=new SFX();sound.init();await sound.samples.prepare(offline);let used=0,missed=0;const sample=sound.sample;sound.sample=function(key,gain){const ok=sample.call(this,key,gain);if(ok)used++;else missed++;return ok};
  const timeline=[],add=(time,work)=>timeline.push([time,work]);
  for(let i=0;i<4;i++){add(.1+i*.12,()=>sound.podBlock());add(1+i*.12,()=>sound.armorHit());add(1.8+i*.12,()=>sound.coreHit())}
  for(const start of[2.8,4,5.3])for(let i=0;i<17;i++)add(start+i*.05,()=>{sound.impact();sound.enemyShot()});
  add(3.1,()=>sound.shield());add(4.3,()=>sound.hurt());add(5.6,()=>sound.weakBreak());add(6.7,()=>sound.pickup(2));add(7.4,()=>sound.chargeReady());add(8,()=>sound.weakOpen());
  const groups=new Map();for(const[time,work]of timeline){const key=Math.round(time*1000);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(work)}
  const pending=[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([ms,work])=>offline.suspend(ms/1000).then(()=>{for(const fire of work)fire();return offline.resume()}));
  const buffer=await offline.startRendering();await Promise.all(pending);const result=wav(buffer),audio=document.querySelector('#mix-audio'),download=document.querySelector('#download');audio.src=result.href;download.href=result.href;download.hidden=false;
  status.textContent=`READY / 8.5 s / SAMPLED ${used} / FALLBACK ${missed} / PEAK ${result.peak.toFixed(4)} / RMS ${result.rms.toFixed(4)} / CLIPPED ${result.clipped}. Playback is manual.`;
  status.dataset.ready='true';status.dataset.sampled=String(used);status.dataset.fallback=String(missed);status.dataset.peak=String(result.peak);status.dataset.clipped=String(result.clipped);
 }catch(error){status.textContent='Render failed: '+error.message;throw error}finally{window.AudioContext=NativeAudio;button.disabled=false}
};
</script></body></html>'''
html=html.replace('__BANK__',bank).replace('__SFX__',native).replace('__SHA__',hashlib.sha256(native.encode()).hexdigest())
(root/'artifacts').mkdir(exist_ok=True)
(root/'artifacts/installed-sfx-preview.html').write_text(html,encoding='utf-8')
print('Built native sample audition and offline combat mix check, with explicit playback/download controls.')
