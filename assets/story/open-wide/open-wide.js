/* The film screen. Last Signal films play through reel.js. The older ones below run on a pauseable clock with two player cues.
   Opening plates fill a 1400 x 560 frame. Impacts are drawn in camera space. */
(function(root){
  'use strict';
  const W=1400,H=560,FIRE=2,BANK=11.8,END=16;
  const limit=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{const u=limit(n);return u*u*(3-2*u)};
  const rnd=n=>{const v=Math.sin(21.716*n+4.81)*43758.55;return v-Math.floor(v)};
  const sacs=[[873,335,76],[1018,340,60],[1126,337,49],[1211,333,41],[1285,332,34],[1344,329,30]];
  const exit=()=>root.location.assign('index.html?nointro');
  const radio=pack=>{
    // Existing traffic and hospital calls have matching recordings. New dialogue uses captions.
    const call=(id,name,art,at,line,on)=>({voice:'OW.'+id,text:true,name,art,at,line,on,rest:.26});
    const kira=(id,line,on)=>call(id,'KIRA  //  PEREGRINE','visor',[777,232],line,on);
    const mara=(id,line,on)=>call(id,'MARA  //  CARRIER NINE','mara',[595,749],line,on);
    return {...pack,calls:[
      ...pack.calls.filter(c=>c.on==='start'),
      mara(1,'Kira, passenger deck! They’re coming through the glass!','glass'),
      kira(2,'Mara, open the bay. I’m coming in with pods.','pods'),
      mara(3,'Kira, the thing that tore the ferry in half just picked up our trail.','warning'),
      ...pack.calls.filter(c=>c.on==='behind'),
      kira(4,'Mercy Four. Follow my lights.','safe'),
      call(5,'THE CONDUCTOR  //  BEACON ZERO','heart',[700,800],'Carrier Nine, you are facing the wrong way.','safe'),
      mara(6,'Kira? I’m still in reverse.','safe')
    ]}
  };
  function load(file){
    const img=new Image();img.src='assets/story/'+file;return img
  }
  const ready=im=>im.complete&&im.naturalWidth>0;
  function plate(c,im,half,x=0,y=0,w=W,h=H){
    if(ready(im))c.drawImage(im,0,half*im.naturalHeight/2+1,im.naturalWidth,im.naturalHeight/2-2,x,y,w,h)
  }
  function glow(c,x,y,r,color,power){
    if(power<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=limit(power);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
  }
  function dot(c,x,y,w,h,a,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()
  }
  // Sample broken shell, tissue and blood from the deck shot for the fragments.
  const scraps=[[1097,198,112,96],[987,271,70,82],[1144,438,120,95],[1546,156,84,103],[1711,432,49,62]];
  function shard(im,i){
    const tile=document.createElement('canvas');tile.width=96;tile.height=72;
    const c=tile.getContext('2d'),[x,y,w,h]=scraps[i%5];
    c.beginPath();c.moveTo(3,40);c.lineTo(26,17);c.lineTo(39,18);c.lineTo(89,1);
    c.lineTo(74,34);c.lineTo(94,56);c.lineTo(52,51);c.lineTo(32,71);c.closePath();
    c.clip();c.drawImage(im,x,y,w,h,0,0,96,72);
    return tile
  }
  // Store the surface tears and ejected material once. Ballistic time is relative to each sac.
  function rupture([x,y,r],index){
    const torn=new Path2D(),spray=[],jets=[];
    for(let i=0;i<71;i++){
      const a=i*2*Math.PI/71,k=r*(.74+rnd(i+index*123)*.19+.12*Math.sin(3*a+index)+.06*Math.cos(a*9));
      torn.lineTo(Math.cos(a)*k,Math.sin(a)*k*.9)
    }
    torn.closePath();
    for(let i=0;i<10;i++){
      const seed=index*29+i;
      jets.push({a:rnd(seed+71)*Math.PI*2,w:3+rnd(seed)*9,duration:.19+rnd(seed*32)*.46,speed:130+rnd(seed*53)*365})
    }
    for(let i=0;i<176;i++){
      const seed=index*200+i+1,angle=rnd(seed)*2*Math.PI;
      const speed=120+870*rnd(seed*2.41),size=.85+Math.pow(rnd(seed*3.13),5)*12;
      spray.push({vx:speed*Math.cos(angle)-110,vy:speed*Math.sin(angle)-80,spin:rnd(seed*7)*20-10,size,
        life:.38+rnd(53+seed)*1.2,chunk:i%8===0,col:['#390114','#a61424','#60001a','#d12526','#850019'][i%5]})
    }
    return {x,y,r,at:FIRE+.12+.15*index,torn,spray,jets,index}
  }
  function burst(c,s,age,calm,art){
    const {x,y,r,spray,torn,index,jets}=s;
    if(age<0){glow(c,x,y,r*1.4,'#e61b21',.15+.7*ease((age+.2)*5));return}
    c.save();c.translate(x,y);
    const k=.15+.88*ease(age/.075);
    c.scale(k,k);
    c.save();c.clip(torn);c.rotate(.87*index);
    c.drawImage(art.attack,782+index%3*40,248,220,216,-r*1.18,-r*1.18,r*2.36,r*2.36);
    const stain=c.createRadialGradient(0,0,r*.1,0,0,r);
    stain.addColorStop(0,'#0d0007fc');stain.addColorStop(.5,'#30010ac2');stain.addColorStop(1,'#5b00111a');
    c.fillStyle=stain;c.fillRect(-r*1.2,-r*1.2,r*2.4,r*2.4);c.restore();
    c.lineWidth=2.7;c.strokeStyle='#47000cb5';c.stroke(torn);
    if(ready(art.rupture)){
      c.save();c.rotate((index%3-1)*.34);
      c.drawImage(art.rupture,-r*1.29,-r*1.22,r*2.58,r*2.72);c.restore()
    }
    // Tendons still connected to the shell sag as the sac drains.
    for(let i=0;i<7;i++){
      const f=rnd(i+index*19+1),off=(f-.5)*r*1.4,end=Math.min(421-y,r*(.78+ease(age*1.7)*2*rnd(i+1)));
      c.beginPath();c.moveTo(off,r*.35);c.bezierCurveTo(off+r*.43,r,off-r*.18,r*.7,off,end);
      c.strokeStyle=i%2?'#840518':'#400011';c.lineWidth=1+6*f;c.stroke();
      c.lineWidth=.85;c.strokeStyle='#ff817569';c.stroke();
      dot(c,off,end,1+f*4,2+f*6,0,'#7a0314')
    }
    // The falling blood sheet narrows into cords, then pools between the rails.
    const wet=ease(age*3.4),floor=429-y+index*7;
    for(let i=0;i<4;i++){
      const off=r*(rnd(index*47+i+6)-.5)*1.3;
      const tail=Math.min(floor,r*.35+age*110+530*age*age);
      const size=(.08+.13*rnd(i+17))*r*(1-.73*ease(age*.64));
      const sway=calm?0:Math.sin(age*11+i)*size*.7;
      c.beginPath();c.moveTo(off,r*.29);
      c.bezierCurveTo(off+sway,r*.73,off-sway,tail*.86,off,tail);
      c.lineCap='round';c.lineWidth=size;c.strokeStyle='#5a0314';c.stroke();
      c.lineWidth=size*.43;c.strokeStyle='#ab0a1c';c.stroke();
      c.lineWidth=size*.09;c.strokeStyle='#fb776d';c.stroke();
      if(tail===floor){
        const w=r*(.39+.52*wet)*(.86+rnd(i+23)*.45);
        dot(c,off,floor+i*3,w,.09*w,-.025,'#480111e8');
        dot(c,off-w*.31,floor+i*3,w*.5,.013*w,-.025,'#ff493d88')
      }
    }
    if(!calm)for(const jet of jets){
      const u=age/jet.duration;if(u>=1)continue;
      const reach=r*.68+jet.speed*age,bend=age*age*290;
      c.save();c.rotate(jet.a);c.globalAlpha=limit((1-u)*2.4);
      const w=jet.w*(1-.68*u);
      c.beginPath();c.moveTo(r*.44,0);c.quadraticCurveTo(reach*.68,-jet.w*.45,reach,bend);
      c.lineWidth=w*1.5;c.strokeStyle='#5b0010';c.stroke();
      c.lineWidth=w*.87;c.strokeStyle='#a80921';c.stroke();
      c.lineWidth=w*.14;c.strokeStyle='#ff8c78a8';c.stroke();
      dot(c,reach,bend,w*1.65,w,0,'#97041b');c.restore()
    }
    c.restore();
    glow(c,x,y,r*2.6,'#ff6425',(calm?.3:1)*limit(1-age/.25));
    c.save();
    for(let i=0;i<spray.length;i++){
      const b=spray[i];
      if(age>b.life||calm&&i%3)continue;
      const t=calm?.095:age,d=t/(1+.62*t),bx=x+b.vx*d,by=y+b.vy*d+470*t*t;
      if(by< -50||bx>W+60||bx< -50)continue;
      const floor=390+rnd(i)*165,landed=by>floor;
      const w=b.size,phi=Math.atan2(b.vy+940*t,b.vx);
      c.globalAlpha=limit((b.life-age)*4);
      if(landed){dot(c,bx,floor,w*2.7,w*.57,0,b.col);continue}
      if(b.chunk){
        const l=6+w*3.4;
        c.save();c.translate(bx,by);c.rotate(t*b.spin);
        if(i%16&&ready(art.rupture)){
          c.beginPath();c.moveTo(-l*.89,-l*.17);
          c.bezierCurveTo(-l*.34,-l*.83,l*.5,-l*.81,l*.78,-l*.38);
          c.lineTo(l*.48,-l*.07);c.lineTo(l*.92,l*.45);
          c.quadraticCurveTo(l*.21,l*.2,-l*.45,l*.7);c.closePath();c.clip();
          c.drawImage(art.rupture,44,200,118,130,-l,-l*.74,l*2,l*1.48);
        }
        else c.drawImage(art.scraps[i%5],-l,-l*.65,2*l,l*1.3);
        c.restore()
      }else{
        const h=w*(.75+2.25*limit(1-t*3));
        dot(c,bx,by,h,w*.62,phi,b.col);
        if(w>3)dot(c,bx,by-w*.31,h*.44,w*.07,phi,'#ff9781')
      }
    }
    c.restore()
  }
  function sparks(c,time,x,y,count,force){
    c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
    for(let i=1;i<=count;i++){
      const u=force?time/(.3+rnd(i)*1.6):(rnd(i)+time*(.15+.45*rnd(41+i)))%1;
      if(u<0||u>=1)continue;
      const a=rnd(i*16)*6.28,r=u*(140+960*rnd(i+41)),vx=Math.cos(a),vy=Math.sin(a);
      const px=force?x+vx*r:W*rnd(101+i)+u*84,py=force?y+vy*r:H*(1-u);
      const l=force?34*(1-u):4;
      c.globalAlpha=(1-u)*.79;c.strokeStyle=i%2?'#ff884d':'#ffce88';c.lineWidth=1+2*rnd(i+97);
      c.beginPath();c.moveTo(px,py);c.lineTo(px+(force?vx*l:1),py+(force?vy*l:-l));c.stroke()
    }
    c.restore()
  }
  function scene(c,art,holes,t,clock,calm,bank){
    const shot=t<4?'worm':t<5.6?'deck':t>=8.35&&t<10.72?'mara':t<BANK?'nine':'crash';
    const since=t-FIRE,hit=t-BANK;
    c.fillStyle='#04060a';c.fillRect(0,0,W,H);
    c.save();
    if(!calm){
      // Cut from the trapped deckhand to the full length of the gun barrel.
      let zoom=1,fx=700,fy=280,shake=0;
      if(shot==='worm'){
        zoom=t<.62?1.95-t*.21:1.014+.27*(1-ease((t-.62)/1.25));fx=t<.62?280:542;fy=t<.62?407:269;
        shake=since>=0?7*limit(1.1-since):0
      }else if(shot==='deck'){zoom=1+.11*ease((t-4)/1.6);fx=728;fy=190}
      else if(shot==='mara'){zoom=1+.08*ease((t-8.35)/2.37);fx=452;fy=168}
      else if(shot==='nine'){zoom=1+.48*(1-ease((t-5.6)/4.3));fx=1123;fy=212}
      else {zoom=1.23-.23*ease(hit/1.6);fx=384;shake=12*limit(1-hit/.7)}
      c.translate(fx+Math.sin(t*141)*shake,fy+Math.sin(t*181)*shake*.5);c.scale(zoom,zoom);c.translate(-fx,-fy)
    }
    if(shot==='worm'){
      c.drawImage(art.attack,0,0,W,H);
      if(!calm)sparks(c,clock,0,0,63,false);
      for(const s of holes)burst(c,s,t-s.at,calm,art);
      if(since<0){
        glow(c,501,272,160,'#45ccff',.44*ease(t*.75));
        if(!calm)glow(c,501,272,57,'#bbf8ff',(.6+.3*Math.cos(clock*9))*ease(t*.75))
      }else{
        const end=501+173*limit(since/.12),fade=limit(1.3-since*1.6);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=fade;c.lineCap='round';
        for(const [width,color] of [[65,'#1e80fb13'],[39,'#1e80fb28'],[19,'#38deff88'],[7,'#c7feff']]){
          c.beginPath();c.moveTo(501,272);c.lineTo(end,265);c.lineWidth=width;c.strokeStyle=color;c.stroke()
        }
        c.restore();glow(c,501,272,131,'#32bfff',fade);glow(c,end,265,143,'#70ddff',fade);
        if(!calm)sparks(c,since,599,265,102,true)
      }
    }else if(shot==='deck'){
      c.drawImage(art.payoff,0,0,W,H);
      for(const s of art.drained)burst(c,s,t-3.15,calm,art);
      if(!calm)sparks(c,clock,0,0,116,false);
      glow(c,514,144,230,'#ff6418',.32)
    }else if(shot==='mara'){
      c.drawImage(art.mara,0,0,W,H);
    }else if(shot==='nine'){
      c.drawImage(art.nine,0,0,W,H);
      glow(c,1110,117,63,'#ff9820',.3+.21*Math.cos(clock*3));
      // Successive city blocks brown out as the jaws close over Kite.
      for(let i=0;i<8;i++)glow(c,1048+i*32,217+21*Math.sin(i),58,'#ffb337',.53*limit(1+i*.45-(t-5.6)));
      if(!calm&&ready(art.ferry)){
        for(let i=0;i<3;i++){
          const x=W+120-((clock-5.6)*(236+i*105)+450*i)%2100,y=423+i*42,w=120+i*46;
          c.drawImage(art.ferry,x,y,w,w*.31);glow(c,x+w,y+w*.15,63,'#418bff',.55)
        }
      }
    }else{
      c.drawImage(art.reverse,0,0,W,H);
      if(!calm)sparks(c,hit,340,238,245,true);
      glow(c,341,232,375,'#ff7929',.22+limit(1-hit*1.8));
    }
    c.restore();
    if(t>10.7&&hit<.75){
      const u=hit<0||calm?0:ease(hit/.75),x=calm?220:220*ease(t-10.7)+u*W;
      const y=382+bank*u*(bank<0?287:124)+(calm?0:6*Math.sin(clock*3));
      c.save();c.translate(x,y);c.rotate(bank*u*.21);c.scale(2.2,2.2);
      art.fighter(c,0,calm?0:bank*Math.sin(u*Math.PI),clock,calm);
      glow(c,-44,0,50,'#36dfff',.72);c.restore()
    }
    if(shot==='crash'&&hit>1.57){
      c.save();const a=ease((hit-1.57)/.42);
      c.globalAlpha=a*.68;c.fillStyle='#050812';c.fillRect(0,0,W,H);
      c.globalAlpha=a;c.textAlign='center';c.shadowColor='#000d';c.shadowBlur=16;
      c.fillStyle='#ffb37c';c.font='700 25px Oxanium';c.fillText('S T A R F I G H T E R     /     L A S T   S I G N A L',700,210);
      c.font='700 109px Oxanium';c.fillStyle='#fff9ed';c.fillText('LAST SIGNAL',700,330);
      c.restore()
    }
    if(t>15.72){c.fillStyle='rgba(5,8,16,'+ease((t-15.72)/.28)+')';c.fillRect(0,0,W,H)}
  }

  // Redlash's surgery and the door impact only appear in the paused storyboard.
  function meridianPanel(c,im,pinned,t,clock,calm){
    c.save();
    const x=pinned?1120:1176,y=pinned?270:230;
    if(!calm){
      const zoom=pinned?1+.24*ease((t-.45)/2.8):1+.32*(1-ease(t/3.6));
      const jolt=pinned?11*limit(1-t/.52)*Math.sin(t*155):0;
      c.translate(570+jolt,264);c.scale(zoom,zoom);c.translate(-570,-264)
    }
    plate(c,im,pinned?1:0);
    glow(c,x,y,147,'#ff4022',calm?.25:.32+.22*Math.cos(clock*7));
    if(!calm){
      sparks(c,pinned?t:clock,275,213,pinned?180:32,pinned);
      if(pinned)glow(c,263,210,369,'#ffb449',limit(1-t*2.6))
    }
    c.restore()
  }
  function railPanel(c,art,mode,t,clock,calm){
    c.save();
    if(mode==='train'){
      c.drawImage(art.rail,calm?-35:-90*ease(t/4.65),-104,1490,838);
      if(!calm)sparks(c,clock,0,0,68,false);
      c.translate(calm?325:60+318*ease(t/3.6),calm?230:146+96*ease(t/3)+5*Math.sin(clock*4));
      c.scale(2.8,2.8);art.fighter(c,0,calm?0:.35*Math.cos(t),clock,calm);
      glow(c,-47,0,76,'#63eaff',.84)
    }else if(mode==='press'){
      if(!calm){
        const z=1+.42*(1-ease((t-1.26)/.5));
        c.translate(700,392+Math.sin(t*120)*14*limit(1-Math.abs(t-1.64)*3));
        c.scale(z,z);c.translate(-700,-392)
      }
      plate(c,art.panel,0);
      if(!calm){
        const pulse=limit((1.56-t)*4)*Math.pow(Math.abs(Math.sin(t*5)),5);
        for(const x of [390,654,983,1145])glow(c,x,402,94,'#ff2412',pulse*.83);
        if(t>1.55)sparks(c,t-1.55,683,405,246,true)
      }
    }else{
      const light=ease((t-2.2)/.42),drop=ease((t-5.4)/1.1);
      if(!calm){
        const z=1+.33*ease((t-2.2)/2.8)+drop*.22;
        c.translate(936,178-282*drop);c.scale(z,z);c.translate(-936,-178)
      }
      plate(c,art.panel,1);
      if(light<1){
        // Keep the broken rail and cockpit visible while the tank is dark.
        const shadow=c.createLinearGradient(200,0,1300,120);
        shadow.addColorStop(0,'#01081369');shadow.addColorStop(.52,'#010813fe');
        shadow.addColorStop(.74,'#010813fe');shadow.addColorStop(1,'#010813a8');
        c.save();c.globalAlpha=1-light;c.fillStyle=shadow;c.fillRect(0,0,W,H);c.restore()
      }
      glow(c,270,200,106,'#75ebff',light);
      if(light){
        const y=calm?178:178+26*Math.sin((t-2.2)*2.3);
        c.globalCompositeOperation='lighter';
        c.fillStyle='rgba(105,224,255,'+(.092*light)+')';
        c.beginPath();c.moveTo(270,200);c.lineTo(936,y-84);c.lineTo(936,y+84);c.fill();
        glow(c,924,y,110,'#75ddff',.31*light);
        glow(c,896,y-7,12,'#c5ffff',light);
        c.globalCompositeOperation='source-over'
      }
      c.restore();c.save();
      if(drop){
        const water=c.createLinearGradient(0,0,0,H);
        water.addColorStop(0,'#8ff8ff');water.addColorStop(.25,'#075371');water.addColorStop(1,'#041026');
        c.globalAlpha=drop;c.fillStyle=water;c.fillRect(0,calm?0:H*(1-drop),W,H)
      }
    }
    c.restore()
  }
  const missions=[
    ['opening','Exodus Lane'],
    ['meridian','Shattered Meridian','LOCK CYCLES','locks','Lens recovered.','A spare for Nine’s collar. The shipping tag reads CINDER RAIL.'],
    ['cinder','Cinder Rail','LADLES','pours','Into the deep.','The calf followed Kira’s lamp. If Nine does the same, Mara can steer Kite Station home.'],
    ['pelagic','Pelagic Trench','LATCH','method','Calf rescued.','He follows the last light he sees. If we can steer him, we can steer Nine.'],
    ['vesper','Crystal Vesper','LAMP','light','Duct breached.','Nine is loading the dock crews. Get them out at Iron Orchard.'],
    ['orchard','Iron Orchard','FIRST PASS','early','All five pods clear.','The crew has the ramp. Kira’s way into Nine is through the mouth.'],
    ['hollow','Hollow Engine','LUNGES','lunges','Nine is free.','The grow lamps work. Nine turns back toward the carriers that answered.'],
    ['necropolis','Necropolis Relay','DISHES LIT','dishes','Nine is hidden.','Beacon Zero just launched another Echo. The recording lab is at Long Vigil.'],
    ['vigil','Long Vigil','PLAYBACKS','calls','The line is live.','The Silent Embassy answered in Kira’s voice. Follow the transmission.'],
    ['embassy','Silent Embassy','CRUSHED','crushed','The launch is clear.','Mercy Four is following a second Peregrine into Helios Scar.'],
    ['helios','Helios Scar','DODGES','evaded','One city heard us.','The ring threw the pulse back. Catch Mercy Four before it reaches the black hole.'],
    ['eventide','Eventide Engine','LINE SHOTS','throws','Mercy Four is clear.','Mara has the tow on tape. Kite Station has a freight yard full of cranes.'],
    ['kite','Kite Station','PANES','panes','The hook is away.','Nine is on the line. Follow the cable to Beacon Zero.'],
    ['tether','Tether Line','MISSED KICKS','misses','The hook is in.','One strand down. Four still holding. Get to the fasteners before the Conductor tears free.'],
    ...(root.StarfighterApproach?.missions||[]),...(root.StarfighterFinale?.missions||[])
  ];
  function create(o){
    const d=document.createElement('dialog'),sfx=o.sfx,score=root.StarfighterScore?.create();
    d.id='open-wide';d.setAttribute('aria-label','Last Signal · Exodus Lane');
    d.innerHTML=`
      <div class="ow-frame">
        <div class="ow-top">
          <div><strong>EXODUS LANE</strong><span>01 / LAST SIGNAL</span></div>
          <div class="ow-actions">
            <button data-id="sound">SOUND</button><button data-id="pause">PAUSE</button>
            <button data-id="skip">SKIP TO FLIGHT ›</button><button data-id="exit">MENU</button>
          </div>
        </div>
        <canvas width="1400" height="560" aria-label="Launch rail of the Peregrine"></canvas>
        <div class="ow-strip">
          <div class="ow-face" hidden></div>
          <div class="ow-lines" aria-live="polite"><span class="ow-name"></span><div class="ow-copy"></div></div>
          <button class="ow-primary" data-id="go" hidden></button>
        </div>
        <div class="ow-progress"></div>
      </div>
      <div class="ow-report" hidden>
        <b>01 / EXODUS LANE &nbsp; + &nbsp; ALL CLEAR</b>
        <h2>Mercy Four is safe.</h2>
        <p>Redlash broke away. Nine is still in reverse.</p>
        <dl><div><dt>SHIPS FREED</dt><dd></dd></div><div><dt>PODS TOWED</dt><dd></dd></div>
          <div><dt>ARMS CUT</dt><dd></dd></div><div><dt>KILLS</dt><dd></dd></div><div><dt>SCORE</dt><dd></dd></div></dl>
        <div class="ow-actions"><button class="ow-primary" data-id="next">02 / SHATTERED MERIDIAN ›</button>
          <button data-id="replay">REPLAY OPENING</button>
          <button data-id="retry">FLY AGAIN</button><button data-id="menu">MAIN MENU</button></div>
      </div>`;
    o.host.appendChild(d);
    const el=selector=>d.querySelector(selector),btn=id=>el('[data-id="'+id+'"]');
    const frame=el('.ow-frame'),report=el('.ow-report'),canvas=el('canvas'),c=canvas.getContext('2d');
    const face=el('.ow-face'),name=el('.ow-name'),copy=el('.ow-copy'),bar=el('.ow-progress'),go=btn('go');
    const trench=o.pelagic&&root.StarfighterPelagic.film(load,o.paintFighter);
    const crystal=o.vesper&&root.StarfighterVesper.film(load,o.paintFighter);
    const approach=o.approach?.film(load,o.paintFighter);
    const tether=o.tether&&root.StarfighterTow.film(load);
    const kite=o.kite&&o.kite.film(load);
    const eventide=o.eventide&&root.StarfighterEventide.film(load,o.paintFighter);
    const helios=o.helios&&root.StarfighterHelios.film(load);
    const embassy=o.embassy&&root.StarfighterAmbush.film(load);
    const vigil=o.vigil&&root.StarfighterVoiceLab.film(load);
    const necropolis=o.necropolis&&root.StarfighterNecropolis.film(load);
    const hollow=o.hollow&&root.StarfighterHollow.film(load,o.paintFighter);
    const mill=o.orchard&&root.StarfighterOrchard.film(load),sequence=approach||tether||kite||eventide||helios||embassy||vigil||necropolis||hollow||mill||crystal;
    const third=o.cinder,chase=o.meridian||third||trench||sequence;
    const art=sequence?sequence.art:trench?trench.art:third?{panel:load('open-wide/cinder.png'),rail:load('../levels/level-02-cinder-rail.png'),fighter:o.paintFighter}:
      chase?{panel:load('open-wide/meridian.png')}:{
      attack:load('open-wide/Launch-Rail.webp'),payoff:load('open-wide/Clear-Deck.webp'),
      nine:load('open-wide/Carrier-Nine.webp'),reverse:load('open-wide/Reverse.webp'),
      rupture:load('../enemies/exodus/Rupture.webp'),
      ferry:load('exodus/ferry-v314.webp'),fighter:o.paintFighter,mara:load('open-wide/Big-Sis.webp')};
    art.kira=load('pilot.png');
    const holes=chase?[]:sacs.map(rupture);
    if(!chase)art.drained=[[1163,307,20],[1212,304,20],[1256,300,18],[1296,294,16]].map(rupture);
    let t,clock,last,paused,fired,bank,raf,beat,failed,resumeFight=null;
    let diving=false,lit=false,plunge=false;
    let interlude,sent=false;
    const mode=()=>diving?'ending':resumeFight?interlude:'entry';

    const mission=approach?14+o.approach.index:tether?13:kite?12:eventide?11:helios?10:embassy?9:vigil?8:necropolis?7:hollow?6:mill?5:crystal?4:trench?3:third?2:o.meridian?1:0;
    const nextMission=missions[mission+1],route=missions[mission][0],script=root.StarfighterLastSignal;
    // A Last Signal film may borrow a few seconds from any older film until its own picture is painted.
    const borrowed={};
    function oldFilm(id){
      return borrowed[id]||=id===route&&sequence?sequence:id===route&&trench?under(trench):makeFilm(id)
    }
    const under=film=>({sheets:mode=>film.sheets(mode==='ending'),draw:(c,mode,t,clock,calm,tools)=>film.draw(c,mode==='ending',t,clock,calm,tools)});
    function makeFilm(id){
      const fighter=o.paintFighter;
      if(id==='opening'){
        const set=chase?{attack:load('open-wide/Launch-Rail.webp'),payoff:load('open-wide/Clear-Deck.webp'),nine:load('open-wide/Carrier-Nine.webp'),
          reverse:load('open-wide/Reverse.webp'),rupture:load('../enemies/exodus/Rupture.webp'),ferry:load('exodus/ferry-v314.webp'),
          mara:load('open-wide/Big-Sis.webp'),fighter,drained:[]}:art,sacks=chase?sacs.map(rupture):holes;
        const sheets=[set.attack,set.payoff,set.nine,set.mara,set.reverse];
        return {sheets:()=>sheets,draw(c,mode,t,clock,calm){
          if(!set.scraps)set.scraps=scraps.map((_,i)=>shard(set.attack,i));
          scene(c,set,sacks,t,clock,calm,t>=BANK?-1:0)
        }}
      }
      if(id==='meridian'){const panel=load('open-wide/meridian.png');return {sheets:()=>[panel],draw:(c,mode,t,clock,calm)=>meridianPanel(c,panel,mode==='pin',t,clock,calm)}}
      if(id==='cinder'){
        const set={panel:load('open-wide/cinder.png'),rail:load('../levels/level-02-cinder-rail.png'),fighter};
        return {sheets:mode=>[mode==='train'?set.rail:set.panel],draw:(c,mode,t,clock,calm)=>railPanel(c,set,mode,t,clock,calm)}
      }
      if(id==='pelagic')return under(root.StarfighterPelagic.film(load,fighter));
      if(id==='kite')return (o.kite||root.StarfighterHomefront.create()).film(load);
      const owner={vesper:'Vesper',orchard:'Orchard',hollow:'Hollow',necropolis:'Necropolis',vigil:'VoiceLab',embassy:'Ambush',helios:'Helios',eventide:'Eventide',tether:'Tow'}[id];
      return owner?root['Starfighter'+owner].film(load,fighter):(root.StarfighterApproach.create(id)||root.StarfighterFinale.create(id)).film(load,fighter)
    }
    const reel=script?root.StarfighterReel?.create(o,{c,load,ready,oldFilm,frame}):null;
    const ending=()=>o.ending?.()||null;
    if(chase){
      const [id,title,label,,headline,summary]=missions[mission],number=String(mission+1).padStart(2,'0');
      d.classList.add('ow-'+id);
      d.setAttribute('aria-label','Last Signal · '+title);
      el('.ow-top span').textContent=number+' / LAST SIGNAL';
      btn('next').hidden=!nextMission;
      if(nextMission)btn('next').textContent=String(mission+2).padStart(2,'0')+' / '+nextMission[1].toUpperCase()+' ›';
      btn('replay').textContent='REPLAY MISSION';
      if(!nextMission)btn('replay').classList.add('ow-primary');
      btn('retry').textContent='FLY AGAIN';
      el('.ow-report b').textContent=number+' / '+title.toUpperCase()+'  +  ALL CLEAR';
      el('.ow-report h2').textContent=headline;
      el('.ow-report p').textContent=summary;
      const labels=['KILLS',label,'HULL LEFT','SECONDS','SCORE'];
      report.querySelectorAll('dt').forEach((field,i)=>{field.textContent=labels[i]})
    }
    const train=[
      [0,'DR. SEN   /   RESEARCH','The lens came off that freight train.'],
      [2.1,'MARA   /   CARRIER NINE','Want me to stop it?'],
      [4.65,'KIRA   /   PEREGRINE','Keep it moving. I’m stealing the last car.','kira']
    ];
    const press=[
      [0,'DR. SEN   /   RESEARCH','Four heartbeats. Still going.'],
      [1.6,'KIRA   /   PEREGRINE','Count again.','kira']
    ];
    const dive=[
      [0,'KIRA   /   PEREGRINE','Something just knocked.','kira'],
      [2.2,'MARA   /   CARRIER NINE','Give me some light.'],
      [2.65,'DR. SEN   /   RESEARCH','A baby carrier. It’s following your light!'],
      [5.4,'KIRA   /   PEREGRINE','Come on, little one. This way.','kira'],
      [5.6,'04   /   PELAGIC TRENCH','']
    ];
    const repair=[
      [0,'REDLASH   /   SURGERY DECK','That’s the arm I shot off.','kira'],
      [2.15,'DR. SEN   /   RESEARCH','Those stitches are human tendons.'],
      [4.65,'KIRA   /   PEREGRINE','Find me a door.','kira']
    ];
    const impact=[
      [0,'BLAST DOOR 09   /   SEALED','Got you.','kira'],
      [1.05,'DR. SEN   /   RESEARCH','Its heart’s exposed. Hit it!']
    ];
    const opening=[
      [0,'LAUNCH RAIL   /   KITE STATION','Get it off me!'],
      [FIRE,'PEREGRINE   /   NOSE CANNON',''],
      [4,'DECK CREW','Go! Go! Go!'],
      [5.6,'BIG SIS   /   MARA','Kira? How much room have I got behind me?','mara'],
      [8.25,'KIRA   /   PEREGRINE','Which ship are you in?','kira'],
      [9.95,'BIG SIS   /   MARA','The big one.','mara'],
      [BANK,'CARRIER NINE   /   REVERSE',''],
      [12.38,'KIRA   /   PEREGRINE','Plenty now.','kira'],
      [14.15,'01   /   EXODUS LANE','Shoot the boarders off the evacuation ships.']
    ];
    const soundText=()=>{btn('sound').textContent=o.muted()?'SOUND OFF':'SOUND ON'};
    const film=()=>d.open&&d.dataset.view==='film';
    const duration=()=>approach?approach.duration?.[mode()]??(resumeFight?5.6:4.8):tether?tether.duration[mode()]:kite?(diving?29.5:5.1):eventide?(diving?13.8:resumeFight?3.4:5.1):helios?(diving?17.6:5.3):embassy?embassy.duration[mode()]:vigil?(diving?13.8:resumeFight?4.9:5.18):
      necropolis?(diving?16.5:resumeFight?9.65:4.65):
      hollow?(diving?26:4.65):mill?(diving?11.7:resumeFight?4.85:4.65):crystal?(diving?8.45:resumeFight?3.25:7.45):
      diving?(trench?20.7:6.5):chase?(resumeFight?3.25:4.65):END;
    const triggerAt=kite?24.5:eventide?2.2:helios?4.4:embassy?12:vigil?5.9:hollow?15.3:mill||necropolis?1.85:2.48;
    const lampAt=trench?4.75:2.2,secondCue=trench?11.65:5.4;
    const gate=()=>o.approach?.signal&&diving?(t<3?'':!lit?'reply1':!plunge?'reply2':t>=11&&!sent?'send':''):hollow&&diving?(t<triggerAt||plunge?'':lit?'reply2':'reply1'):
      sequence&&diving?(!lit&&t>=triggerAt?kite?'hook':eventide?'flare':helios?'pulse':embassy?'intercept':vigil?'trace':necropolis?'canopy':mill?'rollers':'scan':''):
      diving?(!lit&&t>=lampAt?'light':!plunge&&t>=secondCue?(trench?'cut':'bank'):''):
      chase?(!resumeFight&&t>=duration()?'pursue':''):!fired&&t>=FIRE?'fire':!bank&&t>=BANK?'bank':'';
    function reelCaption(){
      const line=reel.caption(),at=reel.gate(),device=o.device(),key=['reel',paused,device,at?.at,line?.at,reel.choosing].join('/');
      if(beat===key)return;
      beat=key;
      const prompt=paused?'RESUME':at&&!at.choice?(device==='touch'?'TAP':o.label('fire').toUpperCase())+'  /  '+at.label:'';
      if(!prompt&&document.activeElement===go)canvas.focus({preventScroll:true});
      go.hidden=!prompt;go.textContent=prompt;d.dataset.cue=at?at.choice?'choice':'go':'';
      name.textContent=paused?'PAUSED  /  LAST SIGNAL':line?.name||'';
      copy.textContent=paused?'Resume the scene or skip it.':line?.text||'';
      d.style.setProperty('--who',line?.color||'#ff997e');
      const portrait=line&&!paused&&script.portraits()[line.art];
      face.hidden=!portrait;
      if(portrait){
        // The same crop as the radio in flight.
        const [x,y]=line.face,place=(n,size,view)=>Math.max(0,Math.min(100,(n-view/2)/(size-view)*100))+'%';
        face.style.backgroundImage='url("'+portrait.src+'")';face.style.backgroundSize='400% auto';
        face.style.backgroundPosition=place(x,1402,350)+' '+place(y,1122,311)
      }
    }
    function subtitle(){
      if(reel?.on){reelCaption();return}
      const captions=sequence?sequence[mode()]:trench?(diving?trench.ending:trench.entry):third?(diving?dive:resumeFight?press:train):chase?(resumeFight?impact:repair):opening;
      const waiting=gate(),device=o.device(),key=[paused,failed,waiting,device,captions.findLastIndex(line=>line[0]<=t)].join('/');
      if(beat===key)return;
      beat=key;
      const [,speaker,text,who]=captions.findLast(line=>line[0]<=(waiting&&!chase?t-.001:t));
      const action=device==='touch'?'TAP':o.label('fire').toUpperCase();
      const prompt=failed?'SKIP SCENE':paused?'RESUME':waiting==='scan'?action+'  /  SCAN PODS':
        waiting==='reply1'?action+(o.approach?.signal?'  /  KNOCK 1 OF 2':'  /  FLASH 1 OF 2'):
        waiting==='reply2'?action+(o.approach?.signal?'  /  KNOCK 2 OF 2':'  /  FLASH 2 OF 2'):
        waiting==='send'?action+'  /  SEND THE SIGNAL':
        waiting==='hook'?action+'  /  FIRE TOW HOOK':
        waiting==='flare'?action+'  /  LIGHT THE LANE':
        waiting==='pulse'?action+'  /  FIRE TEST PULSE':
        waiting==='intercept'?action+'  /  SHOOT THE COPY':
        waiting==='trace'?action+'  /  TRACE CALL':
        waiting==='canopy'?action+'  /  TAKE THE SHOT':
        waiting==='rollers'?action+'  /  START ROLLERS':
        waiting==='pursue'?action+(approach?'  /  '+approach.verb:tether?'  /  CHASE THE HOOK':kite?'  /  COVER THE TRAIN':eventide?'  /  INTERCEPT':helios?'  /  CHASE':embassy?'  /  BAIT ECHO':vigil?'  /  BREACH':necropolis?'  /  LIGHT THE RELAY':hollow?'  /  TAKE THE MOUTH':mill?'  /  BREAK IN':crystal?'  /  FOLLOW':trench?'  /  DIVE':third?'  /  BOARD':'  /  PURSUE'):
        waiting==='cut'?action+'  /  SNIP':waiting==='light'?action+(trench?'  /  FLASH LAMP':'  /  LIGHTS ON'):waiting==='fire'?action+'  /  FIRE':
        waiting==='bank'?(device==='touch'?'TAP':device==='controller'?'STICK':'↑ ↓')+(diving?'  /  DIVE':'  /  BANK INTO TRAFFIC'):'';
      if(!prompt&&document.activeElement===go)canvas.focus({preventScroll:true});
      go.hidden=!prompt;go.textContent=prompt;d.dataset.cue=waiting;
      name.textContent=failed?'PICTURE OFFLINE':paused?'PAUSED  /  LAST SIGNAL':waiting==='fire'?'PEREGRINE   /   CANNON READY':speaker;
      copy.textContent=failed?'Storyboard unavailable. Skip to continue.':paused?'Resume the scene or skip it.':
        waiting==='fire'?'Fire down its throat.':text;
      const mara=who==='mara';
      d.style.setProperty('--who',mara?'#ffba70':who?'#66eafa':'#ff997e');
      face.hidden=!who||paused;
      if(who){
        face.style.backgroundImage='url("'+art[who].src+'")';
        face.style.backgroundSize=mara?'300% auto':'270% auto';
        face.style.backgroundPosition=mara?(chase?'38% 82%':'22% 0%'):'60% 11%'
      }
    }
    function music(){
      score?.stop();
      if(reel?.on)return;
      if(kite&&diving&&t>=2.5&&t<7.5)return;
      if(resumeFight&&!o.muted()&&!paused&&!gate())score?.play(o.audio(),{seconds:duration(),mood:'rise',cue:'hull'},t);
      if(!o.muted()&&fired&&!paused&&!gate())score?.play(o.audio(),{seconds:bank?END-BANK:BANK-FIRE,mood:'rise',cue:'hull'},t-(bank?BANK:FIRE))
    }
    function draw(){
      subtitle();
      if(reel?.on){bar.style.transform='scaleX('+reel.progress+')';reel.draw({glow,plate,sparks});return}
      bar.style.transform='scaleX('+t/duration()+')';
      if(sequence){sequence.draw(c,mode(),t,clock,o.calm(),{glow,plate,sparks,lit,plunge,sent});return}
      if(trench){trench.draw(c,diving,t,clock,o.calm(),{glow,plate,sparks});return}
      if(third){railPanel(c,art,diving?'sea':resumeFight?'press':'train',t,clock,o.calm());return}
      if(chase){meridianPanel(c,art.panel,!!resumeFight,t,clock,o.calm());return}
      const pos=gate()?t-.001:t;
      scene(c,art,holes,pos,clock,o.calm(),bank)
    }
    function launch(){
      if(!d.open)return;
      const next=resumeFight||o.launch;resumeFight=null;diving=false;
      cancelAnimationFrame(raf);score?.stop();reel?.stop();d.close();next()
    }
    function step(now){
      if(!film()||paused||failed)return;
      const dt=last?Math.min(.085,(now-last)/1000):0;last=now;
      if(reel?.on){
        if(reel.step(dt)){launch();return}
        draw();raf=requestAnimationFrame(step);return
      }
      const sheets=sequence?sequence.sheets(mode()):trench?trench.sheets(diving):chase?[third&&!resumeFight?art.rail:art.panel]:[art.attack,art.payoff,art.nine,art.mara,art.reverse];
      if(!sheets.every(ready)){
        failed=sheets.some(im=>im.complete&&!ready(im));
        if(failed){subtitle();return}
      }else if(chase){
        const prev=t,stop=o.approach?.signal&&diving?(!plunge?3:!sent?11:duration()):sequence?(diving&&!(hollow?plunge:lit)?triggerAt:duration()):diving&&!plunge?(lit?secondCue:lampAt):duration();
        clock+=dt;t=Math.min(stop,t+dt);
        if(approach?.sound&&!o.muted())approach.sound(mode(),prev,t,sfx);
        if(approach&&!approach.sound&&resumeFight&&!o.muted()&&prev<.36&&t>=.36)sfx.impact();
        if(tether&&!o.muted())tether.sound(mode(),prev,t,sfx);
        if(kite&&diving&&!o.muted()){
          if(prev<2.5&&t>=2.5||prev<7.5&&t>=7.5)music();
          kite.sound(prev,t,sfx)
        }
        if(eventide&&!o.muted())eventide.sound(mode(),prev,t,sfx);
        if(helios&&diving&&!o.muted())helios.sound(prev,t,sfx);
        if(embassy&&!o.muted())embassy.sound(mode(),prev,t,sfx);
        if(diving&&vigil&&!o.muted()&&prev<2.2&&t>=2.2)root.StarfighterVigil.sounds.voice(sfx);
        if(diving&&necropolis&&!o.muted()&&prev<4.25&&t>=4.25)sfx.launch();
        if(diving&&hollow&&!o.muted())hollow.sound(prev,t,sfx);
        if(diving&&mill&&!o.muted()&&prev<2.3&&t>=2.3)sfx.impact();
        if(diving&&!sequence&&!o.muted()){
          if(trench){
            if(prev<.32&&t>=.32)sfx.tentacleBreak();
            if(prev<2.85&&t>=2.85)sfx.voice(710,420,.38,'sine',.05);
            if(prev<12.5&&t>=12.5)sfx.impact()
          }else if((prev<.12&&t>=.12)||(prev<.38&&t>=.38))sfx.impact()
        }
        if(third&&resumeFight&&!diving&&prev<1.55&&t>=1.55&&!o.muted())sfx.impact();
        if(resumeFight&&t>=duration()){launch();return}
        draw()
      }else{
        if(!art.scraps)art.scraps=scraps.map((_,i)=>shard(art.attack,i));
        clock+=dt;
        const prev=t;t=Math.min(fired?bank?END:BANK:FIRE,t+dt);
        if(t===END){launch();return}
        if(!o.muted()&&t>prev){
          for(const s of holes)if(prev<s.at&&t>=s.at)s===holes[0]||s===holes[4]?sfx.tentacleBreak():sfx.impact();
          if(prev<4.95&&t>=4.95)sfx.launch();
          for(const at of [5.8,6.79,7.78,8.77,9.76,10.75])if(prev<at&&t>=at)sfx.voice(930,930,.23,'sine',.045)
        }
        if(!gate()||t!==prev||!o.calm())draw();else subtitle()
      }
      raf=requestAnimationFrame(step)
    }
    function play(){
      cancelAnimationFrame(raf);score?.stop();o.quiet?.();
      if(reel?.start(script?.film(route,mode(),ending()),script?.voices(route,ending())||[])){
        el('.ow-top strong').textContent=missions[mission][1].toUpperCase();
        btn('skip').textContent=mode()==='entry'?'SKIP TO FLIGHT ›':'SKIP SCENE ›';
        canvas.setAttribute('aria-label','Story film. '+missions[mission][1])
      }else if(hollow){
        el('.ow-top strong').textContent=diving?'THE NIGHT SHIFT KNOCK':'HOLLOW ENGINE';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Nine blinks free. Other carriers signal from their windows.':'The Peregrine flies straight into Nine’s mouth')
      }else if(approach){
        el('.ow-top strong').textContent=missions[mission][1].toUpperCase();
        btn('skip').textContent=resumeFight?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',approach.description[mode()])
      }else if(tether){
        el('.ow-top strong').textContent=tether.title[mode()];
        btn('skip').textContent=resumeFight?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',tether.description[mode()])
      }else if(kite){
        el('.ow-top strong').textContent=diving?'THE WINCH':'KITE STATION';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Mara throws the winch, knocks on the glass and shows Kira the underside of Beacon Zero.':'Hounds overtake the cable train on Main Street.')
      }else if(eventide){
        el('.ow-top strong').textContent=diving?'GIVE UP THE LEAD':resumeFight?'SUNFANG':'EVENTIDE ENGINE';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Mercy Four opens a safe lane. Mara studies the tow at Kite Station.':resumeFight?'Sunfang’s middle head spirals into the black hole.':'The false Peregrine leads Mercy Four to the event horizon.')
      }else if(helios){
        el('.ow-top strong').textContent=diving?'BOTH ENGINES':'HELIOS SCAR';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Deathknell loses its chain. A city turns toward the pulse before the ring fires back.':'The false Peregrine leads Mercy Four past a burning star')
      }else if(embassy){
        el('.ow-top strong').textContent=embassy.titles[mode()];
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',embassy.alt[mode()])
      }else if(vigil){
        el('.ow-top strong').textContent=diving?'RETURN CHANNEL':resumeFight?'CYCLE INCOMPLETE':'LONG VIGIL';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'A final tank goes live at the Silent Embassy':resumeFight?'The sterilizer catches the guards':'A recording lab filled with artificial mouths')
      }else if(necropolis){
        el('.ow-top strong').textContent=diving?'DISH TWELVE':resumeFight?'SECOND CONTACT':'NECROPOLIS RELAY';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'A shot through Echo’s canopy. Beacon Zero launches a replacement.':resumeFight?'A copy of the Peregrine pulls free of the dish':'The cities turn off their lights as Nine approaches')
      }else if(mill){
        el('.ow-top strong').textContent=diving?'TEETH ON THE ROOF':resumeFight?'HARVESTER 07':'IRON ORCHARD';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'The foreman pulls Splitjaw into the rollers':resumeFight?'The rescued foreman takes the controls':'Dock workers trapped in cargo pods')
      }else if(crystal){
        el('.ow-top strong').textContent=diving?'THE LAST LOAD':resumeFight?'PRISM LANCE':'CRYSTAL VESPER';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Cargo pods being loaded into Nine':resumeFight?'Prism lance slicing through three alien guards':'The calf and Carrier Nine respond to the same light')
      }else if(trench){
        el('.ow-top strong').textContent=diving?'OPEN WIDE':'PELAGIC TRENCH';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'Razorgill breaks apart, the calf follows the lamp and Mara fights a grub':'The fighter dives after the sinking car')
      }else if(third){
        el('.ow-top strong').textContent=diving?'THE LAST CAR':resumeFight?'UNDER PRESSURE':'CINDER RAIL';
        btn('skip').textContent=diving?'SKIP SCENE ›':'SKIP TO FLIGHT ›';
        canvas.setAttribute('aria-label',diving?'A carrier calf in the falling tank car':resumeFight?'The glass press crushes the boarders':'Pursuing a glass train through the foundry')
      }else if(chase){
        el('.ow-top strong').textContent=resumeFight?'THE TRAP':'SHATTERED MERIDIAN';
        canvas.setAttribute('aria-label',resumeFight?'Redlash caught in the door':'Redlash rebuilding its arm')
      }
      t=clock=last=bank=0;fired=paused=failed=lit=plunge=sent=false;beat='';
      c.clearRect(0,0,W,H);
      d.dataset.view='film';d.dataset.paused='false';frame.hidden=false;report.hidden=true;
      btn('pause').textContent='PAUSE';soundText();
      canvas.tabIndex=-1;
      if(!d.open)d.showModal();canvas.focus({preventScroll:true});
      name.textContent=missions[mission][1].toUpperCase();copy.textContent='Loading scene…';face.hidden=go.hidden=true;
      bar.style.transform='scaleX(0)';raf=requestAnimationFrame(step)
    }
    function pause(){
      if(!film()||failed)return;
      paused=!paused;d.dataset.paused=String(paused);btn('pause').textContent=paused?'RESUME':'PAUSE';
      last=0;cancelAnimationFrame(raf);if(reel?.on)reel.pause(paused);subtitle();music();
      if(!paused)raf=requestAnimationFrame(step)
    }
    function act(direction=-1){
      if(failed){launch();return}
      if(paused){pause();return}
      if(reel?.on){if(reel.act()){last=0;draw()}return}
      if(!gate())return;
      if(diving){
        if(o.approach?.signal){
          if(!lit)lit=true;else if(!plunge)plunge=true;else sent=true;
          if(!o.muted())sent?sfx.launch():plunge?sfx.impact():sfx.voice(380,122,.11,'sine',.08);
          last=0;draw();music();return
        }
        if(hollow){
          if(lit)plunge=true;else lit=true;
          if(!o.muted())sfx.voice(830,1020,.16,'sine',.075)
        }else if(!lit){lit=true;if(!o.muted())kite||eventide||helios?sfx.launch():embassy?sfx.shot(1):vigil?root.StarfighterVigil.sounds.voice(sfx):necropolis?sfx.shot(1):mill?sfx.enemyBreak(true):sfx.voice(460,940,.28,'sine',.05)}
        else {plunge=true;if(!o.muted())trench?sfx.tentacleBreak():sfx.launch()}
        last=0;draw();music();return
      }
      if(chase){launch();return}
      if(!fired){fired=true;if(!o.muted())sfx.shot(1)}
      else {bank=direction;if(!o.muted()){sfx.enemyBreak(true);sfx.impact()}}
      last=0;draw();music()
    }
    const menu=o.onMenu||exit;
    const back=()=>film()?pause():menu();
    if(o.onNext){
      btn('retry').hidden=btn('replay').hidden=true;
      btn('next').hidden=false;
      if(o.replay)btn('next').textContent='MISSION SELECT ›';
      else if(!nextMission){
        btn('next').textContent='FINISH CAMPAIGN ›';
        btn('menu').hidden=true;
        el('.ow-report b').textContent='20 / BOTH ENGINES OUT  +  CAMPAIGN COMPLETE'
      }
    }
    btn('next').onclick=o.onNext||(()=>root.location.assign('?'+nextMission[0]));
    btn('exit').onclick=btn('menu').onclick=menu;btn('pause').onclick=pause;
    btn('retry').onclick=launch;btn('replay').onclick=play;
    btn('skip').onclick=()=>{
      if(!reel?.on||!reel.skip()){launch();return}
      if(paused)pause();
      draw()
    };
    btn('sound').onclick=()=>{
      o.mute();soundText();music();
      if(reel?.on&&!paused)reel.mute(o.muted());
      canvas.focus({preventScroll:true})
    };
    go.onclick=()=>act();
    canvas.onclick=e=>act(e.offsetY>canvas.clientHeight/2?1:-1);
    d.addEventListener('cancel',e=>{e.preventDefault();back()});
    d.addEventListener('keydown',e=>{
      if(!film()||e.altKey||e.ctrlKey||e.metaKey)return;
      if(reel?.choosing&&!paused&&(!e.target.dataset?.id)&&reel.key(e,o.keys(e.code),true)){e.preventDefault();return}
      if(e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
      const keys=o.keys(e.code),up=keys.includes('up'),down=keys.includes('down');
      const action=keys.includes('pause')||e.code==='Escape'?pause:
        keys.includes('fire')||e.code==='Enter'||gate()==='bank'&&(up||down)?()=>act(down?1:-1):
        e.code==='KeyR'?play:null;
      if(action){e.preventDefault();if(!e.repeat)action()}
    });
    d.addEventListener('keyup',e=>{if(reel?.choosing&&reel.key(e,o.keys(e.code),false))e.preventDefault()});
    const suspend=()=>{if(film()&&!paused)pause()};
    root.addEventListener('blur',suspend);
    const hide=()=>{if(document.hidden)suspend()};
    document.addEventListener('visibilitychange',hide);
    function dispose(){
      cancelAnimationFrame(raf);score?.stop();reel?.stop();
      root.removeEventListener('blur',suspend);
      document.removeEventListener('visibilitychange',hide);
      if(d.open)d.close();
      d.remove()
    }
    let previousFire=false;
    function controller(f){
      const pressed=f.fire&&!previousFire;previousFire=f.fire;
      if(!film())return false;
      if(f.pressed.menuPause||f.pressed.pause||f.pressed.back){back();return true}
      if(paused)return false;
      if(reel?.on){
        if(reel.choosing)reel.pad(f);else if(f.pressed.confirm||pressed)act();
        return 'fly'
      }
      if(f.pressed.confirm||(o.approach?.signal?pressed:f.fire)||gate()==='bank'&&Math.abs(f.moveY)>.55){act(f.moveY>0?1:-1);return true}
      return 'fly'
    }
    function finish(stats){
      d.dataset.view='report';frame.hidden=true;report.hidden=false;
      const fields=chase?['kills',missions[mission][3],'hull','seconds','score']:['ships','pods','arms','kills','score'];
      if(!chase){
        const all=stats.ships===6&&stats.pods===12;
        el('.ow-report b').textContent='01 / EXODUS LANE  +  '+(all?'PERFECT RESCUE':'ALL CLEAR');
        el('.ow-report p').textContent=all?'Six ships freed. Twelve pods delivered. Nine is still in reverse.':
          stats.pods===12?'You towed every pod home. Nine is still in reverse.':
          stats.pods===0?'The shuttles recovered all twelve pods. Nine is still in reverse.':
          'You towed '+stats.pods+'. The shuttles picked up the rest. Nine is still in reverse.'
      }
      const words=script?.debrief(route,ending());
      if(words){
        el('.ow-report h2').textContent=words[0];
        el('.ow-report p').textContent=words[1]+(chase?'':stats.pods===12?' You towed every pod home.':stats.pods?' You towed '+stats.pods+' pods. The shuttles picked up the rest.':' The shuttles picked up all twelve pods.')
      }
      report.querySelectorAll('dd').forEach((field,i)=>{
        if(!chase&&i<2){field.textContent=stats[fields[i]]+(i?' / 12':' / 6');return}
        const value=stats[fields[i]];field.textContent=typeof value==='string'?value:Math.floor(value).toLocaleString()
      });
      d.showModal();btn(o.onNext||nextMission?'next':'replay').focus()
    }
    // The beacon finds Nine while the crew reels in its striped emergency line.
    function sky({ctx:c,story:s,heroX,heroY,calm,clear}){
      if(s.zone!==2||s.step!=='after')return;
      const age=s.age,m=s.mercy,u=calm?1:ease(age/8),turn=age-4.7;
      c.save();
      c.globalAlpha=ease(age/2)*(clear?.32:.65);
      // Cut on the signal flash as Nine reverses.
      c.save();
      if(turn>=0){c.translate(1070+(calm?0:160*ease(turn/4)),0);c.scale(-1,1)}
      if(ready(art.nine))c.drawImage(art.nine,-188+u*50,-36,1450,580);
      c.restore();
      const pulse=calm?.25:Math.max(0,1-Math.abs(turn)*1.25);
      if(turn>-.65&&turn<1){
        c.save();c.globalAlpha=calm?.35:pulse;
        c.strokeStyle='#e5faff';c.shadowColor='#8ad5ff';c.shadowBlur=10;c.lineWidth=4;
        c.beginPath();c.arc(114,97,calm?44:19+210*(turn+.65),0,Math.PI*2);c.stroke();
        if(!calm)glow(c,114,97,950,'#bbecff',.68*limit(1-Math.abs(turn)*5));c.restore()
      }
      glow(c,114,97,55+130*pulse,'#9edfff',.32+pulse);
      c.globalAlpha=ease(age);dot(c,114,97,5,5,0,'#fff');
      const line=1-ease((age-2)/3);
      if(line>0){
        c.beginPath();c.moveTo(m.x+65,m.y+5);
        c.quadraticCurveTo(m.x+65+line*48,m.y+line*92,m.x+65+line*211,m.y+line*65);
        c.strokeStyle='#0e1624';c.lineWidth=5;c.stroke();c.setLineDash([9,8]);c.strokeStyle='#ffd27e';c.lineWidth=3;c.stroke()
      }
      const flash=calm?.45:Math.max(0,Math.cos(age*9));
      if(age<2.6)glow(c,age<1.1?heroX: m.x,age<1.1?heroY:m.y,76,'#75eeff',flash);
      c.restore()
    }
    return {get active(){return d.open},element:d,play,dispose,finish,back,controller,sky,
      dive(finish){resumeFight=finish;diving=true;play()},
      pin(resume,scene='ambush'){interlude=scene;resumeFight=resume;play();music();if(!reel?.on&&!o.muted())mill?sfx.impact():sfx.tentacleBreak()}}
  }
  root.StarfighterOpenWide={create,exit,radio,missions}
})(window);

