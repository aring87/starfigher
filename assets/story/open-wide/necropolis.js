/* Necropolis Relay. Only the film player loads the damaged cockpit. */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,key,line,on,after=0){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,after,voice:'NR.'+id,text:true}
  }
  const calls=[
    call(1,'kira','Nine’s under my wing. Where do you want the lights?','start'),
    call(2,'mara','Any three dishes. Hit the centers.','dead',4),
    call(3,'sen','Each pulse wipes out their shots. Use it.','dead',10),
    call(4,'kira','These things record everything?','calls',3),
    call(5,'sen','Even your flight path. Watch the violet trace.','calls',7),
    call(6,'mara','Static’s jamming the last row. Take it out!','calls',22),
    call(7,'mara','The dock crews are on the pumps. Kitchen crew, take radar.','shield',2),
    call(8,'kira','Who’s flying Nine?','shield',10),
    call(9,'mara','I am. And somebody get the cooks off the guns!','shield',15),
    call(10,'sen','Shatterwing’s cutting down the masts. Stay above them!','arrival'),
    call(11,'kira','Somebody’s still transmitting. Last dish on the right.','half')
  ];
  const need=3, armor=6;
  const sat=n=>Math.max(0,Math.min(1,n));
  function ease(n){const v=sat(n);return v*v*(3-2*v)}
  function events(dt,t,post,gate,wild,rings,cue){
    const after=post>=0,now=after?post:t,at=n=>now>=n&&now-dt<n;
    if(after){
      if(at(1.2)||at(26.8))gate();
      if(at(9.3))wild('masts');
      if(at(30))cue('LAST ROW','SHATTERWING INBOUND',2.6)
    }else{
      if(at(1.4)||at(11.6))gate();
      if(at(7.5))wild('masts');
      if(at(19.2)||at(36.8))rings(2);
      if(at(44))cue('STATIC','CLEAR THE JAMMER',2.4)
    }
  }
  function label(c,x,y,text,color){
    c.font='bold 14px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(text).width+28;
    c.fillStyle='#050c1af5';c.fillRect(x-w/2,y-16,w,32);
    c.fillStyle=color;c.fillRect(x-w/2,y+14,w,2);c.fillText(text,x,y)
  }
  function create(){
    let lit,phase,age,echo,cool,rounds,hit,open,mastPhase;
    function reset(saved){
      lit=saved?.lit||0;phase='';age=mastPhase=0;echo=null;
      if(saved?.echo)beginEcho()
    }
    reset();
    function checkpoint(){return {lit,echo:phase==='duel'}}
    function light(){lit++}
    function hold(dishes){
      phase='bank';age=0;
      const rows=[[271],[184,351],[137,270,402]][need-lit-1];
      dishes.forEach((dish,i)=>{
        dish.x=614+i%2*154;dish.y=rows[i];dish.speed=0;dish.life=Infinity
      })
    }
    function relayBank(dt,p){
      age+=dt;p.x=Math.min(p.x,Math.max(390,955-age*740));
      if(lit<need)return false;
      phase='';return true
    }
    function topple(b,wild){
      if(b.intro>0||b.clock<3||b.phase<=mastPhase)return;
      if(wild('masts'))mastPhase=b.phase
    }
    function beginEcho(){
      phase='duel';age=hit=rounds=0;cool=.3;open=false;
      echo={x:1002,y:270,hp:armor}
    }
    function advance(dt,p,row,shots,fire,sfx,burst){
      age+=dt;
      p.x=Math.min(p.x,Math.max(459,950-age*665));
      echo.x=1002-245*ease(age/1.2);
      echo.y=row;
      hit=Math.max(0,hit-dt);
      if(age<1.5)return false;
      if(!open&&Math.abs(p.y-row)>75){
        open=true;sfx.voice(410,900,.2,'sine',.06)
      }
      cool-=dt;
      if(cool<=0){
        rounds=(rounds+1)%3;cool=rounds ? .17 : 1.28;
        fire(echo.x-61,row,Math.PI,338,5,{echo:true});sfx.enemyShot()
      }
      for(const shot of shots){
        if(shot.dead||Math.abs(shot.x-(echo.x-17))>27+shot.r||Math.abs(shot.y-row)>24+shot.r)continue;
        shot.dead=true;
        if(hit>0)continue;
        hit=.095;burst(shot.x,shot.y,open?'#ffcd6b':'#b99aff',10,100,true);
        if(!open){sfx.impact();continue}
        echo.hp--;sfx.impact();
        if(!echo.hp){phase='finish';return true}
      }
      return false
    }
    function route(post){
      if(phase==='bank')return 'SHOOT THE LAST DISHES · '+lit+' / '+need;
      if(phase==='duel')return open?'ECHO · '+echo.hp+' HITS LEFT':'BREAK LOCK · CHANGE LANES';
      if(lit<need)return 'LIGHT THREE DISHES · '+lit+' / '+need;
      return (lit>=6?'EXTRA SHIELD':'LIGHT 6 FOR SHIELD')+' · '+lit+' LIT'+(post<0?'':' · '+Math.max(0,Math.ceil(36-post))+'s')
    }
    function draw(c,p,calm,fighter,skin){
      if(phase==='bank'){
        c.save();label(c,534,81,'SHOOT THE GOLD DISHES  /  '+lit+' OF 3','#ffdd8e');c.restore();return
      }
      if(phase!=='duel')return;
      const {x,y,hp}=echo,color=open?'#ffce7a':'#cca5ff';
      c.save();
      // Mirror the player’s fighter at its delayed position.
      c.save();c.translate(x,y);c.scale(-1.55,1.55);fighter(c,skin,0,age,calm);c.restore();
      c.lineWidth=3;c.strokeStyle=hit?'#fff':color;
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+(calm?0:age);
        c.beginPath();c.arc(x-17,y,30,a,a+.8);c.stroke()
      }
      // Three lamps telegraph the burst, including the long pause between groups.
      const barY=y>410?y-66:y+54;
      for(let i=0;i<3;i++){
        c.fillStyle=i<rounds?'#544767':cool<.44?'#ffae72':'#beafff';
        c.fillRect(x-28+i*20,barY+(barY>y?15:-8),15,4)
      }
      c.fillStyle='#030915';c.fillRect(x-56,barY,112,11);
      c.fillStyle=color;for(let i=0;i<hp;i++)c.fillRect(x-53+i*18,barY+2,16,7);
      if(!open){
        const d=p.y>270?-1:1;
        c.lineWidth=3;c.strokeStyle='#92fffd';c.beginPath();
        c.moveTo(p.x-12,p.y+d*48);c.lineTo(p.x,p.y+d*59);c.lineTo(p.x+12,p.y+d*48);c.stroke()
      }
      label(c,485,p.y<125&&p.x>230?441:79,open?'SHOOT THE COCKPIT  /  '+hp+' HITS LEFT':'CHANGE LANES TO BREAK ITS LOCK',color);
      c.restore()
    }
    return {reset,checkpoint,light,hold,relayBank,topple,beginEcho,advance,draw,route,
      get lit(){return lit},get phase(){return phase},get echo(){return echo},
      get ready(){return lit>=need},get missing(){return Math.max(0,need-lit)}}
  }
  function film(load){
    const city=load('open-wide/hollow.png'),sheet=load('open-wide/necropolis.png');
    const entry=[
      [0,'MARA  /  CARRIER NINE','All those windows just went dark.'],
      [2.12,'KIRA  /  PEREGRINE','They saw Nine turn around.','kira'],
      [4.65,'MARA  /  CARRIER NINE','Light the relay. Make us disappear.']
    ];
    const ambush=[
      [0,'MARA  /  CARRIER NINE','We’re off their screens. Kira, you’re on mine twice.'],
      [2.6,'KIRA  /  PEREGRINE','Sen, why does that thing have my paint job?','kira'],
      [4.9,'DR. SEN  /  RESEARCH','It’s got your bad habits, too.'],
      [6.8,'DR. SEN  /  RESEARCH','It’s flying your last second and a half. Change lanes!']
    ];
    const ending=[
      [0,'DR. SEN  /  RESEARCH','You’ve got a shot. Right through the canopy.'],
      [2.55,'KIRA  /  PEREGRINE','Echo’s down.','kira'],
      [4.25,'MARA  /  CARRIER NINE','Then who just took off from dish twelve?'],
      [6.65,'DR. SEN  /  RESEARCH','Watch the white ring on Beacon Zero.'],
      [8.85,'DR. SEN  /  RESEARCH','Every lap prints another fighter. That tower remembers you.'],
      [12.1,'KIRA  /  PEREGRINE','Find me the recording lab.','kira'],
      [14,'MARA  /  CARRIER NINE','Long Vigil. I’ll drop you on the roof.']
    ];
    function draw(c,mode,t,clock,calm,{glow,sparks,lit}){
      function panel(im,i,z=1,x=700,y=280){
        const h=im.naturalHeight/3;
        c.drawImage(im,0,h*i+3,im.naturalWidth,h-6,x*(1-z),y*(1-z),1400*z,560*z)
      }
      c.save();
      if(mode==='entry'){
        panel(city,2,calm?1:1+.28*ease(t/4.65),1080,268);
        c.fillStyle='rgba(0,6,24,'+.64*ease(t/1.7)+')';c.fillRect(0,0,1400,560);
        for(const [x,y] of [[354,405],[240,210],[1140,275]])glow(c,x,y,113,'#ffb343',1-ease(t/.84))
      }else if(mode==='ambush'){
        panel(sheet,0,calm?1:1+.55*ease((t-1.3)/5.3),394,201);
        glow(c,1212,311,160,'#fb7fff',calm?.3:.55*(1-ease(t/2)))
      }else if(!lit){
        panel(sheet,0,2.4,215,129);
        c.lineWidth=3;c.strokeStyle='#8dfff3';
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+(calm?0:clock*.52);
          c.beginPath();c.arc(641,283,98,a,a+.91);c.stroke()
        }
      }else if(t<4.25){
        const u=t-1.85;
        panel(sheet,1,calm?1:1+.19*ease(u/2.4),548,239);
        if(!calm){glow(c,518,242,354,'#87e5ff',1-ease(u/.45));sparks(c,u,510,238,115,true)}
      }else{
        panel(sheet,2);
        const a=calm?0:(t-4.25)*2.5;
        glow(c,1220+100*Math.cos(a),99+17*Math.sin(a),64,'#a2d4ff',.84);
        glow(c,157,265,117,'#ea86ff',calm?.25:.23+.38*Math.pow((Math.cos(a)+1)*.5,7))
      }
      c.restore()
    }
    return {entry,ambush,ending,art:{},draw,sheets:mode=>[mode==='entry'?city:sheet]}
  }
  root.StarfighterNecropolis={create,calls,events,film}
})(window);

