'use strict';
/* Turns finished songs into game files: stereo Ogg Opus, matched in loudness, otherwise untouched.
   node tools/build-music.cjs            makes the game file for every song in tools/music-songs.json
   node tools/build-music.cjs --measure  only measures every song in music/, and writes nothing there
   Then open the printed page in Chrome or Edge. The page does the audio work, because the
   browser already has the decoder and an Opus encoder. The WAV masters beside the game files are
   never changed. ONLY=level11,boss15 builds just those songs. */
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),music=path.join(root,'music'),measure=process.argv.includes('--measure');
const plan=JSON.parse(fs.readFileSync(path.join(__dirname,'music-songs.json'),'utf8')),results={};
const every=['','bosses','epic'].flatMap(d=>fs.readdirSync(path.join(music,d)).filter(f=>/\.(mp3|ogg|wav)$/.test(f)).map(f=>(d?d+'/':'')+f));
const only=process.env.ONLY?.split(',');
const jobs=measure?every.map(file=>({file})):Object.entries(plan.songs).filter(([name])=>!only||only.includes(name)).map(([name,s])=>({name,file:s.file.replace(/^music\//,'').replace(/\.ogg$/,'.wav'),target:plan.loudness[s.kind]}));
if(!jobs.length||only&&jobs.length!==only.length)throw Error('ONLY names a song that is not in music-songs.json');
const page=`<!doctype html><meta charset="utf-8"><title>Music</title><pre id="log">working</pre><script>(${render.toString()})(${JSON.stringify(jobs)},${JSON.stringify({bitrate:plan.bitrate,ceiling:plan.ceiling})})</script>`;
function render(jobs,setup){
  const rate=48000,log=document.getElementById('log'),db=v=>20*Math.log10(v+1e-9),amp=v=>10**(v/20),round=(v,n=2)=>+v.toFixed(n);
  const decode=async bytes=>new OfflineAudioContext(2,1,rate).decodeAudioData(bytes);
  const sides=b=>[b.getChannelData(0),b.getChannelData(b.numberOfChannels>1?1:0)];
  // Integrated loudness as in ITU-R BS.1770: how loud a whole song feels, in LUFS.
  function loudness(channels){
    const step=4800,n=Math.floor(channels[0].length/step),power=new Float64Array(n);
    for(const x of channels){
      let a1=0,a2=0,b1=0,b2=0;
      for(let k=0;k<n;k++){let sum=0;for(let i=k*step,end=i+step;i<end;i++){
        const v=x[i]+1.69065929318241*a1-.73248077421585*a2,s=1.53512485958697*v-2.69169618940638*a1+1.19839281085285*a2;a2=a1;a1=v;
        const w=s+1.99004745483398*b1-.99007225036621*b2,y=w-2*b1+b2;b2=b1;b1=w;sum+=y*y;
      }power[k]+=sum/step}
    }
    const blocks=[];for(let k=0;k+4<=n;k++)blocks.push((power[k]+power[k+1]+power[k+2]+power[k+3])/4);
    const lufs=v=>-.691+10*Math.log10(v+1e-15),mean=list=>list.reduce((a,b)=>a+b,0)/(list.length||1);
    const heard=blocks.filter(v=>lufs(v)>-70),gate=lufs(mean(heard))-10;return lufs(mean(heard.filter(v=>lufs(v)>gate)));
  }
  const peak=channels=>{let m=0;for(const x of channels)for(let i=0;i<x.length;i++){const v=Math.abs(x[i]);if(v>m)m=v}return m};
  async function opus(channels){
    const packets=[],length=channels[0].length,padded=Math.ceil((length+960)/960)*960;let head,failed;
    const e=new AudioEncoder({output(p,m){const b=new Uint8Array(p.byteLength);p.copyTo(b);packets.push(b);head||=m?.decoderConfig?.description&&new Uint8Array(m.decoderConfig.description)},error(err){failed=err}});
    e.configure({codec:'opus',sampleRate:rate,numberOfChannels:2,bitrate:setup.bitrate,opus:{frameDuration:20000,application:'audio'}});
    for(let i=0;i<padded;i+=960){
      const data=new Float32Array(1920);channels.forEach((x,c)=>data.set(x.subarray(i,Math.min(i+960,length)),c*960));
      e.encode(new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:960,numberOfChannels:2,timestamp:Math.round(i/rate*1e6),data}));
      if(e.encodeQueueSize>400)await new Promise(r=>setTimeout(r));
    }
    await e.flush();e.close();if(failed)throw failed;
    return ogg(packets,head?head[10]|head[11]<<8:312,length);
  }
  const table=Array.from({length:256},(_,i)=>{let r=i<<24;for(let k=0;k<8;k++)r=r&0x80000000?r<<1^0x04c11db7:r<<1;return r>>>0});
  function ogg(packets,skip,length){
    const text=s=>[...s].map(c=>c.charCodeAt(0)),pages=[],serial=0x53464d53;let sequence=0;
    const head=new Uint8Array([...text('OpusHead'),1,2,skip&255,skip>>8,128,187,0,0,0,0,0]); // Two channels.
    const vendor=text('Last Signal'),tags=new Uint8Array([...text('OpusTags'),vendor.length,0,0,0,...vendor,0,0,0,0]);
    function sheet(list,flags,granule){
      const lace=[];for(const p of list){let n=p.length;while(n>=255){lace.push(255);n-=255}lace.push(n)}
      const b=new Uint8Array(27+lace.length+list.reduce((s,p)=>s+p.length,0)),v=new DataView(b.buffer);
      b.set(text('OggS'));b[5]=flags;v.setUint32(6,granule>>>0,true);v.setUint32(10,Math.floor(granule/2**32),true);
      v.setUint32(14,serial,true);v.setUint32(18,sequence++,true);b[26]=lace.length;b.set(lace,27);
      let at=27+lace.length;for(const p of list){b.set(p,at);at+=p.length}
      let crc=0;for(const x of b)crc=(crc<<8^table[(crc>>>24^x)&255])>>>0;v.setUint32(22,crc,true);pages.push(b);
    }
    sheet([head],2,0);sheet([tags],0,0);
    for(let i=0;i<packets.length;i+=40){const last=i+40>=packets.length;sheet(packets.slice(i,i+40),last?4:0,last?skip+length:(i+40)*960)}
    const all=new Uint8Array(pages.reduce((s,p)=>s+p.length,0));let at=0;for(const p of pages){all.set(p,at);at+=p.length}
    return all;
  }
  async function one(job){
    const song=await decode(await (await fetch('/song/'+job.file)).arrayBuffer()),x=sides(song),facts={seconds:round(song.duration,3),channels:song.numberOfChannels,loudness:round(loudness(x)),peak:round(db(peak(x)))};
    if(!job.name)return fetch('/facts/'+job.file,{method:'POST',body:JSON.stringify(facts)});
    // One steady volume change for the whole song, never above the ceiling. Nothing else is touched.
    const gain=Math.min(job.target-facts.loudness,setup.ceiling-facts.peak),g=amp(gain),y=x.map(c=>c.map(v=>v*g)),file=await opus(y);
    const back=await decode(file.slice().buffer),z=sides(back);let ab=0,aa=0,bb=0;
    y.forEach((c,s)=>{const d=z[s];for(let i=0;i<Math.min(c.length,d.length);i++){ab+=c[i]*d[i];aa+=c[i]*c[i];bb+=d[i]*d[i]}});
    const made={seconds:round(back.duration,3),channels:back.numberOfChannels,gain:round(gain),loudness:round(loudness(z)),peak:round(db(peak(z))),match:round(ab/Math.sqrt(aa*bb),4),kbps:Math.round(file.length*8/back.duration/1000),master:facts};
    return fetch('/made/'+job.name+'?'+new URLSearchParams({facts:JSON.stringify(made)}),{method:'POST',body:file});
  }
  (async()=>{
    let done=0;const queue=[...jobs];
    await Promise.all([1,2,3].map(async()=>{for(let job;job=queue.shift();){await one(job);log.textContent=++done+' of '+jobs.length}}));
    await fetch('/done',{method:'POST'});log.textContent+=' finished';document.title='Finished';
  })().catch(error=>{log.textContent='FAILED '+error.stack;document.title='Failed';fetch('/failed',{method:'POST',body:String(error.stack)})});
}
const server=http.createServer((request,reply)=>{
  const url=new URL(request.url,'http://localhost'),name=decodeURIComponent(url.pathname),parts=[];
  const send=(code,type,body)=>{reply.writeHead(code,{'Content-Type':type});reply.end(body)};
  if(request.method==='GET'&&name==='/')return send(200,'text/html',page);
  const song=name.replace('/song/','');
  if(request.method==='GET')return jobs.some(j=>j.file===song)?send(200,'application/octet-stream',fs.readFileSync(path.join(music,song))):send(404,'text/plain','no');
  request.on('data',b=>parts.push(b)).on('end',()=>{
    const bytes=Buffer.concat(parts),[,what,...rest]=name.split('/'),id=rest.join('/');
    if(what==='facts'&&jobs.some(j=>j.file===id)){results[id]=JSON.parse(bytes);return send(200,'text/plain','ok')}
    if(what==='made'&&!measure&&jobs.some(j=>j.name===id)){
      fs.writeFileSync(path.join(root,plan.songs[id].file),bytes);
      plan.songs[id].made={bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),...JSON.parse(url.searchParams.get('facts'))};
      return send(200,'text/plain','ok');
    }
    if(what!=='done'&&what!=='failed')return send(404,'text/plain','no');
    send(200,'text/plain','ok');server.close();server.closeAllConnections?.();
    if(what==='failed'){console.error('FAILED '+bytes);process.exitCode=1;return}
    if(measure)for(const file of every)console.log(file.padEnd(28)+JSON.stringify(results[file]));
    else{fs.writeFileSync(path.join(__dirname,'music-songs.json'),JSON.stringify(plan,null,1)+'\n');for(const j of jobs)console.log(j.name.padEnd(9)+JSON.stringify(plan.songs[j.name].made))}
  });
});
server.listen(Number(process.argv.find(a=>/^\d+$/.test(a)))||8898,'127.0.0.1',()=>console.log('Open http://localhost:'+server.address().port+'/'));
