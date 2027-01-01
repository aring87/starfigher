/* Both Engines Out. The story Kira started telling five years ago, flown by the player.
   The host can recognize a finished loop. The film owns the clock, the captions and the voices. */
(function(root){
  'use strict';
  const W=960,H=540,TAU=Math.PI*2,folder='assets/story/flight/';
  const files={sky:'sky-v329.webp',far:'far.webp',mid:'mid-v329.webp',near:'near-v329.webp',
    gap:'gap-v329.webp',ship:'roll-v329.webp',puffs:'puffs.webp',gull:'gull.webp'};
  const legacy={sky:'sky.jpg',mid:'mid.webp',near:'near.webp',gap:'gap.webp',ship:'ship.webp'};
  // Five taps on the glass. Both paintings use pane centers in local image pixels.
  const panes=[[605,206],[625,206],[645,206],[665,206],[685,206]],flashes=[.38,.7,1.13,1.48,2.19];
  const originalPanes=[[717.6,268.6],[740.8,268.6],[764,268.6],[787.2,268.6],[810.4,268.6]];
  // Per-pose projections from the 3D test ship, in flight units about its pivot.
  // Columns: working nozzle, damaged nozzle, left tip, right tip.
  const sockets=[
    [[-96.3,3.12],[-6.2,-30.87],[-152.24,13.91],[32.86,-55.92]],
    [[-95.96,9.43],[-6.32,-37.13],[-151.98,26.99],[32.17,-68.64]],
    [[-95.16,15.49],[-6.9,-42.89],[-150.78,39.51],[30.53,-80.43]],
    [[-93.9,21.29],[-7.94,-48.13],[-148.64,51.4],[27.97,-91.22]],
    [[-92.22,26.8],[-9.42,-52.83],[-145.59,62.61],[24.51,-100.97]],
    [[-90.11,32.02],[-11.33,-56.96],[-141.65,73.13],[20.19,-109.66]],
    [[-87.6,36.93],[-13.65,-60.53],[-136.88,82.93],[15.05,-117.29]],
    [[-84.71,41.54],[-16.35,-63.53],[-131.31,92.0],[9.14,-123.85]],
    [[-81.49,45.83],[-19.41,-65.97],[-125.01,100.35],[2.52,-129.36]],
    [[-77.95,49.82],[-22.8,-67.86],[-118.04,107.95],[-4.74,-133.81]],
    [[-74.14,53.49],[-26.49,-69.2],[-110.47,114.82],[-12.56,-137.25]],
    [[-70.1,56.85],[-30.42,-70.01],[-102.38,120.94],[-20.86,-139.68]],
    [[-65.86,59.87],[-34.57,-70.31],[-93.85,126.31],[-29.56,-141.13]],
    [[-61.48,62.54],[-38.89,-70.11],[-84.97,130.91],[-38.57,-141.63]],
    [[-56.98,64.86],[-43.34,-69.45],[-75.83,134.72],[-47.8,-141.21]],
    [[-52.43,66.8],[-47.87,-68.34],[-66.52,137.73],[-57.15,-139.9]],
    [[-47.87,68.34],[-52.43,-66.8],[-57.15,139.9],[-66.52,-137.73]],
    [[-43.34,69.45],[-56.98,-64.86],[-47.8,141.21],[-75.83,-134.72]],
    [[-38.89,70.11],[-61.48,-62.54],[-38.57,141.63],[-84.97,-130.91]],
    [[-34.57,70.31],[-65.86,-59.87],[-29.56,141.13],[-93.85,-126.31]],
    [[-30.42,70.01],[-70.1,-56.85],[-20.86,139.68],[-102.38,-120.94]],
    [[-26.49,69.2],[-74.14,-53.49],[-12.56,137.25],[-110.47,-114.82]],
    [[-22.8,67.86],[-77.95,-49.82],[-4.74,133.81],[-118.04,-107.95]],
    [[-19.41,65.97],[-81.49,-45.83],[2.52,129.36],[-125.01,-100.34]],
    [[-16.35,63.53],[-84.71,-41.54],[9.14,123.85],[-131.31,-92.0]],
    [[-13.65,60.53],[-87.6,-36.93],[15.05,117.29],[-136.88,-82.93]],
    [[-11.33,56.96],[-90.11,-32.01],[20.19,109.66],[-141.65,-73.13]],
    [[-9.42,52.83],[-92.22,-26.8],[24.51,100.97],[-145.59,-62.61]],
    [[-7.94,48.13],[-93.9,-21.29],[27.97,91.22],[-148.64,-51.39]],
    [[-6.9,42.89],[-95.16,-15.49],[30.53,80.43],[-150.78,-39.51]],
    [[-6.32,37.13],[-95.96,-9.43],[32.17,68.64],[-151.98,-26.99]],
    [[-6.2,30.87],[-96.3,-3.12],[32.86,55.92],[-152.24,-13.91]]
  ];
  const good=0,bad=1,original=[[-325,36],[70,-37],[-334,84],[369,-64]],shipScale=.292;
  const order=['fall','glide','joke','spark','up','sun'];
  const catches=.82,rollAt=.2,rollFor=.95;
  // The last eleven seconds include the station, the flock's departure and the fade.
  const gapFrom=.15,gapSpeed=178,glassAt=4.1,leave=7.25,fadeAt=8.85,endAt=11;
  const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,v)=>{const k=clamp((v-a)/(b-a));return k*k*(3-2*k)};
  const pictures={},fallback=new Set();
  function prepare(){
    if(!root.Image)return pictures;
    for(const [key,file] of Object.entries(files))if(!pictures[key]){
      const im=pictures[key]=new root.Image();
      im.decoding='async';
      if(legacy[key])im.onerror=()=>{
        im.onerror=null;fallback.add(key);im.src=folder+legacy[key]
      };
      im.src=folder+file
    }
    return pictures;
  }
  const ready=im=>!!im&&im.complete&&im.naturalWidth>0;
  function create(canvas,onLoop){
    const ctx=canvas.getContext?.('2d');prepare();
    let stage='',age=0,clock=0,scroll=0,ground=0,pace=1,climb=0,lit=0,calm=false,wantLoop=false,trailClock=0,kick=0,warm=0,last=-1;
    const ship={x:200,y:-90,vx:0,vy:0,roll:1,tilt:0,loop:0,turn:-1};
    let trail=[],spray=[],sparks=[],wisps=[],gulls=[];
    const dice=(()=>{let n=4711;return()=>{n=(n*16807)%2147483647;return n/2147483647}})();
    const gullHome=[[640,150],[704,196],[742,132],[798,178],[596,214]],escort=[[-128,-66],[-176,-20],[-214,-92],[-232,26],[-286,-46]];
    function flock(){gulls=gullHome.map(([x,y],i)=>({x:x+420+i*26,y:y-30,vx:0,vy:0,beat:i*1.7,scare:0,size:.86+(i*7%5)*.07,i}))}
    flock();
    const at=name=>order.indexOf(name),reached=name=>at(stage)>=at(name);
    // Jumping about in the storyboard always lands in a flight that makes sense.
    function enter(name){
      const next=order.indexOf(name),jump=next!==last+1;stage=name;age=0;last=next;wantLoop=false;
      if(!jump)return;
      ship.loop=0;ship.vx=ship.vy=0;trail=[];spray=[];sparks=[];wisps=[];scroll=next*700;ground=0;
      ship.x=next?400:200;ship.y=next?230:-90;ship.roll=next>4?-1:1;ship.tilt=0;lit=next>3?1:0;climb=next>4?1:0;flock();
      if(next)for(const g of gulls)g.x-=420;
    }
    // Sample the same pose for the hull, contrails, exhaust and smoke.
    const pose=()=>Math.round(Math.acos(clamp(ship.roll,-1,1))*31/Math.PI);
    function socket(i){
      if(!fallback.has('ship'))return sockets[pose()][i];
      const [x,y]=original[i];return [x*shipScale,y*shipScale*ship.roll]
    }
    function spot(i){
      const [px,py]=socket(i),a=angle(),c=Math.cos(a),s=Math.sin(a),p=place();
      return [p[0]+px*c-py*s,p[1]+px*s+py*c];
    }
    const loopAngle=()=>ship.loop>0?ease(0,1,1-ship.loop)*TAU*ship.turn:0;
    function place(){
      if(ship.loop<=0)return [ship.x,ship.y];
      const a=Math.abs(loopAngle()),r=80;return [ship.x+Math.sin(a)*r,ship.y+ship.turn*(1-Math.cos(a))*r];
    }
    function angle(){
      const falling=stage==='fall'?(1-ease(0,2.5,age))*-5.1:0;
      return ship.tilt+loopAngle()+falling+Math.sin(clock*1.3)*.035*(lit?.5:1.5);
    }
    function throwSpray(x,y,force){
      for(let i=0;i<2;i++)spray.push({x:x-20+dice()*56,y:y+dice()*8,vx:-40-dice()*70,vy:-force*(.35+dice()*.8),r:9+dice()*15,age:0,life:.9+dice()*.7,k:dice()*8|0});
    }
    function step(dt,input={}){
      // The theater advances up to 150 ms per tick. Keep the visual clock
      // aligned on slow frames while preserving the 50 ms physics limit.
      const n=Math.ceil(Math.min(.15,dt)/.05);
      for(let i=0;i<n;i++)advance(Math.min(.15,dt)/n,input)
    }
    function advance(dt,input){
      age+=dt;clock+=dt;
      const power=stage==='spark'&&age>=catches||reached('up');lit+=((power?1:0)-lit)*Math.min(1,dt*(power?9:20));
      climb+=((reached('sun')||stage==='up'&&age>.5?1:0)-climb)*Math.min(1,dt*.62);warm+=((reached('up')?1:0)-warm)*Math.min(1,dt*.8);
      // Kira is telling this part, so the ship falls in by itself and then hands itself over.
      const hands=stage==='fall'?ease(1.9,3.4,age):1;
      let ax=clamp(input.x||0,-1,1)*hands,ay=clamp(input.y||0,-1,1)*hands;
      if(input.target&&hands>0){ax=clamp((input.target[0]-ship.x)/90,-1,1)*hands;ay=clamp((input.target[1]-ship.y)/70,-1,1)*hands}
      const size=Math.hypot(ax,ay);if(size>1){ax/=size;ay/=size}
      if(stage==='fall'&&age<2.4){
        const k=ease(0,2.4,age),x=mix(190,400,k),y=mix(-110,232,1-Math.pow(1-clamp(age/2.4),2.2));ship.vx=(x-ship.x)/Math.max(dt,.001)*.2;ship.vy=0;ship.x=x;ship.y=y;
      }else{
        const quick=lit>.5?3.9:2.1,sink=lit>.5?-clamp((ship.y-232)*.8,0,52)*(1-Math.min(1,Math.abs(ay)*2)):17;
        ship.vx+=(ax*(lit>.5?250:205)-ship.vx)*Math.min(1,dt*quick);ship.vy+=(ay*(lit>.5?215:180)+sink-ship.vy)*Math.min(1,dt*quick);
        // The clouds hold a falling ship up. They only ever push it back into the air.
        const floor=386-climb*6,deep=ship.y-floor;if(deep>0){ship.vy-=(deep*9+ship.vy*2.4)*dt;if(dice()<dt*34)throwSpray(ship.x,ship.y+38,70+Math.abs(ship.vy)*.6)}
        ship.x+=ship.vx*dt;ship.y+=ship.vy*dt;
        if(ship.x<150){ship.x=150;ship.vx=Math.max(0,ship.vx)}if(ship.x>800){ship.x=800;ship.vx=Math.min(0,ship.vx)}
        if(ship.y<96){ship.y=96;ship.vy=Math.max(0,ship.vy)}if(ship.y>448){ship.y=448;ship.vy=Math.min(0,ship.vy)}
      }
      ship.tilt+=(clamp(ship.vy/560-ax*.03,-.42,.42)-ship.tilt)*Math.min(1,dt*4.2);
      if((input.loop||wantLoop)&&ship.loop<=0&&hands>=1&&!(stage==='up'&&age<rollAt+rollFor)){ship.loop=1;ship.turn=ship.y<250?1:-1}
      wantLoop=false;
      const turning=ship.loop>0;
      ship.loop=Math.max(0,ship.loop-dt/1.55);
      if(turning&&!ship.loop)onLoop?.();
      if(stage==='up')ship.roll=ship.loop>0&&ship.roll===1&&age<rollAt?1:Math.cos(Math.PI*ease(rollAt,rollAt+rollFor,age));else ship.roll=reached('sun')?-1:1;
      const spin=ship.loop>0?Math.sin(Math.PI*(1-ship.loop)):0,hurry=1+clamp(ship.vx/900+ship.vy/900,-.3,.4)+lit*.45+kick;
      kick=Math.max(0,kick-dt*.8);pace+=((hurry*(1-.62*spin))-pace)*Math.min(1,dt*4);const air=178*pace*(calm?.6:1);
      scroll+=air*dt;if(stage==='sun')ground=gapSpeed*Math.max(0,age-gapFrom);
      // Smoke from the engine that is truly gone. It keeps the shape of everything the player flies.
      trailClock+=dt;const gap=.034;
      while(trailClock>=gap){
        trailClock-=gap;const [bx,by]=spot(bad),[gx,gy]=spot(good),gone=stage==='sun'?ease(1,4.3,age):0;
        if(gone<1&&dice()>gone)trail.push({x:bx-4+dice()*8,y:by+dice()*8-4,r:mix(9,5,Math.max(lit*.4,gone)),age:0,life:mix(6.2,2.2,gone),dark:1,k:dice()*8|0,a:mix(.78,.42,Math.max(lit*.5,gone))});
        if(lit<.4&&dice()<.55)trail.push({x:gx,y:gy,r:5,age:0,life:3.2,dark:1,k:dice()*8|0,a:.4});
        if(lit>.6)trail.push({x:gx-12,y:gy,r:4.4,age:0,life:4.6,dark:0,k:dice()*8|0,a:.5});
        if(dice()<.3-gone*.3)sparks.push({x:bx,y:by,vx:-60-dice()*130,vy:-60+dice()*70,age:0,life:.3+dice()*.6});
      }
      if(stage==='spark')for(const cough of [.1,.42,catches])if(age>=cough&&age-dt<cough){
        const [gx,gy]=spot(good),big=cough===catches;for(let i=0;i<(big?10:7);i++)trail.push({x:gx-6-dice()*16,y:gy-7+dice()*14,r:7+dice()*7,age:0,life:2.6,dark:big?0:1,k:dice()*8|0,a:.75,vx:-70-dice()*110});
        for(let i=0;i<(big?26:10);i++)sparks.push({x:gx,y:gy,vx:-90-dice()*280,vy:-90+dice()*180,age:0,life:.25+dice()*.6,blue:big});if(big)kick=.9;
      }
      for(const p of trail){p.age+=dt;p.x-=(air-(p.vx||0))*dt;p.y-=6*dt}trail=trail.filter(p=>p.age<p.life&&p.x>-60);
      for(const p of spray){p.age+=dt;p.x+=(p.vx-air*.9)*dt;p.vy+=88*dt;p.y+=p.vy*dt}spray=spray.filter(p=>p.age<p.life);
      for(const p of sparks){p.age+=dt;p.x+=(p.vx-air*.5)*dt;p.vy+=150*dt;p.y+=p.vy*dt}sparks=sparks.filter(p=>p.age<p.life);
      if(!calm&&dice()<dt*(reached('sun')?.32:.5)&&wisps.length<4)wisps.push({x:1240,y:dice()<.3?20+dice()*50:430+dice()*110,r:200+dice()*240,v:2.6+dice()*1.4,k:dice()*8|0,a:.16+dice()*.16});
      for(const w of wisps)w.x-=air*w.v*dt;wisps=wisps.filter(w=>w.x>-420);
      const [sx,sy]=place(),friends=stage==='sun'&&age>1.2;
      for(const g of gulls){
        g.beat+=dt*(g.scare>0?15:g.vy<-14?10:5.4);g.scare=Math.max(0,g.scare-dt);
        const going=stage==='sun'&&age>leave+g.i*.34;
        let tx=gullHome[g.i][0]+Math.sin(clock*.37+g.i*2)*46,ty=gullHome[g.i][1]+Math.sin(clock*.53+g.i)*22;
        if(friends){tx=ship.x+escort[g.i][0]+Math.sin(clock*.6+g.i*2)*12;ty=Math.max(48,ship.y+escort[g.i][1]+Math.sin(clock*.9+g.i)*9)}
        if(going){tx=g.x-190;ty=g.y-150}
        const dx=g.x-sx,dy=g.y-sy,d=Math.hypot(dx,dy)||1;
        if(!friends&&d<118&&g.scare<=0){g.scare=1.5;g.vx=dx/d*300+60;g.vy=dy/d*260-90}
        const pull=g.scare>0?.5:going?.9:friends?1.7:.8;g.vx+=((tx-g.x)*pull-g.vx)*Math.min(1,dt*(g.scare>0?1:2.4));g.vy+=((ty-g.y)*pull-g.vy)*Math.min(1,dt*(g.scare>0?1:2.4));
        g.x+=g.vx*dt;g.y+=g.vy*dt;
      }
    }
    // Eight painted puffs of smoke, and eight of cloud, side by side in one picture.
    function puff(p,r,light){const im=pictures.puffs;if(ready(im))ctx.drawImage(im,p.k*128,light?128:0,128,128,p.x-r*1.75,p.y-r*1.75,r*3.5,r*3.5)}
    function strip(im,scale,y,offset,alpha=1){
      if(!ready(im))return;const w=im.naturalWidth*scale,h=im.naturalHeight*scale;let x=-((offset%w)+w)%w;
      ctx.globalAlpha=alpha;for(;x<W;x+=w)ctx.drawImage(im,x,y,w+.6,h);ctx.globalAlpha=1;
    }
    function glow(x,y,r,color,a){if(a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${color},${a})`);g.addColorStop(.35,`rgba(${color},${a*.38})`);g.addColorStop(1,`rgba(${color},0)`);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
    // A gull from the painting: its body, and one wing that beats from the shoulder.
    function gull(g){
      const im=pictures.gull;if(!ready(im))return;
      const k=.33*g.size,glide=g.scare<=0&&g.vy>-10,f=glide?.5+.17*Math.sin(g.beat*.5):.14+.86*Math.sin(g.beat);
      const wing=(part,beat,size,dx)=>{ctx.save();ctx.translate((41+dx)*2-72,47*2-100);ctx.transform(size,0,(1-Math.abs(beat))*-.16,beat*size,0,0);ctx.drawImage(im,part*144,0,144,142,-82,-94,144,142);ctx.restore()};
      ctx.save();ctx.translate(g.x,g.y-f*2.4);ctx.rotate(clamp(g.vy/420,-.4,.4));ctx.scale(k,k);
      wing(2,glide?f*.92:.14+.86*Math.sin(g.beat-.24),.86,4);ctx.drawImage(im,0,0,144,142,-72,-100,144,142);wing(1,f,1,0);ctx.restore();
    }
    // The sky painting has a fixed sun. Project its path onto the water
    // before the three cloud layers. No particles or input state are changed.
    function sunRoad(sway,rise){
      const sunX=fallback.has('sky')?763:761,sunY=(fallback.has('sky')?279:283)+sway*.4+rise*6,horizon=sunY+(fallback.has('sky')?59:75);
      ctx.save();ctx.globalCompositeOperation='lighter';
      glow(sunX,sunY,100+warm*45,'255,176,76',.24);
      ctx.save();ctx.translate(sunX,sunY);ctx.scale(1,.05);
      glow(0,0,334,'255,194,106',.26+warm*.13);ctx.restore();
      ctx.fillStyle='#ffe5ad';
      for(let i=0;i<72;i++){
        const phase=i*2.39996,t=calm?0:clock,depth=(i+.5)/72;
        const z=.14+depth*depth*.86;
        const y=horizon+z*190,x=sunX+Math.sin(phase+t*.39)*(14+z*95);
        ctx.globalAlpha=(.15+.14*Math.sin(phase*4+t*2.6))*(1-depth*.73);
        ctx.fillRect(x-z*15,y,3+z*(31+16*Math.cos(phase+t)),.5+z*1.5)
      }
      ctx.restore()
    }
    // Bank and engine pressure determine the visible length of each tip trail.
    function wingMist(){
      if(calm||stage==='fall'&&age<2.3)return;
      const lift=clamp(.11+Math.abs(ship.vy)*.0025+kick*.62+lit*.14+ship.loop*.46);
      const [x,y]=place(),length=120+160*lift;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle());
      ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
      for(const side of [-1,1]){
        const [sx,sy]=socket(side<0?2:3);
        const haze=ctx.createLinearGradient(sx,sy,sx-length,sy);
        haze.addColorStop(0,'#fff3d000');haze.addColorStop(.16,'#fff4dd');haze.addColorStop(1,'#fff4dd00');
        ctx.strokeStyle=haze;
        for(const broad of [true,false]){
          ctx.globalAlpha=lift*(broad?.09:.39);ctx.lineWidth=broad?6:1.2;
          ctx.beginPath();ctx.moveTo(sx,sy);
          ctx.bezierCurveTo(sx-48,sy+3*side,sx-length*.74,sy+side*10,sx-length,sy+side*13+ship.vy*.09);
          ctx.stroke()
        }
      }
      ctx.restore()
    }
    function drawShip(){
      const [x,y]=place(),im=pictures.ship,k=shipScale;ctx.save();ctx.translate(x,y);ctx.rotate(angle());
      if(ready(im)&&!fallback.has('ship')){
        const i=pose(),cell=im.naturalWidth/8,size=349.6;
        ctx.drawImage(im,(i%8)*cell,(i>>3)*cell,cell,cell,-size/2,-size/2,size,size)
      }else if(ready(im)){
        const flat=Math.abs(ship.roll)<.24?.24*(ship.roll<0?-1:1):ship.roll;ctx.scale(1,flat);
        const w=im.naturalWidth,h=im.naturalHeight/2;ctx.drawImage(im,0,0,w,h,-w*k/2,-h*k/2,w*k,h*k);
        if(lit>.02){ctx.globalAlpha=lit;ctx.drawImage(im,0,h,w,h,-w*k/2,-h*k/2,w*k,h*k);ctx.globalAlpha=1}
      }else{ctx.fillStyle='#f0dcc4';ctx.beginPath();ctx.ellipse(0,0,120,30,0,0,TAU);ctx.fill()}
      ctx.restore();
      const [bx,by]=spot(bad),[gx,gy]=spot(good);ctx.save();ctx.globalCompositeOperation='lighter';
      glow(bx,by,26,'255,122,40',(.3+.16*Math.sin(clock*23)*Math.sin(clock*9))*(stage==='sun'?1-ease(1,4.3,age):1));
      if(lit>.02){
        const f=.86+.14*Math.sin(clock*41)*Math.sin(clock*17),a=angle(),len=(46+kick*70)*f*lit;ctx.save();ctx.translate(gx,gy);ctx.rotate(a);
        const g=ctx.createLinearGradient(0,0,-len,0);g.addColorStop(0,`rgba(214,246,255,${.95*lit})`);g.addColorStop(.25,`rgba(96,190,255,${.62*lit})`);g.addColorStop(1,'rgba(70,120,255,0)');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(2,-6.4);ctx.quadraticCurveTo(-len*.4,-5.4,-len,0);ctx.quadraticCurveTo(-len*.4,5.4,2,6.4);ctx.closePath();ctx.fill();ctx.restore();
        glow(gx,gy,40+kick*46,'120,206,255',(.55+kick*.4)*lit*f);
      }
      ctx.restore();
    }
    function draw(){
      if(!ctx)return;
      const bw=canvas.width,bh=canvas.height,k=Math.max(bw/W,bh/H);
      ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#e9b3a4';ctx.fillRect(0,0,bw,bh);
      ctx.setTransform(k,0,0,k,(bw-W*k)/2,(bh-H*k)/2);ctx.imageSmoothingQuality='high';
      const im=pictures,sway=calm?0:(ship.y-240)*-.022,rise=climb;
      if(ready(im.sky))ctx.drawImage(im.sky,-14,-8+sway*.4+rise*6,W+28,H+16);
      sunRoad(sway,rise);
      strip(im.far,.575,292+rise*14+sway,scroll*.09);
      strip(im.mid,fallback.has('mid')?.6:.64,319+rise*30+sway*1.7,scroll*.36);
      if(stage==='sun'&&age>gapFrom){
        const x=W+16-ground,y=287+sway*1.7;
        if(ready(im.gap)&&x>-840){
          const old=fallback.has('gap'),gapScale=old?.52:822/im.gap.naturalWidth;
          ctx.drawImage(im.gap,x,y,im.gap.naturalWidth*gapScale,im.gap.naturalHeight*gapScale);
          ctx.save();ctx.globalCompositeOperation='lighter';
          (old?originalPanes:panes).forEach(([px,py],i)=>{const d=age-glassAt-flashes[i],a=d<0?0:d<.07?d/.07:Math.max(0,1-(d-.07)/.75),cx=x+px*gapScale,cy=y+py*gapScale,soft=.12+.08*Math.sin(clock*2.1+i*1.9);
            glow(cx,cy,9+a*24,'255,240,196',soft+a*.85);if(a>.02){ctx.strokeStyle=`rgba(255,250,226,${a})`;ctx.lineWidth=1.1;const l=6+30*a;ctx.beginPath();ctx.moveTo(cx-l,cy);ctx.lineTo(cx+l,cy);ctx.moveTo(cx,cy-l*.8);ctx.lineTo(cx,cy+l*.8);ctx.stroke()}});
          ctx.restore();
        }
      }
      // sunlight between the sky and the ship
      ctx.save();ctx.globalCompositeOperation='lighter';glow(750,281,250+warm*150,'255,206,132',.22+warm*.2);ctx.restore();
      for(const p of trail){
        const u=p.age/p.life,r=p.r*(1+u*(p.dark?2.9:1.5)),a=p.a*Math.min(1,p.age*9)*(1-u)*(p.dark?1:.8);ctx.globalAlpha=a;puff(p,r,!p.dark);
      }
      ctx.globalAlpha=1;for(const g of gulls)gull(g);
      wingMist();drawShip();
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
      for(const p of sparks){const a=1-p.age/p.life;ctx.strokeStyle=p.blue?`rgba(150,218,255,${a})`:`rgba(255,${150+90*a|0},70,${a})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke()}ctx.restore();
      for(const p of spray){const u=p.age/p.life,r=p.r*(1+u*1.4);ctx.globalAlpha=.75*(1-u);puff(p,r,true)}ctx.globalAlpha=1;
      strip(im.near,fallback.has('near')?.65:.75,392+rise*62+sway*3,scroll);
      if(ready(im.puffs))for(const w of wisps){ctx.globalAlpha=w.a;ctx.drawImage(im.puffs,w.k*128,128,128,128,w.x-w.r,w.y-w.r*.34,w.r*2,w.r*.68)}ctx.globalAlpha=1;
      if(!calm){ctx.strokeStyle='rgba(255,248,232,.2)';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<9;i++){const s=2.7+i%4*.6,x=W+80-((scroll*s+i*331)%(W+260)),y=60+(i*97)%360;ctx.moveTo(x,y);ctx.lineTo(x+38+pace*26,y)}ctx.stroke()}
      if(warm>.01){ctx.save();ctx.globalCompositeOperation='soft-light';ctx.fillStyle=`rgba(255,224,160,${warm*.3})`;ctx.fillRect(0,0,W,H);ctx.restore()}
      // out of the dark cockpit, through white cloud, into the air; and out again through too much sun
      if(stage==='fall'){const white=1-ease(.7,2.2,age),black=1-ease(0,.75,age);if(white>0){ctx.fillStyle=`rgba(255,244,232,${white})`;ctx.fillRect(0,0,W,H)}if(black>0){ctx.fillStyle=`rgba(5,7,14,${black})`;ctx.fillRect(0,0,W,H)}}
      if(stage==='sun'){const over=ease(fadeAt,endAt,age);if(over>0){ctx.save();ctx.globalCompositeOperation='lighter';glow(750,281,900,'255,226,170',over*.75);ctx.restore();ctx.fillStyle=`rgba(255,243,218,${over*over})`;ctx.fillRect(0,0,W,H)}}
    }
    // ---- wind, one cough, one engine. Quiet, and always under the voices.
    let nodes=null;
    function silence(){
      if(!nodes)return;const n=nodes;nodes=null;const t=n.context.currentTime;n.out.gain.cancelScheduledValues(t);n.out.gain.setTargetAtTime(0,t,.03);for(const s of n.sources)try{s.stop(t+.25)}catch{}
      root.setTimeout?.(()=>n.out.disconnect(),400);
    }
    let hush;
    function sound(audio,spoken=false){
      const c=audio?.context,fx=audio?.fx||0;if(!c||c.state==='closed'||!fx)return silence();
      if(nodes&&nodes.context!==c)silence();
      const t=c.currentTime;
      if(!nodes){
        if(!hush||hush.sampleRate!==c.sampleRate){hush=c.createBuffer(1,c.sampleRate*3,c.sampleRate);const d=hush.getChannelData(0);let s=77;for(let i=0;i<d.length;i++){s=Math.imul(s,1664525)+1013904223|0;d[i]=s/2147483648}}
        const out=c.createGain(),wind=c.createBufferSource(),band=c.createBiquadFilter(),windGain=c.createGain(),low=c.createBiquadFilter(),humGain=c.createGain(),a=c.createOscillator(),b=c.createOscillator(),d=c.createOscillator();
        out.gain.value=0;wind.buffer=hush;wind.loop=true;band.type='bandpass';band.frequency.value=420;band.Q.value=.8;windGain.gain.value=0;wind.connect(band);band.connect(windGain);windGain.connect(out);
        a.type='triangle';a.frequency.value=74;b.type='sawtooth';b.frequency.value=74.7;d.type='triangle';d.frequency.value=148.6;low.type='lowpass';low.frequency.value=330;humGain.gain.value=0;for(const o of [a,b,d])o.connect(low);low.connect(humGain);humGain.connect(out);out.connect(c.destination);
        for(const s of [wind,a,b,d])s.start(t);nodes={context:c,out,sources:[wind,a,b,d],wind:windGain,band,hum:humGain,low,pitch:[[a,74],[b,74.7],[d,148.6]],coughs:0};
      }
      const n=nodes,end=stage==='sun'?1-ease(fadeAt+.35,endAt-.12,age):1,start=stage==='fall'?ease(.6,2.4,age):1;
      n.out.gain.setTargetAtTime(fx*(spoken?.5:1)*end*start,t,.12);n.band.frequency.setTargetAtTime(330+190*pace+Math.sin(clock*.7)*60,t,.2);
      n.wind.gain.setTargetAtTime(mix(.35,.14,lit)*(.7+.3*pace),t,.2);n.hum.gain.setTargetAtTime(.05*lit,t,.12);n.low.frequency.setTargetAtTime(250+90*pace,t,.2);for(const [o,f] of n.pitch)o.frequency.setTargetAtTime(f*(.94+.06*pace),t,.25);
      if(stage==='spark'){
        const due=[.1,.42,catches].filter(v=>age>=v).length;
        while(n.coughs<due){const big=++n.coughs===3,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),o=c.createOscillator(),og=c.createGain(),len=big?.9:.17;
          s.buffer=hush;f.type='lowpass';f.frequency.setValueAtTime(big?1500:900,t);f.frequency.exponentialRampToValueAtTime(130,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(big?.24:.2,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(f);f.connect(g);g.connect(n.out);s.start(t,n.coughs*.4);s.stop(t+len+.02);
          o.type='triangle';o.frequency.setValueAtTime(big?58:96,t);o.frequency.exponentialRampToValueAtTime(big?84:44,t+len);og.gain.setValueAtTime(0,t);og.gain.linearRampToValueAtTime(.17,t+.012);og.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(og);og.connect(n.out);o.start(t);o.stop(t+len+.02)}
      }else n.coughs=stage==='up'||stage==='sun'?3:0;
    }
    return {enter,step,draw,sound,silence,loop(){wantLoop=true},
      set calm(v){calm=!!v},
      get oneEngine(){return stage==='spark'&&age>=catches||reached('up')},
      // The title comes up out of the cloud and leaves once the ship is in the sun.
      get titled(){return stage==='fall'?age>2.1:stage==='sun'?age<1.5:true},
      get hinted(){return stage==='fall'?age>3.2:stage==='glide'&&age<8},
      get state(){return {stage,age,ship:{...ship},at:place(),angle:angle(),lit,climb,pace,trail:trail.length,gulls:gulls.map(g=>[g.x,g.y])}}};
  }
  const api={create,prepare,files:Object.values(files).map(f=>folder+f),order};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StarfighterLastFlight=api;
})(typeof window==='object'?window:globalThis);
