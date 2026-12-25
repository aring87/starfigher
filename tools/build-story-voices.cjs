'use strict';
/* Cuts, balances and encodes the recorded story lines.
   node tools/build-story-voices.cjs   then open the printed page in Chrome or Edge.
   The page does the audio work, because the browser already has the decoder, the filters
   and an Opus encoder. It posts each finished line back and this script writes the files.
   Masters stay in artifacts/story-voices/masters and are never changed.
   conductor.wav is already mixed: Mara with a robot voice in step under her, made by
   artifacts/story-voices/conductor-voices/final.py. It only needs balancing here. */
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),masters=path.join(root,'artifacts/story-voices/masters'),out=path.join(root,'assets/audio/story/voices');
const every=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-cuts.json'),'utf8'));
// ONLY=2.2,3.4 builds just those lines and keeps the rest of the report.
const only=process.env.ONLY?.split(','),cuts=only?Object.fromEntries(only.map(k=>[k,every[k]])):every;
if(Object.values(cuts).some(c=>!c))throw Error('ONLY names a line that is not in story-voice-cuts.json');
// Lines with a `from` were finished elsewhere, so a full rebuild keeps them as they are.
const shipped=JSON.parse(fs.readFileSync(path.join(__dirname,'story-voice-assets.json'),'utf8'));
const report=only?shipped:Object.fromEntries(Object.entries(shipped).filter(([,line])=>line.from));
const page=`<!doctype html><meta charset="utf-8"><title>Story voices</title><pre id="log">working</pre><script>(${render.toString()})(${JSON.stringify(cuts)})</script>`;
function render(cuts){
  const rate=48000,frame=1920,hop=960,log=document.getElementById('log');
  const db=v=>20*Math.log10(v+1e-9),amp=v=>10**(v/20);
  // Loudness of the spoken parts only, in 40 ms frames. Silence does not count.
  function level(x,a=0,b=x.length){
    const all=[];let top=0,sum=0,n=0;
    for(let i=a;i+frame<=b;i+=hop){let e=0;for(let k=i;k<i+frame;k++)e+=x[k]*x[k];e/=frame;all.push(e);top=Math.max(top,e)}
    for(const e of all)if(e>top/1000){sum+=e;n++}
    return n?10*Math.log10(sum/n+1e-12):-99;
  }
  // Quiet lines come up and loud lines come down, but a shout stays louder than a whisper.
  const target=(v,take)=>-22+(v<-22?.2:.3)*(v+22)+(take.startsWith('sen')?1.5:0); // Dr. Sen was recorded furthest from the microphone.
  async function decode(name){
    const bytes=await (await fetch('/masters/'+name)).arrayBuffer();
    return (await new OfflineAudioContext(1,1,rate).decodeAudioData(bytes)).getChannelData(0);
  }
  function balance(x,cut){
    const [,from,to,marks]=cut,edges=[from,...marks.filter(t=>t>from&&t<to),to].map(t=>Math.round(t*rate));
    const y=x.slice(edges[0],Math.min(edges.at(-1),x.length)),gains=[];
    for(let i=0;i<edges.length-1;i++){const v=level(x,edges[i],Math.min(edges[i+1],x.length));gains.push(amp(target(v,cut[0])-v))}
    const ramp=.012*rate;
    for(let n=0;n<y.length;n++){
      const at=n+edges[0];let i=0;while(i<gains.length-1&&at>=edges[i+1])i++;
      let g=gains[i];
      if(i<gains.length-1&&edges[i+1]-at<ramp)g+=(gains[i+1]-g)*(1-(edges[i+1]-at)/ramp);
      y[n]*=g;
    }
    // Trim the silence at both ends. The scenes add their own pauses.
    const loud=(i,limit)=>{let e=0;for(let k=i;k<i+480&&k<y.length;k++)e+=y[k]*y[k];return 10*Math.log10(e/480+1e-12)>limit};
    let a=0,b=y.length-480;while(a<b&&!loud(a,-46))a+=240;while(b>a&&!loud(b,-50))b-=240;
    a=Math.max(0,a-1440);b=Math.min(y.length,b+480+3840);
    const z=y.slice(a,b);
    for(let i=0;i<240;i++)z[i]*=i/240;for(let i=0;i<1920;i++)z[z.length-1-i]*=i/1920;
    return z;
  }
  async function shape(x,effect){
    if(effect==='clean')return x;
    const tail=effect==='bay'?.45:.06;
    const c=new OfflineAudioContext(1,Math.ceil(x.length+tail*rate),rate),b=c.createBuffer(1,x.length,rate);b.copyToChannel(x,0);
    const play=(at,gain,to)=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=gain;s.connect(g).connect(to);s.start(at)};
    const filter=(type,f,q=.707,gain=0)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=gain;return n};
    const chain=(...nodes)=>{nodes.reduce((a,n)=>a.connect(n));return nodes};
    const echo=(from,time,gain,tone)=>{const d=c.createDelay(1),g=c.createGain(),f=filter('lowpass',tone);d.delayTime.value=time;g.gain.value=gain;from.connect(d).connect(f).connect(g).connect(c.destination)};
    const wide=effect==='bay'?[240,4300]:effect==='recording'?[380,2900]:effect==='light'?[250,4400]:[290,3700];
    const drive=c.createWaveShaper(),curve=new Float32Array(1025),push=effect==='recording'?3.4:effect==='light'?.6:2.3; // 'light' is Dr. Sen's radio: the full one pushed the room around him forward.
    for(let i=0;i<1025;i++){const v=i/512-1;curve[i]=Math.tanh(v*push)/Math.tanh(push)}drive.curve=curve;drive.oversample='4x';
    const hot=c.createGain();hot.gain.value=1.5;
    const nodes=chain(hot,filter('highpass',wide[0]),filter('highpass',wide[0]),drive,filter('peaking',1900,.8,3.5),filter('lowpass',wide[1]),filter('lowpass',wide[1]));
    nodes.at(-1).connect(c.destination);play(0,1,hot);
    if(effect!=='bay'&&effect!=='light')play(0,.12,c.destination); // A little of the clean voice keeps the words clear.
    if(effect==='bay')echo(nodes.at(-1),.19,.22,2100);
    // Quiet open-channel hiss under the words.
    const n=c.createBuffer(1,c.length,rate),d=n.getChannelData(0);let seed=7;for(let i=0;i<d.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;d[i]=seed/2147483648}
    const s=c.createBufferSource(),g=c.createGain(),end=c.length/rate;s.buffer=n;
    const hiss=amp(effect==='recording'?-43:effect==='light'?-56:-50);g.gain.setValueAtTime(0,0);g.gain.linearRampToValueAtTime(hiss,.03);g.gain.setValueAtTime(hiss,end-.06);g.gain.linearRampToValueAtTime(0,end);
    s.connect(filter('bandpass',2100,.6)).connect(g).connect(c.destination);s.start();
    return (await c.startRendering()).getChannelData(0).slice();
  }
  // The effect must not change how loud the line is. Peaks stop at -4 dB, which leaves
  // room for the effects slider at 100% and the music underneath.
  function finish(y,wanted){
    const g=amp(wanted-level(y));let peak=0;
    for(let i=0;i<y.length;i++){let v=y[i]*g;const m=Math.abs(v);if(m>.42)v=Math.sign(v)*(.42+.2*Math.tanh((m-.42)/.2));y[i]=v;peak=Math.max(peak,Math.abs(v))}
    return peak;
  }
  async function opus(x){
    const packets=[];let head;
    const e=new AudioEncoder({output(p,m){const b=new Uint8Array(p.byteLength);p.copyTo(b);packets.push(b);head||=m?.decoderConfig?.description&&new Uint8Array(m.decoderConfig.description)},error(err){throw err}});
    e.configure({codec:'opus',sampleRate:rate,numberOfChannels:1,bitrate:64000,opus:{frameDuration:20000,application:'audio'}});
    // 312 samples of encoder delay come first. Pad so the last word is never cut.
    const pad=new Float32Array(Math.ceil((x.length+960)/960)*960);pad.set(x);
    for(let i=0;i<pad.length;i+=960)e.encode(new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:960,numberOfChannels:1,timestamp:Math.round(i/rate*1e6),data:pad.slice(i,i+960)}));
    await e.flush();e.close();
    const skip=head?head[10]|head[11]<<8:312;
    return ogg(packets,skip,x.length);
  }
  const table=Array.from({length:256},(_,i)=>{let r=i<<24;for(let k=0;k<8;k++)r=r&0x80000000?r<<1^0x04c11db7:r<<1;return r>>>0});
  function ogg(packets,skip,length){
    const text=s=>[...s].map(c=>c.charCodeAt(0)),pages=[];let serial=0x53464c53,sequence=0;
    const head=new Uint8Array([...text('OpusHead'),1,1,skip&255,skip>>8,128,187,0,0,0,0,0]);
    const vendor=text('Last Signal'),tags=new Uint8Array([...text('OpusTags'),vendor.length,0,0,0,...vendor,0,0,0,0]);
    function page(list,flags,granule){
      const lace=[];for(const p of list){let n=p.length;while(n>=255){lace.push(255);n-=255}lace.push(n)}
      const size=27+lace.length+list.reduce((s,p)=>s+p.length,0),b=new Uint8Array(size),v=new DataView(b.buffer);
      b.set(text('OggS'));b[5]=flags;v.setUint32(6,granule>>>0,true);v.setUint32(10,Math.floor(granule/2**32),true);
      v.setUint32(14,serial,true);v.setUint32(18,sequence++,true);b[26]=lace.length;b.set(lace,27);
      let at=27+lace.length;for(const p of list){b.set(p,at);at+=p.length}
      let crc=0;for(const x of b)crc=(crc<<8^table[(crc>>>24^x)&255])>>>0;v.setUint32(22,crc,true);pages.push(b);
    }
    page([head],2,0);page([tags],0,0);
    for(let i=0;i<packets.length;i+=40){const last=i+40>=packets.length;page(packets.slice(i,i+40),last?4:0,last?skip+length:(i+40)*960)}
    const all=new Uint8Array(pages.reduce((s,p)=>s+p.length,0));let at=0;for(const p of pages){all.set(p,at);at+=p.length}
    return all;
  }
  (async()=>{
    const source={};await Promise.all([...new Set(Object.values(cuts).map(c=>c[0]))].map(async n=>source[n]=await decode(n)));
    let done=0;
    for(const [id,cut] of Object.entries(cuts)){
      const dry=balance(source[cut[0]],cut),wanted=level(dry),wet=await shape(dry,cut[4]),peak=finish(wet,wanted),file=await opus(wet);
      const back=(await new OfflineAudioContext(1,1,rate).decodeAudioData(file.slice().buffer)).getChannelData(0);
      let ab=0,aa=0,bb=0;for(let i=0;i<Math.min(wet.length,back.length);i++){ab+=wet[i]*back[i];aa+=wet[i]**2;bb+=back[i]**2}
      const facts={seconds:+(wet.length/rate).toFixed(3),decoded:+(back.length/rate).toFixed(3),speech:+(dry.length/rate).toFixed(3),level:+level(back).toFixed(1),peak:+db(peak).toFixed(1),match:+(ab/Math.sqrt(aa*bb)).toFixed(4),effect:cut[4],take:cut[0]};
      await fetch('/line/'+id+'?'+new URLSearchParams({facts:JSON.stringify(facts)}),{method:'POST',body:file});
      log.textContent=++done+' of '+Object.keys(cuts).length;
    }
    await fetch('/done',{method:'POST'});log.textContent+=' finished';document.title='Finished';
  })().catch(error=>{log.textContent='FAILED '+error.stack;document.title='Failed'});
}
const server=http.createServer((request,reply)=>{
  const url=new URL(request.url,'http://localhost'),name=url.pathname;
  const send=(code,type,body)=>{reply.writeHead(code,{'Content-Type':type});reply.end(body)};
  if(request.method==='GET'&&name==='/')return send(200,'text/html',page);
  const take=/^\/masters\/(\w+)$/.exec(name);
  if(request.method==='GET'&&take){const wav=path.join(masters,take[1]+'.wav');return send(200,'audio/mpeg',fs.readFileSync(fs.existsSync(wav)?wav:path.join(masters,take[1]+'.mp3')))} // The browser recognises either kind.
  const line=/^\/line\/([\w.]+)$/.exec(name),parts=[];
  if(request.method!=='POST'||!line&&name!=='/done')return send(404,'text/plain','no');
  request.on('data',b=>parts.push(b)).on('end',()=>{
    if(line){
      if(!cuts[line[1]])return send(404,'text/plain','no');
      const bytes=Buffer.concat(parts),file=line[1].toLowerCase().replace('.','-')+'.ogg';
      fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,file),bytes);
      report[line[1]]={file:'assets/audio/story/voices/'+file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),...JSON.parse(url.searchParams.get('facts'))};
      return send(200,'text/plain','ok');
    }
    fs.writeFileSync(path.join(root,'tools/story-voice-assets.json'),JSON.stringify(report,null,1)+'\n');
    send(200,'text/plain','ok');console.log(Object.keys(report).length+' lines written, '+(Object.values(report).reduce((s,r)=>s+r.bytes,0)/1e6).toFixed(1)+' MB');
    server.close();server.closeAllConnections?.();
  });
});
server.listen(Number(process.argv[2])||8899,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+server.address().port+'/'));
