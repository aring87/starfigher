/* Starfighter hosted playtest reporting. Timings come from the existing private tablet helper.
 * No network upload or automatic sharing; the player chooses a share destination or saves the JSON locally. */
(function(){
  'use strict';
  // The private tablet server injects its own report helper. Keep its existing direct-to-PC flow.
  if(document.querySelector('script[src^="__tablet-link.js"]'))return;
  const kit=window.StarfighterDiagnostics;let log=null;
  if(kit)window.StarfighterDiagnostics={...kit,create(options){
    try{if(localStorage.getItem(kit.keys.enabled)===null)localStorage.setItem(kit.keys.enabled,'1')}catch{}
    log=kit.create(options);
    return log}};
  const round=(v,p=1)=>Math.round(v*10**p)/10**p,KEEP=4000;
  const spread=list=>{const s=[...list].sort((a,b)=>a-b),at=q=>round(s[Math.min(s.length-1,Math.floor(s.length*q))]);return s.length?{count:s.length,p50:at(.5),p90:at(.9),p99:at(.99),max:round(s.at(-1))}:null};
  const put=(list,value)=>{if(list.length<KEEP)list.push(value);else list[Math.random()*KEEP|0]=value};

  /* Fingers: how late a movement reaches the page, how late the next picture starts, and how far a thumb goes before the first movement is told. */
  const toPage=[],toFrame=[],between=[],firstPixels=[],firstWait=[],down=new Map(),flightGap=[],menuGap=[];let newest=0,last=0;
  const inFlight=()=>!!document.documentElement.dataset.touchFlight;
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch')down.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,first:true,last:0,stick:!!e.target.closest?.('.touch-steer')});if(down.get(e.pointerId)?.stick){ring=document.querySelector('.touch-stick')?.offsetWidth||ring;trace(1,e)}},true);
  addEventListener('pointermove',e=>{
    const f=down.get(e.pointerId);if(!f?.stick)return;
    if(f.first){f.first=false;put(firstPixels,Math.hypot(e.clientX-f.x,e.clientY-f.y));put(firstWait,e.timeStamp-f.t)}
    else put(between,e.timeStamp-f.last);
    f.last=e.timeStamp;put(toPage,performance.now()-e.timeStamp);newest=e.timeStamp;trace(0,e);
  },true);
  for(const end of['pointerup','pointercancel'])addEventListener(end,e=>{if(down.get(e.pointerId)?.stick)trace(end==='pointerup'?2:3,e);down.delete(e.pointerId)},true);
  // The path of the steering thumb, about the last minute: 1 down, 0 moved, 2 lifted, 3 taken away; when; where.
  const path=[];let ring=null;
  function trace(kind,e){path.push([kind,Math.round(e.timeStamp),Math.round(e.clientX*2)/2,Math.round(e.clientY*2)/2]);if(path.length>6500)path.splice(0,500)}
  let cancels=0;addEventListener('pointercancel',()=>cancels++,true);
  requestAnimationFrame(function tick(n){
    const now=performance.now();if(newest){put(toFrame,now-newest);newest=0}
    if(last&&n-last<1000){put(inFlight()?flightGap:menuGap,n-last)}last=document.hidden?0:n;requestAnimationFrame(tick);
  });

  /* The tablet itself */
  function graphics(){try{const gl=document.createElement('canvas').getContext('webgl'),info=gl.getExtension('WEBGL_debug_renderer_info');const name=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);gl.getExtension('WEBGL_lose_context')?.loseContext();return String(name).slice(0,120)}catch{return null}}
  function speed(){let x=1;const t=performance.now();for(let i=0;i<3e6;i++)x=Math.sin(x)+i%7;return round(performance.now()-t+(x>1e9?1:0))}
  function loading(){const all=performance.getEntriesByType('resource');return{files:all.length,megabytes:round(all.reduce((n,r)=>n+(r.transferSize||0),0)/1e6),slowest:all.map(r=>[round(r.duration,0),r.name.split('?')[0].split('/').slice(3).join('/').slice(0,80)]).sort((a,b)=>b[0]-a[0]).slice(0,8)}}
  function felt(since=0){
    const screenBox=document.querySelector('canvas'),picture=screenBox?.getBoundingClientRect();
    return{
      touch:{thumbToPageMs:spread(toPage),thumbToPictureMs:spread(toFrame),betweenMovesMs:spread(between),firstMovePixels:spread(firstPixels),firstMoveWaitMs:spread(firstWait),cancelled:cancels,ring,path:path.filter(p=>p[1]>since)},
      picture:{flightFrameMs:spread(flightGap),menuFrameMs:spread(menuGap),drawn:screenBox?[screenBox.width,screenBox.height]:null,shown:picture?[round(picture.width),round(picture.height)]:null,limit:window.StarfighterTouch?.renderLimit??null,light:window.StarfighterTouch?.light??null,says:['(pointer: coarse)','(any-pointer: fine)','(hover: none)'].filter(q=>matchMedia(q).matches)}};
  }
  function report(){
    return{kind:'starfighter-tablet-report',at:new Date().toISOString(),...felt(),
      tablet:{threads:navigator.hardwareConcurrency??null,memoryGB:navigator.deviceMemory??null,graphics:graphics(),testSumMs:[speed(),speed(),speed()],page:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,fullScreen:!!document.fullscreenElement,browser:navigator.userAgent.slice(0,240)},
      loading:loading(),game:log?.snapshot?.()??null,delivery:'manual-share',playtest:'v300-art'};
  }


  function filename(){return 'starfighter-tablet-report-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'}
  function download(blob,name){
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=name;link.style.display='none';document.body.append(link);
    try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
  }
  addEventListener('DOMContentLoaded',()=>{
    const home=document.querySelector('#pause .pause-actions');
    if(!home||document.getElementById('tablet-report'))return;
    const button=document.createElement('button');button.type='button';button.id='tablet-report';
    button.className='secondary';button.textContent='SEND REPORT';
    button.title='Share the diagnostic JSON to your computer, or download it if sharing is unavailable.';
    // Keep the report near Resume and above the less frequent utility actions.
    const resume=document.getElementById('resume-btn');
    if(resume?.parentNode===home)resume.after(button);else home.append(button);
    let pending=false,reset;
    const say=(text,delay=0)=>{clearTimeout(reset);button.textContent=text;if(delay)reset=setTimeout(()=>{button.textContent='SEND REPORT'},delay)};
    button.addEventListener('click',async()=>{
      if(pending)return;
      pending=true;button.disabled=true;say('PREPARING REPORT...');
      try{
        // This executes during the user's tap, before awaiting anything, to keep the share gesture valid.
        const data=report(),name=filename(),json=JSON.stringify(data,null,1);
        const blob=new Blob([json],{type:'application/json'});
        const file=typeof File==='function'?new File([blob],name,{type:'application/json'}):null;
        let canShare=false;
        try{canShare=!!file&&typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare({files:[file]}))}catch{}
        if(canShare){
          try{await navigator.share({title:'Starfighter tablet report',files:[file]});say('SHARE COMPLETE',6500);return}
          catch(error){if(error?.name==='AbortError'){say('SEND REPORT');return}}
        }
        download(blob,name);say('REPORT SAVED · SHARE FILE',8500);
      }catch{say('REPORT FAILED · TRY AGAIN',6500)}
      finally{pending=false;button.disabled=false}
    });
    const note=document.querySelector('#diagnostics-group small');
    if(note)note.textContent='Records playtest performance, combat and touch timings locally. No pilot names or saves are included. SEND REPORT on the pause screen opens your share sheet or saves a JSON file. Nothing is uploaded automatically.';
  });
})();
