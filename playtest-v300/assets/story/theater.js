/* Story theater and in-run cinematics. The campaign supplies a single completion
   callback. Only the playable flight can report a completed loop to the host. */
(function(root){
  'use strict';
  const {chapters,frames,duration}=root.StarfighterStory;
  const pad=n=>String(n).padStart(2,'0');
  const clock=sec=>Math.floor(sec/60)+':'+pad(Math.floor(sec%60));
  const total=chapters.reduce((sum,c)=>sum+duration(c),0);
  const button=(act,text,cls='')=>`<button type="button" data-film="${act}" class="${cls}">${text}</button>`;
  const playIcon='<i class="ls-play" aria-hidden="true"></i>';
  const plate=(key,alt='')=>`<span class="ls-art" data-frame="${key}"><img src="${frames[key].src}" class="half-${frames[key].half}" alt="${alt}" draggable="false"></span>`;
  const mark='<span class="ls-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  function create(options){
    const dialog=document.createElement('dialog');
    if(!dialog.showModal)return null;
    dialog.id='ls-film';
    dialog.setAttribute('aria-label','Last Signal story theater');
    options.host.appendChild(dialog);
    const score=root.StarfighterScore?.create();
    const find=q=>dialog.querySelector(q), control=key=>find('[data-film="'+key+'"]');
    let view='',chapter=0,index=0,elapsed=0,paused=false,all=false,awaiting=false,muted=false;
    let callback=null,returnTo='',trigger=null,last=0,raf=0,held=null;
    // Both Engines Out: its picture, its controls, and the last shot of a flight opened on its own.
    let loopNotice=0,pane=null,flight=null,stopAt=-1,pointer=null,stick=null,stickFire=false,loopNow=false,tapped=0;
    const keysDown=new Map();
    const shot=()=>chapters[chapter].shots[index];
    const playing=()=>view==='film';
    const isStory=()=>!!callback;
    function focus(el){el?.focus({preventScroll:true})}
    function enter(){
      if(dialog.open)return;
      trigger=document.activeElement;muted=options.muted();
      dialog.dataset.calm=String(options.calm());
      dialog.showModal();options.enter();
      Promise.resolve().then(()=>score?.prepare(muted?null:options.audio().context)).catch(()=>{});
    }
    function freeze(cut=false){
      cancelAnimationFrame(raf);raf=0;last=0;held=null;score?.stop(cut);
      if(!cut){flight?.silence();release()}
    }
    function close(){
      if(!dialog.open)return;
      freeze();
      const done=callback,previous=trigger;
      callback=trigger=null;returnTo=view='';paused=awaiting=false;endFlight();stopAt=-1;
      dialog.close();dialog.replaceChildren();
      if(!done)focus(previous);
      options.leave();
      done?.();
    }
    function back(){
      if(playing()&&returnTo==='board')return board(chapter,index);
      if(view==='board'||playing()&&returnTo==='library')return library(chapter);
      close();
    }
    function setView(mode){
      freeze();endFlight();stopAt=-1;enter();view=mode;dialog.dataset.view=mode;
      dialog.scrollTop=0;
    }
    function header(label,backLabel){
      return `<header class="ls-header"><div>${mark} <span>LAST SIGNAL</span><b>${label}</b></div>${button('back',backLabel+' &nbsp; ×','ls-close')}</header>`;
    }
    function library(which=0){
      if(callback)return;
      setView('library');chapter=which;
      dialog.innerHTML=header('Story Theater','Close')+`
        <section class="ls-feature">
          <div class="ls-cover"></div>
          <div class="ls-description">
            <div class="ls-small ls-chapter"></div><h2></h2><p></p>
            <div class="ls-actions">${button('play',playIcon+'Play scene','ls-main')}${button('board','Storyboard')}</div>
          </div>
        </section>
        <div class="ls-row"><strong>Campaign scenes</strong>${button('all',playIcon+'Play all &nbsp; · &nbsp; '+clock(total),'ls-link')}</div>
        <nav class="ls-list" aria-label="Choose a scene">${chapters.map((c,i)=>button('select-'+i,plate(c.cover)+`<small>${pad(i+1)} &nbsp; / &nbsp; ${c.when}</small><strong>${c.title}</strong>`,'ls-card')).join('')}</nav>
        <div class="ls-note">Includes the ending &nbsp; · &nbsp; Replays leave your campaign save untouched</div>`;
      select(which);focus(control('play'));
    }
    function select(i){
      chapter=i;
      const c=chapters[i];
      find('.ls-cover').innerHTML=plate(c.cover);
      find('.ls-description h2').textContent=c.title;
      find('.ls-description p').textContent=c.logline;
      find('.ls-chapter').textContent='Scene '+pad(i+1)+'   /   '+c.when+'   /   '+clock(duration(c));
      dialog.querySelectorAll('.ls-card').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
    }
    function board(which,at=0){
      if(callback)return;
      setView('board');chapter=which;
      const c=chapters[which];
      let time=0;
      dialog.innerHTML=header('Storyboard','Scenes')+`
        <div class="ls-board-heading"><div><div class="ls-small">Scene ${pad(which+1)} &nbsp; / &nbsp; ${c.when}</div><h2>${c.title}</h2></div>
        <div class="ls-actions">${button('prev-chapter','‹ Prev')}${button('next-chapter','Next ›')}${button('play',playIcon+'Play','ls-main')}</div></div>
        <div class="ls-board">${c.shots.map((s,n)=>{
          const stamp=clock(time);time+=s.seconds;
          return button('cue-'+n,plate(s.art)+`<span class="ls-stamp">${pad(n+1)} &nbsp; / &nbsp; ${stamp}</span><small>${s.speaker}</small><span class="ls-line">${s.line}</span>`,'ls-panel');
        }).join('')}</div>`;
      control('prev-chapter').disabled=which===0;control('next-chapter').disabled=which===chapters.length-1;
      const selected=control('cue-'+at);focus(selected);selected.scrollIntoView({block:'nearest'});
    }
    function play(which,from=0,continuous=false,done=null){
      if(callback)return;
      returnTo=view;callback=done;chapter=which;index=from;all=continuous;
      setView('film');
      dialog.innerHTML=`
        <div class="ls-top"><div>${mark}<strong class="ls-now"></strong></div><span class="ls-number"></span></div>
        <div class="ls-image"><div class="ls-still"></div><canvas aria-hidden="true" width="1400" height="560"></canvas><div class="ls-location"></div></div>
        <div class="ls-caption" aria-live="polite" aria-atomic="true"><div><strong class="ls-speaker"></strong><span class="ls-taps" aria-hidden="true"></span></div><p></p></div>
        <div class="ls-controls"><div class="ls-timeline" aria-hidden="true"></div>
          <div class="ls-buttons"><div class="ls-transport">${button('prev','‹ <span>Prev</span>')}${button('pause','Pause')}${button('next','<span>Next</span> ›')}
          <span class="ls-runtime"></span></div>
          <div class="ls-extra">${button('sound','Sound')}${button('back',done?'Skip scene':returnTo?'Back':'Close','ls-exit')}</div></div>
        </div>`;
      control('prev').setAttribute('aria-label','Previous shot');control('next').setAttribute('aria-label','Next shot');
      if(chapters[which].shots.some(s=>s.flight))root.StarfighterLastFlight?.prepare();
      paused=false;loadShot();focus(dialog);
    }
    // Some shots are flown, not watched. The flight keeps its place while the film moves from line to line.
    function setFlight(s){
      const over=!!pane&&!s.flight;
      if(!s.flight||!root.StarfighterLastFlight){endFlight();dialog.dataset.flight=over?'over':'';return}
      if(!pane){
        pane=document.createElement('div');pane.className='ls-flight';
        pane.innerHTML='<canvas aria-hidden="true" width="1280" height="720"></canvas><div class="ls-sky-title" role="status" data-shown="false" data-engines="both"><span aria-hidden="true"><b class="both">BOTH</b><b class="one">ONE</b> ENGINE<b class="more">S</b> OUT</span></div><div class="ls-sky-hint" data-shown="false"></div>';
        find('.ls-image').appendChild(pane);
        loopNotice=0;
        flight=root.StarfighterLastFlight.create(pane.querySelector('canvas'),()=>{
          const name=options.loopComplete?.();
          if(!name)return;
          pane.querySelector('.ls-sky-hint').textContent='SKIN UNLOCKED  /  '+name.toUpperCase();
          loopNotice=4
        });flight.calm=options.calm();
        const go=e=>{
          const box=pane.getBoundingClientRect(),k=Math.max(box.width/960,box.height/540)||1;
          pointer=e.pointerType==='touch'||flightInput().mouse?[(e.clientX-box.left-box.width/2)/k+480,(e.clientY-box.top-box.height/2)/k+270]:null;
        };
        pane.addEventListener('pointermove',go);pane.addEventListener('pointerleave',()=>{pointer=null});
        pane.addEventListener('pointerdown',e=>{
          if(paused)return;go(e);
          if(e.pointerType!=='touch'||e.timeStamp-tapped<340)loopNow=true;
          tapped=e.timeStamp;
        });
        const i=flightInput();
        pane.querySelector('.ls-sky-hint').textContent=i.device==='touch'?'THUMB STICK  FLY   ·   LOOP BUTTON  LOOP':i.device==='controller'?'LEFT STICK  FLY   ·   '+i.keys('fire')+'  LOOP':['up','left','down','right'].map(i.label).join(' ')+'  FLY   ·   '+i.keys('fire')+'  LOOP';
        const reward=options.loopGoal?.();
        if(reward)pane.querySelector('.ls-sky-hint').textContent+='\nCOMPLETE A LOOP  /  '+reward.toUpperCase()+' SKIN';
        focus(dialog);
      }
      dialog.dataset.flight='on';flight.enter(s.flight);
    }
    function endFlight(){
      flight?.silence();pane?.remove();pane=flight=null;release();
      dialog.dataset.flight='';
    }
    function release(){keysDown.clear();pointer=stick=null;stickFire=loopNow=false}
    const basicKeys={KeyW:['up'],ArrowUp:['up'],KeyS:['down'],ArrowDown:['down'],KeyA:['left'],ArrowLeft:['left'],KeyD:['right'],ArrowRight:['right'],Space:['fire'],KeyP:['pause']};
    const flightInput=()=>options.input?.()||{actions:code=>basicKeys[code]||[],label:id=>({up:'W',left:'A',down:'S',right:'D',fire:'SPACE'})[id],keys:()=>'SPACE',device:'keyboard',mouse:false};
    function fly(dt){
      let x=0,y=0;
      for(const acts of keysDown.values()){x+=acts.includes('right')-acts.includes('left');y+=acts.includes('down')-acts.includes('up')}
      x=Math.max(-1,Math.min(1,x));y=Math.max(-1,Math.min(1,y));
      if(stick){x+=stick.x;y+=stick.y}
      loopNotice=Math.max(0,loopNotice-dt);
      flight.step(dt,{x,y,loop:loopNow,target:x||y?null:pointer});loopNow=false;stick=null;
    }
    // True when the key belongs to the flight. The film's own shortcuts wait until it is paused.
    function flightKey(e){
      const k=e.code,acts=flightInput().actions(k);
      if(k==='Tab'||k==='KeyM'||k==='Enter'&&e.target.closest('button'))return false;
      const mine=['up','down','left','right','fire'].some(a=>acts.includes(a));
      if(!mine&&!acts.includes('pause')&&!['Escape','Enter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))return false;
      e.preventDefault();e.stopPropagation();
      if(e.repeat)return true;
      if(k==='Escape'||acts.includes('pause'))holdFlight();
      else if(mine){keysDown.set(k,acts);if(acts.includes('fire'))loopNow=true}
      return true;
    }
    function holdFlight(){pause(true);focus(control('pause'))}
    // Opened from Dev Lab: the flight alone, up to the moment nobody answers.
    function flightOnly(){
      const which=chapters.findIndex(c=>c.shots.some(s=>s.flight));
      if(which<0||dialog.open||!root.StarfighterLastFlight)return false;
      const shots=chapters[which].shots,from=shots.findIndex(s=>s.flight);
      play(which,from);stopAt=from+shots.slice(from).findIndex(s=>!s.flight);updateButtons();return true;
    }
    function startBefore(mission,done){
      const i=chapters.findIndex(c=>c.before===mission);
      if(i<0||dialog.open||!done)return false;
      play(i,0,false,done);return true;
    }
    // The picture waits up to three seconds for a recorded line, so no line loses its first words.
    function playCue(patient=true){
      held=null;
      if(!score||muted||paused||awaiting||!playing())return score?.stop();
      try{
        const audio=options.audio(),voice=root.StarfighterScore.voice,s=shot();
        const cast=[chapters[chapter],all?chapters[chapter+1]:null].flatMap(c=>c?c.shots:[]).map(v=>v.voice).filter(Boolean);
        if(audio.fx)voice.prepare(audio.context,cast).catch(()=>{});
        if(patient&&audio.fx&&s.voice&&voice.pending(audio.context,s.voice)){held={since:0,context:audio.context};return}
        score.play(audio,s,elapsed);
      }catch{score.stop()}
    }
    // True while the shot is still waiting for its line.
    function waiting(now){
      if(!held)return false;
      held.since||=now;
      if(now-held.since<3000&&root.StarfighterScore.voice.pending(held.context,shot().voice))return true;
      playCue(false);return false;
    }
    function updateButtons(){
      dialog.dataset.paused=String(paused||awaiting);
      const next=control('next');
      next.classList.toggle('ls-act',awaiting);
      if(awaiting)next.textContent=shot().action+'  ›';
      else next.innerHTML=flight?'Skip flight ›':index===stopAt||index===chapters[chapter].shots.length-1&&(!all||chapter===chapters.length-1)?'Finish ›':'Next ›';
      next.setAttribute('aria-label',awaiting?shot().action:next.textContent);
      control('pause').textContent=paused?'Play':'Pause';control('pause').hidden=awaiting;
      control('prev').disabled=index===0&&(!all||!chapter);
      control('sound').textContent=muted?'Sound off':'Sound on';
      control('sound').setAttribute('aria-pressed',String(!muted));
    }
    function loadShot(cut=false){
      freeze(cut);elapsed=0;awaiting=false;
      const c=chapters[chapter],s=shot();
      dialog.dataset.shot=s.art;setFlight(s);
      find('.ls-now').textContent=pad(chapter+1)+'   /   '+c.title;
      find('.ls-number').textContent=c.when+'   ·   '+pad(index+1)+' / '+pad(c.shots.length);
      const existing=find('.ls-still img'),same=existing?.parentElement.dataset.frame===s.art;
      if(!same)find('.ls-still').innerHTML=plate(s.art);
      find('.ls-location').innerHTML=s.place?`<strong>${s.place}</strong><span>${s.time}</span>`:'';
      find('.ls-caption p').textContent=s.line;
      find('.ls-speaker').textContent=s.speaker;
      const hits=root.StarfighterScore?.hits(s)||[];
      find('.ls-taps').innerHTML='<i></i>'.repeat(hits.length);
      find('.ls-timeline').innerHTML=c.shots.map((v,i)=>`<i style="flex:${v.seconds}" class="${i<index?'played':i===index?'current':''}"></i>`).join('');
      dialog.dataset.cue=s.cue;
      const next=c.shots[index+1]||(all?chapters[chapter+1]?.shots[0]:null);
      if(next){const pre=new Image();pre.src=frames[next.art].src}
      updateButtons();render();
      if(!paused){playCue();raf=requestAnimationFrame(tick)}
    }
    function forward(){
      if(flight)while(chapters[chapter].shots[index+1]?.flight)index++;
      move(1);
    }
    function move(step,cut=false){
      if(step>0&&index===stopAt)return back();
      if(step<0){
        if(index>0)index--;
        else if(all&&chapter>0){chapter--;index=chapters[chapter].shots.length-1}
        else return;
      }else if(index+1<chapters[chapter].shots.length)index++;
      else if(all&&chapter+1<chapters.length){chapter++;index=0}
      else return back();
      loadShot(cut);
    }
    function pause(value=!paused){
      if(!playing()||awaiting||value===paused)return;
      freeze();paused=value;updateButtons();
      if(!paused){playCue();raf=requestAnimationFrame(tick)}
    }
    function toggleSound(){
      muted=!muted;options.mute(muted);updateButtons();score?.stop();playCue();
    }
    function tick(now){
      if(!playing()||paused||awaiting)return;
      const s=shot();
      const dt=last?Math.min(.15,(now-last)/1000):0,wait=waiting(now);
      // The first dark second holds for Kira's voice. After that the ship never stands still.
      if(flight&&dt&&(!wait||s.flight!=='fall'))fly(dt);
      if(wait){last=now;if(flight)render();raf=requestAnimationFrame(tick);return}
      if(last)elapsed+=Math.min(.15,(now-last)/1000);
      last=now;
      if(elapsed>=s.seconds){
        if(s.action&&isStory()){
          elapsed=s.seconds;awaiting=true;freeze();render();updateButtons();focus(control('next'));return;
        }
        return move(1,true);
      }
      render();raf=requestAnimationFrame(tick);
    }
    // Lights live at authored positions on the 1400 x 560 film aperture.
    // The paintings remain intact. Dust, signal lights and mist are separate.
    const lamps={
      station:[914,9,'255,92,39'],mara:[119,229,'255,166,66'],shadow:[1108,345,'250,70,27'],
      cup:[1203,214,'255,42,10'],envoy:[1060,240,'255,38,117'],wreck:[510,302,'255,157,43'],
      sen:[340,287,'232,27,178'],emitter:[569,264,'255,62,162'],hangar:[108,240,'255,153,44'],
      turn:[965,246,'57,222,255'],radio:[572,361,'255,160,38'],ribs:[370,390,'103,230,221'],
      heart:[864,211,'255,36,131'],wave:[747,275,'88,234,255'],adrift:[1290,143,'255,206,139'],
      relief:[198,257,'107,224,255'],dawn:[769,283,'255,198,113'],
      approach:[837,162,'255,34,114'],smile:[1233,325,'255,163,55'],
      younger:[262,300,'255,170,72'],tumble:[778,232,'110,200,255'],ambassador:[1094,108,'255,60,170'],
      families:[246,102,'255,176,72'],listen:[1142,398,'255,157,43'],doubt:[240,196,'255,70,190'],
      cable:[330,270,'255,60,190'],sleeve:[230,280,'255,60,200'],sleeper:[1312,148,'255,70,170'],
      feel:[444,180,'255,80,210'],tether:[940,192,'255,60,190'],claimed:[952,186,'255,50,180'],
      calm:[776,176,'255,40,120'],empty:[340,68,'255,60,140'],conducting:[700,200,'255,50,150'],
      conductor:[706,236,'255,40,120'],plea:[914,84,'255,70,180'],through:[714,216,'255,80,170'],
      match:[990,188,'255,90,190'],sorry:[190,36,'255,176,72'],wings:[1300,328,'255,170,50'],
      daylight:[875,212,'255,198,113'],husk:[1300,194,'255,190,120'],alone:[344,178,'255,170,70'],
      knuckles:[484,254,'255,190,100'],herself:[136,200,'255,190,110'],laugh:[62,184,'255,190,110'],
      vigil:[1296,70,'255,176,72'],child:[1314,248,'255,190,90'],
      orchard:[1160,62,'255,190,90'],thread:[462,122,'255,90,200'],armor:[306,238,'255,90,200'],
      machine:[274,376,'200,225,255'],chair:[790,184,'255,50,90'],face:[90,130,'255,240,210'],nearly:[190,510,'255,60,50'],
      reels:[1190,264,'255,170,50'],hand:[302,326,'255,170,50'],asking:[1340,150,'255,70,190']
    };
    function glow(ctx,x,y,r,color,intensity){
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba('+color+','+intensity+')');g.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    function effects(s,t,hits){
      const ctx=find('canvas').getContext('2d');
      if(!ctx)return;
      ctx.clearRect(0,0,1400,560);
      if(dialog.dataset.calm==='true')return;
      const lamp=lamps[s.art],pulse=Math.pow(Math.max(0,Math.cos(t*3.6)),8);
      ctx.save();ctx.globalCompositeOperation='lighter';
      if(lamp){
        const [x,y,color]=lamp;
        glow(ctx,x,y,95+24*pulse,color,.06+.28*pulse);
        if(s.art==='wave'||s.art==='wreck'){
          const u=s.art==='wave'?t/3.9:(t%1.75)/1.75;
          ctx.strokeStyle='rgba('+color+','+(.48*(1-u))+')';ctx.lineWidth=2;
          ctx.beginPath();ctx.arc(x,y,12+u*(s.art==='wave'?820:88),0,Math.PI*2);ctx.stroke();
        }
      }
      for(const [i,hit] of hits.entries()){
        const d=t-hit;
        if(d>=0&&d<.3&&s.art==='radio')glow(ctx,182+i*96,266,70,'50,244,255',.64*(1-d/.3));
      }
      const drift=s.art==='turn'?220:s.art==='ribs'?25:6;
      for(let i=1;i<=80;i++){
        const depth=(i*13%31)/31,x=(i*1117.3+t*drift*(.3+depth))%1460-30;
        const y=(i*139.1+600-t*(depth*depth*12+3))%600-20;
        ctx.globalAlpha=(.12+.22*depth)*(.6+.4*Math.sin(i+t));ctx.fillStyle='#d9efff';
        ctx.fillRect(x,y,depth*(s.art==='turn'?14:2)+.6,depth*1.6+.5);
      }
      ctx.restore();
    }
    function render(){
      const c=chapters[chapter],s=shot(),d=duration(c);
      const time=c.shots.slice(0,index).reduce((v,x)=>v+x.seconds,elapsed);
      const runtime=clock(time)+'  /  '+clock(d);
      if(find('.ls-runtime').textContent!==runtime)find('.ls-runtime').textContent=runtime;
      find('.ls-timeline .current').style.setProperty('--played',Math.min(100,100*elapsed/s.seconds)+'%');
      const hits=root.StarfighterScore?.hits(s)||[];
      find('.ls-taps').querySelectorAll('i').forEach((node,i)=>node.classList.toggle('lit',elapsed>=hits[i]));
      if(flight)renderFlight(s);
      else effects(s,elapsed,hits);
    }
    function renderFlight(s){
      const canvas=pane.querySelector('canvas'),k=Math.min(root.devicePixelRatio||1,1920/(canvas.clientWidth||1920));
      const w=Math.round((canvas.clientWidth||1280)*k),h=Math.round((canvas.clientHeight||720)*k);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      flight.draw();
      const title=pane.querySelector('.ls-sky-title'),engines=flight.oneEngine?'one':'both';
      if(title.dataset.engines!==engines||!title.hasAttribute('aria-label')){title.dataset.engines=engines;title.setAttribute('aria-label',engines==='one'?'One engine out':'Both engines out')}
      title.dataset.shown=String(flight.titled);pane.querySelector('.ls-sky-hint').dataset.shown=String(loopNotice>0||flight.hinted);
      dialog.dataset.quiet=String(!s.voice&&elapsed>4);
      if(paused||awaiting||muted||!playing())flight.silence();
      else try{flight.sound(options.audio(),!!s.voice)}catch{flight.silence()}
    }
    dialog.addEventListener('click',e=>{
      const node=e.target.closest('button[data-film]');
      if(!node||node.disabled)return;
      const [act,id]=node.dataset.film.split('-');
      if(act==='select')select(Number(id));
      else if(act==='cue')play(chapter,Number(id));
      else if(act==='prev'&&id==='chapter')board(chapter-1);
      else if(act==='next'&&id==='chapter')board(chapter+1);
      else if(act==='play')play(chapter);
      else if(act==='all')play(0,0,true);
      else if(act==='board')board(chapter);
      else if(act==='back')back();
      else if(act==='prev')move(-1);
      else if(act==='next')forward();
      else if(act==='pause')pause();
      else if(act==='sound')toggleSound();
    });
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(flight&&!paused)holdFlight();else back()});
    dialog.addEventListener('keyup',e=>keysDown.delete(e.code));
    dialog.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
      const k=e.code;
      if(flight&&playing()&&!paused&&flightKey(e))return;
      if(k==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat)back();return}
      if(!playing())return;
      if(!['KeyM','KeyP','ArrowLeft','ArrowRight','Space','Enter'].includes(k))return;
      if(k==='Enter'&&e.target.closest('button'))return;
      e.preventDefault();e.stopPropagation();if(e.repeat)return;
      if(k==='KeyM')toggleSound();
      else if(k==='ArrowLeft')move(-1);
      else if(k==='ArrowRight'||k==='Enter'||awaiting)forward();
      else pause();
    });
    const away=()=>pause(true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)away()});
    root.addEventListener('blur',away);
    return {
      get active(){return dialog.open},get element(){return dialog},
      library,board,play,startBefore,back,flight:flightOnly,
      controller(frame){
        if(!playing())return false;
        if(flight&&!paused){
          if(frame.pressed.back||frame.pressed.menuPause||frame.pressed.pause){holdFlight();return true}
          stick={x:frame.moveX,y:frame.moveY};if(frame.fire&&!stickFire)loopNow=true;
          stickFire=frame.fire;return 'fly'; // The stick is flying, so it must not be asked to rest first.
        }
        if(frame.pressed.back)back();
        else if(frame.pressed.menuPause||frame.pressed.pause)pause();
        else if(frame.pressed.confirm&&(!dialog.contains(document.activeElement)||document.activeElement===dialog))move(1);
        else return false;
        return true;
      }
    }
  }
  root.StarfighterTheater={create};
})(window);
