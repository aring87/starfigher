/* Wrong Way Home / Helios Scar. The film owns the illustrated damage panels. */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    echo:['PEREGRINE  //  OPEN CHANNEL','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]]
  };
  function call(id,key,line,on,after=0){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,after,voice:'HS.'+id,text:true}
  }
  const calls=[
    call(1,'kira','Mercy Four, break formation! I repeat, break—','start'),
    call(2,'echo','Close up, captains. Keep my lights in sight.','mirrors',3),
    call(3,'sen','Let’s see if a star can outshine a lighthouse. Fly through those gold bands.','mirrors',6.5),
    call(4,'mara','I see you in the mirrors. Why are there two of you?','mirrors',13),
    call(5,'kira','Shoot at the one giving sensible orders.','scar',1),
    call(6,'sen','Flare coming. In the shadow, quick!','scar',5),
    call(7,'mara','Torch just lit up the whole starboard wing.','scar',24),
    call(8,'sen','That bell kills everything in shadow. Get back in the light.','bell',.4),
    call(9,'kira','Sen, how many cities are following her?','bell',9),
    call(10,'sen','All of them.','bell',12),
    call(11,'mara','Nine’s peeled off. I’ll cover your run.','bell',26),
    call(12,'sen','Deathknell. When it swings, take out the weights.','arrival'),
    call(13,'kira','I can see daylight through it.','half')
  ];
  const gold='#ffd875',ice='#85f4ff',violet='#cda2ff';
  const clamp=n=>Math.min(1,Math.max(0,n));

  function create(){
    let charge,evaded,chain,cut,collecting;
    const mercy=new Image();mercy.src='assets/story/exodus/mercy-v314.webp';
    function reset(saved){
      charge=saved?.charge||0;evaded=saved?.evaded||0;chain=null;cut=false;collecting=false
    }
    reset();
    function events(dt,t,post,act){
      const late=post>=0,now=late?post:t,at=n=>now>=n&&now-dt<n;
      if(late){
        if(at(.7))act.patrol(.47,5,95);
        if(at(3.3)||at(20.4))act.storm('toll');
        if(at(8.5))act.ray(.58,4.1);
        if(at(11))act.patrol(.72,5,118);
        if(at(14.1))act.storm('storm');
        if(at(19))act.patrol(.32,4,92);
        if(at(25.4))act.gate();
        if(at(27))act.ray(.38,5);
        if(at(30))act.patrol(.56,5,140);
        if(at(32.8))act.cue('DEATHKNELL','THE NEXT TOLL IS OURS.',2.4)
      }else{
        if(at(.7))act.patrol(.35,5,104);
        if(at(1.5))act.ray(.38,5.1);
        if(at(7.6)||at(24.2)||at(36.7))act.storm('storm');
        if(at(10))act.patrol(.64,6,105);
        if(at(13))act.ray(.68,4.3);
        if(at(18.4)||at(30.3))act.loop();
        if(at(19.7))act.patrol(.39,5,130);
        if(at(21))act.ray(.32,2.4);
        if(at(29))act.patrol(.66,5,90);
        if(at(31.4))act.ray(.56,4.4);
        if(at(40.8))act.patrol(.36,4,112);
        if(at(42.4))act.ray(.62,4.2)
      }
    }
    function collect(act){
      collecting=true;
      act.cue('ONE LAST MIRROR','STAY IN THE GOLD BAND TO CHARGE.',3.3);
      act.ray(.5,10)
    }
    function route(t,post,hazards){
      const storm=hazards.find(h=>h.type==='storm'&&!h.dead);
      if(storm)return storm.variant==='toll'?'TOLL  /  GET INTO LIGHT':'FLARE  /  DIVE INTO SHADOW';
      if(charge<1&&(collecting||hazards.some(h=>h.type==='ray'&&h.on>.1)))return 'CHARGE EMITTER  /  '+Math.floor(charge*100)+'%';
      return post>=0?'INTERCEPT DEATHKNELL':t<18?'STAY ON THE COPY':'CUT THROUGH THE SCAR'
    }
    // Each weight belongs to a real phase-two socket. Destroying it also removes
    // its share of the native overhead rain for the rest of the fight.
    function swing(side,act){
      const y=side===0?158:376;
      const toll=act.storm('toll',y);
      chain={side,x:562,y,age:0,rest:0,hits:0,toll,mode:'swing',gap:side===0?302:224}
    }
    function start(b,act){
      act.clear();swing(0,act);b.cool=2
    }
    function instruction(){
      if(chain.mode==='pass')return 'FLY THROUGH THE BLUE GAP';
      if(chain.mode==='broken')return 'STAY IN THE LIGHT UNTIL THE TOLL PASSES';
      return (chain.side?'LOW LIGHT':'HIGH LIGHT')+'  /  '+(2-chain.hits)+' HITS LEFT'
    }
    function updateChain(dt,p,b,shots,act){
      const a=chain;
      b.clock+=dt;b.hitFlash=Math.max(0,b.hitFlash-dt);b.gravebellRecoil=Math.max(0,b.gravebellRecoil-dt*3);
      b.x+=(793-b.x)*dt*4;b.y+=(270-b.y)*dt*4;p.x=Math.min(p.x,426);
      a.age+=dt;
      if(a.mode==='pass'){
        if(a.age>=.52&&!a.fired){
          a.fired=true;
          for(let y=37;y<520;y+=21)if(Math.abs(y-a.gap)>65)act.fire(y)
        }
        if(a.age>=4.1){
          if(a.side===0){act.clear();swing(1,act)}
          else{cut=true;chain=null;b.cool=1.2;b.weakTimer=.5;b.attackCycle=0}
        }
        return
      }
      if(a.mode==='swing'){
        a.rest-=dt;
        a.x=562+212*(1-clamp(a.age/.65))**2;
        if(a.age>.5&&a.rest<=0&&Math.abs(p.y-a.y)<64){
          const shot=shots.find(q=>!q.dead&&!q.bit&&!q.pod&&!q.missile&&Math.hypot(q.x-a.x,q.y-a.y)<30+q.r);
          if(shot){
            shot.dead=true;a.rest=.22;act.spark(a.x,a.y);
            if(++a.hits===2){
              act.breakWeight(b,2+a.side);act.burst(a.x,a.y);
              a.mode='broken';a.snap=a.age
            }
          }
        }
        if(a.mode==='swing'&&a.toll.dead){
          // A missed toll repeats with the first hit still banked.
          a.toll=act.storm('toll',a.y);
          for(let y=55;y<506;y+=52)if(Math.abs(y-a.y)>75)act.fire(y)
        }
      }
      if(a.mode==='broken'&&a.toll.dead){
        a.mode='pass';a.age=0;b.gravebellRecoil=1
      }
    }
    function mirrors(c,t,calm,fighter,skin){
      if(!mercy.complete||!mercy.naturalWidth)return;
      c.save();
      c.globalAlpha=.84*clamp((17-t)/2);
      const x=calm?680:865-26*t,y=128;
      c.translate(x,y);c.transform(1,0,-.24,1,0,0);
      c.beginPath();c.rect(-142,-48,284,96);c.clip();
      c.fillStyle='#071530';c.fill();
      for(let i=0;i<36;i++){c.fillStyle='#aacaff';c.fillRect((i*47)%280-140,i*i%88-44,1,1)}
      c.drawImage(mercy,-48,-25,130,48);
      c.drawImage(mercy,-85,-40,62,22);
      c.save();c.translate(101,9);c.scale(.68,.68);fighter(c,skin,0,t,calm);c.restore();
      c.fillStyle='#75adff24';c.fillRect(-142,-48,284,96);
      c.strokeStyle='#92cfec';c.lineWidth=5;c.strokeRect(-142,-48,284,96);
      c.fillStyle='#b5e5ff55';c.fillRect(calm?-95:140-(t*53)%312,-48,16,96);
      c.restore()
    }
    function drawChain(c,b,calm){
      // The light and shadow bands are drawn by the stage.
      if(!chain||!b)return;
      const a=chain;
      c.save();
      if(a.mode==='pass'){
        c.fillStyle='#4aeeff1d';c.fillRect(0,a.gap-61,814,122);
        c.setLineDash([10,9]);c.strokeStyle=ice;c.lineWidth=2;
        for(const side of [-1,1]){
          c.beginPath();c.moveTo(0,a.gap+side*61);c.lineTo(814,a.gap+side*61);c.stroke()
        }
        c.setLineDash([]);tag(c,466,a.gap,'GAP  /  '+(a.side?'↑':'↓'),ice)
      }else if(a.mode==='swing'){
        const x=a.x,y=a.y;
        const sx=b.x+(a.side?63:-62),sy=b.y+24;
        const angle=Math.atan2(y-sy,x-sx),distance=Math.hypot(x-sx,y-sy);
        c.save();c.translate(sx,sy);c.rotate(angle);
        for(let i=0;i<distance-24;i+=14){
          c.beginPath();c.ellipse(i,0,10,i%28?2:5,0,0,Math.PI*2);
          c.strokeStyle='#170d2d';c.lineWidth=7;c.stroke();c.strokeStyle=violet;c.lineWidth=3;c.stroke()
        }
        c.restore();
        c.save();c.translate(x,y);if(!calm)c.rotate(a.age*.84);
        c.shadowColor=violet;c.shadowBlur=8;
        for(let i=0;i<3;i++){
          c.rotate(2*Math.PI/3);c.beginPath();c.moveTo(-14,12);c.lineTo(-22,28);
          c.quadraticCurveTo(0,45,32,19);c.lineTo(14,22);c.lineTo(7,8);c.closePath();
          c.fillStyle='#524279';c.fill();c.strokeStyle='#f3ddff';c.lineWidth=1.8;c.stroke()
        }
        c.shadowBlur=0;c.fillStyle='#140d26';c.beginPath();c.arc(0,0,20,0,Math.PI*2);c.fill();
        for(let i=0;i<2-a.hits;i++){
          c.beginPath();c.arc(0,0,17,.14+i*Math.PI,3.02+i*Math.PI);c.strokeStyle=gold;c.lineWidth=4;c.stroke()
        }
        c.fillStyle=a.rest>0?'white':gold;c.fillRect(-6,-6,12,12);c.restore();
        tag(c,x,y+(a.side?-53:56),a.hits?'ONE MORE HIT':'HIT TWICE',gold);
        if(a.toll.warn>0){
          const u=clamp(a.toll.warn/a.toll.full);
          c.fillStyle='#100e22';c.fillRect(x-62,y-47,124,7);
          c.fillStyle=u<.3?'#ff976d':gold;c.fillRect(x-60,y-46,120*u,5)
        }
      }
      c.restore()
    }
    return {events,route,reset,collect,start,instruction,updateChain,drawChain,mirrors,
      absorb(dt){charge=Math.min(1,charge+dt/8)},dodge(){evaded++},
      checkpoint:()=>({charge,evaded}),
      get chain(){return chain},get cut(){return cut},get charge(){return charge},
      get collecting(){return collecting},get evaded(){return evaded}}
  }
  function tag(c,x,y,text,color){
    c.textAlign='center';c.font='bold 12px monospace';
    const w=c.measureText(text).width+22;
    c.fillStyle='#09071de8';c.fillRect(x-w/2,y-13,w,22);c.fillStyle=color;
    c.fillRect(x-w/2,y-13,3,22);c.fillText(text,x,y+2)
  }
  function film(load){
    const chase=load('open-wide/lights.png'),sheet=load('open-wide/helios.png');
    const entry=[
      [0,'MERCY FOUR  /  BRIDGE','We’ve got your lights, Peregrine.'],
      [2.4,'KIRA  /  PEREGRINE','Sen, my lights are off.','kira'],
      [4.3,'DR. SEN  /  RESEARCH','Then catch her.']
    ];
    const ending=[
      [0,'KIRA  /  PEREGRINE','That’s the last bell.','kira'],
      [2.6,'DR. SEN  /  RESEARCH','Test pulse ready. Give it a tap.'],
      [4.5,'KIRA  /  PEREGRINE','Come on. Look at me.','kira'],
      [6.3,'MARA  /  CARRIER NINE','A whole city just turned!'],
      [8.2,'DR. SEN  /  RESEARCH','The ring caught it.'],
      [9.55,'DR. SEN  /  RESEARCH','It’s coming back!'],
      [10.7,'PEREGRINE  /  ENGINE CONTROL','[ Both engines sputter. ]'],
      [12.5,'DR. SEN  /  RESEARCH','Full power will cost you the engines.'],
      [14.95,'KIRA  /  PEREGRINE','Both?','kira'],
      [16.14,'DR. SEN  /  RESEARCH','I checked.']
    ];
    function sound(prev,t,sfx){
      const at=n=>prev<n&&t>=n;
      if(at(.2)||at(1.4))sfx.impact();
      if(at(6.28))sfx.pickup(2);
      if(at(9.55))sfx.voice(160,1100,.81,'sawtooth',.04);
      if(at(10.55)||at(11.3))sfx.enemyBreak(true)
    }
    function draw(c,mode,t,clock,calm,{glow,sparks,lit}){
      const start=mode==='entry',im=start?chase:sheet;
      const i=start?2:!lit?0:t<10.45?1:2,h=im.naturalHeight/3;
      const z=calm?1:start?1+.25*clamp(t/5.3):i===0?1+.25*clamp(t/2.6):i===1?1+.12*clamp((t-4.4)/4):1+.17*(1-clamp((t-10.45)/3));
      const x=start?870:i===0?685:i===1?940:482;
      c.save();c.drawImage(im,0,i*h+5,im.naturalWidth,h-10,x*(1-z),270*(1-z),1400*z,560*z);
      if(!start&&!calm){
        if(i===0){
          const u=clamp(t/2.6);
          glow(c,360,260,400,'#fff3b9',u*.67);
          for(let n=0;n<24;n++){
            const a=n*2.4;
            glow(c,415+Math.cos(a)*(132+u*135),282+Math.sin(a)*(90+u*130)-u*97,28+u*38,'#fff5ef',u*.15)
          }
        }else if(i===1&&lit){
          if(t<8.2){
            const u=clamp((t-4.4)/2.2);
            c.beginPath();c.arc(261,389,90+u*1150,0,Math.PI*2);c.lineWidth=19;
            c.strokeStyle='#80fffe';c.globalAlpha=.7*(1-u);c.stroke();c.globalAlpha=1;
            glow(c,882,210,345,'#65ebff',Math.max(0,1-Math.abs(6.3-t))*.58)
          }else glow(c,327,233,200+clamp((t-9.4))*1000,'#eebeff',clamp((t-8.2)/2.23))
        }else if(i===2){
          for(const [px,delay] of [[400,10.5],[568,11.25]])if(t>delay&&t<delay+1.45){
            sparks(c,t-delay,px,346,130,true);
            glow(c,px,346,230,'#ff9a42',1-clamp((t-delay)/.83))
          }
        }
      }
      c.restore()
    }
    return {entry,ending,art:{},draw,sound,sheets:mode=>[mode==='entry'?chase:sheet]}
  }
  root.StarfighterHelios={create,calls,film}
})(window);

