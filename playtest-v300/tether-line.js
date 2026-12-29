/* Starfighter · Tether Line. Mission 14, between Kite Station and Last Signal.
   Kira follows Mara's cable up to Beacon Zero. The fleet watches in silence until the Lodestar duel. The rules of the flight live in game.js. */
(function(root){
  'use strict';
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const mix=(a,b,k)=>a+(b-a)*k;
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  // When each part begins, in seconds. The end waits for Kira's answer, not for a clock.
  const TIME=Object.freeze({crowd:34,seat:72});
  // How long the ring takes to close, first time and second time, and how close together two knocks must be.
  const HOLD=Object.freeze({ring:[7.4,6],knock:1.5,ready:.6});
  const kira='KIRA  //  FLIGHT LOG',sen='DR. SEN  //  COALITION RESEARCH',ship='THE FLIGHT COMPUTER',conductor='THE CONDUCTOR';
  const cockpit=[777,232],lab=[1005,212],core=[720,801],panel=[290,700];
  // Lines 101 to 109 of the script.
  const say=(id,name,art,at,line,when)=>({voice:'K.'+id,name,art,at,line,...when});
  const calls=[
    say(101,kira,'visor',cockpit,'Nobody’s shooting.',{t:39.2}),
    say(102,sen,'sen',lab,'They’ve been told not to.',{t:42.6}),
    say(103,conductor,'conductor',core,'She sat down for you, Peregrine. You could sit down for her.',{on:'offer'}),
    say(104,sen,'sen',lab,'That isn’t you steering.',{on:'lean'}),
    say(105,ship,'radio',panel,'Welcome home, Peregrine.',{on:'welcome'}),
    say(106,conductor,'conductor',core,'Sit down, Peregrine. Sit down, and she can go home.',{on:'sit'}),
    say(107,kira,'visor',cockpit,'And then you’d ask somebody to save me.',{on:'answer'}),
    say(108,conductor,'conductor',core,'Yes.',{on:'answer'}),
    say(109,kira,'visor',cockpit,'Then no.',{on:'answer'})
  ];
  const labels={satellites:'DEAD SHIELD SATELLITES',cableice:'ICE OFF THE CABLE',squall:'THE LAST WIND',whip:'THE CABLE MOVES',static:'STATIC BETWEEN SHIPS',reach:'REACHING THREADS',heartring:'HEARTBEAT'};
  const stage={
    story:'tether',id:114,name:'TETHER LINE',sector:'THE WAY UP',art:'assets/story/hive.png',speaker:'visor',
    lanes:[.5,.36,.64],formation:[-60,38,-22,59],briefing:'Follow her cable to Beacon Zero.',hazard:'none',hazardLabel:'HER CABLE',
    sky:['#050b1f','#120f38','#3a1748'],accent:'#ff9ad0',accent2:'#8fc8ff',silhouette:'#05040d',enemyStyle:'ghost',scroll:1,
    zones:[
      {id:'sky',name:'ABOVE KITE',note:'HOME IS GETTING SMALL.',scene:'sky',wild:['satellites','cableice','squall'],labels,layers:[]},
      {id:'crowd',name:'THE CROWD',note:'NONE OF THEM ARE SHOOTING.',scene:'sky',wild:['whip','static','cableice'],labels,layers:[]},
      {id:'seat',name:'THE EMPTY SEAT',note:'IT IS THE SAME CHAIR.',scene:'sky',wild:['reach','heartring','whip'],labels,layers:[]}
    ]
  };

  // Eight ships, all facing the heart. `eye` is measured from the middle of each picture.
  const CELL={w:192,h:126},SHIPS=[{w:170,eye:[50,6]},{w:190,eye:[54,-22]},{w:160,eye:[45,-5]},{w:112,eye:[24,4]},{w:114,eye:[30,-9]},{w:96,eye:[25,-15]},{w:91,eye:[25,2]},{w:76,eye:[22,-3]}];
  const HEART={w:1402,h:561,x:870,y:210};

  // Beacon Zero comes closer all the way up. These give its size and its place for one moment.
  const steps=[[0,.03],[20,.05],[34,.09],[52,.2],[64,.36],[72,.62],[79,1.1],[1e9,1.1]];
  function sizeAt(now){for(let i=1;i<steps.length;i++)if(now<steps[i][0]){const [a,p]=steps[i-1],[b,q]=steps[i];return p*Math.pow(q/p,(now-a)/(b-a))}return 1.1}
  function heartAt(now){const near=smooth((now-46)/33);return{x:mix(846,738,near),y:mix(196,226,near),k:sizeAt(now)}}
  // Her cable, from the bottom left up to the heart. A wave on it lifts it on one side.
  function cableY(story,x,still=false){
    const h=heartAt(story.now),u=clamp((x+20)/(h.x+20),0,1);
    let y=mix(386,h.y,Math.pow(u,1.25))+(still?0:Math.sin(x*.011-story.now*.7)*8*(1-u));
    for(const wave of story.waves||[])y+=wave.amp*Math.exp(-Math.pow((x-wave.x)/64,2));
    return y
  }

  function create({W,H,document=root.document}){
    const pictures=new Map(),dots=new Map(),files=['ships.webp','moon.webp','haze.webp','beacon.webp','chair.webp'];
    function picture(name){let image=pictures.get(name);if(image)return image;image=new root.Image();if(name==='kite-v327.webp')image.onerror=()=>{picture('ball.webp');picture('limb.webp')};
      image.src='assets/story/tether/'+name;pictures.set(name,image);return image}
    const ready=image=>image.complete&&image.naturalWidth>0,prepare=()=>{
      files.forEach(picture);
      for(const name of ['kite','dawn','choir','fragments'])picture(name+'-v327.webp')
    };
    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      sprite=document.createElement('canvas');sprite.width=sprite.height=64;const b=sprite.getContext('2d');if(!b)return null;
      const g=b.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.4,color+'66');g.addColorStop(1,color+'00');b.fillStyle=g;b.fillRect(0,0,64,64);
      dots.set(color,sprite);return sprite
    }
    const spark=(ctx,color,x,y,r,alpha)=>{const s=dot(color);if(!s||alpha<=.004)return;ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(s,x-r,y-r,r*2,r*2)};
    const blend=(a,b,k)=>{const n=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),p=n(a),q=n(b);return'rgb('+p.map((v,i)=>Math.round(mix(v,q[i],k))).join()+')'};
    const SKIES=[['#040817','#0a1a40','#143058'],['#090822','#1f1144','#3c1a52'],['#1c0b2a','#481541','#6e2054']];

    // ---- The sky -----------------------------------------------------------
    // One sky for the whole climb. Home shrinks behind her while the heart grows ahead.
    function far(view){
      const {ctx,story,calm}=view,now=story.now,up=clamp((now-16)/62,0,1)*2,i=Math.min(1,Math.floor(up)),k=smooth(up-i);
      const sky=ctx.createLinearGradient(0,0,W*.55,H);SKIES[0].forEach((_,n)=>sky.addColorStop(n/2,blend(SKIES[i][n],SKIES[i+1][n],k)));ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      const travel=calm?0:story.travel,haze=smooth((now-22)/50);
      // The sky changes once, without a wrap or a camera cut. Let the dust bank
      // overtake the slower aurora as the last polar lights recede behind us.
      const clouds=smooth((now-14)/36),drift=calm?0:smooth(now/79);
      const dawn=picture('dawn-v327.webp'),choir=picture('choir-v327.webp');
      ctx.save();
      if(ready(dawn)&&clouds<1){
        ctx.globalAlpha=.93*(1-clouds);
        ctx.save();ctx.translate(W,0);ctx.scale(-1,1);
        ctx.drawImage(dawn,-112+110*drift,-55+44*drift,W+120,H+68);
        ctx.restore()
      }
      if(ready(choir)&&clouds>0){
        ctx.globalAlpha=clouds*(.88-.23*smooth((now-60)/16));
        ctx.drawImage(choir,-190*drift,-104+96*drift,W+192,H+108)
      }
      ctx.restore();
      ctx.save();ctx.fillStyle='#e6eeff';
      for(let n=0;n<210;n++){
        const deep=.2+.8*hash(n,3),x=((hash(n,1)*(W+20)-travel*4*deep)%(W+20)+W+20)%(W+20)-10,y=hash(n,2)*H,size=.6+1.5*hash(n,4)*deep;
        ctx.globalAlpha=(.25+.7*hash(n,5))*(1-.8*haze)*(calm?1:.8+.2*Math.sin(view.t*1.7+n));ctx.fillRect(x,y,size,size)
      }
      ctx.restore();
      const moon=picture('moon.webp');if(ready(moon)){ctx.save();ctx.globalAlpha=.95*(1-.75*smooth((now-50)/26));const size=mix(232,150,clamp(now/90,0,1));ctx.drawImage(moon,mix(560,392,clamp(now/90,0,1))-size/2,112-size/2,size,size);ctx.restore()}
      home(view);
      const mist=picture('haze.webp');
      if(ready(mist)&&haze>.01){ctx.save();const wide=1180,tall=664,x=-((calm?0:travel*7)%wide);ctx.globalAlpha=(ready(choir)?.26:.62)*haze;for(let n=0;n<2;n++)ctx.drawImage(mist,x+n*wide,-62,wide,tall);ctx.restore()}
      heart(view);return true
    }
    function home(view){
      const {ctx,story,calm}=view,now=story.now,u=clamp(now/TIME.crowd,0,1),v=clamp((now-TIME.crowd)/44,0,1);
      const r=now<TIME.crowd?1500*Math.pow(620/1500,smooth(u)*.5+u*.5):620*Math.pow(210/620,v),edge=now<TIME.crowd?mix(318,188,u):mix(188,74,v),x=edge-r,y=H*.56-(calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*18);
      const globe=picture('kite-v327.webp');
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      if(ready(globe)){
        // The atmosphere ends 3% inside the frame. Sample only the visible
        // crescent at native resolution on the way out of the atmosphere.
        const half=r/.938,src=globe.naturalWidth/(2*half),w=x+half,dy=Math.min(y,half),ht=dy+Math.min(H-y,half);
        ctx.globalAlpha=.78+.22*smooth(now/46);
        ctx.drawImage(globe,(half-x)*src,(half-dy)*src,w*src,ht*src,0,y-dy,w,ht)
      }else if(pictures.has('ball.webp')){
        const ball=picture('ball.webp'),limb=picture('limb.webp'),near=smooth((r-690)/70);
        if(near<1&&ready(ball)){ctx.globalAlpha=1;ctx.drawImage(ball,x-1.16*r,y-1.16*r,2.32*r,2.32*r)}
        if(near>0&&ready(limb)){ctx.globalAlpha=near;ctx.fillStyle='#050a18';ctx.fillRect(0,0,Math.max(0,x+.68*r),H);ctx.drawImage(limb,x+.66*r,y-.44*r,.43*r,.88*r)}
      }
      // Dawn is close. It waits just behind the edge of the world.
      ctx.globalCompositeOperation='lighter';const sx=x+r*.801,sy=y-r*.599,g=clamp(now/120,.12,1);spark(ctx,'#ff9a58',sx,sy,90+150*g,.42);spark(ctx,'#ffd6a0',sx,sy,30+46*g,.7);ctx.restore()
    }
    let round=null;
    function smallHeart(){
      if(round)return round;const image=picture('beacon.webp');if(!ready(image))return null;
      const c=document.createElement('canvas');c.width=c.height=400;const b=c.getContext('2d');if(!b)return null;
      const s=image.naturalWidth/HEART.w;b.drawImage(image,(HEART.x-205)*s,(HEART.y-205)*s,410*s,410*s,0,0,400,400);
      b.globalCompositeOperation='destination-in';const g=b.createRadialGradient(200,200,60,200,200,198);g.addColorStop(0,'#000');g.addColorStop(.55,'#000000b0');g.addColorStop(1,'#00000000');b.fillStyle=g;b.fillRect(0,0,400,400);return round=c
    }
    const beat=(now,every=2.3)=>{const u=now%every,p=(at,long)=>u>=at&&u<at+long?Math.pow(1-(u-at)/long,2):0;return Math.max(p(0,.6),.65*p(.3,.65))};
    function heart(view){
      const {ctx,story,calm}=view,h=heartAt(story.now),pulse=calm?.3:beat(story.now),k=h.k*(1+.012*pulse),whole=smooth((h.k-.3)/.34),y=h.y-(calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*14*h.k);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff4f9c',h.x,y,70+260*h.k,.26+.12*pulse);ctx.globalCompositeOperation='source-over';
      const small=whole<1&&smallHeart(),big=picture('beacon.webp');
      if(small){ctx.globalAlpha=1-whole*.6;const r=205*k*1.25;ctx.drawImage(small,h.x-r,y-r,r*2,r*2)}
      if(whole>0&&ready(big)){ctx.globalAlpha=whole*(view.clear?.72:1);ctx.drawImage(big,h.x-HEART.x*k,y-HEART.y*k,HEART.w*k,HEART.h*k)}
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff8fc4',h.x,y,16+78*h.k,.75+.25*pulse);spark(ctx,'#ffe3ee',h.x,y,8+22*h.k,.9);
      ctx.restore()
    }

    // ---- The crowd ---------------------------------------------------------
    // Everybody in it has a place, a depth and a side to step to. Nobody ever touches the ship.
    const crowd=[];
    for(let i=0;i<150;i++){
      const near=i>=122,deep=near?1+hash(i,7)*.5:.32+.6*hash(i,7),kind=near?i%3:3+i%5,size=near?70+52*hash(i,2):16+30*deep*(.7+.6*hash(i,2));
      let y=26+hash(i,3)*(H-52);if(near)y=hash(i,4)<.5?18+hash(i,3)*92:H-18-hash(i,3)*92;
      crowd.push({i,near,deep,kind,size,at:hash(i,1),y,off:0,side:0,arrive:near?.35+.6*hash(i,6):hash(i,6)*.9,x:0,py:y})
    }
    crowd.sort((a,b)=>a.deep-b.deep);
    const SPAN=W+260;
    const gather=now=>smooth((now-19)/26);
    // Where the open lane runs at one point across the field. It follows her with a small delay.
    function laneAt(story,x,heroX,heroY){
      const seat=seatAt(story),grip=story.hold?clamp(story.hold.age/1.4,0,1):0,trail=story.trail,ahead=Math.max(0,x-heroX),back=trail.length?trail[Math.max(0,trail.length-1-Math.floor(ahead/900/.05))]:heroY;
      const lane=ahead>0?back:heroY;return grip?mix(lane,mix(heroY,seat.y,clamp((x-heroX)/Math.max(40,seat.x-heroX),0,1)),grip):lane
    }
    // Moves everybody by one step. Called by the game, so a paused game holds still.
    function tick(story,dt,heroX,heroY){
      story.trailClock=(story.trailClock||0)+dt;while(story.trailClock>=.05){story.trailClock-=.05;story.trail.push(heroY);if(story.trail.length>40)story.trail.shift()}
      const h=heartAt(story.now),seat=seatAt(story),clear=smooth((story.now-TIME.seat+4)/7);
      for(const one of crowd){
        const speed=one.near?66:14+20*one.deep;one.x=((one.at*SPAN-story.travel*speed)%SPAN+SPAN)%SPAN-130;
        const base=one.y+Math.sin(story.now*.8+one.i)*3,lane=laneAt(story,one.x,heroX,heroY),dy=base-lane,behind=clamp((heroX-60-one.x)/150,0,1),room=(one.near?82:46)+one.size*.42,wide=room*2.2;
        if(!one.side)one.side=dy<0?-1:1;else if(dy*one.side<-room*.7)one.side=-one.side;
        let push=0;const far=dy*one.side;if(far<wide)push=(room+(wide-room)*clamp(far/wide,0,1)-far)*one.side*(1-behind);
        // The seat stays in plain sight.
        if(clear>0){const ox=one.x-seat.x,oy=base+push-seat.y,d=Math.hypot(ox,oy*1.15)||1,keep=(150+one.size*.4)*clear;if(d<keep)push+=(oy<0?-1:1)*(keep-d)*1.1}
        one.off+=(push-one.off)*(1-Math.exp(-dt*(push===0?1.6:5.5)));one.py=base+one.off;
        one.turn=clamp((story.turn*1240-Math.hypot(one.x-h.x,one.py-h.y))/210,0,1)
      }
    }
    // Two cheap sheets of very small ships behind everybody else.
    const sheets={};
    function sheet(awake){
      if(sheets[awake])return sheets[awake];const image=picture('ships.webp');if(!ready(image))return null;
      const c=document.createElement('canvas');c.width=1440;c.height=810;const b=c.getContext('2d');if(!b)return null;b.scale(1.5,1.5);
      for(let i=0;i<520;i++){const kind=3+i%5,size=6+9*hash(i,31),k=size/SHIPS[kind].w,x=hash(i,32)*W,y=hash(i,33)*H;for(const o of [0,W,-W]){if(x+o<-20||x+o>W+20)continue;b.globalAlpha=.4+.5*hash(i,34);b.save();b.translate(x+o,y);if(awake)b.scale(-1,1);b.drawImage(image,kind*CELL.w,awake?CELL.h:0,CELL.w,CELL.h,-CELL.w*k/2,-CELL.h*k/2,CELL.w*k,CELL.h*k);b.restore()}}
      return sheets[awake]=c
    }
    function drawCrowd(view){
      const {ctx,story,calm}=view,image=picture('ships.webp'),many=gather(story.now);if(many<=0||!ready(image))return;
      const h=heartAt(story.now),soft=(view.clear?.5:1)*(story.duel?.38:1),x=-((calm?0:story.travel*9)%W);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      for(const awake of [0,1]){const c=sheet(awake),a=awake?story.turn:1-story.turn;if(!c||a<=0)continue;ctx.globalAlpha=.43*many*a*soft;ctx.drawImage(c,x,0,W,H);ctx.drawImage(c,x+W,0,W,H)}
      for(const one of crowd){
        const seen=clamp((many-one.arrive)*6,0,1);if(!seen||one.x<-120||one.x>W+120)continue;
        const y=calm?one.y+one.off:one.py,q=one.turn||0,face=(tx,ty)=>{const a=Math.atan2(ty-y,tx-one.x),dir=clamp((tx-one.x)/Math.max(22,one.size*.6),-1,1),r=Math.atan2(Math.sin(a),Math.abs(Math.cos(a)));return[dir,r]};
        const [d0,r0]=face(h.x,h.y),[d1,r1]=face(view.heroX,view.heroY),flip=d0===d1?d0:mix(d0,d1,smooth(q))||.01,tilt=mix(r0*.6,r1*.9,smooth(q)),art=SHIPS[one.kind],k=one.size/art.w;
        ctx.save();ctx.translate(one.x,y);ctx.scale(Math.abs(flip)<.08?.08*(flip<0?-1:1):flip,1);ctx.rotate(tilt);
        // Keep moving silhouettes off the bright edge of the seat and the player.
        const space=Math.min(1,Math.hypot((one.x-view.heroX)*.72,y-view.heroY)/110);
        const light=(one.near?.98:.25+.63*one.deep)*seen*soft*(.3+.7*smooth(space)),w=CELL.w*k,t=CELL.h*k;
        if(q<1){ctx.globalAlpha=light;ctx.drawImage(image,one.kind*CELL.w,0,CELL.w,CELL.h,-w/2,-t/2,w,t)}
        if(q>0){ctx.globalAlpha=light*q;ctx.drawImage(image,one.kind*CELL.w,CELL.h,CELL.w,CELL.h,-w/2,-t/2,w,t);ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5a86',art.eye[0]*k,art.eye[1]*k,one.size*(.2+.22*Math.sin(q*Math.PI)),.9*q*seen*soft)}
        ctx.restore()
      }
      ctx.restore()
    }

    // ---- The cable and the seat --------------------------------------------
    function cable(view){
      const {ctx,story,calm}=view,h=heartAt(story.now),run=(offset,phase)=>{ctx.beginPath();for(let i=0;i<=60;i++){const u=i/60,x=-20+(h.x+20)*u;ctx.lineTo(x,cableY(story,x,calm)+Math.sin(u*46+phase)*offset*(1-u*.86))}};
      ctx.save();ctx.lineCap=ctx.lineJoin='round';
      const thick=ctx.createLinearGradient(0,0,h.x,0);thick.addColorStop(0,'#05030b');thick.addColorStop(.3,'#05030bd0');thick.addColorStop(.72,'#05030b00');ctx.strokeStyle=thick;ctx.lineWidth=11;run(0,0);ctx.stroke();
      ['#9a7cc8','#6d5a96','#b894d6','#59507c'].forEach((color,i)=>{const g=ctx.createLinearGradient(0,0,h.x,0);g.addColorStop(0,color);g.addColorStop(1,'#ff9ad0');ctx.strokeStyle=g;ctx.globalAlpha=.9;ctx.lineWidth=1.7;run(3.4,i*Math.PI/2);ctx.stroke()});
      // Foreshortened crimp bands recede into the heart. Derive their angle
      // from the same moving curve as the hazard so the metal rides the whip.
      const phase=calm?0:(story.travel*.34)%1;
      for(let n=0;n<9;n++){
        const depth=(n+1-phase)/9,u=1-(1-depth)**1.65,x=mix(-20,h.x,u),y=cableY(story,x,calm);
        const slope=(cableY(story,x+3,calm)-cableY(story,x-3,calm))/6,k=1.1-.8*u;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan(slope));ctx.scale(k,k);
        ctx.globalAlpha=.96*(1-smooth((u-.78)/.2));
        ctx.fillStyle='#131124';ctx.fillRect(-7,-6,14,12);
        ctx.fillStyle='#746b81';ctx.fillRect(-5,-5,10,9);
        ctx.fillStyle='#251b36';ctx.fillRect(-3,-5,6,10);
        ctx.fillStyle='#f5dbb4';ctx.fillRect(-5,-4,10,2);
        ctx.fillStyle='#ff8fc4';ctx.fillRect(-2,0,4,2);
        ctx.restore()
      }
      ctx.globalCompositeOperation='lighter';
      for(let i=0;i<7;i++){const u=calm?(i+.5)/7:(story.now*.13+i/7)%1,x=-20+(h.x+20)*u;spark(ctx,'#ff8fd0',x,cableY(story,x,calm),12*(1-u*.7),.85*Math.sin(u*Math.PI))}
      ctx.restore()
    }
    // Where she would sit.
    function seatAt(story){const h=heartAt(story.now);return{x:h.x-12*h.k,y:h.y+42*h.k,front:h.x-112*h.k}}
    function chair(view){
      const {ctx,story,calm}=view,h=heartAt(story.now),show=smooth((h.k-.42)/.4),image=picture('chair.webp');if(show<=0||!ready(image))return;
      const seat=seatAt(story),w=172*h.k,t=w*460/490,sway=calm?0:Math.sin(story.now*.6)*3,x=seat.x,y=seat.y+sway,grip=story.hold?clamp(story.hold.age/1.2,0,1):0;
      ctx.save();ctx.globalAlpha=show;ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5aa0',x,y-8,(120+30*grip)*h.k,.55*show);spark(ctx,'#ffd0e2',x+6,y-20,70*h.k,.7*show);ctx.globalCompositeOperation='source-over';
      // The warm chair must read against a white-hot core.
      const shade=ctx.createRadialGradient(x,y,0,x,y,t*.68);
      shade.addColorStop(0,'#12081cf7');shade.addColorStop(.42,'#240e31d8');shade.addColorStop(.61,'#5512327a');shade.addColorStop(1,'#210d2800');
      ctx.globalAlpha=show;ctx.fillStyle=shade;ctx.fillRect(x-t,y-t,t*2,t*2);
      // Threads hold it up, the way they held Mara's.
      ctx.lineCap='round';for(let i=0;i<9;i++){const a=i/9*Math.PI*2+.3,r=(190+60*hash(i,41))*h.k,bx=x+Math.cos(a)*w*.36,by=y+Math.sin(a)*t*.3,ex=x+Math.cos(a)*r,ey=y+Math.sin(a)*r*.8,b=calm?0:Math.sin(story.now*.9+i)*14;ctx.strokeStyle='#ff7ab8';ctx.globalAlpha=.55*show;ctx.lineWidth=2.4*h.k;ctx.beginPath();ctx.moveTo(bx,by);ctx.quadraticCurveTo((bx+ex)/2+b,(by+ey)/2-b,ex,ey);ctx.stroke();ctx.strokeStyle='#ffe0ee';ctx.lineWidth=.8;ctx.stroke()}
      ctx.globalCompositeOperation='lighter';
      spark(ctx,'#ffa156',x-w*.08,y-t*.19,t*.53,show*(.22+.08*grip));
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=show;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,x-w/2,y-t/2,w,t);
      // Its straps are open, and they are looking for her.
      for(let s=0;s<2;s++){const ax=x-w*(s?.05:.19),ay=y-t*.13+s*6,reach=(24+74*grip)*h.k;ctx.strokeStyle=s?'#ff9ac8':'#ffb8d8';ctx.lineWidth=3*h.k;ctx.globalAlpha=.9*show;ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(ax-reach*.4,ay-26*h.k+(calm?0:Math.sin(story.now*1.7+s*2)*9),ax-reach,ay-(calm?0:Math.sin(story.now*1.3+s)*12));ctx.stroke()}
      ctx.restore()
    }
    function glow(view){
      const {ctx,story,calm}=view;drawCrowd(view);cable(view);chair(view);
      // The quiet closes in while the ship is held.
      const grip=story.hold?clamp(story.hold.age/1.4,0,1):story.lean*.5;
      if(grip>0){ctx.save();const g=ctx.createRadialGradient(W*.6,H*.5,170,W*.55,H*.5,640);g.addColorStop(0,'#14020c00');g.addColorStop(1,'#14020ce0');ctx.globalAlpha=grip*(view.clear?.5:.85);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore()}
      // Three faint taps from somebody underneath the machine, and Kira's two in answer.
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const tap of story.taps){const u=(story.now-tap.at)/tap.long;if(u<0||u>=1)continue;const r=calm?tap.r*.6:8+tap.r*Math.pow(u,.7);ctx.globalAlpha=(1-u)*tap.power;ctx.strokeStyle=tap.color;ctx.lineWidth=tap.wide;ctx.beginPath();ctx.arc(tap.x,tap.y,r,0,Math.PI*2);ctx.stroke()}
      ctx.restore()
    }

    // ---- Over the ships ----------------------------------------------------
    // What holds the ship, the ring that closes, and what to do about it.
    function front(ctx,story,hero,{calm,label}){
      const hold=story.hold,pull=hold?clamp(hold.age/1,0,1):story.lean;if(pull<=0)return;
      const seat=seatAt(story),h=heartAt(story.now);ctx.save();ctx.lineCap='round';
      for(let i=0;i<5;i++){const bend=(i-2)*26+(calm?0:Math.sin(story.now*2.2+i*1.7)*16),ax=seat.x-(39+5*Math.sin(i))*h.k,ay=seat.y-14+i*7+(calm?0:Math.sin(story.now*.6)*3),bx=hero.x+12,by=hero.y+(i-2)*4;for(const [wide,color,a] of [[5,'#ff3f92',.22],[1.6,'#ffc2de',.8]]){ctx.globalAlpha=a*pull;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo((ax+bx)/2,(ay+by)/2+bend,bx,by);ctx.stroke()}}
      if(!hold){ctx.restore();return}
      const left=clamp(hold.age/hold.ring,0,1),hot=left>.62,r=40-6*left;
      ctx.globalAlpha=.85*pull;ctx.strokeStyle='#07040c';ctx.lineWidth=7;ctx.beginPath();ctx.arc(hero.x,hero.y,r,0,Math.PI*2);ctx.stroke();
      // Keep the remaining time legible even when the heart flashes.
      ctx.globalAlpha=1;ctx.strokeStyle=hot?'#ff6978':'#ffc98a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(hero.x,hero.y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*left);ctx.stroke();
      const angle=Math.PI*(2*left-.5),tx=hero.x+Math.cos(angle)*r,ty=hero.y+Math.sin(angle)*r;
      ctx.fillStyle='#fff6e0';ctx.beginPath();ctx.arc(tx,ty,3,0,Math.PI*2);ctx.fill();
      // The words come with the taps, always in the same place.
      const say=clamp((hold.age-.7)/.35,0,1);if(say>0){
        const x=W/2-60,y=104;ctx.globalAlpha=.96*say;ctx.fillStyle='#04040cf0';ctx.fillRect(x-176,y-34,352,84);ctx.fillStyle='#ffc98a';ctx.fillRect(x-176,y-34,352,2);
        ctx.globalAlpha=say;ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.font='700 25px Oxanium, sans-serif';ctx.fillStyle='#ffffff';ctx.fillText('KNOCK BACK',x,y-4);
        ctx.font='700 12px Oxanium, sans-serif';const word=label.toUpperCase(),wide=Math.max(54,ctx.measureText(word).width+26),next=hold.count;
        ctx.textAlign='left';ctx.fillStyle='#c9d6e8';ctx.font='600 11px Oxanium, sans-serif';const lead='TAP TWICE',lw=ctx.measureText(lead).width,total=lw+14+wide*2+10;let at=x-total/2;ctx.fillText(lead,at,y+30);at+=lw+14;ctx.textAlign='center';ctx.font='700 12px Oxanium, sans-serif';
        for(let i=0;i<2;i++){const done=i<next,ping=!done&&i===next&&!calm?.5+.5*Math.sin(story.now*9):1;ctx.fillStyle=done?'#8ff4ff':'#1a1626';ctx.fillRect(at,y+13,wide,26);ctx.globalAlpha=say*(done?1:.45+.55*ping);ctx.strokeStyle=done?'#e8feff':'#ffc98a';ctx.lineWidth=2;ctx.strokeRect(at+1,y+14,wide-2,24);ctx.globalAlpha=say;ctx.fillStyle=done?'#06222a':'#ffffff';ctx.fillText(word,at+wide/2,y+30.5);at+=wide+10}
      }
      ctx.restore()
    }

    // ---- Hazards -----------------------------------------------------------
    function hazard(ctx,h,story,hero,{calm,clear}){
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      if(h.variant==='satellite')satellite(ctx,h,calm);
      else if(h.variant==='cableice')ice(ctx,h,calm);
      else if(h.type==='whip'){
        const near=clamp(1-h.warn/h.full,0,1),end=heartAt(story.now).x,flat={now:story.now};
        if(h.warn>0||h.x>120){ // the space the wave will use
          const line=k=>{for(let i=0;i<=40;i++){const x=-10+(end+10)*i/40;ctx.lineTo(x,cableY(flat,x,true)+h.amp*k)}},fade=h.warn>0?.65+.35*near:.6;
          ctx.globalAlpha=.4*fade;ctx.fillStyle='#0a0210';ctx.beginPath();line(0);for(let i=40;i>=0;i--){const x=-10+(end+10)*i/40;ctx.lineTo(x,cableY(flat,x,true)+h.amp)}ctx.closePath();ctx.fill();
          for(const [wide,color] of [[5.4,'#0a0410'],[2.6,'#fff3d6']]){ctx.globalAlpha=.9*fade;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash([12,10]);ctx.beginPath();line(1);ctx.stroke()}ctx.setLineDash([])
        }
        ctx.globalCompositeOperation='lighter';
        if(h.warn>0)spark(ctx,'#ffd0ea',end-20,cableY(story,end-20,calm),34+30*near,.6+.4*near);
        else{ctx.strokeStyle='#ffe6f4';for(const [wide,a] of [[13,.22],[4,.9]]){ctx.globalAlpha=a;ctx.lineWidth=wide;ctx.beginPath();for(let i=-14;i<=14;i++){const x=h.x+i*9;ctx.lineTo(x,cableY(story,x,calm))}ctx.stroke()}spark(ctx,'#ffb0d8',h.x,cableY(story,h.x,calm),46,.9)}
      }
      else if(h.type==='static'){
        const image=picture('ships.webp');if(ready(image)){ctx.globalAlpha=1;for(const [y,kind] of [[h.y1,0],[h.y2,2]]){const k=92/SHIPS[kind].w;ctx.drawImage(image,kind*CELL.w,0,CELL.w,CELL.h,h.x-CELL.w*k/2-14,y-CELL.h*k/2,CELL.w*k,CELL.h*k)}}
        ctx.globalCompositeOperation='lighter';const seed=calm?3:Math.floor(h.phase*22);
        if(h.arming>0){ctx.globalAlpha=.65*h.arming;ctx.strokeStyle='#d6c4ff';ctx.lineWidth=1.8;ctx.setLineDash([4,9]);ctx.beginPath();ctx.moveTo(h.x,h.y1);ctx.lineTo(h.x,h.y2);ctx.stroke();ctx.setLineDash([])}
        const lit=Math.max(h.arming*.8,h.live?1:0);for(const y of [h.y1,h.y2])spark(ctx,'#b8a0ff',h.x,y,14+24*lit,.35+.6*lit);
        if(h.live)for(const [wide,color,alpha,rough] of [[14,'#7a4fff',.28,1],[5,'#c3a8ff',.65,1],[2,'#ffffff',1,1],[1,'#e2d4ff',.7,2.1]]){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(let i=0;i<=20;i++){const u=i/20;ctx.lineTo(h.x+(hash(i,seed)-.5)*20*rough*Math.sin(u*Math.PI),mix(h.y1,h.y2,u))}ctx.stroke()}
      }
      else if(h.type==='reach'&&h.delay<=0){
        const near=clamp(1-h.warn/h.full,0,1),long=h.warn>0?1:clamp((h.full2-h.active)/.12,0,1),tip=k=>[h.ox+(h.ex-h.ox)*k,h.oy+(h.ey-h.oy)*k];
        if(h.warn>0){for(const [wide,color,a] of [[34,'#0a0210',.4],[5.4,'#0a0410',.9],[2.8,'#fff3d6',1]]){ctx.globalAlpha=a*(.6+.4*near);ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash(wide<10?[13,10]:[]);ctx.beginPath();ctx.moveTo(h.ox,h.oy);ctx.lineTo(...tip(1));ctx.stroke()}ctx.setLineDash([]);ctx.globalCompositeOperation='lighter';spark(ctx,'#ff8fc4',h.ox,h.oy,30+40*near,.7)}
        else{
          const fade=clamp(h.active/.16,0,1),[x,y]=tip(long),nx=-(h.ey-h.oy),ny=h.ex-h.ox,n=Math.hypot(nx,ny)||1;ctx.globalCompositeOperation='lighter';
          for(let s=0;s<4;s++)for(const [wide,color,a] of s?[[2.2,'#ff7ab8',.8]]:[[20,'#ff2f86',.3],[9,'#ff7ab8',.6],[3.4,'#fff0f7',1]]){ctx.globalAlpha=a*fade;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(let i=0;i<=22;i++){const u=i/22,w=s?Math.sin(u*Math.PI*3+s*2+(calm?0:h.phase*30))*11*Math.sin(u*Math.PI):0;ctx.lineTo(mix(h.ox,x,u)+nx/n*w,mix(h.oy,y,u)+ny/n*w)}ctx.stroke()}
        }
      }
      ctx.restore()
    }
    // One of the old shield's satellites. It has not worked for years.
    function satellite(ctx,h,calm){
      const r=h.r;ctx.translate(h.x,h.y);ctx.rotate(h.rot);
      const atlas=picture('fragments-v327.webp');
      if(ready(atlas)){
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(atlas,(h.seed&1)*280,0,280,152,-2.15*r,-1.31*r,4.3*r,2.12*r);
        const power=calm?.45:.5+.5*Math.sin(h.phase*2.2+h.seed);
        ctx.globalCompositeOperation='lighter';spark(ctx,'#ff674f',r*.32,r*.36,r*.55,.25+.7*power);
        return
      }
      for(const s of [-1,1]){
        ctx.fillStyle='#07090f';ctx.fillRect(s>0?r*.5-2:-r*2.15-2,-r*.52-2,r*1.65+4,r*1.04+4);
        for(let i=0;i<3;i++)for(let j=0;j<2;j++){const gone=hash(h.seed+i*3+s,j)<.24;ctx.fillStyle=gone?'#0a0e18':['#233d70','#2c4c86','#1c3260'][(i+j)%3];ctx.fillRect((s>0?r*.5:-r*2.15)+i*r*.55+1,-r*.52+j*r*.52+1,r*.55-2,r*.52-2)}
        ctx.fillStyle='#9fc4ea';ctx.globalAlpha=.75;ctx.fillRect(s>0?r*.5:-r*2.15,-r*.52,r*1.65,1.6);ctx.globalAlpha=1
      }
      const g=ctx.createLinearGradient(0,-r*.7,0,r*.7);g.addColorStop(0,'#d9d2c2');g.addColorStop(.45,'#8c8577');g.addColorStop(1,'#2d2b2e');ctx.fillStyle='#07090f';ctx.fillRect(-r*.62-2,-r*.74-2,r*1.24+4,r*1.48+4);ctx.fillStyle=g;ctx.fillRect(-r*.62,-r*.74,r*1.24,r*1.48);
      ctx.fillStyle='#4a4640';ctx.fillRect(-r*.62,-r*.12,r*1.24,3);ctx.fillRect(-r*.1,-r*.74,3,r*1.48);
      ctx.strokeStyle='#e8e2d2';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-r*1.06,r*.42,.25,Math.PI-.25);ctx.stroke();ctx.beginPath();ctx.moveTo(0,-r*.72);ctx.lineTo(0,-r*1.16);ctx.stroke();
      ctx.globalCompositeOperation='lighter';if(calm||Math.sin(h.phase*2.2+h.seed)>.6)spark(ctx,'#ff5a4a',r*.3,r*.4,9,.9)
    }
    function ice(ctx,h,calm){
      const r=h.r;ctx.translate(h.x,h.y);ctx.rotate(h.rot);
      const atlas=picture('fragments-v327.webp');
      if(ready(atlas)){
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(atlas,(h.seed&1)*280,152,280,152,-1.36*r,-.8*r,2.72*r,1.6*r);
        ctx.globalCompositeOperation='lighter';
        spark(ctx,'#94edff',-.28*r,-.4*r,r*.88,calm?.28:.15+.6*Math.pow(Math.cos(h.rot+.6),8));
        return
      }
      ctx.beginPath();for(let i=0;i<7;i++){const a=i/7*Math.PI*2,q=r*(.72+.5*hash(h.seed+i,2));ctx.lineTo(Math.cos(a)*q*1.35,Math.sin(a)*q*.8)}ctx.closePath();
      ctx.strokeStyle='#071222';ctx.lineWidth=4;ctx.stroke();const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#f2fbff');g.addColorStop(.5,'#8fc3e6');g.addColorStop(1,'#3a6496');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#e8f8ff';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='#ffffffb0';ctx.beginPath();ctx.moveTo(-r*.7,-r*.1);ctx.lineTo(-r*.1,-r*.5);ctx.lineTo(r*.1,-r*.1);ctx.closePath();ctx.fill()
    }
    return{prepare,far:view=>far(view),glow,lights(){},front,hazard,tick,crowd,seatAt,get ready(){return files.every(name=>ready(picture(name)))}}
  }

  const sounds={
    groan(sfx,power=1){sfx.filteredVoice(96,58,1.2,'sawtooth',.03*power,420,0,.12);sfx.filteredVoice(143,92,.9,'sawtooth',.016*power,600,.12,.1);sfx.noise(.5,.012*power,700,'bandpass',.05)},
    pull(sfx,power){sfx.filteredVoice(62+34*power,58+40*power,.5,'sawtooth',.012+.014*power,320+380*power,0,.08)},
    faint(sfx){sfx.voice(188,118,.11,'sine',.05);sfx.voice(376,290,.05,'triangle',.018);sfx.noise(.04,.016,800,'lowpass')},
    knock(sfx){sfx.voice(204,122,.1,'sine',.15);sfx.voice(410,300,.05,'triangle',.07);sfx.noise(.04,.07,1100,'lowpass')},
    free(sfx){sfx.noise(.35,.03,1500,'bandpass');sfx.voice(220,520,.4,'triangle',.045,.02);sfx.voice(330,780,.5,'sine',.03,.08)},
    seat(sfx){sfx.voice(110,38,.7,'sine',.14);sfx.noise(.2,.05,500,'lowpass');sfx.filteredVoice(300,80,.5,'sawtooth',.025,900,.04,.02)},
    whip(sfx){sfx.noise(.6,.035,900,'bandpass');sfx.filteredVoice(150,70,.6,'triangle',.05,900,0,.03)},
    crackle(sfx){sfx.noise(.16,.026,4200,'bandpass');sfx.filteredVoice(900,240,.2,'sawtooth',.014,2600,0,.01)},
    lash(sfx){sfx.noise(.14,.05,2600,'bandpass');sfx.voice(760,120,.22,'triangle',.05)},
    // Thousands of small motors, one after another, and then nothing.
    turning(sfx){sfx.voice(54,36,2.4,'sine',.13);for(let i=0;i<26;i++){const at=.05+i*.075+.03*hash(i,51);sfx.voice(620+900*hash(i,52),420+500*hash(i,53),.05,'square',.007+.006*hash(i,54),at);if(i%3===0)sfx.noise(.05,.012,2200+1600*hash(i,55),'bandpass',at)}}
  };
  root.StarfighterTether={TIME,HOLD,stage,calls,create,sounds,heartAt,cableY}
})(window);
