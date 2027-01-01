/* Pelagic Trench. All live effects use the normal combat palette.
   The illustrated aftermath is loaded only by the storyboard player. */
(function(root){
  'use strict';
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const v=sat(x);return v*v*(3-2*v)};
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,who,line,on,after=0){
    const [name,art,at]=crew[who];
    return {name,art,at,line,on,after,voice:'PT.'+id,text:true}
  }
  const calls=[
    call(1,'kira','I’ve got bubbles. Where’s my train?','start'),
    call(2,'mara','Below you. Punch a hole in those mines!','shelf',6),
    call(3,'sen','No light down here. Watch the sonar.','drop',2),
    call(4,'kira','That big return is moving against the current.','drop',11),
    call(5,'mara','Hound. Shake it before it finds the calf.','drop',21),
    call(6,'kira','I see the Ambassador’s bridge. The car went straight through it.','bridge',4),
    call(7,'sen','Something’s cutting its way in from the other side.','bridge',14),
    call(8,'mara','Razorgill’s got the car!','arrival'),
    call(9,'sen','Line up its lance with the latch. Dodge when it locks.','worn'),
    call(10,'kira','Calf’s clear. Let’s take those blades off.','third')
  ];
  const runs=[
    [[.7,3],[6.4,4],[12.5,4],[20,4],[26.7,5],[33.6,4],[39.2,5]],
    [[2,0],[8,0],[13.7,0],[20.6,0],[27.5,0]]
  ];
  function events(dt,t,post,spawn,cue){
    const after=post>=0,clock=after?post:t;
    for(const [at,count] of runs[+after])if(clock>=at&&clock-dt<at)spawn(count);
    if(!after&&clock>=18&&clock-dt<18)cue('THE LONG DROP','SONAR PULSE  /  SHOOT THE MINES',3);
    if(!after&&clock>=43&&clock-dt<43)cue('HOUND','BREAK THROUGH TO THE WRECK',3);
    if(after&&clock>=28&&clock-dt<28)cue('CONTACT  /  RAZORGILL','GET THE CALF OUT',3)
  }
  function route(t,post){
    if(post>=0)return 'BULKHEADS · RAZORGILL IN '+Math.max(0,Math.ceil(36-post))+'s';
    return t<18?'SHOOT THROUGH THE MINES':'SONAR · HOUND IN '+Math.max(0,Math.ceil(48-t))+'s'
  }
  function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(c,x,y,w,h,color,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()
  }
  function line(c,x,y,xx,yy,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()
  }
  function ring(c,x,y,r,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
  }
  // Keep the wave's origin fixed. The following fish take the same turn a
  // fraction later, with the outside flank cutting behind the lead swimmer.
  function fly(e,m,dt,aiming,scale,bridge){
    const slot=e.formationIndex,solo=slot==null,heavy=e.type==='turret';
    const held=m.brake=(m.brake||0)+((aiming?1:0)-(m.brake||0))*(1-Math.exp(-dt*9));
    const t=m.clock+=dt*scale*(1-.52*held),p=m.phase;
    const enter=ease(t/.8),beat=t*(heavy?1.24:bridge?2.16:1.83)+(solo?p:-slot*.53);
    const wave=Math.sin(beat),turn=ease((t-1.2)/2.1)-ease((t-3.95)/2.15);
    const spread=solo?0:(slot%2?1:-1)*turn*(bridge?56:41);
    const lift=wave*(heavy?14:solo?44:28)+spread+(heavy?0:9*Math.sin(beat*1.62+p));
    const thrust=enter*((heavy?8:solo?21:13)*Math.cos(beat)+4*Math.sin(beat*2));
    e.x+=thrust-(m.thrust||0)+dt*(e.speed*held*.21-7);m.thrust=thrust;
    const y=m.originY+enter*lift;
    e.y=y<80?80+32*Math.tanh((y-80)/32):y>460?460+32*Math.tanh((y-460)/32):y
  }
  // The fins drive the stroke, then a wave travels down three articulated
  // tail sections. Match the angle of the caudal fin to the last joint.
  function swimPose(row,p,m,bank,charge,kick){
    const jaw=row%2,breath=m*Math.sin(p),parts=[{x:0,y:0,a:0,h:1+.04*breath+.08*charge}];
    for(let i=1;i<=2;i++){
      const s=i===1?-1:1,f=m*Math.sin(p-.44+.25*s);
      parts[i]={x:-2,y:s*(jaw?7.6:4.8),a:s*(f*(jaw?.18:.23)-.15*charge)+.35*bank,
        h:1+.18*f+.42*bank*s+.13*charge};
      parts[i+2]={x:-9+kick,y:s*(jaw?4:3),a:-s*(.13+.13*breath+.46*charge),h:1}
    }
    let x=9,y=0,a=0;
    for(let j=0;j<3;j++){
      a+=m*((.23+.04*j)*Math.sin(p-.9*j)-.56*bank)*(1-.53*charge);
      parts[j+5]={x,y,a,h:1};
      x+=6*Math.cos(a);y+=6*Math.sin(a)
    }
    return {row,parts,scale:jaw?.99:.88,light:.31+.11*breath+.57*charge}
  }
  // Complementary seams follow the Hound's long fins and tail, or the
  // Razorgill's hooked blades. Work in the local coordinates of the last pose.
  function fracture(mini){
    const cx=mini?0:-10,cy=mini?0:7;
    const edge=mini?[[-26,-7],[-14,-25],[23,-18],[42,0],[23,18],[-14,25],[-26,7]]:
      [[-32,-1],[-31,-23],[-6,-34],[19,-24],[43,-13],[49,10],[25,25],[0,33],[-29,22]];
    const tips=mini?[[-140,-17],[-56,-116],[112,-95],[142,0],[112,95],[-56,116],[-140,17]]:
      [[-194,-4],[-173,-119],[-30,-155],[111,-149],[188,-59],[191,53],[122,135],[4,166],[-163,131]];
    const radii=mini?[46,36,49,49,36,46,55]:[55,55,57,68,87,68,56,55,52];
    const cuts=tips.map(([x,y],i)=>{
      const [u,v]=edge[i],path=[];
      for(let k=0;k<=44;k++){
        const a=k/44,chip=Math.sin(a*Math.PI)*(1.8*Math.sin(k*5.1+i)+.94*Math.cos(k*3));
        const bow=mini?3:8;
        const offset=chip+bow*Math.sin(a*5.1)*Math.sin(Math.PI*a);
        path.push([cx+u+(x-u)*a-y*offset/150,cy+v+(y-v)*a+x*offset/150])
      }
      return path
    });
    const core=[];
    const pieces=cuts.map((cut,i)=>{
      const j=(i+1)%cuts.length;
      const a=Math.atan2(edge[i][1],edge[i][0]),b=j?Math.atan2(edge[j][1],edge[j][0]):Math.PI*2+Math.atan2(edge[0][1],edge[0][0]);
      const arc=[];
      for(let k=0;k<=10;k++){
        const u=k/10,r=(mini?16:22)+1.4*Math.sin(Math.PI*u)*Math.sin(3*k+i);
        arc.push([cx+r*Math.cos(a+(b-a)*u),cy+r*Math.sin(a+(b-a)*u)])
      }
      core.push(...arc);
      const nx=Math.cos((a+b)/2),ny=Math.sin((a+b)/2),s=mini?0:78;
      const path=arc.slice().reverse().concat(cut,cuts[j].slice().reverse());
      return {path,px:cx+radii[i]*nx,py:cy+radii[i]*ny,ax:arc[5][0],ay:arc[5][1],
        delay:mini?[.05,.11,.162,.215,.084,.027,.25][i]:.025+((i*2+1)%9)*.039,
        vx:nx*(mini?132:155)-ny*s,vy:ny*(mini?116:137)+nx*s,
        spin:mini?(i%2?-1:1)*(1.44+i*.39):2.7+i%3*.85}
    });
    pieces.push({path:core,px:cx,py:cy,ax:cx,ay:cy,delay:mini?.35:.44,vx:-52,vy:16,spin:-3});
    return pieces
  }
  function panelPose(p,age,blast,travel){
    const t=Math.max(0,age-p.delay),u=travel(t),v=travel(age-blast);
    const drift=(1-Math.exp(-1.58*(u*.32+v*.68)))/1.58;
    const angle=p.spin*(.38*u+.62*v);
    return {x:p.px+p.vx*drift-18*drift*drift,y:p.py+p.vy*drift+86*drift*drift,
      angle,width:Math.sqrt(1-.77*Math.sin(angle*1.47)**2)}
  }
  function vent(c,x,y,t,size,calm){
    if(t<=0||t>.94||calm)return;
    c.save();c.translate(x,y);
    c.globalAlpha*=1-ease(t/.9);
    if(t<.34)ring(c,0,0,size*(1-Math.exp(-6*t)),'#98faff77',1.7*(1-t/.34));
    const count=size>60?32:12;
    for(let i=0;i<count;i++){
      const u=t-i%5*.029;if(u<=0)continue;
      const a=i*2.39996,d=size*(.22+.1*(i%6))*(1-Math.exp(-4*u));
      const bx=Math.cos(a)*d-19*u+Math.sin(u*12+i)*u*4,by=Math.sin(a)*d-u*u*(72+i%7*13);
      const r=(.89+i%4*.57)*(1+.42*u);
      ring(c,bx,by,r,'#92dbee9c',.76);oval(c,bx-r*.36,by-r*.43,r*.31,r*.22,'#e2ffffc4')
    }
    c.restore()
  }
  const steel=['#061020','#365169','#9ac4cc','#364852','#101322','#030a13'];
  const brass=['#171429','#97603c','#ffe9ac','#966047','#4d2b28','#110f1a'];
  function metal(c,x,y,w,h,colors,vertical=false){
    const g=c.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    rect(c,x,y,w,h,g)
  }
  function halo(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(c,x-r,y-r,r*2,r*2,g)
  }
  function rivet(c,x,y,r){
    oval(c,x,y,r,r,'#060d17');ring(c,x,y,r*.67,'#a68769',r*.32);
    oval(c,x-r*.24,y-r*.48,r*.3,r*.17,'#ffefd9')
  }
  function cache(w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2;
    const c=canvas.getContext('2d');c.scale(2,2);draw(c);return canvas
  }
  // The amber shutters and pressure doors share components with the cage.
  let bulkhead,charge,housing;
  function gate(c,length){
    if(!bulkhead)bulkhead=cache(58,544,b=>{
      metal(b,1,0,56,544,steel);
      metal(b,9,0,40,544,['#060d19','#153447','#327381','#0c1b30','#040919']);
      for(let i=0;i<9;i++){
        const y=21+61*i;
        metal(b,11,y,36,59,steel,true);
        metal(b,13,y+3,32,50,['#162434','#255367','#142030']);
        oval(b,29,y+28,12,16,'#071420');
        ring(b,29,y+28,10,'#a27b5b',2.1);
        for(let j=-2;j<=2;j++)metal(b,22+Math.abs(j),y+26+j*4,14-2*Math.abs(j),3,steel,true);
        for(const x of [6,52]){
          metal(b,x-5,y+4,10,30,brass);
          for(let k=0;k<3;k++)metal(b,x-5,y+39+5*k,10,4,steel,true);
          rivet(b,x,y+10,3.2);rivet(b,x,y+26,3.2)
        }
      }
      metal(b,0,0,58,21,steel,true);rect(b,3,1,52,6,'#041223');
      rect(b,6,2,46,3,'#80ffe4');
      for(let x=6;x<50;x+=9)line(b,x,16,x+4,9,'#f4b747',4)
    });
    c.drawImage(bulkhead,-29,0,58,544);halo(c,0,1,36,'#32ffd75e');
    for(let y=45;y<length;y+=61)rect(c,-4,y,8,1.8,'#69f7f5')
  }
  function mine(c,h,calm){
    if(!charge)charge=cache(80,80,b=>{
      b.translate(40,40);
      const g=b.createRadialGradient(-9,-12,0,0,0,32);
      ['#d0f3ed','#4b697e','#203749','#070c17'].forEach((col,i)=>g.addColorStop(i/3,col));
      oval(b,0,0,27,27,g);
      for(let i=0;i<8;i++){
        b.rotate(Math.PI/4);
        metal(b,-3,-39,6,16,brass);metal(b,-6,-33,12,8,steel);
        metal(b,-7,-27,14,10,steel,true);rivet(b,0,-22,3.6)
      }
      oval(b,0,0,18,18,'#020d16');ring(b,0,0,16.5,'#9aacb5',1.7);
      ring(b,0,0,12.4,'#7c5039',3)
    });
    c.save();c.translate(h.x,h.y);c.rotate(h.rot);c.scale(h.r/40,h.r/40);
    c.drawImage(charge,-40,-40,80,80);
    const pulse=calm?0:Math.sin(5*h.phase);
    const col=h.hp<2?'#ff7555':h.color;
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);rect(c,-2,-39,4,5,col)}
    ring(c,0,0,14.7,col,1.8);oval(c,0,0,8+pulse,8+pulse,col);
    halo(c,0,0,30+pulse*6,col+'a0');
    oval(c,-2,-3,4,3,'#fffde9',-.5);c.restore()
  }
  let calfArt;
  function calf(c,x,y,s,t,swimmer=calfArt){
    c.save();c.translate(x,y);c.scale(s,Math.abs(s));
    if(swimmer?.complete&&swimmer.naturalWidth){
      c.rotate(Math.sin(t*4)*.052);
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      const w=swimmer.naturalWidth/112,h=swimmer.naturalHeight;
      // Hold the head and pectoral girdle steady. Each joint is registered
      // to the preceding vertebra, with the fluke trailing the power stroke.
      c.drawImage(swimmer,0,0,64*w,h,-54,-28,64,56);
      let px=10,py=4;
      for(let k=0;k<12;k++){
        const u=(k+.5)/12,angle=.3*u*Math.sin(t*6.8-3.6*u);
        c.save();c.translate(px,py);c.rotate(angle);
        const seam=.28+u*.47;
        c.drawImage(swimmer,(64+k*4-seam)*w,0,(4+seam)*w,h,-seam,-32,4+seam,56);
        c.restore();px+=4*Math.cos(angle);py+=4*Math.sin(angle)
      }
      c.restore();return
    }
    const wag=Math.sin(t*6)*7;
    for(const i of [-1,1])oval(c,54,4+wag+7*i,15,6,'#6285c8',i*.67);
    line(c,14,2,50,4+wag,'#18274c',12);
    const skin=c.createLinearGradient(0,-23,0,22);
    ['#78deff','#333a85','#14132a','#6397c2'].forEach((v,i)=>skin.addColorStop(i/3,v));
    oval(c,0,0,37,23,skin);oval(c,17,17,18,7,'#4f65a6',.5+wag*.035);
    for(let i=0;i<5;i++)oval(c,1+6*i,-14+i*2,1.7,1.7,'#79faff');
    oval(c,-17,-3,10,11,'#070a18');oval(c,-17,-3,7,8,'#ffab35');
    oval(c,-19,-4,5,6,'#130c26');oval(c,-21,-7,2,2,'white');c.restore()
  }
  function buildCage(c){
    c.translate(132,68);
    // Leave a real opening beneath the removable pressure hatch.
    metal(c,-124,41,248,21,steel,true);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      metal(c,90,-57,35,114,brass);
      metal(c,112,-65,15,129,steel);
      for(const y of [-62,-39,20,44]){
        metal(c,108,y,22,16,brass,true);
        rivet(c,119,y+7,4)
      }
      metal(c,86,-55,21,110,steel);
      rect(c,91,-41,11,82,'#020a15');
      for(let j=0;j<7;j++)rect(c,94,-37+j*11,5,7,j===0?'#ffa85d':'#80fbfa');
      for(const y of [-54,44])rivet(c,96,y+5,5);
      c.restore()
    }
    metal(c,-87,42,174,15,brass,true);
    rect(c,-76,45,152,9,'#171822');
    for(let j=0;j<13;j++)line(c,-74+j*12,53,-69+j*12,46,'#fbbe49',5);
    for(const x of [-116,-95,95,116])rivet(c,x,51,4)
  }
  function hatch(c){
    metal(c,-92,-10,184,29,steel,true);
    metal(c,-87,-8,174,21,brass,true);
    for(let i=0;i<14;i++){
      const x=-81+i*12;
      rect(c,x,-4,7,13,'#120f21');rect(c,x+1,-2,4,9,'#514141')
    }
    for(const x of [-87,-62,62,87]){
      metal(c,x-5,-11,10,30,steel);rivet(c,x,3,4)
    }
  }
  function tank(c,t,out,free=false){
    c.save();c.translate(565+out*52,264+out*199);c.rotate(out*.31);
    metal(c,-98,-55,196,100,['#448c9f','#063953','#021d3b','#0c5268','#268490'],true);
    if(free){
      const venting=c.createLinearGradient(0,-60,0,16);
      venting.addColorStop(0,'#93fff887');venting.addColorStop(1,'#04587700');
      rect(c,-86,-55,172,80,venting)
    }
    for(let i=0;i<22;i++){
      const y=40-(t*23+i*19)%90;
      ring(c,Math.sin(i*74)*84,y,1+i%3,'#99faff70',.77)
    }
    if(!free)calf(c,0,Math.sin(t*4)*3,1.29,t);
    for(const x of [-56,74]){
      line(c,x,-52,x-26,41,'#b0ffff23',13);line(c,x+9,-52,x-17,41,'#c1ffff58',1)
    }
    if(!housing)housing=cache(264,136,buildCage);
    c.drawImage(housing,-132,-68,264,136);
    if(!free){c.translate(-3,-74);hatch(c)}
    c.restore()
  }
  // Linked jaws retract towards the blade roots. Sample the same spine
  // for the pressure hose and the collars so neither can slide off.
  function grapple(c,b,sign,t,pull){
    const x=b.x-45,y=b.y+sign*34;
    const endX=688+(x-688)*pull,endY=264+sign*39+(y-264-sign*39)*pull;
    const dx=endX-x,dy=endY-y;
    const curl=(16+4*Math.sin(t*4+sign))*(1-pull)*sign;
    const n=Math.max(2,Math.ceil(Math.hypot(dx,dy)/10));
    const point=u=>[x+dx*u+10*Math.sin(u*Math.PI)*(1-pull),y+dy*u+curl*Math.sin(u*Math.PI)];
    c.save();c.globalAlpha*=1-ease((pull-.66)/.34);c.lineCap='round';
    c.beginPath();for(let j=0;j<=n;j++)c.lineTo(...point(j/n));
    for(const [col,w] of [['#020815',14],['#356776',10],['#0d222f',6],['#28d5d2',2]]){
      c.strokeStyle=col;c.lineWidth=w;c.stroke()
    }
    for(let j=0;j<n;j++){
      const [u,v]=point(j/n),[a,d]=point((j+1)/n);
      c.save();c.translate(u,v);c.rotate(Math.atan2(d-v,a-u));
      metal(c,-3,-8,7,16,steel,true);rect(c,-1,-4,2,7,'#50e3eb');c.restore()
    }
    c.translate(endX,endY);c.scale(1,sign);c.rotate(pull*.94);
    for(const s of [-1,1]){
      c.save();c.rotate(s*pull*.47);
      c.beginPath();c.moveTo(3,0);c.quadraticCurveTo(-3,s*23,-33,s*14);
      c.quadraticCurveTo(-16,s*12,-7,0);c.fillStyle='#295062';c.fill();
      c.lineWidth=1.6;c.strokeStyle='#8eeaf0';c.stroke();c.restore()
    }
    rivet(c,0,0,10);oval(c,0,0,3,3,'#83ffff');c.restore()
  }
  function lock(c,x,y,progress,color){
    c.save();c.translate(x,y);
    halo(c,0,0,48,color+'59');
    oval(c,0,0,28,28,'#071424');ring(c,0,0,25,color,2.6);
    ring(c,0,0,20,'#495e70',3);
    for(let i=0;i<3;i++){
      const u=(i-1)*11;
      rect(c,u-4,-9,8,18,'#020910');rect(c,u-3,-8,6,16,i<progress?'#495967':'#ffe080')
    }
    for(let j=0;j<8;j++){c.rotate(Math.PI/4);rect(c,-2,-27,4,5,'#cce4ec')}
    c.restore()
  }
  const latchX=562,latchY=190,track=2.65,fireAt=3.6,beamEnd=4.02;
  function create(){
    let active,age,cycle,aim,method,progress,escape,attempts,hit;
    function reset(){active=hit=false;age=cycle=progress=escape=attempts=0;method='';aim=270}
    reset();
    function start(b){
      reset();active=true;b.phaseTransition=1;b.phaseGhost=null;b.phaseFlash=b.riftWarp=b.hitFlash=0;
      b.hp=b.max*.5;b.riftRecoil=0
    }
    const aligned=()=>Math.abs(aim-latchY)<=26;
    function objective(){
      if(method)return escape<.65?'HATCH OPEN':'CALF CLEAR';
      if(cycle>=fireAt)return 'LANCE FIRING  /  STAY CLEAR';
      if(cycle>=track)return aligned()?'LOCKED  /  DODGE NOW!':'OFF TARGET  /  DODGE!';
      return 'ALIGN LANCE WITH LATCH  /  CANNON HITS  '+progress+' OF 3'
    }
    function update(dt,p,shots,b,sfx,burst,hurt){
      age+=dt;b.clock+=dt;
      p.x=Math.min(p.x,Math.max(340,890-age*680));
      if(!method){
        cycle+=dt;
        if(cycle<track)aim=p.y;
        if(cycle>=track&&cycle-dt<track)sfx.voice(710,1040,.2,'sine',.055);
        if(cycle>=fireAt&&cycle-dt<fireAt){
          sfx.laser();attempts++;
          if(aligned())method='LANCE'
        }
        if(!method&&age>.52){
          for(const shot of shots){
            if(shot.dead||Math.abs(shot.x-latchX)>26+shot.r||Math.abs(shot.y-latchY)>26+shot.r)continue;
            shot.dead=true;burst(latchX,latchY,'#ffda6e',9,96);sfx.impact();
            if(++progress>=3)method='CANNON';
            break
          }
        }
        if(method){burst(latchX,latchY,'#78faff',38,226,true);sfx.enemyBreak(false)}
      }else if(cycle>=fireAt)cycle+=dt;
      if(cycle>=fireAt&&cycle<beamEnd&&!hit&&Math.abs(p.y-aim)<21){
        hit=true;hurt(1,{kind:'beam'})
      }
      if(!method&&cycle>=4.5){cycle=0;aim=p.y;hit=false}
      b.x+=(813-b.x)*(1-Math.exp(-dt*6));
      b.y+=(Math.max(126,Math.min(402,aim))-b.y)*(1-Math.exp(-dt*7));
      if(method){
        escape+=dt;
        if(escape>=1.45){active=false;return true}
      }
      return false
    }
    function draw(c,b,calm){
      if(!active||!b)return;
      c.save();
      const out=ease((escape-.2)/1.25),t=calm?0:age;
      const locked=cycle>=track,live=cycle>=fireAt&&cycle<beamEnd;
      const color=locked?'#ff8064':aligned()?'#52fff0':'#ffcf60';
      const pull=method?ease(escape/.48):1-ease(age/.45);
      c.globalAlpha=ease(age/.32)*(1-out);tank(c,t,out,!!method);c.globalAlpha=1;
      if(pull<1)for(const d of [-1,1])grapple(c,b,d,t,pull);
      if(method){
        // Wait below the live lance. Rise through the hatch as the car sinks,
        // bank left only after the tail clears the port, then follow the lamp.
        const rise=ease((escape-.34)/.54),swim=ease((escape-.65)/.82);
        const x=565-349*swim,y=264-114*rise+85*swim+3*Math.sin(t*4);
        c.save();c.globalAlpha=1-ease((escape-.2)/.55);
        const drift=1-Math.exp(-2.6*escape);
        c.translate(latchX+154*drift,latchY-190*drift);c.rotate(calm?0:drift*2.7);
        hatch(c);c.restore();
        vent(c,latchX,latchY,escape,83,calm);
        if(!calm)vent(c,x+40,y,escape-.67,41,false);
        c.save();c.globalAlpha=1-ease((escape-1.17)/.28);
        c.translate(x,y);if(!calm)c.rotate(.49*Math.sin(Math.PI*rise)-.3*Math.sin(Math.PI*swim));
        calf(c,0,0,1.29-.4*swim,t);c.restore()
      }else{
        lock(c,latchX,latchY,progress,color);
        const title=live?'LANCE FIRING':locked?'DODGE NOW':aligned()?'HOLD FOR LOCK':'ALIGN OR FIRE';
        rect(c,466,97,192,36,'#031321f5');rect(c,466,130,192*sat(cycle/(locked?fireAt:track)),3,color);
        c.font='700 15px Oxanium, sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(title,562,120)
      }
      if(live||(!method&&cycle<fireAt)){
        const x=b.x-35;
        if(locked&&!live){
          const d=aim<270?1:-1;
          for(const ax of [98,184,270]){
            line(c,ax-11,aim+d*36,ax,aim+d*48,'#88ffff',4);
            line(c,ax+11,aim+d*36,ax,aim+d*48,'#88ffff',4)
          }
          rect(c,465,132,194,6,'#0a1725');
          rect(c,467,133,190*sat((fireAt-cycle)/(fireAt-track)),4,color)
        }
        if(live){
          const power=calm?1:.9+.1*Math.sin(cycle*58);
          line(c,0,aim,x,aim,'#ff563b49',42);line(c,0,aim,x,aim,'#ff5431ac',28*power);
          line(c,0,aim,x,aim,'#ff9c51',17*power);line(c,0,aim,x,aim,'#fffada',9);
          line(c,x,aim,b.x,b.y,'#fffcd0',11);halo(c,x,aim,62,'#ffdf8bc9')
        }
        const y=live?aim:b.y;
        oval(c,x,y,9,9,'#f0ffff');ring(c,x,y,12+13*sat(cycle/fireAt),color,3)
      }
      c.restore()
    }
    return {start,reset,update,draw,fly,swimPose,fracture,panelPose,vent,mine,gate,get objective(){return objective()},get active(){return active},
      get method(){return method},get attempts(){return attempts},get locked(){return cycle>=track}}
  }
  const entry=[
    [0,'KIRA   /   PEREGRINE','Mara, how deep can this thing go?','kira'],
    [2.15,'MARA   /   CARRIER NINE','You mean the train?','mara'],
    [4.65,'KIRA   /   PEREGRINE','I mean my ship.','kira']
  ];
  const ending=[
    [0,'MARA   /   CARRIER NINE','Blade coming back!','mara'],
    [1.32,'KIRA   /   PEREGRINE','Right through the gills.','kira'],
    [2.7,'DR. SEN   /   RESEARCH','The calf’s chasing the docking lamp.'],
    [4.75,'KIRA   /   PEREGRINE','Hey, little one. Over here.','kira'],
    [5.35,'DR. SEN   /   RESEARCH','It follows the last light it sees.'],
    [7.8,'KIRA   /   PEREGRINE','Mara, what lights have you got?','kira'],
    [9.7,'MARA   /   CARRIER NINE','Tomatoes. Hold on.','mara'],
    [11.65,'MARA   /   GROW DECK','Get out of my fuse box!','mara'],
    [12.5,'MARA   /   GROW DECK','Lights on.','mara'],
    [14.1,'DR. SEN   /   RESEARCH','Nine’s backing up! There’s the collar.'],
    [16.45,'KIRA   /   PEREGRINE','I can cut that thing off. Open wide.','kira'],
    [18.9,'KIRA   /   PEREGRINE','I meant the big one.','kira']
  ];
  function film(load,fighter){
    calfArt=load('open-wide/calf.png');
    const panel=load('open-wide/pelagic.png'),sea=load('../levels/level-03-pelagic-trench.png'),nine=load('open-wide/attack.png');
    const art={mara:load('kite.png')};
    function draw(c,final,t,time,calm,{glow,plate,sparks}){
      const clock=calm?0:time;
      function shot(n,zoom,x,y){
        const h=panel.naturalHeight/3,z=calm?1:zoom;
        c.translate(x,y);c.scale(z,z);c.translate(-x,-y);
        c.drawImage(panel,0,h*n+2,panel.naturalWidth,h-4,0,0,1400,560)
      }
      function bubbles(){
        if(calm)return;
        for(let i=0;i<58;i++){
          const x=(i*493)%1400+Math.sin(i+clock*3)*7,y=575-(i*107+clock*(40+i%8*13))%590;
          ring(c,x,y,1+i%6,'#bffbff5e',1)
        }
      }
      c.save();
      if(!final||t>=2.7&&t<9.7){
        c.drawImage(sea,0,-80,1400,788);
        rect(c,0,0,1400,560,'#010e20a0');
        const moving=calm?1:ease(t/4.65);
        if(!final){
          c.save();c.translate(898,109+moving*271);c.rotate(.28);c.scale(1.73,1.73);c.translate(-565,-264);
          tank(c,clock,0);c.restore()
        }else{
          const out=ease((t-2.7)/1.98),back=ease((t-4.75)/2.27);
          const lamp=calm?.6:.65+.35*Math.cos(clock*6);
          glow(c,1208,271,202,'#ffa333',lamp*(1-back));
          oval(c,1208,271,14,14,'#fff4c3');
          ring(c,1208,271,23,'#ffcf77',5);
          const x=431+605*(out-back);
          calf(c,x,335+Math.sin(clock*3)*12+42*Math.sin(out*3.14),t<=4.75?-2.5:2.5,clock);
          if(t>4.75)glow(c,441,223,230,'#69eeff',lamp)
        }
        c.save();c.translate(final?280:190+moving*180,final?223:115+moving*105);c.rotate(final?0:.31);
        c.scale(2.85,2.85);fighter(c,0,0,clock,calm);glow(c,-50,0,55,'#39ddff',.68);c.restore();bubbles()
      }else if(t<2.7){
        shot(0,1+.26*(1-ease(t/1.82)),865,245);
        glow(c,870,222,236,'#a5ffff',calm?.16:sat(1-t*1.5));
        if(!calm)sparks(c,t,858,227,137,true);
        bubbles()
      }else if(t<12.5){
        shot(1,1+.36*ease((t-9.7)/2),923,193);
        if(!calm)sparks(c,clock%1,1230,172,36,true);
        glow(c,896,158,144,'#fff7cb',ease((t-11.65)/.85))
      }else if(t<18.35){
        const retreat=calm?1:ease((t-12.5)/5);
        plate(c,nine,1,-155*(1-retreat),-38,1560,624);
        glow(c,1110+retreat*155,60,336,'#ff859e',calm?.33:.49+.21*Math.cos(clock*5));
        glow(c,217,255,586,'#a3efff',.85*sat(1-Math.abs(t-15.7)*2))
      }else{
        shot(2,1+.36*ease((t-18.35)/2.4),448,345);bubbles();
        glow(c,1191,237,94,'#ffad38',.42)
      }
      c.restore()
    }
    return {art,draw,entry,ending,sheets:final=>final?[panel,sea,nine]:[sea]}
  }
  root.StarfighterPelagic={create,calls,events,route,film,calf}
})(window);
