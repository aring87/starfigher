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
  const hullShake=(q,now,calm)=>q.left>0&&!q.giant&&!calm?Math.sin(now*37+q.seed)*.8:0;

  function create({W,H,document=root.document,redlashParts}){
    const pictures=new Map(),dots=new Map(),TALL=H*1.05,files=[
      ...['dawn','rift','umbra','spire','wall','ferry','hauler','tanker','bus','mercy','pod'].map(name=>name+'-v314.webp'),
      'far.webp','propellant.png','buoy.webp','drum.webp','crates.webp','bow.webp','stern.webp'];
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
        broken(view,u,y);
        if(story.step==='intercept'){
          // Keep the gun ports readable against the ferry's illuminated decks.
          const shade=ctx.createLinearGradient(250,0,W,0);
          shade.addColorStop(0,'#05061700');shade.addColorStop(.74,'#05061795');
          ctx.fillStyle=shade;ctx.fillRect(0,0,W,H)
        }
      }else if(story.step==='after'&&ready(crowd)){
        strip(ctx,crowd,t*20,y,.43*detail*smooth(story.age/4))
      }
      ctx.restore();return true
    }
    // The ferry broke in the middle. Its two halves drift apart for the whole of the place.
    // Simulation and painting use the same fracture, even when a frame is skipped.
    function ferryPose(u,y,now){
      const bx=mix(560,300,u),by=318+y*.5+Math.sin(now*.23)*3;
      const sx=mix(810,660,u),sy=mix(196,150,smooth(u))+y*.5+Math.sin(now*.19+2)*3;
      return {bx,by,sx,sy,gap:[(bx+215+sx-160)/2,(by+sy)/2-12]}
    }
    function ferryGap(time,heroY,calm){
      const u=clamp((time-TIME.ferry)/(TIME.last-TIME.ferry),0,1);
      return ferryPose(u,top({heroY,calm}),calm?0:time).gap
    }
    function broken({ctx,story,calm},u,y){
      const now=calm?0:story.now,bow=distant('bow.webp','rgba(33,12,44,.56)'),stern=distant('stern.webp','rgba(33,12,44,.6)'),s=smooth(u);
      const {bx,by,sx,sy,gap:[gx,gy]}=ferryPose(u,y,now);
      ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#ff7a2a',gx,gy,150,.34+(calm?0:.07*Math.sin(now*9)+.05*Math.sin(now*23)));ctx.restore();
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
      // Each freed cabin answers at its own window before the whole ferry lights up.
      for(const pane of g.cleared||[]){
        const x=g.x+pane.dx-8,y=pane.dy-1,age=story.now-pane.time;
        if(x<-45||x>W+45)continue;
        ctx.save();ctx.globalCompositeOperation='lighter';
        const pulse=calm?0:Math.exp(-age*2.6);
        spark(ctx,'#65ffd9',x,y,51,.15+.66*pulse);
        for(const side of [-1,1]){
          ctx.fillStyle='#afffe4';ctx.globalAlpha=.83;
          ctx.fillRect(x+side*21-3,y+28,6,1.8);
          spark(ctx,'#66ffc8',x+side*21,y+29,10,.6+.3*pulse)
        }
        ctx.restore()
      }
      const b=blink(g.thanks);if(b>0){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<15;i++)for(let r=0;r<2;r++){const [wx,wy]=PANE(i,r);if(g.x+wx>-60&&g.x+wx<W+60)spark(ctx,'#ffb850',g.x+wx,WALL.y+wy,54,.42*b)}ctx.restore()}
    }
    // Three slow flashes. It is the only thank you a ship can say.
    const blink=age=>age===undefined||age<0||age>2.7?0:Math.pow(Math.sin(Math.PI*(age%.9)/.9),2);
    function escort(ctx,q,story,calm){
      const d=SHIPS[q.kind],now=calm?0:story.now,b=blink(q.thanks),shake=hullShake(q,now,calm);
      const boost=smooth((q.thanks||0)/.76),bank=calm?0:Math.sin(Math.PI*boost)*.038*(q.y<H/2?1:-1);
      ctx.save();ctx.translate(q.x,q.y+shake);ctx.rotate(bank);
      drive(ctx,q.kind,0,0,d.w,mix(138,219,boost),.62+.38*boost,calm,now,q.seed);
      ship(ctx,q.kind,0,0);
      if(b>0){
        ctx.globalCompositeOperation='lighter';
        for(let i=0;i<5;i++)spark(ctx,'#ffc060',d.w*(-.34+i*.15),d.h*.02,d.h*.45,.43*b)
      }
      ctx.restore()
    }
    function pod(ctx,p,story,calm){
      const image=picture('pod-v314.webp');if(!ready(image))return;
      const now=calm?0:story.now,k=p.state==='board'?1-smooth(p.go):1;
      const linked=p.state!=='drift',color=linked?'#74ffde':'#ffa248';
      const link=smooth(p.link||0),w=mix(54,30,link)*mix(.32,1,k);
      ctx.save();ctx.translate(p.x,p.y);
      if(!calm){
        const drift=Math.sin(now*.8+p.seed)*.18;
        ctx.rotate((linked?p.bank||0:mix(drift,p.bank||0,link))*k)
      }
      ctx.globalCompositeOperation='lighter';spark(ctx,color,-4,0,w*.79,.42*k);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.min(k*3,1);
      ctx.drawImage(image,-w/2,-w*.353,w,w*.706);
      const signal=calm||linked?.8:.17+.83*Math.pow(.5+.5*Math.cos(6*now+p.seed),6);
      ctx.globalCompositeOperation='lighter';spark(ctx,color,w*.05,-w*.315,linked?10:15,k*signal);
      if(linked)spark(ctx,color,w*.41,0,7,k*.56);
      ctx.restore()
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
        boarding=story.pods.some(p=>p.state==='board'&&p.bus===q),
        guide=smooth(q.guide??(q.stay>0&&q.x<q.goal+90&&(boarding||story.pods.some(p=>p.state==='held'))?1:0)),
        depart=smooth((q.thanks||0)/.72),receipt=q.arrival===undefined?0:1-smooth(q.arrival/.42);
      drive(ctx,'bus',q.x,q.y,152,118+86*depart,q.stay>0?.46:.67+.33*depart,calm,now,q.seed);
      ship(ctx,'bus',q.x,q.y,{w:152});
      ctx.save();ctx.translate(q.x,q.y);ctx.scale(1,sign);
      if(guide){
        // The arcs mark the real pickup radius. Approach lights run toward the bay.
        ctx.globalAlpha=guide;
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
          ctx.globalAlpha=guide*.95*Math.sin(Math.PI*u);ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(-12-size,y+5);ctx.lineTo(-12,y);ctx.lineTo(-12+size,y+5);ctx.stroke()
        }
      }
      ctx.globalCompositeOperation='lighter';
      if(guide||receipt>0){
        // Running lights converge on the actual boarding position.
        for(const side of [-1,1])for(let j=0;j<4;j++){
          const x=-12+side*(8+6*j),power=calm?.74:.62+.32*Math.cos(j*1.25+now*9);
          ctx.fillStyle='#bcfff3';ctx.globalAlpha=power;
          ctx.fillRect(x-1.8,23,3.6,1.9);
          spark(ctx,'#65ffd8',x,24,8,power*.55)
        }
      }
      spark(ctx,'#8fffd0',-12,24,19+13*guide+19*receipt,calm?.75:.63+.17*Math.sin(now*4)+.2*receipt);
      if(b>0)spark(ctx,'#ffc060',-10,0,59,.45*b);ctx.restore()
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
      const launch=m.away?smooth((story.age-story.free)/.72):0;
      drive(ctx,'mercy',0,0,d.w,94+201*launch,mix(m.light*cough,1,launch),calm,now,3);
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
    function armAt(r,v){
      const q=1-v,x=q*q*r.x0+2*q*v*r.cx+v*v*r.x1,y=q*q*r.y0+2*q*v*r.cy+v*v*r.y1;
      // Lead the final links into the back of the wrist parallel to the
      // engine axis. Contacts and the detached links use this same curve.
      const axis=r.y1+(x-r.x1)*Math.tan(r.tilt||0);
      return [x,mix(y,axis,smooth((v-.5)*2))]
    }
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
    // row 0: empty race, 1: snapped spindle, 2: split armor.
    function coupling(ctx,x,y,angle,size,row,age,calm){
      const joint=redlashParts?.joint;if(!joint?.ready)return;
      const heat=Math.exp(-age*3.1),frame=3*heat,lo=Math.floor(frame);
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      if(row!==2){
        const kick=calm?0:Math.sin(21*age)*Math.exp(-6*age);
        ctx.translate(-size*.12*kick,0);
        ctx.scale(.73,1);
        // Two short torn leads follow the mount as it springs back.
        for(const side of [-1,1]){
          const l=size*(side>0?.51:.69),v=size*side;
          ctx.beginPath();ctx.moveTo(0,v*.18);
          ctx.quadraticCurveTo(l*.71,v*(.18+.17*kick),l,v*(.31-.19*kick));
          ctx.strokeStyle='#130d1e';ctx.lineWidth=2.6;ctx.stroke();
          ctx.strokeStyle=heat>.43?'#ffbb79':'#96838e';ctx.lineWidth=.95;ctx.stroke()
        }
      }
      const cell=f=>ctx.drawImage(joint,128*f,row*128,128,128,-size/2,-size/2,size,size);
      cell(lo);
      if(lo<3&&frame-lo>.01){ctx.globalAlpha*=frame-lo;cell(lo+1)}
      ctx.restore()
    }
    function armPoint(r,v,now,calm){
      const [x,y]=armAt(r,v);
      return [x,y+(calm?0:Math.sin(13*v-now*6)*2.3*Math.sin(Math.PI*v/r.u)),v]
    }
    function releaseArm(ctx,r,age,calm){
      const fade=1-smooth(calm?age/.24:(age-.49)/.62);
      if(fade<=0||!r.u)return;
      const now=calm?0:r.time,n=24,stop=Math.ceil(n*r.u);
      const split=clamp(Math.round(n*r.strike),1,Math.max(1,stop-1));
      const cut=stop===1?r.u*.5:split/n,sign=Math.sign(r.bend);
      const pull=calm?0:smooth(age/(.32+.48*cut));
      const root=[],loose=[];
      // Feed the sleeves back through the shoulder, one by one, keeping
      // the original plate spacing and following the moving ship.
      for(let i=0;i<=split;i++){
        const v=Math.min(i/n,cut)-pull*cut;
        if(i&&v<=0)continue;
        const [x,y]=armPoint(r,Math.max(v,0),now,calm);
        const whip=calm?0:sign*33*Math.sin(15*age)*Math.exp(-4*age)*Math.max(0,v)/cut;
        root.push([x+r.anchorX-r.x0,y+r.anchorY-r.y0+whip,i/n])
      }
      if(root.length>1){
        // Preserve each sleeve's identity as earlier sleeves disappear.
        const swallowed=split+1-root.length;
        root[0][2]=swallowed/n;
        paintArm(ctx,r,now,calm,root,age,fade,false,swallowed)
      }
      // Integrate rotations along the original arc. Each link stays the
      // same length as the wave of slack travels toward the open claw.
      const t=calm?0:age-.078*(1-Math.exp(-age/.078));
      let [x,y]=armPoint(r,cut,now,calm);
      // An interrupted lunge coasts along its final tangent for an instant.
      const next=armAt(r,Math.min(1,r.u+.09)),tip=armAt(r,r.u);
      const coast=!calm&&r.mode==='go'?1-Math.exp(-age/.056):0;
      let dx=x-105*t+(next[0]-tip[0])*coast,dy=y+sign*94*t+67*t*t+(next[1]-tip[1])*coast;
      loose.push([dx,dy,cut]);
      for(let i=stop===1?1:split+1;i<=stop;i++){
        const [u,v,f]=armPoint(r,Math.min(i/n,r.u),now,calm);
        const lag=Math.max(0,age-(f-cut)*.32);
        const turn=calm?0:sign*(.63*t+.27*Math.sin(lag*10)*Math.exp(-3*lag));
        dx+=(u-x)*Math.cos(turn)-(v-y)*Math.sin(turn);
        dy+=(u-x)*Math.sin(turn)+(v-y)*Math.cos(turn);
        loose.push([dx,dy,f]);x=u;y=v
      }
      // Once the jaws have closed, release them away from the engine
      // bells. Apply the same displacement to every joint to avoid stretch.
      const grip=smooth((r.u-.74)/.26),spring=smooth(t/.26);
      const shiftX=(x+92*t+32*spring-dx)*grip;
      const shiftY=(y-sign*(67*t+17*spring)+49*t*t-dy)*grip;
      for(const point of loose){point[0]+=shiftX;point[1]+=shiftY}
      paintArm(ctx,r,now,calm,loose,age,fade,true,stop===1?0:split)
    }
    // A wrist follows the continuous tangent, independent of how many
    // sleeves have emerged. At the ship the cuff settles against the hull.
    function grapple(ctx,r,now,calm,age,fade){
      const sheet=redlashParts.grapple,cut=age!==null,hold=r.mode==='hold';
      const elapsed=hold?Math.max(0,now-(r.grippedAt??now-.4)):0;
      const sign=Math.sign(r.bend),u=r.u;
      const unlock=!cut||calm?0:smooth(age/.19);
      const power=cut?Math.exp(-age*6):1;
      const back=armAt(r,Math.max(0,u-.047)),front=armAt(r,Math.min(1,u+.047));
      const dx=back[0]-front[0],dy=back[1]-front[1];
      const align=smooth((u-.69)/.31);
      const angle=mix(Math.atan2(dy,dx),r.tilt||0,align);
      const settle=hold&&!calm?Math.sin(elapsed*27)*Math.exp(-elapsed*10):0;
      const spring=cut&&!calm?age-.072*(1-Math.exp(-age/.072)):0;
      const strain=hold&&!calm?Math.sin(elapsed*7)*smooth(elapsed/.36):0;
      ctx.save();
      ctx.rotate(angle+sign*(spring*.63+settle*.09+strain*.012));
      ctx.translate(-4.6*settle+1.3*strain,0);
      if(r.slot!==undefined){
        ctx.rotate(sign*(.58*(hold?1-smooth(elapsed/.21):1)+unlock*.6));
        window.ExodusBestias.hook(ctx);ctx.restore();return
      }
      const cell=id=>ctx.drawImage(sheet,id%3*256,Math.floor(id/3)*256,256,256,-40,-40,80,80);
      // The inner talons trail the knuckles on the way out. The nearer
      // talon catches first, then the opposite one locks under the load.
      for(const side of [-1,1]){
        const delay=side===sign?0:.033;
        const close=hold?(calm?1:smooth((elapsed-delay)/.154)):0;
        const curl=hold?(calm?1:smooth((elapsed-delay-.052)/.16)):0;
        const spread=smooth((u-.06)/.64);
        const open=mix(spread*(1-close),.89,unlock);
        const tip=mix(smooth((u-.17)/.62)*(1-curl),.82,smooth((unlock-.18)/.82));
        const knuckle=.14*(1-spread)*(1-unlock)-.37*open+.022*strain+.04*settle;
        const hook=.24*(1-spread)*(1-unlock)-.41*tip+.075*curl*(1-unlock)+.024*strain;
        ctx.save();ctx.translate(10,12*side);ctx.rotate(side*knuckle);
        cell(side<0?1:2);
        ctx.translate(-30,20*side);ctx.rotate(side*hook);
        cell(side<0?3:4);
        if(!cut&&!calm&&hold){
          // Short hot contact at the tooth, local to the moving hook.
          const hit=(elapsed-delay-.128)/.148;
          if(hit>0&&hit<1){
            ctx.globalCompositeOperation='lighter';
            spark(ctx,'#ffae4b',-24,-11*side,14,Math.sin(hit*Math.PI)*.94)
          }
        }
        ctx.restore()
      }
      cell(0);
      ctx.globalCompositeOperation='lighter';
      for(const s of [-1,1])spark(ctx,'#ffac37',10,s*12,7,fade*power*(.65+.23*settle));
      spark(ctx,'#ff3521',9,0,13,fade*power*(.49+.21*strain));
      ctx.restore()
    }
    function arm(ctx,story,calm){
      const r=story.reach,now=calm?0:story.now;
      if(!r){
        if(story.release)releaseArm(ctx,story.release,story.now-story.release.time,calm);
        return
      }
      ctx.save();
      if(r.mode==='aim'){
        const u=1-r.warn/r.full;
        ctx.globalCompositeOperation='lighter';
        spark(ctx,'#ff3d52',r.x0,r.y0,36+28*u,.4+.5*u);
        if(redlashParts?.grapple?.ready&&u>.35){
          ctx.globalCompositeOperation='source-over';
          const ready=smooth((u-.35)/.65);
          ctx.translate(r.x0+34*(1-ready),r.y0);ctx.globalAlpha=ready;
          grapple(ctx,r,now,calm,null,ready)
        }
        ctx.restore();return
      }
      if(!(r.u>0)){
        if(redlashParts?.grapple?.ready){ctx.translate(r.x0,r.y0);grapple(ctx,r,now,calm,null,1)}
        ctx.restore();return
      }
      const p=[];
      for(let i=0;i<=Math.ceil(r.u*24);i++)p.push(armPoint(r,Math.min(i/24,r.u),now,calm));
      ctx.restore();paintArm(ctx,r,now,calm,p,null,1,true,0)
    }
    function paintArm(ctx,r,now,calm,p,age,fade,claw,offset){
      const cut=age!==null,flash=!cut&&r.flash>0,live=clamp(r.hp/r.max,0,1);
      const sleeve=redlashParts?.sleeve,armor=redlashParts?.grapple;
      const shell=sleeve?.ready&&armor?.ready?null:carapace();
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.globalAlpha=fade;
      ctx.beginPath();for(const [x,y] of p)ctx.lineTo(x,y);
      ctx.lineWidth=15;ctx.strokeStyle='#0c0615';ctx.stroke();
      ctx.lineWidth=9;ctx.strokeStyle=flash?'#fff4e0':cut?'#493749':'#ae1f38';ctx.stroke();
      if(r.slot!==undefined)window.ExodusBestias.muscle(ctx,p,now,r.slot===5,cut);
      for(let j=p.length-1;j>0;j--){
        const i=j+offset;
        const [x,y,v]=p[j-1],dx=p[j][0]-x,dy=p[j][1]-y,len=Math.hypot(dx,dy),h=mix(49,30,v);
        if(len<.1)continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
        if(r.slot===undefined&&sleeve?.ready){
          // A charge runs from the shoulder to the tip, then reverses under load.
          const travel=(r.mode==='hold'?-1:1)*now*18;
          const wave=.5+.5*Math.cos(travel*.5-i*.84);
          const f=Math.round((calm?3:7*wave**3)*(cut?Math.exp(-age*6):1));
          const size=h*(i%3===1?1.22:1.04);
          ctx.drawImage(sleeve,f%4*112,Math.floor(f/4)*112,112,112,-len*.26,-size/2,len*1.46,size)
          if(armor?.ready){
            // Overlapping scales point back to the shoulder. Leave the
            // charged spine visible in the gaps between adjacent shells.
            const w=len*1.23,wide=h*(i%3===1?.71:.58);
            ctx.save();ctx.translate(len*.5,0);ctx.scale(-1,1);
            ctx.drawImage(armor,512,256,256,256,-w*1.25,-wide*1.25,w*2.5,wide*2.5);ctx.restore()
          }
        }else if(shell){
          if(i%2===0)ctx.scale(1,-1);
          ctx.drawImage(shell,-len*.28,-h/2,len*1.63,h)
        }
        ctx.globalCompositeOperation='lighter';
        spark(ctx,flash?'#ffe1bc':'#ff292a',len*.53,0,h*.4,fade*(flash?1:cut?.18*Math.exp(-age*6):.04+live*(calm?.19:.19+.11*Math.cos(now*6-i))));
        ctx.restore()
      }
      if(cut){
        const [x,y]=claw?p[0]:p.at(-1),[u,v]=claw?p[1]:p.at(-2);
        if(r.slot!==undefined)window.ExodusBestias.fracture(ctx,x,y,Math.atan2(y-v,x-u),29,age,calm);
        else coupling(ctx,x,y,Math.atan2(y-v,x-u),29,claw?1:0,age,calm);
        ctx.save();ctx.globalCompositeOperation='lighter';
        spark(ctx,'#ff903b',x,y,32,fade*Math.exp(-age*7));ctx.restore()
      }else if(r.strike!=null){
        const [x,y]=armPoint(r,r.strike,now,calm);
        if(r.slot!==undefined)window.ExodusBestias.fracture(ctx,x,y,1,10+14*(1-live),calm?1:Math.max(0,now-(r.woundAt??now)),calm);
        else coupling(ctx,x,y,1,36,2,.07-r.flash,calm)
      }
      if(!claw){ctx.restore();return}
      const [tx,ty]=p[p.length-1],hold=r.mode==='hold';
      ctx.translate(tx,ty);
      if(armor?.ready){
        grapple(ctx,r,now,calm,age,fade);
        ctx.restore();return
      }
      for(const sign of [-1,1]){
        ctx.save();ctx.scale(1,sign);
        const tip=hold?13:29;
        ctx.beginPath();ctx.moveTo(12,0);ctx.quadraticCurveTo(-13,36,-35,tip);
        ctx.lineTo(-19,tip+2);ctx.lineTo(-23,tip-3);ctx.lineTo(-12,tip-2);ctx.lineTo(-8,0);ctx.closePath();
        ctx.strokeStyle='#12071a';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#482042';ctx.fill();
        ctx.strokeStyle='#ffb98d';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(6,5);ctx.quadraticCurveTo(-12,31,-35,tip);ctx.stroke();
        ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5326',-34,tip,hold?18:8,.96*fade);ctx.restore()
      }
      if(shell)ctx.drawImage(shell,-20,-21,38,42);
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5e38',-8,0,17,.82*fade*(cut?Math.exp(-age*6):1));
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
    // Sight corners stay outside the sprite so a charging muzzle stays visible.
    function sight(ctx,x,y,r,color){
      ctx.beginPath();
      for(const dx of [-1,1])for(const dy of [-1,1]){
        ctx.moveTo(x+dx*(r-8),y+dy*r);ctx.lineTo(x+dx*r,y+dy*r);ctx.lineTo(x+dx*r,y+dy*(r-8))
      }
      ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#100a15';ctx.stroke();
      ctx.lineWidth=1.9;ctx.strokeStyle=color;ctx.stroke()
    }
    function convoySignals(ctx,s,hero,enemies,calm,clear){
      ctx.save();
      const now=calm?0:s.now;
      if(s.zone===0)for(const e of enemies){
        if(!e.rider||e.dead||e.x<-22||e.x>W+22)continue;
        const tier=e.type==='wing'?'Wing':'Drone';
        if(window.ExodusBestias?.ready(tier)){
          if(e.fireAnim>.12)sight(ctx,e.x,e.y,e.r*window.ExodusBestias.swarmSize(e.swarm,true)+13,'#fff2be');
          continue
        }
        sight(ctx,e.x,e.y,e.r+7+(calm||clear?0:1.4*Math.sin(now*5)),e.fireAnim>0?'#fff2be':'#ff9059')
      }
      if(s.zone===1){
        const tow=s.pods.some(p=>p.state==='held');
        for(const p of s.pods){
          if(p.state!=='drift'||p.wait>0)continue;
          ctx.globalAlpha=clear?.65:.95;
          for(const sign of [-1,1]){
            const x=p.x+sign*27;
            ctx.beginPath();ctx.moveTo(x+sign*5,p.y-6);ctx.lineTo(x,p.y);ctx.lineTo(x+sign*5,p.y+6);
            ctx.strokeStyle='#321620';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#ffca72';ctx.lineWidth=2;ctx.stroke()
          }
        }
        if(tow)for(const q of s.buses){
          if(q.stay<=0||q.x>=q.goal+90||q.arrival<1.3)continue;
          const sign=q.high?1:-1,y=q.y+sign*46,x=clamp(q.x,80,W-80);
          if(Math.hypot(hero.x-x,hero.y-y)>70)tag(ctx,q.sweep?'LAST SHUTTLE':'DOCK  /  '+Math.ceil(q.stay)+'s',x,y,.96,q.stay<=2?'#ffce7d':'#97ffe3')
        }
      }
      const p=s.pulse;
      if(p){
        ctx.globalAlpha=(clear?.55:.85)*clamp(1-p.age/.8,0,1);
        ctx.beginPath();ctx.arc(p.x,p.y,calm?74:p.r,0,Math.PI*2);
        ctx.lineWidth=clear?4:13;ctx.strokeStyle='#4decd833';ctx.stroke();
        ctx.lineWidth=2;ctx.strokeStyle='#99ffea';ctx.stroke()
      }
      if(s.reach){
        const r=s.reach;
        if(r.mode==='hold'){
          const [x,y]=armAt(r,.55);
          sight(ctx,x,y,21,'#ffd777');
          const top=y<H/2?y+35:y-39;
          ctx.globalAlpha=.95;ctx.fillStyle='#140b16';ctx.fillRect(x-28,top-3,56,10);
          for(let i=0;i<r.max;i++){ctx.fillStyle=i<Math.ceil(r.hp)?'#ffcb6a':'#603b46';ctx.fillRect(x-26+i*9,top,7,4)}
        }
      }else if(s.free&&!s.exit){
        tag(ctx,'EXIT  ››',W-62,H/2,.92,'#9dffea')
      }
      ctx.restore()
    }
    function front(ctx,story,hero,{calm,enemies=[],clear}){
      ctx.save();
      if(story.action)convoySignals(ctx,story,hero,enemies,calm,clear);
      for(const q of story.ships){
        const d=SHIPS[q.kind],y=Math.min(H-12,q.y+d.h/2+17);
        if(q.thanks!==undefined){if(q.thanks<2.7&&q.x>40)tag(ctx,story.action?'SAFE  +250':'SAFE',clamp(q.x,40,W-40),y-14*smooth(q.thanks),Math.min(1,q.thanks*5,(2.7-q.thanks)*2),'#a8ffd8')}
        else if(q.total&&q.x<W+40&&q.x>-60)for(let i=0;i<q.total;i++){const x=q.x+(i-(q.total-1)/2)*13;ctx.globalAlpha=.95;ctx.fillStyle='#0a0410';ctx.beginPath();ctx.arc(x,y-4,5.4,0,7);ctx.fill();ctx.fillStyle=i<q.left?'#ff6a86':'#a8ffd8';ctx.beginPath();ctx.arc(x,y-4,3.4,0,7);ctx.fill()}
      }
      const g=story.wall;if(g&&g.thanks!==undefined&&g.thanks<2.7)tag(ctx,story.action?'FERRY CLEAR  +1,000':'THE WHOLE FERRY IS SAFE',clamp(g.x+WALL.w/2,160,W-160),WALL.y+WALL.h+24,Math.min(1,g.thanks*5,(2.7-g.thanks)*2),'#a8ffd8');
      for(const f of story.notes)tag(ctx,f.text,f.x,f.y-20*smooth(f.age/1.1),Math.min(1,f.age*8,(1.3-f.age)*3),'#a8ffd8');
      if(story.shout&&story.shout.age<4.6&&story.reach){
        const k=Math.min(1,story.shout.age*5,(4.6-story.shout.age)*2);
        const line=!story.action?'IT WANTS THE HOSPITAL SHIP. SHOOT THE ARM.':
          story.reach.mode==='hold'?'FIRE ANYWHERE ALONG THE ARM':'DODGE THE CLAW  ›  THEN CUT THE ARM';
        const y=story.action&&story.reach.bend>0?84:H-70;
        ctx.globalAlpha=k*.8;ctx.fillStyle='#0a0410';ctx.fillRect(W/2-190,y-22,380,34);
        tag(ctx,line,W/2,y,k,'#ffd6df')
      }
      if(story.fade>0||story.dark>0){ctx.globalAlpha=clamp(Math.max(story.fade,story.dark),0,1);ctx.fillStyle='#050208';ctx.fillRect(0,0,W,H)}
      ctx.restore()
    }

    // ---- what the lane can do ---------------------------------------------
    function fuelLeak(ctx,h,now,calm,clear){
      const sheet=picture('propellant.png'),loaded=ready(sheet);
      const heat=h.armed?1-clamp(h.warn/h.full,0,1):0;
      function stamp(frame,x,y,rx,ry,roll,alpha){
        if(alpha<.005)return;
        if(!loaded){spark(ctx,'#ffae56',x,y,rx,alpha);return}
        ctx.save();ctx.translate(x,y);ctx.rotate(roll);ctx.globalAlpha=alpha;
        ctx.drawImage(sheet,frame%4*128,Math.floor(frame/4)*128,128,128,-rx,-ry,rx*2,ry*2);
        ctx.restore()
      }
      // Drift is a function of time and drop identity. Drawing the same
      // sample again never moves the spray or advances the gameplay RNG.
      h.drops.forEach((o,i)=>{
        const x=h.x+o.dx,y=o.y;
        if(x<-68||x>W+68||o.burn<=0)return;
        const seed=hash(i,37),phase=seed*6.28+now*(.79+seed*.62);
        const next=h.drops[i+1],size=12+9*hash(i,29);
        const stretch=1+.093*Math.sin(phase*1.64);
        const burn=o.lit?1-o.burn:0,wet=1-smooth(burn/.31);
        const warming=heat*(.25+.75*i/(h.drops.length-1));
        ctx.globalCompositeOperation='source-over';
        if(wet>0){
          // Smaller beads drift between the larger masses. Keep reflections
          // facing the same light while their surface tension oscillates.
          if(next&&!next.lit){
            for(let j=0;j<(clear?3:8);j++){
              const t=.06+.9*hash(i*9+j,21),s=hash(i*9+j,16);
              const gap=(hash(i*9+j,31)-.5)*25;
              const a=phase+j*2.7;
              const px=x+t*(next.dx-o.dx)+gap*.48+3*Math.sin(a);
              const py=mix(y,next.y,t)+gap+4*Math.cos(a*.81);
              const r=1.55+6.2*s*s;
              stamp(0,px,py,r,r*(.86+.23*s),0,wet*(.62+.38*s))
            }
          }
          stamp((i*5+3)%8,x+2.1*Math.sin(phase),y+2.4*Math.cos(phase),size*stretch,size/stretch,
            .29*Math.sin(phase*.75),wet);
          if(!clear)for(let j=0;j<3;j++){
            const a=j*2.1+phase*.45,d=size*(.85+.53*hash(i,j)),r=1.8+3*hash(i+2,j);
            stamp(0,x+Math.cos(a)*d,y+Math.sin(a)*d,r,r,0,wet*.87)
          }
          if(warming>0){
            ctx.globalCompositeOperation='lighter';
            spark(ctx,'#ff852a',x+2,y+2,size*1.25,wet*warming*(.3+.12*Math.sin(phase*6)))
          }
        }
        if(o.lit){
          // The flash expands radially in zero gravity. Keep the brightest
          // envelope around the live damage radius until the fuel is spent.
          const hot=smooth(o.burn/.23),flicker=calm?1:1+.06*Math.sin(now*38+i);
          const radius=(28+12*Math.sin(burn*3.14))*(.88+.21*seed)*flicker;
          ctx.globalCompositeOperation='lighter';
          // Vapor between ignited neighbors catches in small eddies.
          if(next?.lit&&next.burn>.06){
            const tail=smooth(next.burn/.31)*hot;
            for(let j=1;j<=2;j++){
              const vx=mix(x,h.x+next.dx,j/3),vy=mix(y,next.y,j/3)+4*Math.sin(phase+j);
              stamp(8+(i+j)%4,vx,vy,23,18,phase+j,tail*.82)
            }
          }
          stamp(8+i%4,x,y,radius,radius,phase,hot);
          if(!clear)stamp(8+(i+1)%4,x,y,radius*.86,radius*.98,-phase*1.7,hot*.73);
          spark(ctx,'#ff6016',x,y,radius*1.66,hot*(clear?.49:.71));
          spark(ctx,'#ffdf9a',x,y,16*flicker,hot*.78);
          if(!calm&&!clear)for(let j=0;j<6;j++){
            const a=j*2.4+seed*6,d=(19+hash(i,j)*29)*Math.sqrt(burn);
            spark(ctx,'#ffa331',x+Math.cos(a)*d,y+Math.sin(a)*d,2.7+hash(j,i)*4,hot*o.burn)
          }
        }
      });
      if(h.warn>0&&h.armed){
        const last=h.drops.at(-1);ctx.globalCompositeOperation='lighter';
        spark(ctx,'#ffb050',Math.min(W-8,h.x+last.dx),last.y,20+26*heat*(calm?1:.6+.4*Math.sin(now*33)),.9)
      }
    }
    function fuelDrum(ctx,h,now,calm,clear){
      ctx.translate(h.x,h.y);
      if(h.burst>0){
        const t=1-h.burst/.4,fade=1-smooth((t-.32)/.68);
        const atlas=picture('propellant.png'),r=h.reach;
        ctx.globalCompositeOperation='lighter';
        // The vapor front expands across the full contact area, then
        // dissipates between the sparks while the metal fragments coast.
        if(ready(atlas)&&!clear){
          for(let j=0;j<7;j++){
            const angle=j*2.4+h.rot,d=calm?.37:smooth(t*3.8)*(.38+.23*hash(j,5));
            const size=r*(.59+.19*hash(j,8));
            ctx.save();ctx.rotate(angle);ctx.translate(d*r,0);
            ctx.globalAlpha=.76*fade;
            ctx.drawImage(atlas,(j%4)*128,256,128,128,-size,-size,2*size,2*size);
            ctx.restore()
          }
        }
        spark(ctx,'#ff7426',0,0,r*1.56,.82*fade);
        spark(ctx,'#ffe6b0',0,0,r*.83,(1-t)*.87);
        ctx.globalAlpha=.8*fade;ctx.lineWidth=clear?2:1.6+3*(1-t);
        ctx.strokeStyle='#ffd9a0';ctx.beginPath();ctx.arc(0,0,r*(calm?1:.83+.17*smooth(t*4)),0,7);ctx.stroke();
        return
      }
      const image=picture('drum.webp'),armed=h.fuse>=0;
      const heat=armed?1-clamp(h.fuse/h.full,0,1):0;
      ctx.rotate(h.rot);
      if(ready(image)){
        ctx.drawImage(image,-29,-16.4,58,32.8);
        ctx.globalCompositeOperation='lighter';
        ctx.globalAlpha=h.flash>0?.68:armed?calm?.4:.22+.36*heat+.14*Math.sin(now*23):0;
        if(ctx.globalAlpha>0)ctx.drawImage(image,-29,-16.4,58,32.8)
      }
      ctx.globalCompositeOperation='lighter';
      spark(ctx,'#ff7a30',0,0,30,.27+heat*.33);
      if(!armed)return;
      // Fuel venting from the spinning end cap, contained near the drum.
      const jet=calm?1:.82+.18*Math.sin(now*29);
      for(let j=0;j<3;j++){
        const f=(j+1)/3;
        spark(ctx,j?'#ff8118':'#fff1ab',21+f*(5+13*heat)*jet,-5+f*3,17-4*j,1-.21*j)
      }
    }
    function hazard(ctx,h,story,hero,{calm,clear}){
      const now=calm?0:story.now;ctx.save();ctx.imageSmoothingQuality='high';
      if(h.type==='dart'){
        if(h.warn>0){const u=1-h.warn/h.full;ctx.globalCompositeOperation='lighter';for(const s of [-1,1])spark(ctx,'#ffd890',W-6,h.y+s*9,24+30*u,.5+.5*u)}
        else{ctx.save();ctx.translate(h.x,h.y);ctx.rotate(calm?0:Math.sin(h.phase*17)*.035);drive(ctx,'bus',0,0,146,230,1,calm,now,h.seed);ship(ctx,'bus',0,0,{w:146});ctx.restore();ctx.globalCompositeOperation='lighter';for(const s of [-1,1])spark(ctx,'#ffe6b0',h.x-70,h.y+s*7,26,.95)}
      }else if(h.type==='box'){
        const image=picture('crates.webp');if(ready(image)){const k=h.r*2.65;ctx.translate(h.x,h.y);ctx.rotate(h.rot);ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846);if(h.flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.7;ctx.drawImage(image,h.kind*130,0,130,110,-k/2,-k*.423,k,k*.846)}}
      }else if(h.type==='wash'){
        const w=h.w,tail=h.x+w/2;
        if(h.warn>0){const u=1-h.warn/h.full;spark(ctx,'#a9bcff',W-5,h.y,36+38*u,.5+.45*u)}
        else{ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(tail,0,tail+h.long,0);g.addColorStop(0,'#8fa6ff');g.addColorStop(.3,'#6f86f050');g.addColorStop(1,'#6f86f000');ctx.globalAlpha=clear?.035:.06;ctx.fillStyle=g;for(let i=1;i<=6;i++){const k=h.half*i/6;ctx.beginPath();ctx.moveTo(tail,h.y-k*.55);ctx.quadraticCurveTo(tail+h.long*.35,h.y-k*1.05,tail+h.long,h.y-k*1.15);ctx.lineTo(tail+h.long,h.y+k*1.15);ctx.quadraticCurveTo(tail+h.long*.35,h.y+k*1.05,tail,h.y+k*.55);ctx.fill()}
          ctx.lineCap='round';ctx.strokeStyle='#dfe6ff';for(let i=0;i<16;i++){const v=calm?hash(i,3):(now*(1.1+hash(i,2))+hash(i,3))%1,x=tail+h.long*v,y=h.y+(hash(i,1)-.5)*2*h.half*mix(.5,1.1,v);ctx.globalAlpha=(1-v)*.6;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+30+40*v,y);ctx.stroke()}
          ctx.globalCompositeOperation='source-over';drive(ctx,h.kind,h.x,h.y,w,h.long*.8,1,calm,now,4);ship(ctx,h.kind,h.x,h.y,{w})}
      }else if(h.type==='fuel'){
        fuelLeak(ctx,h,now,calm,clear)
      }else if(h.type==='drum'){
        fuelDrum(ctx,h,now,calm,clear)
      }
      ctx.restore()
    }
    return{prepare,far,glow,lights,front,hazard,ferryGap,armAt,arm,coupling,get ready(){return files.every(name=>ready(picture(name)))}}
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
  root.StarfighterExodus={TIME,SHIPS,WALL,PANE,hullShake,stage,calls,create,sounds}
})(window);
