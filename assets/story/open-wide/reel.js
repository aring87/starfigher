/* Plays one Last Signal film: pictures, recorded voices, sounds, buttons and the choice.
   The pictures wait for the voices, never the other way around. With the sound off it runs at the same speed with captions. */
(function(root){
  'use strict';
  const W=1400,H=560,HOLD=1.3,PATIENCE=2.5,VOICE=.95,SOUND=.76;
  const sat=n=>Math.max(0,Math.min(1,n));
  const hits={
    shot:sfx=>sfx.shot(1),launch:sfx=>sfx.launch(),gore:sfx=>sfx.tentacleBreak(),
    lamp:sfx=>sfx.voice(460,940,.28,'sine',.05),flash:sfx=>sfx.voice(830,1020,.16,'sine',.075)
  };
  function create(o,{c,load,ready,oldFilm,frame}){
    const script=root.StarfighterLastSignal,sfx=o.sfx,files=new Map();
    const box=document.createElement('div');box.className='ow-choice';box.hidden=true;
    box.setAttribute('role','group');box.setAttribute('aria-label','Your choice');
    box.innerHTML='<p>Take as long as you need. Hold to choose.</p>'+script.options.map(([id,title,text])=>
      '<button type="button" data-pick="'+id+'"><strong>'+title+'</strong><span>'+text+'</span><i></i></button>').join('');
    frame.appendChild(box);
    const picks=[...box.querySelectorAll('button')];
    let reel=null,t=0,clock=0,passed=0,wait=0,next={says:0,cues:0,beds:0};
    let speaking=null,bed=null,bedId='',ringing=[],chosen=-1,holding=null,armed=false,quiet=false,wanted=[],stocked=null;
    const image=file=>{if(!files.has(file))files.set(file,load(file));return files.get(file)};
    // While a button waits, the picture before it stays up.
    const shot=()=>{const edge=t+(gate()?-1e-4:1e-4);return reel.shots.findLast(one=>one.at<=edge)||reel.shots[0]};
    const gate=()=>{const at=reel?.gates[passed];return at&&t>=at.at-1e-4?at:null};
    const context=()=>sfx.init?.()||null,voice=()=>root.StarfighterScore?.voice;

    function sheets(one){
      if(!one)return [];
      if(one.painted)return [image(one.painted),...one.darkened?[image(one.darkened)]:[]];
      return one.old.file?[image(one.old.file)]:oldFilm(one.old.film).sheets(one.old.mode)
    }
    // Sound. Each part keeps its own place, so a pause or the sound button can stop and resume all of it.
    function speak(line,into=0){
      speaking?.stop();speaking=null;
      const ac=context();if(!ac||o.muted())return;
      speaking=voice()?.play(ac,sfx.master,line.id,{into,gain:VOICE})||null
    }
    function ring(cue){
      if(o.muted())return;
      if(cue.game){sfx[cue.game]?.();return}
      if(cue.human&&o.blood?.()===false)return;
      const ac=context(),sound=ac&&voice()?.play(ac,sfx.master,cue.id,{gain:SOUND});
      if(sound)ringing.push(sound)
    }
    function stopBed(fade=.5){
      if(!bed)return;
      const {source,amp,ac}=bed;bed=null;
      amp.gain.cancelScheduledValues(ac.currentTime);amp.gain.setTargetAtTime(0,ac.currentTime,fade/3);source.stop(ac.currentTime+fade*2)
    }
    function playBed(){
      const ac=context(),buffer=ac&&bedId&&!o.muted()&&voice()?.buffer(ac,bedId);
      if(!buffer||bed)return;
      const source=ac.createBufferSource(),amp=ac.createGain();
      source.buffer=buffer;source.loop=true;amp.gain.setValueAtTime(0,ac.currentTime);amp.gain.setTargetAtTime(SOUND,ac.currentTime,.4);
      source.connect(amp).connect(sfx.master);source.start();bed={source,amp,ac}
    }
    function hush(){
      speaking?.stop();speaking=null;
      for(const sound of ringing)try{sound.stop(.05)}catch{}
      ringing=[];stopBed(.15)
    }
    function resume(){
      const line=reel?.says.findLast(one=>one.at<=t);
      if(line&&t<line.at+line.length)speak(line,t-line.at);
      playBed()
    }
    function hear(){
      while(next.beds<reel.beds.length&&reel.beds[next.beds].at<=t){
        const one=reel.beds[next.beds++];if(one.id!==bedId){bedId=one.id;stopBed();playBed()}
      }
      if(!bed)playBed();
      while(next.cues<reel.cues.length&&reel.cues[next.cues].at<=t)ring(reel.cues[next.cues++]);
      while(next.says<reel.says.length&&reel.says[next.says].at<=t)speak(reel.says[next.says++])
    }
    // There is no sound to load into while the sound is off or the page is in the background.
    // The film asks again until there is, then picks up the line it is in the middle of.
    function stock(){
      const ac=context(),film=reel;if(!ac||ac===stocked)return;
      stocked=ac;const late=t>0;
      voice()?.prepare(ac,wanted).then(()=>{if(late&&film===reel&&!quiet&&!speaking)resume()}).catch(()=>{})
    }
    function start(film,voices){
      hush();quiet=false;reel=film;t=clock=passed=wait=0;next={says:0,cues:0,beds:0};bedId='';chosen=-1;holding=null;box.hidden=true;
      if(!reel)return false;
      wanted=voices;stocked=null;stock();
      return true
    }
    // Returns true when the film is over.
    function step(dt){
      clock+=dt;stock();
      const at=gate();
      if(at?.choice){choose(dt);return false}
      const now=shot(),soon=reel.shots[reel.shots.indexOf(now)+1];
      sheets(soon);
      const broken=image=>image.complete&&!ready(image);
      if(!sheets(now).every(image=>ready(image)||broken(image)))return false;
      const line=reel.says[next.says],ac=context();
      if(line&&t+dt>=line.at&&!o.muted()&&ac&&voice()?.pending(ac,line.id)&&wait<PATIENCE){wait+=dt;return false}
      wait=0;
      const stop=reel.gates[passed]?.at??reel.duration;
      t=Math.min(stop,t+dt);hear();
      if(gate()?.choice)openChoice();
      return !gate()&&t>=reel.duration
    }
    function act(){
      const at=gate();if(!at||at.choice)return false;
      passed++;if(!o.muted())hits[at.hit]?.(sfx);return true
    }
    // The choice. Nothing is picked for the player, nothing counts down, and a slip of the finger does nothing.
    function openChoice(){
      box.hidden=false;chosen=-1;holding=null;armed=false;picks.forEach(pick=>{pick.style.setProperty('--held',0)});
      // Focus stays on the screen, not on an answer, so the arrow keys work and nothing starts out picked.
      box.tabIndex=-1;box.focus?.({preventScroll:true})
    }
    function mark(index){chosen=index;picks[index]?.focus({preventScroll:true})}
    const press=(index,pad=false)=>{if(!quiet&&index>=0&&!box.hidden){holding={index,time:0,pad};chosen=index}};
    const release=()=>{holding=null;picks.forEach(pick=>pick.style.setProperty('--held',0))};
    function choose(dt){
      if(!holding)return;
      holding.time+=dt;picks[holding.index].style.setProperty('--held',sat(holding.time/HOLD));
      if(holding.time<HOLD)return;
      const id=script.options[holding.index][0];
      release();box.hidden=true;c.canvas.focus?.({preventScroll:true});reel=reel.choose(id);passed++;o.choose?.(id)
    }
    picks.forEach((pick,index)=>{
      pick.addEventListener('pointerdown',e=>{e.preventDefault();try{pick.setPointerCapture(e.pointerId)}catch{}press(index)});
      for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])pick.addEventListener(type,release);
      pick.addEventListener('contextmenu',e=>e.preventDefault())
    });
    function key(e,keys,down){
      if(box.hidden)return false;
      const push=e.code==='Enter'||e.code==='Space'||e.code==='NumpadEnter'||keys.includes('fire');
      if(!down){if(push)release();return push}
      if(push){if(!e.repeat&&picks.includes(document.activeElement))press(picks.indexOf(document.activeElement));return true}
      const step=Number(keys.includes('down')||keys.includes('right')||e.code==='ArrowDown'||e.code==='ArrowRight')-
        Number(keys.includes('up')||keys.includes('left')||e.code==='ArrowUp'||e.code==='ArrowLeft');
      if(step)mark(step>0?1:0);
      return !!step
    }
    function pad(f){
      if(box.hidden)return false;
      const held=f.fire||f.rawButtons?.includes(0);
      // The controller is read every frame, used or not. It only lets go of what it is holding itself.
      if(!held){if(holding?.pad)release();armed=true}
      if(Math.abs(f.moveX)>.5||Math.abs(f.moveY)>.5){const to=(Math.abs(f.moveX)>Math.abs(f.moveY)?f.moveX:f.moveY)>0?1:0;if(to!==chosen){release();mark(to)}}
      if(held&&armed&&!holding&&chosen>=0){armed=false;press(chosen,true)}
      return true
    }
    // Skipping still stops at the choice.
    function skip(){
      const index=reel?reel.gates.findIndex((one,i)=>one.choice&&i>=passed):-1;
      if(index<0||gate()?.choice)return index>=0;
      hush();passed=index;t=reel.gates[index].at;
      next.says=reel.says.filter(one=>one.at<=t).length;next.cues=reel.cues.filter(one=>one.at<=t).length;next.beds=0;
      hear();speaking?.stop();openChoice();return true
    }
    function lightsOut(one){
      // Street by street, from the head back along the city, with a soft edge.
      const u=one.dark==='already'?1:sat((t-one.at)/Math.max(1,(one.end-one.at)*.8)),n=70,soft=16,street=W/n;
      const off=i=>sat((u*(n+soft)-i)/soft);
      c.save();
      if(one.darkened){
        // The same view was painted again with every window out.
        const im=image(one.darkened);
        if(ready(im)){
          const zoom=o.calm()?1:1+.06*sat((t-one.since)/11),scale=Math.max(W/im.naturalWidth,H/im.naturalHeight)*zoom;
          const left=(im.naturalWidth-W/scale)/2,top=(im.naturalHeight-H/scale)/2;
          for(let i=0;i<n;i++)if(off(i)>0){const x=W-(i+1)*street;c.globalAlpha=off(i);c.drawImage(im,left+x/scale,top,street/scale,H/scale,x,0,street,H)}
        }
      }else for(const [mix,ink] of [['color','#5d6b88'],['multiply','#aab3c6'],['darken','#4a566e']]){
        c.globalCompositeOperation=mix;c.fillStyle=ink;
        for(let i=0;i<n;i++)if(off(i)>0){c.globalAlpha=off(i);c.fillRect(W-(i+1)*street,0,street,H)}
      }
      c.restore()
    }
    function draw(tools){
      const one=shot(),u=t-one.since,still=o.calm();
      c.save();c.fillStyle='#030510';c.fillRect(0,0,W,H);
      const pic=one.painted?{file:one.painted,band:0,bands:1}:one.old;
      if(pic.file){
        const im=image(pic.file);
        if(ready(im)){
          const zoom=still?1:1+.06*sat(u/11),h=im.naturalHeight/pic.bands,trim=pic.bands>1?3:0,tall=h-trim*2;
          // Fill the frame whatever the shape of the painting.
          const scale=Math.max(W/im.naturalWidth,H/tall)*zoom,sw=W/scale,sh=H/scale;
          c.drawImage(im,(im.naturalWidth-sw)/2,pic.band*h+trim+(tall-sh)/2,sw,sh,0,0,W,H)
        }
      }else if(sheets(one).every(ready))oldFilm(pic.film).draw(c,pic.mode,Math.min(pic.to,pic.from+u),clock,still,{...tools,lit:pic.lit,plunge:pic.lit,sent:pic.lit});
      c.restore();
      if(one.dark)lightsOut(one);
      const fresh=t-one.at;
      if(one.cut&&fresh<.3&&!still){c.fillStyle='rgba(3,5,16,'+.85*(1-fresh/.3)+')';c.fillRect(0,0,W,H)}
      if(!box.hidden){c.fillStyle='#030510a8';c.fillRect(0,0,W,H)}
    }
    // A line stays up while a button waits. Otherwise a silence is shown as a silence.
    function caption(){
      const line=reel.captions.findLast(one=>one.at<=t+1e-4);
      return line&&(gate()||t<line.at+line.seconds+1)?line:null
    }
    return {start,step,act,draw,caption,gate,skip,key,pad,hush,
      pause(on){quiet=on;if(on){release();hush()}else resume()},
      mute(on){if(on)hush();else resume()},
      get on(){return !!reel},get progress(){return reel?t/reel.duration:0},get choosing(){return !box.hidden},
      stop(){hush();reel=null;box.hidden=true;quiet=false}}
  }
  root.StarfighterReel={create}
})(window);
