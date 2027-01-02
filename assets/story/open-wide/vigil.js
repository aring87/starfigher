/* Long Vigil preview. The normal story campaign keeps its pages and rituals. */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,key,line,on){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,voice:'LV.'+id,text:true}
  }
  const calls=[
    call(1,'mara','Roof’s yours. Watch the searchlights.','roof'),
    call(2,'kira','That’s my distress call. I never sent one.','call'),
    call(3,'sen','Every tank has a microphone. Find the playback switch.','ward'),
    call(4,'kira','That laugh’s terrible.','laugh'),
    call(5,'mara','It’s pretty close.','close'),
    call(6,'sen','Shoot the speaker. Your voice will draw the guards into the beam.','bait'),
    call(7,'kira','Second bank’s heating up.','garden'),
    call(8,'mara','Don’t let those pods hatch on your windshield.','pods'),
    call(9,'sen','The guardian shields the poison sacs. Call it away with the speaker.','guard'),
    call(10,'kira','Blight’s sitting right on the mixing desk.','blight')
  ];
  const waves=[
    [[.5,'roof'],[1,'vee'],[2.2,'!watch'],[5,'pack'],[8.4,'call'],[9.5,'!floes'],[12,'vee']],
    [[.3,'ward'],[.7,'rail'],[2,'!bulkhead'],[4.2,'pack'],[6,'laugh'],[8.6,'vee'],[9.6,'close'],[12,'rail2'],[14,'pack'],[16,'bait']],
    [[.35,'garden'],[.8,'vee'],[2,'!pods'],[4,'stalk2'],[5.7,'pods'],[7.7,'rail2'],[9,'!bulkhead'],[11.4,'pack'],[15.7,'vee'],[17,'guard']]
  ];
  const sat=n=>Math.max(0,Math.min(1,n));
  function ease(n){const v=sat(n);return v*v*(3-2*v)}
  // Moments on the clock that start a call. Anything else on it is a wave.
  const spoken=new Set(['roof','call','ward','laugh','close','bait','garden','pods','guard']);
  function init(s){
    s.speakers=[];s.voice=null;s.open=false;s.hush=1;
    // Each bank requires exactly one playback, including on a room retry.
    s.voices=Math.max(0,s.zone-1);
    s.raid={phase:'run',timer:0,hit:false,sac:null};
    for(const l of s.lamps){l.done=true;l.level=.94;l.since=2}
  }
  function speaker(s,x,y){
    s.voice=null;s.speakers=[{at:s.pan+x,y,rest:0,live:true}]
  }
  function update(s,p,dt,api){
    const a=s.raid;
    if(s.zone===3){s.marks.add('blight');return}
    if(a.phase==='run'){
      for(const [time,action] of waves[s.zone]){
        if(s.age<time||s.age-dt>=time)continue;
        if(action.startsWith('!'))api.hazard(action.slice(1));
        else if(spoken.has(action))s.marks.add(action);
        else api.wave(action)
      }
      if(!s.zone){
        s.fade=sat((s.age-16.3)/.7);
        if(s.age>=17)api.enter(1);
        return
      }
      s.pan=2440*sat(s.age/21);
      if(s.age<21)return;
      api.clear();
      speaker(s,591,s.zone===1?174:317);
      a.phase='lure';a.timer=0;api.guards();
      return
    }
    a.timer+=dt;p.x=Math.min(p.x,Math.max(354,932-a.timer*690));
    if(a.phase==='lure'){
      if(s.voice){
        a.phase='burn';a.timer=0;api.alarm();
        if(!api.pack().length)api.guards()
      }else if(a.timer>=5&&!api.pack().length){api.guards();a.timer=0}
      return
    }
    if(a.phase!=='burn')return;
    const y=s.speakers[0].y;
    for(const [i,e] of api.pack().entries()){
      const v=Math.min(1,dt*4.5);
      e.about=1;e.x+=(433+i%5*87-e.x)*v;e.y+=(y+(i%2?23:-20)-e.y)*v
    }
    if(a.timer>=1.75&&!a.hit){
      a.hit=true;
      for(const e of api.pack())api.kill(e);
      api.strike()
    }
    if(a.timer>=1.75&&a.timer<=2.36&&Math.abs(p.y-y)<58&&!a.hurt){
      a.hurt=true;api.damage()
    }
    if(a.timer>=2.64){
      a.phase='done';s.speakers=[];s.voice=null;api.next(s.zone+1)
    }
  }
  const positions=[[690,153,352],[713,334,143],[673,206,390]];
  function beginGuard(s,b,h){
    const [x,y,callY]=positions[b.phase-1],a=s.raid;
    a.phase='guard';a.timer=0;a.sac={x,y,hp:2,flash:0};
    h.x=x-70;h.y=y;h.cool=1.4;h.rearForceOnly=false;
    speaker(s,485,callY)
  }
  function guardian(s,b,h,p,dt,shots,api){
    const a=s.raid,z=a.sac,r=b.ritual;
    a.timer+=dt;h.clock+=dt;h.cool-=dt;z.flash=Math.max(0,z.flash-dt);
    p.x=Math.min(p.x,Math.max(336,950-a.timer*740));
    const sp=s.speakers[0],v=s.voice;
    if(v){
      r.timer=Math.max(0,r.max-v.age);
      a.window=sat(r.timer/Math.max(.01,r.max-.57));
      const u=ease(v.age/.68);
      h.x=z.x-70+(680-z.x)*u;h.y=z.y+(sp.y-z.y)*u;
      if(v.age>=r.max){s.voice=null;sp.rest=0;a.phase='guard';r.timer=r.max}
      else if(v.age>=.57)a.phase='exposed'
    }else{
      h.x=z.x-70;h.y=z.y;
      if(h.cool<=0){api.volley(h);h.cool=1.8}
    }
    for(const shot of shots){
      if(shot.dead||Math.abs(shot.y-z.y)>26+shot.r)continue;
      if(a.phase==='guard'){
        if(Math.abs(shot.x-h.x)<34+shot.r){shot.dead=true;h.hitFlash=.08}
        continue
      }
      if(Math.abs(shot.x-z.x)>27+shot.r)continue;
      shot.dead=true;
      if(z.flash>0)continue;
      z.flash=.13;z.hp--;api.hit(z);
      if(!z.hp){
        s.voice=null;s.speakers=[];a.phase='fight';a.sac=null;
        api.broken();return
      }
    }
    h.hitFlash=Math.max(0,(h.hitFlash||0)-dt)
  }
  function objective(s){
    if(!s.raid)return '';
    const a=s.raid;
    if(a.phase==='guard')return 'SHOOT THE SPEAKER TO LURE THE GUARD';
    if(a.phase==='exposed')return 'BURST THE GREEN SAC  /  '+a.sac.hp+' LEFT';
    if(a.phase==='lure')return 'SHOOT THE SPEAKER';
    if(a.phase==='burn')return s.zone===1?'DIVE BELOW THE SPEAKER':'CLIMB ABOVE THE SPEAKER';
    return ['BREACH THE STATION','FIND THE FIRST SPEAKER','CLEAR THE SECOND BANK','DESTROY BLIGHT'][s.zone]
  }
  function bar(c,x,y,text,col){
    c.font='bold 14px Oxanium, sans-serif';c.textBaseline='middle';c.textAlign='center';
    const w=c.measureText(text).width+28;
    c.fillStyle='#020d16f5';c.fillRect(x-w/2,y-15,w,30);
    c.fillStyle=col;c.fillRect(x-w/2,y+13,w,2);c.fillText(text,x,y)
  }
  function ring(c,x,y,r,col,t){
    c.lineWidth=3;c.strokeStyle=col;
    for(let i=0;i<4;i++){
      const a=t+i*Math.PI/2;c.beginPath();c.arc(x,y,r,a,a+1.1);c.stroke()
    }
  }
  function draw(c,s,calm){
    if(!s?.raid)return;
    const a=s.raid,sp=s.speakers[0],z=a.sac;
    if(!sp)return;
    const t=calm?0:s.now,x=sp.at-s.pan,y=sp.y;
    c.save();
    if(a.phase==='burn'){
      const fire=a.timer>=1.75&&a.timer<2.36;
        if(fire){
          c.fillStyle='#ff7f2288';c.fillRect(0,y-58,960,116);
          c.fillStyle='#ff8650';
          for(const d of [-1,1])c.fillRect(0,y+d*58,960,3);
        c.fillStyle='#fff0ac';c.fillRect(0,y-14,960,28);
        c.fillStyle='#fff';c.fillRect(0,y-4,960,8)
        }else if(a.timer<1.75){
          ring(c,x,y,32+16*sat(a.timer/1.75),'#ffc47b',t)
      }
      bar(c,495,82,objective(s),'#ffba8d')
    }else if(!z){
      ring(c,x,y,48,'#ffde74',t);
      bar(c,x,y-75,'SHOOT THE SPEAKER','#ffe294')
    }else{
      const live=a.phase==='exposed',col=live?'#aaff47':'#77a8a0';
      c.strokeStyle='#213e18';c.lineWidth=15;
      c.beginPath();c.moveTo(z.x,-4);c.bezierCurveTo(z.x+85,50,z.x-48,z.y-80,z.x,z.y);c.stroke();
      const g=c.createRadialGradient(z.x-9,z.y-12,2,z.x,z.y,32);
      g.addColorStop(0,'#f3ffbf');g.addColorStop(.28,live?'#bdfc2e':'#8baf7a');g.addColorStop(1,'#142c0c');
      c.fillStyle=z.flash?'#fff':g;c.beginPath();c.ellipse(z.x,z.y,28,34,0,0,Math.PI*2);c.fill();
      ring(c,z.x,z.y,40,col,t);bar(c,z.x,z.y+63,live?'POISON  /  '+z.hp:'SHIELDED',col);
      if(!s.voice){ring(c,x,y,48,'#ffe176',t);bar(c,x,y-67,'SHOOT THE SPEAKER','#ffe176')}
      else if(live){
        bar(c,479,78,'HIT THE GREEN SAC','#b2ff6d');
        c.fillStyle='#10212a';c.fillRect(401,100,156,6);
        c.fillStyle=a.window<.32?'#ffbf74':'#acff72';c.fillRect(401,100,156*a.window,6)
      }else bar(c,479,78,'GUARD MOVING','#ffe176')
    }
    c.restore()
  }
  function film(load){
    const sheet=load('open-wide/vigil.png');
    const entry=[
      [0,'LONG VIGIL  /  INCOMING','Mayday. Peregrine going down. Please respond.'],
      [2.48,'KIRA  /  PEREGRINE','That’s me.','kira'],
      [3.86,'DR. SEN  /  RESEARCH','Which one?'],
      [5.18,'KIRA  /  PEREGRINE','Six of them are doing my laugh.','kira']
    ];
    const ambush=[
      [0,'LAB  /  STERILIZER 01','Cycle incomplete.'],
      [1.55,'KIRA  /  PEREGRINE','You missed a spot.','kira'],
      [3.15,'LAB  /  STERILIZER 02','Second bank online.']
    ];
    const ending=[
      [0,'MARA  /  CARRIER NINE','One tank’s still talking.'],
      [2.2,'LAB  /  PLAYBACK','[ Kira laughs. ]'],
      [3.9,'KIRA  /  PEREGRINE','Okay. That one’s perfect.','kira'],
      [5.9,'DR. SEN  /  RESEARCH','Punch up the return channel.'],
      [6.45,'LAB  /  LIVE','[ The same laugh answers. ]'],
      [8.25,'MARA  /  CARRIER NINE','That came from the Silent Embassy.'],
      [10.86,'KIRA  /  PEREGRINE','Somebody over there just picked up.','kira']
    ];
    function draw(c,mode,t,clock,calm,{glow,sparks,lit}){
      const i=mode==='entry'?0:mode==='ambush'?1:2,h=sheet.naturalHeight/3;
      const z=calm?1:i===0?1+.55*ease(t/5.18):i===1?1+.23*(1-ease(t/1.75)):1;
      c.save();
      c.drawImage(sheet,0,i*h+4,sheet.naturalWidth,h-8,(i?630:225)*(1-z),270*(1-z),1400*z,560*z);
      if(i===1&&!calm){
        sparks(c,t,623,272,145,true);glow(c,617,264,350,'#fe8039',1-ease(t/.65))
      }
      if(i===2){
        const color=lit?'#8effa3':'#ff523a';
        glow(c,1084,199,92,color,.6);
        c.fillStyle=color;c.beginPath();c.arc(1084,199,17,0,2*Math.PI);c.fill();
        bar(c,1090,290,lit?'LIVE  /  SILENT EMBASSY':'RECORD',color);
        if(lit)glow(c,1253,206,116,'#86ff93',calm?.35:.3+.16*Math.sin(t*14))
      }
      c.restore()
    }
    return {entry,ambush,ending,art:{},draw,sheets:()=>[sheet]}
  }
  root.StarfighterVoiceLab={calls,init,update,beginGuard,guardian,objective,draw,film}
})(window);

