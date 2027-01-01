/* Cinder Rail / the last glass train. The mission clock drives both targets
   and their telegraphs. All illustrated material stays in the film player. */
(function(root){
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u)};
  const speakers={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]]
  };
  function call(id,key,line,on,after=0){
    const [name,art,at]=speakers[key];
    return {name,art,at,line,on,after,voice:'CR.'+id,text:true}
  }
  const calls=[
    call(1,'sen','The lens tag just pinged. Last car.','start'),
    call(2,'kira','That train’s headed straight for the coast.','trains',10),
    call(3,'mara','I count four boarders on the roof.','glassworks',4),
    call(4,'kira','How hot’s the glass?','glassworks',12),
    call(5,'sen','Hot enough. Drop a ladle on them.','glassworks',16),
    call(6,'mara','Kira, check the weight on that last car.','furnace',6),
    call(7,'kira','It just shifted. All by itself.','furnace',12),
    call(8,'sen','Spindle’s got the car in its claws. Break the crown.','arrival'),
    call(9,'mara','The bridge is out. Get clear!','third')
  ];
  const schedules=[
    [[.8,'gate'],[5.9,'gate'],[11.4,'gate'],[19.1,'ladle'],[27,'ladle'],[32,'ladle'],[38.8,'ladle']],
    [[4.8,'gate'],[10.6,'gate'],[16.6,'gate'],[23,'gate'],[28.4,'gate']]
  ];
  // The line banks around the train. Ease off the engines while winding up
  // a shot, then recover thrust without a one-frame jump in bank or speed.
  function fly(e,m,dt,aiming,scale,furnace){
    const brake=m.brake=(m.brake||0)+((aiming?1:0)-(m.brake||0))*(1-Math.exp(-dt*10));
    const t=m.clock+=dt*scale*(1-.66*brake),p=m.phase;
    const slot=e.formationIndex,wing=e.type==='wing',heavy=e.type==='turret';
    const entry=ease(t/.77);
    let lift,thrust;
    if(slot!=null){
      const beat=t*(furnace?2.16:1.78)-slot*.44,side=slot%2?-1:1;
      const sweep=ease((t-1.35)/1.45)-ease((t-3.1)/2.05);
      lift=31*Math.sin(beat)+side*(furnace?63:43)*sweep;
      thrust=14*Math.cos(beat)+side*7*sweep
    }else if(heavy){
      lift=16*Math.sin(t*1.37+p);thrust=9*Math.cos(1.56*t+p)
    }else{
      const beat=t*(wing?2.6:1.54)+p;
      lift=(wing?31:49)*Math.sin(beat)+12*Math.sin(beat*1.91);
      thrust=19*Math.cos(beat)+6*Math.sin(2*beat)
    }
    if(e.swarm===2)lift+=12*Math.sin(3.4*t+p);
    thrust*=entry;
    e.x+=thrust-(m.thrust||0)+dt*(brake*e.speed*.16-10);
    m.thrust=thrust;
    const y=m.originY+entry*lift;
    e.y=y<65?65+15*Math.tanh((y-65)/15):y>475?475+15*Math.tanh((y-475)/15):y
  }
  function bar(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
  function disc(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
  function stroke(c,points,color,width){
    c.beginPath();for(const pt of points)c.lineTo(...pt);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function glow(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    bar(c,x-r,y-r,2*r,2*r,g)
  }
  function label(c,x,y,copy,color){
    c.font='700 13px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(copy).width+24;
    bar(c,x-w/2,y-14,w,28,'#050b18f7');bar(c,x-w/2,y+13,w,2,color);
    c.fillStyle=color;c.fillText(copy,x,y)
  }
  const brass=['#251927','#a15d36','#ffd685','#986149','#472e2b','#130f19'];
  const iron=['#131420','#647484','#acb2ae','#494b57','#202432','#090c19'];
  function metal(c,x,y,w,h,palette,vertical=false){
    const g=c.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
    palette.forEach((color,i)=>g.addColorStop(i/(palette.length-1),color));
    bar(c,x,y,w,h,g)
  }
  function pin(c,x,y,r){
    disc(c,x,y,r,'#100f1a');disc(c,x,y-.4,r*.75,'#886355');
    disc(c,x,y-.6,r*.42,'#37212b');disc(c,x-r*.31,y-r*.52,r*.17,'#ffe8b7')
  }
  function stripe(c,x,y,w){
    bar(c,x,y,w,9,'#181920');
    for(let i=x+1;i<=x+w-15;i+=15){
      c.fillStyle='#e89c31';c.beginPath();c.moveTo(i,y+8);c.lineTo(i+5,y+1);
      c.lineTo(i+12,y+1);c.lineTo(i+7,y+8);c.fill()
    }
  }
  function cache(w,h,paint){
    const layer=document.createElement('canvas');layer.width=2*w;layer.height=2*h;
    const c=layer.getContext('2d');c.scale(2,2);paint(c);return layer
  }
  let piston,carriage,bucket;
  function gate(c,length){
    if(!piston)piston=cache(58,544,b=>{
      metal(b,1,1,56,543,iron);
      metal(b,6,1,46,543,['#211a28','#895742','#25192a','#161421','#3a201c']);
      for(let j=0;j<10;j++){
        const y=17+j*56;
        metal(b,9,y,40,53,iron,true);metal(b,11,y+3,36,46,brass);
        bar(b,15,y+6,28,37,'#11131c');
        for(let i=0;i<6;i++)metal(b,17,y+7+i*6,24,5,['#536172','#23202b','#0c0e19'],true);
        for(const x of [6,52]){
          metal(b,x-5,y+3,10,26,brass);pin(b,x,y+9,3);pin(b,x,y+22,3);
          metal(b,x-4,y+31,8,7,iron,true)
        }
      }
      metal(b,0,0,58,21,iron,true);stripe(b,3,9,52);
      bar(b,4,1,50,6,'#080f19');bar(b,8,2,42,3,'#86ffe1')
    });
    c.drawImage(piston,-29,0,58,544);
    glow(c,0,3,29,'#31ffbf55');
    for(let i=32;i<length;i+=56)for(const s of [-1,1]){
      bar(c,s*21-1,i,2,7,'#ffc94d')
    }
  }
  function coach(c){
    metal(c,13,5,506,92,iron,true);
    for(let i=0;i<5;i++){
      const x=24+98*i;
      metal(c,x,9,89,67,brass);
      metal(c,x+5,11,79,63,['#0c1522','#285261','#0f2c3d','#4e9999','#152331'],true);
      for(let j=0;j<3;j++){
        const a=x+8+j*25;
        metal(c,a,15,22,53,['#0c161e','#235266','#479396','#286377','#163845','#090f19']);
        for(const y of [13,64])metal(c,a-1,y,24,6,iron,true);
        bar(c,a+5,22,2,39,'#96ffef73');
        bar(c,a+10,25,1,29,'#b7fffe4a');
        for(let n=0;n<7;n++)bar(c,a+14,27+n*4,n%3===0?5:3,1,'#a1ffff66')
      }
      for(const y of [20,54])metal(c,x+3,y,83,4,brass,true);
      for(const sx of [x,x+87]){
        metal(c,sx-4,7,8,72,iron);
        for(const yy of [12,34,58,72])pin(c,sx,yy,2.5)
      }
    }
    metal(c,2,0,528,10,iron,true);metal(c,6,73,520,13,brass,true);
    for(let j=0;j<9;j++){stripe(c,12+j*57,75,49);pin(c,64+j*57,79,3)}
    for(const x of [16,421])metal(c,x,88,95,12,iron,true);
    for(const x of [3,518]){
      metal(c,x,15,11,52,brass);
      for(let y=18;y<65;y+=10)metal(c,x-2,y,15,4,iron,true)
    }
    bar(c,240,22,52,38,'#131622');
    c.fillStyle='#ffe0a0';c.font='bold 26px monospace';c.textAlign='center';c.fillText('09',266,50)
  }
  function car(c,now,calm){
    c.save();c.translate(346,356);
    metal(c,-360,108,1000,17,iron,true);
    for(let i=-1;i<15;i++)bar(c,i*76-350-(calm?0:now*420%76),114,42,12,'#160f1c');
    bar(c,-360,107,1000,2,'#ffc77f');
    for(const x of [42,91,441,490]){
      c.save();c.translate(x,94);c.rotate(calm?0:now*29);
      disc(c,0,0,15,'#070815');disc(c,0,0,13,'#97674a');disc(c,0,0,11,'#252330');
      for(let j=0;j<6;j++){c.rotate(Math.PI/3);bar(c,3,-1.1,7,2.2,'#766252')}
      pin(c,0,0,6);c.restore()
    }
    if(!carriage)carriage=cache(532,101,coach);
    c.drawImage(carriage,0,0,532,101);
    if(!calm){
      const x=now*341%660-77;
      for(let i=0;i<5;i++){
        const d=73+i*98;
        if(Math.abs(d-x)<80)glow(c,d,38,58,'#a6fbff44')
      }
    }
    for(const x of [24,508]){disc(c,x,36,3,'#ffb859');glow(c,x,36,14,'#ff7d3bd6')}
    c.restore()
  }
  function foundryPot(c){
    metal(c,20,20,120,54,['#191223','#955336','#4a2423','#80452b','#160f1a']);
    for(let i=0;i<9;i++){
      const x=23+i*13;
      metal(c,x,22,10,51,['#1a1323','#724234','#412a2b','#251821']);
      bar(c,x+3,29,2,30,i%2?'#f36b25':'#ffac38')
    }
    for(const y of [23,55,70])metal(c,17,y,126,7,brass,true);
    for(const x of [19,46,108,135]){
      metal(c,x-3,14,12,64,iron);pin(c,x+3,28,4);pin(c,x+3,63,4)
    }
    metal(c,8,8,144,15,iron,true);stripe(c,31,12,98);
    bar(c,9,6,142,5,'#ff8625');bar(c,11,6,138,2,'#fff7a0');
    for(const x of [17,143])pin(c,x,42,10)
  }
  function pot(c,x,y,a,k){
    if(!bucket)bucket=cache(160,80,foundryPot);
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
    c.drawImage(bucket,-80,-40,160,80);glow(c,0,-32,91,'#ff831756');c.restore()
  }
  function runner(c,h,calm){
    const tilt=calm?0:.085*Math.sin(h.phase*7);
    c.save();c.translate(h.x,h.y);
    for(const x of [-14,14]){
      stroke(c,[[x,-29],[x,-8]],'#39212a',5);pin(c,x,-30,5)
    }
    metal(c,-23,-37,46,9,iron,true);
    pot(c,0,0,tilt,.4);glow(c,0,-14,36,'#ff6906b3');
    if(!calm)for(let i=0;i<10;i++){
      const u=(h.phase*2+i*.623)%1;
      disc(c,24+u*46,-12+u*u*31+4*Math.sin(i*5),2*(1-u),'#ffbe57')
    }
    c.restore()
  }
  function boarder(c,x,phase,fall,sheet){
    const down=ease(fall/.23),t=Math.max(0,fall);
    c.save();c.translate(x,340+down*9);
    // Opposite tripods bear the weight on alternate strides. Let the feet
    // fold under the body as the glass hardens around the carapace.
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const a=phase+(side>0?Math.PI:0)+j*2.75;
      const d=side*(17+j*7),foot=d+5*Math.cos(a)*(1-down);
      const knee=d*.72,ky=-10+3*Math.cos(a)+down*16;
      const path=[[side*7,1],[knee,ky],[foot*(1-.23*down),15-down*9-6*Math.max(0,Math.sin(a))*(1-down)]];
      stroke(c,path,'#090d19',5);stroke(c,path,down>.5?'#44737d':'#aa7457',2);
      pin(c,knee,ky,2.4)
    }
    c.scale(1,1-.46*down);c.rotate(Math.sin(phase)*.045);
    if(sheet?.ready){
      for(const id of [7,6,5,3,4,0]){
        const s=id%2?-1:1;
        c.save();
        if(id>=5)c.translate(8+(id-5)*5,0);
        if(id===3||id===4){c.translate(-9,s*3);c.rotate(s*(.13*Math.cos(phase)-.28))}
        c.drawImage(sheet,id*192,0,192,192,-32,-32,64,64);
        if(down){c.globalAlpha=down;c.drawImage(sheet,id*192,192,192,192,-32,-32,64,64)}
        c.restore()
      }
    }else{
      for(let j=0;j<3;j++)pin(c,j*10-11,0,11)
    }
    glow(c,-7,0,14,down>.4?'#6dfaff97':'#ff8317ce');
    if(t>0)glow(c,0,0,39,'#ffbe54b9');
    c.restore()
  }
  function outlet(t){
    const u=ease(t/.41),a=-u*1.4;
    return {a,x:605-70*Math.cos(a)+34*Math.sin(a),y:210+u*14-70*Math.sin(a)-34*Math.cos(a)}
  }
  function pour(c,t,calm,clear){
    if(t<.19)return;
    const pool=ease((t-.39)/.28);
    c.save();
    if(pool){
      const r=193*pool,center=554+46*pool;
      const g=c.createLinearGradient(0,320,0,358);
      g.addColorStop(0,'#ffa22c33');g.addColorStop(.52,'#ffc54f92');
      g.addColorStop(.88,'#ff7617');g.addColorStop(1,'#fff4a1');
      c.fillStyle=g;c.beginPath();c.ellipse(center,345,r,11+pool*5,0,0,Math.PI*2);c.fill();
      stroke(c,[[center-r,353],[center+r,353]],'#ffeca0',3);
      if(!clear)glow(c,600,337,164,'#ff942345')
    }
    // Each sample was emitted from the lip at a different time. Its flight
    // is ballistic, so the tail drains after the last glass leaves the cup.
    for(let i=-2;i<=2;i++){
      const paths=[];
      for(let j=0;j<=30;j++){
        const u=j*.013,at=t-u;
        if(at<.19||at>.59)continue;
        const p=outlet(at),velocity=(outlet(at+.003).y-p.y)/.003;
        const y=p.y+velocity*u+1260*u*u;
        paths.push([p.x+u*(43+32*i)+u*8*Math.sin(at*34+i),Math.min(350,y)]);
        if(y>=350)break
      }
      if(paths.length<2)continue;
      stroke(c,paths,'#ff6c159f',12);stroke(c,paths,i%2?'#ffaf22':'#fff5a0',4)
    }
    if(!calm&&!clear)for(let i=0;i<31;i++){
      const v=t-.42-(i%8)*.031;
      if(v<=0)continue;
      const y=348-v*(98+i*29%176)+625*v*v;
      if(y>352)continue;
      const x=561+v*(i%2?1:-1)*(90+(i*83)%352);
      disc(c,x,y,2.2*(1-v),'#ffdb75')
    }
    c.restore()
  }
  function crane(c,now,release,calm){
    const u=ease(release/.41),sway=calm?0:Math.sin(now*2.7)*.033;
    for(const side of [-1,1]){
      const x=605+side*65;
      metal(c,x-10,-2,20,80,iron);metal(c,x-13,41,26,30,brass);
      for(let i=0;i<5;i++)metal(c,x-10,i*8,20,4,iron,true);
      const a=-1.4*u+sway*(1-u);
      const px=605+side*63*Math.cos(a)-2*Math.sin(a);
      const py=210+14*u+side*63*Math.sin(a)+2*Math.cos(a);
      stroke(c,[[x,70],[605+side*8,130],[px,py]],'#0d101b',10);
      stroke(c,[[x,70],[605+side*8,130],[px,py]],'#7b7777',6);
      stroke(c,[[x-1,70],[604+side*8,130],[px-1,py]],'#ddba8b',1.5)
    }
    metal(c,507,61,196,24,iron,true);stripe(c,520,68,174);
    pin(c,540,71,12);pin(c,670,71,12);
    disc(c,605,132,17,'#12121d');pin(c,605,132,12);
    pot(c,605,210+u*14,-1.4*u+sway*(1-u),1)
  }
  const contact=i=>[.52,.43,.51,.594][i];
  const roofX=(i,cycle)=>485+i*82+485*(1-ease(cycle/1.8))-545*ease((cycle-4.35)/1.15)-7*Math.min(2.55,Math.max(0,cycle-1.8));
  // Neighbours use the same torn edge. The drill casing opens lengthwise,
  // whereas the crown's blades peel off in firing order around the iris.
  function fracture(mini,omega=0){
    const panels=[];
    function edge(x,y,X,Y){
      const n=Math.ceil(Math.hypot(X-x,Y-y)/2.1),points=[];
      for(let i=0;i<=n;i++){
        const z=i/n,j=i&&i<n?(Math.sin(i*2.3+x)+Math.cos(i*.71+y)*1.3)/n:0;
        points.push([x+(X-x)*z-(Y-y)*j,y+(Y-y)*z+(X-x)*j])
      }
      return points
    }
    const back=path=>path.slice().reverse();
    if(mini){
      const xs=[-132,-25,17,132];
      const widths=[9,15,18,12],rows=xs.map((x,i)=>[-100,-widths[i],widths[i],100]);
      for(let i=0;i<3;i++)for(const j of [0,2,1]){
        const a=xs[i],b=xs[i+1],lo=rows[i],hi=rows[i+1],s=j-1;
        const path=[...edge(a,lo[j],b,hi[j]),...edge(b,hi[j],b,hi[j+1]),
          ...back(edge(a,lo[j+1],b,hi[j+1])),...back(edge(a,lo[j],a,lo[j+1]))];
        const px=[-46,-3,43][i],py=s*29;
        panels.push({path,px,py,ax:px*.68,ay:s*14,delay:s?.025+i*.058+(s>0?.04:0):.21+i*.063,
          vx:(i-1)*(s?74:128)-9,vy:s?s*(86+14*i):[9,-14,21][i],spin:s?s*(i-1.35)*2.9:[-1.2,2.2,1.87][i],shaft:!s})
      }
    }else{
      const rim=a=>[-42+20*Math.cos(a),21*Math.sin(a)];
      const angles=[-Math.PI,-1.74,-1.01,-.48,-.05,.44,.98,1.8];
      const cuts=angles.map((a,i)=>{
        const c=Math.cos(a),s=Math.sin(a),u=-42+c*58,v=s*58+(i%2?5:-5);
        return edge(...rim(a),u,v).concat(edge(u,v,-42+c*228,s*228))
      });
      const iris=[];
      angles.forEach((a,i)=>{
        const next=(i+1)%8,b=angles[i+1]??Math.PI,angle=(a+b)/2;
        const c=Math.cos(angle),s=Math.sin(angle),arm=58+32*c;
        const arc=Array.from({length:13},(_,j)=>rim(a+(b-a)*j/12));
        iris.push(...arc);
        panels.push({path:cuts[i].concat(back(cuts[next]),back(arc)),
          px:-42+arm*c,py:arm*s,ax:rim(angle)[0],ay:rim(angle)[1],
          delay:.035+.046*((i+2)%8),vx:c*127-s*60,vy:s*119+c*54,spin:1.7+(i%3)*.86})
      });
      panels.push({path:iris,px:-42,py:0,ax:-42,ay:0,delay:.4,vx:-95,vy:8,spin:-4.9,iris:true})
    }
    if(!mini)for(const panel of panels)panel.omega=omega;
    return panels
  }
  function panelPose(p,age,blast,travel){
    const t=Math.max(0,age-p.delay),u=travel(t),pulse=travel(age-blast);
    const drift=.26*u+.74*pulse;
    const roll=1-Math.exp(-t*5.8);
    // Keep the angular momentum of the turning crown through the first
    // few ticks of breakup. The blast then gives each petal its own spin.
    const turn=(p.omega||0)*(1-Math.exp(-age*4))/4;
    const co=Math.cos(turn),si=Math.sin(turn);
    const angle=turn+p.spin*(.4*u+.6*pulse);
    const yaw=p.shaft?roll*4.8:drift*p.spin*1.6;
    return {x:p.px*co-p.py*si+p.vx*drift,y:p.px*si+p.py*co+p.vy*drift+56*drift*drift,angle,
      width:Math.sqrt(1-.72*Math.sin(yaw)**2)}
  }
  // The shell and its hardware share one continuous response to each shot.
  // Integrate the angular rate so a phase change cannot reset the bearings.
  function stepCrown(e,dt){
    const filter=(prior,goal,rate)=>goal+((prior||0)-goal)*Math.exp(-dt*rate);
    e.crownTime=e.phase===2?(e.crownTime||0)+dt:0;
    e.crownKick=filter(e.crownKick,e.helixRecoil||0,24);
    e.crownOpen=filter(e.crownOpen,e.weakOpen?1:0,16);
    const rate=.47-1.55*ease(e.crownTime/.82);
    e.spindleSpeed=rate*(1+.42*e.crownKick);
    e.spindleAngle=(e.spindleAngle||0)+e.spindleSpeed*dt
  }
  function press(e,d,calm,root={dx:0,dy:0}){
    const age=Math.max(0,e.clock-(e.lastShotClock??-2));
    const live=!calm&&e.intro<=0;
    // The ram loads first. The shoe follows it, then stays closed briefly
    // while the cylinder absorbs recoil. The same tip is the shot origin.
    const pressure=live?Math.max(ease(1-e.cool/.49),1-ease((age-.04)/.44)):0;
    const bite=live?Math.max(ease(1-e.cool/.32),1-ease((age-.11)/.36)):0;
    const kick=live?Math.sin(Math.PI*ease(age/.31)):0;
    const wave=calm?0:Math.sin(2.85*e.clock+d*.32);
    const x=-26-10*pressure+4*kick,y=d*(46+2*wave-7*pressure);
    const angle=d*(.028+.053*bite-.074*kick+.035*wave);
    const shoe=.74+.34*bite-.18*kick;
    const reach=45+22*Math.cos(shoe)-10*Math.sin(shoe);
    const height=1+22*Math.sin(shoe)+10*Math.cos(shoe);
    const dx=root.dx+x-reach*Math.cos(angle)+d*height*Math.sin(angle);
    const dy=root.dy+y-reach*Math.sin(angle)-d*height*Math.cos(angle);
    return {pressure,wave,x,y,angle,shoe,dx,dy}
  }
  function machinery(c,sheet,e,nodes,front,calm,root,motion,shell){
    const mini=e.kind==='mini',time=calm?0:e.clock,cell=sheet.naturalWidth/4;
    function part(id,x,y,angle,sx=1,sy=sx){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
      c.drawImage(sheet,id%4*cell,Math.floor(id/4)*cell,cell,cell,-14,-48,96,96);
      c.restore()
    }
    function failure(index){
      const node=nodes[index];
      return node?.destroyed||node?.detached?Math.max(0,e.clock-(node.hitTime??-1)):0
    }
    function loose(age,x,y,side,draw){
      if(age>.68)return;
      c.save();
      if(age>0){
        c.globalAlpha*=1-ease((age-.18)/.5);
        if(!calm){
          const dt=(1-Math.exp(-2.6*age))/2.6;
          c.translate(x-104*dt,y+side*138*dt+191*age*age);
          c.rotate(-side*4.1*dt);c.translate(-x,-y)
        }
      }
      draw();c.restore()
    }
    c.save();c.imageSmoothingEnabled=true;
    if(mini){
      // The sheet's sixteen frames have different origins. Register the
      // entire linkage to the tracked shaft, just like the native hull.
      c.translate(root.dx,root.dy);
      for(const d of [-1,1]){
        const jaw=press(e,d,calm),damage=failure(d<0?0:2);
        const {x,y,angle,wave,pressure,shoe}=jaw;
        if(!front){
          const stack=.41+.026*wave+.085*pressure;
          const u=27+59*Math.cos(stack),v=d*(26+59*Math.sin(stack));
          part(2,27,d*26,d*stack,.98,-d*.98);
          if(!calm)for(let j=0;j<5;j++){
            const z=(time*2.38+j/5)%1;
            c.save();c.globalAlpha*=1-z;
            disc(c,u+z*23,v+d*z*(11+5*Math.sin(j+time*3)),1.05-z,'#ffb043');c.restore()
          }
          glow(c,u,v,12+pressure*7,'#ff691778')
        }else{
          const recoil=ease(damage/.29);
          if(recoil<1){
            const dx=x-13,dy=y-32*d;
            c.save();c.globalAlpha*=1-recoil;
            // The sleeve stays rigid. Slide the rod under it and let the
            // moving jaw cover its far end, without stretching the rivets.
            c.translate(13,32*d);c.rotate(Math.atan2(dy,dx));c.scale(1,-d);
            const length=Math.hypot(dx,dy)*(1-.46*recoil);
            const rod=Math.max(0,length-24);
            if(rod>0)c.drawImage(sheet,cell*.56,0,cell*.28,cell,23,-36,rod+2,72);
            c.drawImage(sheet,0,0,cell*.58,cell,-8.4,-36,33.408,72);
            c.restore()
          }
          loose(damage,x,y,d,()=>{
            c.save();c.translate(x,y);c.rotate(angle);c.scale(-1,-d);
            part(1,0,0,0);
            part(3,45,1,shoe);
            c.restore()
          });
          if(damage)vent(c,x,y,damage,47,calm)
        }
      }
    }else{
      // Tilt the plane of the crown away from the camera. Project the
      // whole chain around its axle so the pins stay on the moving arms.
      const spin=calm?0:e.spindleAngle||0,spread=ease((e.crownTime||0)/.88);
      const recoil=calm?0:clamp(e.crownKick||0);
      c.scale(motion.x,motion.y);
      if(!front){
        const tilt=.46+.12*spread;
        const axle=spread*5;
        c.save();c.translate(0,-2-axle);c.scale(Math.cos(tilt),1);
        for(let i=0;i<6;i++){
          const a=spin+i*Math.PI/3,flex=Math.sin(time*2.44+i*1.047);
          const depth=Math.sin(tilt)*Math.cos(a);
          const radius=67+spread*10+flex*1.6+recoil*3;
          const bend=.15+.13*spread+.092*flex+.085*recoil;
          c.save();c.rotate(a);c.globalAlpha*=.93+.12*depth;
          part(5,19,0,0,(radius-19)/57,1);
          part(4,radius,0,bend,.87+depth*.085,1.1+depth*.12);
          if(spread>0){
            c.rotate(Math.PI/6);
            c.globalAlpha*=ease(spread*2);
            part(7,30+spread*20,0,-.77+.68*spread,.64+.43*spread,1)
          }
          c.restore()
        }
        c.restore();
        part(6,44+8*recoil,-4-18*spread,0,.96,1.11)
      }else{
        for(const d of [-1,1]){
          const age=failure(d<0?0:1);
          const x=13-5*spread,y=d*(34+6*spread)-3-12*spread;
          const pose=shell(e,-d),k=224/627;
          c.save();c.translate(root.dx+k*pose.dx,root.dy+k*pose.dy);
          c.rotate(pose.angle);c.translate(-root.dx,-root.dy);
          loose(age,x,y,d,()=>{
            const a=.31+.066*Math.sin(time*2.7+d*.38)+spread*.16+.07*recoil;
            part(7,x,y,d*a,.93,-d*.85)
          });
          if(age)vent(c,x,y,age,55,calm);
          c.restore()
        }
        const mount=failure(3);
        if(mount)vent(c,54,-24,mount,52,calm)
      }
    }
    c.restore()
  }
  function vent(c,x,y,t,size,calm){
    const big=size>60;
    if(t<=0||t>(big?.89:.52)||calm)return;
    c.save();c.translate(x,y);
    c.globalAlpha*=1-ease(t/(big?.89:.52));
    for(let i=0;i<(big?32:11);i++){
      const u=t-i%4*.018;if(u<=0)continue;
      const a=i*2.4,v=size*(1.25+i%6*.76);
      const speed=v*Math.exp(-3.5*u),r=(v-speed)/3.5;
      const px=r*Math.cos(a)-26*u,py=r*Math.sin(a)+139*u*u;
      stroke(c,[[px,py],[px-speed*.04*Math.cos(a),py-speed*.04*Math.sin(a)-u*11]],'#ff631cd4',1.4);
      disc(c,px,py,.68+.4*(i%3),'#ffeb96')
    }
    c.restore()
  }
  function create(){
    const anchorX=605,anchorY=132;
    let active,now,cycle,release,misses,scored,cleared;
    function reset(retry=false){
      active=scored=false;now=cycle=release=0;
      if(!retry){misses=0;cleared=false}
    }
    reset();
    function begin(){active=true;now=cycle=release=misses=0;scored=false}
    const onTarget=()=>cycle>=1.8&&cycle<=4.35;
    const objective=()=>scored?(release<.6?'POURING':'GLASS SET'):release?'NEXT LADLE INBOUND':onTarget()?'SHOOT THE CYAN LINK':cycle<1.8?'AIM HIGH  /  HOLD FIRE':'WAIT FOR NEXT POUR';
    function advance(dt,p,shots,sfx,burst,blood){
      now+=dt;p.inv=Math.max(.4,p.inv);
      // Stay clear of the train and leave a short approach to the chain.
      if(p.x>383)p.x=Math.max(383,p.x-620*dt);
      if(release){
        const prev=release;release+=dt;
        if(scored)for(let i=0;i<4;i++){
          if(prev<contact(i)&&release>=contact(i)){
            const x=roofX(i,cycle);
            burst(x,339,'#ffd888',6,110,true);
            blood?.(x,338,.73,{x:-28,y:0},-Math.PI/2);
            if(i===1)sfx.impact()
          }
        }
        if(release>=.88){
          if(scored){active=false;cleared=true;return true}
          now=cycle=release=0
        }
        return false
      }
      cycle+=dt;
      if(cycle>5.5){cycle=0;misses++}
      if(cycle<.45)return false;
      for(const shot of shots){
        if(shot.dead||Math.abs(shot.x-anchorX)>25+shot.r||Math.abs(shot.y-anchorY)>25+shot.r)continue;
        shot.dead=true;
        // After a wasted pour, the replacement arrives with its safety catch on.
        if(misses&&cycle<1.8){burst(anchorX,anchorY,'#ffca72',4,80);continue}
        scored=onTarget();release=dt;
        if(!scored)misses++;
        burst(anchorX,anchorY,'#ffbc72',22,155,true);sfx.enemyBreak(false);break
      }
      return false
    }
    function draw(c,calm,clear,sheet){
      if(!active)return;
      const open=onTarget(),color=open?'#60ffff':'#ffc06a';
      c.save();c.lineCap='round';c.lineJoin='round';
      if(!clear)bar(c,0,0,960,540,'#05091957');
      car(c,now,calm);
      for(let i=0;i<4;i++){
        const escape=!scored&&release?(cycle<1.8?1:-1)*570*ease(release/.56):0;
        const x=roofX(i,cycle)+escape;
        if(x<318||x>998)continue;
        c.save();c.globalAlpha=ease((x-318)/64);
        boarder(c,x,calm?0:now*18-13*Math.min(2.55,Math.max(0,cycle-1.8))+i*2,scored?release-contact(i):0,sheet);c.restore()
      }
      for(const x of [416,790]){
        metal(c,x-5,340,10,16,iron);bar(c,x-2,340,4,10,color);
        glow(c,x,344,16,color+'88')
      }
      c.save();
      if(!calm)c.translate(0,-268*(1-ease(now/.42))-(scored?0:278*ease((release-.64)/.24)));
      crane(c,now,release,calm);c.restore();
      if(release)pour(c,release,calm,clear);
      else{
        glow(c,anchorX,anchorY,63,color+'66');disc(c,anchorX,anchorY,26,'#05131b');
        c.beginPath();c.arc(anchorX,anchorY,23,0,7);c.strokeStyle=color;c.lineWidth=4;c.stroke();
        for(const d of [-1,1])stroke(c,[[anchorX+d*12,anchorY],[anchorX+d*4,anchorY]],color,3);
        disc(c,anchorX,anchorY,3,color);
        bar(c,707,106,162,5,'#061720');
        bar(c,707,106,162*(open?clamp((4.35-cycle)/2.55):cycle<1.8?cycle/1.8:0),5,color)
      }
      label(c,788,82,objective(),color);c.restore()
    }
    function events(dt,t,post,spawnGate,ladles,cue){
      const clock=post>=0?post:t,after=post>=0;
      for(const [at,kind] of schedules[+after]){
        if(clock<at||clock-dt>=at)continue;
        if(kind==='gate')spawnGate('metal',after?161:176,after?162:148);
        else ladles(at===32?2:1)
      }
      if(!after&&clock>=18&&clock-dt<18)cue('GLASSWORKS','STAY CLEAR OF THE LADLES',3);
      if(!after&&clock>=43&&clock-dt<43)cue('SMELTER','OPEN A PATH TO THE LAST CAR',3);
      if(after&&clock>=29&&clock-dt<29)cue('SPINDLE','BREAK THE CROWN',3)
    }
    function route(t,post){
      if(active)return objective();
      if(post>=0)return 'FURNACE · SPINDLE IN '+Math.max(0,Math.ceil(36-post))+'s';
      return t<18?'RIDE THE GREEN GAPS':'GLASSWORKS · SMELTER IN '+Math.max(0,Math.ceil(48-t))+'s'
    }
    return {stepCrown,press,machinery,vent,begin,reset,advance,events,draw,route,fly,gate,runner,fracture,panelPose,get active(){return active},get misses(){return misses},
      get open(){return onTarget()},get cleared(){return cleared}}
  }
  root.StarfighterCinder={create,calls}
})(window);

