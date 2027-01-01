/* Starfighter · Silent Embassy. The story level between Long Vigil and Mission 8.
   A fleet that stopped when nobody gave it orders, and the woman it used to listen to.
   Words, pictures and sound live here. The rules live in game.js. */
(function(root){
  'use strict';
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value)),mix=(a,b,k)=>a+(b-a)*k;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  const TIME=Object.freeze({strings:47,court:108});
  const kira='KIRA  //  FLIGHT LOG',sen='DR. SEN  //  COALITION RESEARCH',taken='THE AMBASSADOR  //  TAKEN OVER',cockpit=[777,232],lab=[1005,212],bridge=[760,150];
  // Lines 42 to 49 of the script. Lines 50 to 63 are the film that follows, Keep Recording.
  const say=(id,name,art,at,line,on)=>({voice:'S.'+id,name,art,at,line,on});
  const calls=[
    say(42,sen,'sen',lab,'This is where the orders came from. It’s gone quiet.','quiet'),
    say(43,kira,'visor',cockpit,'There’s the chair from the wreck. Sen, somebody’s in it.','chair'),
    say(44,taken,'ambassador',bridge,'We come on behalf of everyone. We ask only that you let us bring you home.','chair'),
    say(45,sen,'sen',lab,'That’s the Ambassador.','named'),
    say(46,sen,'sen',lab,'None of the ships are listening to her. It’s finished with her.','named'),
    say(47,kira,'visor',cockpit,'Then why is it still shooting at me?','named'),
    say(48,sen,'sen',lab,'Nobody told it to stop.','named'),
    say(49,taken,'ambassador',bridge,'Thank you for your patience. Nobody is afraid anymore.','half')
  ];
  const labels={derelict:'DRIFTING CRUISER',reactor:'DYING REACTOR',guard:'HONOR GUARD MINES',swing:'LOOSE CABLE',spark:'SPARKS FROM CUT ENDS'};
  const none=[{texture:'steel',colors:['#05070b','#10151c','#222b35','#46525d','#8d9aa3'],square:46,spikes:0,spikeLength:0,rough:.6,speed:0,lift:0,top:-90,bottom:-90}];
  const stage={
    story:'embassy',id:116,name:'SILENT EMBASSY',sector:'DEEP IN THE SWARM',art:'assets/story/embassy/fleet.jpg',speaker:'sen',
    lanes:[.5,.4,.6],formation:[-60,38,-22,59],briefing:'No ships. No orders. One chair.',hazard:'none',hazardLabel:'THE LAST ORDER',
    sky:['#03060c','#0b1524','#22364e'],accent:'#ff9bd0',accent2:'#9fc8ff',silhouette:'#04070d',enemyStyle:'seed',scroll:1,
    zones:[
      {id:'fleet',name:'THE QUIET FLEET',note:'NO SHIPS. NO ORDERS. ONE CHAIR.',scene:'fleet',wild:['derelict','reactor','guard'],labels,night:'#02050d',layers:none},
      {id:'strings',name:'THE CUT STRINGS',note:'THE ORDERS USED TO COME THROUGH HERE.',scene:'strings',cut:true,wild:['swing','spark','reactor'],labels,night:'#02050d',layers:none},
      {id:'court',name:'THE EMPTY COURT',note:'THEY ARE ALL STILL FACING HER.',scene:'court',cut:true,night:'#02050d',layers:none}
    ]
  };
  // How wide each hull is drawn inside its own cell of hulls.webp.
  const HULLS=[202,190,190,295,359,287,288,292,293,298],CELL={w:384,h:256};
  // Where the chair sits in the big machine, and her recorder in the picture of the open one.
  const CHAIR=[-31,9],OPEN=627,RECORDER=[190.4,330],HOME=[794,270];

  function create({W,H,document=root.document}){
    const pictures=new Map(),dots=new Map(),TALL=H*1.05,files=['hulls.webp','machine.webp','seat.webp','open.webp'];
    const backups={
      'quiet-v323.webp':['fleet.jpg','rows.webp'],
      'loom-v323.webp':['strings.jpg','cables.webp'],
      'court-v323.webp':['court.jpg','court-lit.jpg']
    };
    function picture(name){let image=pictures.get(name);if(image)return image;image=new root.Image();
      if(backups[name])image.onerror=()=>{for(const path of backups[name])picture(path)};
      image.src='assets/story/embassy/'+name;pictures.set(name,image);return image}
    const ready=image=>image.complete&&image.naturalWidth>0;
    const prepare=()=>{
      for(const name of files)picture(name);
      for(const name of Object.keys(backups))picture(name);
      regalia();relics()
    };
    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      sprite=document.createElement('canvas');sprite.width=sprite.height=64;const b=sprite.getContext('2d');if(!b)return null;
      const g=b.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.4,color+'66');g.addColorStop(1,color+'00');b.fillStyle=g;b.fillRect(0,0,64,64);
      dots.set(color,sprite);return sprite
    }
    const spark=(ctx,color,x,y,r,alpha)=>{const s=dot(color);if(!s||alpha<=.004)return;ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(s,x-r,y-r,r*2,r*2)};
    const top=view=>view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04;
    function strip(ctx,image,x,y){const wide=image.naturalWidth/1.5;x=((-x)%wide+wide)%wide;for(let at=x-wide;at<W;at+=wide)if(at+wide>0)ctx.drawImage(image,at,y,wide,TALL)}

    // Transparent atlases are padded by two pixels at every cell boundary.
    const regalia=()=>picture('regalia-v323.webp'),relics=()=>picture('relics-v323.webp');
    function stamp(c,image,i,x,y,w,h,a=1){
      if(!ready(image))return false;
      const sw=image.naturalWidth/2,sh=image.naturalHeight/2,alpha=c.globalAlpha;
      c.globalAlpha=alpha*a;
      c.drawImage(image,i%2*sw+2,(i>>1)*sh+2,sw-4,sh-4,x-w/2,y-h/2,w,h);
      c.globalAlpha=alpha;return true
    }
    function light(c,color,x,y,w,h,amount){
      if(amount<=.005)return;
      c.save();c.translate(x,y);c.scale(1,h/w);c.globalCompositeOperation='lighter';
      spark(c,color,0,0,w,amount*c.globalAlpha);c.restore()
    }
    function dust(c,t,speed,color){
      c.save();c.fillStyle=color;
      for(let i=0;i<52;i++){
        const d=hash(i,2),p=hash(i,37),x=((p*(W+16)-t*speed*(.23+d))%(W+16)+W+16)%(W+16)-8;
        const y=H*hash(i,51)+4*Math.sin(t*.63+i);
        c.globalAlpha=.18+.24*d;c.fillRect(x,y,.8+d*1.35,.8+d)
      }
      c.restore()
    }
    // Near ships pass over the two edge lanes. The playfield stays open for the real husks.
    function convoy(view,t){
      const {ctx:c,story:s}=view,atlas=regalia(),o=s.order;
      if(!ready(atlas))return;
      for(let j=0;j<3;j++){
        const stride=[154,277,653][j],go=t*[14,28,51][j],n=Math.floor(go/stride);
        for(let i=n-1;i<=n+Math.ceil(W/stride)+1;i++){
          const id=i+43*j,x=(i+.5)*stride-go;
          if(x<-stride*.5||x>W+stride*.5)continue;
          const kind=+(hash(id,27)>.56),wide=(.58+hash(id,4)*.36)*stride*(kind?.77:1),high=wide*(kind?.54:.29);
          const y=[139,86,14][j]+hash(id,18)*22;
          const py=(i+j)%2?H-y:y;
          c.save();c.translate(x,py);c.rotate((hash(id,13)-.5)*.11);
          stamp(c,atlas,kind,0,0,wide,high,[.18,.34,.66][j]);
          if(o&&o.warn<=0){
            const on=1-Math.abs(x-o.x-90)/135;
            light(c,'#ff469d',-wide*.22,0,wide*.42,high*.57,.8*on)
          }
          c.restore()
        }
      }
    }
    function gallery(view,t,y){
      const {ctx:c}=view,atlas=regalia();
      if(!ready(atlas))return;
      // Two rails at different depths. All the actual cuttable lines draw above them.
      for(let j=0;j<2;j++){
        const pitch=j?422:295,go=t*(j?53:26),n=Math.floor(go/pitch);
        for(let i=n-1;i<n+W/pitch+1;i++){
          const x=(i+.5)*pitch-go,h=(j?195:154)*(.59+.37*hash(i,7));
          c.save();c.translate(x,j?H+38+y*.3:y-9);c.scale(1,j?-1:1);
          stamp(c,atlas,2,0,h*.36,pitch+4,h,j?.62:.52);c.restore()
        }
      }
    }
    function passage(view,first,y){
      const c=view.ctx,s=view.story,pic=picture(first?'quiet-v323.webp':'loom-v323.webp');
      if(!ready(pic))return false;
      const t=view.calm?0:Math.max(0,s.now-(first?0:TIME.strings)),u=clamp(t/(first?TIME.strings:TIME.court-TIME.strings),0,1);
      const w=TALL*pic.naturalWidth/pic.naturalHeight,x=-(w-W)*u;
      c.save();c.imageSmoothingQuality='low';c.drawImage(pic,x,y,w,TALL);
      if(!view.clear){
        if(first){
          light(c,'#ffb68d',x+w*.294,y+TALL*.149,101,18,.57+.14*Math.sin(t*1.4));convoy(view,t)
        }else{
          for(const p of [.18,.36,.55,.74])light(c,'#ab7cff',x+w*p,y+54,70,250,.15+.08*Math.cos(t+p*23));
          gallery(view,t,y)
        }
        dust(c,t,first?20:31,first?'#99d4ff':'#ffd7ac')
      }
      c.restore();return true
    }
    // Three ranks converge on the Ambassador. A gesture catches each prow in
    // succession, but cannot wake a single motor in the audience.
    function audience(view,y){
      const {ctx:c,story:s,calm,clear}=view,pic=picture('court-v323.webp');
      if(!ready(pic))return false;
      const t=calm?0:s.now,g=s.gesture,x=HOME[0]+(calm?0:clamp((300-view.heroX)/W,-.62,.28)*10),cy=y+TALL*.49;
      const opacity=s.wreck?.24:view.fight?.52:.79;
      c.save();c.imageSmoothingQuality='low';c.globalAlpha=opacity;
      c.drawImage(pic,x-1040*.801,y,1040,TALL);
      c.globalAlpha=1;
      if(!clear){
        const atlas=regalia(),wave=g?clamp(g.age*5,0,1)*clamp((g.long-g.age)*1.6,0,1):0;
        for(let row=0;row<4;row++){
          const far=[296,462,641,816][row],w=[47,77,118,155][row];
          for(let k=-4;k<=4;k++){
            const a=k*(.182-.016*row),dx=-Math.cos(a)*far,dy=Math.sin(a)*far*.88;
            const px=x+dx,py=cy+dy;
            if(py<-58||py>H+58)continue;
            const on=wave>0?wave*(calm?.52:Math.max(0,1-Math.abs(Math.hypot(dx,dy)-40-g.age*560)/142)):0;
            c.save();c.translate(px,py);c.rotate(Math.atan2(dy,dx));
            stamp(c,atlas,row%2,0,0,w,w*(row%2?.54:.29),(.25+row*.087)*opacity+.25*on);
            if(on>0)light(c,'#ff539f',-w*.26,0,w*.62,w*.33,.87*on);
            c.restore()
          }
        }
        c.save();c.translate(x,cy);c.rotate(t*.037);
        stamp(c,atlas,3,0,0,456,456,.43*opacity);c.restore();
        dust(c,t,8,'#fbe2ae')
      }
      if(g)light(c,'#ff4d98',x,cy,252,236,.32*Math.sin(Math.PI*clamp(g.age/g.long,0,1)));
      c.restore();return true
    }
    // A turned ship still has a keel. Project its cross section edge-on as the
    // original port and starboard faces trade places.
    function keel(c,width,height,yaw){
      const depth=Math.abs(Math.sin(yaw));
      if(depth<.04)return;
      c.save();c.globalAlpha*=depth;
      const r=width*depth*.5,h=height*.5;
      const metal=c.createLinearGradient(-r,0,r,0);
      for(const [u,tint] of [[0,'#090813'],[.16,'#4d4956'],[.26,'#d4baa0'],[.4,'#433545'],[.52,'#1e1a29'],[.87,'#100e19'],[1,'#936f59']])metal.addColorStop(u,tint);
      c.fillStyle=metal;c.beginPath();c.ellipse(0,0,r,h,0,0,Math.PI*2);c.fill();
      c.lineWidth=Math.max(.8,width*.04);
      for(let n=-3;n<=3;n++){
        const y=n*h*.22,side=r*Math.sqrt(1-y*y/(h*h));
        c.strokeStyle=n===0?'#ff8baa':'#100e19';c.beginPath();c.moveTo(-side,y);
        c.quadraticCurveTo(Math.cos(yaw)*r,y+h*.14,side,y);c.stroke()
      }
      c.restore()
    }
    function thread(c,s,a,b,bend,calm){
      const live=s.kind==='loaded',length=b-a;
      if(length<1)return;
      if(live){
        const end=s.side==='top'?b:a;
        c.save();c.translate(s.x,end);c.scale(1,s.side==='top'?1:-1);
        stamp(c,relics(),3,0,-5,18,23);
        light(c,'#ff50ab',0,-1,21,21,.87);c.restore();
        // One lit contact per remaining shot, following the actual pluck.
        for(let i=0;i<3;i++){
          const v=.5+(i-1)*Math.min(.15,14/length),x=s.x+4*bend*v*(1-v),y=a+v*length;
          c.fillStyle='#10091d';c.fillRect(x-6,y-4,12,8);
          c.fillStyle=i<s.hp?'#ffbce4':'#694463';c.fillRect(x-4,y-2,8,4)
        }
      }else if(s.shake>0){
        const strength=clamp(s.shake,0,1);
        light(c,'#87dfff',s.x+bend,(a+b)/2,calm?14:12+26*strength,length*.68,strength*.61)
      }
    }
    // Segments follow the same quadratic as the contact samples in game.js.
    function braid(c,x,y,mx,my,ex,ey,w){
      const kit=relics();if(!ready(kit))return;
      const count=12;let px=x,py=y;
      for(let i=1;i<=count;i++){
        const u=i/count,v=1-u,qx=v*v*x+2*v*u*mx+u*u*ex,qy=v*v*y+2*v*u*my+u*u*ey;
        const angle=Math.atan2(qy-py,qx-px);
        c.save();c.translate((px+qx)*.5,(py+qy)*.5);c.rotate(angle-Math.PI/2);
        stamp(c,kit,2,0,0,w,Math.hypot(qx-px,qy-py)+3);c.restore();px=qx;py=qy
      }
    }

    // ---- backgrounds -------------------------------------------------------
    function far(view,zone){
      if(!view.story)return false;const {ctx,story,calm}=view,y=top(view);ctx.save();ctx.fillStyle='#03060c';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      if(zone.scene==='court')court(view,y);
      else{
        const first=zone.scene==='fleet';
        if(!passage(view,first,y)&&pictures.has(first?'fleet.jpg':'strings.jpg')){
          const back=picture(first?'fleet.jpg':'strings.jpg'),front=picture(first?'rows.webp':'cables.webp'),since=first?story.now:story.now-TIME.strings,u=clamp(since/(first?TIME.strings:TIME.court-TIME.strings),0,1);
          if(ready(back))ctx.drawImage(back,-(back.naturalWidth/1.5-W)*u,y,back.naturalWidth/1.5,TALL);
          if(ready(front))strip(ctx,front,since*(first?25:46),y+(y+H*.025)*.8);
        }
        const o=story.order;if(o&&o.warn<=0){
          // The old order goes through the whole fleet, near and far.
          ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(o.x-26,0,o.x+250,0);g.addColorStop(0,'#ff5aa800');g.addColorStop(.1,'#ff5aa8');g.addColorStop(.28,'#b8387e80');g.addColorStop(1,'#5a1a4a00');ctx.fillStyle=g;ctx.globalAlpha=view.clear?.24:.4;ctx.fillRect(o.x-26,0,276,H);ctx.restore()
        }
      }
      if(story.fade>0){ctx.save();ctx.globalAlpha=clamp(story.fade,0,1);ctx.fillStyle='#010306';ctx.fillRect(0,0,W,H);ctx.restore()}
      ctx.restore();return true
    }
    function court(view,y){
      const {ctx,story,calm}=view;
      if(!audience(view,y)&&pictures.has('court.jpg')){
        const dark=picture('court.jpg'),lit=picture('court-lit.jpg'),wide=1040,x=-40+(calm?0:clamp((view.heroX-300)/W,-.3,.6)*-14);
        if(ready(dark))ctx.drawImage(dark,x,y,wide,TALL);
        // Every gesture sends its light out over the rows. Nobody answers it.
        const g=story.gesture;if(g&&ready(lit)){
          const r=calm?420:40+g.age*560,band=calm?900:230,a=clamp(g.age*5,0,1)*clamp((g.long-g.age)*1.6,0,1)*(view.clear?.55:.9);
          ctx.save();for(let i=0;i<5;i++){const k=i/5,outer=r+band*(1-k)*.5,inner=Math.max(0,r-band*(1-k)*.5);ctx.save();ctx.beginPath();ctx.arc(HOME[0],HOME[1]+(y+H*.025),outer,0,Math.PI*2);ctx.arc(HOME[0],HOME[1]+(y+H*.025),inner,0,Math.PI*2,true);ctx.clip();ctx.globalAlpha=a*.34;ctx.drawImage(lit,x,y,wide,TALL);ctx.restore()}ctx.restore()
        }
      }
      if(story.wreck){const d=smooth(story.age/4);ctx.globalAlpha=.42*d;ctx.fillStyle='#010409';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;swarm(view)}
    }
    // Far behind the wreck the rest of the swarm flies on, as if nothing had happened.
    function swarm({ctx,story,calm}){
      const u=story.age-1.2;if(!(u>0))return;ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<220;i++){
        const x=W+30+hash(i,2)*760-u*(150+50*hash(i,1)),y=54+hash(i,3)*150+hash(i,4)*40+(calm?0:Math.sin(story.now*1.3+i)*3);if(x>W+20||x<-20)continue;
        spark(ctx,'#ff5aa8',x,y,2.1+2.4*hash(i,6)+(i%23===0?2.6:0),.35+.5*hash(i,7))
      }
      ctx.restore()
    }

    // ---- dead ships --------------------------------------------------------
    function hull(ctx,kind,x,y,size,rot,lit=0,about=0,shade=0,flash=0){
      const image=picture('hulls.webp');if(!ready(image))return;const k=size/HULLS[kind],w=CELL.w*k,h=CELL.h*k;
      ctx.save();ctx.translate(x,y);ctx.rotate(rot);if(about){
        keel(ctx,size*.27,size*.47,Math.PI*about);ctx.scale(Math.cos(Math.PI*about)||.02,1)
      }
      if(!lit&&size>60)light(ctx,'#84cdff',0,0,size*.76,size*.5,.37);
      ctx.drawImage(image,kind*CELL.w,0,CELL.w,CELL.h,-w/2,-h/2,w,h);
      const a=clamp(lit+flash*3,0,1);if(a>.01){ctx.globalAlpha=a;ctx.drawImage(image,kind*CELL.w,CELL.h,CELL.w,CELL.h,-w/2,-h/2,w,h);ctx.globalCompositeOperation='lighter';spark(ctx,'#ff6ab4',-size*.36,0,size*.3,.65*lit)}
      ctx.restore()
    }
    function string(ctx,s,story,calm){
      const now=calm?0:story.now,live=s.kind==='loaded',a=s.y0,b=s.y1,swing=!calm&&s.shake>0?Math.sin(s.shake*46)*9*s.shake:0,mid=(a+b)/2,sway=calm?0:Math.sin(now*1.1+s.seed)*3;
      ctx.save();ctx.lineCap='round';
      for(const [wide,color,alpha] of [[live?6:4,'#05040a',.8],[live?3.2:1.7,live?'#7c5a92':'#8f9cc4',live?.95:.55],[1,live?'#f0c4e8':'#dfe8ff',live?.8:.35+.6*clamp(s.shake,0,1)]]){ctx.globalAlpha=alpha;ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(s.x,a);ctx.quadraticCurveTo(s.x+(swing+sway)*2,mid,s.x,b);ctx.stroke()}
      ctx.globalAlpha=1;thread(ctx,s,a,b,swing+sway,calm);
      if(live){
        // A little of the old light still runs along it. That is how to tell it from the others.
        ctx.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const u=calm?(i+.5)/3:((now*.42+i/3+s.seed)%1),v=s.side==='top'?u:1-u,y=mix(a,b,v),x=s.x+(swing+sway)*2*2*v*(1-v);spark(ctx,'#ff5aa8',x,y,13,.85);spark(ctx,'#ffd0ea',x,y,5,.9)}
        for(let i=0;i<3-s.hp;i++){const y=mix(a,b,.35+.22*i);spark(ctx,'#ffd0a0',s.x,y,16,calm?.56:.5+.4*Math.sin(now*30+i))}
      }
      ctx.restore()
    }
    function glow(view){
      const {ctx,story,calm}=view;ctx.save();
      for(const s of story.strings)string(ctx,s,story,calm);
      for(const h of story.husks){
        hull(ctx,h.kind,h.x,h.y,h.size,h.rot,h.lit,h.about,0,h.flash);
        if(h.hangs&&!h.falls){
          const tail=h.y+Math.sin(h.rot)*h.size*.30;
          light(ctx,'#ff74bb',h.x,tail,18,13,.84)
        }
        if(h.fuse>0&&h.state!=='dead'){
          const charge=1-h.fuse/h.full,r=h.big?30:17;
          light(ctx,'#ff58a2',h.x+Math.cos(h.aim)*h.size*.3,h.y+Math.sin(h.aim)*h.size*.3,r,r,.45+.55*charge)
        }
      }
      ctx.restore();
      if(story.zone===2)stageOf(view)
    }
    // She hangs in the middle of them, turned away, until Kira comes close.
    function stageOf({ctx,story,calm,heroY}){
      if(story.step==='arrive'){
        const image=picture('machine.webp');if(!ready(image))return;const u=smooth((story.age-1.7)/2.1),size=mix(196,257.5,smooth((story.age-.4)/4.4)),face=calm?(u<.5?-1:1):-Math.cos(Math.PI*u),lift=calm?0:Math.sin(story.now*.8)*5;
        ctx.save();ctx.translate(HOME[0]+14*face*(size/257.5),HOME[1]+14+lift);
        if(!calm)keel(ctx,size*.46,size*.78,Math.PI*u);
        ctx.scale(face,1);
        ctx.drawImage(image,0,0,470,470,-size/2,-size/2,size,size);const wake=smooth((story.age-2.6)/1.4);if(wake>0){ctx.globalAlpha=wake;ctx.drawImage(image,470,0,470,470,-size/2,-size/2,size,size);ctx.globalAlpha=1}
        if(face>.05){const k=size/257.5;ctx.translate(CHAIR[0]*k-14*k,CHAIR[1]*k-14*k);seated(ctx,k*76*mix(.7,1,wake),wake,story.now,calm)}
        ctx.restore()
      }
      if(story.wreck)opened(ctx,story,calm)
    }
    // The chair from the wreck, small, in the middle of all that metal.
    function seated(ctx,tall,wake,now,calm){
      const image=picture('seat.webp');if(!ready(image))return;const wide=tall*image.naturalWidth/image.naturalHeight,beat=calm?.6:.5+.5*Math.sin(now*2.6);
      ctx.save();ctx.fillStyle='#0a0208';ctx.globalAlpha=.8;ctx.beginPath();ctx.ellipse(0,0,tall*.4,tall*.5,0,0,Math.PI*2);ctx.fill();
      ctx.globalCompositeOperation='lighter';spark(ctx,'#ff3f9a',tall*.1,-tall*.05,tall*.72,(.3+.25*beat)*wake);ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=1;ctx.drawImage(image,-wide*.54,-tall*.52,wide,tall);ctx.restore()
    }
    function opened(ctx,story,calm){
      const image=picture('open.webp');if(!ready(image))return;const u=smooth(story.age/7),size=mix(258,520,u),now=calm?0:story.now,x=mix(story.wreck.x+14,690,u)+Math.sin(now*.31)*5,y=mix(story.wreck.y+14,284,u)+Math.sin(now*.44)*6,k=size/OPEN;
      ctx.save();ctx.translate(x,y);ctx.rotate(calm?0:Math.sin(now*.23)*.018);ctx.globalAlpha=clamp(story.age*1.6,0,1);ctx.drawImage(image,-size/2,-size/2,size,size);
      const cx=(249-OPEN/2)*k,cy=(300-OPEN/2)*k,seen=story.beam||0;
      if(seen>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.16*seen;const l=ctx.createRadialGradient(cx,cy,0,cx,cy,165*k);l.addColorStop(0,'#cfe0ff');l.addColorStop(.55,'#8fb0e080');l.addColorStop(1,'#8fb0e000');ctx.fillStyle=l;ctx.beginPath();ctx.arc(cx,cy,165*k,0,Math.PI*2);ctx.fill();ctx.restore()}
      // The recorder in her hand is still running.
      const blink=calm?1:(story.now%1.5)<.22?1:.16,rx=(RECORDER[0]-OPEN/2)*k,ry=(RECORDER[1]-OPEN/2)*k;ctx.globalCompositeOperation='lighter';const own=smooth((story.age-2)/2);spark(ctx,'#ff9a2e',rx,ry,34*k+10,.85*blink*own);spark(ctx,'#ffd9a0',rx,ry,6*k+3,blink*own);
      ctx.restore();story.seat=[x+cx,y+cy]
    }

    // ---- in front of the ships --------------------------------------------
    function aim(ctx,x,y,angle,long,u,calm,now){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.setLineDash([10,8]);ctx.lineDashOffset=calm?0:-now*70;ctx.globalAlpha=.3+.65*u;ctx.strokeStyle='#07040c';ctx.lineWidth=5.4;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(long,0);ctx.stroke();ctx.strokeStyle='#ff8fc4';ctx.lineWidth=2;ctx.stroke();ctx.restore()
    }
    function front(ctx,story,hero,{calm}){
      const now=story.now;
      for(const h of story.husks)if(h.fuse>0&&h.state!=='dead'){const u=1-h.fuse/h.full;for(const lean of h.fan||[0])aim(ctx,h.x+Math.cos(h.aim)*h.size*.3,h.y+Math.sin(h.aim)*h.size*.3,h.aim+lean,h.state==='ordered'?560:300,u,calm,now);
        ctx.save();ctx.lineWidth=5;ctx.strokeStyle='#07040c90';const r=Math.min(46,h.size*.34+8);ctx.beginPath();ctx.arc(h.x,h.y,r,0,Math.PI*2);ctx.stroke();ctx.lineWidth=2.6;ctx.strokeStyle='#ff8fc4';ctx.beginPath();ctx.arc(h.x,h.y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*u);ctx.stroke();ctx.restore()}
      const o=story.order;if(o){
        ctx.save();if(o.warn>0){const u=1-o.warn/o.full;ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(W,0,W-150*u-40,0);g.addColorStop(0,'#ff5aa8');g.addColorStop(1,'#ff5aa800');ctx.globalAlpha=.25+.5*u*(calm?1:.7+.3*Math.sin(now*14));ctx.fillStyle=g;ctx.fillRect(W-200,0,200,H)}
        else{ctx.globalAlpha=.85;for(const [wide,color] of [[7,'#07040c88'],[2.6,'#ffc4e2']]){ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();for(let y=0;y<=H;y+=18){const x=o.x+Math.sin(y*.05+(calm?0:now*9))*5;y?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}}
        ctx.restore()
      }
      if(story.wreck&&story.beam>0&&story.seat){
        // Kira's own light finds the chair.
        const x=hero.x+24,y=hero.y+1,[tx,ty]=story.seat,far=Math.hypot(tx-x,ty-y);if(tx>x+40){ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x,y);ctx.rotate(Math.atan2(ty-y,tx-x));const g=ctx.createLinearGradient(0,0,far+60,0);g.addColorStop(0,'#dcebff');g.addColorStop(.6,'#bcd6ff70');g.addColorStop(1,'#bcd6ff00');ctx.fillStyle=g;ctx.globalAlpha=.2*story.beam;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(far+60,-88);ctx.lineTo(far+60,88);ctx.lineTo(0,4);ctx.closePath();ctx.fill();ctx.restore()}
      }
      if(story.dark>0){ctx.save();ctx.globalAlpha=clamp(story.dark,0,1);ctx.fillStyle='#010306';ctx.fillRect(0,0,W,H);ctx.restore()}
    }
    // Nobody obeys her, so she drags them in front of her instead.
    function puppet(ctx,h,{calm,now,rearReady=false,clear=false}){
      const rear=h.side==='rear',active=h.active&&!h.dead,hot=active?clamp(1-h.cool/.35,0,1):0;
      const needsPod=active&&rear&&h.rearForceOnly,key=needsPod?(rearReady?'#78fff2':'#ffc363'):'#ff77c5';
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      if(active){
        const ex=W+30,ey=H*.42,mx=(ex+h.x)/2,my=Math.min(ey,h.y)-(rear?178:70)+(calm?0:8*Math.sin(now*2));
        const endX=h.x+16,endY=h.y-10;
        for(const [wide,color] of [[9,'#07040c'],[5.5,'#3a2c48'],[1.6,'#b98ac8']]){
          ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(ex,ey);
          ctx.quadraticCurveTo(mx,my,endX,endY);ctx.stroke()
        }
        if(!clear)for(let j=0;j<4;j++){
          const u=calm?(j+.5)/4:(now*.53+j*.25)%1,v=1-u;
          light(ctx,key,v*v*ex+2*u*v*mx+u*u*endX,v*v*ey+2*u*v*my+u*u*endY,11,10,.68)
        }
        light(ctx,key,h.x,h.y,76,55,.71)
      }
      ctx.globalAlpha=h.dead?.12:1;
      hull(ctx,rear?8:7,h.x,h.y,104,rear?Math.PI:0,active?.6+.4*hot:0,0,0,active?(h.hitFlash||0):0);
      if(hot>0)light(ctx,'#ffd4f7',h.x+(rear?32:-32),h.y,33,19,hot*.9);
      if(needsPod){
        // Amber and spread while recalling. Cyan and closed only after docking.
        ctx.save();ctx.translate(h.x,h.y);
        for(const sign of [-1,1])for(const [width,color] of [[6,'#080618'],[3,key]]){
          const y=sign*(rearReady?29:36);
          ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();
          ctx.moveTo(-11,y+sign*4);ctx.lineTo(0,y);ctx.lineTo(11,y+sign*4);ctx.stroke()
        }
        ctx.restore()
      }
      if(active){
        ctx.fillStyle='#06101beb';ctx.fillRect(h.x-30,h.y+44,60,5);
        ctx.fillStyle=h.color;ctx.fillRect(h.x-29,h.y+45,58*clamp(h.hp/h.max,0,1),3)
      }
      ctx.restore()
    }

    // ---- what the place can do --------------------------------------------
    function hazard(ctx,h,story,hero,{calm,clear}){
      const now=calm?0:story.now;ctx.save();
      if(h.type==='derelict'){
        hull(ctx,h.kind,h.x,h.y,h.size,h.rot,0,0,0,0);ctx.globalCompositeOperation='lighter';
        // Two failing lamps, so the rim of a dark hull can be read.
        for(const [a,r] of [[.5,.33],[2.7,.3],[4.6,.26]]){const x=h.x+Math.cos(a+h.rot)*h.size*r,y=h.y+Math.sin(a+h.rot)*h.size*r;spark(ctx,'#ffb060',x,y,13,calm||Math.sin(h.phase*7+a*9)>-.2?.8:.12)}
      }else if(h.type==='reactor'){
        const u=1-h.fuse/h.full,flick=calm?.7:.55+.45*Math.sin(h.phase*(5+u*26)),r=h.r;
        if(h.burst>0){const b=1-h.burst/.42;ctx.globalCompositeOperation='lighter';spark(ctx,'#8fe8ff',h.x,h.y,h.reach*1.25,.9*(1-b));ctx.globalAlpha=1-b;ctx.lineWidth=9*(1-b)+2;ctx.strokeStyle='#dffaff';ctx.beginPath();ctx.arc(h.x,h.y,h.reach*mix(.4,1,smooth(b*1.6)),0,Math.PI*2);ctx.stroke()}
        else{
          if(u>.35){ctx.setLineDash([12,9]);ctx.globalAlpha=.35+.6*u;ctx.lineWidth=5.4;ctx.strokeStyle='#07040c';ctx.beginPath();ctx.arc(h.x,h.y,h.reach,0,Math.PI*2);ctx.stroke();ctx.lineWidth=2.2;ctx.strokeStyle='#8fe8ff';ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=(clear?.05:.09)*u;ctx.fillStyle='#8fe8ff';ctx.fill()}
          ctx.globalAlpha=1;ctx.translate(h.x,h.y);ctx.rotate(calm?0:h.phase*.5);ctx.save();ctx.globalCompositeOperation='lighter';spark(ctx,'#5ad8ff',0,0,r*(2.5+u),.45+.5*flick*u);ctx.restore();
          if(stamp(ctx,relics(),0,0,0,r*2.5,r*2.5)){
            light(ctx,u>.7?'#ff4387':'#76faff',0,0,r*1.5,r*1.5,.34+.5*flick+clamp(h.flash*5,0,.6));
            if(u>.7){ctx.globalAlpha=.84;ctx.fillStyle='#ff6aa5';ctx.beginPath();ctx.arc(0,0,r*.33,0,Math.PI*2);ctx.fill()}
          }else{
            for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);const g=ctx.createLinearGradient(r*.5,-8,r*1.35,8);g.addColorStop(0,'#5c6b78');g.addColorStop(.5,'#2d3843');g.addColorStop(1,'#10171e');ctx.fillStyle='#05080c';ctx.fillRect(r*.45,-9,r*.95,18);ctx.fillStyle=g;ctx.fillRect(r*.5,-7,r*.82,14);ctx.fillStyle='#9fb4c4';ctx.fillRect(r*.5,-7,r*.82,1.6)}
            ctx.fillStyle='#05080c';ctx.beginPath();ctx.arc(0,0,r*.82,0,Math.PI*2);ctx.fill();const g=ctx.createRadialGradient(0,0,1,0,0,r*.72);g.addColorStop(0,'#ffffff');g.addColorStop(.35,u>.7?'#ffd0e8':'#a8f0ff');g.addColorStop(1,u>.7?'#c0307a':'#1c6a90');ctx.globalAlpha=.55+.45*flick;ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r*.7,0,Math.PI*2);ctx.fill();if(h.flash>0){ctx.globalAlpha=h.flash*5;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()}
          }
        }
      }else if(h.type==='guardmine'){
        const hot=h.fuse>=0?1-h.fuse/h.full:0,r=h.r;ctx.translate(h.x,h.y);if(hot>0){ctx.globalAlpha=.5+.5*hot;ctx.setLineDash([7,6]);ctx.lineWidth=4.6;ctx.strokeStyle='#07040c';ctx.beginPath();ctx.arc(0,0,h.reach,0,Math.PI*2);ctx.stroke();ctx.lineWidth=1.9;ctx.strokeStyle='#ff8fa8';ctx.stroke();ctx.setLineDash([])}
        ctx.globalAlpha=1;ctx.rotate(.4+h.seed);
        if(stamp(ctx,relics(),1,0,0,r*2.84,r*2.84)){
          light(ctx,'#ff3258',0,0,r*(1+hot),r*(1+hot),.54+.45*hot);
          ctx.restore();return
        }
        ctx.fillStyle='#05070b';ctx.beginPath();for(let i=0;i<16;i++){const a=i/16*Math.PI*2,q=i%2?r*.86:r*1.35;ctx[i?'lineTo':'moveTo'](Math.cos(a)*q,Math.sin(a)*q)}ctx.closePath();ctx.fill();
        const g=ctx.createRadialGradient(-r*.3,-r*.4,1,0,0,r);g.addColorStop(0,'#d8c48c');g.addColorStop(.5,'#7a683c');g.addColorStop(1,'#231d12');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r*.84,0,Math.PI*2);ctx.fill();ctx.fillStyle=hot>0?'#ffffff':'#ff5a7a';ctx.beginPath();ctx.arc(0,0,r*.28,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='lighter';spark(ctx,'#ff5a7a',0,0,r*(1.3+hot),.45+.5*hot)
      }else if(h.type==='swing'){
        const [ex,ey]=h.tip,mx=(h.x+ex)/2-(ex-h.x)*.16,my=(ey-20)/2+18;ctx.lineCap='round';
        for(const [wide,color] of [[31,'#05060a'],[26,'#1c1b28'],[17,'#383648'],[7,'#5d5a74']]){ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(h.x,-20);ctx.quadraticCurveTo(mx,my,ex,ey);ctx.stroke()}
        ctx.setLineDash([3,8]);ctx.lineCap='butt';ctx.lineWidth=25;ctx.strokeStyle='#08080e90';ctx.beginPath();ctx.moveTo(h.x,-20);ctx.quadraticCurveTo(mx,my,ex,ey);ctx.stroke();ctx.setLineDash([]);
        braid(ctx,h.x,-20,mx,my,ex,ey,27);
        const a=Math.atan2(ey-my,ex-mx);
        ctx.save();ctx.translate(ex,ey);ctx.rotate(a-Math.PI/2);
        stamp(ctx,relics(),3,0,-9,30,37);ctx.restore();
        ctx.lineCap='round';for(let i=0;i<7;i++){const b=a+(i-3)*.2,l=15+13*hash(i,4);ctx.lineWidth=2.4;ctx.strokeStyle='#8d7aa8';ctx.beginPath();ctx.moveTo(ex,ey);ctx.quadraticCurveTo(ex+Math.cos(b)*l*.6,ey+Math.sin(b)*l*.6,ex+Math.cos(b+.3*Math.sin(now*5+i))*l,ey+Math.sin(b+.3*Math.sin(now*5+i))*l);ctx.stroke()}
        ctx.globalCompositeOperation='lighter';spark(ctx,'#ff6ab4',ex,ey,30,.55+(calm?0:.3*Math.sin(now*17)));
        ctx.globalCompositeOperation='source-over';ctx.setLineDash([4,12]);ctx.globalAlpha=.5;ctx.lineWidth=2;ctx.strokeStyle='#ffb4d8';ctx.beginPath();ctx.arc(h.x,-20,h.long,Math.PI/2-h.wide,Math.PI/2+h.wide);ctx.stroke()
      }else if(h.type==='spark'){
        const up=h.side>0,y0=up?0:H,y1=up?h.long:H-h.long,dir=up?1:-1;ctx.lineCap='round';
        for(const [wide,color] of [[23,'#05060a'],[18,'#23212f'],[8,'#56536c']]){ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(h.x+6,y0-20*dir);ctx.lineTo(h.x,y0+34*dir);ctx.stroke()}
        ctx.save();ctx.translate(h.x,y0+17*dir);ctx.scale(1,dir);stamp(ctx,relics(),3,0,0,40,51);ctx.restore();
        if(h.warn>0){const u=1-h.warn/h.full;ctx.globalAlpha=.4+.55*u;ctx.setLineDash([11,8]);for(const [wide,color] of [[5.4,'#07040c'],[2,'#ffd27a']]){ctx.lineWidth=wide;ctx.strokeStyle=color;for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(h.x+s*h.wide,y0+42*dir);ctx.lineTo(h.x+s*h.wide,y1);ctx.stroke()}}ctx.setLineDash([]);ctx.globalCompositeOperation='lighter';spark(ctx,'#ffd27a',h.x,y0+40*dir,20+26*u,.6+(calm?0:.4*Math.sin(now*31)))}
        else if(h.active>0){ctx.globalCompositeOperation='lighter';spark(ctx,'#ffe2a0',h.x,y0+40*dir,64,.9);const step=calm?0:Math.floor(h.phase*24);
          for(let n=0;n<3;n++){ctx.globalAlpha=n?.75:1;ctx.lineWidth=n?2:4.4;ctx.strokeStyle=n?'#ffc45a':'#fff6dc';ctx.beginPath();ctx.moveTo(h.x,y0+38*dir);for(let i=1;i<=9;i++){const u=i/9;ctx.lineTo(h.x+(hash(i+n*20,step)-.5)*2*h.wide*(.35+.5*u),mix(y0+38*dir,y1,u))}ctx.stroke()}
          for(let i=0;i<16;i++){const u=(hash(i,8)+(calm?0:h.phase*1.7))%1;spark(ctx,'#ffd27a',h.x+(hash(i,9)-.5)*2*h.wide,mix(y0+40*dir,y1,u),4+4*hash(i,3),1-u*.6)}}
      }
      ctx.restore()
    }
    return{prepare,far,glow,lights(){},front,hazard,hull,seated,puppet,get ready(){return files.every(name=>ready(picture(name)))&&
      Object.keys(backups).every(key=>ready(picture(key))||backups[key].every(name=>ready(pictures.get(name)||{})))}}
  }

  // The silent strings are tuned to each other, so flying through them plays something.
  const NOTES=[293.66,349.23,440,392,523.25,440,587.33,523.25,698.46,587.33];
  const sounds={
    wake(sfx,big){sfx.filteredVoice(big?90:170,big?210:420,.5,'sawtooth',big?.045:.026,1400,0,.06);sfx.voice(720,720,.05,'square',.012,.12);sfx.voice(720,720,.05,'square',.012,.26)},
    answer(sfx,big){sfx.filteredVoice(big?260:420,big?70:120,.24,'sawtooth',big?.05:.034,1800,0,.004);sfx.noise(.09,.026,1500,'bandpass')},
    sleep(sfx,big){sfx.filteredVoice(big?200:330,big?40:70,.9,'triangle',big?.034:.018,900,0,.02)},
    broken(sfx){sfx.noise(.16,.05,1300,'bandpass');sfx.voice(210,70,.2,'triangle',.05);for(let i=0;i<5;i++)sfx.noise(.03,.018,2400+900*hash(i,3),'bandpass',.08+i*.07)},
    order(sfx){sfx.filteredVoice(55,82,2.1,'sawtooth',.05,420,0,.7);sfx.filteredVoice(110,165,1.9,'triangle',.034,900,.15,.6);sfx.noise(1.6,.016,500,'lowpass',.2)},
    front(sfx){sfx.filteredVoice(82,55,2.6,'sawtooth',.05,600,0,.05);sfx.noise(.6,.03,900,'bandpass')},
    pluck(sfx,n){const f=NOTES[n%NOTES.length];sfx.filteredVoice(f,f*.997,1.7,'triangle',.05,2600,0,.003);sfx.voice(f*2,f*1.995,.7,'sine',.013,0,.003);sfx.voice(f*3.01,f*3,.25,'sine',.006,0,.002)},
    twang(sfx){sfx.filteredVoice(98,92,1.3,'sawtooth',.05,900,0,.003);sfx.filteredVoice(103.8,97,1.3,'sawtooth',.04,900,0,.003)},
    snap(sfx){sfx.noise(.05,.06,3600,'highpass');sfx.filteredVoice(640,60,.5,'sawtooth',.045,1500,0,.002)},
    turn(sfx){sfx.filteredVoice(41,62,2.6,'sawtooth',.07,300,0,.4);sfx.filteredVoice(180,96,1.8,'sawtooth',.016,800,.3,.3);sfx.noise(2,.02,240,'lowpass',.1);for(let i=0;i<4;i++)sfx.noise(.05,.03,1500+600*hash(i,2),'bandpass',1.9+i*.13)},
    gesture(sfx){sfx.filteredVoice(147,220,.7,'triangle',.018,900,0,.18)},
    hum(sfx,near){sfx.filteredVoice(near?520:360,near?780:420,.18,'triangle',.02,1900,0,.02)},
    burst(sfx){sfx.noise(.34,.06,800,'lowpass');sfx.voice(150,38,.5,'sine',.1);sfx.filteredVoice(900,140,.3,'triangle',.03,2600)},
    spit(sfx){sfx.noise(.6,.034,3600,'bandpass');sfx.filteredVoice(130,120,.6,'sawtooth',.03,2200,0,.004)},
    pop(sfx){sfx.noise(.12,.045,1100,'bandpass');sfx.voice(300,90,.16,'sine',.05)},
    fall(sfx){sfx.noise(1.7,.034,300,'lowpass');for(let i=0;i<12;i++)sfx.noise(.06,.026*(1-i/14),900+1400*hash(i,6),'bandpass',.2+i*.16);sfx.filteredVoice(220,40,2.4,'triangle',.05,700,0,.02)},
    blink(sfx){sfx.voice(1180,1180,.035,'sine',.007)}
  };
  root.StarfighterEmbassy={TIME,HOME,CHAIR,HULLS,stage,calls,create,sounds}
})(window);
