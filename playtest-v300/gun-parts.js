/* The five guns of the new gear system, their extras and what each one does.
 * This file never saves anything and does not know who owns what: the game
 * hands it a small host object, and it changes only the fight in front of it. */
(function(root,factory){
  'use strict';const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterGunParts=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // The color says how many extras a gun carries. Only Exotic adds the gold one.
  const tiers=[
    {name:'COMMON',color:'#b7c0ca',extras:0},{name:'UNCOMMON',color:'#72d68c',extras:1},{name:'RARE',color:'#55a7ff',extras:2},
    {name:'SUPER RARE',color:'#b978ff',extras:3},{name:'EXOTIC',color:'#ffd166',extras:3,gold:true}
  ];
  const guns=[
    {id:'peregrine',name:'PEREGRINE CANNON',shot:'#8ff6ff',does:'One strong, straight shot. The best at full charge.',extras:[
      {id:'pierce',text:'Charged shots go through every enemy.'},
      {id:'double',text:'A second shot follows right behind the first.'},
      {id:'quick',text:'Charges twice as fast.'}],
      gold:{id:'wave',text:'A full charge also sends out a tall wave that wipes away pink shots.'}},
    {id:'lash',name:'LASH CANNON',shot:'#ffa66e',does:'Every shot also fires one up and one down.',extras:[
      {id:'five',text:'Five shots instead of three.'},
      {id:'bounce',text:'Shots bounce off the top and bottom.'},
      {id:'back',text:'Also fires behind you.'}],
      gold:{id:'seek',text:'Every shot bends toward enemies.'}},
    {id:'prism',name:'PRISM BEAM',shot:'#c9b6ff',does:'Hold fire for a steady beam. Let go before it overheats.',extras:[
      {id:'split',text:'The beam splits toward two more targets.'},
      {id:'burn',text:'The beam burns away pink shots.'},
      {id:'cool',text:'Cools down twice as fast.'}],
      gold:{id:'blast',text:'Let it overheat, and it ends in one huge blast.'}},
    {id:'spore',name:'SPORE CANNON',shot:'#9dff8e',does:'Every hit leaves a spore that bursts a moment later.',extras:[
      {id:'spread',text:'Each burst plants spores on enemies nearby.'},
      {id:'cloud',text:'Bursts leave a cloud that keeps hurting.'},
      {id:'big',text:'Bursts are twice as wide.'}],
      gold:{id:'hunt',text:'Each burst sends out a spore that hunts the next enemy.'}},
    {id:'hole',name:'BLACK-HOLE CANNON',shot:'#ffc27a',does:'A charged shot opens a black hole that pulls enemies together.',extras:[
      {id:'swallow',text:'The hole swallows pink shots too.'},
      {id:'boom',text:'The hole explodes when it closes.'},
      {id:'long',text:'The hole stays open twice as long.'}],
      gold:{id:'spit',text:'When it closes, everything it swallowed flies out as your shots.'}}
  ];
  const pinkShot=b=>!b.dead&&!b.piercing&&!(b.warn>0);
  // Rarity works the same for every kind of part: which one, its color, and which extras it rolled.
  function catalogue(key,list){
    const of=id=>list.find(part=>part.id===id)||list[0],level=tier=>clamp(Math.floor(tier)||0,0,4);
    function make(id,tier,extras){
      const part=of(id),at=level(tier),want=tiers[at].extras;
      const picked=part.extras.map(e=>e.id).filter(e=>(extras||[]).includes(e)).slice(0,want);
      for(const e of part.extras)if(picked.length<want&&!picked.includes(e.id))picked.push(e.id);
      return Object.freeze({[key]:part.id,tier:at,extras:Object.freeze(part.extras.map(e=>e.id).filter(e=>picked.includes(e)))})
    }
    function roll(id,tier,random=Math.random){
      const bag=of(id).extras.map(e=>e.id);
      for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
      return make(id,tier,bag.slice(0,tiers[level(tier)].extras))
    }
    // A random one of any kind. The odds are only for trying things out.
    function drop(random=Math.random){
      const odds=[.34,.28,.2,.12,.06];let n=random(),tier=0;while(tier<4&&n>=odds[tier])n-=odds[tier++];
      return roll(list[Math.floor(random()*list.length)].id,tier,random)
    }
    function describe(item){
      const part=of(item[key]),tier=tiers[item.tier];
      return{id:part.id,name:part.name,tier:tier.name,color:tier.color,does:part.does,
        extras:part.extras.filter(e=>item.extras.includes(e.id)).map(e=>e.text),gold:tier.gold?part.gold.text:null}
    }
    return Object.freeze({key,list,of,make,roll,drop,describe})
  }
  const gunCatalogue=catalogue('gun',guns),{of:gunOf,make,roll,drop,describe}=gunCatalogue;

  const SPORE_WAIT=.75,PULSE=.25,HOLE_CORE=34;
  function create(host,item){
    const info=gunOf(item.gun),kind=info.id,gold=!!tiers[item.tier].gold;
    const has=id=>item.extras.includes(id)||gold&&info.gold.id===id;
    let echoes=[],waves=[],spores=[],clouds=[],rings=[],holes=[],rays=[],blast=null,cloudBeat=0;
    const ring=(x,y,r,color,life=.4)=>{if(rings.length<40)rings.push({x,y,r,color,t:0,life})};
    // Everything a round blast touches, once each.
    function hurtAround(x,y,reach,amount,skip){for(const h of host.near(x,y,reach))if(h.target!==skip)host.hurt(h,amount)}
    function add(shot){host.shots().push({vy:0,r:3,charge:false,critical:false,pierce:0,gunPart:kind,forceColor:info.shot,...shot})}

    // Called right after the normal shots exist. It reshapes them and adds more.
    function shape(first,charge,power,lanes){
      const list=host.shots(),p=host.player(),full=charge>=.98;
      for(let i=first;i<list.length;i++){
        const s=list[i];s.gunPart=kind;if(kind!=='peregrine')s.forceColor=info.shot;
        if(kind==='peregrine'&&charge&&has('pierce'))s.pierce=99;
        if(kind==='lash'){if(has('bounce'))s.surfaceBounce=2;if(has('seek')){s.homingPlayer=2.4;s.gunLife=2.2}}
        if(kind==='spore'){s.d*=charge?.45:.6;s.spores=charge?5:1;s.sporeLeft=charge?2:1;s.first=true;if(!charge)s.r=4}
        if(kind==='hole')s.d*=charge?.4:.75
      }
      if(kind==='peregrine'){
        if(has('double'))echoes.push({t:.1,charge,power:power*.5,lanes});
        if(full&&has('wave')){waves.push({x:p.x+40,y:p.y,h:104,seen:new Set(),d:power*.5});host.sound('wave')}
      }
      if(kind==='lash'){
        const angles=has('five')?[.17,.34]:[.24],speed=charge?490:620,d=power*lanes*(charge?.4:.55),r=charge?4+charge*5:3;
        const extra={d,r,charge,...(has('bounce')?{surfaceBounce:2}:{}),...(has('seek')?{homingPlayer:2.4,gunLife:2.2}:{})};
        for(const a of angles)for(const side of[-1,1])add({...extra,x:p.x+32,y:p.y+side*4,vx:Math.cos(a)*speed,vy:side*Math.sin(a)*speed});
        if(has('back'))for(const a of has('five')?[-.24,0,.24]:[0])add({...extra,x:p.x-36,y:p.y,vx:-Math.cos(a)*speed,vy:Math.sin(a)*speed})
      }
      if(kind==='hole'&&charge&&list[first]){
        const s=list[first+Math.floor(lanes/2)];s.opens=charge;s.openAt=Math.min(p.x+400,host.width-150)
      }
    }
    function echo(e){
      const p=host.player();
      for(let i=0;i<e.lanes;i++)add({x:p.x+35,y:p.y+(i-(e.lanes-1)/2)*9,vx:e.charge?490:620,r:e.charge?6+e.charge*6:3,d:e.power,charge:e.charge,forceColor:undefined,pierce:e.charge&&has('pierce')?99:0});
      host.sound('echo')
    }
    // Only the first spores burst at full strength, so a chain through a crowd stays fair.
    function plant(target,x,y,left,first=false){if(spores.length<60)spores.push({target,dx:target?x-target.x:0,dy:target?y-target.y:0,x,y,t:0,left,power:first?.95:.45})}
    function burst(o){
      const R=has('big')?116:58;
      ring(o.x,o.y,R,'#8dff7d');host.sparks(o.x,o.y,'#8dff7d',9,150);host.sound('burst');
      const hits=host.near(o.x,o.y,R);let planted=0;
      for(const h of hits){
        host.hurt(h,o.power);
        if(has('spread')&&o.left>0&&h.target!==o.target&&h.zone==='body'&&!h.target.dead&&planted<2){planted++;plant(h.target,h.x,h.y,o.left-1)}
      }
      if(has('cloud')&&clouds.length<14)clouds.push({x:o.x,y:o.y,r:R*.8,t:0,life:2.2});
      const next=has('hunt')&&o.left>0?host.near(o.x,o.y,2000).find(h=>h.target!==o.target):null;
      if(next){
        // It starts clear of the enemy it leaves, already facing the next one.
        const a=Math.atan2(next.y-o.y,next.x-o.x),from=o.target&&!o.target.dead?o.target:o,out=(from.r||0)+14;
        add({x:from.x+Math.cos(a)*out,y:from.y+Math.sin(a)*out,vx:Math.cos(a)*360,vy:Math.sin(a)*360,r:5,d:.3,spores:1,sporeLeft:o.left-1,hunt:next.target,leaves:o.target,gunLife:2})
      }
    }
    function openHole(x,y,charge){
      if(holes.length>1)close(holes.shift());
      holes.push({x:clamp(x,150,host.width-70),y:clamp(y,90,host.height-90),t:0,life:(1.1+1.4*charge)*(has('long')?2:1),reach:140+70*charge,pulse:0,caught:0});host.sound('open')
    }
    function close(h){
      if(has('boom')){ring(h.x,h.y,150,'#ffb765',.5);host.sparks(h.x,h.y,'#ffcf94',30,280);hurtAround(h.x,h.y,150,4);host.shake(7);host.sound('boom')}
      if(has('spit')){
        const n=clamp(3+h.caught,3,12);
        for(let i=0;i<n;i++){const a=(i-(n-1)/2)*.17;add({x:h.x+Math.cos(a)*20,y:h.y+Math.sin(a)*20,vx:Math.cos(a)*520,vy:Math.sin(a)*520,r:4.5,d:1.1,homingPlayer:2.2,gunLife:2})}
        host.sound('echo')
      }
    }
    // Enemies keep flying their own route underneath. The hole only adds a shift
    // on top, so a pack returns to its script when the hole lets go.
    function before(e){const pull=e.gunPull;if(pull){e.x-=pull.x;e.y-=pull.y}return!!e.gunGrip}
    function after(e,dt){
      let pull=e.gunPull,hole=null;const x=e.x+(pull?.x||0),y=e.y+(pull?.y||0);
      if(holes.length&&host.canPull(e))for(const h of holes){const d=Math.hypot(h.x-x,h.y-y);if(d<h.reach&&(!hole||d<hole.d))hole={h,d}}
      e.gunGrip=!!hole;
      if(!hole&&!pull)return;
      pull=e.gunPull=pull||{x:0,y:0};
      if(hole){const k=1-Math.exp(-dt*(2.2+3*(1-hole.d/hole.h.reach)));pull.x+=(hole.h.x-x)*k;pull.y+=(hole.h.y-y)*k}
      else{const k=Math.exp(-dt*3.2);pull.x*=k;pull.y*=k;if(Math.hypot(pull.x,pull.y)<.4){e.gunPull=null;return}}
      e.x+=pull.x;e.y+=pull.y
    }
    function update(dt){
      const p=host.player();
      for(const e of echoes)if((e.t-=dt)<=0){e.done=true;echo(e)}
      echoes=echoes.filter(e=>!e.done);
      for(const s of host.shots()){
        if(s.gunPart!==kind)continue;
        if(s.gunLife!==undefined&&(s.gunLife-=dt)<=0)s.dead=true;
        if(s.hunt&&!s.dead){
          let prey=s.hunt;if(prey.dead||prey.hp<=0)prey=s.hunt=host.near(s.x,s.y,2000).find(h=>h.target!==s.leaves)?.target||null;
          if(prey){const now=Math.atan2(s.vy,s.vx),want=Math.atan2(prey.y-s.y,prey.x-s.x),turn=Math.atan2(Math.sin(want-now),Math.cos(want-now)),a=now+clamp(turn,-7*dt,7*dt);s.vx=Math.cos(a)*360;s.vy=Math.sin(a)*360}
        }
        if(s.opens&&!s.opened&&(s.dead||s.x>=s.openAt)){s.opened=true;s.dead=true;openHole(s.x,s.y,s.opens);continue}
        if(s.spores&&s.dead&&!s.planted&&!(s.gunLife<=0)){
          s.planted=true;const on=host.near(s.x,s.y,30)[0],n=s.spores;
          for(let i=0;i<n;i++){const a=i/n*6.283+1;plant(on?.target||null,s.x+(n>1?Math.cos(a)*13:0),s.y+(n>1?Math.sin(a)*13:0),s.sporeLeft,s.first)}
        }
      }
      for(const w of waves){
        w.x+=560*dt;
        for(const b of host.pink())if(pinkShot(b)&&Math.abs(b.y-w.y)<w.h&&Math.abs(b.x-w.x)<30){b.dead=true;host.sparks(b.x,b.y,'#bff8ff',3,80)}
        for(const h of host.near(w.x,w.y,w.h))if(!w.seen.has(h.target)&&Math.abs(h.x-w.x)<h.r+24){w.seen.add(h.target);host.hurt(h,w.d)}
      }
      waves=waves.filter(w=>w.x<host.width+60);
      for(const o of spores){
        o.t+=dt;if(o.target&&!o.target.dead&&o.target.hp>0){o.x=o.target.x+o.dx;o.y=o.target.y+o.dy}
        if(o.t>=SPORE_WAIT){o.dead=true;burst(o)}
      }
      spores=spores.filter(o=>!o.dead);
      for(const c of clouds){c.t+=dt;c.x-=14*dt}
      // Clouds that overlap do not add up: each enemy is hurt once per beat.
      if(clouds.length&&(cloudBeat+=dt)>=PULSE){cloudBeat-=PULSE;const hurt=new Set();for(const c of clouds)for(const h of host.near(c.x,c.y,c.r))if(!hurt.has(h.target)){hurt.add(h.target);host.hurt(h,.32)}}
      clouds=clouds.filter(c=>c.t<c.life);
      for(const h of holes){
        h.t+=dt;h.pulse+=dt;
        if(h.pulse>=PULSE){h.pulse-=PULSE;for(const hit of host.near(h.x,h.y,HOLE_CORE)){host.hurt(hit,.6);if(hit.target.dead)h.caught++}}
        if(has('swallow')||has('spit'))for(const b of host.pink())if(pinkShot(b)){
          const dx=h.x-b.x,dy=h.y-b.y,d=Math.hypot(dx,dy);if(d>h.reach)continue;
          if(d<HOLE_CORE){b.dead=true;h.caught++;host.sparks(h.x,h.y,'#ffd9a0',2,60);continue}
          const pull=Math.min(d,(170+260*(1-d/h.reach))*dt);b.x+=dx/d*pull;b.y+=dy/d*pull
        }
        if(h.t>=h.life){h.done=true;close(h)}
      }
      holes=holes.filter(h=>!h.done);
      for(const r of rings)r.t+=dt;rings=rings.filter(r=>r.t<r.life);
      if(blast){
        blast.t+=dt;blast.y=p.y;blast.x=p.x+35;
        if(blast.t>.34)blast=null
      }
      if(kind!=='prism')rays=[]
    }
    // Prism only. The game owns the beam and its heat; these are the extras on top.
    function beam({active,ray,end,hit,damage,overheated}){
      rays=[];
      if(active&&ray){
        if(has('burn'))for(const b of host.pink())if(pinkShot(b)&&b.x>ray.x-6&&b.x<end+10&&Math.abs(b.y-ray.y)<b.r+9){b.dead=true;host.sparks(b.x,b.y,'#d7caff',3,80)}
        if(has('split')&&hit&&hit.zone!=='protected'){
          const more=host.near(hit.x,hit.y,300,true).filter(h=>h.target!==hit.target||h.zone==='core'&&h.node!==hit.node&&hit.zone==='core').sort((a,b)=>Math.hypot(a.x-hit.x,a.y-hit.y)-Math.hypot(b.x-hit.x,b.y-hit.y)).slice(0,2);
          for(const h of more){rays.push([hit.x,hit.y,h.x,h.y]);if(damage)host.hurt(h,damage*.5)}
        }
      }
      if(overheated&&has('blast')){
        const p=host.player();blast={t:0,x:p.x+35,y:p.y};host.shake(9);host.sound('boom');
        for(const h of host.near(p.x,p.y,2000))if(h.x+h.r>p.x+20&&Math.abs(h.y-p.y)<h.r+34)host.hurt(h,11);
        for(const b of host.pink())if(pinkShot(b)&&b.x>p.x&&Math.abs(b.y-p.y)<40){b.dead=true;host.sparks(b.x,b.y,'#d7caff',3,80)}
      }
    }

    function glow(ctx,x,y,r,color,alpha){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    // Behind the enemies.
    function drawUnder(ctx){
      if(!clouds.length&&!holes.length)return;const calm=host.calm();ctx.save();
      for(const c of clouds)glow(ctx,c.x,c.y,c.r,'#4fae4c',.34*Math.min(1,c.t*5,(c.life-c.t)*2.5));
      for(const h of holes){
        const k=clamp(Math.min(h.t/.22,(h.life-h.t)/.22),0,1),r=HOLE_CORE*.86*k,spin=calm?1:h.t*4.6;
        glow(ctx,h.x,h.y,h.reach*k,'#ff9a3c',.2);glow(ctx,h.x,h.y,r*3.1+.1,'#ffa84f',.42);
        ctx.strokeStyle='#ffd9a0';ctx.lineWidth=2;
        for(let i=0;i<3;i++){ctx.globalAlpha=.6-i*.15;ctx.beginPath();ctx.ellipse(h.x,h.y,r*(1.5+i*.75),r*(.55+i*.3),-.35,spin+i*2,spin+i*2+4.3);ctx.stroke()}
        ctx.globalAlpha=1;ctx.fillStyle='#030208';ctx.beginPath();ctx.arc(h.x,h.y,r,0,Math.PI*2);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#ffe0ae';ctx.stroke()
      }
      ctx.restore()
    }
    // In front of the enemies, behind the ship and the pink shots.
    function drawOver(ctx,image){
      const p=host.player();ctx.save();
      for(const o of spores){const k=1+(host.calm()?0:Math.sin(o.t*22)*.16)+o.t*.5;ctx.globalAlpha=1;ctx.fillStyle='#0d2a14';ctx.beginPath();ctx.arc(o.x,o.y,5.4*k,0,Math.PI*2);ctx.fill();ctx.fillStyle='#9dff8e';ctx.beginPath();ctx.arc(o.x,o.y,3.7*k,0,Math.PI*2);ctx.fill()}
      for(const r of rings){const u=r.t/r.life;ctx.globalAlpha=(1-u)*.85;ctx.strokeStyle=r.color;ctx.lineWidth=1+4*(1-u);ctx.beginPath();ctx.arc(r.x,r.y,r.r*(.35+.65*Math.sqrt(u)),0,Math.PI*2);ctx.stroke()}
      for(const w of waves){
        ctx.globalAlpha=.9;ctx.fillStyle='#8ff6ff';ctx.beginPath();ctx.moveTo(w.x-26,w.y-w.h);ctx.quadraticCurveTo(w.x+42,w.y,w.x-26,w.y+w.h);ctx.quadraticCurveTo(w.x+14,w.y,w.x-26,w.y-w.h);ctx.fill();
        ctx.strokeStyle='#f4ffff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w.x-26,w.y-w.h);ctx.quadraticCurveTo(w.x+42,w.y,w.x-26,w.y+w.h);ctx.stroke()
      }
      ctx.lineCap='round';
      if(host.beamOn())for(const[x,y,x2,y2]of rays){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.globalAlpha=.5;ctx.strokeStyle='#8589ff';ctx.lineWidth=5;ctx.stroke();ctx.globalAlpha=.95;ctx.strokeStyle='#e4dcff';ctx.lineWidth=1.8;ctx.stroke()}
      if(blast){
        const u=blast.t/.34,h=34*(1-u*u);ctx.globalAlpha=.55*(1-u);ctx.fillStyle='#8589ff';ctx.fillRect(blast.x,blast.y-h,host.width-blast.x,h*2);
        ctx.globalAlpha=.9*(1-u);ctx.fillStyle='#f2fffc';ctx.fillRect(blast.x,blast.y-h*.45,host.width-blast.x,h*.9)
      }
      // The gun itself, on the nose. The Peregrine Cannon is the ship's own, so it adds nothing.
      if(image&&kind!=='peregrine'){ctx.globalAlpha=1;ctx.drawImage(image,p.x+17,p.y-16,32,32)}
      ctx.restore()
    }
    return Object.freeze({item,kind,has,shape,before,after,update,beam,drawUnder,drawOver,
      // Charging and beam cooling share one speed in the game, so both extras do too.
      speed:has('quick')||has('cool')?2:1,
      get counts(){return{echoes:echoes.length,waves:waves.length,spores:spores.length,clouds:clouds.length,holes:holes.length,rays:rays.length,blast:!!blast,rings:rings.length}}})
  }

  // The Dev Lab panel: one picker for guns, pods and hulls. The buttons on top show
  // what you will fly with, and choose which of them you are changing.
  function mountLab(doc,{pods,hulls,fly}){
    const panel=doc.getElementById('gun-lab');if(!panel)return null;
    const at=id=>doc.getElementById(id),slots=[{key:'gun',list:guns,make,roll,drop,describe}];
    if(pods)slots.push({...pods,key:'pod',list:pods.pods});
    if(hulls)slots.push({...hulls,key:'hull',list:hulls.hulls});
    const picture=id=>`assets/parts/${id}.webp?v=282`,add=(parent,tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;parent.appendChild(el);return el};
    let slot=slots[0];
    for(const s of slots){
      s.item=s.make(s.list[0].id,0);s.tab=add(at('gun-lab-slots'),'button','gun-lab-slot');s.tab.type='button';s.pic=add(s.tab,'img');s.pic.alt='';
      const words=add(s.tab,'span');add(words,'small','',`YOUR ${s.key.toUpperCase()}`);s.title=add(words,'b');
      s.row=add(at('gun-lab-parts'),'div','gun-lab-guns');s.row.setAttribute('role','group');s.row.setAttribute('aria-label',s.key);
      s.buttons=s.list.map(part=>{const b=add(s.row,'button','gun-lab-gun');b.type='button';const pic=add(b,'img');pic.src=picture(part.id);pic.alt='';add(b,'span','',part.name);b.onclick=()=>set(s.roll(part.id,s.item.tier));return b});
      s.tab.onclick=()=>{slot=s;show()}
    }
    const tierButtons=tiers.map((t,i)=>{const b=add(at('gun-lab-tiers'),'button','gun-lab-tier',t.name);b.type='button';b.style.color=t.color;b.onclick=()=>set(slot.roll(slot.item[slot.key],i));return b});
    function show(){
      for(const s of slots){
        const d=s.describe(s.item);s.pic.src=picture(d.id);s.title.textContent=`${d.tier} ${d.name}`;s.title.style.color=d.color;s.tab.setAttribute('aria-pressed',String(s===slot));
        s.row.hidden=s!==slot;s.list.forEach((part,i)=>s.buttons[i].setAttribute('aria-pressed',String(part.id===d.id)))
      }
      const item=slot.item,d=slot.describe(item);tiers.forEach((t,i)=>tierButtons[i].setAttribute('aria-pressed',String(i===item.tier)));
      at('gun-lab-card').style.borderColor=d.color;at('gun-lab-pic').src=picture(d.id);
      const title=at('gun-lab-name');title.textContent=`${d.tier} ${d.name}`;title.style.color=d.color;at('gun-lab-does').textContent=d.does;
      const list=at('gun-lab-extras');list.replaceChildren();for(const text of d.extras)add(list,'li','',text);if(d.gold)add(list,'li','gold',d.gold);
      if(!d.extras.length)add(list,'li','none','No extras at this color.');
      // Three extras exist, so only one or two of them leave room for a different roll.
      at('gun-lab-roll').disabled=![1,2].includes(item.tier)
    }
    // Any part can be handed in. The panel turns to that side if it is new.
    function set(item){const s=slots.find(s=>s.key in item);if(!s)return;if(s.item!==item)slot=s;s.item=item;show()}
    at('gun-lab-roll').onclick=()=>{const old=slot.item;let next=old;for(let i=0;i<30&&next.extras.join()===old.extras.join();i++)next=slot.roll(old[slot.key],old.tier);set(next)};
    at('gun-lab-drop').onclick=()=>set(slots[Math.floor(Math.random()*slots.length)].drop());
    at('gun-lab-fly').onclick=()=>fly(...slots.map(s=>s.item));
    show();return{set,item:key=>slots.find(s=>s.key===key)?.item||null}
  }
  return Object.freeze({tiers,guns,make,roll,drop,describe,catalogue,pinkShot,create,mountLab});
});
