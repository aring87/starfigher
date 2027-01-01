/* Wrong Way Home / 02. Shattered Meridian story and preview routes.
   The original formation spawner interprets vertical coordinates on a 720-unit grid. */
(function(root){
  'use strict';
  const wave=(at,kind,y,count,flip=false)=>({at,kind,y,count,flip});
  const wreck=(at,pattern)=>({at,kind:'wreck',pattern});
  const cue=(at,kicker,text)=>({at,kind:'cue',kicker,text});
  const pursuit=[
    wave(.1,'cross',350,6),wave(2.7,'sine',505,5,true),wave(5.2,'guard',204),
    cue(7.2,'01   /   FLIGHT DECK','PUNCH THROUGH THE WRECKAGE'),wreck(7.3,'center'),
    wave(8.6,'escort',352,6),wave(12,'pincer',0,6),wave(15.2,'cross',310,7),
    cue(18.7,'02   /   SURGERY','SCRAPPER IS SEALING THE DECK'),wave(19,'guard',515),
    wave(21.7,'sine',170,6),wreck(25,'high'),wave(26.4,'cross',212,5),
    wave(29,'escort',456,6),wave(32,'pincer',0,8),wreck(34.7,'low'),
    wave(36,'guard',480),wave(38.6,'cross',415,8),wave(41.8,'sine',256,5),
    cue(44,'SCRAPPER   /   INTERCEPT','BREAK THE THREE LIT CORES')
  ];
  const chase=[
    cue(.1,'03   /   THE FOUNDRY','HULL REPAIRED   /   CHASE REDLASH'),
    wave(.3,'pincer',0,6),wave(3,'cross',390,7),wreck(5.6,'center'),
    wave(7.2,'escort',325,7),wave(10,'guard',175),wave(12.6,'hook',0,7),
    wave(15.7,'cross',340,8),wreck(18.2,'high'),wave(19.6,'guard',203),
    wave(22.7,'pincer',0,8),wave(25.6,'escort',415,7),wreck(28,'center'),
    wave(29.4,'cross',345,7),wave(31.9,'hook',0,5),
    cue(32.6,'BLAST DOOR   /   09','REDLASH IS ON THE OTHER SIDE')
  ];
  function call(id,speaker,line,on,after=0){
    const sen=speaker==='sen',mara=speaker==='mara';
    return {text:true,voice:'SM.'+id,name:sen?'DR. SEN  //  RESEARCH':mara?'MARA  //  CARRIER NINE':'KIRA  //  PEREGRINE',
      art:sen?'sen':mara?'mara':'visor',at:sen?[1005,212]:mara?[595,749]:[777,232],line,on,after}
  }
  const calls=[
    call(1,'mara','I lost the brakes. How’s your end?','start'),
    call(2,'kira','I found three decks of missing warships.','fleet',4),
    call(3,'sen','The gate opens at sunrise. They’ll take Kite to the slaughterhouses.','carrier',5.5),
    call(4,'kira','Then we steal the key.','carrier',11.2),
    call(5,'sen','That glint in its chest? A spare lens for Nine’s collar.','feeding',5.5),
    call(6,'mara','See the yellow stripes? I can cycle that blast door.','feeding',16),
    call(7,'kira','Wait for the arm.','worn'),
    call(8,'sen','Easy on the lens. We only get one.','third')
  ];
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const t=sat(x);return t*t*(3-2*t)};
  // Integrate the change in thrust offset. Tractor holds, knockback and
  // slow motion can all displace the hull without snapping it back on release.
  function fly(e,dt){
    const t=e.deckTime=(e.deckTime||0)+dt,slot=e.phase-t;
    const entry=ease(t/.72),razor=e.swarm===2;
    let dy=0,dx=0,thrust=9;
    switch(e.role){
      case 'pincerTop':case 'pincerBottom':{
        const sign=e.role==='pincerTop'?1:-1;
        const dive=ease((t-.35-slot*.45)/5.1);
        dy=sign*((304-slot*91)*dive-33*ease((t-5.6)/2.7));
        // Stagger the crossings so the rear pair stays readable in the turn.
        thrust=3;dx=(slot-.6)*70-sign*7-20*Math.sin(dive*Math.PI);break
      }
      case 'anchor':
        dy=15*Math.sin(t*1.22)+6*Math.sin(t*2.1);
        dx=-12*Math.sin(t*1.41);break;
      case 'lancer':{
        // Peel off either side of the carrier, then cut back across its bow.
        const flank=slot<.8?-1:1;
        dy=flank*(31*Math.sin(t*1.64)-58*ease((t-1.8)/2.1));
        dx=21*Math.sin(t*2.03+slot);break
      }
      case 'command':
        dy=42*Math.sin(1.42*t+slot*.46);
        dx=11*Math.sin(t*1.74);break;
      case 'cross':
        dy=26*Math.sin(t*2.13+slot*.86);
        dx=14*Math.sin(t*2.05+slot*.44);break;
      case 'escort':
        dy=33*Math.sin(t*1.91+slot);
        dx=14*Math.cos(t*1.64+slot);break;
      case 'sine':
        dy=34*Math.sin(2.25*t+slot*.62);
        dx=12*Math.cos(2.25*t+slot*.62);break;
      case 'hook':{
        const side=e.originY<270?1:-1,turn=ease((t-.22-slot*.36)/3.1);
        dy=side*(176*turn-113*ease((t-3.6)/2.45));
        thrust=4;dx=20*Math.sin(turn*2*Math.PI);break
      }
    }
    if(razor){dy+=9*Math.sin(t*3.3+slot);dx-=thrust*Math.sin(t*3.3+slot)}
    dx*=entry;
    e.x+=dx-(e.deckThrust||0);e.deckThrust=dx;
    const y=e.originY+dy*entry;
    e.y=y<80?80+34*Math.tanh((y-80)/34):y>460?460+34*Math.tanh((y-460)/34):y
  }
  function halo(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function ring(c,x,y,r,color,width=2){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
  }
  function title(c,x,y,txt,col){
    c.save();c.font='700 13px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(txt).width+28;
    c.fillStyle='#030915ef';c.fillRect(x-w/2,y-14,w,28);c.fillStyle=col;c.fillRect(x-w/2,y+13,w,2);
    c.fillText(txt,x,y+1);c.restore()
  }
  function steel(c,x,y,w,h,colors,vertical=false){
    const g=c.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    c.fillStyle=g;c.fillRect(x,y,w,h)
  }
  function disk(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()
  }
  const chrome=['#141724','#536378','#c3d3d8','#5d6979','#232839','#080d16'];
  const plate=['#909fae','#445164','#252c40','#151a2a','#080a15'];
  // Cache both jaws at 2x. The plated ram moves independently of its sleeve.
  const rams=[];
  function ram(dir){
    const k=dir>0?0:1;
    if(rams[k])return rams[k];
    const layer=document.createElement('canvas');layer.width=264;layer.height=620;
    const c=layer.getContext('2d');c.scale(2,2);c.translate(66,310);
    steel(c,-58,-308,116,301,['#0c0d16','#313346','#101018','#26283a','#080a15']);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      steel(c,33,-306,19,276,['#070a15','#080913','#394459']);
      steel(c,37,-306,10,276,chrome);
      steel(c,52,-306,8,287,chrome);
      for(let j=0;j<5;j++){
        const y=-36-j*58;
        steel(c,35,y-36,14,32,plate);
        for(let n=0;n<4;n++)steel(c,34,y-9-n*7,16,4,chrome,true);
        steel(c,51,y-26,10,21,plate,true);
        c.fillStyle='#0b0f18';c.fillRect(53,y-22,6,10);
        c.fillStyle='#f7a44e';c.fillRect(55,y-21,2,7)
      }
      c.restore()
    }
    for(let j=0;j<5;j++){
      const y=-32-j*56;
      c.fillStyle='#080c19';c.fillRect(-34,y-54,68,54);
      steel(c,-32,y-53,64,49,plate,true);
      steel(c,-29,y-49,58,39,['#13192a','#505566','#252a3b','#555c67','#131725']);
      steel(c,-23,y-46,46,34,['#090b16','#262939','#101623'],true);
      if(j===2){
        c.save();c.translate(0,y-28);c.scale(1,dir);c.font='900 23px monospace';c.textAlign='center';
        c.fillStyle='#b9b7af';c.fillText('09',0,7);c.restore()
      }else{
        for(let n=0;n<5;n++)steel(c,-18,y-43+n*6,36,5,['#060815','#101220','#434857'],true)
      }
      for(const side of [-1,1])for(const q of [9,47]){
        disk(c,side*28,y-q,2.6,'#111523');disk(c,side*28,y-q-.5,1.3,'#99a1ae')
      }
    }
    steel(c,-63,-35,126,35,plate,true);
    steel(c,-61,-30,122,26,chrome);
    c.fillStyle='#0e1019';c.fillRect(-56,-27,112,20);
    for(let i=-55;i<=35;i+=18){
      c.fillStyle='#e99c32';c.beginPath();c.moveTo(i,-26);c.lineTo(i+10,-26);
      c.lineTo(i+20,-8);c.lineTo(i+10,-8);c.fill()
    }
    for(let i=0;i<220;i++){
      c.fillStyle=i%3?'#08091555':'#ffebcb55';
      c.fillRect(110*((i*71.31)%1)-55,-26+(i*7.63)%18,1+i%4,.7)
    }
    steel(c,-60,-6,120,6,chrome,true);
    rams[k]=layer;return layer
  }
  function jaw(c,x,y,dir,pulse){
    c.save();c.translate(x,y);c.scale(1,dir);
    c.drawImage(ram(dir),-66,-310,132,310);
    for(const side of [-1,1]){
      halo(c,side*56,-17,16,'#ff750065');
      disk(c,side*56,-17,2.6,pulse>.5?'#ffefaa':'#ff902d')
    }
    c.restore()
  }
  function target(c,x,y,on,present,pulse){
    const col=on?'#76fffa':'#ffb337';
    c.save();c.translate(x,y);
    if(present)halo(c,0,0,48,col+'66');
    disk(c,0,0,26,'#070a15');ring(c,0,0,24,'#637184',2.5);
    ring(c,0,0,20,'#2a3349',5);ring(c,0,0,15,'#131a27',3);
    for(let n=0;n<8;n++){
      c.rotate(Math.PI/4);
      c.fillStyle=present?col:'#42475a';c.fillRect(-4,-24,8,3);
      if(present){
        c.fillStyle='#8693a5';c.fillRect(-1,-19,2,3)
      }
    }
    if(present){
      c.setLineDash([15,8]);ring(c,0,0,29+pulse*2,col);c.setLineDash([]);
      if(on){
        ring(c,0,0,12,col);
        c.fillStyle=col;c.fillRect(-7,-1,14,2);c.fillRect(-1,-7,2,14)
      }else{
        c.beginPath();
        for(let i=0;i<=6;i++)c.lineTo(14*Math.cos(i*Math.PI/3),14*Math.sin(i*Math.PI/3));
        c.fillStyle='#b76521';c.fill();c.strokeStyle=col;c.stroke();
        disk(c,0,0,8,'#1b1722');ring(c,0,0,6,col,3);disk(c,-1,-1,3,'#fffabc')
      }
    }else{
      disk(c,0,0,12,'#070813');ring(c,0,0,11,'#472e2b');
      halo(c,-5,4,9,'#fd652d8a')
    }
    c.restore()
  }
  function lensArt(c,x,y,clock){
    c.save();c.translate(x,y);
    halo(c,0,0,89,'#19daff99');ring(c,0,0,31,'#0b1220',10);ring(c,0,0,34,'#d0eafd');
    ring(c,0,0,27,'#97b7c6',4);ring(c,0,0,22,'#45efff');
    const g=c.createRadialGradient(-7,-10,0,0,0,22);
    ['#f7fffe','#79e3ff','#194ac5','#04182e'].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.beginPath();c.arc(0,0,21,0,7);c.fill();
    c.rotate(clock*.64);c.setLineDash([7,11]);ring(c,0,0,31,'#ffcb68',4);
    c.setLineDash([26,12]);ring(c,0,0,48,'#78faff',1.5);c.restore()
  }
  function create({W,H}){
    const x=560,mid=H/2;
    let active,bolts,age,cycle,closing,attempts,lens;
    function reset(){active=false;bolts=[true,true];age=0;cycle=0;closing=0;attempts=0;lens=null}
    reset();
    const armed=()=>!bolts.some(Boolean);
    const live=()=>armed()&&cycle>=.85&&cycle<3.05&&!closing;
    function start(){reset();active=true}
    function update(dt,p,shots,b,sfx,burst,blood){
      age+=dt;p.inv=Math.max(p.inv,.35);p.x=Math.min(p.x,Math.max(423,p.x-610*dt));
      const settle=1-Math.exp(-dt*8);
      b.x+=(765-b.x)*settle;b.y+=(mid-b.y)*settle;
      if(closing){
        const before=closing;
        closing+=dt;
        if(before<.26&&closing>=.26){
          sfx.enemyBreak(true);
          for(const side of [-1,1]){
            burst(x+side*57,mid,'#ffbe64',12,182,true);
            blood?.(x+side*62,mid,1.2,{x:side*44,y:0},side===1?0:Math.PI)
          }
        }
        if(closing>.69){active=false;return true}
        return false
      }
      if(armed()){
        cycle+=dt;
        if(cycle>=3.75){cycle-=3.75;attempts++}
      }
      if(age<.46)return false;
      for(const shot of shots){
        if(shot.dead||Math.abs(shot.x-x)>25+shot.r)continue;
        const i=shot.y<mid?0:1,y=armed()?mid:i?396:144;
        if(!armed()&&!bolts[i]||Math.abs(shot.y-y)>25+shot.r)continue;
        shot.dead=true;
        if(armed()){
          if(!live()){sfx.impact();continue}
          closing=dt;attempts++;sfx.impact();
          burst(x,y,'#82ffff',24,185,true);break
        }
        bolts[i]=false;sfx.impact();burst(x,y,'#ffca61',18,155,true)
      }
      return false
    }
    function drawDoor(c,calm,paintArm){
      const pulse=calm?0:.5+.5*Math.sin(age*8);
      const impact=Math.max(0,closing-.26),rebound=calm?0:Math.sin(impact*36)*Math.exp(-impact*15);
      const gap=6+72*(1-ease((closing-.035)/.225))+8*rebound+(calm?0:202*(1-ease(age/.43)));
      c.save();c.globalAlpha=ease(age/.33);
      if(armed()){
        const reach=closing?1:ease(Math.min(cycle/.85,(3.75-cycle)/.7));
        const bend=calm?0:22*Math.sin(age*4)*(1-ease(closing/.26));
        const strain=calm?0:7*Math.sin(cycle*5)*reach+rebound*19;
        if(reach>0)paintArm(c,{now:age,reach:{mode:closing?'hold':'go',u:reach,hp:1,max:1,
          bend:1,tilt:strain*.009,grippedAt:age-impact,x0:716,y0:mid,cx:556,cy:mid+bend,
          x1:396+strain*.7,y1:mid+strain,flash:impact>0&&impact<.12?1:0}},calm)
      }
      jaw(c,x,mid-gap,1,pulse);jaw(c,x,mid+gap,-1,pulse);
      bolts.forEach((present,i)=>target(c,x,mid+(i?1:-1)*(gap+48),false,present,pulse));
      if(!armed()){
        title(c,310,mid,'SHOOT THE '+(bolts.every(Boolean)?'TWO BOLTS':'LAST BOLT'),'#ffcc78')
      }else if(!closing){
        if(live()){
          target(c,x,mid,true,true,pulse);title(c,x,mid-51,'FIRE','#76fffa');
          c.fillStyle='#64ffef';c.fillRect(x-46,mid+47,92*sat((3.05-cycle)/2.2),4)
        }else{
          title(c,x,mid-50,'LINE UP  /  HOLD FIRE','#ffbc55');
          const ready=cycle<.85?cycle/.85:0;
          c.fillStyle='#0a1725';c.fillRect(x-47,mid+45,94,8);
          c.fillStyle='#ffc15a';c.fillRect(x-45,mid+47,90*ready,4)
        }
      }else{
        if(impact>0){
          halo(c,x,mid,calm?40:47+106*Math.exp(-impact*9),'#fff5c7aa');
          title(c,x,mid-100,'LOCKED','#82fff3')
        }
      }
      c.restore()
    }
    function dropLens(x0,y0){
      lens={x:Math.min(W-95,x0),y:Math.min(H-114,Math.max(114,y0)),vx:-172,vy:-54,t:0,got:false}
    }
    function recover(dt,p){
      lens.t+=dt;
      if(lens.got)return false;
      const dx=p.x-lens.x,dy=p.y-lens.y,d=Math.hypot(dx,dy);
      if(d<55){lens.got=true;lens.collected=lens.t;return true}
      const pull=d<168||lens.t>4.5,k=1-Math.exp(-dt*(pull?9:3.2));
      lens.vx+=((pull?490*dx/d:-Math.min(54,Math.max(0,lens.x-180)*.85))-lens.vx)*k;
      lens.vy+=((pull?490*dy/d:7*Math.sin(lens.t*2))-lens.vy)*k;
      lens.x+=lens.vx*dt;lens.y+=lens.vy*dt;
      return false
    }
    function draw(c,calm,paintArm){
      if(active)drawDoor(c,calm,paintArm);
      if(!lens)return;
      if(lens.got){
        const f=ease((lens.t-lens.collected)/.36);
        if(f<1&&!calm){
          c.save();c.globalAlpha=1-f;halo(c,lens.x,lens.y,70,'#81fcffb5');
          ring(c,lens.x,lens.y,19+54*f,'#81fcff',2);c.restore()
        }
        title(c,W/2,mid,'COLLAR LENS   /   CINDER RAIL','#76ffff');return
      }
      c.save();c.translate(lens.x,lens.y);
      const size=calm?1:.42+.58*ease(lens.t/.42);
      c.scale(size,size);lensArt(c,0,0,calm?0:lens.t);
      c.globalAlpha=ease((lens.t-.22)/.25);
      title(c,0,-70,'RECOVER LENS','#84ffff');c.restore()
    }
    function route(deck,t,post){
      if(deck===0)return '01 / FLIGHT DECK';
      if(deck===1)return '02 / SURGERY · SCRAPPER IN '+Math.ceil(Math.max(0,48-t))+'s';
      return '03 / FOUNDRY · REDLASH IN '+Math.ceil(Math.max(0,36-post))+'s'
    }
    return {reset,start,fly,update,draw,dropLens,recover,route,get active(){return active},get attempts(){return attempts},
      get lens(){return lens},get objective(){return !armed()?(bolts.every(Boolean)?'SHOOT BOTH YELLOW BOLTS':bolts[0]?'UPPER BOLT LEFT':'LOWER BOLT LEFT'):closing?'DOOR LOCKED':live()?'FIRE AT THE CYAN LOCK':'WAIT FOR THE ARM TO CROSS'}}
  }
  root.StarfighterMeridian={create,calls,pursuit,chase}
})(window);

