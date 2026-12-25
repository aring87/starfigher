/* The five hulls of the new gear system, their extras and what each one does.
 * Like the guns and pods, they never save anything themselves.
 * The game still decides when the ship is hit; this file adds how each hull
 * answers. A hull keeps you alive, so most of it happens around the ship. */
(function(root,factory){
  'use strict';const api=factory(typeof module==='object'&&module.exports?require('./gun-parts.js'):root.StarfighterGunParts);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterHullParts=api;
})(typeof window==='object'?window:null,function(shared){
  'use strict';
  const{pinkShot,tiers}=shared,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
  const parts=shared.catalogue('hull',[
    {id:'living',name:'LIVING ARMOR',does:'Stay unhurt for a while, and lost hull grows back.',extras:[
      {id:'quick',text:'It grows back twice as fast.'},
      {id:'feed',text:'Every enemy you destroy helps it grow.'},
      {id:'lash',text:'When you are hit, it lashes out at enemies near you.'}],
      gold:{id:'shell',text:'With a full hull, it grows a shell that stops one hit.'}},
    {id:'mercy',name:'MERCY PLATE',does:'A rescue drone brings you a new shield now and then.',extras:[
      {id:'start',text:'You start with two shields.'},
      {id:'often',text:'The drone comes twice as often.'},
      {id:'burst',text:'A breaking shield wipes out pink shots around you.'}],
      gold:{id:'safe',text:'When a shield breaks, nothing can hurt you for a moment.'}},
    {id:'razor',name:'RAZOR FINS',does:'Pink shots that just miss you charge your Delta blast.',extras:[
      {id:'spark',text:'Each near miss throws a spark at an enemy.'},
      {id:'cut',text:'The fins cut enemies that come close.'},
      {id:'reach',text:'Longer fins, so wider misses count too.'}],
      gold:{id:'slow',text:'Every fifth near miss slows all pink shots down.'}},
    {id:'heart',name:'SECOND HEART',does:'Once a level, you survive the hit that would destroy you.',extras:[
      {id:'wipe',text:'Every pink shot vanishes when it saves you.'},
      {id:'half',text:'It brings back half your hull, not just one.'},
      {id:'rage',text:'After it saves you, your shots hit harder for a while.'}],
      gold:{id:'again',text:'Twenty kills or one boss, and it can save you again.'}},
    {id:'glass',name:'GREENHOUSE GLASS',does:'Three panes guard you. Each stops one shot, then regrows.',extras:[
      {id:'five',text:'Five panes instead of three.'},
      {id:'quick',text:'Broken panes grow back twice as fast.'},
      {id:'shard',text:'A breaking pane throws shards at enemies.'}],
      gold:{id:'storm',text:'When the last pane breaks, every pink shot becomes a shard.'}}
  ]);

  const GROW=12,DRONE=14,SAFE=2.5,SLOW=2.5,RAGE=6,KILLS=20,REGROW=12,RING=42;
  // `spent` says that this Second Heart already saved the ship in this mission.
  function create(host,item,{spent=false}={}){
    const kind=item.hull,has=id=>item.extras.includes(id)||!!tiers[item.tier].gold&&parts.of(kind).gold.id===id;
    let clock=0,kills=host.kills(),foe=host.foe(),rings=[],lines=[];
    let grown=0,shell=false,lash=0;                                 // Living Armor
    let next=3,drone=null,safe=0;                                   // Mercy Plate
    let misses=0,slow=0,beat=0,flash=0;const near=new Set(),counted=new WeakSet(); // Razor Fins
    let ready=!spent,tally=0,rage=0,thump=0;                          // Second Heart
    let spin=0,panes=kind==='glass'?Array.from({length:has('five')?5:3},(_,i,all=has('five')?5:3)=>({home:i/all*TAU,a:i/all*TAU,whole:true,size:1})):[],regrow=0;
    const strong=h=>h.zone==='core'||h.zone==='armor',me=()=>host.player();
    const ring=(x,y,max,color)=>rings.push({x,y,r:14,max,color});
    const prey=(x,y)=>host.near(x,y,2000).filter(h=>h.zone!=='debris'&&h.x>0&&h.x<host.width-6);
    function fling(x,y,a,color,d){host.shots().push({x,y,vx:Math.cos(a)*470,vy:Math.sin(a)*470,r:3.4,d,charge:0,critical:false,pierce:0,gunPart:'hull',forceColor:color,homingPlayer:4,gunLife:1.8})}
    function wipe(x,y,reach,color){let n=0;for(const b of host.pink())if(pinkShot(b)&&Math.hypot(b.x-x,b.y-y)<reach){b.dead=true;n++;host.sparks(b.x,b.y,color,3,90)}return n}

    function lashOut(){
      const p=me();lash=.32;for(const h of host.near(p.x,p.y,130).slice(0,6)){lines.push({x:p.x,y:p.y,x2:h.x,y2:h.y,t:0,life:.32,color:'#ff6fc0',wide:4});host.hurt(h,strong(h)?2:4);host.sparks(h.x,h.y,'#ff8fcd',6,140)}
      host.sound('lash')
    }
    // The game asks this before a hit counts. True means the hull took it.
    function absorb(){
      if(kind!=='living'||!shell)return false;
      shell=false;grown=0;const p=me();ring(p.x,p.y,60,'#ff8fcd');host.sparks(p.x,p.y,'#ff8fcd',16,170);host.safe(.6);host.sound('shell');if(has('lash'))lashOut();return true
    }
    // After a hit landed, on a shield or on the hull itself.
    function struck(onShield){
      const p=me();
      if(kind==='living'){grown=0;if(has('lash'))lashOut()}
      if(kind==='mercy'&&onShield){
        if(has('burst')){ring(p.x,p.y,150,'#8ff4ff');wipe(p.x,p.y,150,'#8ff4ff')}
        if(has('safe')){safe=SAFE;host.safe(SAFE)}
      }
    }
    // The hit would have destroyed the ship. True means it did not.
    function save(){
      if(kind!=='heart'||!ready)return false;
      ready=false;tally=0;thump=1.2;const p=me();p.hp=has('half')?Math.max(1,Math.ceil(p.maxHp/2)):1;host.safe(1.8);
      ring(p.x,p.y,has('wipe')?900:90,'#6dff9a');if(has('wipe'))wipe(p.x,p.y,2000,'#6dff9a');
      if(has('rage')){rage=RAGE;host.power(2)}
      host.sparks(p.x,p.y,'#6dff9a',24,210);host.shake(8);host.say('SECOND HEART // STILL FLYING','#6dff9a');host.sound('save');return true
    }
    // Target practice hands back a full hull instead of ending the flight.
    function refill(){ready=true;tally=0;grown=0}

    function miss(b){
      counted.add(b);misses++;flash=.3;const p=me(),up=b.y<p.y?-1:1;host.delta(4);
      lines.push({x:p.x-2,y:p.y+up*21,x2:b.x,y2:b.y,t:0,life:.22,color:'#7dfff0',wide:2.5});host.sparks(b.x,b.y,'#7dfff0',4,120);
      if(has('spark')){const h=prey(b.x,b.y)[0];if(h)fling(b.x,b.y,Math.atan2(h.y-b.y,h.x-b.x),'#7dfff0',1.4)}
      if(has('slow')&&misses%5===0){slow=SLOW;ring(p.x,p.y,320,'#7dfff0');host.sound('slow')}else host.sound('miss')
    }
    function shatter(pane,b){
      const p=me(),a=Math.atan2(b.y-p.y,b.x-p.x);b.dead=true;pane.a=a;pane.whole=false;pane.size=0;regrow=regrow||REGROW/(has('quick')?2:1);
      const x=p.x+Math.cos(a)*RING,y=p.y+Math.sin(a)*RING*.8;host.sparks(x,y,'#d8f4ff',11,150);host.sound('glass');
      if(has('shard'))for(const turn of[-.5,0,.5])fling(x,y,a+turn,'#cfefff',1.1);
      if(has('storm')&&!panes.some(o=>o.whole)){
        let n=0;for(const o of host.pink())if(pinkShot(o)&&n++<40){o.dead=true;const h=prey(o.x,o.y)[0];fling(o.x,o.y,h?Math.atan2(h.y-o.y,h.x-o.x):0,'#cfefff',1.4)}
        ring(p.x,p.y,420,'#d8f4ff');host.shake(4)
      }
    }
    function guard(dt){
      const p=me();spin+=host.calm()?0:dt*1.1;for(const o of panes)o.want=null;
      const danger=[];
      for(const b of host.pink())if(pinkShot(b)){
        const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy),v=Math.hypot(b.vx,b.vy)||1;if(d>110)continue;
        if((dx*b.vx+dy*b.vy)>0&&Math.abs(dx*b.vy-dy*b.vx)/v<(p.r||12)+b.r+6)danger.push({b,d,a:Math.atan2(-dy,-dx)})
      }
      const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
      // The nearest whole pane swings round to meet each shot that would hit.
      for(const o of danger.sort((a,b)=>a.d-b.d)){
        const pane=panes.filter(q=>q.whole&&q.want===null).sort((q,r)=>Math.abs(turn(q.a,o.a))-Math.abs(turn(r.a,o.a)))[0];if(!pane)break;
        pane.want=o.a;if(o.d<RING+o.b.r)shatter(pane,o.b)
      }
      for(const q of panes){const to=q.want??q.home+spin;q.a+=clamp(turn(q.a,to),-(q.want===null?5:18)*dt,(q.want===null?5:18)*dt);if(q.whole)q.size=Math.min(1,q.size+dt*3)}
      if(regrow>0&&(regrow-=dt)<=0){const q=panes.find(o=>!o.whole);if(q){q.whole=true;q.size=0;q.a=q.home+spin;host.sound('grow')}regrow=panes.some(o=>!o.whole)?REGROW/(has('quick')?2:1):0}
    }
    function update(dt){
      const p=me();clock+=dt;const count=host.kills()-kills;kills+=count;
      const now=host.foe(),down=!!foe&&now!==foe&&foe.hp<=0;foe=now;
      flash=Math.max(0,flash-dt);lash=Math.max(0,lash-dt);thump=Math.max(0,thump-dt);safe=Math.max(0,safe-dt);
      for(const s of host.shots())if(s.gunPart==='hull'&&(s.gunLife-=dt)<=0)s.dead=true;
      if(kind==='living'){
        const need=p.hp<p.maxHp||has('shell')&&!shell;
        if(!need)grown=0;else grown+=dt/GROW*(has('quick')?2:1)+(has('feed')?count*.12:0);
        if(grown>=1){grown=0;if(p.hp<p.maxHp)host.heal();else shell=true;ring(p.x,p.y,46,'#ff8fcd');host.sparks(p.x,p.y,'#ff8fcd',10,90);host.sound('grow')}
      }
      if(kind==='mercy'){
        if(drone){
          drone.t+=dt;const tx=drone.done?p.x-160:p.x-4,ty=drone.done?-60:p.y-22,d=Math.hypot(tx-drone.x,ty-drone.y)||1,step=Math.min(d,300*dt);drone.x+=(tx-drone.x)/d*step;drone.y+=(ty-drone.y)/d*step;
          if(!drone.done&&d<12){drone.done=true;host.shield();ring(p.x,p.y,56,'#8ff4ff');host.sound('gift')}
          if(drone.y<-40||drone.t>8)drone=null
        }else if(p.shield<=0&&(next-=dt)<=0){drone={x:-30,y:Math.max(30,p.y-90),t:0};next=DRONE/(has('often')?2:1)}
      }
      if(kind==='razor'){
        slow=Math.max(0,slow-dt);const reach=has('reach')?60:40;
        for(const b of host.pink()){
          if(!pinkShot(b)||counted.has(b))continue;const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy);
          if(dx*b.vx+dy*b.vy<0){if(d<reach+80)near.add(b)}else if(near.delete(b)&&d<=reach+b.r)miss(b)
        }
        for(const b of near)if(b.dead)near.delete(b);
        if(has('cut')&&(beat-=dt)<=0){beat=.1;for(const h of host.near(p.x,p.y,has('reach')?44:38)){flash=.2;host.hurt(h,strong(h)?.5:1.5);host.sparks(h.x-(h.x-p.x)*.3,h.y-(h.y-p.y)*.3,'#7dfff0',3,150)}}
      }
      if(kind==='heart'){
        if(rage>0&&(rage-=dt)<=0){rage=0;host.power(1)}
        if(!ready&&has('again')){tally+=count+(down?KILLS:0);if(tally>=KILLS){ready=true;tally=0;thump=.8;ring(p.x,p.y,60,'#6dff9a');host.say('SECOND HEART // BEATING AGAIN','#6dff9a');host.sound('grow')}}
      }
      if(kind==='glass')guard(dt);
      for(const o of rings)o.r=Math.min(o.max,o.r+Math.max(260,o.max*2.4)*dt),o.fade=o.r>=o.max?(o.fade||0)+dt:0;rings=rings.filter(o=>o.fade<.2);
      for(const o of lines)o.t+=dt;lines=lines.filter(o=>o.t<o.life)
    }

    // The next two draw around 0,0, so they bank with the ship. Nothing here is longer than the ship.
    function drawUnder(ctx){
      if(kind!=='razor')return;const tip=has('reach')?33:28,hot=flash>0;ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.lineJoin='round';
      for(const k of[-1,1]){
        ctx.beginPath();ctx.moveTo(-27,k*8);ctx.quadraticCurveTo(-20,k*tip,12,k*tip);ctx.quadraticCurveTo(-6,k*(tip-8),-4,k*8);ctx.closePath();
        ctx.fillStyle=hot?'#38c9c4':'#12636f';ctx.fill();ctx.strokeStyle='#04161c';ctx.lineWidth=3.4;ctx.stroke();ctx.strokeStyle=hot?'#ffffff':'#7dfff0';ctx.lineWidth=1.5;ctx.stroke()
      }
      ctx.restore()
    }
    function glow(ctx,x,y,r,color,alpha){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
    const veins=[[[-22,1],[-12,-3],[-3,-1],[8,-4],[17,-2]],[[-12,-3],[-8,-9],[-1,-11]],[[-3,-1],[2,5],[11,6]],[[-22,1],[-16,7],[-6,9]]];
    function drawOn(ctx){
      const calm=host.calm();ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.lineCap=ctx.lineJoin='round';
      if(kind==='living'){
        const full=me().hp>=me().maxHp&&(shell||!has('shell')),k=full?1:.25+.75*grown;glow(ctx,-6,0,20,'#ff5ab8',(calm?.35:.35+Math.sin(clock*3)*.1)+lash);
        for(const[color,wide]of[['#3a0826',3.6],['#ff8fcd',1.7]]){ctx.globalAlpha=1;ctx.strokeStyle=color;ctx.lineWidth=wide;for(const v of veins){const n=Math.max(1,(v.length-1)*k);ctx.beginPath();ctx.moveTo(...v[0]);for(let i=1;i<=Math.ceil(n);i++){const part=Math.min(1,n-i+1);ctx.lineTo(v[i-1][0]+(v[i][0]-v[i-1][0])*part,v[i-1][1]+(v[i][1]-v[i-1][1])*part)}ctx.stroke()}}
      }
      if(kind==='mercy'){ctx.fillStyle='#062a33';ctx.fillRect(-17,-8,16,15);ctx.fillStyle='#1fa3b4';ctx.fillRect(-15.5,-6.5,13,12);ctx.fillStyle='#ffffff';ctx.fillRect(-10.5,-5,3,9);ctx.fillRect(-13.5,-2,9,3)}
      if(kind==='heart'){
        const thud=calm?0:Math.max(0,Math.sin(clock*4.4))*.25;
        if(rage>0)glow(ctx,0,0,34,'#5dff8c',.5+thud);
        if(ready||thump>0)glow(ctx,-5,0,17+thud*14+thump*8,'#5dff8c',.85);
        ctx.globalAlpha=1;ctx.fillStyle=ready?'#c9ffd9':'#1c3a28';ctx.strokeStyle='#07210f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-5,0,4.2+thud*5,0,TAU);ctx.fill();ctx.stroke();
        if(!ready&&has('again')){ctx.strokeStyle='#5dff8c';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(-5,0,8,-Math.PI/2,-Math.PI/2+TAU*tally/KILLS);ctx.stroke()}
      }
      ctx.restore()
    }
    // Everything around the ship.
    function drawOver(ctx){
      const p=me(),calm=host.calm();ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.lineCap=ctx.lineJoin='round';
      if(shell){ctx.fillStyle='#ff5ab8';ctx.globalAlpha=.13;ctx.beginPath();ctx.ellipse(p.x,p.y,34,24,0,0,TAU);ctx.fill();for(const[color,wide]of[['#3a0826',4.5],['#ff8fcd',2.2]]){ctx.globalAlpha=.95;ctx.strokeStyle=color;ctx.lineWidth=wide;for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(p.x,p.y,34,24,0,i/5*TAU+.12,(i+1)/5*TAU-.12);ctx.stroke()}}}
      if(safe>0&&!(safe<.6&&!calm&&Math.floor(safe*12)%2)){ctx.globalAlpha=.16;ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(p.x,p.y,34,0,TAU);ctx.fill();ctx.globalAlpha=.95;ctx.strokeStyle='#ffd166';ctx.lineWidth=2.6;ctx.stroke()}
      for(const o of panes)if(o.whole){
        const k=o.size,x=p.x+Math.cos(o.a)*RING,y=p.y+Math.sin(o.a)*RING*.8;ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(Math.sin(o.a)*.8,Math.cos(o.a)));ctx.scale(k,k);
        ctx.globalAlpha=.55;ctx.fillStyle='#8fc7dc';ctx.fillRect(-4,-9,8,18);ctx.globalAlpha=1;ctx.strokeStyle='#12303f';ctx.lineWidth=3.2;ctx.strokeRect(-4,-9,8,18);ctx.strokeStyle='#e6f8ff';ctx.lineWidth=1.5;ctx.strokeRect(-4,-9,8,18);ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(4,0);ctx.stroke();ctx.restore()
      }
      if(kind==='razor'&&has('slow'))for(let i=0;i<5;i++){ctx.fillStyle=slow>0||i<misses%5?'#ffd166':'#3b4a5c';ctx.beginPath();ctx.arc(p.x-14+i*6,p.y-38,2.2,0,TAU);ctx.fill()}
      if(slow>0){ctx.globalAlpha=.8;ctx.strokeStyle='#7dfff0';ctx.lineWidth=1.8;for(const b of host.pink())if(pinkShot(b)){ctx.beginPath();ctx.arc(b.x,b.y,b.r+5,0,TAU);ctx.stroke()}}
      if(drone){
        const{x,y}=drone;ctx.globalAlpha=1;ctx.fillStyle='#062a33';ctx.fillRect(x-11,y-8,22,16);ctx.fillStyle='#e9fbff';ctx.fillRect(x-9,y-6,18,12);ctx.fillStyle='#1fa3b4';ctx.fillRect(x-1.7,y-5,3.4,10);ctx.fillRect(x-5,y-1.7,10,3.4);
        ctx.fillStyle='#8ff4ff';ctx.fillRect(x-14,y-10,7,2.4);ctx.fillRect(x+7,y-10,7,2.4);if(!drone.done){ctx.globalAlpha=.8;ctx.strokeStyle='#8ff4ff';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(x,y,16,0,TAU);ctx.stroke()}
      }
      for(const o of lines){const u=o.t/o.life;ctx.globalAlpha=1-u;ctx.strokeStyle=o.color;ctx.lineWidth=o.wide*(1-u*.6);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.quadraticCurveTo((o.x+o.x2)/2,(o.y+o.y2)/2-(o.wide>3?14:0),o.x2,o.y2);ctx.stroke()}
      for(const o of rings){const k=1-o.fade/.2;ctx.globalAlpha=.8*k;ctx.strokeStyle=o.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(o.x,o.y,o.r,0,TAU);ctx.stroke()}
      ctx.restore()
    }
    return Object.freeze({item,kind,has,absorb,struck,save,refill,update,drawUnder,drawOn,drawOver,
      // Only the Mercy Plate brings shields, so you can see what each hull does by itself.
      shields:kind==='mercy'&&has('start')?2:0,
      get pinkSpeed(){return slow>0?.4:1},
      get ready(){return ready},
      get counts(){return{grown,shell,drone:!!drone,safe,misses,slow,ready,tally,rage,panes:panes.filter(o=>o.whole).length,rings:rings.length,lines:lines.length}}})
  }
  return Object.freeze({hulls:parts.list,make:parts.make,roll:parts.roll,drop:parts.drop,describe:parts.describe,create});
});
