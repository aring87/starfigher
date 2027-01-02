/* Wrong Way Home / Eventide Engine. The illustrated break is confined to film(). */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    copy:['PEREGRINE  //  OPEN CHANNEL','visor',[777,232]],
    mara:['MARA  //  CARRIER NINE','mara',[595,749]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]],
    captain:['MERCY FOUR  //  BRIDGE','hangar',[690,249]]
  };
  function line(id,key,on,after,text){
    const [name,art,at]=crew[key];
    return {name,art,at,on,after,line:text,voice:'EE.'+id,text:true}
  }
  const calls=[
    line(1,'kira','start',0,'Left engine’s back. Right one’s making a noise.'),
    line(2,'sen','clockwork',3,'There’s a wall coming. Shoot yourself a door.'),
    line(3,'captain','clockwork',10,'Peregrine, you’re leading us into a black hole!'),
    line(4,'copy','clockwork',13,'Correct. Hold course.'),
    line(5,'sen','slow',1,'Time crawls in the gold pockets. You can fly right through.'),
    line(6,'kira','slow',8,'Does my double know that?'),
    line(7,'sen','slow',12,'She only knows where you’ve been.'),
    line(8,'mara','slow',25,'Slingshot’s coming around the rim!'),
    line(9,'captain','edge',2,'I have two Peregrines and six seconds of steering.'),
    line(10,'kira','edge',10,'Save the steering. Get a tow gun loaded.'),
    line(11,'captain','edge',24,'You weigh less than my anchor.'),
    line(12,'kira','edge',28,'I’m not the anchor.'),
    line(13,'sen','arrival',0,'Sunfang. Hit the middle throat while the beam is live.'),
    line(14,'kira','lure',0,'Watch the gold pocket, Captain. She’ll follow me in.'),
    line(15,'captain','catch',0,'I see her stuck back there. Catch the striped line!'),
    line(16,'kira','wrap',0,'Run it around the post. On my mark, reel in!'),
    line(17,'captain','reel',0,'Winch at full speed. Hang on!')
  ];
  const gold='#ffdf81',cyan='#81faff',purple='#c9a4ff',tau=Math.PI*2;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{const u=clamp(n);return u*u*(3-2*u)};
  const near=(p,x,y,r)=>Math.hypot(p.x-x,p.y-y)<r;
  const post={x:490,y:260,r:48};
  const guides=[[322,284],[490,113],[655,247]];
  function create(){
    const mercy=new Image();mercy.src='assets/story/exodus/mercy-v314.webp';
    let wall,beam,severed,phase,age,history,echo,hook,turn,throws,marks,pocket,lead,flight,next;
    function reset(saved){
      wall=[];beam=null;phase=saved?.phase||'';severed=!!phase;throws=saved?.throws||0;
      marks=new Set();age=0;history=[];turn=0;echo=hook=pocket=null;lead=false;flight=0;next=2
    }
    reset();
    function events(dt,t,postTime,p,act){
      const late=postTime>=0,now=late?postTime:t,at=n=>now>=n&&now-dt<n;
      if(late){
        if(at(.6))act.patrol(.65,5);
        if(at(2.4))act.pocket(.48);
        if(at(6.4))act.hazard('moons');
        if(at(13))act.patrol(.34,6);
        if(at(16.3))act.pocket(.31);
        if(at(18))blockade(act);
        if(at(25.6))act.hazard('infall');
        if(at(27.5))act.patrol(.62,7);
        if(at(32))act.cue('SUNFANG','WATCH THE MIDDLE THROAT.',2.7)
      }else{
        if(at(.7))act.patrol(.37,5);
        if(at(4.9)||at(25.1))blockade(act);
        if(at(12.3))act.hazard('hands');
        if(at(13.6))act.patrol(.67,6);
        if(at(18.6))act.pocket(.49);
        if(at(20))act.patrol(.36,5);
        if(at(32.4))act.pocket(.68);
        if(at(34.5))act.hazard('gears');
        if(at(37))act.patrol(.54,6);
        if(at(41.5))act.hazard('infall')
      }
      if(wall.length){
        const front=wall.find(e=>!e.dead&&e.hp>0);
        if(!front||front.x<-32)wall=[];
        else if(Math.abs(p.x-front.x)<12){
          const i=Math.round((p.y-62)/52);
          if(wall[i]&&!wall[i].dead&&wall[i].hp>0)act.strike()
        }
      }
    }
    function blockade(act){
      wall=act.wall();act.push();
      act.cue('CROSSFIRE','BREAK THE FRONT ROW. FLY THROUGH THE GAP.',3)
    }
    function beginBeam(b,act){
      wall=[];act.clear();beam={age:0,y:270,attempt:1,live:false,fire:false};
      b.laser=null;b.cool=2
    }
    function duel(dt,b,p,shots,act){
      const a=beam;
      a.age+=dt;b.clock+=dt;p.x=Math.min(p.x,422);
      b.x+=(790-b.x)*dt*5;b.y+=(a.y-b.y)*dt*5;
      b.solarHydraRecoil=Math.max(0,b.solarHydraRecoil-4*dt);
      const x=b.x-66;
      // The launch cue anticipates the round's flight. Move off the line before ignition.
      const travel=(x-p.x-62)/620;
      a.fire=a.age>=2.45-travel&&a.age<3.32-travel;
      if(a.age<2.45)return;
      if(!a.live){a.live=true;b.solarHydraRecoil=1;act.laser()}
      b.laser={y:a.y,t:.7};
      const hit=shots.find(q=>!q.dead&&near(q,x,a.y,31+q.r));
      if(hit){
        hit.dead=true;severed=true;beam=null;act.sever(b);return
      }
      if(Math.abs(p.y-a.y)<19&&!a.hit){a.hit=true;act.burn()}
      if(a.age>=3.38){
        b.laser=null;beam={age:0,y:a.attempt%2?164:356,attempt:a.attempt+1,live:false};
        for(const angle of [-.28,0,.28])act.fire(x,a.y,Math.PI+angle)
      }
    }
    function enter(step){
      phase=step;age=0;marks.add(step)
    }
    function restore(p,act){
      act.clear();p.inv=1.65;
      if(phase==='lure'){
        p.x=156;p.y=337;history=[[0,p.x,p.y]];echo={x:58,y:337,clock:-1.45};
        pocket=act.pocket(350/540,true)
      }else{
        p.x=620;p.y=152;hook=null;turn=0
      }
      enter(phase)
    }
    function startRescue(p,act){
      phase='lure';wall=[];restore(p,act)
    }
    function chase(dt,p,shots,act){
      // Replay the actual route. The pursuer's clock loses ground inside the pocket.
      if(!echo.trapped)history.push([age,p.x,p.y]);
      const slow=echo.trapped||near(echo,pocket.x,pocket.y,pocket.r);
      echo.clock+=dt*(slow ? .10 : 1);
      while(history.length>1&&history[1][0]<=echo.clock){
        const [,x,y]=history[1];
        if(echo.trapped&&Math.hypot(x-pocket.x,y-pocket.y)>=pocket.r)break;
        history.shift()
      }
      if(echo.clock>=0){echo.x=history[0][1];echo.y=history[0][2]}
      if(near(p,pocket.x,pocket.y,pocket.r-4))flight=age;
      if(flight&&age-flight<4.5&&near(p,395,166,75))lead=true;
      if(!lead&&age-flight>4.5)flight=0;
      if(lead&&slow){
        if(!echo.trapped){echo.trapped=true;act.spark(echo.x,echo.y)}
        if(near(p,623,154,68)&&shots.some(q=>!q.dead&&!q.missile&&near(q,752,154,49))){
          act.spark(752,154);enter('catch');act.clear();hook=null;act.save()
        }
      }
      if(age>=next&&phase==='lure'){
        next=age+2.7;
        if(!slow){
          const angle=Math.atan2(p.y-echo.y,p.x-echo.x);
          for(const d of [-.24,.24])act.fire(echo.x,echo.y,angle+d)
        }
      }
    }
    function rescueFlight(dt,p,shots,act){
      age+=dt;
      if(phase==='lure')chase(dt,p,shots,act);
      else if(phase==='catch'){
        if(!hook&&age>(throws?.35:.65)){throws++;hook={x:803,y:395}}
        if(hook){
          hook.x-=(throws>1?178:202)*dt;
          if(near(p,hook.x,hook.y,50)){
            enter('wrap');turn=0;act.spark(p.x,p.y)
          }else if(hook.x<-38){hook=null;age=0}
        }
      }else if(phase==='wrap'){
        // The post is solid. Each guide takes the live end through another quarter turn.
        const dx=p.x-post.x,dy=p.y-post.y,d=Math.hypot(dx,dy);
        if(d<post.r+19){
          const angle=Math.atan2(dy,dx);
          p.x=post.x+Math.cos(angle)*67;p.y=post.y+Math.sin(angle)*67
        }
        const [x,y]=guides[turn];
        if(near(p,x,y,56)){
          act.spark(x,y);turn++;
          if(turn===guides.length){enter('reel');act.clear()}
        }
      }else if(phase==='reel'){
        if(age>=3.2&&(!act.talking?.()||age>17)){phase='done';return true}
      }
      return false
    }
    function route(postTime){
      if(phase==='lure')return lead?'GET AHEAD  /  FLASH THE CAPTAIN':flight?'CLIMB THROUGH THE GAP':'SKIM THE GOLD POCKET';
      if(phase==='catch')return 'CATCH THE STRIPED LINE';
      if(phase==='wrap')return 'ROUND THE POST  /  '+turn+' OF 3';
      if(phase==='reel')return 'WINCH ENGAGED';
      if(wall.length)return 'SHOOT A DOOR IN THE WALL';
      return postTime<0?'GET TO MERCY FOUR':'BEAT SUNFANG TO THE WELL'
    }
    function draw(c,p,b,calm,fighter,skin){
      c.save();
      if(!b&&wall.length){
        const leader=wall.find(e=>!e.dead&&e.hp>0);
        if(leader){
          for(const ship of wall){
            const x=leader.x,y=ship.y;
            if(ship.dead||ship.hp<=0){
              c.fillStyle='#80ffe629';c.fillRect(x-54,y-24,108,48);
              if(y>80&&y<450)tag(c,x,y,'GAP',cyan)
            }else{
              for(const sign of [-1,1])stroke(c,'#ffc57e',2,[ship.x,y+sign*14],[ship.x,y+sign*26]);
            }
          }
        }
      }
      if(beam&&b){
        const x=b.x-66,{age,y,fire,live}=beam;
        if(!live)ring(c,x,y,29,gold,age/2.45);
        tag(c,468,y-43,live?'BREAK AWAY':fire?'FIRE  /  DODGE':'LINE UP  /  '+(2.45-age).toFixed(1),live?'#ff8bb4':fire?cyan:gold)
      }
      if(phase==='lure'){
        const sx=pocket.x,sy=pocket.y;
        if(!lead){
          ring(c,sx,sy,70,gold,.99);
          tag(c,sx,sy-58,'SKIM',gold);
          for(const sign of [-1,1]){
            const x=395+sign*79;
            stroke(c,'#0a091b',12,[x,206],[x,125]);
            stroke(c,cyan,3,[x,206],[x,125]);
            stroke(c,cyan,3,[x-8,138],[x,125],[x+8,138])
          }
          tag(c,395,100,'CLIMB',cyan)
        }else{
          ring(c,623,154,60,cyan,.99);
          tag(c,623,235,echo.trapped?'FIRE HERE':'WAIT FOR ECHO',cyan);
          if(mercy.naturalWidth)c.drawImage(mercy,765,120,174,64);
          ring(c,752,154,20,gold,.99)
        }
        c.beginPath();
        for(let i=0;i<history.length;i+=5)c.lineTo(history[i][1],history[i][2]);
        c.strokeStyle='#c79eff90';c.lineWidth=2;c.setLineDash([6,8]);c.stroke();c.setLineDash([]);
        c.save();c.translate(echo.x,echo.y);c.scale(1.22,1.22);fighter(c,skin,0,age,calm);c.restore();
        ring(c,echo.x,echo.y,33,purple,.82);
        tag(c,Math.max(67,echo.x),Math.max(78,echo.y-47),echo.trapped?'ECHO × 0.1':'ECHO',purple)
      }
      if(['catch','wrap','reel'].includes(phase)){
        const u=phase==='reel'?ease(age/3):0,x=823-u*228,y=372-u*254;
        mooring(c,post.x,post.y,post.r);
        if(phase==='catch'){
          c.fillStyle='#ffe6881c';c.fillRect(0,356,785,78);
          tag(c,571,446,throws>1?'RETRY  /  CATCH':'CATCH',gold);
          if(hook){
            cable(c,[[x,y],[hook.x,hook.y]],6);
            ring(c,hook.x,hook.y,29,gold,.97);
            tag(c,Math.max(69,hook.x),hook.y-42,'HOOK',gold);
            if(hook.x>p.x+55){
              c.setLineDash([6,9]);stroke(c,'#ffd17f',2,[hook.x-34,hook.y],[p.x,hook.y]);c.setLineDash([]);
              ring(c,p.x,hook.y,46,cyan,.99)
            }
          }
        }else{
          const path=[[x,y]];
          // Keep both ends tangent to the bollard as the winch pulls the ferry up.
          const radius=post.r+5;
          const tangent=(dx,dy,sign)=>Math.atan2(dy,dx)+sign*Math.acos(clamp(radius/Math.hypot(dx,dy)));
          const start=tangent(x-post.x,y-post.y,1);
          let end=tangent(p.x-post.x,p.y-post.y,-1);
          if(p.y<post.y||turn>=2&&end<0)end+=tau;
          if(turn||p.x<post.x){
            for(let a=start;a<=end;a+=.06)path.push([post.x+Math.cos(a)*radius,post.y+Math.sin(a)*radius])
          }
          path.push([p.x,p.y]);cable(c,path,6);
          if(phase==='wrap'){
            const [tx,ty]=guides[turn];
            c.setLineDash([6,9]);stroke(c,cyan+'a1',1.5,[p.x,p.y],[tx,ty]);c.setLineDash([]);
            ring(c,tx,ty,44,cyan,.96);tag(c,tx,ty-53,['1  /  LEFT','2  /  OVER','3  /  RIGHT'][turn],cyan)
          }
        }
        if(mercy.naturalWidth){
          c.save();c.translate(x,y);c.rotate(-u*.42);c.drawImage(mercy,-115,-42,230,84);c.restore()
        }
        if(u>.53)for(const k of [-1,1])stroke(c,cyan,3,[x,y],[x-750*ease((u-.53)/.47),y+k*106])
      }
      c.restore()
    }
    return {events,beginBeam,duel,startRescue,restore,rescueFlight,route,draw,reset,
      marked:on=>marks.has(on),checkpoint:()=>({phase:phase==='lure'?'lure':phase?'catch':'',throws}),
      get blockading(){return wall.length>0},get rescue(){return phase},get beam(){return beam},get severed(){return severed},
      get throws(){return throws},get turn(){return turn},get hook(){return hook},get echo(){return echo}}
  }
  function stroke(c,color,width,...points){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function tag(c,x,y,text,color){
    c.save();c.font='bold 12px monospace';c.textAlign='center';
    const width=c.measureText(text).width+20;
    c.fillStyle='#06061af0';c.fillRect(x-width/2,y-12,width,22);
    c.fillStyle=color;c.fillRect(x-width/2,y-12,3,22);c.fillText(text,x,y+3);c.restore()
  }
  function ring(c,x,y,r,color,f){
    c.save();c.beginPath();c.arc(x,y,r,-Math.PI/2,tau*clamp(f)-Math.PI/2);
    c.lineWidth=6;c.strokeStyle='#09071a';c.stroke();
    c.lineWidth=2.5;c.strokeStyle=color;c.stroke();c.restore()
  }
  function cable(c,points,width){
    c.save();c.lineJoin='round';stroke(c,'#fff6ac',width+2,...points);
    stroke(c,'#110e1b',width,...points);c.setLineDash([width*1.7,width*1.4]);
    stroke(c,'#ffc335',width,...points);c.restore()
  }
  function mooring(c,x,y,r){
    c.save();c.translate(x,y);c.scale(r/50,r/50);
    const g=c.createLinearGradient(-33,-42,34,41);
    for(const [at,col] of [[0,'#382029'],[.18,'#ffdc93'],[.36,'#866344'],[.61,'#473347'],[.82,'#211524'],[1,'#b8823f']])g.addColorStop(at,col);
    for(const radius of [50,41,26,16]){
      c.beginPath();c.arc(0,0,radius,0,tau);c.fillStyle=radius===41||radius===16?'#11162a':g;c.fill();
      c.lineWidth=1.1;c.strokeStyle='#efc381';c.stroke()
    }
    for(let i=0;i<16;i++){
      c.rotate(tau/16);c.fillStyle=i%2?'#d6aa65':'#81faff';c.fillRect(-2,-38,4,8)
    }
    c.restore()
  }
  function film(load,fighter){
    const sky=load('../levels/level-09-eventide-engine.png'),mercy=load('exodus/mercy-v314.webp'),
      kite=load('kite.png'),ferry=load('exodus/ferry-v314.webp');
    const path='../destruction/boss-09-solar-hydra-phase2-granular-16frame-alpha-v1-';
    const parts=['core','hydra-branch-0','hydra-branch-2','hydra-branch-1'].map(name=>load(path+name+'.png'));
    const entry=[
      [0,'MERCY FOUR  /  BRIDGE','Peregrine, can you see the horizon?'],
      [2.05,'KIRA  /  PEREGRINE','Yes. Turn away. Now.','kira'],
      [3.82,'PEREGRINE  /  SECOND SIGNAL','No. Follow my lights.','kira']
    ];
    const ambush=[
      [0,'SUNFANG  /  BEAM LOST','[ The middle head tears free. ]'],
      [1.58,'DR. SEN  /  RESEARCH','Two mouths left.']
    ];
    const ending=[
      [0,'MERCY FOUR  /  BRIDGE','We’re clear! What about the shuttles?'],
      [2.27,'KIRA  /  PEREGRINE','Turn broadside. Give them both floodlights.','kira'],
      [4.95,'MERCY FOUR  /  BRIDGE','Shuttles, follow the blue lane.'],
      [7.2,'DR. SEN  /  RESEARCH','Nine’s clear. The other carriers are still turning toward Zero.'],
      [10.1,'MARA  /  KITE STATION','Rewind that. Right where the line goes tight.'],
      [12.05,'MARA  /  KITE STATION','Put me through to the crane operators. All of them.']
    ];
    function sound(mode,prev,t,sfx){
      const at=x=>prev<x&&t>=x;
      if(mode==='ambush'&&at(.12))sfx.enemyBreak(true);
      if(mode==='ending'&&at(4.8))sfx.pickup(2);
      if(mode==='ending'&&at(10.12))sfx.voice(980,210,.42,'sine',.05)
    }
    function skyAt(c,x,y,width){
      const h=width*sky.naturalHeight/sky.naturalWidth;
      c.drawImage(sky,x-width*.523,y-h*.531,width,h)
    }
    function convoy(c,x,y,w,tilt,glow){
      c.save();c.translate(x,y);c.rotate(tilt);
      c.scale(w/256,w/256);c.drawImage(mercy,-128,-47,256,94);
      glow(c,-123,0,52,'#367fff',.72);glow(c,102,-13,25,'#ffb958',.38);
      c.restore()
    }
    function peregrine(c,x,y,scale,angle,t,calm){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
      fighter(c,0,0,t,calm);c.restore()
    }
    // Only this film shot paints the red spiral. All four pieces come from
    // Sunfang's own destruction sheets, using the same first-frame registration.
    function spiral(c,t,calm,glow,sparks){
      const u=calm?.68:ease(t/3.25),cx=474,cy=275;
      skyAt(c,cx,cy,2320);
      const cell=(im,x,y,size)=>{
        const n=im.naturalWidth/4;
        c.drawImage(im,0,0,n,n,x-size/2,y-size/2,size,size)
      };
      const size=923,bx=1195+u*70,by=245;
      c.save();c.translate(bx,by);c.rotate(-.09+u*.12);
      for(const im of parts.slice(0,3))cell(im,0,0,size);
      c.restore();
      const point=v=>{
        const a=8.2*v*v+.135,r=553*Math.pow(1-v,.72);
        return [cx+Math.cos(a)*r,cy+Math.sin(a)*r*.53]
      };
      for(let i=0;i<165;i++){
        const n=i/165,at=n*(.36+.57*u),[x,y]=point(at);
        const radius=(1-n*.7)*(6+7*Math.sin(1.97*i)**2);
        c.beginPath();c.ellipse(x,y,radius*1.66,radius*.67,-at*2.1,0,tau);
        c.fillStyle=i%4?'#a81026':'#ff3943';c.fill();
        for(let j=1;j<=3;j++){
          const z=i*4+j,off=18+45*Math.sin(z*19)**2;
          const dx=x+Math.cos(z*17)*off,dy=y+Math.sin(z*9)*off,r=radius*(.13+.43*Math.sin(z*82)**6);
          c.beginPath();c.arc(dx,dy,r,0,tau);c.fillStyle=z%3?'#ce112d':'#73102a';c.fill();
          c.beginPath();c.arc(dx-r*.24,dy-r*.32,r*.32,0,tau);c.fillStyle='#ff8475';c.fill()
        }
      }
      const [x,y]=point(.36+.57*u);
      c.save();c.translate(x,y);c.rotate(-.3-5*u);c.scale(1-u*.74,1-u*.74);
      if(u<.4){c.globalAlpha=1-u/.4;stroke(c,'#ff5fba',15,[-74,-3],[-960,-3]);stroke(c,'#fff7dd',5,[-74,-3],[-960,-3]);c.globalAlpha=1}
      cell(parts[3],112,-34,791);c.restore();
      glow(c,1021,310,120,'#ff4e19',.48);
      if(!calm)sparks(c,t,1024,315,150,true)
    }
    function draw(c,mode,t,clock,calm,{glow,sparks,plate,lit}){
      c.save();
      if(mode==='entry'){
        const u=calm?.42:ease(t/5.1);
        skyAt(c,356,270,2270+u*300);
        convoy(c,1194-u*203,304,830-u*160,.09,glow);
        c.translate(1400,0);c.scale(-1,1);
        stroke(c,'#56caff99',7,[86,111],[665+u*162,144]);
        peregrine(c,672+u*162,144,2.76-u*1.4,.09,t,calm);
        peregrine(c,219+u*181,493,4.3,-.27,t,calm)
      }else if(mode==='ambush')spiral(c,t,calm,glow,sparks);
      else if(t>=10){
        plate(c,kite,1);
        c.save();c.translate(950,92);c.scale(.255,.255);
        c.strokeStyle=gold;c.lineWidth=13;c.strokeRect(-5,-5,1410,570);
        const u=calm?.5:1-ease((t-10)/1.9);tow(c,u,glow);
        c.restore()
      }else{
        const u=calm?.53:ease(t/3.2);
        tow(c,u,glow);
        if(lit){
          const f=calm?1:ease((t-2.2)/1.18);
          for(const sign of [-1,1]){
            const y=297+sign*145;
            const end=709+f*720;
            stroke(c,'#41bfff5c',34,[700,y],[end,y]);
            stroke(c,'#d9ffff',4,[700,y],[end,y]);glow(c,700,y,134,'#4fcaff',.68)
          }
          for(let i=0;i<6;i++){
            const x=calm?795+113*i:570+((t-2.2)*211+i*141)%950;
            c.drawImage(ferry,x,190+i%3*77,128,40)
          }
        }
      }
      c.restore()
    }
    function tow(c,u,glow){
      skyAt(c,980,285,2030);
      mooring(c,240,449,118);
      cable(c,[[12,347],[107,408],[130,503],[207,565],[307,557],[365,463],[760-u*260,328]],19);
      convoy(c,717-u*313,234+u*47,603,.43-u*.54,glow)
    }
    return {entry,ambush,ending,art:{},sound,draw,
      sheets:mode=>mode==='ambush'?[sky,...parts]:mode==='ending'?[sky,mercy,ferry,kite]:[sky,mercy]}
  }
  root.StarfighterEventide={create,calls,film}
})(window);

