/* Last two seconds of the playfield only. No audio, page capture, readbacks,
   persistence or second simulation. Commands are local to the loss report. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterRecorder=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const duration=2, rate=12, capacity=duration*rate;

  function create({document,canvas,width,height}){
    const element=id=>document.getElementById(id);
    const panel=element('loss-recording'),output=element('recorder-view');
    if(!panel||!output)return null;
    const play=element('recorder-play'),slider=element('recorder-position');
    const stamp=element('recorder-stamp'),legend=element('recorder-legend');
    let view;
    try{view=output.getContext('2d',{alpha:false})}catch{return null}
    if(!view)return null;

    // 24 small surfaces plus one full-resolution impact still, under 14 MiB
    // of RGBA pixels. Only the last frame incurs the full-size copy.
    const ring=[];
    let still=null;
    let next=0,count=0,deadline=0,last=-1,frozen=false,failed=false;
    let fatal=null,clip=[],selected=-1,playing=false,elapsed=0;
    function reset(){
      next=count=deadline=elapsed=0;last=selected=-1;
      frozen=playing=false;fatal=null;clip=[];
      for(const frame of ring){frame.shots=null;frame.hit=null}
      panel.hidden=true;
    }
    function surface(w,h){
      const image=document.createElement('canvas');
      image.width=w;image.height=h;
      const brush=image.getContext('2d',{alpha:false});
      if(!brush)throw new Error('No recording surface');
      return {image,brush};
    }
    function finish(projectile){
      if(frozen||failed)return;
      fatal=projectile||null;
    }
    function sample(time,pilot,shots,dx,dy,terminal=false){
      if(frozen||failed)return;
      if(last<0||time<last||time-last>.45){
        next=count=0;deadline=time;
      }
      if(!terminal&&time+1e-6<deadline)return;
      try{
        const frame=terminal?(still??=surface(width,height)):(ring[next]??=surface(480,270));
        frame.brush.drawImage(canvas,0,0,frame.image.width,frame.image.height);
        frame.x=pilot.x+dx;frame.y=pilot.y+dy;frame.time=time;
        // Identify the exact fatal round even when several rounds overlap.
        // Weak keys keep the replay from extending any projectile's lifetime.
        frame.shots=new WeakMap();frame.hit=null;
        for(const b of shots){
          if(Number.isFinite(b.x)&&Number.isFinite(b.y))frame.shots.set(b,{x:b.x+dx,y:b.y+dy});
        }
        last=time;
        if(terminal){freeze(frame);return}
        next=(next+1)%capacity;count=Math.min(count+1,capacity);
        deadline=Math.max(deadline+1/rate,time+1/(rate*2));
      }catch{
        // A canvas allocation failure must never stop a run or block Retry.
        failed=true;reset();ring.length=0;still=null;
      }
    }
    function freeze(impact){
      frozen=true;clip=[];
      for(let i=0;i<count;i++){
        const f=ring[(next-count+i+capacity)%capacity];
        f.hit=fatal&&f.shots.get(fatal);f.shots=null;
        if(f.time>=last-duration-.001&&f.time<last)clip.push(f);
      }
      impact.hit=fatal&&impact.shots.get(fatal);impact.shots=null;
      clip.push(impact);fatal=null;
      const end=clip.length-1;
      const hasTrail=clip.some(f=>f.hit);
      legend.textContent=hasTrail?'AMBER TRACE  /  FINAL SHOT':'CYAN BRACKETS  /  YOUR SHIP';
      slider.max=String(end);slider.disabled=play.disabled=end===0;
      panel.hidden=false;
      display(end);
    }
    function paint(frame,index){
      view.setTransform(output.width/width,0,0,output.height/height,0,0);
      view.drawImage(frame.image,0,0,width,height);
      view.save();
      view.shadowColor='#020614';view.shadowBlur=4;
      view.lineCap='round';view.lineJoin='round';
      // Trace the actual sampled positions, including steering and camera movement.
      // A beam, hazard, toxin or contact never gets a made-up bullet path.
      if(frame.hit||index===clip.length-1){
        view.beginPath();let connected=false;
        for(let i=0;i<=index;i++){
          const point=clip[i].hit;
          if(!point){connected=false;continue}
          if(connected)view.lineTo(point.x,point.y);else view.moveTo(point.x,point.y);
          connected=true;
        }
        view.strokeStyle='#1c1111cc';view.lineWidth=5.5;view.stroke();
        view.setLineDash([7,8]);view.strokeStyle='#ffc27a';view.lineWidth=2.7;view.stroke();view.setLineDash([]);
        if(frame.hit){
          view.beginPath();view.arc(frame.hit.x,frame.hit.y,12,0,Math.PI*2);
          view.strokeStyle='#ffb265';view.lineWidth=2.8;view.stroke();
        }
      }
      view.translate(frame.x,frame.y);
      view.strokeStyle='#9efbff';view.lineWidth=2.7;
      view.beginPath();
      for(const x of [-1,1])for(const y of [-1,1]){
        view.moveTo(x*29,y*25);view.lineTo(x*39,y*25);view.lineTo(x*39,y*15);
      }
      view.stroke();
      if(index===clip.length-1){
        view.fillStyle='#fff0d8';view.beginPath();view.arc(0,0,3.5,0,Math.PI*2);view.fill();
      }
      view.restore();
    }
    function label(){
      play.textContent=playing?'PAUSE':selected===clip.length-1?'REPLAY':'PLAY';
      play.setAttribute('aria-label',playing?'Pause flight recording':'Play flight recording at half speed');
    }
    function display(index){
      if(index===selected||!clip[index])return;
      const f=clip[index];selected=index;
      paint(f,index);
      const remaining=Math.max(0,last-f.time);
      stamp.textContent=index===clip.length-1?'IMPACT':'−'+remaining.toFixed(2)+' s';
      slider.value=String(index);
      slider.setAttribute('aria-valuetext',index===clip.length-1?'Impact':remaining.toFixed(2)+' seconds before impact');
      slider.style.setProperty('--elapsed',100*index/Math.max(1,clip.length-1)+'%');label();
    }
    function pause(){if(playing){playing=false;label()}}
    play.onclick=()=>{
      if(playing){pause();return}
      if(clip.length<2)return;
      if(selected===clip.length-1)display(0);
      elapsed=clip[selected].time;playing=true;label();
    };
    slider.oninput=()=>{pause();display(Number(slider.value))};
    function tick(dt){
      if(!playing)return;
      elapsed+=Math.min(dt,.1)*.5;
      let i=selected;
      while(i<clip.length-1&&clip[i+1].time<=elapsed+1e-6)i++;
      display(i);if(i===clip.length-1)pause();
    }
    reset();
    return {reset,sample,finish,pause,tick,get frozen(){return frozen||failed},get playing(){return playing}};
  }
  return Object.freeze({create});
});
