/* Only on the copy that tools/share-to-tablet.py hands to the tablet. Never part of the game itself.
 * Turns on the game's own diagnostics log, times the fingers, and adds SEND REPORT to the pause screen.
 * The report goes to the owner's own computer, and only when that button is pressed. */
(function(){
  'use strict';
  const kit=window.StarfighterDiagnostics;let log=null;
  if(kit)window.StarfighterDiagnostics={...kit,create(options){
    try{if(localStorage.getItem(kit.keys.enabled)===null)localStorage.setItem(kit.keys.enabled,'1')}catch{}
    return log=kit.create(options)}};
  const round=(v,p=1)=>Math.round(v*10**p)/10**p,KEEP=4000;
  const spread=list=>{const s=[...list].sort((a,b)=>a-b),at=q=>round(s[Math.min(s.length-1,Math.floor(s.length*q))]);return s.length?{count:s.length,p50:at(.5),p90:at(.9),p99:at(.99),max:round(s.at(-1))}:null};
  const put=(list,value)=>{if(list.length<KEEP)list.push(value);else list[Math.random()*KEEP|0]=value};

  /* Fingers: how late a movement reaches the page, how late the next picture starts, and how far a thumb goes before the first movement is told. */
  const toPage=[],toFrame=[],between=[],firstPixels=[],firstWait=[],down=new Map(),flightGap=[],menuGap=[];let newest=0,last=0;
  const inFlight=()=>!!document.documentElement.dataset.touchFlight;
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch')down.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,first:true,last:0,stick:!!e.target.closest?.('.touch-steer')})},true);
  addEventListener('pointermove',e=>{
    const f=down.get(e.pointerId);if(!f?.stick)return;
    if(f.first){f.first=false;put(firstPixels,Math.hypot(e.clientX-f.x,e.clientY-f.y));put(firstWait,e.timeStamp-f.t)}
    else put(between,e.timeStamp-f.last);
    f.last=e.timeStamp;put(toPage,performance.now()-e.timeStamp);newest=e.timeStamp;
  },true);
  for(const end of['pointerup','pointercancel'])addEventListener(end,e=>down.delete(e.pointerId),true);
  let cancels=0;addEventListener('pointercancel',()=>cancels++,true);
  requestAnimationFrame(function tick(n){
    const now=performance.now();if(newest){put(toFrame,now-newest);newest=0}
    if(last&&n-last<1000)put(inFlight()?flightGap:menuGap,n-last);last=document.hidden?0:n;requestAnimationFrame(tick);
  });

  /* The tablet itself */
  function graphics(){try{const gl=document.createElement('canvas').getContext('webgl'),info=gl.getExtension('WEBGL_debug_renderer_info');const name=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);gl.getExtension('WEBGL_lose_context')?.loseContext();return String(name).slice(0,120)}catch{return null}}
  function speed(){let x=1;const t=performance.now();for(let i=0;i<3e6;i++)x=Math.sin(x)+i%7;return round(performance.now()-t+(x>1e9?1:0))}
  function loading(){const all=performance.getEntriesByType('resource');return{files:all.length,megabytes:round(all.reduce((n,r)=>n+(r.transferSize||0),0)/1e6),slowest:all.map(r=>[round(r.duration,0),r.name.split('?')[0].split('/').slice(3).join('/').slice(0,80)]).sort((a,b)=>b[0]-a[0]).slice(0,8)}}
  function report(){
    const screenBox=document.querySelector('canvas'),picture=screenBox?.getBoundingClientRect();
    return{kind:'starfighter-tablet-report',at:new Date().toISOString(),
      touch:{thumbToPageMs:spread(toPage),thumbToPictureMs:spread(toFrame),betweenMovesMs:spread(between),firstMovePixels:spread(firstPixels),firstMoveWaitMs:spread(firstWait),cancelled:cancels},
      picture:{flightFrameMs:spread(flightGap),menuFrameMs:spread(menuGap),drawn:screenBox?[screenBox.width,screenBox.height]:null,shown:picture?[round(picture.width),round(picture.height)]:null,limit:window.StarfighterTouch?.renderLimit??null},
      tablet:{threads:navigator.hardwareConcurrency??null,memoryGB:navigator.deviceMemory??null,graphics:graphics(),testSumMs:[speed(),speed(),speed()],page:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,fullScreen:!!document.fullscreenElement,browser:navigator.userAgent.slice(0,240)},
      loading:loading(),game:log?.snapshot?.()??null};
  }
  addEventListener('DOMContentLoaded',()=>{
    const home=document.querySelector('#pause .pause-actions');if(!home)return;
    const button=document.createElement('button');button.type='button';button.id='tablet-report';button.className='secondary';button.textContent='SEND REPORT';home.append(button);
    const say=(text,wait)=>{button.textContent=text;button.disabled=!wait;if(wait)setTimeout(()=>{button.textContent='SEND REPORT'},wait)};
    button.addEventListener('click',()=>{
      say('SENDING...');
      setTimeout(async()=>{
        try{const answer=await fetch('/__tablet-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report())});say(answer.ok?'REPORT SENT':'COULD NOT SEND',5000)}
        catch{say('COULD NOT SEND',5000)}
      },60);
    });
    const note=document.querySelector('#diagnostics-group small');if(note)note.textContent='Records performance, perks, weapon use, hits, kill times and damage on this tablet. No pilot names or saves are included. It goes to your own computer only when you press SEND REPORT on the pause screen.';
  });
})();
