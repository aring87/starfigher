/* Starfighter · Long Vigil. The story level between Mission 7 and Mission 8.
   A lab that is not on any map, six pages of notes, and the wall behind Blight.
   Words, pictures and sound live here. The rules live in game.js. */
(function(root){
  'use strict';
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value)),mix=(a,b,k)=>a+(b-a)*k;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  // The clock only jumps forward at a door, so a slow reader and a fast one both arrive in time.
  const TIME=Object.freeze({ward:26,garden:180,room:360});
  const WIDE=3400,PAINTED=567,READ_X=560,ROOM_WIDE=1240;
  // Lamps in the painting's own units. Every second one has a desk and a page under it.
  const PAGE_AT=[1005,1833,2658],PLAIN_AT=[590,1417,2242,3068];
  // Read by the player. Nobody speaks them.
  const pages=Object.freeze([
    {night:'NIGHT 1',text:'We reached Kite. A woman has wired herself to one of the machines. It is keeping her alive.'},
    {night:'NIGHT 40',text:'She asks for her sister. We used a neighbor’s voice to tell her the radio is broken.'},
    {night:'NIGHT 61',text:'She says, “It only talks when I’m asleep.” So that is when we work.'},
    {night:'NIGHT 380',cold:true,text:'We took a piece of the nerve out of her. It is still alive.'},
    {night:'NIGHT 1,604',cold:true,text:'When we play her sister’s voice, every ship in the swarm turns around.'},
    {night:'NIGHT 1,700',cold:true,text:'New words in her sleep: “Nobody is afraid anymore.” We have orders to leave. She stays.'}
  ]);
  const kira='KIRA  //  FLIGHT LOG',sen='DR. SEN  //  COALITION RESEARCH',cockpit=[777,232],lab=[1005,212];
  // Lines 34 to 41, 117 and 118 of the script.
  const say=(id,name,art,at,line,on)=>({voice:'K.'+id,name,art,at,line,on});
  const calls=[
    say(34,kira,'visor',cockpit,'Mara told me that. Those exact words.','words'),
    say(35,sen,'sen',lab,'These are our people. Nobody ever told me about this.','words'),
    say(117,kira,'visor',cockpit,'They gave her a funeral, Sen. I went to it.','funeral'),
    say(36,sen,'sen',lab,'There has always been somebody in that chair. The swarm calls it the Conductor.','chair'),
    say(118,sen,'sen',lab,'They wanted one that takes orders from us.','chair'),
    say(37,kira,'visor',cockpit,'Did any of them get out?','chair'),
    say(38,sen,'sen',lab,'There’s no entry for that.','chair'),
    say(39,kira,'visor',cockpit,'Then I’ll write one.','chair'),
    say(40,sen,'sen',lab,'Will you tell her?','chair'),
    say(41,kira,'visor',cockpit,'She’ll only say it’s fine.','chair')
  ];
  const labels={watch:'OLD GUARD BUOYS',floes:'ICE OFF THE HULL',plating:'LOOSE HULL PLATES',bulkhead:'LOCKDOWN DOORS',clean:'CLEANING LIGHT',pods:'SPORE PODS'};
  const none=[{texture:'steel',colors:['#05070b','#10151c','#222b35','#46525d','#8d9aa3'],square:46,spikes:0,spikeLength:0,rough:.6,speed:0,lift:0,top:-90,bottom:-90}];
  const stage={
    story:'vigil',id:115,name:'LONG VIGIL',sector:'NOT ON ANY MAP',art:'assets/story/vigil/ward-dark.jpg',speaker:'sen',
    lanes:[.5,.4,.6],formation:[-60,38,-22,59],briefing:'This station is not on any map.',hazard:'none',hazardLabel:'LOCKDOWN',
    sky:['#03060c','#0c1a2a','#24384a'],accent:'#c7ff8a',accent2:'#ff8fd8',silhouette:'#04070d',enemyStyle:'seed',scroll:1,
    zones:[
      {id:'outside',name:'THE HIDDEN STATION',note:'THIS STATION IS NOT ON ANY MAP.',scene:'outside',wild:['watch','floes','plating'],labels,night:'#02050d',layers:none},
      {id:'ward',name:'THE NIGHT WARD',note:'EVERYBODY LEFT IN A HURRY.',scene:'ward',cut:true,wild:['bulkhead','clean','plating'],labels:{...labels,plating:'FALLING CEILING PANELS'},night:'#02050d',layers:none},
      {id:'garden',name:'THE GROWING ROOM',note:'NOBODY IS LEFT TO WEED IT.',scene:'garden',cut:true,wild:['pods','clean','bulkhead'],labels,night:'#02050d',layers:none},
      {id:'last',name:'THE LAST ROOM',note:'SOMETHING HAS GROWN OVER IT.',scene:'last',cut:true,night:'#02050d',layers:none}
    ]
  };
  // What waits between the lamps. `at` is how far along the room she has flown.
  const waves={
    ward:[{at:70,bag:['rail','line']},{at:500,bag:['line','vee','rail']},{at:745,bag:['rail2','vee','line']},{at:985,bag:['vee','rail2']},{at:1330,bag:['rail2','line','vee']},{at:1570,bag:['line','rail2','vee']},{at:1815,bag:['vee','rail']}],
    garden:[{at:60,bag:['stalk2']},{at:230,bag:['pack']},{at:500,bag:['stalk2','pack']},{at:730,bag:['pack','stalk3']},{at:975,bag:['stalk3','pack']},{at:1310,bag:['crowd']},{at:1700,bag:['crowd']}]
  };
  const SPEAKERS=[2085,2470];
  // A lamp that has not been switched on for years.
  function flicker(age,calm){
    if(age<0)return 0;if(calm)return clamp(age/.5,0,1);
    if(age<.07)return .75;if(age<.2)return .06;if(age<.27)return .9;if(age<.52)return .14+.1*Math.sin(age*90);if(age<.6)return .85;if(age<.68)return .3;return Math.min(1,.8+(age-.68)*.6)
  }

  function create({W,H,document=root.document}){
    const pictures=new Map(),dots=new Map(),TALL=H*1.05,files=['station.webp','ward-dark.jpg','ward-lit.jpg','garden-dark.jpg','garden-lit.jpg','room-grown.jpg','room-bare.jpg'];
    function picture(name){let image=pictures.get(name);if(image)return image;image=new root.Image();image.src='assets/story/vigil/'+name;pictures.set(name,image);return image}
    const ready=image=>image.complete&&image.naturalWidth>0;
    const prepare=()=>{
      for(const name of files)picture(name);
      for(const name of ['orbit',...Object.keys(parts)])art(name)
    };
    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      sprite=document.createElement('canvas');sprite.width=sprite.height=64;const b=sprite.getContext('2d');if(!b)return null;
      const g=b.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.4,color+'66');g.addColorStop(1,color+'00');b.fillStyle=g;b.fillRect(0,0,64,64);
      dots.set(color,sprite);return sprite
    }
    const spark=(ctx,color,x,y,r,alpha)=>{const s=dot(color);if(!s||alpha<=.004)return;ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(s,x-r,y-r,r*2,r*2)};
    const top=view=>view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04;
    const lampsOf=(from=0)=>[...PAGE_AT.map((at,i)=>({at,page:from+i})),...PLAIN_AT.map(at=>({at,page:-1}))].sort((a,b)=>a.at-b.at).map(l=>({...l,since:-1,level:0,done:false}));

    // Extra layers are optional. Keep the seven original paintings as the load barrier.
    const parts={ward:[326,198],lab:[324,262],roots:[368,228],defense:[178,170]};
    const art=name=>picture(name+'-v322.webp');
    function piece(c,name,i,x,y,w,h,opacity=1){
      const img=art(name);
      if(!ready(img))return false;
      const [sw,sh]=parts[name],a=c.globalAlpha;
      c.globalAlpha=a*opacity;
      c.drawImage(img,i%2*sw+2,(i>>1)*sh+2,sw-4,sh-4,x-w/2,y-h/2,w,h);
      c.globalAlpha=a;return true
    }
    function pool(c,color,x,y,w,h,power){
      if(power<.005)return;
      c.save();c.translate(x,y);c.scale(1,h/w);c.globalCompositeOperation='lighter';
      spark(c,color,0,0,w,power);c.restore()
    }
    function shadow(c,x,y,w){
      c.save();c.globalAlpha=.68;c.fillStyle='#010710';c.beginPath();
      c.ellipse(x,y,w,9,0,0,Math.PI*2);c.fill();c.restore()
    }
    function orbit(view){
      const {ctx:c,story:s,calm}=view,pic=art('orbit'),ice=art('defense');
      if(!ready(pic))return false;
      const now=calm?0:s.now,x=-11-now*2.3,y=top(view);
      c.save();c.imageSmoothingQuality='low';c.drawImage(pic,x,y,1247,567);
      pool(c,'#91edff',x+106,y+388,96,16,.46);
      if(!view.clear&&ready(ice))for(let i=0;i<18;i++){
        const d=hash(i,91),cx=((i*151-now*(10+24*d))%1100+1100)%1100-60;
        const cy=i%2?H-18-hash(i,5)*64:6+hash(i,26)*76,r=3+12*d;
        c.save();c.translate(cx,cy);c.rotate(i+now*.11);
        piece(c,'defense',1,0,0,r*1.26,r,.17+.22*d);c.restore()
      }
      c.restore();return true
    }
    // Six leaves slide out of the original hatch, revealing the ward's far corridor.
    function dock(view,image,x,y,w,h){
      const {ctx:c,story:s,calm}=view,u=smooth((s.now-20.5)/4.5),r=w*.055;
      c.save();c.translate(x,y);
      for(const side of [-1,1])for(const v of [-1,1])
        pool(c,u>.45?'#6bf9ff':'#a0ff55',side*.71*r,v*1.12*r,r*.52,r*.52,.45+u*.54);
      if(u>0&&ready(art('lab'))){
        c.save();c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip();
        c.fillStyle='#020812';c.fillRect(-r,-r,2*r,2*r);
        piece(c,'lab',1,0,0,r*4.25,r*3.06,calm?u:1);
        if(!calm)for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          c.save();c.rotate(a);c.translate(r*u*1.23,0);
          c.beginPath();c.moveTo(-1,0);c.lineTo(r*1.1,-r*.64);c.lineTo(r*1.1,r*.64);c.closePath();
          c.clip();c.rotate(-a);
          c.drawImage(image,-w/2,-h/2,w,h);c.restore()
        }
        c.restore();pool(c,'#78ddff',0,-r*.12,r*.96,r*.18,u*.6)
      }
      c.restore()
    }
    // Equipment shares the wall's coordinate system. The near rail passes faster.
    const beds=[443,770,1392,2224,2878],windows=[123,670,1176,1666,2046,2485,3000];
    const vessels=[378,534,1204,1422,1571,2094,2225,2929,3080];
    function dress(view,garden){
      const {ctx:c,story:s,calm,clear}=view,pan=s.pan,now=calm?0:s.now;
      c.save();c.imageSmoothingQuality='low';c.translate(0,top(view));
      if(!garden){
        for(const [i,at] of windows.entries()){
          const x=at-pan;if(x<-105||x>W+105)continue;
          piece(c,'lab',1,x,241,181,122,.93);
          pool(c,'#6fdcff',x,228,74,58,.21+.08*Math.sin(i+now*.74))
        }
        for(const at of beds){
          const x=at-pan;if(x<-112||x>W+112)continue;
          shadow(c,x,442,104);piece(c,'ward',0,x,395,218,106,.94);
          if(!clear)pool(c,'#79eaff',x-91,353,14,5,.37)
        }
      }else for(const [i,at] of vessels.entries()){
        const x=at-pan;if(x<-85||x>W+85)continue;
        const nerve=at===1204,beat=.5+.5*Math.sin(now*1.74+i);
        shadow(c,x,452,67);piece(c,'lab',0,x,289,145,334,.89);
        const light=nerve?'#ff62cb':'#22fcc9';
        pool(c,light,x,268,68,186,nerve?.54:.19);
        if(!nerve&&i%3!==1){
          const size=62+hash(i,2)*24;
          piece(c,'roots',3,x,273+beat*7,size,size*.97,.67);
          pool(c,'#ceff81',x,272+beat*7,39,41,.18+.18*beat)
        }
        if(!clear)for(let j=0;j<15;j++){
          const t=(hash(i,j)+now*(.09+.1*hash(j,24)))%1;
          const bx=x+(hash(j,i+1)-.5)*80+3*Math.sin(t*9+i),by=377-182*t;
          c.globalAlpha=Math.sin(Math.PI*t)*.56;c.strokeStyle='#c9ffff';c.lineWidth=.94;
          c.beginPath();c.arc(bx,by,.6+hash(j,34)*1.72,0,Math.PI*2);c.stroke()
        }
        c.globalAlpha=1
      }
      for(const l of s.lamps){
        const x=l.at-pan;if(x<-135||x>W+135)continue;
        const paper=l.page>=0,f=l.level;
        if(paper){
          shadow(c,x,470,108);piece(c,'ward',2,x,424,207,100,.97);
          pool(c,'#ffe7af',x,400,141,18,.4*f)
        }
        piece(c,'ward',1,x,73,paper?111:84,133,.95);
        if(f>0){pool(c,'#ffe7b2',x,132,102,20,.63*f);pool(c,'#ffd594',x,480,95,29,.43*f)}
      }
      // Dim the props with the same local lamp levels as the two room paintings.
      const shade=c.createLinearGradient(-pan,0,WIDE-pan,0);
      for(const l of s.lamps)shade.addColorStop(l.at/WIDE,'rgba(3,12,24,'+(.51-.39*l.level)+')');
      c.fillStyle=shade;c.fillRect(0,0,W,TALL);
      if(!clear){
        const slide=pan*(calm?1:1.18);
        for(let i=0;i<13;i++){
          const x=175+i*342-slide;if(x<-190||x>W+190)continue;
          const wild=garden||i>=8;
          piece(c,'lab',2,x,24,354,99,.94);
          piece(c,'lab',3,x,551,353,80,.83);
          if(wild){
            const h=104+hash(i,18)*63;
            piece(c,'roots',0,x+22,29,307,h,.93);
            if(i%3!==1)piece(c,'roots',1,x-18,505,253,143,.93)
          }
        }
      }
      c.restore()
    }
    function infestation(view){
      const {ctx:c,story:s,calm,clear}=view,wither=s.wither||0;
      if(wither>=1||!ready(art('roots')))return;
      const now=calm?0:s.now,pan=s.pan,strength=calm?0:s.stir||0;
      c.save();c.translate(-pan,top(view));c.imageSmoothingQuality='low';
      // The grafts shrink away from the lamp in a ripple after the kill.
      for(let i=0;i<6;i++){
        const x=[86,281,512,724,975,1195][i];
        const life=1-smooth((wither-Math.abs(x-605)*.00061)/.64);
        if(life<=0)continue;
        const pulse=.5+.5*Math.sin(now*2.6+i*1.34);
        const h=[284,201,109,165,232,305][i]*(calm?1:life);
        const alpha=life*(clear?.29:.81);
        piece(c,'roots',0,x,h*.5-47,302,h,alpha);
        if(i!==1&&i!==3){
          c.save();c.translate(x,563);c.scale(i%2?-1:1,1);
          piece(c,'roots',1,0,-h*.23,393,h*.69,alpha);c.restore()
        }
        if(clear||i===2||i===3)continue;
        const r=(42+hash(i,5)*34)*(1+strength*.16*pulse);
        const cy=45+h*.21;
        piece(c,'roots',3,x,cy,r,r*.99,.67*life);
        pool(c,'#a3ff40',x,cy,r*.91,r,life*(.08+pulse*(.09+strength*.39)))
      }
      c.fillStyle='#071127';c.globalAlpha=(1-wither)*.33;c.fillRect(pan,0,W,TALL);c.restore()
    }
    // Bone-coloured vanes fold back on the same cooldown as the guardian's fan.
    // Their tips stay inside the damage circle, even when a rear mount is close.
    function guardian(c,h,calm,clear){
      if(!ready(art('defense')))return;
      const charge=smooth(1-h.cool/.34),spread=calm?0:charge*3;
      c.save();c.shadowBlur=0;
      pool(c,'#ffce71',0,0,clear?39:53,clear?39:51,.43+.34*charge);
      c.fillStyle='#060e19';c.beginPath();c.arc(0,0,28,0,Math.PI*2);c.fill();
      c.rotate(-.38);
      for(let i=0;i<4;i++){
        c.rotate(Math.PI*.5);
        // Only the top sector of the guard buoy, reclaimed by the organism.
        c.drawImage(art('defense'),34,2,110,49,-20,-28-spread,40,18);
        pool(c,charge>.51?'#ff7234':'#80f4ff',0,-23-spread,8,7,.83)
      }
      c.restore()
    }
    // A failed interruption can inflict two hits. Never warn for a third one
    // while the gameplay timer waits to reset toxinProtected.
    function poison(c,b,now,calm,clear){
      if(b.ritual||b.toxinProtected||b.phase<2||b.toxinHits>=2)return false;
      const t=calm?0:now,near=smooth(1-b.toxinTick/1.5),alpha=clear?.5:1;
      c.save();c.globalCompositeOperation='screen';
      const haze=c.createLinearGradient(0,0,0,H);
      for(const [u,color] of [[0,'#b1ff46'],[.28,'#6bed3628'],[.6,'#b4ff340a'],[1,'#95ff3d']])haze.addColorStop(u,color);
      c.globalAlpha=alpha*(.21+.19*near);c.fillStyle=haze;c.fillRect(0,0,W,H);
      if(!clear)for(let j=0;j<12;j++){
        const x=(hash(j,16)*1320+t*(12+hash(j,1)*20))%1320-180;
        const edge=38+68*hash(j,2)+near*44;
        pool(c,'#79ff32',x,j%2?H-edge:edge,163,57+hash(j,3)*53,.13+.13*near)
      }
      c.globalCompositeOperation='source-over';
      for(const y of [6,H-9]){
        c.fillStyle='#13220b';c.globalAlpha=.82;c.fillRect(0,y-1,W,5);
        c.globalAlpha=.98;c.fillStyle='#e2ff65';
        const part=clamp(1-b.toxinTick/(b.toxinHits?4.2:2.6),0,1);
        for(const x of [0,W*(1-part/2)])c.fillRect(x,y,W*part/2,3)
      }
      c.restore();return true
    }
    function shutter(c,h,edge){
      if(!ready(art('defense')))return false;
      const length=edge===1?h.topEdge:H-h.lowEdge,w=h.wide;
      c.save();c.translate(h.x,edge===1?h.topEdge:h.lowEdge);c.scale(1,edge);
      c.fillStyle='#080f17';c.fillRect(-w/2-2,-length,w+4,length);
      for(let y=0;y<length;y+=69)piece(c,'defense',2,0,-y-36.5,w+2,73);
      c.restore();return true
    }

    // ---- backgrounds -------------------------------------------------------
    // The room is painted twice, once with dead lamps and once with every lamp on.
    // Each lamp uncovers its own piece of the second painting.
    let sheet=null;
    function room(view,name){
      const {ctx,story}=view,dark=picture(name+'-dark.jpg'),lit=picture(name+'-lit.jpg');
      ctx.fillStyle='#03070d';ctx.fillRect(0,0,W,H);if(!ready(dark))return;
      if(!sheet){sheet=document.createElement('canvas');sheet.width=W+2;sheet.height=PAINTED}
      const b=sheet.getContext('2d');if(!b)return;const pan=clamp(story.pan,0,WIDE-W),from=Math.min(WIDE-W-2,Math.floor(pan)),wide=W+2;
      b.globalAlpha=1;b.drawImage(dark,from,0,wide,PAINTED,0,0,wide,PAINTED);
      if(ready(lit)){
        const L=story.lamps,put=(a,z,level)=>{a=Math.max(a,from);z=Math.min(z,from+wide);if(z<=a||level<=.004)return;b.globalAlpha=level;b.drawImage(lit,a,0,z-a,PAINTED,a-from,0,z-a,PAINTED)};
        let edge=0;
        for(let i=0;i<L.length;i++){
          const next=L[i+1],mid=next?Math.round((L[i].at+next.at)/2):WIDE;
          if(!next){put(edge,WIDE,L[i].level);break}
          if(Math.abs(L[i].level-next.level)<.004){put(edge,mid,L[i].level);edge=mid;continue}
          put(edge,mid-88,L[i].level);for(let k=0;k<22;k++)put(mid-88+k*8,mid-80+k*8,mix(L[i].level,next.level,smooth((k+.5)/22)));edge=mid+88
        }
        b.globalAlpha=1
      }
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';ctx.drawImage(sheet,-(pan-from),top(view),wide,TALL);
      if(ready(art('ward'))&&ready(art('lab')))dress(view,name==='garden')
    }
    function outside(view){
      const {ctx,story,calm}=view,near=smooth(clamp(story.now/TIME.ward,0,1)),image=picture('station.webp');
      if(!orbit(view)){
      const sky=ctx.createLinearGradient(0,0,W,H);sky.addColorStop(0,'#02040a');sky.addColorStop(.5,'#06101f');sky.addColorStop(1,'#0d0a1e');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const [x,y,r,c,a] of [[250,140,420,'#1f5a78',.5],[620,430,480,'#4a2a78',.42],[880,120,360,'#2a7a62',.3],[90,470,300,'#3a3f8a',.3]]){ctx.save();ctx.translate(x-near*60,y);ctx.scale(1.5,.7);const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,c+'90');g.addColorStop(.45,c+'42');g.addColorStop(1,c+'00');ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore()}
      ctx.restore();
      ctx.fillStyle='#e6eeff';const travel=calm?0:story.now;
      for(let n=0;n<190;n++){const deep=.2+.8*hash(n,3),x=((hash(n,1)*(W+20)-travel*9*deep)%(W+20)+W+20)%(W+20)-10,y=hash(n,2)*H,size=.6+1.5*hash(n,4)*deep;ctx.globalAlpha=(.2+.7*hash(n,5))*(calm?1:.8+.2*Math.sin(view.t*1.7+n));ctx.fillRect(x,y,size,size)}
      ctx.globalAlpha=1
      }
      if(ready(image)){
        // The dock door stays in one place while the whole rock grows around it.
        const u=clamp(story.now/TIME.ward,0,1),size=.17*Math.pow(11.5,Math.pow(u,1.25)),dx=mix(742,520,u),dy=mix(236,274,u),w=image.naturalWidth*size,h=image.naturalHeight*size;
        const cy=dy-(calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*16);
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
        ctx.drawImage(image,dx-w*DOCK[0],cy-h*DOCK[1],w,h);
        dock(view,image,dx,cy,w,h)
      }
    }
    const DOCK=[.5,.5];
    function last(view){
      const {ctx,story,calm}=view,bare=picture('room-bare.jpg'),grown=picture('room-grown.jpg'),y=top(view),pan=clamp(story.pan,0,ROOM_WIDE-W);
      ctx.fillStyle='#03070d';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const wither=clamp(story.wither||0,0,1),light=story.lamps[0]?.level||0;
      if(wither>0&&ready(bare)){ctx.drawImage(bare,-pan,y,ROOM_WIDE,TALL);const shade=.8*(1-light);if(shade>.004){ctx.globalAlpha=shade;ctx.fillStyle='#020609';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}}
      if(wither<1&&ready(grown)){
        ctx.globalAlpha=1-smooth(wither);ctx.drawImage(grown,-pan,y,ROOM_WIDE,TALL);
        // Before Blight shows itself, the whole wall breathes.
        const stir=story.stir||0;if(stir>0&&!calm&&!ready(art('roots'))){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34*stir*(.5+.5*Math.sin(story.now*7));ctx.drawImage(grown,-pan-2*Math.sin(story.now*9),y-1,ROOM_WIDE,TALL+2);ctx.globalCompositeOperation='source-over'}
        ctx.globalAlpha=1
      }
    }
    function far(view,zone){
      if(!view.story)return false;const story=view.story;view.ctx.save();
      if(zone.scene==='outside')outside(view);else if(zone.scene==='last')last(view);else room(view,zone.scene);
      if(zone.scene==='last')infestation(view);
      view.ctx.restore();
      // Through a dark doorway, from one room into the next.
      if(story.fade>0){view.ctx.save();view.ctx.globalAlpha=clamp(story.fade,0,1);view.ctx.fillStyle='#010306';view.ctx.fillRect(0,0,W,H);view.ctx.restore()}
      return true
    }

    // ---- live things in the room ------------------------------------------
    function cone(ctx,x,y0,y1,half,level,calm,now){
      ctx.save();ctx.globalCompositeOperation='lighter';
      const g=ctx.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#ffe9bd');g.addColorStop(.35,'#ffdf9e80');g.addColorStop(1,'#ffdf9e00');
      ctx.globalAlpha=.17*level;ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-half*.3,y0);ctx.lineTo(x+half*.3,y0);ctx.lineTo(x+half,y1);ctx.lineTo(x-half,y1);ctx.closePath();ctx.fill();
      spark(ctx,'#ffe2a8',x,y0,46,.5*level);
      for(let i=0;i<15;i++){const u=(hash(i,1)+(calm?0:now*(.012+.02*hash(i,2))))%1,yy=mix(y0+14,y1-12,u),w=mix(half*.3,half,u),xx=x+(hash(i,3)*2-1)*w*.8+(calm?0:Math.sin(now*.5+i)*6);ctx.globalAlpha=level*.5*Math.sin(Math.PI*u);ctx.fillStyle='#fff3d2';const s=.8+1.3*hash(i,4);ctx.fillRect(xx,yy,s,s)}
      ctx.restore()
    }
    // The piece of nerve in the tank. It leans toward Kira's ship.
    function nerve(ctx,x,y,story,heroX,heroY,calm){
      const now=calm?0:story.now,beat=.5+.5*Math.pow(Math.max(0,Math.sin(now*3.1)),6),lean=clamp((heroX-x)/420,-1,1);
      ctx.save();ctx.beginPath();ctx.rect(x-55,y-4,110,222);ctx.clip();ctx.globalCompositeOperation='lighter';spark(ctx,'#ff4fb0',x+lean*14,y+104,84,.38+.2*beat);ctx.lineCap='round';
      for(let k=0;k<5;k++){
        const off=(k-2)*4,color=k===2?'#ffd0ec':'#ff6fc0';ctx.strokeStyle=color;ctx.globalAlpha=k===2?.95:.5;ctx.lineWidth=k===2?2.6:1.3;ctx.beginPath();
        for(let i=0;i<=16;i++){const u=i/16,bend=Math.sin(Math.PI*u),xx=x+off*(1-.4*bend)+lean*26*bend+Math.sin(u*9+now*1.4+k*1.3)*(5+3*bend),yy=y+18+u*176;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.stroke()
      }
      for(let i=0;i<9;i++){const u=(i+.5)/9,bend=Math.sin(Math.PI*u),side=i%2?1:-1,xx=x+lean*26*bend,yy=y+18+u*176,long=13+15*hash(i,9);ctx.globalAlpha=.6;ctx.lineWidth=1.1;ctx.strokeStyle='#ff8fd0';ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx+side*long*.6,yy-4,xx+side*long+lean*9,yy-9+Math.sin(now*2+i)*4);ctx.stroke()}
      ctx.restore()
    }
    function speaker(ctx,x,y,sp,story,calm){
      const on=story.voice&&story.voice.from===sp,wait=sp.rest>0;
      ctx.save();ctx.translate(x,y);
      ctx.strokeStyle='#0b0f12';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-6,-22);ctx.quadraticCurveTo(-20,-70,-4,-120);ctx.stroke();
      if(piece(ctx,'ward',3,0,0,72,53)){
        if(on&&!calm)pool(ctx,'#ffe0a2',-10,0,22,22,.33+.24*Math.sin(story.now*28))
      }else{
        ctx.fillStyle='#07090c';ctx.fillRect(-31,-25,62,50);const g=ctx.createLinearGradient(0,-23,0,23);g.addColorStop(0,'#8c9287');g.addColorStop(1,'#4c534d');ctx.fillStyle=g;ctx.fillRect(-28,-22,56,44);
        ctx.fillStyle='#14181a';ctx.beginPath();ctx.arc(-7,1,17,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#5d655f';ctx.lineWidth=1.4;for(const r of [6,11,15]){ctx.beginPath();ctx.arc(-7,1,r+(on&&!calm?Math.sin(story.now*34+r)*1.1:0),0,Math.PI*2);ctx.stroke()}
      }
      ctx.fillStyle=on?'#ffffff':wait?'#5a2a22':'#ffc46a';ctx.beginPath();ctx.arc(19,-13,3.4,0,Math.PI*2);ctx.fill();
      // The Coalition's mark: a ring with a wing through it.
      ctx.strokeStyle='#2a302c';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(19,9,5,0,Math.PI*2);ctx.moveTo(14,11);ctx.lineTo(25,7);ctx.stroke();
      ctx.globalCompositeOperation='lighter';if(!wait||on)spark(ctx,'#ffc46a',19,-13,on?30:17,.8);
      if(on)for(let i=0;i<4;i++){const u=((story.voice.age*.55+i/4)%1);ctx.globalAlpha=(1-u)*.8*clamp(story.voice.age*4,0,1)*clamp((story.voice.long-story.voice.age)*2,0,1);ctx.strokeStyle='#ffe0a8';ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(-7,1,calm?60+i*80:24+u*430,0,Math.PI*2);ctx.stroke()}
      else if(!wait&&sp.live){const u=calm?.5:(story.now*.8)%1;ctx.globalAlpha=.85*(1-.6*u);ctx.strokeStyle='#ffd28a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-3,0,40+10*u,0,Math.PI*2);ctx.stroke()}
      ctx.restore();
      if(on){ctx.save();ctx.textAlign='center';ctx.font='700 14px Oxanium, sans-serif';ctx.letterSpacing='1.4px';ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#05070be0';ctx.fillStyle='#ffe7bd';ctx.globalAlpha=clamp(story.voice.age*4,0,1);const tx=clamp(x,110,W-110);ctx.strokeText('[ YOUR OWN VOICE ]',tx,y+48);ctx.fillText('[ YOUR OWN VOICE ]',tx,y+48);ctx.restore()}
    }
    // Ships that grew here never came off their stalks.
    function stalk(ctx,s,calm){
      const mx=(s.rx+s.x)/2+(s.x-s.rx)*.4+(calm?0:12*Math.sin(s.sway)),my=(s.ry+s.y)/2;ctx.lineCap='round';
      for(const [w,c] of [[13,'#05080a'],[9,'#24361f'],[3,'#5f8a3f']]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(s.rx,s.ry);ctx.quadraticCurveTo(mx,my,s.x,s.y);ctx.stroke()}
      for(let i=1;i<6;i++){const u=i/6,v=1-u,x=v*v*s.rx+2*v*u*mx+u*u*s.x,y=v*v*s.ry+2*v*u*my+u*u*s.y,side=i%2?1:-1;if(ready(art('roots'))){
        ctx.save();ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(-.47+(calm?0:.12*Math.sin(s.sway*2+i)));
        piece(ctx,'roots',2,17,0,36,17);ctx.restore();continue
      }
      ctx.fillStyle=i%2?'#2f5a2a':'#3d6e33';ctx.beginPath();ctx.ellipse(x+side*11,y-3,12,4.6,side*-.5,0,Math.PI*2);ctx.fill()}
    }
    function glow(view){
      const {ctx,story,calm}=view,now=story.now,zone=story.zone,y=top(view);
      if(zone===1||zone===2){
        const pan=story.pan;
        if(zone===2)nerve(ctx,1204-pan,y+166,story,view.heroX,view.heroY,calm);
        for(const l of story.lamps){const x=l.at-pan;if(x<-140||x>W+140||l.level<=0)continue;const page=l.page>=0;cone(ctx,x,y+(page?136:134),y+(page?404:430),page?118:84,l.level*(page?1:.6),calm,now)}
        for(const sp of story.speakers){const x=sp.at-pan;if(x>-80&&x<W+80)speaker(ctx,x,sp.y+(y+H*.025),sp,story,calm)}
        for(const s of story.stalks)stalk(ctx,s,calm);
        // The page itself, still on the desk.
        const l=story.lamps.find(q=>q.page>=0&&!q.done);
        if(l&&l.level>.3){const x=l.at-pan,open=story.page?.lamp===l&&story.page.mode!=='wait';if(!open&&x<W+60){ctx.save();ctx.translate(x-2,y+391);const pulse=calm?.6:.5+.5*Math.sin(now*4);ctx.globalCompositeOperation='lighter';spark(ctx,'#fff0c8',0,0,44+8*pulse,.55*l.level);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle='#fffbe9';ctx.beginPath();ctx.moveTo(-21,-5);ctx.lineTo(15,-8);ctx.lineTo(23,5);ctx.lineTo(-17,8);ctx.closePath();ctx.fill();ctx.restore()}}
      }
      if(zone===3&&story.lamps[0]?.level>0){const x=605-clamp(story.pan,0,ROOM_WIDE-W);cone(ctx,x,y+134,y+430,150,story.lamps[0].level,calm,now)}
      if(zone===3&&story.wither>0&&story.wither<1){ctx.save();for(let i=0;i<40;i++){const u=(story.wither*1.6+hash(i,1))%1;ctx.globalAlpha=(1-story.wither)*.8;ctx.fillStyle=i%3?'#40562c':'#2a3a20';ctx.fillRect(hash(i,2)*W+Math.sin(u*9+i)*14,u*H,3+4*hash(i,3),2+2*hash(i,4))}ctx.restore()}
    }

    // ---- in front of the ships --------------------------------------------
    function wrap(ctx,text,width){const lines=[];let line='';for(const word of text.split(' ')){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){lines.push(line);line=word}else line=next}if(line)lines.push(line);return lines}
    function paper(ctx,x,y,page,show,from){
      const u=smooth(show),w=334,face=page.cold?'600 17px "Courier New", monospace':'italic 600 19px Georgia, serif',lead=page.cold?25:27;ctx.save();ctx.font=face;ctx.letterSpacing='0px';const lines=wrap(ctx,page.text,w-52),h=78+lines.length*lead+(page.cold?10:16);
      ctx.translate(mix(from[0],x+w/2,u),mix(from[1],y+h/2,u));ctx.scale(mix(.12,1,u),mix(.05,1,u));ctx.rotate(mix(-.5,page.cold?.012:-.022,u));ctx.globalAlpha=clamp(show*3,0,1);
      ctx.fillStyle='#00000070';ctx.fillRect(-w/2+7,-h/2+9,w,h);
      const g=ctx.createLinearGradient(-w/2,-h/2,w/2,h/2);g.addColorStop(0,page.cold?'#e4e7e4':'#f3ecd6');g.addColorStop(1,page.cold?'#c8cecb':'#dccfae');ctx.fillStyle=g;ctx.fillRect(-w/2,-h/2,w,h);
      if(page.cold){ctx.fillStyle='#22292c';ctx.fillRect(-w/2,-h/2,w,9)}
      else{ctx.strokeStyle='#8aa3b466';ctx.lineWidth=1;for(let i=0;i<=lines.length;i++){const yy=-h/2+59+i*lead;ctx.beginPath();ctx.moveTo(-w/2+14,yy);ctx.lineTo(w/2-14,yy);ctx.stroke()}ctx.strokeStyle='#b0504a66';ctx.beginPath();ctx.moveTo(-w/2+20,-h/2);ctx.lineTo(-w/2+20,h/2);ctx.stroke()}
      ctx.fillStyle='#1c2326';ctx.textAlign='left';ctx.font=page.cold?'700 21px "Courier New", monospace':'italic 700 23px Georgia, serif';ctx.fillText(page.cold?page.night:page.night.charAt(0)+page.night.slice(1).toLowerCase(),-w/2+28,-h/2+43);
      ctx.font=face;lines.forEach((line,i)=>ctx.fillText(line,-w/2+28,-h/2+(page.cold?72:79)+i*lead));
      ctx.strokeStyle=page.cold?'#7a2a28c0':'#46607080';ctx.lineWidth=2;ctx.beginPath();ctx.arc(w/2-33,-h/2+36,13,0,Math.PI*2);ctx.moveTo(w/2-49,-h/2+41);ctx.lineTo(w/2-16,-h/2+30);ctx.moveTo(w/2-43,-h/2+43);ctx.lineTo(w/2-22,-h/2+36);ctx.stroke();
      ctx.restore()
    }
    function front(ctx,story,hero,{calm}){
      const p=story.page,now=story.now;
      if(p&&p.mode==='wait'&&p.age>.5){
        // Where to fly: four quiet corners around the light.
        const x=p.lamp.at-story.pan,y=292,k=calm?0:4*Math.sin(now*3.4),a=66+k,b=88+k;ctx.save();ctx.globalAlpha=clamp((p.age-.5)*2,0,1)*.9;ctx.lineCap='round';
        for(const [wide,color] of [[5,'#07090cb0'],[2.2,'#ffe9bd']]){ctx.lineWidth=wide;ctx.strokeStyle=color;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ctx.beginPath();ctx.moveTo(x+i*a,y+j*(b-17));ctx.lineTo(x+i*a,y+j*b);ctx.lineTo(x+i*(a-17),y+j*b);ctx.stroke()}}
        ctx.restore()
      }
      if(p&&p.show>0)paper(ctx,602,84,pages[p.i],p.show,[p.lamp.at-story.pan,378]);
      // A ship on the ceiling rail shows the line it is about to drop along.
      for(const r of story.rails){
        ctx.save();ctx.strokeStyle='#0a0d10';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(r.x,46);ctx.lineTo(r.x,r.y-10);ctx.stroke();ctx.strokeStyle='#7d8a8f';ctx.lineWidth=2;ctx.stroke();
        if(r.aim>0){ctx.setLineDash([9,8]);ctx.lineDashOffset=calm?0:-now*60;ctx.globalAlpha=.35+.6*r.aim;ctx.strokeStyle='#07040c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(r.x,r.y+16);ctx.lineTo(r.x,H-24);ctx.stroke();ctx.strokeStyle='#ff9ab0';ctx.lineWidth=2;ctx.stroke()}
        ctx.restore()
      }
    }

    // ---- what the place can do --------------------------------------------
    function hazard(ctx,h,story,hero,{calm,clear}){
      ctx.save();
      if(h.variant==='floe'){
        ctx.translate(h.x,h.y);ctx.rotate(h.rot);if(piece(ctx,'defense',1,0,0,h.r*2.22,h.r*2.22)){ctx.restore();return}const n=7,r=h.r*1.14;ctx.beginPath();for(let i=0;i<n;i++){const a=i/n*Math.PI*2,q=r*(.74+.4*hash(h.seed,i));i?ctx.lineTo(Math.cos(a)*q,Math.sin(a)*q):ctx.moveTo(Math.cos(a)*q,Math.sin(a)*q)}ctx.closePath();
        const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#eefaff');g.addColorStop(.45,'#8fb8d0');g.addColorStop(1,'#33506a');ctx.fillStyle=g;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#06101a';ctx.stroke();ctx.strokeStyle='#ffffff90';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-r*.5,-r*.2);ctx.lineTo(r*.1,r*.1);ctx.lineTo(r*.4,-r*.35);ctx.stroke()
      }
      else if(h.type==='watch')buoy(ctx,h,calm,clear);
      else if(h.type==='bulkhead')bulkhead(ctx,h,calm);
      else if(h.type==='clean')clean(ctx,h,calm,clear);
      else if(h.type==='pod')pod(ctx,h,calm);
      ctx.restore()
    }
    function buoy(ctx,h,calm,clear){
      const hot=h.lock?1:h.seen,color=hot>.05?'#ff6a5a':'#bfe4ff';
      if(!h.lock){
        ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(h.x,h.y);ctx.rotate(h.aim);const g=ctx.createRadialGradient(0,0,14,0,0,h.long);g.addColorStop(0,color+'b0');g.addColorStop(.7,color+'44');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.globalAlpha=(clear?.6:.85);ctx.beginPath();ctx.moveTo(8,0);ctx.arc(0,0,h.long,-h.half,h.half);ctx.closePath();ctx.fill();
        ctx.globalAlpha=.75;ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(Math.cos(h.half)*20,Math.sin(h.half)*20);ctx.lineTo(Math.cos(h.half)*h.long,Math.sin(h.half)*h.long);ctx.moveTo(Math.cos(h.half)*20,-Math.sin(h.half)*20);ctx.lineTo(Math.cos(h.half)*h.long,-Math.sin(h.half)*h.long);ctx.stroke();ctx.restore()
      }else{
        ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.lock.angle);ctx.setLineDash([12,9]);ctx.globalAlpha=.5+.5*(1-h.lock.time/.6);ctx.strokeStyle='#07040c';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(22,0);ctx.lineTo(1100,0);ctx.stroke();ctx.strokeStyle='#ff6a5a';ctx.lineWidth=2.4;ctx.stroke();ctx.restore()
      }
      ctx.translate(h.x,h.y);
      if(ready(art('defense'))){
        const a=h.lock?h.lock.angle:h.aim;
        ctx.save();if(!calm)ctx.rotate(a);
        piece(ctx,'defense',0,0,0,60,55);ctx.restore();
        pool(ctx,color,0,0,28,28,.74);
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(Math.cos(a)*5,Math.sin(a)*5,4.8,0,Math.PI*2);ctx.fill()
      }else{
      ctx.fillStyle='#06090d';ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3;ctx[i?'lineTo':'moveTo'](Math.cos(a)*22,Math.sin(a)*22)}ctx.closePath();ctx.fill();
      const g=ctx.createLinearGradient(-16,-18,14,18);g.addColorStop(0,'#dfe7e6');g.addColorStop(.5,'#8b9896');g.addColorStop(1,'#3b4647');ctx.fillStyle=g;ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3;ctx[i?'lineTo':'moveTo'](Math.cos(a)*18.5,Math.sin(a)*18.5)}ctx.closePath();ctx.fill();
      ctx.strokeStyle='#4a5655';ctx.lineWidth=2.4;for(const a of [1.2,2.4,3.9,5.1]){ctx.beginPath();ctx.moveTo(Math.cos(a)*18,Math.sin(a)*18);ctx.lineTo(Math.cos(a)*31,Math.sin(a)*31);ctx.stroke()}
      const a=h.lock?h.lock.angle:h.aim;ctx.fillStyle='#0b1013';ctx.beginPath();ctx.arc(Math.cos(a)*8,Math.sin(a)*8,8.5,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.arc(Math.cos(a)*9,Math.sin(a)*9,5,0,Math.PI*2);ctx.fill();
      }
      if(h.flash>0){ctx.globalAlpha=h.flash*4;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
      if(h.seen>.04&&!h.lock){ctx.lineWidth=6;ctx.strokeStyle='#07040caa';ctx.beginPath();ctx.arc(0,0,28,0,Math.PI*2);ctx.stroke();ctx.lineWidth=3.4;ctx.strokeStyle='#ff6a5a';ctx.beginPath();ctx.arc(0,0,28,-Math.PI/2,-Math.PI/2+Math.PI*2*h.seen);ctx.stroke()}
    }
    function bulkhead(ctx,h,calm){
      const w=h.wide,x=h.x-w/2,closing=h.shut>0&&h.shut<1;
      // The light in the wall shows the way through before the doors move.
      ctx.globalAlpha=1;for(const [y0,y1,edge] of [[-6,h.topEdge,1],[h.lowEdge,H+6,-1]]){
        if(shutter(ctx,h,edge))continue;
        const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#2a3338');g.addColorStop(.3,'#8a979a');g.addColorStop(.62,'#5a666a');g.addColorStop(1,'#1c2326');ctx.fillStyle='#04070a';ctx.fillRect(x-4,y0,w+8,y1-y0);ctx.fillStyle=g;ctx.fillRect(x,y0,w,y1-y0);
        ctx.fillStyle='#00000040';for(let y=edge>0?y1-70:y0+70;edge>0?y>0:y<H;y-=edge*62)ctx.fillRect(x+4,y,w-8,3);
        const lip=edge>0?y1-17:y0;ctx.save();ctx.beginPath();ctx.rect(x,lip,w,17);ctx.clip();ctx.fillStyle='#e8b53c';ctx.fillRect(x,lip,w,17);ctx.fillStyle='#15181a';for(let i=-2;i<6;i++){ctx.beginPath();ctx.moveTo(x+i*16,lip+17);ctx.lineTo(x+i*16+8,lip+17);ctx.lineTo(x+i*16+20,lip);ctx.lineTo(x+i*16+12,lip);ctx.closePath();ctx.fill()}ctx.restore()
      }
      const a=h.gapY-h.gap/2,b=h.gapY+h.gap/2,on=calm||Math.sin(h.phase*14)>-.2;
      if(h.shut<1){ctx.save();ctx.globalAlpha=on?.95:.45;ctx.lineCap='round';for(const [lw,c] of [[7,'#07040cb0'],[3,'#ff7a5a']]){ctx.lineWidth=lw;ctx.strokeStyle=c;for(const y of [a,b]){ctx.beginPath();ctx.moveTo(x-9,y);ctx.lineTo(x+w+9,y);ctx.stroke()}}ctx.setLineDash([5,9]);ctx.lineWidth=2;ctx.strokeStyle='#8ff4c8';ctx.beginPath();ctx.moveTo(h.x,a+10);ctx.lineTo(h.x,b-10);ctx.stroke();ctx.restore()}
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5a4a',h.x,h.topEdge-26,closing?34:22,on?.8:.25);spark(ctx,'#ff5a4a',h.x,h.lowEdge+26,closing?34:22,on?.8:.25)
    }
    function clean(ctx,h,calm,clear){
      const y0=h.half?H/2:0,mid=H/2,edge=h.half?H-4:4;
      if(h.warn>0){
        const u=1-h.warn/h.full;ctx.save();ctx.beginPath();ctx.rect(0,y0,W,H/2);ctx.clip();ctx.globalAlpha=(clear?.1:.14)+.13*u;ctx.strokeStyle='#d9b0ff';ctx.lineWidth=9;const slide=calm?0:h.phase*30%44;for(let x=-H;x<W+H;x+=44){ctx.beginPath();ctx.moveTo(x+slide,y0);ctx.lineTo(x+slide+H/2,y0+H/2);ctx.stroke()}ctx.restore();
        ctx.setLineDash([16,10]);ctx.globalAlpha=.95;ctx.strokeStyle='#07040c';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(0,mid);ctx.lineTo(W,mid);ctx.stroke();ctx.strokeStyle='#d9b0ff';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([])
      }else{
        const u=clamp(h.active/.16,0,1)*clamp((h.long-h.active)/.1+.2,0,1);ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(0,edge,0,mid);g.addColorStop(0,'#c58bff');g.addColorStop(.75,'#8f5cf0b0');g.addColorStop(1,'#6a3ad060');ctx.fillStyle=g;ctx.globalAlpha=u*(clear?.34:.5);ctx.fillRect(0,y0,W,H/2);ctx.restore();
        ctx.globalAlpha=u;ctx.strokeStyle='#f3e2ff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,mid);ctx.lineTo(W,mid);ctx.stroke()
      }
      // The tubes that do it, along the ceiling or the floor.
      ctx.globalAlpha=1;for(let i=0;i<6;i++){const x=80+i*160;
        piece(ctx,'lab',3,x,edge,130,32);
        if(h.warn<=0&&!clear)pool(ctx,'#bd81ff',x,edge,83,72,.75);
        ctx.fillStyle='#0a0d12';ctx.fillRect(x-58,edge-5,116,10);ctx.fillStyle=h.warn>0?(calm||Math.sin(h.phase*24+i*2)>-.5*(1-h.warn/h.full)?'#b98af0':'#4a3a66'):'#fbf2ff';ctx.fillRect(x-53,edge-2,106,4)}
    }
    function pod(ctx,h,calm){
      const swell=h.fuse>=0?1-h.fuse/h.full:0,r=h.r*(1+.34*swell+(calm?0:.05*Math.sin(h.phase*(3+20*swell))));ctx.translate(h.x,h.y);
      ctx.strokeStyle='#1b2a16';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-r);ctx.quadraticCurveTo(14,-r-22,4,-r-44);ctx.stroke();
      ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,swell>0?'#ff7a9a':'#a6ff5a',0,0,r*2.6,.5+.4*swell);ctx.restore();ctx.globalAlpha=1;
      if(piece(ctx,'defense',3,0,0,r*2.26,r*2.3)){
        if(h.fuse>=0){
          ctx.globalAlpha=.53+.33*swell;ctx.fillStyle='#ff3b64';
          ctx.beginPath();ctx.arc(0,0,r*(.56+.23*swell),0,Math.PI*2);ctx.fill();
          pool(ctx,'#ffd9c8',0,0,r*.83,r*.87,.93)
        }
      }else{
        const g=ctx.createRadialGradient(-r*.3,-r*.3,2,0,0,r*1.1);g.addColorStop(0,swell>0?'#ffe0d8':'#eaffb0');g.addColorStop(.5,swell>0?'#e0507a':'#6fbf3a');g.addColorStop(1,'#14260f');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,r,r*1.16,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#0a140a';ctx.lineWidth=2;ctx.stroke();
        ctx.strokeStyle='#12240e';ctx.lineWidth=1.6;for(const k of [-.55,0,.55]){ctx.beginPath();ctx.moveTo(0,-r*1.1);ctx.quadraticCurveTo(k*r*1.7,0,0,r*1.1);ctx.stroke()}
      }
      if(h.fuse>=0){ctx.lineWidth=5;ctx.strokeStyle='#07040c90';ctx.beginPath();ctx.arc(0,0,r+13,0,Math.PI*2);ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle='#ff7a9a';ctx.beginPath();ctx.arc(0,0,r+13,-Math.PI/2,-Math.PI/2+Math.PI*2*swell);ctx.stroke()}
    }
    return{prepare,far,glow,poison,guardian,lights(){},front,hazard,lampsOf,flicker,get ready(){return files.every(name=>ready(picture(name)))}}
  }

  const sounds={
    lamp(sfx,page){sfx.noise(.03,.03,5200,'highpass');sfx.noise(.04,.03,4600,'highpass',.2);sfx.noise(.05,.028,4200,'highpass',.55);sfx.filteredVoice(120,120,page?1.6:.9,'sawtooth',page?.012:.007,900,.6,.1)},
    paper(sfx){sfx.noise(.16,.035,2600,'bandpass');sfx.noise(.1,.022,3800,'bandpass',.11)},
    door(sfx){sfx.voice(74,34,.5,'sine',.13);sfx.noise(.2,.055,420,'lowpass');sfx.filteredVoice(210,130,.3,'sawtooth',.02,700,0,.02)},
    motor(sfx){sfx.filteredVoice(92,150,.9,'sawtooth',.02,620,0,.12)},
    tubes(sfx){sfx.filteredVoice(240,480,1.2,'sawtooth',.01,1800,0,.3)},
    burn(sfx){sfx.noise(.9,.026,3400,'bandpass');sfx.filteredVoice(120,116,1,'sawtooth',.026,1400,0,.05)},
    seen(sfx){sfx.voice(880,880,.07,'square',.02);sfx.voice(880,880,.07,'square',.02,.11)},
    rail(sfx){sfx.noise(.08,.035,2200,'bandpass');sfx.voice(620,170,.16,'triangle',.05)},
    pop(sfx){sfx.noise(.13,.045,900,'lowpass');sfx.voice(260,90,.18,'sine',.06)},
    stir(sfx){sfx.filteredVoice(48,72,2.6,'sawtooth',.05,300,0,.5);sfx.noise(2.2,.02,260,'lowpass',.2)},
    wither(sfx){for(let i=0;i<22;i++)sfx.noise(.05+.05*hash(i,1),.018+.014*hash(i,2),700+1800*hash(i,3),'bandpass',.1+i*.13+.08*hash(i,4))},
    // Somebody young, laughing and talking a long way behind an old speaker. No words can be made out.
    voice(sfx){sfx.noise(.2,.03,2400,'bandpass');sfx.noise(5,.006,3000,'bandpass',.1);let at=.35;for(let i=0;i<17;i++){const high=250+90*hash(i,1),long=.11+.13*hash(i,2);sfx.filteredVoice(high,high*(.84+.26*hash(i,3)),long,'triangle',.05,1250,at,.02);sfx.filteredVoice(high*2.02,high*1.8,long*.8,'sawtooth',.009,1900,at,.02);at+=long+.05+(i%5===4?.3:.05*hash(i,4))}},
    // Many small motors turning at once.
    turn(sfx){for(let i=0;i<14;i++){const at=.1+i*.035;sfx.voice(620+900*hash(i,52),420+500*hash(i,53),.05,'square',.007+.006*hash(i,54),at)}}
  };
  root.StarfighterVigil={TIME,WIDE,READ_X,ROOM_WIDE,PAGE_AT,SPEAKERS,pages,stage,waves,calls,create,sounds}
})(window);
