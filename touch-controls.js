/* Touch controls. Fingers are turned into the same frame a controller sends, so the game
 * keeps one set of flight rules. Nothing here runs a rule of its own, and nothing shows
 * until the device is a touch screen or somebody touches the screen. */
(function(root,factory){
  'use strict';
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterTouch=api;
})(typeof window==='undefined'?null:window,function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  /* ---- What each action is called on a touch screen ---- */
  const names=Object.freeze({
    up:'thumb stick up',down:'thumb stick down',left:'thumb stick left',right:'thumb stick right',
    move:'the thumb stick',fire:'FIRE',precision:'the stick close to its center',force:'POD',mount:'FLIP',
    delta:'DELTA',pause:'PAUSE',tree:'PERKS',mouse:'the thumb stick'
  });
  const label=action=>names[action]||String(action);
  // The Flight Manual shows these inside small key caps.
  const caps=Object.freeze({move:'THUMB STICK',precision:'STICK NEAR CENTER'});
  const cap=action=>caps[action]||label(action);

  // Flight School writes its lessons for a keyboard. These lines replace the ones that name keys.
  const lessons={
    move:{copy:'Put your left thumb on the strip under the flight and push the way you want to go. A small push flies slowly and shows your collision boundary. A full push flies at top speed.',
      keys:['LEFT THUMB: MOVE','SMALL PUSH: SLOW'],goals:['Move at least 80 pixels','Move 30 pixels with a small push']},
    fire:{copy:'Tap FIRE for a quick shot. Then hold FIRE until the charge meter is nearly full and let go. Holding alone does not fire the charge.',keys:['TAP FIRE','HOLD → LET GO']},
    mount:{copy:'Tap POD to send the Force out, then let it catch a pink practice shot. Tap POD again to call it back. FLIP switches its front or rear mount; try rear, then return to front.',keys:['POD: OUT / BACK','FLIP: FRONT / REAR']},
    delta:{copy:'Your practice meter starts at 80%. Catch pink shots with the Force to fill it. Destroying enemies and collecting parts also add DOSE. When the DELTA button lights up at 100%, tap it.',keys:['FORCE BLOCK → DOSE','DELTA AT 100%']},
    progression:{tip:'During Story, the PERKS button shows your run perks. Recovery services apply once. Run perks end with the run; parts stay with your pilot. After the final boss, review your build and finish the run.'}
  };
  const lessonActions={move:['move','precision'],fire:['fire'],force:['move','fire'],mount:['force','mount'],spectrum:['fire','move'],support:['fire','move'],
    delta:['force','delta'],cores:['fire','precision','move'],salvage:['move'],synergy:[],progression:[]};
  const lessonRows={move:['MOVE','Left thumb on the strip'],precision:['SLOW, PRECISE FLIGHT','A small push'],fire:['FIRE / CHARGE','FIRE: tap / hold, let go'],
    force:['SEND OR CALL THE POD','POD'],mount:['FRONT / REAR MOUNT','FLIP'],delta:['DELTA AT 100% DOSE','DELTA']};
  function lesson(source){
    const actions=lessonActions[source.id]||source.inputActions||[];
    return{...source,...lessons[source.id],inputHeading:'YOUR TOUCH BUTTONS',completeCopy:'Practice complete. Tap Continue when you are ready.',
      inputs:actions.filter(a=>lessonRows[a]).map(a=>({action:a,label:lessonRows[a][0],binding:lessonRows[a][1]}))};
  }

  /* ---- Fingers to one controller-shaped frame. No page access, so it can be checked alone. ---- */
  // Precision flight: actual displacement, no guessed movement or speed-dependent anchor shifts.
  const CALM_SPEED=.45,STEERING_KEY='starfighter-touch-steering-v1';
  const STEERING=Object.freeze({
    fine:Object.freeze({reach:.85,dead:.035,calm:.62,curve:1.4,rolloff:.95}),
    balanced:Object.freeze({reach:.70,dead:.025,calm:.55,curve:1,rolloff:.8}),
    responsive:Object.freeze({reach:.56,dead:.02,calm:.49,curve:.94,rolloff:.5})
  });
  const validSteering=key=>Object.hasOwn(STEERING,key)?key:'balanced';
  const TAPS=['force','mount','delta','pause','tree'];
  function createPad(mode='balanced'){
    const fingers=new Map(),taps=new Set();let fireLatch=false,profile=STEERING[validSteering(mode)];
    const steering=()=>[...fingers.values()].find(f=>f.control==='stick'&&!f.stale);
    // The logical center starts exactly under the thumb. Only the drawn ring is kept on screen.
    const keep=(f,x,y)=>{f.baseX=x;f.baseY=y;f.showX=Math.max(f.room.left,x);f.showY=clamp(y,f.room.top,f.room.bottom)};
    function press(id,control,x=0,y=0,radius=56,room={},time=NaN){
      if(control==='stick'){
        if([...fingers.values()].some(f=>f.control==='stick'))return false;
      }else if(control==='fire')fireLatch=true;
      else if(TAPS.includes(control))taps.add(control);
      const f={control,x,y,time,radius,room:{left:-Infinity,top:-Infinity,bottom:Infinity,...room},stale:false};keep(f,x,y);fingers.set(id,f);return true;
    }
    function move(id,x,y,time=NaN){
      const f=fingers.get(id);if(!f||Number.isFinite(time)&&Number.isFinite(f.time)&&time<f.time)return;f.x=x;f.y=y;f.time=time;
      if(f.control!=='stick')return;
      if(f.stale){f.stale=false;keep(f,x,y);return}
      // Follow only a real movement beyond the full-speed radius, never a flick within it.
      const dx=x-f.baseX,dy=y-f.baseY,far=Math.hypot(dx,dy);
      if(far>f.radius)keep(f,x-dx/far*f.radius,y-dy/far*f.radius);
    }
    function release(id){return fingers.delete(id)}
    // A cancelled finger (a system gesture, a screen change) must not fire the charge it was holding.
    function clear(){taps.clear();fireLatch=false;for(const[id,f]of fingers)if(f.control==='stick')f.stale=true;else fingers.delete(id)}
    function reset(){clear();fingers.clear()}
    function stick(now=NaN){
      const f=steering();if(!f)return{held:false,x:0,y:0,push:0,calm:true};
      const dx=(f.x-f.baseX)/f.radius,dy=(f.y-f.baseY)/f.radius,far=Math.hypot(dx,dy),push=Math.min(1,far);
      const calm=push<=profile.calm;
      // Leave a correction band around a 2.5 CSS pixel stop.
      // No inertia or time filter. The same position gives the same speed
      // going out and coming back, even after the floating base has moved.
      const stop=Math.max(profile.dead,Math.min(.13,2.5/f.radius));
      if(push<=stop)return{held:true,x:0,y:0,push:0,calm,finger:f};
      const end=Math.min(profile.calm,Math.max(stop+.07,10/f.radius));
      const brake=push>=end?1:1-((end-push)/(end-stop))**3;
      // The inner response is progressive, with room for tiny corrections. At CALM both
      // branches give exactly 45% of flight speed, and the outer travel reaches 100%.
      // Retain 45% at the precision boundary and 100% at the rim.
      // A small pullback from full travel now sheds speed more quickly.
      const outer=calm?0:(push-profile.calm)/(1-profile.calm);
      const cruise=outer-profile.rolloff*outer*outer*(1-outer);
      const out=calm?Math.pow((push-profile.dead)/(profile.calm-profile.dead),profile.curve):CALM_SPEED+(1-CALM_SPEED)*cruise;
      return{held:true,x:dx/far*out*brake,y:dy/far*out*brake,push,calm,finger:f};
    }
    function frame(now){
      const s=stick(now),pressed={confirm:false,back:false,menuPause:false};
      for(const action of TAPS)pressed[action]=taps.has(action);taps.clear();
      // A tap that starts and ends between two frames still counts as one shot.
      const fire=fireLatch||[...fingers.values()].some(f=>f.control==='fire');fireLatch=false;
      return{connected:true,touch:true,supported:true,index:null,id:'Touch screen',moveX:s.x,moveY:s.y,fire,precision:s.held&&s.calm,pressed,nav:{x:0,y:0},rawButtons:[]};
    }
    return{press,move,release,clear,reset,frame,stick,get profile(){return profile},setProfile(key){profile=STEERING[validSteering(key)];reset()},has:id=>fingers.has(id),control:id=>fingers.get(id)?.control,holds:control=>[...fingers.values()].some(f=>f.control===control)};
  }

  /* ---- The device ---- */
  // A tablet or phone: the finger is its main pointer. A laptop with a touch screen answers no until it is touched.
  // Never ask about "hover": Samsung tablets claim to have a mouse. Android always counts, even with one plugged in.
  function primary(win=root){
    try{return Number(win?.navigator?.maxTouchPoints)>0&&(!!win.matchMedia?.('(pointer: coarse)')?.matches||/Android/.test(win.navigator.userAgent||''))}catch{return false}
  }
  function startDevice(fallback,win=root){
    if(win?.STARFIGHTER_TRAINING_SANDBOX){
      const asked=String(win.location?.search||'').match(/[?&]device=(\w+)/)?.[1];
      if(asked==='touch')return'touch';if(asked==='controller')return fallback;
    }
    return primary(win)?'touch':fallback;
  }

  // Wording on the page itself that names keys or the mouse. The page's own words come back with the keyboard.
  const wording=[
    ['#flight-deck .control-list dt:has([data-binding-hint="precision"])','<kbd>SMALL PUSH</kbd>'],
    ['#flight-deck .manual-note:has([data-binding-hint="mouse"])','Hold the tablet with both hands. Your left thumb steers on the strip under the flight. Your right thumb fires. To throw the pod without losing a charge, slide that thumb from FIRE to POD.'],
    ['.gun-lab-keys','While flying: <b>POD</b> throws the pod and calls it back. Under the flight, <b>GUNS</b>, <b>PODS</b> and <b>HULLS</b> swap that part. <b>COLOR</b> changes their colors. <b>RANDOM</b> is a random drop.']
  ];

  /* ---- The buttons ---- */
  const LAB={parts:[['GUNS','Digit1'],['PODS','Digit2'],['HULLS','Digit3'],['COLOR','colors'],['RANDOM','Digit7']],skip:[['SKIP','skip']]};
  // An iPad or iPhone closes full screen whenever a finger is pulled down, and a page cannot stop it. The stick steers down that way.
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  // Opened from the Home Screen there is no Safari around the game, so it fills the screen and nothing closes it.
  function pullCloses(win=root){const n=win?.navigator||{};return /iPad|iPhone|iPod/.test(n.userAgent||'')||(n.platform==='MacIntel'&&Number(n.maxTouchPoints)>1)}
  const fromHome=(win=root)=>{try{return win?.navigator?.standalone===true||!!win?.matchMedia?.('(display-mode: standalone)')?.matches}catch{return false}};

  /* ---- Progress for the Home Screen ---- */
  // That copy starts with empty saves. So the icon's address carries this player's progress, after a #, which no website ever receives.
  const CARRY=/^(lastSignalBest$|starfighter(Profile|ActiveProfile|Garage|Controls|UiText|Muted|MusicVolume|SfxVolume|ReducedMotion|ClearCombat|CollisionGuide))/,LONGEST=60000;
  const squeeze=async(win,data,kind)=>new Uint8Array(await new win.Response(new win.Blob([data]).stream().pipeThrough(new win[kind]('deflate-raw'))).arrayBuffer());
  const keys=store=>Array.from({length:store.length},(_,i)=>store.key(i)),hasSave=store=>keys(store).some(k=>k.startsWith('starfighterProfile'));
  // Empty when there is nothing to carry or it cannot be carried.
  async function packProgress(win=root){
    try{
      const store=win.localStorage;if(!hasSave(store))return'';
      const bytes=await squeeze(win,JSON.stringify(Object.fromEntries(keys(store).filter(k=>CARRY.test(k)).map(k=>[k,store.getItem(k)]))),'CompressionStream');
      let text='';for(const b of bytes)text+=String.fromCharCode(b);
      const hash='#move='+Date.now().toString(36)+'.'+win.btoa(text).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return hash.length>LONGEST?'':hash;
    }catch{return''}
  }
  // Only on the Home Screen, only once, and never over a save that is already there.
  async function moveIn(win=root){
    try{
      const store=win.localStorage,found=/^#move=([a-z0-9]+)\.([\w-]+)$/.exec(win.location.hash||'');
      if(!found||!fromHome(win)||win.STARFIGHTER_TRAINING_SANDBOX||store.getItem('starfighterMovedIn')||hasSave(store))return false;
      const bytes=Uint8Array.from(win.atob(found[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      const all=JSON.parse(new win.TextDecoder().decode(await squeeze(win,bytes,'DecompressionStream')));
      for(const[key,value]of Object.entries(all))if(CARRY.test(key)&&typeof value==='string')store.setItem(key,value);
      store.setItem('starfighterMovedIn',found[1]);win.location.reload();return true;
    }catch{return false}
  }
  /* ---- The screen stays on ---- */
  // Nobody touches a tablet during a story scene, so it would switch itself off. It still may, once a menu or a pause has been left alone for five minutes.
  const LEFT_ALONE=5*60000;
  function createAwake(win=root){
    const doc=win.document,nav=win.navigator||{},now=()=>win.performance?.now?.()||0;
    let lock=null,live=null,asking=false,wanted=false,seen=now(),next=0,retry=0;
    // A plain private link has no such request. There the browser stays on while a live picture plays: this one is tiny, silent and never shown.
    function picture(){
      const dot=doc.createElement('canvas');if(!dot.captureStream)return null;
      dot.width=dot.height=16;const pen=dot.getContext('2d'),film=doc.createElement('video');let turn=0;
      film.muted=true;film.playsInline=true;film.srcObject=dot.captureStream();
      return{film,draw(){pen.fillStyle=(turn^=1)?'#000':'#111';pen.fillRect(0,0,16,16)}};
    }
    async function hold(){
      if(asking||lock||now()<retry)return;asking=true;
      try{
        if(nav.wakeLock){const got=await nav.wakeLock.request('screen');lock=got;got.addEventListener?.('release',()=>{if(lock===got)lock=null});if(!wanted)letGo()}
        else{if(!live){live=picture();live?.draw()}if(live?.film.paused){await live.film.play();if(!wanted)letGo()}}
      }catch{retry=now()+10000}
      asking=false;
    }
    function letGo(){const held=lock;lock=null;try{held?.release?.()?.catch?.(()=>{})}catch{}if(live&&!live.film.paused)live.film.pause()}
    return{
      touched(){seen=now()},
      // Asked on every picture, answered once a second.
      tick(busy){
        const at=now();if(at<next)return;next=at+1000;if(busy())seen=at;
        wanted=!doc.hidden&&at-seen<LEFT_ALONE;if(!wanted)return letGo();
        live?.draw();hold();                              // A slow start waits for the next picture, so there always is one.
      },
      get on(){return!!lock||!!live&&!live.film.paused}
    };
  }
  function create(options){
    const doc=options.document||root.document,win=options.window||root,html=doc.documentElement,real=options.gamepad;
    let mode='balanced';try{mode=validSteering(win.localStorage.getItem(STEERING_KEY))}catch{}
    const pad=createPad(mode),selector=doc.querySelector('#touch-steering');
    const tablet=primary(win),top=!win.STARFIGHTER_TRAINING_SANDBOX;
    let on=false,shown='',layout='',live=false,labKey='',layer=null,nodes={},drawn='',corner=null;
    if(selector){selector.value=mode;selector.addEventListener('change',()=>{
      mode=validSteering(selector.value);selector.value=mode;pad.setProfile(mode);
      try{win.localStorage.setItem(STEERING_KEY,mode)}catch{}
      if(nodes.precisionRing){nodes.precisionRing.style.inset=((1-pad.profile.calm)*50)+'%';drawn='';paint()}
    })}
    const awake=createAwake(win),busy=()=>!!options.status().busy;
    for(const type of['pointerdown','keydown'])win.addEventListener(type,awake.touched,true);
    const el=(tag,cls,text)=>{const node=doc.createElement(tag);node.className=cls;if(text)node.textContent=text;return node};
    function button(control,text,cls='',spoken=text){
      const node=el('div','touch-button '+cls);node.dataset.control=control;node.setAttribute('role','button');node.setAttribute('aria-label',spoken);node.append(el('span','',text));return node;
    }
    function build(){
      layer=el('div','touch-layer');layer.id='touch-controls';layer.hidden=true;
      nodes.steer=el('div','touch-zone touch-steer');nodes.steer.dataset.control='stick';
      nodes.guns=el('div','touch-zone touch-guns');nodes.guns.dataset.control='fire';
      nodes.stick=el('div','touch-stick');nodes.stick.setAttribute('aria-hidden','true');nodes.knob=el('b','');nodes.precisionRing=el('i','');nodes.precisionRing.style.inset=((1-pad.profile.calm)*50)+'%';nodes.stick.append(nodes.precisionRing,nodes.knob);
      nodes.fire=button('fire','FIRE','touch-fire','Fire. Hold to charge.');
      nodes.force=button('force','POD','touch-pod','Throw or call back the pod');
      nodes.mount=button('mount','FLIP','touch-flip','Move the pod to the front or rear');
      nodes.delta=button('delta','DELTA','touch-delta','Delta blast');
      nodes.pause=button('pause','PAUSE','touch-pause','Pause');
      nodes.tree=button('tree','PERKS','touch-perks','Look at your run perks');
      nodes.lab=el('div','touch-lab');nodes.middle=el('div','touch-middle');nodes.middle.append(nodes.lab,nodes.pause,nodes.tree);
      layer.append(nodes.steer,nodes.guns,nodes.stick,nodes.middle,nodes.mount,nodes.delta,nodes.force,nodes.fire);
      doc.body.append(layer);
      layer.addEventListener('pointerdown',down);
      // Without this, Chrome on Android may keep the first few millimetres of a push to itself, in case it is only a tap.
      layer.addEventListener('touchstart',e=>{if(live&&e.cancelable)e.preventDefault()},{passive:false});
      const turn=el('div','touch-turn');turn.append(el('b','','TURN YOUR TABLET SIDEWAYS'),el('span','','The game is made for a wide screen.'));doc.body.append(turn);
    }

    /* Fingers */
    const isTouch=e=>e.pointerType==='touch';
    function down(e){
      if(!isTouch(e)||!live)return;
      const node=e.target.closest?.('[data-control]');if(!node)return;
      e.preventDefault();const control=node.dataset.control;
      if(control==='lab'){flash(node);options.lab?.(node.dataset.act);return}
      if(control==='stick'){
        const box=corner=layer.getBoundingClientRect(),size=nodes.stick.offsetWidth/2||56;
        if(pad.press(e.pointerId,'stick',e.clientX,e.clientY,size*pad.profile.reach,{left:box.left+size*.9,top:box.bottom-dock()+size*.35,bottom:box.bottom-size*.9},e.timeStamp))paint();return;
      }
      pad.press(e.pointerId,control);if(control!=='fire')flash(node);paint();
    }
    // Consume delivered hardware samples without predicting a future position.
    // When raw touch input is supported it can arrive before the next pointermove.
    function steerSamples(e){
      if(!isTouch(e)||pad.control(e.pointerId)!=='stick')return;
      let samples;try{samples=e.getCoalescedEvents?.()}catch{}
      for(const sample of samples?.length?samples:[e])pad.move(e.pointerId,sample.clientX,sample.clientY,sample.timeStamp);
    }
    function moved(e){
      if(!isTouch(e)||!pad.has(e.pointerId))return;
      if(pad.control(e.pointerId)==='stick'){steerSamples(e);return}
      pad.move(e.pointerId,e.clientX,e.clientY,e.timeStamp);
      // Sliding from FIRE onto POD throws the pod and keeps the charge.
      if(pad.control(e.pointerId)==='fire'&&!nodes.force.hidden){
        const r=nodes.force.getBoundingClientRect(),over=Math.hypot(e.clientX-(r.left+r.right)/2,e.clientY-(r.top+r.bottom)/2)<r.width/2;
        if(over&&!slid.has(e.pointerId)){slid.add(e.pointerId);pad.press('slide','force');pad.release('slide');flash(nodes.force)}
        else if(!over)slid.delete(e.pointerId);
      }
      paint();
    }
    const slid=new Set();
    function up(e){if(!isTouch(e))return;slid.delete(e.pointerId);if(pad.release(e.pointerId))paint()}
    function cancelled(e){
      if(!isTouch(e)||!pad.has(e.pointerId))return;
      const firing=pad.control(e.pointerId)==='fire';up(e);if(firing)options.dropCharge?.();
    }
    function flash(node){node.classList.remove('hit');void node.offsetWidth;node.classList.add('hit')}
    const dock=()=>nodes.middle.offsetHeight||150;
    function paint(){
      const s=pad.stick(win.performance?.now?.()),state=[s.held,Math.round(s.x*50),Math.round(s.y*50),Math.round(s.push*50),s.calm,pad.holds('fire'),s.finger?.baseX|0,s.finger?.baseY|0].join();
      if(state===drawn)return;drawn=state;
      nodes.stick.classList.toggle('held',s.held);nodes.stick.classList.toggle('calm',s.held&&s.calm);
      nodes.fire.classList.toggle('held',pad.holds('fire'));
      if(s.held){
        const box=corner||(corner=layer.getBoundingClientRect()),f=s.finger,far=Math.hypot(f.x-f.baseX,f.y-f.baseY)||1,reach=s.push*f.radius/far/pad.profile.reach;
        nodes.stick.style.transform=`translate(${(f.showX-box.left).toFixed(1)}px,${(f.showY-box.top).toFixed(1)}px) translate(-50%,-50%)`;
        nodes.knob.style.transform=`translate(${((f.x-f.baseX)*reach).toFixed(1)}px,${((f.y-f.baseY)*reach).toFixed(1)}px)`;
      }else{nodes.stick.style.transform='';nodes.knob.style.transform=''}
    }

    /* What is on screen */
    function lab(kind){
      if(labKey===kind)return;labKey=kind;nodes.lab.replaceChildren();nodes.lab.hidden=!kind;
      for(const[text,act]of kind?LAB[kind]:[]){const node=button('lab',text,'touch-small');node.dataset.act=act;nodes.lab.append(node)}
    }
    function sync(){
      const s=on?options.status():null,upright=(win.innerHeight||0)>(win.innerWidth||1),seat=s?.film?'film':s?.seated?'run':'';
      if(on&&tablet&&upright&&s.flying&&!s.film)options.pause?.();
      if(layout!==seat){layout=seat;if(seat)html.dataset.touchFlight=seat;else delete html.dataset.touchFlight}
      const next=!!s&&s.flying&&!upright;
      if(next!==live){live=next;layer.hidden=!live;pad.reset();slid.clear();paint();watch.fresh=true}
      if(!live)return;
      const home=s.film||doc.body;if(layer.parentNode!==home)home.append(layer);
      const key=[!!s.film,!!s.pod,!!s.podOut,!!s.delta,!!s.perks,s.lab||''].join();
      if(key!==shown){
        shown=key;layer.dataset.film=String(!!s.film);
        nodes.force.hidden=nodes.mount.hidden=!s.pod||!!s.film;nodes.delta.hidden=!!s.film;nodes.pause.hidden=!!s.film;nodes.tree.hidden=!s.perks||!!s.film;
        nodes.force.classList.toggle('out',!!s.podOut);nodes.delta.classList.toggle('ready',!!s.delta);
        nodes.fire.firstChild.textContent=s.film?'LOOP':'FIRE';nodes.fire.setAttribute('aria-label',s.film?'Loop':'Fire. Hold to charge.');lab(s.film?'':s.lab||'');
      }
      pace();
    }

    /* A tablet's graphics chip pays dearly for soft glows, and nothing in the rules depends on them. A computer keeps every one. */
    function plain(canvas){
      const pen=canvas?.getContext?.('2d');if(!pen)return;
      try{Object.defineProperty(pen,'shadowBlur',{configurable:true,get:()=>0,set(){}})}catch{}
      /* A color effect, such as the flash of a hit, makes the chip redo the whole picture. Fenced in, it redoes only the ship it belongs to and looks the same. */
      const paint=pen.drawImage,Fence=win.Path2D;if(!paint||!Fence)return;
      pen.drawImage=function(image,...a){
        const effect=pen.filter;if(!effect||effect==='none'||/blur|shadow/.test(effect))return paint.call(pen,image,...a);
        const [x,y,w,h]=a.length>7?a.slice(4):a.length>3?a:[a[0],a[1],image.width,image.height],fence=new Fence();
        fence.rect(Math.min(x,x+w)-2,Math.min(y,y+h)-2,Math.abs(w)+4,Math.abs(h)+4);pen.save();pen.clip(fence);
        try{paint.call(pen,image,...a)}finally{pen.restore()}
      };
    }
    if(tablet){plain(doc.querySelector('#game'));html.dataset.touchTablet=''}

    /* If the picture still cannot keep up, draw it one step coarser. A computer is never slowed or changed. */
    const watch={fresh:true,at:0,wait:0,frames:0,time:0};
    function pace(){
      if(!tablet)return;const now=win.performance?.now?.()||0,step=now-watch.at;watch.at=now;
      if(watch.fresh){watch.fresh=false;watch.wait=1500;watch.frames=watch.time=0;return}
      if(!(step>0)||step>250)return;
      if(watch.wait>0){watch.wait-=step;return}
      watch.frames++;watch.time+=step;if(watch.time<1000)return;
      const slow=watch.time/watch.frames>20;watch.frames=watch.time=0;
      if(slow&&api.renderLimit>1){api.renderLimit=1;win.dispatchEvent(new win.Event('resize'))}
    }

    /* Full screen, sound and the tablet's own Back */
    let fullOff=pullCloses(win),backArmed=false;
    if(fullOff&&tablet&&top){
      const button=doc.querySelector('#fullscreen-btn'),note=doc.querySelector('#display-status'),profiles=doc.querySelector('#profiles-menu-btn');if(button)button.hidden=true;
      if(!fromHome(win)&&profiles?.parentNode){
        if(note)note.textContent='For full screen, tap FULL SCREEN on the main menu.';
        const open=el('button','secondary profile-menu-button','FULL SCREEN');open.type='button';open.id='home-screen-btn';open.addEventListener('click',homeSteps);profiles.parentNode.insertBefore(open,profiles);
      }
    }
    // The steps stay up while the player uses Safari's own Share menu, and the address carries the progress only that long.
    async function homeSteps(){
      if(doc.querySelector('.touch-home'))return;
      const box=el('div','touch-home'),card=el('div','touch-home-card'),list=el('ol',''),done=el('button','primary','DONE'),plain=win.location.pathname+win.location.search;
      box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Full screen');
      for(const step of['Tap <b>Share</b> in Safari. It is the square with an arrow.','Scroll to <b>Add to Home Screen</b> and tap it. Then tap <b>Add</b>.','Open the new <b>Starfighter</b> icon.']){const item=el('li','');item.innerHTML=step;list.append(item)}
      const progress=el('p','','Getting your progress ready...');done.type='button';
      card.append(el('h2','','PLAY FULL SCREEN'),el('p','','Safari closes full screen when you steer down. From your Home Screen, the game stays full.'),list,progress,done);box.append(card);doc.body.append(box);
      done.addEventListener('click',()=>{box.remove();try{win.history.replaceState(win.history.state,'',plain)}catch{}});
      const hash=await packProgress(win);if(!box.isConnected)return;
      if(hash)try{win.history.replaceState(win.history.state,'',plain+hash)}catch{}
      progress.textContent=hash?'Your progress comes with you. After that, the two copies save separately.':hasSave(win.localStorage)?'That copy starts a new story. Your progress stays here in Safari.':'Do this before you start, and your progress is all in one place.';
    }
    function goFull(){
      if(!tablet||!top||fullOff||doc.fullscreenElement||!html.requestFullscreen)return;
      Promise.resolve(html.requestFullscreen({navigationUI:'hide'})).then(()=>win.screen?.orientation?.lock?.('landscape')).catch(()=>{});
    }
    doc.addEventListener('pointerup',e=>{
      if(!isTouch(e))return;
      options.wake?.();                                   // A browser allows sound when the first tap ends.
      const press=e.target.closest?.('button,[data-control],canvas,#studio-intro');
      if(e.target.closest?.('#fullscreen-btn')){fullOff=!!doc.fullscreenElement||pullCloses(win);return}
      if(press&&!e.target.closest('input,select,textarea'))goFull();
      if(tablet&&top&&!backArmed&&win.history?.pushState){backArmed=true;try{win.history.pushState({starfighter:true},'')}catch{}}
    },true);
    // The Back gesture steps back in the game first. On the main menu a second one leaves, as usual.
    win.addEventListener('popstate',()=>{if(!backArmed)return;backArmed=false;options.back?.()});
    doc.addEventListener('contextmenu',e=>{if(on&&!e.target.closest?.('input,textarea'))e.preventDefault()});
    // Some screens put the cursor in a text box for a keyboard. On a tablet that would open the on-screen keyboard by itself.
    let tapped=null;doc.addEventListener('pointerdown',e=>{tapped=isTouch(e)?e.target:null},true);
    doc.addEventListener('focusin',e=>{
      const box=e.target;if(!on||!box.matches?.('input:not([type="checkbox"],[type="range"]),textarea'))return;
      if(tapped&&(box.contains(tapped)||tapped.closest?.('label')?.control===box))return;box.blur();
    });
    if('onpointerrawupdate' in win)win.addEventListener('pointerrawupdate',steerSamples,{passive:true});
    win.addEventListener('pointermove',moved,{passive:true});win.addEventListener('pointerup',up);win.addEventListener('pointercancel',cancelled);

    function words(touch){
      for(const[query,text]of wording){
        let node=null;try{node=doc.querySelector(query)||doc.querySelector(`[data-touch-words="${wording.findIndex(w=>w[0]===query)}"]`)}catch{}
        if(!node)continue;
        if(touch&&node.keyWords===undefined){node.keyWords=node.innerHTML;node.dataset.touchWords=String(wording.findIndex(w=>w[0]===query));node.innerHTML=text}
        else if(!touch&&node.keyWords!==undefined){node.innerHTML=node.keyWords;delete node.keyWords;delete node.dataset.touchWords}
      }
    }
    // The game says which device is in use. The buttons follow it.
    function setMode(value){
      value=!!value;if(value===on)return;on=value;
      if(on)html.dataset.touch='';else delete html.dataset.touch;
      if(on&&!layer)build();
      words(on);pad.reset();if(layer)sync();
    }
    return Object.freeze({
      setMode,sync,get active(){return on},get awake(){return awake.on},
      // Stands where the controller stood. The controller itself is asked first and always wins while it is in use.
      poll(){
        const frame=real.poll();if(frame.rawButtons.length||frame.moveX||frame.moveY)awake.touched();awake.tick(busy);if(!on)return frame;
        sync();if(frame.rawButtons.length||frame.moveX||frame.moveY||frame.fire)return frame;
        if(layer&&!layer.hidden)paint();const mine=pad.frame(win.performance?.now?.());mine.pad=frame;return mine;
      },
      requireNeutral(){const frame=real.requireNeutral();awake.tick(busy);pad.clear();if(on)sync();return frame}
    });
  }
  // How finely the picture is drawn. Pixels are the largest cost by far, so a tablet starts lighter than a computer.
  const api={create,createPad,STEERING,label,cap,lesson,primary,createAwake,pullCloses,fromHome,packProgress,moveIn,startDevice,light:primary(),renderLimit:primary()?1.25:2};
  if(root)moveIn(root);                                 // Before the game reads its saves.
  return api;
});
