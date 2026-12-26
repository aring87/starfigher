/* Only on the copy that tools/share-to-tablet.py hands to the tablet. Never part of the game itself.
 * Turns on the game's own diagnostics log, times the fingers, and adds SEND REPORT to the pause screen.
 * RECORD PLAYTHROUGH, off until it is switched on, sends the same kind of report by itself, with small pictures of the flight.
 * Everything goes to the owner's own computer, and only by that button or that switch. */
(function(){
  'use strict';
  const kit=window.StarfighterDiagnostics;let log=null;
  if(kit)window.StarfighterDiagnostics={...kit,create(options){
    try{if(localStorage.getItem(kit.keys.enabled)===null)localStorage.setItem(kit.keys.enabled,'1')}catch{}
    log=kit.create(options);
    const {event,captureBuild,setContext}=log;
    log.event=(name,raw)=>{try{heard(name,raw||{})}catch{}return event(name,raw)};
    log.captureBuild=reason=>{if(reason==='checkpoint-load')fresh=true;return captureBuild(reason)};
    log.setContext=fn=>{look=fn;return setContext(fn)};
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
  const path=[];let traced=0,ring=null;
  function trace(kind,e){path.push([kind,Math.round(e.timeStamp),Math.round(e.clientX*2)/2,Math.round(e.clientY*2)/2]);if(path.length>6500)path.splice(0,500)}
  let cancels=0;addEventListener('pointercancel',()=>cancels++,true);
  requestAnimationFrame(function tick(n){
    const now=performance.now();if(newest){put(toFrame,now-newest);newest=0}
    if(last&&n-last<1000){put(inFlight()?flightGap:menuGap,n-last);gapSeen(n-last)}last=document.hidden?0:n;if(wanted)consider(now);requestAnimationFrame(tick);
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
      loading:loading(),game:log?.snapshot?.()??null};
  }

  /* RECORD PLAYTHROUGH. What is being recorded is remembered in this browser, so a reload carries on with it. */
  const MEMORY='starfighterTabletPlaythrough',STILL=15,TALK=180,WIDE=480,TALL=270;
  const names={exodus:'EXODUS LANE',vigil:'LONG VIGIL',embassy:'SILENT EMBASSY',kite:'KITE STATION',tether:'TETHER LINE'};
  let tape=null,look=null,fresh=true,row=null,then=0,flew=false,foe=null,events=[],lost=0,nextStill=0,nextTalk=0,lastLog=-1e9,firstLog=true,told='';
  try{const kept=JSON.parse(localStorage.getItem(MEMORY)||'null');if(kept&&/^\d{8}-\d{6}-[a-z0-9]{4}$/.test(kept.run)&&Array.isArray(kept.missions)&&Number.isSafeInteger(kept.pieces)){tape=kept;row=kept.missions.at(-1)||null;nextStill=(row?.seconds||0)+4;nextTalk=(row?.seconds||0)+TALK}}catch{}
  const remember=()=>{try{tape?localStorage.setItem(MEMORY,JSON.stringify(tape)):localStorage.removeItem(MEMORY)}catch{}};
  // Only the progress and the parts are read from the save. Pilot names stay on the tablet.
  let savedText='',saved=null;
  function save(){
    try{const text=localStorage.getItem('starfighterProfileSlot'+((+localStorage.getItem('starfighterActiveProfile')||0)+1));if(text!==savedText){saved=JSON.parse(text);savedText=text}}catch{saved=null}
    return saved;
  }
  const codes=()=>(save()?.garage?.parts||[]).map(p=>`${p.part}/${p.tier}/${(p.extras||[]).join('+')}`);
  const plain=code=>{try{const [part,tier,extras]=code.split('/'),parts=window.StarfighterGarageParts,slot=parts.all.find(p=>p.id===part).slot,card=parts.describe({slot,part,tier:+tier,extras:extras?extras.split('+'):[]});return`${card.tier} ${card.name}`}catch{return code}};
  const label=()=>row?`${row.mode==='story'?'':row.mode+'-'}${row.mode==='rush'?'boss':'mission'}-${String(row.number).padStart(2,'0')}`:'before-flight';
  const clock=()=>`${Math.floor((row?.seconds||0)/60)}m${String(Math.floor((row?.seconds||0)%60)).padStart(2,'0')}s`;

  // The pieces wait in the browser's own storage until the computer has them, so a weak link or a reload loses nothing.
  const letters=[],ROOM=60e6,COUNT=900;let shelf=null,sending=false,pause=0,later=0,full=false,sent=0,thrown=0;
  const bodyType={json:'application/json',jpg:'image/jpeg'};
  const change=act=>{if(!shelf)return;try{const t=shelf.transaction('letters','readwrite');act(t.objectStore('letters'));t.commit?.()}catch{}};
  function forget(letter){const i=letters.indexOf(letter);if(i>=0)letters.splice(i,1);change(s=>s.delete(letter.path))}
  function mail(what,kind,body){
    const letter={path:`${tape.run}/${++tape.pieces}-${what}.${kind}`,made:Date.now(),body:new Blob([body],{type:bodyType[kind]})};
    remember();letters.push(letter);change(s=>s.put(letter));
    let room=letters.reduce((n,l)=>n+l.body.size,0);
    while(room>ROOM||letters.length>COUNT){const old=letters.find(l=>l.path.endsWith('.jpg'))||letters[0];room-=old.body.size;forget(old);thrown++}
    flush();
  }
  async function flush(){
    if(sending)return;sending=true;clearTimeout(later);
    try{
      while(letters.length){
        const letter=letters[0],stop=new AbortController(),limit=setTimeout(()=>stop.abort(),60000);let code=0;
        try{code=(await fetch('/__tablet-playthrough/'+letter.path,{method:'POST',headers:{'Content-Type':letter.body.type},body:letter.body,signal:stop.signal})).status}catch{}
        clearTimeout(limit);
        if(![204,400,413,507].includes(code)){pause=Math.min(120,pause*2||10);later=setTimeout(flush,pause*1000);break}
        pause=0;if(code===204)sent++;else thrown++;full=code===507;forget(letter);
      }
    }finally{sending=false;show()}
  }
  try{
    const ask=indexedDB.open('starfighter-tablet-link',1);
    ask.onupgradeneeded=()=>ask.result.createObjectStore('letters',{keyPath:'path'});
    ask.onsuccess=()=>{shelf=ask.result;for(const letter of letters)change(s=>s.put(letter));
      const all=shelf.transaction('letters').objectStore('letters').getAll();
      all.onsuccess=()=>{const have=new Set(letters.map(l=>l.path));letters.unshift(...all.result.filter(l=>!have.has(l.path)).sort((a,b)=>a.made-b.made));show();flush()}};
  }catch{}
  addEventListener('online',()=>{pause=0;flush()});

  // One written piece. The game's whole log goes along only while nobody is flying, because gathering it takes a moment.
  function write(why,withLog,about=row){
    if(!tape)return;
    const started=performance.now(),now=save(),have=new Set(tape.have||[]);
    if(row){row.found=[...(row.earlier||[]),...codes().filter(c=>!have.has(c)).map(plain)];row.fitted=Object.fromEntries(Object.entries(now?.garage?.fitted||{}).map(([k,c])=>[k,c?plain(c):null]))}
    const game=withLog?log?.snapshot?.():null;if(game&&!firstLog)game.sessions=game.sessions.slice(-1);
    const text=JSON.stringify({kind:'starfighter-playthrough',why,at:new Date().toISOString(),mission:about,missions:tape.missions,
      alloy:now?.garage?.materials??null,cleared:{missions:now?.progress?.missionsCleared??null,story:now?.progress?.storyCleared??null},
      events,eventsLost:lost,pictures:{...cost,tookMs:spread(cost.tookMs)},link:{sent,waiting:letters.length,thrown},...(withLog?felt(traced):{}),game});
    events=[];lost=0;told=news();nextTalk=(row?.seconds||0)+TALK;
    if(withLog){lastLog=traced=started;firstLog=false}
    mail(`${about===row?label():about.label}-${why}`,'json',text);
    cost.writingMs=round(performance.now()-started);
  }
  const news=()=>`${row?.key}|${Math.round(row?.seconds||0)}|${row?.defeats}|${row?.finished}`;

  function heard(name,raw){
    if(!tape||name==='fire')return;
    if(name==='run-start')fresh=true;
    const word=[raw.source,raw.type,raw.reason].find(w=>typeof w==='string');
    if(events.length<4000)events.push([round(row?.seconds||0),name,...(word||Number.isFinite(raw.amount)?[(word||'').slice(0,24)]:[]),...(Number.isFinite(raw.amount)?[round(raw.amount,2)]:[])]);else lost++;
    if(!row)return;
    if(name==='player-damage'){row.hits++;row.hullLost=round(row.hullLost+(raw.amount||0),2)}
    else if(name==='shield-hit')row.shieldHits++;
    else if(name==='retry')row.retries++;
    else if(name==='run-end'){
      const over=raw.reason==='complete';if(over)row.finished=true;else row.defeats++;
      if(foe){foe.beaten=over;foe=null}
      want(over?'finished':'defeat',0,true);setTimeout(()=>write(over?'finished':'defeat',true),1500);
    }
  }
  // Which mission she is in: the game's own number, and the story place from the saved run.
  function place(c){
    const point=c.mode==='dev-lab'?null:save()?.checkpoint,story=point?.wave===c.wave?point.story||null:row&&row.wave===c.wave&&row.mode===c.mode?row.story:null,key=[c.mode,c.wave,story||''].join(':');
    if(row?.key===key&&!(fresh&&row.finished)){fresh=false;return}
    const before=row,done=before&&!fresh&&!before.finished&&c.mode===before.mode&&c.mode!=='dev-lab';if(done)before.finished=true;
    const rules=window.StarfighterEncounterTactics,number=c.mode==='rush'?c.wave:rules?.storyNumbers?.[story]||rules?.missionNumber?.(c.wave)||c.wave;
    if(done)before.label=label();
    if(done)write('finished',false,before);
    fresh=false;foe=null;row=tape.missions.findLast(m=>m.key===key&&!m.finished);
    tape.have=codes();
    if(row){row.earlier=row.found;tape.missions.push(...tape.missions.splice(tape.missions.indexOf(row),1))}
    else{
      row={key,number,name:names[story]||window.STARFIGHTER_STAGES?.[c.wave-1]?.name||null,mode:c.mode,wave:c.wave,story,began:new Date().toISOString(),seconds:0,defeats:0,retries:0,hits:0,hullLost:0,shieldHits:0,bosses:[],found:[],fitted:{},finished:false};
      tape.missions.push(row);if(tape.missions.length>80)tape.missions.shift();
    }
    nextStill=row.seconds+4;nextTalk=row.seconds+TALK;remember();
  }
  function watch(){
    if(!tape||document.hidden)return;
    let c=null;try{c=look?.()}catch{}
    const now=performance.now(),passed=Math.min(2,(now-then)/1000);then=now;if(!c)return;if(c.lab)c={...c,mode:'dev-lab'};
    const flying=c.state==='playing'&&document.documentElement.dataset.touchFlight==='run';
    if(flying){
      place(c);row.seconds=round(row.seconds+(flew?passed:0),2);
      if(foe)foe.seconds=round(row.seconds-foe.from,0);
      if(c.boss&&!foe){foe={boss:c.boss.type,secret:!!c.boss.epic,from:row.seconds,seconds:0,beaten:false};row.bosses.push(foe);want('boss',3,true)}
      else if(!c.boss&&foe){foe.beaten=true;foe=null;want('boss-beaten',0,true)}
      if(row.seconds>=nextStill){nextStill=row.seconds+STILL;want('',0,false)}
      if(row.seconds>=nextTalk)write('still-flying',false);
    }else develop();
    if(!flying&&flew){
      const paused=c.state==='paused';
      if(c.state!=='gameover'&&c.state!=='complete'&&now-lastLog>(paused?10000:60000))write(paused?'paused':'between',true);
    }
    flew=flying;
  }
  setInterval(()=>{try{watch()}catch{}},1000);
  const leaving=()=>{if(tape&&row&&news()!==told)try{write('left',true)}catch{}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leaving();else{then=performance.now();pause=0;flush()}});
  addEventListener('pagehide',leaving);

  /* Small pictures of the flight. In flight one is only set aside, never while the game is running late. Making a file of it
   * holds a tablet up for a moment, so that waits until nobody is flying. */
  const cost={taken:0,skipped:0,late:0,writingMs:0,tookMs:[]},near=[],aside=[],spare=[],ALBUM=24;let wanted=null,after=0,developing=false;
  const aloft=()=>document.documentElement.dataset.touchFlight==='run'&&flew;
  function gapSeen(gap){near.push(gap);if(near.length>45)near.shift();if(after&&after--&&gap>34){cost.late++;after=0}}
  function want(why,delay,key){if(!tape||wanted?.key&&!key)return;const from=performance.now()+delay*1000;wanted={why,key,from,until:from+(key?8000:10000)}}
  function consider(now){
    if(now<wanted.from)return;
    const flying=aloft(),calm=near.length>=45&&Math.max(...near)<=34&&near.reduce((a,b)=>a+b)/near.length<24;
    if(flying&&!calm){if(now>wanted.until){wanted=null;cost.skipped++}return}
    const why=wanted.why,source=document.querySelector('canvas');wanted=null;if(!tape||!source?.width)return;
    let small=spare.pop();if(!small){small=document.createElement('canvas');small.width=WIDE;small.height=TALL}
    const began=performance.now();small.getContext('2d',{alpha:false}).drawImage(source,0,0,WIDE,TALL);
    put(cost.tookMs,performance.now()-began);cost.taken++;if(flying)after=3;
    aside.push({name:`${label()}-${clock()}${why?'-'+why:''}`,key:!!why,small});
    if(aside.length>ALBUM){const i=Math.max(0,aside.findIndex(p=>!p.key));spare.push(aside.splice(i,1)[0].small);cost.skipped++}
  }
  function develop(){
    if(developing||!aside.length||!tape||aloft())return;
    const {name,small}=aside.shift();developing=true;
    small.toBlob(blob=>{developing=false;spare.push(small);if(blob&&tape)mail(name,'jpg',blob);setTimeout(develop,60)},'image/jpeg',.62);
  }

  /* The switch: on the pause screen, and at the top of Options. */
  const switches=[];
  function turn(on){
    if(on===!!tape)return;
    if(on){
      const d=new Date(),two=n=>String(n).padStart(2,'0');row=null;fresh=true;foe=null;flew=false;events=[];lost=0;firstLog=true;told='';full=false;then=performance.now();
      tape={run:`${d.getFullYear()}${two(d.getMonth()+1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}-${(Math.random()*36**4|0).toString(36).padStart(4,'0')}`,pieces:0,have:codes(),missions:[]};
      log?.setEnabled?.(true);remember();
      try{const c=look?.();if(['playing','paused'].includes(c?.state))place(c.lab?{...c,mode:'dev-lab'}:c)}catch{row=null}
      write('switched-on',true);
    }else{write('switched-off',true);tape=null;row=null;wanted=null;remember()}
    show();
  }
  function show(){for(const paint of switches)paint()}
  const state=()=>full?'Your computer’s folder for this recording is full. Switch off and on to start a new one.':tape?`On. Sent to your computer: ${sent}. Waiting to be sent: ${letters.length}.`
    :letters.length?`Off. Still waiting to be sent: ${letters.length}.`:'Sends your flights to your own computer while you play: small pictures, times, hits, defeats and parts. No names, no sound.';

  addEventListener('DOMContentLoaded',()=>{
    const options=document.querySelector('#flight-deck .options-column');
    if(options){
      const line=document.createElement('label'),words=document.createElement('span'),title=document.createElement('b'),small=document.createElement('small'),box=document.createElement('input');
      line.className='option-row';line.id='tablet-record-row';title.textContent='RECORD PLAYTHROUGH';box.type='checkbox';words.append(title,small);line.append(words,box);options.prepend(line);
      box.addEventListener('change',()=>turn(box.checked));switches.push(()=>{box.checked=!!tape;const text=state();if(small.textContent!==text)small.textContent=text});
    }
    show();
    const home=document.querySelector('#pause .pause-actions');if(!home)return;
    const record=document.createElement('button');record.type='button';record.id='tablet-record';record.className='secondary';home.append(record);
    record.addEventListener('click',()=>turn(!tape));switches.push(()=>{const text=`RECORD PLAYTHROUGH: ${tape?'ON':'OFF'}`;if(record.textContent!==text)record.textContent=text;record.setAttribute('aria-pressed',String(!!tape))});show();
    const button=document.createElement('button');button.type='button';button.id='tablet-report';button.className='secondary';button.textContent='SEND REPORT';home.append(button);
    const say=(text,wait)=>{button.textContent=text;button.disabled=!wait;if(wait)setTimeout(()=>{button.textContent='SEND REPORT'},wait)};
    button.addEventListener('click',()=>{
      say('SENDING...');
      setTimeout(async()=>{
        try{const answer=await fetch('/__tablet-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report())});say(answer.ok?'REPORT SENT':'COULD NOT SEND',5000)}
        catch{say('COULD NOT SEND',5000)}
      },60);
    });
    const note=document.querySelector('#diagnostics-group small');if(note)note.textContent='Records performance, perks, weapon use, hits, kill times and damage on this tablet. No pilot names or saves are included. It goes to your own computer only when you press SEND REPORT on the pause screen, or while RECORD PLAYTHROUGH is on.';
  });
})();
