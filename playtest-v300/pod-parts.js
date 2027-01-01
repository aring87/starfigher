/* The five pods of the new gear system, their extras and what each one does.
 * Like the guns, they never save anything themselves. The game
 * still flies the pod in and out; this file adds what makes each one special. */
(function(root,factory){
  'use strict';const api=factory(typeof module==='object'&&module.exports?require('./gun-parts.js'):root.StarfighterGunParts);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterPodParts=api;
})(typeof window==='object'?window:null,function(shared){
  'use strict';
  const{pinkShot,tiers}=shared,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const parts=shared.catalogue('pod',[
    {id:'force',name:'FORCE POD',does:'Blocks pink shots. Throw it ahead or keep it close.',extras:[
      {id:'big',text:'Bigger, so it blocks more.'},
      {id:'shoot',text:'It shoots straight ahead while it is out.'},
      {id:'twin',text:'A second, small pod guards your other side.'}],
      gold:{id:'store',text:'Every eighth shot it blocks, it fires one huge shot.'}},
    {id:'saw',name:'SAW POD',does:'Spinning blades cut everything they touch.',extras:[
      {id:'long',text:'Longer blades that reach further.'},
      {id:'grind',text:'The blades cut up pink shots too.'},
      {id:'roll',text:'Throw it, and it flies across the screen and back.'}],
      gold:{id:'loose',text:'Each enemy it cuts down sends a blade at the next one.'}},
    {id:'jaw',name:'JAW POD',does:'Throw it to hunt enemies. Soon it comes home to rest.',extras:[
      {id:'shoot',text:'It shoots while it hunts.'},
      {id:'fast',text:'It hunts twice as fast.'},
      {id:'eat',text:'It snaps up pink shots around it.'}],
      gold:{id:'pups',text:'Two small jaws hunt beside it.'}},
    {id:'mirror',name:'MIRROR POD',does:'Pink shots it blocks fly back.',extras:[
      {id:'chase',text:'Shots it sends back chase enemies.'},
      {id:'fan',text:'Each shot it sends back becomes three.'},
      {id:'big',text:'A bigger mirror that catches more.'}],
      gold:{id:'flip',text:'Throw it or call it back: nearby pink shots turn around.'}},
    {id:'bell',name:'BELL POD',does:'Call it back and it rings. The ring wipes out pink shots.',extras:[
      {id:'throw',text:'Throwing it rings too.'},
      {id:'hurt',text:'The ring hurts enemies too.'},
      {id:'wide',text:'The ring is twice as wide.'}],
      gold:{id:'save',text:'When it glows gold, it rings by itself to save you.'}}
  ]);

  const STORE=8,SAVE_REST=5,FLIP_REACH=240;
  // The Jaw hunts for six seconds at most. A full hunt needs eight seconds of rest, a short one less.
  const HUNT=6,JAW_REST=8;
  function create(host,item){
    const kind=item.pod,has=id=>item.extras.includes(id)||!!tiers[item.tier].gold&&parts.of(kind).gold.id===id;
    const big=(kind==='force'||kind==='mirror')&&has('big'),blades=kind==='saw'?has('long')?25:19:0;
    const radius=kind==='mirror'?big?20:15:big?18:13;
    let last='docked',since=9,face=0,fire=0,beat=0,stored=0,rest=0,swing=0,roll=0,energy=1,shake=0;
    let rings=[],loose=[];const cutting=new Map(),pups=kind==='jaw'&&has('pups')?[-1,1].map(side=>({side,x:host.player().x,y:host.player().y,face:0,beat:0})):[];
    const pod=()=>host.player().pod,side=()=>pod().mode==='docked'&&pod().dockSide==='rear'?-1:1;
    const shot=more=>host.shots().push({vy:0,r:3.4,charge:0,critical:false,pierce:0,gunPart:'pod',...more});
    const prey=(x,y)=>host.near(x,y,2000).filter(h=>h.zone!=='debris'&&h.x>0&&h.x<host.width-6);
    const strong=h=>h.zone==='core'||h.zone==='armor';

    // Pink shots become the player's, going back the way they came.
    function sendBack(b){
      b.dead=true;const speed=Math.hypot(b.vx,b.vy),a=speed>20?Math.atan2(-b.vy,-b.vx):0;
      for(const turn of has('fan')?[-.26,0,.26]:[0])shot({x:b.x,y:b.y,vx:Math.cos(a+turn)*430,vy:Math.sin(a+turn)*430,r:4.4,d:has('fan')?1.2:2.4,forceColor:'#a9c4ff',...(has('chase')?{homingPlayer:3.4,gunLife:2.4}:{})})
    }
    function store(x,y){
      if(!has('store')||++stored<STORE)return;stored=0;const p=pod(),dir=side();
      shot({x:p.x+dir*24,y:p.y,vx:dir*560,r:19,d:9,charge:1,pierce:99,forceColor:'#ffd166'});host.shake(5);host.sound('huge')
    }
    // The game already removed this shot when it touched the pod.
    function blocked(b){if(kind==='mirror')sendBack(b);else if(kind==='force')store()}
    // A ring only grows to full size when the pod had a second to swing.
    function ring(x,y,size=1,r=8){rings.push({x,y,r,max:(has('wide')?360:180)*size,seen:new Set()});swing=1;host.sound('ring')}
    function flip(p){rings.push({x:p.x,y:p.y,r:8,max:FLIP_REACH,look:true});for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-p.x,b.y-p.y)<FLIP_REACH)sendBack(b)}
    function changed(p,before){
      const size=clamp(since,.3,1);
      if(p.mode==='deployed'){roll=1;if(kind==='bell'&&has('throw'))ring(p.x,p.y,size)}
      if(p.mode==='returning'&&before==='deployed'&&kind==='bell')ring(p.x,p.y,size);
      if(kind==='mirror'&&has('flip')&&(p.mode==='deployed'||p.mode==='returning'&&before==='deployed'))flip(p)
    }
    function chase(o,target,speed,stop,dt){
      const dx=target.x-o.x,dy=target.y-o.y,d=Math.hypot(dx,dy)||1,step=clamp(d-stop,0,speed*dt);
      o.x+=dx/d*step;o.y+=dy/d*step;o.face=Math.atan2(dy,dx);return d-stop<8
    }
    // Only while the pod is out. True means this file flew it; false leaves it to the game.
    function move(dt){
      const p=pod(),me=host.player();
      if(kind==='saw'&&has('roll')){
        if(last!=='deployed')roll=1;
        if(roll>0){p.x+=540*dt;p.y+=(me.y-p.y)*Math.min(1,dt*1.5);if(p.x>=host.width-46)roll=-1}
        else{const d=Math.hypot(me.x-p.x,me.y-p.y);p.x+=(me.x-p.x)/d*540*dt;p.y+=(me.y-p.y)/d*540*dt;if(d<90){p.mode='returning';p.latchPending=true}}
        return true
      }
      if(kind!=='jaw')return false;
      const h=prey(p.x,p.y)[0];if(!h){face*=.9;return false}
      const bot={x:p.x,y:p.y},close=chase(bot,h,has('fast')?560:270,h.r+12,dt);p.x=bot.x;p.y=bot.y;face=bot.face;
      if(close&&(beat-=dt)<=0){beat=.3;host.hurt(h,strong(h)?1.5:2.2);swing=1;host.sparks(h.x,h.y,'#ffab61',5,110);host.sound('bite')}
      if(has('shoot')&&(fire-=dt)<=0){fire=.32;shot({x:p.x+Math.cos(face)*26,y:p.y+Math.sin(face)*26,vx:Math.cos(face)*520,vy:Math.sin(face)*520,d:.55,forceColor:'#ffab61'})}
      return true
    }
    function update(dt){
      const p=pod(),me=host.player();if(!p.owned)return;
      since+=dt;if(p.mode!==last){changed(p,last);last=p.mode;since=0}
      swing=Math.max(0,swing-dt*2.2);
      for(const s of host.shots())if(s.gunPart==='pod'&&s.gunLife!==undefined&&(s.gunLife-=dt)<=0)s.dead=true;
      if(kind==='force'){
        if(has('shoot')&&p.mode==='deployed'&&(fire-=dt)<=0){fire=.4;shot({x:p.x+20,y:p.y,vx:600,d:.8,forceColor:'#8ff6ff'})}
        if(has('twin')){const g=guard();for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-g.x,b.y-g.y)<b.r+12){b.dead=true;host.sparks(b.x,b.y,'#8ff6ff',5,90);host.sound('block');store()}}
      }
      if(kind==='saw'){
        if((beat-=dt)<=0){
          beat=.1;let bit=false;const rolling=has('roll')&&p.mode==='deployed'?2.6:1; // It passes by quickly, so each touch counts for more.
          for(const h of host.near(p.x,p.y,blades)){host.hurt(h,(strong(h)?.42:1.1)*rolling);bit=true;host.sparks(p.x+(h.x-p.x)*.6,p.y+(h.y-p.y)*.6,'#d8b7ff',2,150);if(has('loose')&&!strong(h))cutting.set(h.target,.25)}
          if(bit)host.sound('cut')
        }
        if(has('grind'))for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-p.x,b.y-p.y)<blades+b.r){b.dead=true;host.sparks(b.x,b.y,'#d8b7ff',4,120);host.sound('block')}
        // An enemy that dies while the blades are in it counts as cut down, whoever landed the last hit.
        for(const[foe,left]of cutting){if(foe.dead||foe.hp<=0){cutting.delete(foe);if(loose.length<6)loose.push({x:foe.x,y:foe.y,vx:260,vy:0,t:0,hits:3,seen:new Set([foe])})}else if(left<=dt)cutting.delete(foe);else cutting.set(foe,left-dt)}
        for(const o of loose){
          o.t+=dt;const next=prey(o.x,o.y).find(h=>!o.seen.has(h.target));
          if(next){const now=Math.atan2(o.vy,o.vx),want=Math.atan2(next.y-o.y,next.x-o.x),turn=Math.atan2(Math.sin(want-now),Math.cos(want-now)),a=now+clamp(turn,-9*dt,9*dt);o.vx=Math.cos(a)*440;o.vy=Math.sin(a)*440}
          o.x+=o.vx*dt;o.y+=o.vy*dt;
          for(const h of host.near(o.x,o.y,12))if(o.hits>0&&!o.seen.has(h.target)){o.seen.add(h.target);o.hits--;host.hurt(h,strong(h)?1.6:3.2);host.sparks(h.x,h.y,'#d8b7ff',6,140)}
        }
        loose=loose.filter(o=>o.t<1.8&&o.hits>0&&o.x>-20&&o.x<host.width+20)
      }
      if(kind==='jaw'){
        if(p.mode!=='deployed')face=side()<0?Math.PI:0;
        shake=Math.max(0,shake-dt);
        if(p.mode==='deployed'){energy=Math.max(0,energy-dt/HUNT);if(!energy){p.mode='returning';p.latchPending=true;host.sound('home')}}
        else if(p.mode==='docked'&&energy<1){energy=Math.min(1,energy+dt/JAW_REST);if(energy>=1){swing=1;host.sparks(p.x,p.y,'#ffab61',8,100);host.sound('ready')}}
        if(has('eat'))for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-p.x,b.y-p.y)<54){b.dead=true;swing=1;host.sparks(b.x,b.y,'#ffab61',5,90);host.sound('block')}
        const list=pups.length&&p.mode==='deployed'?prey(me.x,me.y):[];
        pups.forEach((o,i)=>{
          const others=list.filter(h=>h.target!==prey(p.x,p.y)[0]?.target),h=others[i%Math.max(1,others.length)]||list[0];
          if(!h){o.x+=(me.x-6-o.x)*Math.min(1,dt*7);o.y+=(me.y+o.side*34-o.y)*Math.min(1,dt*7);o.face=0;return}
          if(chase(o,h,has('fast')?560:300,h.r+7,dt)&&(o.beat-=dt)<=0){o.beat=.3;host.hurt(h,strong(h)?.5:.9);host.sparks(h.x,h.y,'#ffab61',3,90)}
        })
      }
      if(kind==='bell'&&has('save')){
        rest=Math.max(0,rest-dt);
        if(!rest&&host.pink().some(b=>pinkShot(b)&&Math.hypot(b.x-me.x,b.y-me.y)<46+b.r)){rest=SAVE_REST;ring(me.x,me.y,1,60)}
      }
      for(const o of rings){
        o.r=Math.min(o.max,o.r+620*dt);if(o.r>=o.max)o.fade=(o.fade||0)+dt;if(o.look||o.fade)continue;
        for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-o.x,b.y-o.y)<o.r+b.r){b.dead=true;host.sparks(b.x,b.y,'#d9c7ff',3,80)}
        if(has('hurt'))for(const h of host.near(o.x,o.y,o.r))if(!o.seen.has(h.target)){o.seen.add(h.target);host.hurt(h,strong(h)?2:3);host.sparks(h.x,h.y,'#d9c7ff',6,120)}
      }
      rings=rings.filter(o=>!(o.fade>.22))
    }
    // The small second Force Pod sits on whichever side the big one leaves open.
    function guard(){const me=host.player();return{x:me.x+(me.pod.dockSide==='rear'?50:-46),y:me.y}}

    // Every pod looks as big in flight as the game's own pod always did, about 33 wide, and
    // every bigger extra grows it to the same 40. fill is how much of its picture a pod takes up.
    // The Force Pod is a solid ball and looks heavier, so its number is a little high to trim it.
    const fill={force:.87,saw:.86,jaw:.86,mirror:.86,bell:.92}[kind],look=big||kind==='saw'&&has('long')?40:33,small=18/fill;
    function stamp(ctx,image,x,y,size,turn=0){ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.drawImage(image,-size/2,-size/2,size,size);ctx.restore()}
    // False until the picture has loaded, so the game's own pod shows meanwhile.
    function drawPod(ctx,image){
      if(!image)return false;const p=pod(),calm=host.calm();ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=0;
      const size=look/fill;
      if(kind==='bell'&&has('save')&&!rest){const g=ctx.createRadialGradient(p.x,p.y,4,p.x,p.y,26);g.addColorStop(0,'#ffd166cc');g.addColorStop(1,'#ffd16600');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,26,0,Math.PI*2);ctx.fill()}
      if(kind==='force'&&has('twin')){const g=guard();stamp(ctx,image,g.x,g.y,small)}
      for(const o of pups)stamp(ctx,image,o.x,o.y,small,o.face);
      for(const o of loose)stamp(ctx,image,o.x,o.y,small,calm?0:o.t*16);
      const bite=swing&&!calm?1+swing*.14:1,turn=calm?kind==='jaw'?face:0:kind==='saw'?p.phase*11:kind==='mirror'?p.phase*.8:kind==='jaw'?face:0;
      const tired=kind==='jaw'&&energy<1&&p.mode!=='deployed',wobble=shake>0&&!calm?Math.sin(shake*60)*2.5:0;
      stamp(ctx,image,p.x+wobble,p.y,size*(kind==='jaw'||kind==='bell'?bite:1),turn);
      // A small bar under the Jaw: orange while it hunts, blue while it rests, gone when it is ready.
      if(kind==='jaw'&&energy<1){const w=26,x=p.x-w/2,y=p.y+look/2+3;ctx.fillStyle='#10141d';ctx.fillRect(x-1.5,y-1.5,w+3,6.5);ctx.fillStyle='#424750';ctx.fillRect(x,y,w,3.5);ctx.fillStyle=tired?'#7fd4ff':'#ffab61';ctx.fillRect(x,y,w*energy,3.5)}
      if(kind==='force'&&has('store'))for(let i=0;i<STORE;i++){const a=-Math.PI/2+i/STORE*Math.PI*2,r=look/2+5;ctx.fillStyle=i<stored?'#ffd166':'#3b4a5c';ctx.beginPath();ctx.arc(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,2.4,0,Math.PI*2);ctx.fill()}
      ctx.restore();return true
    }
    function drawOver(ctx){
      if(!rings.length)return;ctx.save();
      for(const o of rings){const k=1-(o.fade||0)/.22;ctx.strokeStyle=kind==='mirror'?'#a9c4ff':'#d9c7ff';ctx.globalAlpha=.9*k;ctx.lineWidth=5;ctx.beginPath();ctx.arc(o.x,o.y,o.r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.35*k;ctx.lineWidth=12;ctx.beginPath();ctx.arc(o.x,o.y,Math.max(1,o.r-10),0,Math.PI*2);ctx.stroke()}
      ctx.restore()
    }
    return Object.freeze({item,kind,has,radius,move,update,blocked,drawPod,drawOver,
      // The game asks before a throw. Only a Jaw that is still resting says no.
      get ready(){return kind!=='jaw'||energy>=1},refuse(){shake=.3;host.sound('no')},
      // Touching an enemy with the pod hurts it, as it always did. Only a Jaw on the hunt does no more than bite.
      get rams(){return !(kind==='jaw'&&pod().mode==='deployed')},
      // Bigger pods sit further out, so they never cover the ship.
      dock:look>33?1.1:1,
      get counts(){return{rings:rings.length,loose:loose.length,pups:pups.length,stored,rest,energy}}})
  }
  return Object.freeze({pods:parts.list,make:parts.make,roll:parts.roll,drop:parts.drop,describe:parts.describe,create});
});
