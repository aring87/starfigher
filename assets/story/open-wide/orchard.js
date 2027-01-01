/* Iron Orchard. The rescue runs in the flight arena. The cab and roller
   illustrations are loaded exclusively by the film player. */
(function(root){
  'use strict';
  const sat=n=>Math.max(0,Math.min(1,n));
  function ease(n){const v=sat(n);return v*v*(3-2*v)}
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,key,line,on,after=0){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,after,voice:'IO.'+id,text:true}
  }
  const calls=[
    call(1,'kira','Dock crew, heads down. I’m shooting the locks.','start'),
    call(2,'sen','Miss one? The cable loops back to the hoist.','canopy',7),
    call(3,'mara','That walking mill has our station stamp on it.','harvest',2),
    call(4,'kira','Tell me somebody down there can drive it.','harvest',10),
    call(5,'mara','Foreman says yes. Get Briar off the controls!','harvest',21),
    call(6,'kira','I’ve got five green lights. Everybody’s out.','clearing',3),
    call(7,'sen','Two hinges under that jaw. She can pull them apart.','clearing',13),
    call(8,'mara','Splitjaw’s between the crew and the ramp.','arrival'),
    call(9,'kira','Keep those rollers hot. I’ll bring it to you.','half')
  ];
  const pods=[[1.3,196],[9,348],[17,244],[37.8,312]];
  const vineTimes=[[2.4,10.6,17.7,38.3],[1,7.2,14.5,21,28]];
  const hinges=[[736,296],[631,377]];
  function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function line(c,x,y,u,v,col,width){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  function disc(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function ring(c,x,y,r,col,w,a=0,b=Math.PI*2){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,a,b);c.stroke()
  }
  function halo(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(c,x-r,y-r,2*r,2*r,g)
  }
  function label(c,x,y,text,col,amount=1){
    c.font='700 13px Oxanium, sans-serif';c.textBaseline='middle';c.textAlign='center';
    const w=c.measureText(text).width+24;
    rect(c,x-w/2,y-14,w,28,'#031113f5');rect(c,x-w/2,y+12,w*sat(amount),2,col);
    c.fillStyle=col;c.fillText(text,x,y)
  }
  function target(c,x,y,t,color,left){
    halo(c,x,y,47,color+'87');disc(c,x,y,22,'#06151c');ring(c,x,y,18,color,3);
    for(let i=0;i<4;i++){
      const a=t+i*Math.PI/2;
      ring(c,x,y,24,'#fffde1',3,a,a+.75)
    }
    if(left){
      for(let i=0;i<left;i++)rect(c,x-7+i*9,y-7,5,14,color)
    }else{
      rect(c,x-7,y-2,14,11,color);ring(c,x,y-3,5,color,3,Math.PI,2*Math.PI)
    }
  }
  function worker(c,x,y,foreman,thrust){
    c.save();c.translate(x,y);
    if(thrust){
      halo(c,0,23,23,'#42ffffba');
      for(const d of [-10,10])line(c,d,9,d,21+thrust,'#a9fff8',3)
    }
    for(const d of [-1,1]){
      rect(c,d*5-3,6,6,13,'#121c2a');rect(c,d*10-2,-4,5,14,'#6b868d');
      line(c,d*6,-3,d*12,thrust?-12:6,'#ff9b42',5)
    }
    rect(c,-8,-4,16,16,'#e17427');rect(c,-8,4,16,3,'#ffe48d');
    disc(c,0,-11,9,'#121526');disc(c,0,-14,9,foreman?'#ffca38':'#dbe7e8');
    rect(c,-11,-14,22,3,foreman?'#ffac14':'#92adb9');rect(c,-6,-11,12,6,'#1a3543');
    rect(c,-4,-10,6,2,'#89ffff');c.restore()
  }
  function drawCables(c,{x,y,open}){
    c.save();c.globalAlpha=1-ease((open-.4)/.65);
    for(const u of [x-30,x+30]){
      line(c,u,-6,u,y-21,'#0b0b11',6);line(c,u-1,-6,u-1,y-21,'#a69475',1.5)
    }
    c.restore()
  }
  function drawPod(c,p,t,station){
    const {x,y,open,id}=p,chief=id===4,slide=ease(open/.31);
    const metal=c.createLinearGradient(x-56,0,x+56,0);
    ['#231d23','#ef9c3b','#56351d','#bc7427','#2d2531'].forEach((v,i)=>metal.addColorStop(i/4,v));
    c.save();c.globalAlpha=1-ease((open-.4)/.65);
    for(const d of [-1,1]){
      const u=x+d*30;
      rect(c,u-8,y-31,16,12,metal)
    }
    rect(c,x-49,y-20,98,91,'#090f15');rect(c,x-46,y-17,92,85,metal);
    rect(c,x-38,y-10,76,66,'#10151d');rect(c,x-34,y-7,68,60,'#733409');
    halo(c,x,y+27,49,'#ffad27ff');
    if(!open)worker(c,x,y+27,chief,0);
    for(const d of [-1,1]){
      const u=x+d*40*slide;
      rect(c,d<0?u-36:u,y-9,36,62,'#ffb53733');
      rect(c,u+d*3-2,y-9,4,63,'#38262b');
      line(c,u+d*13,y+49,u+d*32,y-5,'#ffffbb36',5);
      rect(c,u+d*41-4,y-14,8,76,metal)
    }
    for(let i=0;i<7;i++)line(c,x-37+i*11,y+65,x-30+i*11,y+57,'#241b18',5);
    if(!open){
      target(c,x,y,t,'#6bfff1',0);
      if(station||x<835&&x>305)label(c,x,y+91,chief?'FOREMAN':'CREW 0'+(id+1),'#fff2c2')
    }
    c.restore();
    if(open){
      const fly=ease((open-.11)/.94);
      worker(c,x-165*fly,y+27-465*fly,chief,6+4*Math.cos(t*25));
      if(station||x>260)label(c,x,y+91,'CREW CLEAR','#91ffbe')
    }
  }
  function hit(shots,x,y){
    const shot=shots.find(b=>!b.dead&&Math.abs(b.x-x)<=24+b.r&&Math.abs(b.y-y)<=23+b.r);
    if(!shot)return false;
    shot.dead=true;return true
  }
  function create(){
    let cargo,saved,active,jaw,age,early,fan,bolts,release,clock;
    function reset(post=false){
      cargo=[];saved=new Set(post?[0,1,2,3,4]:[]);active=jaw=false;
      age=release=clock=0;if(!post)early=0;fan=1.8;bolts=[2,2]
    }
    reset();
    function events(dt,t,post,gate,cue){
      const after=post>=0,now=after?post:t,at=n=>now>=n&&now-dt<n;
      for(const stamp of vineTimes[+after])if(at(stamp))gate();
      if(!after){
        pods.forEach(([stamp,y],id)=>{
          if(at(stamp))cargo.push({x:1016,y,id,open:0})
        });
        if(at(18))cue('KITE MILL','KEEP LOW WHEN THE LEGS LIFT',3);
        if(at(44))cue('BRIAR','CLEAR THE HOIST',2.7)
      }else if(at(29))cue('SPLITJAW','DRIVE IT INTO THE HARVESTER',3)
    }
    function begin(){
      active=true;age=0;cargo=[];early=saved.size;
      const queue=[0,1,2,3,4].filter(id=>!saved.has(id));
      const rows=[[245],[155,324],[135,265,390],[135,335,135,335],[135,335,135,335,235]][queue.length-1];
      queue.forEach((id,i)=>{
        const x=queue.length<=3?627+i%2*161:i===4?797:i<2?474:638;
        cargo.push({id,x,y:rows[i],open:0})
      })
    }
    function advance(dt,p,shots,sfx,burst){
      clock+=dt;
      if(active){
        age+=dt;p.x=Math.min(p.x,Math.max(299,898-age*695))
      }
      let freed=0;
      for(const box of cargo){
        if(box.open){box.open+=dt;continue}
        if(!active)box.x-=126*dt;
        if((!active||age>.42)&&hit(shots,box.x,box.y)){
          box.open=dt;saved.add(box.id);freed++;
          burst(box.x,box.y,'#72ffdd',19,107,true);
          sfx.voice(520,990,.19,'sine',.055)
        }
      }
      cargo=cargo.filter(box=>box.open?box.open<1.06:box.x>-70);
      if(active&&saved.size===5&&cargo.length===0){active=false;return -1}
      return freed
    }
    function startJaw(b){
      jaw=true;age=release=0;fan=1.85;b.phaseTransition=1;
      b.hp=b.max*.22;b.phaseGhost=null;b.phaseFlash=b.hitFlash=b.mawRecoil=0;
      b.laser=b.refractionLance=b.queuedAttack=null
    }
    function updateJaw(dt,p,b,shots,sfx,burst,fire){
      age+=dt;clock+=dt;b.clock+=dt;
      p.x=Math.min(p.x,Math.max(435,900-age*720));
      b.x+=(690-b.x)*Math.min(1,dt*7);b.y+=(240-b.y)*Math.min(1,dt*7);
      if(release){
        release+=dt;
        if(release>=.8){jaw=false;return true}
        return false
      }
      if(age>=fan){
        const aim=Math.atan2(p.y-205,p.x-572);
        for(const d of [-.34,-.17,0,.17,.34])fire(572,205,aim+d,202,5);
        fan+=2.15
      }
      if(age>.56)hinges.forEach(([x,y],i)=>{
        if(!bolts[i]||!hit(shots,x,y))return;
        bolts[i]--;burst(x,y,'#ffbf6c',bolts[i]?10:30,191,true);
        if(bolts[i])sfx.impact();else sfx.enemyBreak(false)
      });
      if(!bolts.some(Boolean)){release=dt;sfx.phase();p.inv=Math.max(p.inv,1.1)}
      return false
    }
    function route(t,post){
      if(active)return saved.size===5?'HOIST CLEAR':'SHOOT THE LOCKS · '+saved.size+'/5 FREE';
      if(post>=0)return 'ESCORT THE CREW · SPLITJAW IN '+Math.max(0,Math.ceil(36-post))+'s';
      return 'SHOOT CYAN LOCKS · '+saved.size+'/5 FREE'
    }
    function draw(c,calm,clear){
      if(!cargo.length)return;
      c.save();
      if(active&&!clear)rect(c,0,0,960,540,'#02091958');
      for(const p of cargo)drawCables(c,p);
      for(const p of cargo){
        drawPod(c,p,calm?0:clock,active);
        if(!active&&!p.open&&p.x>0&&p.x<370){
          rect(c,Math.max(8,p.x-40),p.y+48,80,5,'#191220');
          rect(c,Math.max(8,p.x-40),p.y+48,80*p.x/370,5,'#ffbf67')
        }
      }
      if(active&&saved.size<5)label(c,564,78,'SHOOT THE CYAN LOCKS  /  '+saved.size+' OF 5 FREE','#80fff8');
      c.restore()
    }
    function drawJaw(c,image,calm){
      if(!jaw||!image?.naturalWidth)return false;
      const time=calm?0:clock;
      const zoom=ease(age/.56),fall=ease(release/.8),s=224+126*zoom;
      // Pull the two pieces of the native phase-two sprite apart at the seam.
      const w=image.naturalWidth/2,h=image.naturalHeight/2,x=682-s/2,y=242-s/2;
      c.save();
      for(const d of [-1,1]){
        const u=817+d*32,v=140+d*39;
        line(c,u,v,u+140,-10,'#10161d',16);line(c,u,v,u+140,-10,'#a4afa0',8);
        line(c,u,v,u+140,-10,'#384447',3)
      }
      c.drawImage(image,0,h,w,h*.5,x,y,s,s*.5);
      const move=zoom*34+fall*157;
      c.save();c.translate(757,246+move);c.rotate(fall*-.55+(bolts.includes(0)?-.09:0));c.translate(-757,-246);
      c.drawImage(image,0,h*1.5,w,h*.5,x,242,s,s*.5);
      c.restore();
      if(!release){
        for(let i=0;i<2;i++){
          const [hx,hy]=hinges[i];
          if(!bolts[i])continue;
          line(c,hx,hy,hx+30,235,'#130f12',15);line(c,hx,hy,hx+30,235,'#d49755',7);
          line(c,hx-108,hy,hx-25,hy,'#ffeea8ac',2);
          target(c,hx,hy,time,'#ffdc65',bolts[i])
        }
        label(c,661,73,'BREAK BOTH JAW HINGES','#ffdf7c');
        const warn=sat(1-(fan-age)/.7);
        if(warn)halo(c,572,205,71*warn,'#ff6327ee')
      }
      c.restore();return true
    }
    return {reset,events,advance,begin,startJaw,updateJaw,draw,drawJaw,route,
      checkpoint(){return active?early:saved.size===5?early:saved.size},
      restore(count,post){
        early=count;
        if(!post)saved=new Set(Array.from({length:count},(_,i)=>i))
      },
      get cargo(){return cargo},get early(){return early},get saved(){return saved.size},
      get active(){return active},get jaw(){return jaw},
      get objective(){return release?'JAW FREE':'SHOOT THE YELLOW HINGES  /  '+bolts.filter(n=>!n).length+' OF 2'}}
  }
  function film(load){
    const pods=load('open-wide/vesper.png'),harvester=load('open-wide/orchard.png'),nine=load('open-wide/attack.png');
    const entry=[
      [0,'DOCK FOREMAN  /  POD 05','Pilot! You planning to shoot that crane?'],
      [2.3,'KIRA  /  PEREGRINE','That was the idea.','kira'],
      [4.65,'DOCK FOREMAN  /  POD 05','I’m hanging from it. Shoot the locks!']
    ];
    const ambush=[
      [0,'DOCK FOREMAN  /  HARVESTER 07','Everybody off the belt!'],
      [1.65,'KIRA  /  PEREGRINE','You know how to drive that thing?','kira'],
      [3.52,'DOCK FOREMAN  /  HARVESTER 07','I built it.']
    ];
    const ending=[
      [0,'DOCK FOREMAN  /  HARVESTER 07','I’ve got its head.'],
      [1.85,'DOCK FOREMAN  /  HARVESTER 07','Hit the switch!'],
      [2.45,'KIRA  /  PEREGRINE','Teeth on the roof!','kira'],
      [4.65,'DR. SEN  /  RESEARCH','There’s a shorter route into Nine. Through the mouth.'],
      [7.75,'KIRA  /  PEREGRINE','You’ve measured it, haven’t you?','kira'],
      [10.05,'DR. SEN  /  RESEARCH','Twice.']
    ];
    function draw(c,mode,t,clock,calm,{plate,glow,sparks}){
      c.save();
      if(mode==='entry'){
        const z=calm?1:1+.83*ease(t/4.65);
        plate(c,pods,1,466*(1-z),368*(1-z),1400*z,560*z);
        glow(c,424,395,66,'#ffb937',calm?.4:.48+.21*Math.cos(clock*7))
      }else if(mode==='ambush'||t<=1.85){
        const z=calm?1:1+.27*ease(t/3.8);
        plate(c,harvester,0,851*(1-z),296*(1-z),1400*z,560*z);
        glow(c,337,101,281,'#b3ffff',calm?.16:.19+.16*Math.cos(clock*4));
        if(mode==='ending')glow(c,794,355,180,'#ff721d',calm?.35:.36+.22*Math.cos(clock*7))
      }else if(t<4.65){
        const strike=t-1.85,z=calm?1:1+.28*(1-ease(strike/1.5));
        plate(c,harvester,1,435*(1-z),241*(1-z),1400*z,560*z);
        if(!calm){
          sparks(c,strike,441,255,190,true);sparks(c,clock,0,0,72,false);
          glow(c,435,255,378,'#ff8629',sat(1-strike*2))
        }
      }else{
        const z=calm?1:1+1.42*ease((t-4.65)/6.5);
        plate(c,nine,1,1185*(1-z),258*(1-z),1400*z,560*z);
        glow(c,1170,220,142,'#ffa839',.24)
      }
      c.restore()
    }
    return {entry,ambush,ending,art:{},draw,sheets:mode=>mode==='entry'?[pods]:mode==='ambush'?[harvester]:[harvester,nine]}
  }
  root.StarfighterOrchard={create,film,calls}
})(window);
