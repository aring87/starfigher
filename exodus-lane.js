/* Starfighter · Exodus Lane. The first level, before Mission 1.
   Everybody else is leaving. One small ship points the other way.
   Words, pictures and sound live here. The rules live in game.js. */
(function(root){
  'use strict';
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value)),mix=(a,b,k)=>a+(b-a)*k;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  const TIME=Object.freeze({ferry:46,last:96});
  const control='FLIGHT CONTROL  //  TRIANGULAM',kira='KIRA  //  PEREGRINE',tower=[85,205],cockpit=[777,232];
  // Lines 1 to 5 of the script. They are read on screen until the voices are chosen.
  const say=(id,name,art,at,line,on)=>({voice:'E.'+id,text:true,name,art,at,line,on});
  const calls=[
    say(1,control,'hangar',tower,'All ships, keep moving. Do not stop for anybody.','start'),
    say(2,control,'hangar',tower,'Mercy Four, you’re falling behind. Mercy Four, it’s right on top of you!','behind'),
    say(3,kira,'visor',cockpit,'I see it.','behind'),
    say(4,control,'hangar',tower,'Peregrine, there are people alive in here because of you. Now turn around. Please.','safe'),
    say(5,kira,'visor',cockpit,'Get them home.','safe')
  ];
  const labels={dart:'PANICKED SHUTTLE',box:'LOST CARGO',wash:'ENGINE WASH',fuel:'BURNING FUEL',drum:'LOOSE FUEL DRUMS'};
  const none=[{texture:'steel',colors:['#05070b','#10151c','#222b35','#46525d','#8d9aa3'],square:46,spikes:0,spikeLength:0,rough:.6,speed:0,lift:0,top:-90,bottom:-90}];
  const stage={
    story:'exodus',id:117,name:'EXODUS LANE',sector:'TRIANGULAM // HOME SPACE',art:'assets/story/exodus/lane.jpg',speaker:'hangar',gentle:true,
    lanes:[.5,.4,.6],formation:[-60,38,-22,59],briefing:'Everyone else is going the other way.',hazard:'none',hazardLabel:'SHIPS IN A HURRY',
    sky:['#14060f','#3a1226','#7a2f2c'],accent:'#ffb46a',accent2:'#7fd6e8',silhouette:'#12060d',enemyStyle:'seed',scroll:1,
    zones:[
      {id:'lane',name:'THE EXODUS LANE',note:'EVERYONE ELSE IS GOING THE OTHER WAY.',scene:'lane',wild:['dart','box','wash'],labels,night:'#0a0410',layers:none},
      {id:'ferry',name:'THE BROKEN FERRY',note:'NOBODY IS SUPPOSED TO STOP.',scene:'storm',cut:true,wild:['drum','fuel','box'],labels,night:'#0a0410',layers:none},
      {id:'last',name:'THE BACK OF THE LINE',note:'ONE SHIP IS STILL OUT HERE.',scene:'dark',cut:true,dark:.33,night:'#04020a',layers:none}
    ]
  };
  // Width on screen, height, and where the engines sit, for every ship that flies in the lane.
  const SHIPS={ferry:{w:330,h:103,jet:.53,wide:.3,seats:[[-.06,-.3],[.2,-.28],[-.2,.24],[.1,.27]]},hauler:{w:300,h:63,jet:.52,wide:.42,seats:[[-.16,-.42],[.12,-.4],[-.02,.42]]},bus:{w:122,h:48,jet:.5,wide:.5,seats:[[-.04,-.36],[.1,.36]]},tanker:{w:290,h:68,jet:.42,wide:.42,seats:[[-.2,-.42],[.06,-.46],[-.08,.44]]},mercy:{w:256,h:94,jet:.52,wide:.34}};
  // The giant ferry is 1700 wide. Its windows stand in two rows.
  const WALL={w:1700,h:380,y:80},PANE=(i,row)=>[291+82*i,row?224:142];

  function create({W,H,document=root.document}){
    const pictures=new Map(),dots=new Map(),TALL=H*1.05,files=['lane.jpg','storm.jpg','dark.jpg','far.webp','near.webp','wall.webp','ferry.webp','hauler.webp','bus.webp','tanker.webp','mercy.webp','mercy-lit.webp','pod.webp','buoy.webp','drum.webp','crates.webp','bow.webp','stern.webp'];
    let flame=null;
    function picture(name){let image=pictures.get(name);if(image)return image;image=new root.Image();image.src='assets/story/exodus/'+name;pictures.set(name,image);return image}
    const ready=image=>image.complete&&image.naturalWidth>0;
    const prepare=()=>{for(const name of files)picture(name)};
    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      sprite=document.createElement('canvas');sprite.width=sprite.height=64;const b=sprite.getContext('2d');if(!b)return null;
      const g=b.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.4,color+'66');g.addColorStop(1,color+'00');b.fillStyle=g;b.fillRect(0,0,64,64);
      dots.set(color,sprite);return sprite
    }
    const spark=(ctx,color,x,y,r,alpha)=>{const s=dot(color);if(!s||alpha<=.004)return;ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(s,x-r,y-r,r*2,r*2)};
    // One long engine flame, painted once and then only stretched.
    function jet(ctx,x,y,long,high,power,calm,now,seed=0){
      if(!flame){flame=document.createElement('canvas');flame.width=256;flame.height=48;const b=flame.getContext('2d');if(!b)return;
        const g=b.createLinearGradient(0,0,256,0);g.addColorStop(0,'#fff1d0');g.addColorStop(.07,'#ffc27a');g.addColorStop(.2,'#a8b6ffb0');g.addColorStop(1,'#7f96ff00');b.fillStyle=g;b.beginPath();b.moveTo(0,4);b.quadraticCurveTo(110,13,256,24);b.quadraticCurveTo(110,35,0,44);b.fill()}
      const f=calm?1:.9+.1*Math.sin(now*31+seed*7);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(power,0,1)*.8;ctx.drawImage(flame,x,y-high/2,long*f,high);spark(ctx,'#ffb060',x,y,high*1.05,power*.75);ctx.restore()
    }
    // The wreck is a long way behind the fight, so the storm lies over it.
    const hazed=new Map();
    function distant(name,color){
      const image=picture(name);if(!ready(image))return null;let c=hazed.get(name);if(c)return c;
      c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const b=c.getContext('2d');if(!b)return null;b.drawImage(image,0,0);b.globalCompositeOperation='source-atop';b.fillStyle=color;b.fillRect(0,0,c.width,c.height);hazed.set(name,c);return c
    }
    const top=view=>view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04;
    function strip(ctx,image,x,y,alpha=1){if(alpha<=.01)return;const wide=image.naturalWidth/1.5;x=((-x)%wide+wide)%wide;ctx.globalAlpha=alpha;for(let at=x-wide;at<W;at+=wide)if(at+wide>0)ctx.drawImage(image,at,y,wide,TALL);ctx.globalAlpha=1}
    function ship(ctx,kind,x,y,{w,tilt=0,alpha=1}={}){const d=SHIPS[kind],image=picture(kind+'.webp');if(!ready(image))return;w=w||d.w;const h=w*d.h/d.w;ctx.save();ctx.translate(x,y);if(tilt)ctx.rotate(tilt);ctx.globalAlpha=alpha;ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore()}

    // ---- backgrounds -------------------------------------------------------
    function far(view,zone){
      if(!view.story)return false;const {ctx,story,calm}=view,y=top(view),scene=zone.scene;ctx.fillStyle='#0a0410';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const back=picture(scene+'.jpg'),from=scene==='lane'?0:scene==='storm'?TIME.ferry:TIME.last,long=scene==='lane'?TIME.ferry:scene==='storm'?TIME.last-TIME.ferry:90,u=clamp((story.now-from)/long,0,1);
      if(ready(back))ctx.drawImage(back,-(back.naturalWidth/1.5-W)*u,y,back.naturalWidth/1.5,TALL);
      const crowd=picture('far.webp'),close=picture('near.webp');
      if(scene==='lane'){if(ready(crowd))strip(ctx,crowd,story.now*30,y);if(ready(close))strip(ctx,close,story.now*76,y+(y+H*.025)*.8,.95*(1-.75*clamp((story.wall?.near||0),0,1)))}
      else if(scene==='storm'){if(ready(crowd))strip(ctx,crowd,story.now*30,y,.55*(1-.5*u));broken(view,u,y)}
      else if(story.step==='after'&&ready(crowd)){ctx.save();ctx.beginPath();ctx.rect(0,0,W*.5,H*.5);ctx.clip();strip(ctx,crowd,story.now*20,y,.35*smooth(story.age/4));ctx.restore()}
      return true
    }
    // The ferry broke in the middle. Its two halves drift apart for the whole of the place.
    function broken({ctx,story,calm},u,y){
      const now=calm?0:story.now,bow=distant('bow.webp','rgba(33,12,44,.56)'),stern=distant('stern.webp','rgba(33,12,44,.6)'),s=smooth(u);
      const bx=mix(560,300,u),by=318+y*.5+Math.sin(now*.23)*3,sx=mix(810,660,u),sy=mix(196,150,s)+y*.5+Math.sin(now*.19+2)*3;story.gap=[(bx+215+sx-160)/2,(by+sy)/2-12];
      const [gx,gy]=story.gap;ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#ff7a2a',gx,gy,150,.34+(calm?0:.07*Math.sin(now*9)+.05*Math.sin(now*23)));ctx.restore();
      if(stern){ctx.save();ctx.translate(sx,sy);ctx.rotate(.05+.1*s);ctx.drawImage(stern,-174,-120,348,240);ctx.restore()}
      if(bow){ctx.save();ctx.translate(bx,by);ctx.rotate(-.03-.08*s);ctx.drawImage(bow,-233,-103,467,206);ctx.restore()}
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<26;i++){const v=calm?hash(i,6):(now*(.10+.12*hash(i,1))+hash(i,2))%1,a=hash(i,3)*6.28,r=30+190*v;spark(ctx,i%3?'#ff9a4a':'#ffd9a0',gx+Math.cos(a)*r*1.1-60*v,gy+Math.sin(a)*r*.7,1.6+3*hash(i,4),(1-v)*.85)}
      for(const [x,w,o] of [[bx+212,by-26,0],[bx+205,by+34,2],[sx-160,sy-10,4],[sx-150,sy+52,1]])spark(ctx,'#ff8a3a',x,w,24+(calm?0:5*Math.sin(now*13+o)),.75);
      ctx.restore()
    }

    // ---- ships, pods and everybody who needs help -------------------------
    function giant(ctx,story,calm){
      const g=story.wall;if(!g)return;const image=picture('wall.webp');if(!ready(image))return;const now=calm?0:story.now;
      jet(ctx,g.x+WALL.w-6,WALL.y+120,430,120,1,calm,now,1);jet(ctx,g.x+WALL.w-6,WALL.y+262,430,120,1,calm,now,2);
      ctx.drawImage(image,g.x,WALL.y,WALL.w,WALL.h);
      // One child has seen her, and waves for as long as she can be seen.
      const [cx,cy]=PANE(12,1),x=g.x+cx-14,y=WALL.y+cy+14;if(x>-40&&x<W+40){ctx.save();ctx.translate(x,y);ctx.rotate(calm?-.2:Math.sin(now*7.5)*.5);ctx.lineCap='round';ctx.strokeStyle='#6d4028';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(0,9);ctx.lineTo(0,-4);ctx.stroke();ctx.fillStyle='#8a5638';ctx.beginPath();ctx.ellipse(0,-8,4,4.6,0,0,7);ctx.fill();ctx.strokeStyle='#8a5638';ctx.lineWidth=1.9;for(let i=0;i<4;i++){const a=-1.95+i*.26;ctx.beginPath();ctx.moveTo(Math.cos(a)*3,-8+Math.sin(a)*3);ctx.lineTo(Math.cos(a)*9.5,-8+Math.sin(a)*9.5);ctx.stroke()}ctx.restore()}
      const b=blink(g.thanks);if(b>0){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<15;i++)for(let r=0;r<2;r++){const [wx,wy]=PANE(i,r);if(g.x+wx>-60&&g.x+wx<W+60)spark(ctx,'#ffb850',g.x+wx,WALL.y+wy,62,.6*b)}ctx.restore()}
    }
    // Three slow flashes. It is the only thank you a ship can say.
    const blink=age=>age===undefined||age<0||age>2.7?0:Math.pow(Math.sin(Math.PI*(age%.9)/.9),2);
    function escort(ctx,q,story,calm){
      const d=SHIPS[q.kind],now=calm?0:story.now,b=blink(q.thanks),shake=q.left>0&&!calm?Math.sin(now*37+q.seed)*.8:0;
      jet(ctx,q.x+d.w/2-4,q.y+(d.jet-.5)*d.h,q.thanks!==undefined?240:170,d.h*d.wide,q.left>0?.62:1,calm,now,q.seed);ship(ctx,q.kind,q.x,q.y+shake);
      if(b>0){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<5;i++)spark(ctx,'#ffc060',q.x+d.w*(-.34+i*.15),q.y+d.h*.02,d.h*.7,.7*b);ctx.restore()}
    }
    function pod(ctx,p,story,calm){
      const image=picture('pod.webp');if(!ready(image))return;const now=calm?0:story.now,k=p.state==='board'?1-smooth(p.go):1,w=54*mix(.35,1,k);
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.state==='held'?0:(calm?0:Math.sin(now*.8+p.seed)*.22));ctx.globalCompositeOperation='lighter';spark(ctx,'#ffb45a',-4,0,44*k+6,.62);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.drawImage(image,-w/2,-w*.36,w,w*.715);
      const on=calm?1:(now*1.1+p.seed)%1<.16?1:.12;ctx.globalCompositeOperation='lighter';spark(ctx,p.state==='held'?'#8fffd0':'#ff6a4a',2,-w*.34,17,on);ctx.restore()
    }
    function tow(ctx,story,hero){
      const held=story.pods.filter(p=>p.state==='held');if(!held.length)return;ctx.save();ctx.strokeStyle='#8fffd0';ctx.lineWidth=1.3;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(hero.x-22,hero.y);for(const p of held)ctx.lineTo(p.x+18,p.y);ctx.stroke();ctx.restore()
    }
    function shuttle(ctx,q,story,calm){
      const d=SHIPS.bus,now=calm?0:story.now,b=blink(q.thanks),r=story.ring;
      jet(ctx,q.x+d.w*.62-4,q.y,120,30,q.stay>0?.4:1,calm,now,q.seed);ship(ctx,'bus',q.x,q.y,{w:152});
      ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#8fffd0',q.x-12,q.y+(q.high?1:-1)*24,34,.75*(calm?1:.7+.3*Math.sin(now*4)));if(b>0)spark(ctx,'#ffc060',q.x-10,q.y,100,.8*b);ctx.restore();
      if(q.stay>0&&story.pods.some(p=>p.state==='held')){ctx.save();ctx.setLineDash([9,8]);ctx.lineDashOffset=calm?0:-now*22;ctx.lineWidth=5;ctx.strokeStyle='#04101080';ctx.beginPath();ctx.arc(q.x,q.y,r,0,7);ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#8fffd0';ctx.globalAlpha=.85;ctx.stroke();ctx.restore()}
    }
    function buoys(ctx,story,calm){
      const image=picture('buoy.webp');if(!ready(image))return;for(const b of story.buoys){if(b.x<-40||b.x>W+40)continue;const y=b.y+(calm?0:Math.sin(story.now*.7+b.x)*4);ctx.globalAlpha=1;ctx.drawImage(image,b.x-19,y-31,38,62);if(b.on>0){ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#ffb050',b.x,y-24,46*b.on,b.on*(b.fail?calm?.6:.4+.6*Math.abs(Math.sin(story.now*29)):.95));ctx.restore()}}
    }
    function hospital(ctx,story,calm){
      const m=story.mercy;if(!m)return;const now=calm?0:story.now,d=SHIPS.mercy,image=picture('mercy.webp'),lamps=picture('mercy-lit.webp'),cough=calm?.55:.35+.35*Math.max(0,Math.sin(now*3.1)*Math.sin(now*7.7));
      jet(ctx,m.x+d.w/2-3,m.y+3,m.away?300:90,d.h*d.wide,m.away?1:m.light*cough,calm,now,3);if(!ready(image))return;
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.tilt||0);ctx.drawImage(image,-d.w/2,-d.h/2,d.w,d.h);
      ctx.fillStyle='#030109';if(ready(lamps)){const glow=Math.max(m.light,1.6*blink(m.thanks));ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(glow,0,1);if(glow>.01)ctx.drawImage(lamps,-d.w/2,-d.h/2,d.w,d.h);if(glow>1){ctx.globalAlpha=glow-1;ctx.drawImage(lamps,-d.w/2,-d.h/2,d.w,d.h)}}
      const b=blink(m.thanks);if(b>0)for(let i=0;i<5;i++)spark(ctx,'#ffc060',-d.w*.3+i*d.w*.14,0,62,.62*b);
      ctx.restore()
    }
    // Where a reaching arm is, from Redlash (0) to the ship it wants (1).
    function armAt(r,v){const q=1-v;return[q*q*r.x0+2*q*v*r.cx+v*v*r.x1,q*q*r.y0+2*q*v*r.cy+v*v*r.y1]}
    function arm(ctx,story,calm){
      const r=story.reach;if(!r)return;const now=calm?0:story.now;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      if(r.mode==='aim'){const u=1-r.warn/r.full;ctx.setLineDash([11,9]);ctx.lineDashOffset=calm?0:-now*60;for(const [wide,color,a] of [[6,'#07020a',.55],[2.4,'#ff7a9c',.4+.6*u]]){ctx.globalAlpha=a;ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();for(let i=0;i<=20;i++){const [x,y]=armAt(r,i/20);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
        ctx.setLineDash([]);const s=44+26*(1-u);ctx.globalAlpha=.4+.6*u;ctx.lineWidth=2.4;ctx.strokeStyle='#ff7a9c';for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2;ctx.beginPath();ctx.arc(r.x1,r.y1,s,a-.32,a+.32);ctx.stroke()}ctx.restore();return}
      const reach=r.u,flash=r.flash>0,n=30,p=[];for(let i=0;i<=n;i++){const v=i/n*reach,[x,y]=armAt(r,v),w=calm?0:Math.sin(v*13-now*7)*5*Math.sin(Math.PI*clamp(v/reach,0,1))*(r.mode==='hold'?.7:1.2);p.push([x+w*.35,y+w])}
      // The same dark horn as the rest of Redlash: black plates, thorns, and embers in the joints.
      const live=clamp(r.hp/r.max,0,1),side=i=>{const a=p[Math.max(0,i-1)],b=p[Math.min(n,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]},wide=i=>mix(15,6.5,i/n)*(1+.13*(i%2));
      for(let i=1;i<n;i++){const [nx,ny]=side(i),w=wide(i),k=i%2?1:-1,h=mix(15,8,i/n),[x,y]=p[i];ctx.fillStyle='#2b1418';ctx.strokeStyle='#7a2a30';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+nx*k*w*.7-ny*5,y+ny*k*w*.7+nx*5);ctx.lineTo(x+nx*k*(w+h)-ny*-9,y+ny*k*(w+h)+nx*-9);ctx.lineTo(x+nx*k*w*.7+ny*5,y+ny*k*w*.7-nx*5);ctx.closePath();ctx.fill();ctx.stroke()}
      const body=(grow,color)=>{ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<=n;i++){const [nx,ny]=side(i),w=wide(i)*grow[0]+grow[1];ctx[i?'lineTo':'moveTo'](p[i][0]+nx*w,p[i][1]+ny*w)}for(let i=n;i>=0;i--){const [nx,ny]=side(i),w=wide(i)*grow[2]-grow[1];ctx.lineTo(p[i][0]+nx*w,p[i][1]+ny*w)}ctx.closePath();ctx.fill()};
      body([1,3,-1],'#050204');body([1,0,-1],flash?'#ffdfe4':'#160a0d');body([.62,0,-.86],flash?'#fff':'#281216');body([.12,0,-.62],flash?'#fff':'#432329');
      ctx.strokeStyle='#0c0406';ctx.lineWidth=2.6;for(let i=1;i<n;i++){const [nx,ny]=side(i),w=wide(i);ctx.beginPath();ctx.moveTo(p[i][0]+nx*w,p[i][1]+ny*w);ctx.quadraticCurveTo(p[i][0]+(p[i][0]-p[i-1][0])*.45,p[i][1]+(p[i][1]-p[i-1][1])*.45,p[i][0]-nx*w,p[i][1]-ny*w);ctx.stroke()}
      // The embers go out as it is hurt.
      ctx.globalCompositeOperation='lighter';for(let i=1;i<n;i+=2)spark(ctx,'#ff3a30',p[i][0],p[i][1],mix(13,8,i/n),.1+.62*live*(calm?.8:.6+.4*Math.sin(now*6-i)));
      const [tx,ty]=p[n];spark(ctx,'#ff5a4a',tx,ty,r.mode==='hold'?38:30,.8);ctx.globalCompositeOperation='source-over';for(const [thick,color] of [[8,'#050204'],[4.6,'#5a2028']]){ctx.strokeStyle=color;ctx.lineWidth=thick;for(let k=0;k<5;k++){const a=Math.PI+(k-2)*(r.mode==='hold'?.42:.26),l=r.mode==='hold'?25:19;ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo(tx+Math.cos(a)*l*.7,ty+Math.sin(a)*l*.7,tx+Math.cos(a*1.02)*l,ty+Math.sin(a)*l*1.25);ctx.stroke()}}
      ctx.restore()
    }
    function glow(view){
      const {ctx,story,calm}=view,hero={x:view.heroX,y:view.heroY};ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      giant(ctx,story,calm);for(const q of story.ships)escort(ctx,q,story,calm);
      if(story.zone===2){buoys(ctx,story,calm);hospital(ctx,story,calm);arm(ctx,story,calm)}
      for(const q of story.buses)shuttle(ctx,q,story,calm);tow(ctx,story,hero);for(const p of story.pods)if(p.state!=='home')pod(ctx,p,story,calm);
      ctx.restore()
    }
    function lights(view,add){const {story}=view;if(story.zone!==2)return;for(const b of story.buoys)if(b.on>0)add(b.x,b.y-20,150*b.on,.7*b.on);const m=story.mercy;if(m)add(m.x,m.y,210,.55*Math.max(m.light,blink(m.thanks)));if(story.reach)add(story.reach.x0,story.reach.y0,200,.4)}

    // ---- in front of the ships --------------------------------------------
    function tag(ctx,text,x,y,alpha,color='#ffe2b4'){ctx.globalAlpha=clamp(alpha,0,1);ctx.font='700 13px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=4.5;ctx.strokeStyle='#0a0410e0';ctx.fillStyle=color;ctx.strokeText(text,x,y);ctx.fillText(text,x,y)}
    function front(ctx,story,hero,{calm}){
      ctx.save();
      for(const q of story.ships){
        const d=SHIPS[q.kind],y=Math.min(H-12,q.y+d.h/2+17);
        if(q.thanks!==undefined){if(q.thanks<2.7&&q.x>40)tag(ctx,'SAFE',clamp(q.x,40,W-40),y-14*smooth(q.thanks),Math.min(1,q.thanks*5,(2.7-q.thanks)*2),'#a8ffd8')}
        else if(q.total&&q.x<W+40&&q.x>-60)for(let i=0;i<q.total;i++){const x=q.x+(i-(q.total-1)/2)*13;ctx.globalAlpha=.95;ctx.fillStyle='#0a0410';ctx.beginPath();ctx.arc(x,y-4,5.4,0,7);ctx.fill();ctx.fillStyle=i<q.left?'#ff6a86':'#a8ffd8';ctx.beginPath();ctx.arc(x,y-4,3.4,0,7);ctx.fill()}
      }
      const g=story.wall;if(g&&g.thanks!==undefined&&g.thanks<2.7)tag(ctx,'THE WHOLE FERRY IS SAFE',clamp(g.x+WALL.w/2,160,W-160),WALL.y+WALL.h+24,Math.min(1,g.thanks*5,(2.7-g.thanks)*2),'#a8ffd8');
      for(const f of story.notes)tag(ctx,f.text,f.x,f.y-20*smooth(f.age/1.1),Math.min(1,f.age*8,(1.3-f.age)*3),'#a8ffd8');
      if(story.shout&&story.shout.age<4.6&&story.reach){const k=Math.min(1,story.shout.age*5,(4.6-story.shout.age)*2);ctx.globalAlpha=k*.8;ctx.fillStyle='#0a0410';ctx.fillRect(W/2-190,H-92,380,34);tag(ctx,'IT WANTS THE HOSPITAL SHIP. SHOOT THE ARM.',W/2,H-70,k,'#ffd6df')}
      if(story.fade>0||story.dark>0){ctx.globalAlpha=clamp(Math.max(story.fade,story.dark),0,1);ctx.fillStyle='#050208';ctx.fillRect(0,0,W,H)}
      ctx.restore()
    }

    // ---- what the lane can do ---------------------------------------------
    function dashed(ctx,calm,now,color,u,paint){ctx.setLineDash([12,9]);ctx.lineDashOffset=calm?0:now*60;for(const [wide,c,a] of [[5.6,'#0a0410',.5],[2.2,color,.35+.65*u]]){ctx.globalAlpha=a;ctx.lineWidth=wide;ctx.strokeStyle=c;ctx.beginPath();paint();ctx.stroke()}ctx.setLineDash([])}
    function hazard(ctx,h,story,hero,{calm,clear}){
      const now=calm?0:story.now;ctx.save();ctx.imageSmoothingQuality='high';
      if(h.type==='dart'){
        if(h.warn>0){const u=1-h.warn/h.full;dashed(ctx,calm,now,'#ffc46a',u,()=>{for(const s of [-1,1]){ctx.moveTo(0,h.y+s*22);ctx.lineTo(W,h.y+s*22)}});ctx.globalAlpha=1;ctx.globalCompositeOperation='lighter';for(const s of [-1,1])spark(ctx,'#ffd890',W-6,h.y+s*9,24+30*u,.5+.5*u)}
        else{jet(ctx,h.x+72,h.y,260,30,1,calm,now,h.seed);ship(ctx,'bus',h.x,h.y,{w:146,tilt:calm?0:Math.sin(h.phase*17)*.035});ctx.globalCompositeOperation='lighter';for(const s of [-1,1])spark(ctx,'#ffe6b0',h.x-70,h.y+s*7,26,.95)}
      }else if(h.type==='box'){
        const image=picture('crates.webp');if(ready(image)){const k=h.r*2.65;ctx.translate(h.x,h.y);ctx.rotate(h.rot);ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846);if(h.flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.7;ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846)}}
      }else if(h.type==='wash'){
        const d=SHIPS[h.kind],w=h.w,tail=h.x+w/2;
        if(h.warn>0){const u=1-h.warn/h.full;dashed(ctx,calm,now,'#a9bcff',u,()=>{for(const s of [-1,1]){ctx.moveTo(W,h.y+s*h.half);ctx.lineTo(W-260*u-60,h.y+s*h.half)}})}
        else{ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(tail,0,tail+h.long,0);g.addColorStop(0,'#8fa6ff');g.addColorStop(.3,'#6f86f050');g.addColorStop(1,'#6f86f000');ctx.globalAlpha=clear?.035:.06;ctx.fillStyle=g;for(let i=1;i<=6;i++){const k=h.half*i/6;ctx.beginPath();ctx.moveTo(tail,h.y-k*.55);ctx.quadraticCurveTo(tail+h.long*.35,h.y-k*1.05,tail+h.long,h.y-k*1.15);ctx.lineTo(tail+h.long,h.y+k*1.15);ctx.quadraticCurveTo(tail+h.long*.35,h.y+k*1.05,tail,h.y+k*.55);ctx.fill()}
          ctx.lineCap='round';ctx.strokeStyle='#dfe6ff';for(let i=0;i<16;i++){const v=calm?hash(i,3):(now*(1.1+hash(i,2))+hash(i,3))%1,x=tail+h.long*v,y=h.y+(hash(i,1)-.5)*2*h.half*mix(.5,1.1,v);ctx.globalAlpha=(1-v)*.6;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+30+40*v,y);ctx.stroke()}
          ctx.globalCompositeOperation='source-over';jet(ctx,tail-4,h.y+(d.jet-.5)*w*d.h/d.w,h.long*.8,46,1,calm,now,4);ship(ctx,h.kind,h.x,h.y,{w})}
      }else if(h.type==='fuel'){
        ctx.globalCompositeOperation='source-over';
        h.drops.forEach((o,i)=>{const x=h.x+o.dx,y=o.y;if(x<-40||x>W+40||o.burn<=0)return;
          if(o.lit>0){const b=1-o.burn,r=(17+13*Math.sin(Math.PI*clamp(b*1.1,0,1)))*(calm?1:.92+.08*Math.sin(now*40+i));ctx.globalCompositeOperation='lighter';spark(ctx,'#ff7a26',x,y,r*2.3,.9*clamp(o.burn*3,0,1));spark(ctx,'#ffe0a0',x,y,r*1.05,clamp(o.burn*3,0,1));ctx.globalCompositeOperation='source-over'}
          else{ctx.globalAlpha=1;ctx.fillStyle='#1a0a06';ctx.beginPath();ctx.ellipse(x,y,9.5,8,o.dx,0,7);ctx.fill();ctx.fillStyle='#b06a1e';ctx.beginPath();ctx.ellipse(x,y,7.4,6,o.dx,0,7);ctx.fill();ctx.fillStyle='#ffd890';ctx.beginPath();ctx.ellipse(x-2.4,y-2,2.2,1.5,0,0,7);ctx.fill()}});
        // Before it burns, a dotted line joins the drops, and the end that will catch fire sparks.
        if(h.warn>0&&h.armed){const u=1-h.warn/h.full,last=h.drops[h.drops.length-1];dashed(ctx,calm,now,'#ff9a4a',u,()=>h.drops.forEach((o,i)=>i?ctx.lineTo(h.x+o.dx,o.y):ctx.moveTo(h.x+o.dx,o.y)));ctx.globalCompositeOperation='lighter';spark(ctx,'#ffb050',Math.min(W-8,h.x+last.dx),last.y,20+26*u*(calm?1:.6+.4*Math.sin(now*33)),.9)}
      }else if(h.type==='drum'){
        if(h.burst>0){const b=1-h.burst/.4;ctx.globalCompositeOperation='lighter';spark(ctx,'#ff8a30',h.x,h.y,h.reach*1.35,1-b);spark(ctx,'#ffe6b0',h.x,h.y,h.reach*.7,(1-b)*.9);ctx.globalAlpha=1-b;ctx.lineWidth=8*(1-b)+2;ctx.strokeStyle='#ffd9a0';ctx.beginPath();ctx.arc(h.x,h.y,h.reach*mix(.4,1,smooth(b*1.6)),0,7);ctx.stroke()}
        else{
          if(h.fuse>=0){const u=1-h.fuse/h.full;ctx.globalAlpha=(clear?.08:.13)*(.4+u);ctx.fillStyle='#ff8a30';ctx.beginPath();ctx.arc(h.x,h.y,h.reach,0,7);ctx.fill();dashed(ctx,calm,now,'#ffb060',u,()=>ctx.arc(h.x,h.y,h.reach,0,7))}
          const image=picture('drum.webp');ctx.translate(h.x,h.y);ctx.rotate(h.rot);if(ready(image)){ctx.globalAlpha=1;ctx.drawImage(image,-29,-16.4,58,32.8);if(h.flash>0||h.fuse>=0&&(calm||Math.sin(now*40)>0)){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.75;ctx.drawImage(image,-29,-16.4,58,32.8)}}
          ctx.globalCompositeOperation='lighter';spark(ctx,'#ff7a30',0,0,30,.35)
        }
      }
      ctx.restore()
    }
    return{prepare,far,glow,lights,front,hazard,armAt,get ready(){return files.every(name=>ready(picture(name)))}}
  }

  // The chimes climb while the pods go home, one note each.
  const NOTES=[392,440,493.88,587.33,659.25,783.99,880,987.77,1174.66,1318.5,1567.98,1760];
  const chime=(sfx,f,at=0,v=.034)=>{sfx.voice(f,f*.998,.7,'sine',v,at,.004);sfx.voice(f*2,f*1.996,.4,'sine',v*.35,at,.003)};
  const sounds={
    horn(sfx,big){const f=big?73.4:110;sfx.filteredVoice(f,f*.99,big?1.7:.8,'sawtooth',big?.05:.026,big?520:760,0,.09);sfx.filteredVoice(f*1.5,f*1.485,big?1.6:.75,'sawtooth',big?.034:.018,big?700:900,0,.1)},
    thanks(sfx,big){sounds.horn(sfx,big);[523.25,659.25,783.99].forEach((f,i)=>chime(sfx,f,.1+i*.13,.032));if(big)chime(sfx,1046.5,.55,.03)},
    bite(sfx){sfx.noise(.05,.02,2100+700*Math.random(),'bandpass');sfx.filteredVoice(240,170,.08,'sawtooth',.012,1500,0,.003)},
    follow(sfx){chime(sfx,659.25,0,.024);chime(sfx,880,.08,.022)},
    home(sfx,n){chime(sfx,NOTES[n%NOTES.length],0,.036)},
    slip(sfx){sfx.filteredVoice(620,210,.4,'triangle',.032,1800,0,.004);sfx.noise(.16,.018,1300,'bandpass')},
    honk(sfx){for(const at of [0,.2]){sfx.filteredVoice(330,326,.15,'sawtooth',.03,1500,at,.008);sfx.filteredVoice(415,410,.15,'sawtooth',.022,1500,at,.008)}},
    rush(sfx){sfx.noise(.7,.05,900,'bandpass');sfx.filteredVoice(210,80,.7,'sawtooth',.034,1300,0,.02)},
    wash(sfx){sfx.noise(1.8,.04,340,'lowpass');sfx.filteredVoice(62,48,1.8,'sawtooth',.03,300,0,.15)},
    clank(sfx){sfx.noise(.07,.04,900,'bandpass');sfx.filteredVoice(180,120,.18,'triangle',.034,1100,0,.003)},
    fizz(sfx){sfx.noise(.8,.02,4200,'highpass');for(let i=0;i<5;i++)sfx.noise(.03,.02,2600,'bandpass',.1+i*.17)},
    flame(sfx){sfx.noise(1.1,.055,620,'lowpass');sfx.noise(.7,.022,2100,'bandpass',.05)},
    beep(sfx){sfx.voice(1240,1240,.05,'square',.012);sfx.voice(1240,1240,.05,'square',.012,.13);sfx.voice(1480,1480,.06,'square',.014,.26)},
    burst(sfx){sfx.noise(.4,.075,620,'lowpass');sfx.voice(140,34,.5,'sine',.1);sfx.noise(.12,.03,2500,'bandpass')},
    lampOut(sfx,n){sfx.voice(620-70*n,300-30*n,.22,'triangle',.022,0,.003);sfx.noise(.05,.022,3000,'bandpass')},
    near(sfx){sfx.filteredVoice(46,38,2.6,'sawtooth',.07,260,0,.5);sfx.filteredVoice(69,58,2.2,'triangle',.04,400,.2,.4)},
    reach(sfx){sfx.filteredVoice(88,176,1,'sawtooth',.035,620,0,.2);sfx.noise(.9,.014,900,'bandpass')},
    grip(sfx){sfx.noise(.2,.055,700,'bandpass');sfx.filteredVoice(310,120,.5,'sawtooth',.03,900,0,.004);sfx.filteredVoice(96,60,.8,'triangle',.05,500,0,.01)},
    strain(sfx){sfx.filteredVoice(150+40*Math.random(),120,.36,'sawtooth',.016,700,0,.06)},
    snap(sfx){sfx.noise(.09,.06,2600,'highpass');sfx.filteredVoice(520,70,.45,'sawtooth',.045,1400,0,.002)},
    lampsOn(sfx){chime(sfx,440,0,.022);chime(sfx,659.25,.1,.022)},
    scream(sfx){sfx.filteredVoice(420,95,1.5,'sawtooth',.06,1500,0,.02);sfx.filteredVoice(446,88,1.5,'sawtooth',.045,1300,.03,.02);sfx.noise(1,.03,700,'bandpass',.05)}
  };
  root.StarfighterExodus={TIME,SHIPS,WALL,PANE,stage,calls,create,sounds}
})(window);
