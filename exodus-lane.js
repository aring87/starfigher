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
  // Lines 1 to 5 of the script.
  const say=(id,name,art,at,line,on)=>({voice:'E.'+id,name,art,at,line,on});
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
    story:'exodus',id:117,name:'EXODUS LANE',sector:'TRIANGULAM // HOME SPACE',art:'assets/story/exodus/dawn-v314.webp',speaker:'hangar',gentle:true,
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
    const pictures=new Map(),dots=new Map(),TALL=H*1.05,files=[
      ...['dawn','rift','umbra','spire','wall','ferry','hauler','tanker','bus','mercy','pod'].map(name=>name+'-v314.webp'),
      'far.webp','buoy.webp','drum.webp','crates.webp','bow.webp','stern.webp'];
    // Tail x, nozzle centers and plume diameter in normalized sprite coordinates.
    const ports={bus:[.977,.385,.754,.31],ferry:[.985,.51,.765,.235],
      hauler:[.984,.37,.704,.32],tanker:[.985,.396,.659,.235],mercy:[.983,.426,.748,.33]};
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
    // Two hot cores, cooler expanding gas and a soft shock train. Rasterize once.
    function jet(ctx,x,y,long,high,power,calm,now,seed=0){
      if(power<=.01)return;
      if(!flame){
        flame=document.createElement('canvas');flame.width=288;flame.height=64;
        const b=flame.getContext('2d');if(!b)return;
        for(const [radius,end,tint] of [[31,288,'#589dff88'],[18,228,'#95cfffce'],[10,126,'#fffffe']]){
          const g=b.createLinearGradient(0,0,end,0);
          g.addColorStop(0,'#fffad6');g.addColorStop(.14,tint);g.addColorStop(1,'#5589ff00');
          b.fillStyle=g;b.beginPath();b.moveTo(0,32-radius*.62);
          b.quadraticCurveTo(end*.22,32-radius,end,32);
          b.quadraticCurveTo(end*.22,32+radius,0,32+radius*.62);b.fill()
        }
        for(let i=0;i<4;i++){
          b.fillStyle='#ecffff';b.globalAlpha=.72-i*.19;
          const x=18+i*31,h=6-i;
          b.beginPath();b.moveTo(x-15,32);b.lineTo(x,32-h);b.lineTo(x+21,32);b.lineTo(x,32+h);b.fill()
        }
      }
      const f=calm?1:.94+.04*Math.sin(now*17+seed*7)+.02*Math.sin(now*28+seed);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(power,0,1);
      ctx.drawImage(flame,x,y-high/2,long*f,high);
      spark(ctx,'#6ebbff',x+high*.3,y,high*1.46,power*.56);
      spark(ctx,'#ffca77',x,y,high*.65,power*.94);ctx.restore()
    }
    function drive(ctx,kind,x,y,w,length,power,calm,now,seed=0){
      const d=SHIPS[kind],h=w*d.h/d.w,[tail,upper,lower,size]=ports[kind];
      for(const pos of [upper,lower])jet(ctx,x+w*(tail-.5),y+h*(pos-.5),length,h*size,power,calm,now,seed+pos*3)
    }
    // The wreck is a long way behind the fight, so the storm lies over it.
    const hazed=new Map();
    function distant(name,color,maxWidth=Infinity){
      const image=picture(name);if(!ready(image))return null;let c=hazed.get(name);if(c)return c;
      c=document.createElement('canvas');c.width=Math.min(maxWidth,image.naturalWidth);
      c.height=Math.round(image.naturalHeight*c.width/image.naturalWidth);
      const b=c.getContext('2d');if(!b)return null;
      b.imageSmoothingQuality='high';b.drawImage(image,0,0,c.width,c.height);b.globalCompositeOperation='source-atop';b.fillStyle=color;b.fillRect(0,0,c.width,c.height);hazed.set(name,c);return c
    }
    const top=view=>view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04;
    function strip(ctx,image,x,y,alpha=1){if(alpha<=.01)return;const wide=image.naturalWidth/1.5;x=((-x)%wide+wide)%wide;ctx.globalAlpha=alpha;for(let at=x-wide;at<W;at+=wide)if(at+wide>0)ctx.drawImage(image,at,y,wide,TALL);ctx.globalAlpha=1}
    function ship(ctx,kind,x,y,{w,tilt=0,alpha=1}={}){const d=SHIPS[kind],image=picture(kind+'-v314.webp');if(!ready(image))return;w=w||d.w;const h=w*d.h/d.w;ctx.save();ctx.translate(x,y);if(tilt)ctx.rotate(tilt);ctx.globalAlpha=alpha;ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore()}

    // ---- backgrounds -------------------------------------------------------
    // Separate streams pass above and below the player. Use small, pre-tinted
    // copies of the actual hulls so traffic reads as civilian at a glance.
    const lanes=[
      ['ferry',154,94,115,53],['bus',329,108,40,53],['hauler',508,80,80,53],
      ['tanker',869,145,92,53],['bus',957,127,48,53],['ferry',1287,101,105,53],
      ['hauler',200,348,88,67],['bus',435,328,50,67],['tanker',727,362,112,67],
      ['bus',1090,339,48,67],['ferry',1230,372,127,67],['bus',1430,356,41,67]
    ];
    function traffic(ctx,t,y,alpha,calm){
      if(alpha<.05)return;
      ctx.save();
      for(const [kind,start,row,w,speed] of lanes){
        const x=((start+210-t*speed)%1590+1590)%1590-210;
        if(x< -160||x>W+w/2)continue;
        const image=distant(kind+'-v314.webp','#15213c9e',240);if(!image)continue;
        const h=w*image.height/image.width,cy=row+(y+H*.025)*1.8;
        ctx.globalAlpha=alpha*.78;ctx.drawImage(image,x-w/2,cy-h/2,w,h);
        ctx.save();ctx.globalCompositeOperation='lighter';
        const tx=x+w*.48,ty=cy+h*.1,beam=w*.68;
        spark(ctx,'#ffc48d',tx,ty,w*.095,alpha*(calm?.58:.55+.06*Math.sin(t*5+start)));
        ctx.globalAlpha=alpha*.25;ctx.fillStyle='#94c8ff';
        ctx.beginPath();ctx.moveTo(tx,ty-1.5);ctx.lineTo(tx+beam,ty);ctx.lineTo(tx,ty+1.5);ctx.fill();
        ctx.restore()
      }
      ctx.restore()
    }
    // Place all highlights in plate coordinates so the sun stays pinned to the limb.
    const plates={lane:'dawn',storm:'rift',dark:'umbra'};
    function far(view,zone){
      if(!view.story)return false;
      const {ctx,story,calm,clear}=view,y=top(view),scene=zone.scene,t=story.now,
        from=scene==='lane'?0:scene==='storm'?TIME.ferry:TIME.last,
        span=scene==='lane'?TIME.ferry:scene==='storm'?TIME.last-TIME.ferry:90,
        u=clamp((t-from)/span,0,1),detail=clear?.55:1,clock=calm?0:t;
      ctx.save();ctx.fillStyle='#060914';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;
      let back=picture(plates[scene]+'-v314.webp');
      if(!ready(back))back=picture(scene+'.jpg');
      if(ready(back)){
        const width=Math.max(W,back.naturalWidth*TALL/back.naturalHeight),x=-(width-W)*u*(scene==='dark'?.52:1);
        ctx.drawImage(back,x,y,width,TALL);
        const flare=scene==='lane'?[437,620,'#ff9760',70]:scene==='storm'?[1260,43,'#d199ff',175]:[1356,277,'#ff4831',72];
        const pulse=scene==='storm'?Math.pow(Math.max(0,Math.sin(clock*1.19)*Math.cos(clock*.72)),6):.55+.25*Math.cos(clock*1.4);
        ctx.save();ctx.globalCompositeOperation='lighter';
        spark(ctx,flare[2],x+width*flare[0]/1799,y+TALL*flare[1]/874,flare[3],detail*pulse*.31);
        ctx.restore()
      }
      const crowd=picture('far.webp');
      if(scene==='lane'){
        const atten=detail*(1-.8*clamp(story.wall?.near||0,0,1));
        if(ready(crowd))strip(ctx,crowd,t*24,y,.31*atten);
        const spire=picture('spire-v314.webp'),x=W*.765-u*W*1.02,h=H*.79,w=h*2/3,
          base=H*.45-h*.5+(y+H*.025)*1.55+u*34;
        if(ready(spire)&&x+w/2>0){
          ctx.save();ctx.globalAlpha=.9*atten;ctx.drawImage(spire,x-w/2,base,w,h);
          ctx.globalCompositeOperation='lighter';
          spark(ctx,'#ff9652',x-.37*w,base+.68*h,78,.36*atten);
          for(const [dx,dy] of [[.23,.015],[-.156,.982]]){
            const power=calm?.6:.19+.81*Math.pow(.5+.5*Math.cos(clock*3.3),7);
            spark(ctx,'#76eaff',x+dx*w,base+dy*h,16,power*atten)
          }
          ctx.restore()
        }
        traffic(ctx,t,y,atten,calm)
      }else if(scene==='storm'){
        if(ready(crowd))strip(ctx,crowd,t*24,y,.26*(1-u)*detail);
        broken(view,u,y)
      }else if(story.step==='after'&&ready(crowd)){
        strip(ctx,crowd,t*20,y,.43*detail*smooth(story.age/4))
      }
      ctx.restore();return true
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
      const g=story.wall;if(!g)return;const image=picture('wall-v314.webp');if(!ready(image))return;const now=calm?0:story.now;
      jet(ctx,g.x+WALL.w-6,WALL.y+120,430,120,1,calm,now,1);jet(ctx,g.x+WALL.w-6,WALL.y+262,430,120,1,calm,now,2);
      ctx.drawImage(image,g.x,WALL.y,WALL.w,WALL.h);
      // A soft reflection travels over the passenger glass, ahead of the child.
      if(!calm){
        ctx.save();ctx.globalCompositeOperation='lighter';
        for(let i=0;i<15;i++){
          const x=g.x+291+82*i;
          if(x<-40||x>W+40)continue;
          const phase=(x-W*.35)/170;
          if(Math.abs(phase)>=1)continue;
          ctx.globalAlpha=.17*(1-phase*phase);ctx.fillStyle='#ffd896';
          for(const offset of [142,224]){
            const y=WALL.y+offset,l=x-6+phase*11;
            ctx.beginPath();ctx.moveTo(l-9,y-26);ctx.lineTo(l+1,y-26);
            ctx.lineTo(l+21,y+26);ctx.lineTo(l+13,y+26);ctx.fill()
          }
        }
        ctx.restore()
      }
      // One child has seen her, and waves for as long as she can be seen.
      const [cx,cy]=PANE(12,1),x=g.x+cx-14,y=WALL.y+cy+14;if(x>-40&&x<W+40){ctx.save();ctx.translate(x,y);ctx.rotate(calm?-.2:Math.sin(now*7.5)*.5);ctx.lineCap='round';ctx.strokeStyle='#341707';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(0,9);ctx.lineTo(0,-4);ctx.stroke();ctx.fillStyle='#49220d';ctx.beginPath();ctx.ellipse(0,-8,4,4.6,0,0,7);ctx.fill();ctx.strokeStyle='#49220d';ctx.lineWidth=1.9;for(let i=0;i<4;i++){const a=-1.95+i*.26;ctx.beginPath();ctx.moveTo(Math.cos(a)*3,-8+Math.sin(a)*3);ctx.lineTo(Math.cos(a)*9.5,-8+Math.sin(a)*9.5);ctx.stroke()}ctx.restore()}
      const b=blink(g.thanks);if(b>0){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<15;i++)for(let r=0;r<2;r++){const [wx,wy]=PANE(i,r);if(g.x+wx>-60&&g.x+wx<W+60)spark(ctx,'#ffb850',g.x+wx,WALL.y+wy,62,.6*b)}ctx.restore()}
    }
    // Three slow flashes. It is the only thank you a ship can say.
    const blink=age=>age===undefined||age<0||age>2.7?0:Math.pow(Math.sin(Math.PI*(age%.9)/.9),2);
    function escort(ctx,q,story,calm){
      const d=SHIPS[q.kind],now=calm?0:story.now,b=blink(q.thanks),shake=q.left>0&&!calm?Math.sin(now*37+q.seed)*.8:0;
      drive(ctx,q.kind,q.x,q.y+shake,d.w,q.thanks!==undefined?210:138,q.left>0?.62:1,calm,now,q.seed);ship(ctx,q.kind,q.x,q.y+shake);
      if(b>0){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<5;i++)spark(ctx,'#ffc060',q.x+d.w*(-.34+i*.15),q.y+d.h*.02,d.h*.7,.7*b);ctx.restore()}
    }
    function pod(ctx,p,story,calm){
      const image=picture('pod-v314.webp');if(!ready(image))return;
      const now=calm?0:story.now,k=p.state==='board'?1-smooth(p.go):1,w=54*mix(.35,1,k),
        linked=p.state!=='drift',color=linked?'#74ffde':'#ffa248';
      ctx.save();ctx.translate(p.x,p.y);
      ctx.rotate(linked||calm?0:Math.sin(now*.8+p.seed)*.18);
      ctx.globalCompositeOperation='lighter';spark(ctx,color,-4,0,38*k+6,.47*k);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.min(k*3,1);
      ctx.drawImage(image,-w/2,-w*.353,w,w*.706);
      const signal=calm||linked?.8:.17+.83*Math.pow(.5+.5*Math.cos(6*now+p.seed),6);
      ctx.globalCompositeOperation='lighter';spark(ctx,color,w*.05,-w*.315,15,k*signal);
      if(linked)spark(ctx,color,w*.44,0,11,k*.95);ctx.restore()
    }
    function tow(ctx,story,hero,calm){
      let x=hero.x-22,y=hero.y;
      ctx.save();ctx.lineCap='round';
      for(const p of story.pods){
        if(p.state!=='held')continue;
        const dx=p.x-x,dy=p.y-y,len=Math.hypot(dx,dy)||1,
          cx=x+dx*.48-dy*.09,cy=y+dy*.48+dx*.09,phase=calm?.48:(story.now*1.8)%1;
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(cx,cy,p.x,p.y);
        ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.62;
        ctx.lineWidth=4;ctx.strokeStyle='#092333';ctx.stroke();
        ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.9;
        ctx.lineWidth=1.6;ctx.strokeStyle='#65ffdb';ctx.stroke();
        if(len>24)spark(ctx,'#7affe1',mix(mix(x,cx,phase),mix(cx,p.x,phase),phase),mix(mix(y,cy,phase),mix(cy,p.y,phase),phase),6,.86);
        x=p.x;y=p.y
      }
      ctx.restore()
    }
    function shuttle(ctx,q,story,calm){
      const now=calm?0:story.now,b=blink(q.thanks),r=story.ring,sign=q.high?1:-1,
        guide=q.stay>0&&q.x<q.goal+90&&story.pods.some(p=>p.state==='held');
      drive(ctx,'bus',q.x,q.y,152,118,q.stay>0?.46:1,calm,now,q.seed);
      ship(ctx,'bus',q.x,q.y,{w:152});
      ctx.save();ctx.translate(q.x,q.y);ctx.scale(1,sign);
      if(guide){
        // The arcs mark the real pickup radius. Approach lights run toward the bay.
        ctx.beginPath();
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;ctx.moveTo(Math.cos(a-.35)*r,Math.sin(a-.35)*r);ctx.arc(0,0,r,a-.35,a+.35)
        }
        ctx.strokeStyle='#041621bd';ctx.lineWidth=4.6;ctx.stroke();
        ctx.strokeStyle='#87ffdb';ctx.lineWidth=1.65;ctx.stroke();
        ctx.globalCompositeOperation='lighter';
        const beam=ctx.createLinearGradient(0,25,0,r);
        beam.addColorStop(0,'#77ffcf60');beam.addColorStop(1,'#55dfff00');
        ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(-24,24);ctx.lineTo(0,24);
        ctx.lineTo(46,r-6);ctx.lineTo(-70,r-6);ctx.fill();
        for(let j=0;j<3;j++){
          const u=(j/3+now*.74)%1,y=mix(r-10,33,u),size=13-6*u;
          ctx.globalAlpha=.95*Math.sin(Math.PI*u);ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(-12-size,y+5);ctx.lineTo(-12,y);ctx.lineTo(-12+size,y+5);ctx.stroke()
        }
      }
      ctx.globalCompositeOperation='lighter';
      spark(ctx,'#8fffd0',-12,24,guide?38:22,calm?.75:.7+.24*Math.sin(now*4));
      if(b>0)spark(ctx,'#ffc060',-10,0,87,.65*b);ctx.restore()
    }
    function buoys(ctx,story,calm){
      const image=picture('buoy.webp');if(!ready(image))return;
      const unlit=distant('buoy.webp','#080e22dc');
      for(const b of story.buoys){if(b.x<-40||b.x>W+40)continue;const y=b.y+(calm?0:Math.sin(story.now*.7+b.x)*4);ctx.globalAlpha=1;ctx.drawImage(b.on>0||!unlit?image:unlit,b.x-19,y-31,38,62);if(b.on>0){ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#ffb050',b.x,y-24,46*b.on,b.on*(b.fail?calm?.6:.4+.6*Math.abs(Math.sin(story.now*29)):.95));ctx.restore()}}
    }
    function hospital(ctx,story,calm){
      const m=story.mercy;if(!m)return;
      const now=calm?0:story.now,d=SHIPS.mercy,image=picture('mercy-v314.webp'),
        cough=calm?.56:.44+.35*Math.max(0,Math.sin(now*3.1)*Math.sin(now*7.7));
      if(!ready(image))return;
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.tilt||0);
      drive(ctx,'mercy',0,0,d.w,m.away?295:94,m.away?1:m.light*cough,calm,now,3);
      ctx.drawImage(image,-d.w/2,-d.h/2,d.w,d.h);
      // Let the light fail in banks under load, then answer with three warm flashes.
      const b=blink(m.thanks);
      ctx.fillStyle='#050b1a';
      for(const [x,y,width] of [[-36,-5,100],[-41,24.5,108]]){
        for(let i=0;i<6;i++){
          const level=clamp(m.light*1.4-i*.08,0,1),left=x+width*i/6;
          ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.97*(1-level);
          ctx.fillRect(left,y-4.1,width/6+.45,8.2);
          ctx.globalCompositeOperation='lighter';
          spark(ctx,'#ffae4a',left+width/12,y,15+b*12,.24*level+.36*b)
        }
      }
      spark(ctx,'#ff9751',-64,-42,11,m.light*(calm?.6:.55+.4*Math.cos(now*3)));
      if(b>0)spark(ctx,'#ffc577',-64,7,46,.55*b);ctx.restore()
    }
    // Where a reaching arm is, from Redlash (0) to the ship it wants (1).
    function armAt(r,v){const q=1-v;return[q*q*r.x0+2*q*v*r.cx+v*v*r.x1,q*q*r.y0+2*q*v*r.cy+v*v*r.y1]}
    // A curved enamel shell. Draw once, then fit alternating plates to the attack path.
    let shell;
    function carapace(){
      if(shell)return shell;
      shell=document.createElement('canvas');shell.width=116;shell.height=160;
      const b=shell.getContext('2d');if(!b)return null;
      const g=b.createLinearGradient(0,27,0,135);
      ['#09071e','#381225','#180819','#590d21','#c72f39','#542338','#351833','#8a6587','#ffb091'].forEach((c,i)=>g.addColorStop(i/8,c));
      b.lineJoin='round';b.lineWidth=5;b.strokeStyle='#0a0515';b.fillStyle=g;
      b.beginPath();b.moveTo(16,45);b.lineTo(3,6);b.quadraticCurveTo(50,18,65,42);
      b.quadraticCurveTo(109,62,110,80);b.quadraticCurveTo(84,123,16,132);
      b.quadraticCurveTo(50,84,16,45);b.closePath();b.stroke();b.fill();
      b.strokeStyle='#ff734e';b.lineWidth=3;b.beginPath();b.moveTo(12,16);b.quadraticCurveTo(68,41,80,69);b.stroke();
      b.fillStyle='#100718';b.beginPath();b.moveTo(28,110);b.lineTo(99,81);b.lineTo(54,90);b.fill();
      b.strokeStyle='#ff9162';b.lineWidth=2;b.beginPath();b.moveTo(87,91);b.lineTo(43,119);b.stroke();
      return shell
    }
    function arm(ctx,story,calm){
      const r=story.reach;if(!r)return;const now=calm?0:story.now;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      if(r.mode==='aim'){const u=1-r.warn/r.full;ctx.setLineDash([11,9]);ctx.lineDashOffset=calm?0:-now*60;for(const [wide,color,a] of [[6,'#07020a',.55],[2.4,'#ff7a9c',.4+.6*u]]){ctx.globalAlpha=a;ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();for(let i=0;i<=20;i++){const [x,y]=armAt(r,i/20);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
        ctx.setLineDash([]);const s=44+26*(1-u);ctx.globalAlpha=.4+.6*u;ctx.lineWidth=2.4;ctx.strokeStyle='#ff7a9c';for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2;ctx.beginPath();ctx.arc(r.x1,r.y1,s,a-.32,a+.32);ctx.stroke()}ctx.restore();return}
      if(!(r.u>0)){ctx.restore();return}
      const live=clamp(r.hp/r.max,0,1),n=24,
        shell=carapace(),p=[];
      // Reveal segments from the root. Their spacing does not stretch as the claw travels.
      for(let i=0;i<=Math.ceil(r.u*n);i++){
        const v=Math.min(i/n,r.u),[x,y]=armAt(r,v),offset=calm?0:Math.sin(13*v-now*6)*2.3*Math.sin(Math.PI*v/r.u);
        p.push([x,y+offset,v])
      }
      ctx.beginPath();for(const [x,y] of p)ctx.lineTo(x,y);
      ctx.lineWidth=15;ctx.strokeStyle='#0c0615';ctx.stroke();
      ctx.lineWidth=9;ctx.strokeStyle=r.flash>0?'#fff4e0':'#ae1f38';ctx.stroke();
      for(let i=p.length-1;i>0;i--){
        const [x,y,v]=p[i-1],dx=p[i][0]-x,dy=p[i][1]-y,len=Math.hypot(dx,dy),h=mix(49,30,v);
        if(len<.1)continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
        if(i%2===0)ctx.scale(1,-1);
        if(shell)ctx.drawImage(shell,-len*.28,-h/2,len*1.63,h);
        ctx.globalCompositeOperation='lighter';
        spark(ctx,r.flash>0?'#ffe1bc':'#ff292a',len*.53,0,h*.4,r.flash>0?1:.11+live*(calm?.47:.45+.25*Math.cos(now*6-i)));
        ctx.restore()
      }
      const [tx,ty]=p[p.length-1],hold=r.mode==='hold';
      ctx.translate(tx,ty);ctx.globalCompositeOperation='lighter';spark(ctx,'#ff3217',0,0,hold?46:29,.87);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
      for(const sign of [-1,1]){
        ctx.save();ctx.scale(1,sign);
        const tip=hold?13:29;
        ctx.beginPath();ctx.moveTo(12,0);ctx.quadraticCurveTo(-13,36,-35,tip);
        ctx.lineTo(-19,tip+2);ctx.lineTo(-23,tip-3);ctx.lineTo(-12,tip-2);ctx.lineTo(-8,0);ctx.closePath();
        ctx.strokeStyle='#12071a';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#482042';ctx.fill();
        ctx.strokeStyle='#ffb98d';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(6,5);ctx.quadraticCurveTo(-12,31,-35,tip);ctx.stroke();
        ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5326',-34,tip,hold?18:8,.96);ctx.restore()
      }
      if(shell)ctx.drawImage(shell,-20,-21,38,42);
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5e38',-8,0,17,.82);
      ctx.restore()
    }
    function glow(view){
      const {ctx,story,calm}=view,hero={x:view.heroX,y:view.heroY};ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      giant(ctx,story,calm);for(const q of story.ships)escort(ctx,q,story,calm);
      if(story.zone===2){buoys(ctx,story,calm);hospital(ctx,story,calm);arm(ctx,story,calm)}
      for(const q of story.buses)shuttle(ctx,q,story,calm);tow(ctx,story,hero,calm);for(const p of story.pods)if(p.state!=='home')pod(ctx,p,story,calm);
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
        else{ctx.save();ctx.translate(h.x,h.y);ctx.rotate(calm?0:Math.sin(h.phase*17)*.035);drive(ctx,'bus',0,0,146,230,1,calm,now,h.seed);ship(ctx,'bus',0,0,{w:146});ctx.restore();ctx.globalCompositeOperation='lighter';for(const s of [-1,1])spark(ctx,'#ffe6b0',h.x-70,h.y+s*7,26,.95)}
      }else if(h.type==='box'){
        const image=picture('crates.webp');if(ready(image)){const k=h.r*2.65;ctx.translate(h.x,h.y);ctx.rotate(h.rot);ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846);if(h.flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.7;ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846)}}
      }else if(h.type==='wash'){
        const w=h.w,tail=h.x+w/2;
        if(h.warn>0){const u=1-h.warn/h.full;dashed(ctx,calm,now,'#a9bcff',u,()=>{for(const s of [-1,1]){ctx.moveTo(W,h.y+s*h.half);ctx.lineTo(W-260*u-60,h.y+s*h.half)}})}
        else{ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(tail,0,tail+h.long,0);g.addColorStop(0,'#8fa6ff');g.addColorStop(.3,'#6f86f050');g.addColorStop(1,'#6f86f000');ctx.globalAlpha=clear?.035:.06;ctx.fillStyle=g;for(let i=1;i<=6;i++){const k=h.half*i/6;ctx.beginPath();ctx.moveTo(tail,h.y-k*.55);ctx.quadraticCurveTo(tail+h.long*.35,h.y-k*1.05,tail+h.long,h.y-k*1.15);ctx.lineTo(tail+h.long,h.y+k*1.15);ctx.quadraticCurveTo(tail+h.long*.35,h.y+k*1.05,tail,h.y+k*.55);ctx.fill()}
          ctx.lineCap='round';ctx.strokeStyle='#dfe6ff';for(let i=0;i<16;i++){const v=calm?hash(i,3):(now*(1.1+hash(i,2))+hash(i,3))%1,x=tail+h.long*v,y=h.y+(hash(i,1)-.5)*2*h.half*mix(.5,1.1,v);ctx.globalAlpha=(1-v)*.6;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+30+40*v,y);ctx.stroke()}
          ctx.globalCompositeOperation='source-over';drive(ctx,h.kind,h.x,h.y,w,h.long*.8,1,calm,now,4);ship(ctx,h.kind,h.x,h.y,{w})}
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
