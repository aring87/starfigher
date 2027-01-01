/* Starfighter · Kite Station. The story level between Mission 9 and Mission 10.
   Everything here is words, pictures and sound. The rules of the fight live in game.js. */
(function(root){
  'use strict';
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  // When each part begins, in seconds. The watch ends when Sen has the cable, not on a clock.
  const TIME=Object.freeze({lampOut:13.2,radio:21.5,shelter:33,garden:64.5,watch:71});
  // The greenhouse in screen units. The painted frame and the live glass share these numbers.
  const GLASS=Object.freeze({x:250,y:398,step:112,h:102,count:5}),POST=Object.freeze({x:540,y:303});
  const kira='KIRA  //  FLIGHT LOG',sen='DR. SEN  //  COALITION RESEARCH',cockpit=[777,232],lab=[1005,212];
  // Lines 93 to 99, 115 and 116 of the script.
  const say=(id,name,art,at,line,when)=>({voice:'K.'+id,name,art,at,line,...when});
  const calls=[
    say(93,kira,'visor',cockpit,'I’m home, Mara. Where are you?',{t:5.8}),
    say(94,kira,'visor',cockpit,'Her lamp’s still smoking. We only just missed her.',{t:26.4}),
    say(95,sen,'sen',lab,'Nobody has slept in these beds for years.',{t:39.5}),
    say(96,kira,'visor',cockpit,'No. She moved them all under the shield.',{t:52.6}),
    say(97,sen,'sen',lab,'Mara was real, Peregrine. The others were the recording.',{t:56.4}),
    say(115,kira,'visor',cockpit,'They died that first winter. And nobody told her.',{t:60.8}),
    say(116,sen,'sen',lab,'That cable still leads to her. Keep them off it for two minutes, and I can follow it.',{t:66.4}),
    say(98,kira,'visor',cockpit,'Sorry, Dad.',{on:'pane'}),
    say(99,sen,'sen',lab,'I’ve got her. One heartbeat, straight up.',{on:'traced'})
  ];
  // Things the headlights can find in the shelter, in the picture's own units.
  const finds=[
    {id:'dust',x:560,y:395,name:'THE SHELTER',note:'EVERY BLANKET IS PULLED UP. FIVE YEARS OF DUST.'},
    {id:'steps',x:800,y:478,name:'ONE PATH OF FOOTPRINTS',note:'BED TO BED, AND BACK TO THE RADIO.'},
    {id:'speaker',x:918,y:158,name:'AN OLD SPEAKER',note:'IT HAS A COALITION STAMP.'},
    {id:'straps',x:1690,y:392,name:'ONE BED IS DIFFERENT',note:'IT HAS STRAPS, AND A LAMP THAT STILL WORKS.'},
    {id:'boots',x:1800,y:440,name:'BOOT PRINTS',note:'FROM THE DOOR TO THIS BED. TO NO OTHER.'}
  ];
  const steel={texture:'steel',colors:['#05070b','#10151c','#222b35','#46525d','#8d9aa3'],square:46,spikes:7,rough:.6,speed:1.05,lift:22};
  const stage={
    story:'kite',id:113,name:'KITE STATION',sector:'HOME',art:'assets/story/kite/home-v326.webp',speaker:'visor',
    lanes:[.5,.4,.6],formation:[-60,38,-22,59],briefing:'One hour before dawn.',hazard:'none',hazardLabel:'DYING SHIELD',
    sky:['#050b1a','#0f2348','#2a3f6a'],accent:'#ffc98a',accent2:'#8fc8ff',silhouette:'#04070d',enemyStyle:'ghost',scroll:1,
    zones:[
      {id:'home',name:'HOME',note:'ONE LAMP IS LIT. IT IS HERS.',scene:'home',wild:['ladder','plating','squall'],labels:{plating:'LOOSE DISH PANELS',squall:'WIND BEFORE DAWN'},night:'#02050d',
        layers:[{...steel,top:-90,bottom:-90,spikes:0,spikeLength:0,speed:0,lift:0}]},
      {id:'radio',name:'THE RADIO ROOM',note:'HER CHAIR IS EMPTY.',scene:'radio',dark:.78,night:'#02040a',layers:[{...steel,top:16,bottom:20,spikeLength:20}]},
      {id:'shelter',name:'THE SHELTER',note:'LOOK WITH YOUR LIGHTS.',scene:'shelter',dark:.81,night:'#02040a',layers:[{...steel,top:14,bottom:16,spikeLength:16}]},
      {id:'garden',name:'DAD’S GREENHOUSE',note:'FIVE PANES. KEEP THEM WHOLE.',scene:'garden',wild:['plating','squall'],labels:{plating:'LOOSE DISH PANELS',squall:'WIND BEFORE DAWN'},night:'#02050d',glow:1.05,
        layers:[{...steel,top:-90,bottom:-90,spikes:0,spikeLength:0,speed:0,lift:0}]}
    ]
  };
  // How the watch builds. `until` is how much of the cable Sen has followed.
  const acts=[
    {until:.17,rest:[5.6,6.6],bag:['pull','line','pull']},
    {until:.42,rest:[5,6.2],bag:['pull2','dive','ring','pull','dive']},
    {until:.68,rest:[4.8,5.9],bag:['climber','pull','dive2','pull2','line']},
    {until:.9,rest:[4.4,5.4],bag:['pull3','dive2','climber','pull2','ring']},
    {until:1.01,rest:[4.2,5],bag:['last','pull','dive']}
  ];

  function create({W,H,document=root.document}){
    const pictures=new Map(),dots=new Map(),TALL=H*1.05;
    function picture(name){
      let image=pictures.get(name);if(image)return image;
      image=new root.Image();pictures.set(name,image);
      if(name.endsWith('-v326.webp')){
        const id=name.split('-')[0];
        image.onerror=()=>{
          if(['home','radio','shelter','garden'].includes(id))picture(id+'.jpg');
          if(id==='home')picture('lamp.webp');
          if(id==='garden'||id==='nursery'){picture('sky.webp');picture('garden.jpg')}
        }
      }
      image.src='assets/story/kite/'+name;return image
    }
    const ready=image=>!!image?.complete&&image.naturalWidth>0;
    // All landmarks use panorama coordinates. Keep the original paintings and
    // their search positions available if a replacement fails to decode.
    const art=id=>id+'-v326.webp';
    const fresh=id=>ready(picture(art(id)))&&(id!=='garden'||ready(picture(art('nursery'))));
    const plate=id=>fresh(id)?picture(art(id)):pictures.get(id+'.jpg');
    const prepare=()=>{
      for(const id of ['home','radio','shelter','garden','nursery','ascent'])picture(art(id))
    };
    const tracks={steps:[800,519],speaker:[934,151],straps:[1741,399],boots:[1622,490]};
    const frosted=finds.map(f=>tracks[f.id]?{...f,x:tracks[f.id][0],y:tracks[f.id][1]}:f);
    const clues=()=>fresh('shelter')?frosted:finds;
    function hardware(c,i,x,y,w,h){
      c.drawImage(picture(art('nursery')),i%2*270,(i>>1)*288,270,288,x-w/2,y-h/2,w,h)
    }
    // Near snow travels across the wind. The dust indoors hangs in the beam.
    function air(view,inside,fall=0){
      if(view.clear||view.calm)return;
      const c=view.ctx,t=view.story.now;
      c.save();c.fillStyle=inside?'#fff1d6':'#d3edff';
      for(let i=0;i<(inside?41:62);i++){
        const depth=.18+.82*hash(i,9),speed=inside?3:29;
        const x=(hash(i,1)*(W+64)+t*depth*speed)%(W+64)-32;
        const y=(hash(i,2)*(H+72)+t*speed*depth*.48+fall*(.8+depth*.4))%(H+72)-36;
        c.globalAlpha=depth*(.28+.18*Math.sin(t*1.2+17*i));
        c.fillRect(x,y,depth*(inside?1.9:3.6),depth*1.7)
      }
      c.restore()
    }
    function lastWindow(view,x,y){
      const c=view.ctx,s=view.story;
      c.save();c.translate(x+1014,y+335);
      // Recess each strip behind the sloped mullions of the station.
      c.transform(1,-.018,-.2,1,0,0);
      const light=c.createLinearGradient(0,0,0,31);
      for(const [p,v] of [[0,'#fd9c3b'],[.32,'#fff7b8'],[.74,'#ff9d39'],[1,'#783324']])light.addColorStop(p,v);
      for(let i=0;i<5;i++){
        const left=i*21;c.globalAlpha=s.lamp*(i===2?.97:.72);
        c.fillStyle=light;c.fillRect(left,0,18,30);
        c.fillStyle='#231419';c.fillRect(left,14,18,1.6);
        c.fillRect(left+4,24,2+i,7);c.fillRect(left+11,27,6,4)
      }
      c.globalCompositeOperation='lighter';
      spark(c,'#ff9e43',48,13,108,.52*s.lamp);
      c.scale(1,.13);spark(c,'#ffbf74',56,120,148,.4*s.lamp);c.restore()
    }
    // Bevels and glazing share GLASS with the divers, HUD and collision code.
    function greenhouse(view,down){
      const c=view.ctx,s=view.story,{x,y,step,h,count}=GLASS,right=x+step*count;
      c.save();c.translate(0,down);c.imageSmoothingEnabled=true;
      const beam=(x0,y0,x1,y1,n)=>{
        c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);
        for(const [w,color] of [[n+2,'#060913'],[n,'#415167'],[n*.42,'#92a5af'],[1,'#dff4ff']]){
          c.strokeStyle=color;c.lineWidth=w;c.stroke()
        }
      };
      const bed=c.createLinearGradient(0,y-63,0,y+h);
      bed.addColorStop(0,'#131c28');bed.addColorStop(.58,'#192c29');bed.addColorStop(1,'#060d15');
      c.fillStyle='#050817b8';c.fillRect(x-18,y+h-5,step*count+37,19);
      c.fillStyle=bed;c.fillRect(x,y,step*count,h+6);
      // Offset rear frame and receding rafters under a single ridge.
      const ridge=y-62;
      c.fillStyle='#0b172aa6';c.beginPath();c.moveTo(x,y);c.lineTo(x+26,ridge);c.lineTo(right-26,ridge);c.lineTo(right,y);c.closePath();c.fill();
      beam(x+26,ridge,right-26,ridge,4);
      const roof=c.createLinearGradient(0,ridge,0,y);
      roof.addColorStop(0,'#e5eaff36');roof.addColorStop(.4,'#305f8866');roof.addColorStop(1,'#0a1129cc');
      for(let i=0;i<count;i++){
        const left=x+i*step,back=left+26-52*i/count;
        c.fillStyle=roof;c.beginPath();c.moveTo(left,y);c.lineTo(back,ridge);c.lineTo(back+step-52/count,ridge);c.lineTo(left+step,y);c.closePath();c.fill();
        c.fillStyle='#8197ba30';c.beginPath();c.moveTo(back+39,ridge);c.lineTo(back+61,ridge);c.lineTo(left+30,y);c.lineTo(left+14,y);c.closePath();c.fill()
      }
      for(let i=0;i<=count*2;i++)beam(x+i*step/2,y,x+26+i*(step-52/count)/2,ridge,i%2?1.5:4);
      beam(x+13,y-31,right-13,y-31,2);
      c.save();c.beginPath();c.rect(x,y,step*count,h);c.clip();
      for(let i=0;i<count;i++){
        const center=x+(i+.5)*step;
        c.save();c.translate(center,y+h);if(i===1||i===4)c.scale(-1,1);
        if(ready(picture(art('nursery')))){
          c.globalAlpha=.38;hardware(c,1-i%2,-14,-54,131,104);
          c.globalAlpha=.86;hardware(c,i%2,0,-44,122,94+8*hash(i))
        }
        c.restore()
      }
      c.fillStyle='#051331';c.globalAlpha=.39-.21*s.dawn;c.fillRect(x,y,step*count,h);c.restore();
      for(const row of [y,y+h])beam(x-6,row,right+6,row,7);
      for(let i=0;i<=count;i++){
        const u=x+i*step;beam(u,y,u,y+h,6);
        for(const v of [y+3,y+h-3]){
          c.fillStyle='#2a3446';c.fillRect(u-5,v-5,10,10);c.fillStyle='#becbdd';c.fillRect(u-2,v-2,3,3)
        }
      }
      beam(POST.x,POST.y,POST.x,ridge,4);
      if(ready(picture(art('nursery'))))hardware(c,3,POST.x,POST.y,31,31);
      c.restore()
    }
    function fracture(view,x,y,w,h,i,age){
      if(view.calm||view.clear||age<0||age>.88)return;
      const c=view.ctx;c.save();c.translate(x+w*.5,y+h*.47);
      for(let j=0;j<16;j++){
        const a=hash(j,i+10)*Math.PI*2,v=40+105*hash(j,i+3),len=3+hash(j,i+24)*8;
        c.save();c.translate(Math.cos(a)*(21+age*v),Math.sin(a)*(16+age*v)+age*age*132);
        c.rotate(a+age*(5+hash(j)*8));c.scale(.16+.84*Math.abs(Math.cos(a+age*12)),1);
        c.globalAlpha=.86*(1-smooth(age/.88));c.fillStyle=j%2?'#bbe2ff':'#eafaff';
        c.beginPath();c.moveTo(-3,0);c.lineTo(0,-len);c.lineTo(3,3);c.closePath();c.fill();c.restore()
      }
      c.restore()
    }
    function weather(view,down){
      const c=view.ctx,s=view.story;
      if(down>0&&fresh('ascent')){
        const sky=picture(art('ascent')),high=W*sky.naturalHeight/sky.naturalWidth;
        // Reach orbit with the lift, keeping the horizon below the roof.
        c.save();c.imageSmoothingEnabled=true;
        c.globalAlpha=smooth(down/170);c.drawImage(sky,0,-high+Math.min(high,down),W,high);c.restore()
      }
    }
    function sunrise(view,down){
      const c=view.ctx,f=view.story.dawn;
      if(!f||down>H)return;
      c.save();c.translate(0,down);c.globalCompositeOperation='lighter';
      const sky=c.createLinearGradient(0,10,0,383);
      for(const [at,col] of [[0,'#27416500'],[.54,'#99466566'],[.69,'#ff875bab'],[.82,'#ff87473b'],[1,'#cb594500']])sky.addColorStop(at,col);
      c.globalAlpha=.76*f;c.fillStyle=sky;c.fillRect(0,0,W,383);
      c.translate(357,271);c.scale(1.75,.53);
      spark(c,'#ff8540',0,0,159,.66*f);spark(c,'#ffbf78',0,0,64,.7*f*f);
      c.scale(1,.22);spark(c,'#ffecc1',0,0,88,.69*f*f);c.restore()
    }

    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      sprite=document.createElement('canvas');sprite.width=sprite.height=64;const b=sprite.getContext('2d');if(!b)return null;
      const g=b.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.4,color+'66');g.addColorStop(1,color+'00');b.fillStyle=g;b.fillRect(0,0,64,64);
      dots.set(color,sprite);return sprite
    }
    const spark=(ctx,color,x,y,r,alpha)=>{const s=dot(color);if(!s||alpha<=.004)return;ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(s,x-r,y-r,r*2,r*2)};
    // One wide painting, moved by the story instead of by the engine's speed.
    const place=view=>({y:view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04});
    const spanOf=name=>({'home.jpg':1417,'radio.jpg':1417,'shelter.jpg':2000})[name];
    const panOf=(view,id)=>(spanOf(id+'.jpg')-W)*clamp(view.story.pans[id]||0,0,1);
    function panorama(view,id,tint){
      const image=plate(id),{ctx}=view;
      ctx.fillStyle='#050a16';ctx.fillRect(0,0,W,H);if(!ready(image))return;
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,-panOf(view,id),place(view).y,spanOf(id+'.jpg'),TALL);
      if(tint){ctx.save();ctx.globalCompositeOperation='multiply';const wash=ctx.createLinearGradient(0,0,0,H);tint.forEach((c,i)=>wash.addColorStop(i/(tint.length-1),c));ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);ctx.restore()}
    }
    function far(view,zone){
      if(!view.story)return false;
      if(zone.scene==='home')panorama(view,'home',['#8899ce','#7e8ec5','#8f98b7']);
      else if(zone.scene==='radio')panorama(view,'radio');
      else if(zone.scene==='shelter')panorama(view,'shelter');
      else if(zone.scene==='garden')garden(view);
      else return false;
      if(zone.scene!=='garden')air(view,zone.scene!=='home');
      return true
    }
    // Dawn only lights the sky, so it is cut to the shape of the roofs in front of it.
    let dawnSprite=null;
    function dawnLight(){
      if(dawnSprite)return dawnSprite;const sky=picture('sky.webp');if(!ready(sky))return null;
      const c=document.createElement('canvas');c.width=W/2;c.height=H/2;const b=c.getContext('2d');if(!b)return null;
      b.scale(.5,.5);b.save();b.translate(250,366);b.scale(1.5,1);
      const g=b.createRadialGradient(0,0,8,0,0,330);g.addColorStop(0,'#ffc890');g.addColorStop(.16,'#ff9a6ad0');g.addColorStop(.45,'#b0608070');g.addColorStop(1,'#40407000');b.fillStyle=g;b.fillRect(-W,-H,W*2,H*2);b.restore();
      b.globalCompositeOperation='destination-in';b.drawImage(sky,0,0,W,H);return dawnSprite=c
    }
    // The sky the cable goes up into, once the ship starts to climb.
    function garden(view){
      const {ctx,story}=view,image=plate('garden'),down=story.climb;
      const sky=ctx.createLinearGradient(0,down-H*3.2,0,down);sky.addColorStop(0,'#02030a');sky.addColorStop(.55,'#071027');sky.addColorStop(1,'#10284f');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      weather(view,down);
      if(down>0){
        // Stars rush past as she climbs. The nearer ones move faster and leave longer streaks.
        ctx.strokeStyle='#dfeaff';ctx.lineCap='round';
        for(let i=0;i<190;i++){
          const deep=.35+.65*hash(i,5),y=((hash(i,2)*H*1.3+down*deep)%(H*1.3))-H*.15,x=hash(i,1)*W;if(y>down+20)continue;
          ctx.globalAlpha=(.25+.7*hash(i,3))*clamp((down-y)/220,0,1);ctx.lineWidth=.8+1.7*hash(i,4)*deep;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-(view.calm?0:story.rush*.05*deep)-.1);ctx.stroke()
        }
        ctx.globalAlpha=1;
        // The last of the weather, left behind.
        for(let i=0;i<14;i++){const y=down*1.25-H*(.35+1.1*hash(i,11)),x=hash(i,12)*W,wide=150+190*hash(i,13);if(y>-90&&y<H+90){ctx.save();ctx.translate(x,y);ctx.scale(wide/60,.7);spark(ctx,i%3?'#7c86b8':'#c08aa8',0,0,60,.2);ctx.restore()}}
        ctx.globalAlpha=1
      }
      if(ready(image)&&down<H){
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,down,W,H);
        if(down>0){
          const melt=ctx.createLinearGradient(0,down-64,0,down+123);
          melt.addColorStop(0,'#42336100');melt.addColorStop(.34,'#544573');melt.addColorStop(1,'#2f356300');
          ctx.fillStyle=melt;ctx.fillRect(0,down-64,W,187)
        }
      }
      // The first gray, then the first gold, behind the mountains.
      if(fresh('garden')){
        sunrise(view,down);
        if(down<H){
          ctx.save();ctx.fillStyle='#071325';ctx.globalAlpha=(view.clear?.4:.18)*(1-story.dawn*.4);ctx.fillRect(0,down,W,H);ctx.restore();
          greenhouse(view,down);air(view,false,down)
        }
      }
      const dawn=story.dawn,light=!fresh('garden')&&ready(image)&&dawn>0&&dawnLight();if(light){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.8*dawn;ctx.drawImage(light,0,down,W,H);ctx.restore()}
      for(let i=0;i<GLASS.count;i++)pane(view,i,down,false)
    }
    // Stable fracture faces. No gameplay randomness is consumed while drawing.
    const stars=Array.from({length:GLASS.count},(_,i)=>{
      const u=.41+.18*hash(i,71),v=.42+.13*hash(i,72);
      return Array.from({length:24},(_,k)=>{
        const a=(k+hash(i,k)*.57)*Math.PI/12,r=.24+.22*hash(k,i+37);
        return [clamp(u+Math.cos(a)*r,.03,.97),clamp(v+Math.sin(a)*r,.03,.97)]
      })
    });
    function pane(view,i,down,lit){
      const {ctx,story}=view,x=GLASS.x+i*GLASS.step+4,y=GLASS.y+down+4,w=GLASS.step-8,h=GLASS.h-8,broken=story.panes[i]>0,risk=story.risk[i]||0;
      ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
      if(!broken){
        if(!lit){
          // A single reflection crosses all five panes as the craft flies past.
          // The clipped light disappears with broken glass, leaving the cracks clear.
          const offset=view.calm?0:((view.heroX??W*.5)-W*.5)*.32;
          const center=GLASS.x+GLASS.step*2.3+offset;
          const sheen=ctx.createLinearGradient(center-115,y,center+115,y+85);
          sheen.addColorStop(0,'#a7e6ff00');
          sheen.addColorStop(.38,'#a7e6ff10');
          sheen.addColorStop(.48,'#caf4ff45');
          sheen.addColorStop(.51,'#eafaff6a');
          sheen.addColorStop(.54,'#9fccf322');
          sheen.addColorStop(1,'#a7e6ff00');
          ctx.fillStyle=sheen;ctx.fillRect(x,y,w,h);
          const rim=ctx.createLinearGradient(0,y,0,y+h);
          rim.addColorStop(0,'#06142c87');rim.addColorStop(.22,'#06142c00');
          rim.addColorStop(.9,'#e8c69500');rim.addColorStop(1,'#e8c69542');
          ctx.fillStyle=rim;ctx.fillRect(x,y,w,h);
          ctx.fillStyle='#9fc4ea1c';ctx.fillRect(x,y,w,h);
          ctx.fillStyle='#e4f2ff26';for(const [a,b] of [[.08,.17],[.3,.05]]){ctx.beginPath();ctx.moveTo(x+w*(a+.42),y);ctx.lineTo(x+w*(a+.42+b),y);ctx.lineTo(x+w*(a+b),y+h);ctx.lineTo(x+w*a,y+h);ctx.closePath();ctx.fill()}
        }else{
          ctx.strokeStyle='#cfe6ff';ctx.lineWidth=1;ctx.globalAlpha=.3;ctx.strokeRect(x+1,y+1,w-2,h-2);
          if(risk>.02){ // cracks run ahead of the break
            ctx.lineWidth=1.2;ctx.strokeStyle='#ffe4ec';ctx.globalAlpha=.35+.6*risk;const cx=x+w*.5,cy=y+h*.42;
            for(let k=0;k<9;k++){const a=k/9*Math.PI*2+hash(i,k)*.5,long=risk*w*(.34+.4*hash(k,i+3));ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a+.12)*long*.5,cy+Math.sin(a+.12)*long*.5);ctx.lineTo(cx+Math.cos(a)*long,cy+Math.sin(a)*long);ctx.stroke()}
          }
        }
      }else{
        const at=([u,v])=>[x+u*w,y+v*h],shape=()=>{ctx.beginPath();stars[i].forEach((p,k)=>ctx[k?'lineTo':'moveTo'](...at(p)));ctx.closePath()};
        if(!lit){
          ctx.fillStyle='#9fc4ea20';ctx.beginPath();ctx.rect(x,y,w,h);stars[i].forEach((p,k)=>ctx[k?'lineTo':'moveTo'](...at(p)));ctx.closePath();ctx.fill('evenodd');
          ctx.fillStyle='#01030880';shape();ctx.fill()
        }else{
          const flash=clamp(1-(story.now-story.panes[i])/.7,0,1);
          ctx.strokeStyle='#081524';ctx.globalAlpha=.88;ctx.lineWidth=3;shape();ctx.stroke();
          ctx.strokeStyle='#d0f2ff';ctx.lineWidth=1.05+flash;ctx.globalAlpha=.8;ctx.stroke();
          stars[i].forEach((p,k)=>{
            const [a,b]=at(p),[u,v]=at(stars[i][(k+1)%24]);
            const dx=a-x-w*.5,dy=b-y-h*.5,m=a+dx*.48,n=b+dy*.48;
            ctx.globalAlpha=.12+.33*hash(i+31,k);
            ctx.fillStyle='#b9dfff';ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,v);
            ctx.lineTo(m,n);ctx.closePath();ctx.fill();
            if(k%2)return;
            ctx.globalAlpha=.55;ctx.lineWidth=.84;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(m,n);
            ctx.lineTo(a+dx*2.5+dy*.22,b+dy*2.5);ctx.stroke();
            if(k%4===0){ctx.beginPath();ctx.moveTo(m,n);ctx.lineTo(m+dx*.44-dy*.53,n+dy*.52+dx*.4);ctx.stroke()}
          });
          if(flash>0){ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffd7e4';ctx.globalAlpha=flash*.5;ctx.fillRect(x,y,w,h)}
        }
      }
      ctx.restore();
      if(lit&&broken)fracture(view,x,y,w,h,i,story.now-story.panes[i]);
      if(lit&&!broken&&risk>.02){
        // Keep the warning visible without relying on blinking or color.
        ctx.save();ctx.lineWidth=2.5;ctx.strokeStyle=risk>.68?'#ff6c80':'#ffbf79';
        ctx.globalAlpha=.7+.3*risk;ctx.strokeRect(x+1,y+1,w-2,h-2);
        ctx.fillStyle='#0b0d19';ctx.fillRect(x+5,y+h-11,w-10,7);
        ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x+7,y+h-9,(w-14)*clamp(risk,0,1),3);
        ctx.restore()
      }
    }
    // Where the upright part of the cable is at one height. Whatever pulls it bends it.
    function cableX(story,y,calm=false){
      let x=POST.x+(1-clamp(y/POST.y,0,1))*(calm?14:14+7*Math.sin(story.now*.55));
      for(const p of story.pulls)x+=p.side*p.power*24*Math.exp(-Math.pow((y-p.y)/62,2));
      if(!calm&&story.whip>0)x+=story.whip*19*Math.sin(y*.045+story.now*38);
      return x
    }
    const ROOF=[[112,446],[150,484],[214,470],[247,396],[330,352],[440,326],[POST.x,POST.y]];
    function roofAt(u){const n=ROOF.length-1,i=Math.min(n-1,Math.floor(u*n)),f=u*n-i,p=k=>ROOF[clamp(k,0,n)],q=(a,b,c,d)=>.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f);return[q(p(i-1)[0],p(i)[0],p(i+1)[0],p(i+2)[0]),q(p(i-1)[1],p(i)[1],p(i+1)[1],p(i+2)[1])]}
    function cable(view){
      const {ctx,story}=view,left=story.panes.filter(v=>!v).length,down=story.climb;
      ctx.save();ctx.translate(0,down);ctx.lineCap=ctx.lineJoin='round';
      const strain=story.pulls.reduce((v,p)=>Math.max(v,p.power),0);
      const run=(offset,phase)=>{ctx.beginPath();for(let i=0;i<=36;i++){const [x,y]=roofAt(i/36);ctx.lineTo(x+Math.sin(i*.9+phase)*offset,y+Math.cos(i*.9+phase)*offset)}for(let y=POST.y-8;y>=-24-down;y-=down?26:9)ctx.lineTo(cableX(story,y,view.calm)+Math.sin(y*.09+phase)*offset,y)};
      ctx.strokeStyle='#05030a';ctx.globalAlpha=.8;ctx.lineWidth=4+left*1.1;run(0,0);ctx.stroke();
      // Five strands, one for every pane still whole. Each break takes one.
      for(let i=0;i<Math.max(1,left);i++){ctx.strokeStyle=['#8c6fb4','#6d5a96','#a886c8','#59507c','#c39ad6'][i];ctx.globalAlpha=.95;ctx.lineWidth=1.5;run(.5+left*.42,i*Math.PI*2/Math.max(1,left));ctx.stroke()}
      ctx.globalCompositeOperation='lighter';
      for(const p of story.pulls){
        const x=cableX(story,p.y,view.calm);
        spark(ctx,'#ff4358',x,p.y,34,.7*p.power);
        ctx.globalAlpha=.94;ctx.strokeStyle='#ffb0ad';ctx.lineWidth=1.9;
        ctx.beginPath();ctx.arc(x,p.y,6+4*strain,0,Math.PI*2);ctx.stroke()
      }
      const point=u=>u<.42?roofAt(u/.42):(y=>[cableX(story,y,view.calm),y])(POST.y-(u-.42)/.58*(POST.y+30+down));
      for(let i=0;i<5;i++){const u=view.calm?i/5+.1:(story.now*.11+i/5)%1,[x,y]=point(u);spark(ctx,'#ff8fd0',x,y,10,.75*Math.sin(u*Math.PI))}
      if(!view.clear){
        const u=view.calm?.26:story.now*.19%1;
        ctx.strokeStyle=strain>.25?'#ff8791':'#8aeaff';ctx.lineWidth=2;
        for(let j=0;j<9;j++){
          const b=u-.009*j;if(b<.009)break;
          ctx.globalAlpha=(.83-j*.075)*Math.sin(b*Math.PI);ctx.beginPath();
          ctx.moveTo(...point(b-.009));ctx.lineTo(...point(b));ctx.stroke()
        }
      }
      // Her heartbeat, all the way up.
      if(story.surge>=0){const u=story.surge;for(let k=0;k<9;k++){const v=u-k*.02;if(v<=0||v>=1)continue;const [x,y]=point(v);spark(ctx,k?'#ffb0d8':'#fff0f6',x,y,34-k*2.6,.95-k*.09)}}
      ctx.restore()
    }
    // Drawn over the dark: only things that shine by themselves, or that the headlights catch.
    function glow(view,{lit}){
      const {ctx,story}=view,zone=view.stage.zones[view.zone],still=view.calm,edge=view.edge;if(!zone)return;
      const each=(id,paint)=>{const now=zone.id===id,before=view.stage.zones[view.zone-1]?.id===id&&edge>-150;if(!now&&!before)return;ctx.save();ctx.beginPath();if(now)ctx.rect(edge>-150?Math.max(0,edge):0,0,W,H);else ctx.rect(0,0,Math.max(0,edge),H);ctx.clip();paint();ctx.restore()};
      each('home',()=>{
        const x=-panOf(view,'home'),y=place(view).y,k=TALL/561;
        if(fresh('home')){
          if(story.lamp>.01)lastWindow(view,x,y)
        }else if(ready(pictures.get('lamp.webp'))&&story.lamp>.01){
          const image=picture('lamp.webp');
          ctx.globalAlpha=story.lamp;ctx.drawImage(image,x,y,1417,TALL);ctx.globalCompositeOperation='lighter';
          spark(ctx,'#ffb050',x+1054*k,y+346*k,150,.34*story.lamp);spark(ctx,'#ffd9a0',x+1054*k,y+372*k,70,.2*story.lamp)
        }
        ctx.globalCompositeOperation='source-over';if(story.lamp<.6&&story.now>TIME.lampOut)smoke(ctx,x+1080*k,y+322*k,story.now-TIME.lampOut,still,.5)
      });
      each('radio',()=>{
        const x=-panOf(view,'radio'),y=place(view).y,k=TALL/561;
        const updated=fresh('radio');
        smoke(ctx,x+(updated?1324:1262*k),y+(updated?164:118*k),6+story.now%9,still,.95);
        if(updated){
          smoke(ctx,x+1108,y+392,story.now,still,.58);
          ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x+348,y+67);ctx.scale(.18,1);
          spark(ctx,'#ff6acb',0,0,78,.43);ctx.restore()
        }
        ctx.globalCompositeOperation='lighter';spark(ctx,'#ff7ac8',x+343*k,y+67*k,still?15:15+3*Math.sin(story.now*2.1),.85)
      });
      each('shelter',()=>{
        const x=-panOf(view,'shelter'),y=place(view).y,lamp=story.look.lamp,talk=story.look.speaker;ctx.globalCompositeOperation='lighter';
        const lx=x+lamp[0],ly=y+lamp[1],g=ctx.createRadialGradient(lx,ly,4,lx,ly+70,190);g.addColorStop(0,'#fff6dc70');g.addColorStop(.5,'#ffe9bd22');g.addColorStop(1,'#ffe9bd00');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(lx-22,ly);ctx.lineTo(lx+22,ly);ctx.lineTo(lx+138,ly+206);ctx.lineTo(lx-138,ly+206);ctx.closePath();ctx.fill();spark(ctx,'#fff3d2',lx,ly,46,.95);
        if(story.speaker>0){const sx=x+talk[0],sy=y+talk[1];if(story.words&&story.speaker>.5&&sx>90&&sx<W-90){ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.9;ctx.font='600 11px Oxanium, sans-serif';ctx.textAlign='center';const wide=ctx.measureText(story.words).width+18;ctx.fillStyle='#050811d0';ctx.fillRect(sx-wide/2,sy+34,wide,19);ctx.fillStyle='#ffd9b0';ctx.fillText(story.words,sx,sy+48);ctx.restore()}spark(ctx,'#ff5a4a',sx+31,sy-14,7,.9);ctx.strokeStyle='#ffd9b0';ctx.lineWidth=1.2;for(let i=0;i<3;i++){const u=still?(i+1)/4:(story.now*.55+i/3)%1;ctx.globalAlpha=.4*(1-u)*story.speaker;ctx.beginPath();ctx.arc(sx,sy,26+u*58,-.75,.75);ctx.stroke();ctx.beginPath();ctx.arc(sx,sy,26+u*58,Math.PI-.75,Math.PI+.75);ctx.stroke()}}
      });
      each('garden',()=>{
        for(let i=0;i<GLASS.count;i++){ctx.save();const seen=clamp(.32+lit(GLASS.x+(i+.5)*GLASS.step,GLASS.y+50)*.9,0,1);ctx.globalAlpha=seen;pane(view,i,story.climb,true);ctx.restore()}
        if(story.defense){
          story.panes.forEach((broken,i)=>{
            if(broken)return;
            const x=GLASS.x+(i+.5)*GLASS.step,y=GLASS.y+story.climb+15;
            ctx.fillStyle='#1b1817';ctx.fillRect(x-23,y-5,46,10);
            ctx.fillStyle=story.risk[i]>.4?'#ff9085':'#fff7ce';ctx.fillRect(x-19,y-1,38,4);
            spark(ctx,'#ffae4c',x,y+9,50,.7)
          });
          if(story.phase==='flight'){
            const y=story.defense.hookY;
            ctx.beginPath();ctx.rect(0,y,W,H);ctx.clip()
          }
        }
        cable(view)
      })
    }
    function smoke(ctx,x,y,age,still,power){
      ctx.save();ctx.lineCap='round';ctx.strokeStyle='#cfd8e6';
      for(let s=0;s<2;s++){ctx.beginPath();for(let i=0;i<=16;i++){const u=i/16;if(u*70>age*22)break;ctx.lineTo(x+s*4+Math.sin(u*7+(still?0:age*1.5)+s*2)*(2+u*11),y-u*70)}ctx.globalAlpha=power*(s?.13:.2);ctx.lineWidth=s?7:3;ctx.stroke()}
      ctx.restore()
    }
    // Places in the dark that have light of their own.
    function lights(view,add){
      const zone=view.stage.zones[view.zone],{story}=view;
      if(zone?.id==='shelter'){const x=-panOf(view,'shelter')+story.look.lamp[0],y=place(view).y+story.look.lamp[1];add(x,y+20,120,.8);add(x,y+130,170,.95);add(x,y+165,230,.6)}
      if(zone?.id==='garden'&&!story.climb){for(let i=0;i<5;i++)add(GLASS.x+(i+.5)*GLASS.step,GLASS.y+58,104,.34+.4*(story.risk[i]||0));add(130,424,90,.35)}
    }
    // Five panes and how far Sen has come. Always in the same corner as the other story dials.
    function panel(ctx,story,still){
      const left=121,y=H-19,bad=story.pulls.some(p=>p.power>.2),color=bad?'#ff8aa6':'#ffc98a';
      ctx.save();ctx.fillStyle='#050811c4';ctx.fillRect(left-8,y-11,280,22);ctx.fillStyle=color;ctx.fillRect(left-8,y-11,2,22);
      ctx.textBaseline='middle';ctx.textAlign='left';ctx.font='700 10px Oxanium, sans-serif';ctx.fillText('GLASS',left,y+1);
      story.panes.forEach((v,i)=>{const x=left+39+i*14,risk=story.risk[i]||0;if(v){ctx.strokeStyle='#6d7a92';ctx.lineWidth=1.2;ctx.strokeRect(x+.5,y-6,10,12);ctx.beginPath();ctx.moveTo(x+1,y+4);ctx.lineTo(x+5,y-1);ctx.lineTo(x+7,y+2);ctx.lineTo(x+10,y-4);ctx.stroke()}
        else{ctx.fillStyle=risk>.02&&(still||Math.sin(story.now*14)>0)?'#ff8aa6':'#cfe6ff';ctx.fillRect(x,y-6,11,13);ctx.fillStyle='#ffffff88';ctx.fillRect(x+2,y-4,2,8)}});
      ctx.fillStyle=color;ctx.fillText(bad?'PULLED':story.defense?'RIGGING':'TRACING',left+117,y+1);
      ctx.fillStyle='#2b2438';ctx.fillRect(left+168,y-4,66,8);ctx.fillStyle=bad?'#ff8aa6':'#ffd9a8';ctx.fillRect(left+168,y-4,66*clamp(story.trace,0,1),8);
      ctx.textAlign='right';ctx.fillText(Math.floor(clamp(story.trace,0,1)*100)+'%',left+268,y+1);ctx.restore()
    }
    // Two posts of the old relay shield. What is left of the shield climbs between them.
    function ladder(ctx,h,still){
      const x0=h.x-h.half,x1=h.x+h.half,top=h.top;ctx.save();ctx.lineCap='round';
      const detailed=fresh('nursery');
      for(const [x,s] of [[x0,1],[x1,-1]]){
        if(detailed){
          ctx.save();ctx.imageSmoothingEnabled=true;ctx.translate(x,top);ctx.scale(s,1);
          ctx.fillStyle='#060c18';ctx.fillRect(-8,4,16,H-top);ctx.globalAlpha=.82;
          hardware(ctx,2,0,(H-top)*.5,Math.min(78,(H-top)*.28),H-top+36);
          ctx.restore();continue
        }
        ctx.strokeStyle='#0a0f18';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(x-s*7,H+8);ctx.lineTo(x,top);ctx.stroke();
        ctx.strokeStyle='#5f7186';ctx.lineWidth=1.5;for(const o of [-4,4]){ctx.beginPath();ctx.moveTo(x-s*7+o,H+8);ctx.lineTo(x+o*.7,top);ctx.stroke()}
        ctx.strokeStyle='#3d4a5c';ctx.lineWidth=1.1;for(let y=top+12;y<H;y+=22){const k=(y-top)/(H-top)*-7*s;ctx.beginPath();ctx.moveTo(x+k-4,y);ctx.lineTo(x+k+4,y+11);ctx.lineTo(x+k-4,y+22);ctx.stroke()}
        ctx.fillStyle='#8496a8';for(let i=0;i<3;i++)ctx.fillRect(x-8+i*1.4,top-5-i*6,16-i*2.8,3.4)
      }
      const y=h.arc;ctx.globalCompositeOperation='lighter';
      if(h.arming>0){
        ctx.globalAlpha=.7*h.arming;ctx.strokeStyle='#b9f4ff';ctx.lineWidth=2;ctx.beginPath();
        for(const x of [x0+22,x1-22])for(let j=0;j<3;j++){
          const y=H-66-j*15;ctx.moveTo(x-6,y);ctx.lineTo(x,y-6);ctx.lineTo(x+6,y)
        }
        ctx.stroke()
      }
      if(h.arming>0)for(const x of [x0,x1])spark(ctx,'#8fe4ff',x,H-46,20+16*h.arming,.4+.6*h.arming*(still?.8:.5+.5*Math.sin(h.phase*31)));
      if(y!==null){
        const seed=still?3:Math.floor(h.phase*22);
        // The white center follows the actual bow of the electrical arc.
        ctx.globalAlpha=.9;ctx.lineWidth=2;ctx.strokeStyle='#f2ffff';ctx.beginPath();
        for(let i=0;i<=24;i++){const u=i/24;ctx.lineTo(x0+(x1-x0)*u,y-16*Math.sin(u*Math.PI))}
        ctx.stroke();
        for(const [wide,color,alpha,rough] of [[13,'#2f9dff',.28,1],[5,'#7fdcff',.6,1],[2,'#f4fdff',1,1],[1,'#b8f0ff',.7,2.1]]){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(let i=0;i<=22;i++){const u=i/22,x=x0+(x1-x0)*u;ctx.lineTo(x,y-Math.sin(u*Math.PI)*16+(hash(i,seed)-.5)*17*rough*Math.sin(u*Math.PI))}ctx.stroke()}
        spark(ctx,'#bff2ff',x0,y,26,.9);spark(ctx,'#bff2ff',x1,y,26,.9)
      }
      ctx.restore()
    }
    return{prepare,far,glow,lights,panel,ladder,cableX,panOf,place,clues,get ready(){return ['home','radio','shelter','garden'].every(id=>ready(plate(id)))}}
  }

  // The old speaker plays the same ten seconds of people for ever. It is built from the
  // game's own sound maker, thin and boxy, and every pass is exactly like the last one.
  function speaker(sfx,from,to,gain){
    const LOOP=10,laugh=6.2;if(gain<=.01)return;
    for(let n=Math.ceil(from/.31);n*.31<to;n++){const k=n%Math.round(LOOP/.31);sfx.noise(.36,.0065*gain*(.5+hash(k,1)),380+520*hash(k,2),'bandpass',Math.max(0,n*.31-from));if(hash(k,3)>.55)sfx.filteredVoice(120+70*hash(k,4),105+60*hash(k,5),.26,'sawtooth',.006*gain,700+500*hash(k,6),Math.max(0,n*.31-from),.05)}
    const at=Math.floor(to/LOOP)*LOOP+laugh;if(at>from&&at<=to)for(let i=0;i<6;i++){const f=[610,700,660,720,640,560][i];sfx.filteredVoice(f,f*.84,.1,'triangle',.03*gain*(1-i*.09),2100,i*.135,.012);sfx.filteredVoice(f*2.02,f*1.7,.08,'sine',.012*gain*(1-i*.09),2600,i*.135,.01);sfx.noise(.05,.006*gain,1900,'bandpass',i*.135+.06)}
  }
  const sounds={
    lampOut(sfx){sfx.voice(1450,900,.05,'square',.012);sfx.noise(.05,.02,3200,'bandpass',.03);sfx.voice(120,60,.5,'sine',.03,.05)},
    pane(sfx){sfx.noise(.09,.075,5200,'highpass');for(let i=0;i<11;i++){const f=2100+3900*hash(i,7);sfx.voice(f,f*.985,.16+.3*hash(i,8),'sine',.017*(1-i*.05),i*.028+.05*hash(i,9),.002)}sfx.noise(.42,.022,6400,'highpass',.08)},
    grip(sfx){sfx.noise(.05,.04,1500,'bandpass');sfx.filteredVoice(190,260,.32,'sawtooth',.02,900,.03,.03)},
    strain(sfx,power){sfx.filteredVoice(130+130*power,150+170*power,.26,'sawtooth',.011+.014*power,650+700*power,0,.06)},
    snap(sfx){sfx.noise(.06,.07,2300,'bandpass');sfx.voice(880,140,.28,'triangle',.04)},
    beat(sfx){sfx.voice(72,46,.2,'sine',.15);sfx.voice(66,42,.24,'sine',.11,.24)},
    click(sfx){sfx.voice(1900,700,.022,'square',.03);sfx.noise(.02,.035,2600,'bandpass',.012)}
  };
  root.StarfighterKite={TIME,GLASS,POST,stage,calls,finds,acts,create,speaker,sounds}
})(window);
