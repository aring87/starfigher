/* Crystal Vesper. Pilot and calf follow the same docking lights.
   Only the film player loads the illustrated patrol impact. */
(function(root){
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u)};
  const speakers={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(n,key,line,on,after=0){
    const [name,art,at]=speakers[key];
    return {name,art,at,line,on,after,voice:'CV.'+n,text:true}
  }
  const calls=[
    call(1,'mara','Kira, that flash just yanked Nine toward the gate.','start'),
    call(2,'sen','Every crystal in here carries Beacon Zero’s light.','cathedral',6),
    call(3,'kira','Then the calf can show us where it gets into Nine.','cathedral',12),
    call(4,'mara','Lost your signal. Can you see anything?','lightless',3),
    call(5,'kira','Two gold eyes and a tail. Good enough.','lightless',8),
    call(6,'sen','Splinter’s blocking the exit. Three more on the calf!','lightless',22),
    call(7,'kira','One light. Three kills.','geode',3),
    call(8,'mara','Nine’s slowing down. They’re loading something.','geode',12),
    call(9,'sen','Thornwheel guards the way out. Break the ring.','arrival'),
    call(10,'kira','I see Nine! Who’s running that crane?','third')
  ];
  const gates=[19,24.6,30.3,36.5,41];
  const volleys=[[1.7,7,12.6],[1.6,6.7,12.2,17.4,23.1,28.4,32.1]];
  function events(dt,t,post,beam,gate,cue){
    const after=post>=0,clock=after?post:t;
    const due=at=>clock>=at&&clock-dt<at;
    for(const at of volleys[+after])if(due(at))beam();
    if(!after){
      for(const at of gates)if(due(at))gate();
      if(due(18))cue('LIGHTLESS CAVES','FOLLOW THE CALF THROUGH THE GAPS',3.3);
      if(due(43))cue('SPLINTER','CLEAR THE EXIT',2.8)
    }else if(due(29))cue('THORNWHEEL','BREAK THE RING',3)
  }
  function line(c,x,y,u,v,color,w){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function arc(c,x,y,r,color,w,a=0,b=Math.PI*2){
    c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function gate(c,length,h){
    // Build from the outside wall inward. Keep the longest tip on the hit boundary.
    c.save();c.translate(0,length);c.scale(h.width/56,-1);
    const stone=c.createLinearGradient(-30,0,30,0);
    ['#9e82ec','#503575','#161730','#34265c','#0d1026','#635193'].forEach((v,i)=>stone.addColorStop(i/5,v));
    facet(c,stone,-27,0,27,0,27,length-31,14,length-12,-18,length-14,-27,length-23);
    for(const i of [0,2,1]){
      let y=length-[13,0,9][i];
      for(let k=0;y>0;k++){
        const seed=2.91*i+k*5.2+h.lane*.16;
        const x=(i-1)*17+Math.sin(seed)*2,tip=x+7*Math.cos(seed);
        const a=y-113-28*Math.cos(seed),cut=y-31-9*Math.sin(seed);
        const wash=c.createLinearGradient(x,a,tip,y);
        wash.addColorStop(0,'#120e26');wash.addColorStop(.68,'#332655');wash.addColorStop(1,'#8066ce');
        facet(c,wash,x-12,a,x+11,a,x+12,cut+4,tip,y,x-11,cut+12);
        facet(c,'#a283ef54',x-10,a,x-5,a,x,cut,x-11,cut+12);
        facet(c,'#c3b6ff8a',x-11,cut+12,x,cut,tip,y);
        facet(c,'#4a3586b8',x,cut,x+11,cut+4,tip,y);
        facet(c,'#be9bff42',x+11,cut+4,x-5,a+48,x+11,a);
        line(c,x-10,a,x-11,cut+12,'#c599ffab',1);
        line(c,x-11,cut+12,tip,y,'#d5ceff',1.1);
        line(c,x,cut,tip,y,'#fcfaffad',.8);
        for(let j=1;j<=6;j++){
          const u=x-11+3*j,v=cut-j*4;
          line(c,u,v,u-2,v-19-13*Math.cos(seed+j),'#dacaff44',.7)
        }
        y=a+27
      }
    }
    glow(c,4,length-9,36,'#918aff96');c.restore()
  }
  function lamp(c,x,y,t,color){
    c.save();c.translate(x,y);
    glow(c,0,0,60,color+'60');arc(c,0,0,16,'#0b0a1c',25);
    arc(c,0,0,27,'#70608e',2);arc(c,0,0,19,color,1.6);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+t*.54;
      arc(c,0,0,25,'#534e71',7,a,a+.74);
      arc(c,0,0,28,'#b6bfda',1,a,a+.74);
      arc(c,0,0,24,color,2,a,a+.37)
    }
    facet(c,color,0,-18,13,0,0,18,-13,0);
    facet(c,'#25285a99',0,0,13,0,0,18);
    facet(c,'#fff',0,-18,3,0,-13,0);
    glow(c,0,0,19,'#ffffff99');c.restore()
  }
  function lance(c,start,end,t){
    const wash=c.createLinearGradient(0,-31,0,31);
    for(const [s,color] of [[0,'#584bff00'],[.32,'#7a80ff92'],[.4,'#a1eaff'],
        [.47,'#ffffff'],[.55,'#fff7fb'],[.61,'#ff6ccb'],[.7,'#e228ac88'],[1,'#c4029c00']])
      wash.addColorStop(s,color);
    c.fillStyle=wash;c.fillRect(start,-31,end-start,62);
    for(let i=0;i<26;i++){
      const x=start+(t*804+i*137)%(end-start),y=9*Math.sin(i*2.68+t*8);
      facet(c,'#fffaffb0',x-36,y,x,y-1.5,x+12,y,x,y+1.5)
    }
  }
  function label(c,x,y,text,color,bar){
    c.font='700 13px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(text).width+28;
    c.fillStyle='#060a19f5';c.fillRect(x-w/2,y-15,w,30);
    c.fillStyle=color;c.fillRect(x-w/2,y+13,w*clamp(bar),3);c.fillText(text,x,y)
  }
  function calf(c,image,x,y,w,t,right=true,lean=0){
    c.save();c.translate(x,y);c.rotate(lean);
    glow(c,0,0,w*.82,'#3acaff55');
    root.StarfighterPelagic.calf(c,0,0,(right?-1:1)*w/112,t,image);
    c.restore()
  }
  const lamps=[143,397],lightX=425,center=270;
  const locks=[[653,154],[584,270],[653,386]];
  // Spread the formation around a common centre, then fold the two
  // flanks back through it. Use offsets so knockback survives the next tick.
  function fly(e,m,dt,aiming,scale,geode){
    const heavy=e.type==='turret',slot=e.formationIndex,group=slot!=null;
    const brace=m.brace=(m.brace||0)+((aiming?1:0)-(m.brace||0))*(1-Math.exp(-dt*11));
    const t=m.clock+=dt*scale*(1-brace*.51);
    const entry=ease(t/.71),side=slot%2?1:-1;
    const phase=group?-slot*.4:m.phase,beat=phase+t*(heavy?1.37:geode?2.24:1.9);
    const slice=ease((t-.76)/1.39)-ease((t-2.15)/1.66);
    const bank=ease((t-3.8)/1.41)-ease((t-5.2)/1.45);
    const cross=group?side*(slice*(geode?64:45)-bank*38):0;
    const y=m.originY+entry*(cross+Math.sin(beat)*(heavy?14:group?31:44)+Math.sin(beat*1.74)*7);
    const thrust=entry*((heavy?10:group?13:19)*Math.cos(beat)+
      (group?(slot-1.5)*9-11*slice:6*Math.sin(beat*2)));
    e.x+=thrust-(m.thrust||0)+(brace*.2*e.speed-9)*dt;m.thrust=thrust;
    e.y=y<78?78+29*Math.tanh((y-78)/29):y>462?462+29*Math.tanh((y-462)/29):y
  }
  function wingPose(row,p,m,bank,charge,kick){
    const moth=row%2,breath=m*Math.sin(p);
    const parts=[{x:0,y:0,a:0,h:1+.033*breath+.08*charge}];
    for(let i=1;i<=2;i++){
      const s=i===1?-1:1,wave=m*Math.sin(p+s*.19);
      parts[i]={x:-1,y:s*(moth?8:5),a:s*(.19*wave+.32*charge-.15*kick)+bank*.4,
        h:1+.21*wave+.32*s*bank+.1*charge};
      parts[i+2]={x:-8+kick*1.35,y:s*3.2,a:-s*(.09+.09*breath+.39*charge),h:1}
    }
    let x=9.8,y=0,a=0;
    for(let j=0;j<3;j++){
      a+=m*(.16*Math.sin(p-j*.8)-bank*.48);
      parts[j+5]={x,y,a,h:1};
      x+=6*Math.cos(a);y+=6*Math.sin(a)
    }
    return {row,parts,scale:moth?1:.85,light:.34+.14*breath+.5*charge}
  }
  // Neighbouring plates share every point on the cut, including chips.
  function fracture(mini){
    const pieces=[];
    if(mini){
      // Splinter's vanes tear along the drill housing before the bit spins free.
      const bands=[-1,1].map(s=>[[-113,9*s],[-54,14*s],[-38,12*s],[-24,19*s],[-8,17*s],
        [-3,22*s],[15,17*s],[33,15*s],[39,10*s],[93,14*s]]);
      for(const [i,edge] of bands.entries()){
        const s=i?1:-1;
        const seam=[edge[6],[6,s*29],[18,s*32],[31,s*91]];
        pieces.push({path:[...edge.slice(0,6),...seam,[-113,s*91]],px:-10,py:37*s,
          ax:0,ay:16*s,delay:i?.096:.026,vx:-78,vy:s*143,spin:-s*3.5},
          {path:[...edge.slice(6),[93,91*s],...seam.slice(1).reverse()],px:40,py:31*s,
          ax:24,ay:15*s,delay:i?.054:.128,vx:117,vy:s*99,spin:s*4.4})
      }
      const slice=(a,b)=>bands[0].slice(a,b+1).concat(bands[1].slice(a,b+1).reverse());
      pieces.push({path:slice(0,3),px:-47,py:0,ax:-24,ay:0,delay:.18,vx:-204,vy:7,spin:1.25},
        {path:slice(6,9),px:42,py:0,ax:15,ay:0,delay:.23,vx:168,vy:18,spin:-3.4},
        {path:slice(3,6),px:-3,py:0,ax:0,ay:0,delay:.32,vx:-13,vy:-48,spin:4.4})
    }else{
      // Keep the tangent velocity of the wheel as each tooth lets go.
      const count=12,step=Math.PI*2/count;
      const point=(a,r)=>[r*Math.cos(a)-9,r*Math.sin(a)];
      const cuts=Array.from({length:count},(_,i)=>{
        const a=(i-.5)*step;
        return [point(a,25+3*Math.sin(i*4)),point(a-.08,43),point(a+.035,49),
          point(a-.053,58),point(a+.036,81),point(a,184)]
      });
      cuts.forEach((cut,i)=>{
        const a=i*step,x=Math.cos(a),y=Math.sin(a),next=cuts[(i+1)%count];
        const spin=i%2?69:104;
        pieces.push({path:cut.concat(next.slice().reverse()),px:65*x-9,py:65*y,
          ax:24*x-9,ay:24*y,delay:.025+(i*5%count)*.033,
          vx:160*x-spin*y,vy:160*y+spin*x,spin:2.2+.81*(i%4)})
      });
      pieces.push({path:cuts.map(c=>c[0]),px:-9,py:0,ax:-9,ay:0,delay:.46,vx:-59,vy:13,spin:-4})
    }
    return pieces
  }
  function panelPose(p,age,blast,travel){
    const u=travel(age-p.delay)*.38+travel(age-blast)*.62;
    const d=(1-Math.exp(-1.22*u))/1.22,angle=p.spin*(u*.6+d*.4);
    return {x:p.px+p.vx*d-19*d*d,y:p.py+p.vy*d+56*d*d,angle,
      width:Math.sqrt(1-.81*Math.sin(angle*1.32)**2)}
  }
  function facet(c,color,...pts){
    c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
    c.closePath();c.fillStyle=color;c.fill()
  }
  function vent(c,x,y,t,size,calm){
    const big=size>60;
    if(t<=0||calm||t>(big?.95:.42))return;
    c.save();c.translate(x,y);c.globalAlpha*=1-ease(t/(big?.95:.42));
    for(let i=0;i<(big?29:9);i++){
      const u=t-i%4*.017;if(u<=0)continue;
      const a=i*2.4,r=size*(.42+(i%7)*.12)*(1-Math.exp(-4*u));
      const length=(big?6:2)+i%4,tilt=a+u*(6+i%5);
      c.save();c.translate(r*Math.cos(a)-u*23,r*Math.sin(a)+u*u*54);
      c.rotate(tilt);c.scale(length,length*(.28+.15*Math.cos(tilt*2)));
      facet(c,i%3?'#a285ff':'#ffae69',-1,0,0,1,1,0,0,-1);
      facet(c,'#f4faff',-1,0,0,-1,.7,0);
      c.restore()
    }
    c.restore()
  }
  // The glass parts rotate around machined bearings, independently of the
  // body frames. Render into the live armor layer AND the fracture capture.
  function machinery(c,sheet,e,nodes,front,calm){
    const mini=e.kind==='mini',second=!mini&&e.phase===2;
    const t=calm?0:e.clock,cell=(sheet.naturalWidth||sheet.width)/4;
    const shot=mini?e.clock-(e.lastShotClock??-10):e.ironCycle;
    const wind=mini?.35:.42;
    const open=calm||e.intro>0?0:Math.max(ease(1-e.cool/wind),
      e.attackCycle&&shot>=0?1-ease(shot/.34):0);
    const kick=calm||!e.attackCycle?0:Math.sin(Math.PI*clamp(shot/.26));
    const part=(index,x,y,angle,sx,sy=sx)=>{
      c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
      c.drawImage(sheet,index%4*cell,Math.floor(index/4)*cell,cell,cell,index===2?-48:-14,-48,96,96);
      c.restore()
    };
    const lost=i=>nodes[i]?.destroyed||nodes[i]?.detached;
    c.save();c.imageSmoothingEnabled=true;
    if(mini){
      for(const d of [-1,1]){
        const i=d<0?0:2,wave=Math.sin(t*3.7+d*.21);
        const age=lost(i)?e.clock-(nodes[i].hitTime??-2):0;
        if(!front){
          part(0,12,d*10,d*(.04+wave*.08),.91,d*.64);
          part(1,4,d*16,d*(.41+wave*.09+.13*open),1.03,d*.87)
        }else if(lost(i))vent(c,-6,27*d,age,39,calm);
        if(age>.52)continue;
        c.save();
        if(age>0){
          const fall=calm?0:age*age;
          c.globalAlpha*=1-ease(age/.52);
          c.translate(55*fall,d*210*fall);c.rotate(d*fall*3)
        }
        if(!front){
          part(0,-12,d*18,d*(.56+wave*.105+.24*open-.09*kick),1.04,d*1.09)
        }else{
          part(1,-14,d*23,d*(.93+wave*.11+.23*open),.74,d*.66);
          part(0,-24,d*15,d*(2.13+wave*.08-.24*open+.16*kick),.64,-d*.58)
        }
        c.restore()
      }
      if(front){
        const age=lost(1)?Math.max(0,e.clock-(nodes[1].hitTime??-2)):0;
        const wear=ease(age/.45);
        const spin=t*2.74-(calm?0:1.8*(age-.35*(1-Math.exp(-age/.35))));
        const frame=(Math.floor(spin*12)%12+12)%12;
        part(4+frame,-30+kick*4,0,Math.PI,1.01+.12*open-.24*wear,1);
        glow(c,-78+kick*4,0,(26+open*17)*(1-.75*wear),'#68e7ff66');
        part(2,29,0,0,.46+.027*Math.sin(t*4.7));
        if(age)vent(c,-25,0,age,41,calm)
      }
    }else{
      const spin=calm?0:e.crownAngle||0;
      if(!front){
        // Each pair of scythes has a leading tooth and a short trailing
        // one. The rear wheel keeps turning during the lock sequence.
        for(let i=0;i<12;i++){
          const a=spin+i*Math.PI/6,wide=i%2===0;
          const size=(wide?.93:.72)+(second?.09:0)+.054*open;
          const spread=.25+.065*Math.sin(t*2.8+i*1.047)+open*.15;
          part(second?3:0,-8+55*Math.cos(a),55*Math.sin(a),a+spread,size,wide?1.07:.92)
        }
      }else{
        // Opposed crystal shutters slide away from the actual target
        // sockets. Do not rebuild a shutter whose bearing was shot off.
        for(const d of [-1,1]){
          const i=d<0?0:2;
          const age=lost(i)?e.clock-(nodes[i].hitTime??-2):0;
          if(age)vent(c,-41,44*d,age,52,calm);
          if(age>.55)continue;
          c.save();
          if(age>0){
            const fall=calm?0:age*age;
            c.translate(-125*fall,204*d*fall);c.rotate(-d*fall*2);
            c.globalAlpha*=1-ease(age/.55)
          }
          const a=1.36+.16*Math.sin(t*2.76)+open*.24;
          part(second?3:0,-21,d*33,d*a,.80,d*.83);
          part(1,8,38*d,d*(.74+.17*open),.78,d*.72);c.restore()
        }
        const cx=36,cy=0;
        for(let i=0;i<7;i++){
          const a=-spin*1.7+i*Math.PI*2/7;
          part(second?3:0,cx+15*Math.cos(a),cy+15*Math.sin(a),a-.55,
            .45+open*.08,-.49)
        }
        part(2,cx,cy,0,.69+.04*Math.cos(t*4)+.06*open);
        glow(c,cx,cy,24+open*16,second?'#ff57be88':'#a283ff76')
      }
    }
    c.restore()
  }
  function create(){
    const sprite=file=>{const im=new Image();im.src='assets/'+file;return im};
    const baby=sprite('story/open-wide/calf.png'),moth=sprite('enemies/splice-moth.png');
    let active,ring,broken,age,flash,lane,misses,hit,cores,nextFan,guide,shatter,released;
    function reset(retry=false){
      active=ring=broken=hit=false;age=flash=0;cores=[2,2,2];nextFan=1.3;
      guide={x:740,y:270,tilt:0,alpha:0};shatter=0;released=[];
      if(!retry){lane=misses=0}
    }
    reset();
    function begin(){reset();active=true}
    const objective=()=>lane?(flash<1.4?'CLEAR THE CENTER':'PATROL CAUGHT'):'SHOOT EITHER BLUE LAMP';
    function route(t,post){
      if(active)return objective();
      if(post>=0)return 'GEODE · THORNWHEEL IN '+Math.max(0,Math.ceil(36-post))+'s';
      return t<18?'DODGE THE PRISM LANCES':'FOLLOW THE CALF · SPLINTER IN '+Math.max(0,Math.ceil(48-t))+'s'
    }
    function contact(shots,x,y){
      const shot=shots.find(b=>!b.dead&&Math.hypot(b.x-x,b.y-y)<=27+b.r);
      if(!shot)return false;
      shot.dead=true;return true
    }
    function advance(dt,p,shots,sfx,burst,hurt,breakPatrol){
      age+=dt;p.x=Math.min(p.x,Math.max(248,900-age*720));
      if(!lane){
        if(age>.5){
          for(const y of lamps)if(contact(shots,lightX,y)){
            lane=y;flash=0;burst(lightX,y,'#81fff4',19,137);
            sfx.voice(430,1100,.25,'sine',.055);break
          }
        }
        if(!lane&&age>=5.75){age=0;misses++;sfx.impact()}
        return false
      }
      flash+=dt;
      if(flash>=1.4&&flash-dt<1.4){
        sfx.laser();
        for(let i=0;i<3;i++)breakPatrol(patrol(i))
      }
      if(flash>=1.4&&flash<1.86&&!hit&&Math.abs(p.y-center)<21){
        hit=true;hurt(1,{kind:'beam'})
      }
      if(flash<1.96)return false;
      active=false;return true
    }
    function chaseX(u){
      return 613-303*ease(u/4.8)*(1-ease((u-4.8)/.95))
    }
    function patrol(i){
      const u=age,turn=ease((flash-.064*i)/.98),beat=u*4+i*2;
      const start=chaseX(u)+151+i*133;
      const x=start+(498+136*i-start)*turn-42*Math.max(0,flash-1.04)**2;
      const y=center+(1-turn)*Math.sin(beat)*23;
      return {x,y,heading:-.27*Math.cos(beat)*(1-turn),flightPhase:u*1.4+i*.33,
        swarmVX:-84*Math.max(0,flash-1.04),swarmVY:0,patrol:true}
    }
    function ambush(c,t,paintPatrol){
      const turn=ease(flash/.96),x=chaseX(age-flash);
      const bx=x+(lightX+81-x)*turn-40*Math.sin(Math.PI*turn);
      const by=center+(lane-center)*turn;
      const charging=lane&&flash<1.4,live=flash>=1.4;
      for(const y of lamps){
        if(lane&&lane!==y)continue;
        lamp(c,lightX,y,t,lane?'#ffda77':'#55fff9');
        if(!lane)label(c,538,y,misses?'SHOOT ONE LAMP':'FIRE HERE','#95fff2',1)
      }
      const pulse=.5+.5*Math.cos(t*6);
      lamp(c,67,center,-t,'#fb7bd9');
      if(!live)for(let i=0;i<3;i++){
        const unit=patrol(i);
        glow(c,unit.x,unit.y,45,'#b400ff70');
        if(!paintPatrol(unit)&&moth.naturalWidth)c.drawImage(moth,0,0,moth.naturalWidth/2,moth.naturalHeight,unit.x-48,unit.y-48,96,96)
      }
      const lean=(lane<center?1:-1)*.6*Math.sin(turn*Math.PI);
      calf(c,baby,bx,by+Math.sin(t*5)*3,92,t,false,t?lean:0);
      if(live&&flash<1.86){
        c.save();c.translate(67,center);lance(c,0,893,t);c.restore()
      }
      if(charging)glow(c,67,center,60+pulse*40,'#ff3597ad');
      label(c,480,77,objective(),lane?'#ff9edc':'#bcfff8',lane?flash/1.4:1-age/5.75)
    }
    function startRing(b){
      ring=true;age=0;b.hp=b.max*.5;b.phaseTransition=1;b.phaseGhost=null;b.phaseFlash=b.hitFlash=0
    }
    function updateRing(dt,p,b,shots,sfx,burst,fire){
      age+=dt;b.clock+=dt;b.ironCycle+=dt;
      b.x+=(728-b.x)*(1-Math.exp(-dt*6));b.y+=(270-b.y)*(1-Math.exp(-dt*6));
      p.x=Math.min(p.x,Math.max(412,900-age*670));
      if(age>=nextFan){
        const aim=Math.atan2(p.y-b.y,p.x-b.x);
        for(const d of [-.29,0,.29])fire(b.x,b.y,aim+d,196,5);
        nextFan+=2.1
      }
      if(age<.48)return false;
      locks.forEach(([x,y],i)=>{
        if(!cores[i]||!contact(shots,x,y))return;
        cores[i]--;burst(x,y,'#9cefff',cores[i]?8:30,154,true);
        if(cores[i])sfx.impact();else{released[i]=age;sfx.enemyBreak(false)}
      });
      if(cores.some(Boolean))return false;
      ring=false;broken=true;return true
    }
    function drawRing(c,t,calm){
      const form=ease(age/.48),fade=1-ease(shatter/.65);
      const drift=calm?0:(1-Math.exp(-3.6*shatter))/3.6;
      c.save();c.globalAlpha*=form*fade;
      c.translate(728,270);
      const r=140+(calm?0:29*(1-form));
      for(let i=0;i<24;i++){
        c.save();c.rotate(t*.32+Math.PI*i/12);
        c.translate(r+(148+26*(i%4))*drift,82*drift);
        c.rotate((i%2?4:-3)*drift);
        facet(c,'#131123',-10,-19,4,-18,12,4,2,18,-9,17);
        facet(c,'#574c56',-9,-18,2,-16,-1,-11,-7,15);
        facet(c,'#865233',-8,-17,-5,-15,-4,15,-7,17);
        facet(c,'#482960',-2,-11,10,-2,19,15,-2,10);
        facet(c,'#9568d7',0,-10,10,-2,19,15,6,3);
        facet(c,'#ecd7ff',0,-10,10,-2,14,6,9,-1);
        facet(c,'#7044bd',0,-10,6,3,-2,10);
        line(c,-7,-16,-6,11,'#efac68',1.1);
        line(c,-1,10,19,15,'#cf9cfe',.95);
        arc(c,-3,12,2.4,'#221329',1.8);arc(c,-3,12,1.1,'#ffd395',1.9);
        c.restore()
      }
      c.translate(-728,-270);
      locks.forEach(([x,y],i)=>{
        c.save();c.translate((x-728)*drift,(y-270)*drift);
        if(cores[i]){
          lamp(c,x,y,t,cores[i]===1?'#a9deff':'#72ffef');
          line(c,x-18,y+38,x+18,y+38,'#0e1127',7);
          for(let j=0;j<cores[i];j++)line(c,x-15+j*17,y+38,x-2+j*17,y+38,'#affff5',4)
        }else{
          arc(c,x,y,21,'#161021',11,.2,5.3);arc(c,x,y,24,'#aa6c73',2,.2,5.3);
          vent(c,x,y,age-released[i],42,calm)
        }
        c.restore()
      });
      c.restore();
      if(!ring)return;
      label(c,728,83,'SHOOT THE RING LOCKS','#abfff5',1);
      const warning=clamp(1-(nextFan-age)/.72);
      if(warning){
        line(c,645,104,811,104,'#110f29',6);
        line(c,645,104,645+166*warning,104,'#ffbe69',4)
      }
    }
    function step(dt,hazards){
      if(broken&&shatter<.65){shatter+=dt;age+=dt}
      const gap=hazards.find(h=>!h.dead&&h.variant==='cavern'&&h.x>185);
      if(!gap&&!guide.alpha)return;
      const blend=1-Math.exp(-dt*3.1);
      guide.alpha=clamp(guide.alpha+dt*(gap?2.4:-1.8));
      const target=gap?gap.gapY:guide.y;
      guide.x+=((gap?395+205*ease((gap.x-210)/700):753)-guide.x)*blend;
      guide.y+=(target-guide.y)*blend;
      guide.tilt+=(Math.atan2(target-guide.y,155)*.67-guide.tilt)*blend
    }
    function draw(c,t,calm,paintPatrol){
      const time=calm?0:t;
      c.save();
      if(active)ambush(c,time,paintPatrol);
      else if(ring||broken&&shatter<.65)drawRing(c,time,calm);
      else if(guide.alpha){
        c.globalAlpha*=guide.alpha;
        calf(c,baby,guide.x,guide.y+Math.sin(time*4)*4,77,time,true,calm?0:guide.tilt)
      }
      c.restore()
    }
    return {machinery,step,gate,lance,fly,wingPose,fracture,panelPose,vent,reset,begin,advance,draw,events,route,startRing,updateRing,get active(){return active},
      get ring(){return ring},get broken(){return broken},get lane(){return lane},get misses(){return misses},
      get objective(){return 'BREAK THE CYAN LOCKS  /  '+cores.filter(n=>!n).length+' OF 3'}}
  }
  function film(load,fighter){
    const baby=load('open-wide/calf.png'),nine=load('open-wide/attack.png');
    const cave=load('../levels/level-04-crystal-vesper.png'),panel=load('open-wide/vesper.png');
    const art={mara:load('kite.png')};
    const entry=[
      [0,'MARA   /   CARRIER NINE','Recognize that eye?','mara'],
      [1.78,'DR. SEN   /   RESEARCH','That’s a baby carrier. Nine was that small once.'],
      [4.55,'KIRA   /   PEREGRINE','Turn Nine with your lights, Mara. Bring Kite home.','kira'],
      [7.45,'MARA   /   CARRIER NINE','He found the light duct. Follow him!','mara']
    ];
    const ambush=[
      [0,'KIRA   /   PEREGRINE','Three on his tail!','kira'],
      [1.5,'MARA   /   CARRIER NINE','Six, now.','mara']
    ];
    const ending=[
      [0,'KIRA   /   PEREGRINE','Found Nine. What’s in those pods?','kira'],
      [2.48,'DR. SEN   /   RESEARCH','Punch in on the lead car.'],
      [3.17,'MARA   /   CARRIER NINE','Those are the dock crews. They’re still alive!','mara'],
      [5.78,'KIRA   /   PEREGRINE','Tell them to duck. I’m taking out the crane.','kira']
    ];
    function draw(c,mode,t,clock,calm,{glow,plate,sparks}){
      const time=calm?0:clock;
      c.save();
      if(mode==='entry'){
        if(t>=1.78&&t<4.55){
          const z=calm?1:1+.56*(1-ease((t-1.78)/2.66));
          plate(c,nine,1,1110*(1-z),84*(1-z),1400*z,560*z);
          glow(c,1112,80,106,'#ff9922',.34)
        }else{
          c.drawImage(cave,0,-104,1400,788);
          c.fillStyle='#09071f66';c.fillRect(0,0,1400,560);
          const travel=calm?1:ease((t-4.55)/3);
          if(t<1.78)calf(c,baby,862,222,calm?680:610+180*ease(t/1.78),time);
          else{
            c.save();c.translate(222+150*travel,310);c.scale(3.2,3.2);
            fighter(c,0,0,time,calm);c.restore();
            glow(c,398+150*travel,310,149,'#61eeff',.73);
            glow(c,1244,159,172,'#fff4ce',calm?.55:.56+.25*Math.cos(clock*7));
            calf(c,baby,695+368*travel,320-148*travel+6*Math.sin(time*4),252-53*travel,time)
          }
        }
      }else if(mode==='ambush'){
        const z=calm?1:1+.25*(1-ease(t/2.47));
        plate(c,panel,0,414*(1-z),260*(1-z),1400*z,560*z);
        glow(c,420,263,358,'#ff85df',calm?.18:clamp(1-t*1.25));
        if(!calm)sparks(c,t,437,254,105,true)
      }else{
        const scan=ease((t-2.48)/.68),z=1+scan*(calm?.24:1.03);
        c.translate(619,364);c.scale(z,z);c.translate(-619,-364);
        plate(c,panel,1);
        glow(c,1105,70,78,'#ffaa4f',.34);
        if(scan){
          c.globalAlpha=scan;
          for(const [x,y] of [[600,365],[728,339],[426,399]]){
            arc(c,x,y,40,'#7cfff2',1.5);
            line(c,x-55,y,x-33,y,'#abffff',2);line(c,x+33,y,x+55,y,'#abffff',2)
          }
          label(c,601,296,'LIFE SIGNS  /  CONFIRMED','#81fff3',1)
        }
      }
      c.restore()
    }
    return {art,draw,entry,ambush,ending,sheets:mode=>mode==='entry'?[cave,baby,nine]:[panel]}
  }
  root.StarfighterVesper={create,calls,film}
})(window);
