/* Hollow Engine. The optic nerve encounter uses the regular fighter, shot
   pool and damage rules. The bloodied lid appears only in the film. */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,key,line,on,after=0){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,after,voice:'HE.'+id,text:true}
  }
  const calls=[
    call(1,'mara','Last crew’s on the ramp. Kira, where are you going?','start'),
    call(2,'kira','Around front. Tell Nine to say ah.','shape',6),
    call(3,'sen','See the green line? That’s how high the acid gets.','throat',3),
    call(4,'kira','Sen, you measured with the wings folded.','throat',12),
    call(5,'sen','I gave you a meter on each side!','throat',18),
    call(6,'mara','Gullet’s down. I can see your exhaust from the greenhouse!','chamber',2),
    call(7,'sen','That green cable runs straight to Nine’s eye.','chamber',11),
    call(8,'mara','Something’s pulling it. She’s trying to blink.','chamber',22),
    call(9,'kira','Undertow. Look where it’s hooked its tails.','arrival'),
    call(10,'sen','Cut the three clamps. Then get out of its way!','half')
  ];
  // Let the native acid flood at 24.3 recede before the next set of teeth.
  const gates=[[14,30.5,36.3,41],[1,6.4,17.4,23.1,28.6]];
  function events(dt,t,post,gate,wild,cue){
    const after=post>=0,now=after?post:t,at=n=>now>=n&&now-dt<n;
    for(const stamp of gates[+after])if(at(stamp))gate();
    if(after){
      if(at(12.5))wild('acid');
      if(at(29))cue('UNDERTOW','FOLLOW THE OPTIC NERVE',2.5)
    }else{
      if(at(3)||at(9))wild('claws');
      if(at(16))cue('THE THROAT','FLY BETWEEN THE TEETH',2.6);
      if(at(44))cue('GULLET','CLEAR THE PASSAGE',2.6)
    }
  }
  const sat=n=>Math.max(0,Math.min(1,n));
  function ease(n){const u=sat(n);return u*u*(3-2*u)}
  function disc(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function line(c,x,y,u,v,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function label(c,x,y,copy,color){
    c.font='bold 15px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(copy).width+30;
    c.fillStyle='#040911f5';c.fillRect(x-w/2,y-17,w,34);
    c.fillStyle=color;c.fillRect(x-w/2,y+15,w,2);c.fillText(copy,x,y)
  }
  const anchors=[[508,149],[463,270],[508,391]];
  const radius=73;
  function create(){
    let phase,age,clock,bolts,aim,tries,fan;
    function reset(){phase='';clock=age=tries=0;bolts=[true,true,true];aim=270;fan=1.9}
    reset();
    function enter(next){phase=next;age=0}
    function start(b){
      enter('cut');b.phaseTransition=1;b.hp=b.max*.32;
      b.phaseGhost=b.queuedAttack=b.laser=b.refractionLance=null;
      b.phaseFlash=b.hitFlash=b.attackCue=0;b.hidden=false
    }
    function advance(dt,p,b,shots,sfx,burst,fire,damage){
      age+=dt;clock+=dt;b.clock+=dt;
      p.x=Math.min(p.x,Math.max(339,940-clock*770));
      if(phase==='cut'){
        b.x+=(737-b.x)*Math.min(1,dt*8);b.y+=(267-b.y)*Math.min(1,dt*8);
        if(age>=fan){
          const dir=Math.atan2(p.y-260,p.x-615);
          for(const a of [-.37,-.185,0,.185,.37])fire(615,260,dir+a,198,5);
          fan+=2.3
        }
        if(age>.55)anchors.forEach(([x,y],i)=>{
          if(!bolts[i])return;
          const shot=shots.find(s=>!s.dead&&Math.abs(x-s.x)<=23+s.r&&Math.abs(y-s.y)<=23+s.r);
          if(!shot)return;
          shot.dead=true;bolts[i]=false;sfx.enemyBreak(false);burst(x,y,'#6cffe2',26,166,true)
        });
        if(!bolts.some(Boolean)){
          sfx.phase();enter('track');return 'loose'
        }
      }else if(phase==='track'){
        aim=Math.max(114,Math.min(426,p.y));
        b.x+=(776-b.x)*Math.min(1,dt*6);b.y+=(aim-b.y)*Math.min(1,dt*9);
        if(age>=1.65){enter('dodge');tries++;sfx.voice(920,380,.29,'sine',.08)}
      }else if(phase==='dodge'){
        b.y=aim;b.x=776+35*ease(age/.68);
        if(age>=.87){enter('rush');sfx.launch()}
      }else if(phase==='rush'){
        b.x=811-771*ease(age/.54);
        if(b.x<=p.x+81){
          if(Math.abs(p.y-aim)<radius){
            enter('recoil');damage(1,b);sfx.impact()
          }else{
            p.inv=Math.max(p.inv,1.3);enter('blink');sfx.phase()
          }
        }
      }else if(phase==='recoil'){
        b.x+=(778-b.x)*Math.min(1,dt*5);
        if(age>1.05)enter('track')
      }else if(phase==='blink'){
        b.x+=(245-b.x)*Math.min(1,dt*9);
        if(age>.53){phase='';return 'clear'}
      }
      return ''
    }
    function objective(){
      if(phase==='cut')return 'SHOOT THE CLAMPS  /  '+bolts.filter(b=>!b).length+' OF 3';
      if(phase==='track')return 'BAIT THE LUNGE  /  HOLD YOUR LINE';
      if(phase==='recoil')return 'MOVE WHEN THE BAR TURNS RED';
      if(phase==='blink')return 'NINE IS FREE';
      return 'DODGE THE LUNGE'
    }
    function draw(c,b,calm){
      if(!phase||!b)return;
      c.save();
      const time=calm?0:clock;
      if(phase==='cut'){
        // A common nerve runs down through all three clasps.
        for(const [color,width] of [['#071713',21],['#228069',12],['#b5ff87',3]]){
          c.beginPath();c.moveTo(554,-12);c.bezierCurveTo(435,232,435,308,554,552);
          c.strokeStyle=color;c.lineWidth=width;c.stroke()
        }
        anchors.forEach(([x,y],i)=>{
          if(!bolts[i])return;
          for(const [color,width] of [['#030d14',19],['#286659',13],['#70ffc9',3]]){
            c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(b.x+4,b.y+46+i*21);
            c.bezierCurveTo(629,398+i*12,602,y+Math.sin(time*4+i)*23,x,y);c.stroke()
          }
          disc(c,x,y,25,'#05131d');disc(c,x,y,20,'#60ffe3');disc(c,x,y,16,'#02101c');
          for(const d of [-1,1])line(c,x+6*d,y-8,x+6*d,y+8,'#befff5',4);
          for(let j=0;j<4;j++){
            const a=j*Math.PI/2+time;
            c.beginPath();c.arc(x,y,25,a,a+.74);c.strokeStyle='#fff';c.lineWidth=3;c.stroke()
          }
        });
        const warn=sat(1-(fan-age)/.64);
        if(warn)disc(c,615,260,19*warn,'#ffbd43ab')
      }else if(phase==='blink'){
        const v=ease(age/.56);
        c.fillStyle='#030812';c.fillRect(0,0,960,(aim-8)*v);c.fillRect(0,540,960,-(540-aim-8)*v)
      }else if(phase!=='recoil'){
        const locked=phase!=='track',col=locked?'#ff6959':'#ffd569';
        if(phase!=='rush')disc(c,b.x-65,b.y,locked?14:9,col);
        if(phase==='track'||phase==='dodge'){
          const u=locked?1-sat(age/.87):sat(age/1.65);
          line(c,384,99,576,99,'#05141e',8);
          line(c,384,99,384+192*u,99,col,5)
        }
      }
      label(c,480,78,objective(),phase==='cut'||phase==='blink'?'#78ffe5':phase==='track'?'#ffdc78':'#ff9281');
      c.restore()
    }
    return {reset,start,advance,draw,get phase(){return phase},get attempts(){return tries},get objective(){return objective()}}
  }
  function route(t,post){
    if(post>=0)return 'FOLLOW THE NERVE · UNDERTOW IN '+Math.max(0,Math.ceil(36-post))+'s';
    if(t<14)return 'DODGE THE CLAWS';
    if(t>=24&&t<30)return 'CLIMB ABOVE THE ACID';
    return 'SLIP BETWEEN THE TEETH'
  }
  function film(load,fighter){
    const mouth=load('open-wide/attack.png'),sheet=load('open-wide/hollow.png');
    const entry=[
      [0,'DOCK FOREMAN  /  HARVESTER 07','Ramp’s packed. Give me another minute.'],
      [2.25,'KIRA  /  PEREGRINE','Keep it. I’ve got a shortcut.','kira'],
      [4.65,'DR. SEN  /  RESEARCH','Wait. Are your wings folded?']
    ];
    const ending=[
      [0,'KIRA  /  PEREGRINE','There goes the collar!','kira'],
      [2.35,'MARA  /  GREENHOUSE','Grow lamps on. Easy, Nine. Easy…','mara'],
      [4.65,'KIRA  /  PEREGRINE','Mara?','kira'],
      [5.55,'MARA  /  GREENHOUSE','Got it. Lost the coffee.','mara'],
      [7.85,'KIRA  /  PEREGRINE','Hold on. That window.','kira'],
      [9.65,'KIRA  /  PEREGRINE','The night shift knock. “You awake?”','kira'],
      [12.15,'MARA  /  GREENHOUSE','Through our bedroom wall. At four in the morning.','mara'],
      [15.3,'KIRA  /  PEREGRINE','Let’s tell them we’re up.','kira'],
      [16.15,'MARA  /  GREENHOUSE','There! Somebody in that kitchen just answered.','mara'],
      [18.65,'KIRA  /  PEREGRINE','A shipyard. A train. That whole skyline…','kira'],
      [21.3,'MARA  /  GREENHOUSE','How many can you get out?','mara'],
      [23.45,'KIRA  /  PEREGRINE','How tight can you turn?','kira']
    ];
    const knocks=[8,8.52,9.04],replies=[16,16.52];
    function sound(prev,t,sfx){
      if(prev<.14&&t>=.14)sfx.tentacleBreak();
      if(prev<2.45&&t>=2.45)sfx.launch();
      for(const at of [...knocks,...replies])if(prev<at&&t>=at)sfx.voice(600,470,.14,'sine',.07)
    }
    function draw(c,mode,t,clock,calm,{plate,glow,sparks,lit,plunge}){
      function panel(i,z=1,x=700,y=280){
        const h=sheet.naturalHeight/3;
        c.drawImage(sheet,0,i*h+2,sheet.naturalWidth,h-4,x*(1-z),y*(1-z),1400*z,560*z)
      }
      function pulse(x,y,power,col='#ffc55a'){
        if(power<=0)return;
        glow(c,x,y,95,col,power);glow(c,x,y,27,'#fffce5',power);
        disc(c,x,y,3+power*5,'#fff3bf')
      }
      c.save();
      if(mode==='entry'){
        const z=calm?1:1+.92*ease(t/4.65);
        plate(c,mouth,1,1180*(1-z),258*(1-z),1400*z,560*z);
        c.translate(calm?865:185+815*ease(t/5.3),250);c.scale(1.42,1.42);fighter(c,0,0,clock,calm)
      }else if(t<2.35){
        panel(0,calm?1:1+.33*(1-ease(t/1.55)),560,284);
        if(!calm)sparks(c,t,664,324,148,true)
      }else if(t<7.85){
        panel(1,calm?1:1+.27*(1-ease((t-2.35)/3.1)),1090,226)
      }else{
        const reveal=calm?+(t>16):ease((t-15.7)/4.6);
        panel(2);
        c.fillStyle='rgba(2,5,17,'+(.83*(1-reveal))+')';c.fillRect(0,0,1400,560);
        for(const stamp of knocks.concat(replies)){
          const age=t-stamp;
          if(age>=0&&age<.37)pulse(337,99,calm?.55:1-ease(age/.37))
        }
        for(const [x,y,at] of [[236,211,17],[357,404,17.7],[648,76,18.3],[1110,275,19],[1267,282,19.45]]){
          if(t>=at)pulse(x,y,calm?.4:.27+.72*(1-ease((t-at)/1.3)))
        }
        c.save();c.translate(1181-(calm?0:930*ease((t-23.45)/2.25)),476);
        c.scale(-1.18,1.18);fighter(c,0,0,clock,calm);c.restore();
        if(lit&&t<15.95)pulse(1121,476,plunge?1-ease((t-15.3)/.65):.4,'#67eaff')
      }
      c.restore()
    }
    return {entry,ending,art:{mara:load('kite.png')},draw,sound,sheets:mode=>mode==='entry'?[mouth]:[sheet]}
  }
  root.StarfighterHollow={create,calls,events,route,film}
})(window);

