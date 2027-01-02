/* Last Signal / Four missions on the way into the Throne. */
(function(root){
  'use strict';
  const W=960,H=540,tau=2*Math.PI,sat=n=>Math.max(0,Math.min(1,n));
  const missions=[
    ['deadweight','Deadweight','CLAMPS','performance','Tow clear.','The crane pitched the last cutter into the furnace. Follow the flying glass.'],
    ['reef','Mirror Reef','MINES','performance','The reef is open.','Echo took the mines. Something behind the mirrors just opened its mouth.'],
    ['bite','The Bite','CLEAN PASSES','performance','Through the teeth.','Mara never calls you Peregrine.'],
    ['blind','Blind Spot','SCANS','performance','All five in sight.','Mara has the bolt positions. Blackout is coming around the tower.']
  ];
  const colors=['#ffc063','#80e7ff','#e3afff','#76ffd1'];
  const goals=[14,9,9,5];
  const lanes=[274,174,378,238,130,324,412,163,289,218,346,196,384,150];
  const scans=[[286,293],[496,183],[368,380],[640,272],[457,211]];
  const scripts=[
    {verb:'DEFEND THE TOW',entry:['They’re hanging scrap off our cable.','Shoot the clamps. I’ll get the crane.'],
     radio:['Orange motors. Get them before they lock!','The whole yard’s moving. How much can that line take?','Ask me when we stop towing the yard.','Last pair! Leave the big one to me.'],
     exit:['That one was still moving.','It won’t be when it comes out.'],desc:'A salvage crane crushes a cutter over the furnace.'},
    {verb:'BAIT THE MINES',entry:['Echo’s back. A second and a half behind me.','Good. The mines only fire on the second ship.'],
     radio:['Line up with a mine. Once it locks, leave the lane!','It even copies the wobble in my left wing.','You’ve had that since flight school.','One more. Let the copy have it.'],
     exit:['I owe that fake a drink.','Make it two.'],desc:'Echo copies the fighter into a chain of exploding mines.'},
    {verb:'BREAK THROUGH',entry:['I thought you said this was a service hatch.','It was. Then it grew teeth.'],
     radio:['Shoot the bright root. Fly the gap!','Something just bit a chunk out of my paint.','Save me a tooth. We’re out of saw blades.','Last set. Don’t let it shut!'],
     exit:['Got you two.','Keep the receipt.'],desc:'The Peregrine snaps two huge teeth out of a closing maw.'},
    {verb:'SCAN THE BOLTS',entry:['I can see the tower. Where are the bolts?','Blast the covers. Hold inside each green ring.'],
     radio:['Shoot the gold covers. Get out of the beam when it locks.','They’ve got my silhouette on the wall.','Good. I’m measuring the shadow.','Fifth one’s behind the spine. Take it from the side.'],
     exit:['Five bolts. I’ve got the order.','Tell Nine to put it in reverse.'],desc:'Five gold fasteners gleam beneath the Conductor.'}
  ];
  function plate(c,im,index,x,y,w,h){
    if(!im.naturalWidth)return;
    const band=im.naturalHeight/4;
    c.drawImage(im,0,index*band+4,im.naturalWidth,band-8,x,y,w,h)
  }
  function create(route){
    const index=missions.findIndex(m=>m[0]===route);if(index<0)return null;
    const [,name]=missions[index],script=scripts[index],color=colors[index],goal=goals[index];
    const calls=script.radio.map((line,i)=>({name:i===1?'KIRA  //  PEREGRINE':'MARA  //  KITE YARD',
      art:i===1?'visor':'mara',at:i===1?[777,232]:[595,749],on:'run'+i,line,text:true,voice:route+'.'+i}));
    const backdrop=new Image();backdrop.src='assets/story/open-wide/approach.png';
    const art={
      prepare(){},glow(){},lights(){},front(){},
      far({ctx:c,story:s,calm}){
        c.fillStyle='#060c18';c.fillRect(0,0,W,H);
        const slide=calm?.5:.5+.5*Math.sin(s.age*.105-1.5);
        // Mission 18 stops short of the white tower at the edge of its picture.
        plate(c,backdrop,index,-(route==='blind'?126:322)*slide,-14,1282,568);
        c.fillStyle='#05071668';c.fillRect(0,0,W,H);
        if(!calm){
          c.save();c.fillStyle=color;
          for(let i=0;i<60;i++){
            const k=1+i%4;c.globalAlpha=.1*k;
            c.fillRect(970-((i*192.69+s.age*65*k)%990),i*937%540,k*1.5,1)
          }
          c.restore()
        }
        return true
      }
    };
    const stageTitle=name.toUpperCase();
    function start(base,saved){
      const stage={...base,id:115+index,story:route,name:stageTitle,previewNumber:15+index,
        sector:'THE THRONE',accent:color,briefing:script.entry[1],hazardLabel:script.verb,
        zones:[{...base.zones[0],name:stageTitle,note:script.verb,wild:[]}]};
      return {stage,pack:{calls},art,zone:0,phase:'run',now:0,age:0,hush:1,marks:new Set(),
        count:saved?.count||0,clean:saved?.clean||0,wave:0,patrol:1.1,rest:2.6,target:null,trail:[],echo:270,beam:null}
    }
    function checkpoint(s){return {count:s.count,clean:s.clean}}
    function createTarget(s,p){
      const n=s.count,y=lanes[n];
      if(index===0){
        const step=Math.min(n,9),hp=5+step*.6+(n>=5?3:0);
        return {x:940,y,age:0,hp,max:hp,limit:6.8-step*.15}
      }
      if(index===1)return {x:760,y,age:0,lock:0,arm:0,blast:0};
      if(index===2)return {x:1030,y,age:0,hp:4+n*.45,max:4+n*.45};
      return {x:scans[n][0],y:scans[n][1],age:0,scan:0,armor:{x:748,y:scans[n][1],hp:11+n*2,max:11+n*2}}
    }
    function complete(s,a,clean=true){
      const o=s.target;
      if(clean){a.reward(o.x,o.y,color);s.clean++}
      s.target=null;s.count++;s.rest=index===3?2.3:1.35;
      if(s.count===goal){s.phase='exit';s.wait=0;leave(s,a,0);return}
      if(s.count===Math.floor(goal/2)){
        s.beam=null;s.patrol=s.age+1.3;s.rest=2.6;a.midway()
      }
    }
    // The last words are finished before the scene cuts away.
    function leave(s,a,dt){
      s.wait+=dt;if(s.left||a.talking?.()&&s.wait<12)return;
      s.left=true;a.finish()
    }
    function shoot(o,shots,a){
      for(const b of shots){
        if(b.dead||Math.abs(b.x-o.x)>31+b.r||Math.abs(b.y-o.y)>33+b.r)continue;
        b.dead=true;o.hp-=b.d||1;a.hit(b.x,b.y,color);
        if(o.hp<=0)break
      }
    }
    function update(s,p,shots,dt,a){
      s.age+=dt;
      if(s.phase==='exit'){leave(s,a,dt);return}
      if(s.age>.7&&s.count<2)s.marks.add('run0');
      if(s.count>=2)s.marks.add('run1');
      if(s.count>=Math.ceil(goal*.55))s.marks.add('run2');
      if(s.count===goal-1)s.marks.add('run3');
      // Leave the tooth corridor readable and let the pilot finish the pass.
      const crossing=index===2&&s.target&&s.target.x-p.x<350;
      if(crossing)s.patrol=Math.max(s.patrol,s.age+1.2);
      if(s.age>=s.patrol){
        const n=s.wave++,pattern=[[0,1,0,2],[0,2,1,0],[1,0,1,2],[0,1,2,0]][index];
        a.wave(pattern[n%4],[.34,.62,.55,.29][(n+index)%4]);s.patrol=s.age+(s.count>=goal/2?3.7:4.6)
      }
      if(index===1){
        s.trail.push({y:p.y,at:s.age});while(s.trail.length>1&&s.trail[1].at<=s.age-1.5)s.trail.shift();
        s.echo=s.trail[0].y
      }
      if(index===3){
        if(!s.beam&&s.age>2)s.beam={age:0,y:p.y};
        const b=s.beam;
        if(b){
          b.age+=dt;
          if(b.age<1.8)b.y=p.y;
          else if(b.age>=2.95&&b.age<3.36&&Math.abs(p.y-b.y)<29&&!b.hit){
            b.hit=true;if(!a.strike('searchlight'))return
          }
          if(b.age>4.65)s.beam=null
        }
      }
      if(!s.target){
        // A quiet stretch of the reef, for as long as they have something to tell each other.
        if(index===1&&s.count===2&&a.talking?.()&&(s.quiet=(s.quiet||0)+dt)<34){s.patrol=s.age+1.4;return}
        s.rest-=dt;if(s.rest>0)return;
        s.target=createTarget(s,p);a.cue()
      }
      const o=s.target;o.age+=dt;
      if(index===0){
        o.x=Math.max(545,940-o.age*132);
        shoot(o,shots,a);
        if(o.hp<=0){complete(s,a);return}
        if(o.age>o.limit){
          if(!a.strike('clamp'))return;
          s.target=null;s.rest=1.1
        }
      }else if(index===1){
        if(!o.lock){
          o.arm=sat(o.arm+dt*(Math.abs(p.y-o.y)<=41?2.7:-3));
          if(o.arm===1){o.lock=s.age;a.cue()}
        }else{
          o.blast=s.age-o.lock;
          if(o.blast>=1.5&&!o.fired){
            o.fired=true;o.clean=Math.abs(p.y-o.y)>52;
            if(!o.clean&&!a.strike('mine'))return;
            a.hit(o.x,o.y,color)
          }
          if(o.blast>=2.05)complete(s,a,o.clean)
        }
      }else if(index===2){
        o.x-=dt*(158+s.count*4);
        if(o.hp>0)shoot(o,shots,a);
        if(!o.passed&&o.x<=p.x+20){
          o.passed=true;o.clean=o.hp<=0&&Math.abs(p.y-o.y)<69;
          if(!o.clean&&!a.strike('fang'))return
        }
        // Once the fang is behind the fighter it can no longer change the result.
        if(o.passed&&o.x<p.x-96)complete(s,a,o.clean)
      }else{
        if(o.armor.hp>0){
          shoot(o.armor,shots,a);
          if(o.armor.hp<=0)a.hit(o.armor.x,o.y,color);
          return
        }
        const inside=Math.hypot(p.x-o.x,p.y-o.y)<=62;
        // A clean dodge of a locked searchlight preserves the scan.
        const evading=s.beam&&s.beam.age>=1.8&&s.beam.age<3.36&&!s.beam.hit;
        o.scan=sat(o.scan+dt*(inside?.39:evading?0:-.06));
        if(o.scan===1)complete(s,a)
      }
    }
    function objective(s){
      const o=s.target;
      if(s.phase==='exit')return 'THE WAY IS CLEAR';
      if(!o)return ['NEXT CLAMP','NEXT MINE','NEXT ROOT','NEXT SCAN'][index]+'  /  '+(s.count+1)+' OF '+goal;
      const hint=['SHOOT THE CLAMPS',o.fired?(o.clean?'ECHO HIT':'MINE FIRED'):o.lock?'BREAK AWAY':'MATCH THE MINE LANE',
        o.passed?'CLEAR THE TEETH':o.hp<=0?'FLY THROUGH':'SHOOT THE ROOT',s.beam?.age>=1.8&&s.beam.age<3.36?'DODGE THE BEAM':o?.armor?.hp>0?'SHOOT THE COVER':'HOLD INSIDE THE RING'][index];
      return hint+'  '+s.count+' / '+goal
    }
    function draw(c,s,p,still,fighter,skin){
      const o=s.target,t=still?0:s.age;
      c.save();c.lineJoin='round';c.lineCap='round';
      function line(x,y,u,v,ink,w){
        c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
      }
      function ring(x,y,r,ink,width,end=1){
        c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.arc(x,y,r,-tau/4,tau*(end-.25));c.stroke()
      }
      function label(x,y,text,ink=color){
        c.font='bold 13px Oxanium, sans-serif';c.textAlign='center';const w=c.measureText(text).width+20;
        c.fillStyle='#020619eb';c.fillRect(x-w/2,y-16,w,23);c.fillStyle=ink;c.fillText(text,x,y)
      }
      function disc(x,y,r,fill){
        c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
      }
      function rotor(x,y,spin){
        c.save();c.translate(x,y);c.rotate(spin);
        for(let i=0;i<8;i++){
          c.rotate(tau/8);line(0,21,0,38,'#090a19',13);line(0,24,0,36,color,5);line(0,25,0,29,'#ffffff',3)
        }
        disc(0,0,28,'#131426');ring(0,0,26,color,2);
        ring(0,0,19,'#485674',4);disc(0,0,12,color);disc(0,0,6,'#ffffff');c.restore()
      }
      if(index===0){
        for(let i=-1;i<=1;i++)line(0,470+i*4,960,414+i*4,['#313044','#e2e3ec','#58566e'][i+1],4);
        if(o){
          const {x,y}=o,u=o.age/o.limit;
          for(const sign of [-1,1]){
            const dx=sign*(46-u*19);
            for(const [ink,w] of [['#130f19',18],['#d08737',11],['#ffdc7b',3]]){
              line(x,y+5,x+dx,y+35,ink,w);line(x+dx,y+35,x+dx*.6,y+60,ink,w)
            }
          }
          rotor(x,y,t);ring(x,y,46,'#171426',6);ring(x,y,46,u>.7?'#ff5268':color,4,u);
          label(Math.min(871,x),y-58,u>.62?'CUT  /  '+(o.limit-o.age).toFixed(1)+'s':s.count<5?'CUT CLAMP':'HEAVY CLAMP',u>.62?'#ffac8d':color)
        }
      }
      if(index===1){
        c.save();c.translate(518,s.echo);c.globalAlpha=.68;fighter(c,skin,0,t,still);c.restore();
        ring(518,s.echo,45,'#fff7e9',2,.83);
        if(o){
          const hot=!!o.lock,ink=hot?'#ff9664':color,y=o.y;
          if(o.fired){
            line(0,y,854,y,'#ccfaffb0',77);
            label(520,y+6,o.clean?'ECHO HIT':'BREAK AWAY SOONER',o.clean?'#87ffe1':'#ff967e')
          }
          else{
            for(let i=0;i<12;i++){
              const angle=i*tau/12+t*.45;
              line(o.x,y,o.x+43*Math.cos(angle),y+43*Math.sin(angle),'#baeaff',2)
            }
            rotor(o.x,y,-t);ring(o.x,y,52,ink,6,hot?1-o.blast/1.5:o.arm);
            label(o.x,y-62,hot?'DODGE  /  '+(1.5-o.blast).toFixed(1):'LINE UP HERE',ink);
            if(hot){
              const dir=y>270?-1:1;
              for(const x of [100,190,280]){
                line(x-12,y+dir*60,x,y+dir*74,'#99ffdf',4);
                line(x+12,y+dir*60,x,y+dir*74,'#99ffdf',4)
              }
            }
          }
        }
      }
      if(index===2&&o){
        const {x,y}=o;
        for(const sign of [-1,1]){
          const tip=y+sign*79,base=sign===-1?-12:552;
          const g=c.createLinearGradient(x-27,tip,x+32,tip);
          for(const [n,col] of [[0,'#472857'],[.33,'#eddbbc'],[.49,'#fff0d8'],[1,'#714667']])g.addColorStop(n,col);
          c.fillStyle=g;c.strokeStyle='#180e2a';c.lineWidth=4;
          c.beginPath();c.moveTo(x-53,base);c.quadraticCurveTo(x-30,tip+sign*56,x+14,tip);
          c.quadraticCurveTo(x+31,tip+sign*42,x+47,base);c.closePath();c.fill();c.stroke();
          for(let j=0;j<5;j++)line(x-41,base-sign*(30+j*16),x+29,base-sign*(47+j*16),'#42254b',6)
        }
        if(o.hp>0){
          line(x+9,y-77,x+9,y+77,'#6b3684',19);line(x+9,y-77,x+9,y+77,color,5);
          rotor(x,y,t);label(x,y-53,'ROOT')
        }else{
          for(const sign of [-1,1])line(x-65,y+sign*70,x+54,y+sign*70,'#78ffca',3);
          for(let j=-1;j<=1;j++){
            const a=x+j*19;line(a-9,y-14,a+3,y,'#9efbd8',4);line(a+3,y,a-9,y+14,'#9efbd8',4)
          }
        }
      }
      if(o&&o.hp>0){
        c.fillStyle='#110a22';c.fillRect(o.x-32,o.y+41,64,8);
        c.fillStyle=color;c.fillRect(o.x-31,o.y+42,62*o.hp/o.max,6)
      }
      if(index===3){
        const b=s.beam;
        if(b&&b.age<3.36){
          const locked=b.age>=1.8,hot=b.age>=2.95,ink=locked?'#ff805e':'#ffc778';
          if(hot){
            c.fillStyle='#ffaf6caa';c.fillRect(0,b.y-29,W,58);
            for(const dy of [-29,29])line(0,b.y+dy,W,b.y+dy,ink,2);
            line(0,b.y,W,b.y,'#fffce8',13)
          }
          disc(884,b.y,35,'#07151b');ring(884,b.y,30,ink,3);
          disc(884,b.y,18,ink);line(874,b.y,896,b.y,'#ffffff',6);ring(884,b.y,48,ink,4,sat(b.age/2.95));
          label(869,b.y>380?b.y-59:b.y+66,locked?'BREAK AWAY':'TRACKING',ink)
        }
        if(o){
          if(o.armor.hp>0){
            const {x,y,hp,max}=o.armor;
            c.save();c.translate(x,y);c.fillStyle='#241707';c.strokeStyle='#ffc673';c.lineWidth=5;
            c.beginPath();for(let j=0;j<6;j++)c.lineTo(37*Math.cos(tau*j/6),37*Math.sin(tau*j/6));
            c.closePath();c.fill();c.stroke();disc(0,0,17,'#ffc673');line(-10,0,10,0,'#351b00',5);
            ring(0,0,46,'#fff0ac',5,hp/max);label(0,-55,'BREAK COVER','#ffd98b');c.restore()
          }else{
          c.fillStyle='#093f3c52';c.beginPath();c.arc(o.x,o.y,62,0,tau);c.fill();
          ring(o.x,o.y,62,'#baffec',2);ring(o.x,o.y,55,color,6,o.scan);
          for(let i=0;i<4;i++){
            const a=t*.5+tau*i/4;line(o.x+60*Math.cos(a),o.y+60*Math.sin(a),o.x+72*Math.cos(a),o.y+72*Math.sin(a),color,4)
          }
          label(o.x,o.y-78,(b&&b.age>=1.8&&b.age<3.36&&!b.hit?'SCAN SAFE':'SCAN 0'+(s.count+1))+'   '+Math.floor(o.scan*100)+'%')
          }
        }
      }
      c.restore()
    }
    function film(load,fighter){
      const exit=load('open-wide/breach.png');
      const dialogue=lines=>lines.map((line,i)=>[i*2.3,i?'MARA':'KIRA',line]);
      return {art:{},verb:script.verb,entry:dialogue(script.entry),exit:dialogue(script.exit),
        description:{entry:name+' / '+script.verb,exit:script.desc},sheets:mode=>[mode==='entry'?backdrop:exit],
        draw(c,mode,t,clock,still,{sparks}){
          const opening=mode==='entry',u=still?.5:sat(t/5),k=1+(opening?u:1-u)*.12;
          plate(c,opening?backdrop:exit,index,700*(1-k),280*(1-k),1400*k,560*k);
          if(opening){
            c.save();c.translate(240+u*455,310-u*80);c.scale(2.1,2.1);fighter(c,0,0,clock,still);c.restore()
          }else if(!still&&index<3)sparks(c,t,480,240,68,true)
        }}
    }
    return {index,calls,film,start,checkpoint,update,draw,objective,result:s=>s.clean+' / '+goal}
  }
  root.StarfighterApproach={missions,create}
})(window);

