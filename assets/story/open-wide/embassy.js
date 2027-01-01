/* Wrong Way Home / Silent Embassy. Live objects use the campaign's ships and impact effects. */
(function(root){
  'use strict';
  const crew={
    kira:['KIRA  //  PEREGRINE','visor',[777,232]],
    sen:['DR. SEN  //  RESEARCH','sen',[1005,212]],
    launch:['AMBASSADOR  //  LAUNCH','ambassador',[760,150]]
  };
  function call(id,key,on,line){
    const [name,art,at]=crew[key];
    return {name,art,at,line,on,voice:'SE.'+id,text:true}
  }
  const calls=[
    call(1,'sen','bait','It copies every move. Take it up under that wreck.'),
    call(2,'kira','baited','Going down. You stay up there.'),
    call(3,'launch','cover','Each gun gets one shot. Let the big one fire.'),
    call(4,'kira','spent','Then we hide behind it.'),
    call(5,'launch','strings','See those pink cables? That’s all that holds them up.'),
    call(6,'kira','guard','They sent you an honor guard.'),
    call(7,'launch','salute','Drop the cruiser. I’ll take the salute.'),
    call(8,'launch','rescue','It’s got a tube through my engine. I can still give you reverse.'),
    call(9,'sen','named','Clear the guardians. Flip your Force for the ones behind you.'),
    call(10,'launch','reverse','Full reverse! Shoot the root!'),
    call(11,'kira','chase','Mercy Four, break off! That’s not me!')
  ];
  const clamp=n=>Math.min(1,Math.max(0,n));
  const pink='#ff77bd',gold='#ffdb80',ice='#8ef5ff';
  function create(zone){
    return {phase:['echo','strings','court','chase'][zone],age:0,history:[],echoY:288,lock:0,
      next:1.7,fall:0,hits:0,cool:0,wing:[],pass:0,boost:0}
  }
  function objective(s){
    const a=s.raid;
    switch(a.phase){
      case 'echo':return a.fall?'ECHO PINNED':a.lock?'DIVE AND SHOOT THE RELEASE':a.high?'DIVE BELOW ECHO':'FLY HIGH TO BAIT ECHO';
      case 'fleet':return s.order?'DODGE THE SALVO':'SPENT HULLS BLOCK FIRE';
      case 'strings':return 'CUT THE PINK STRINGS';
      case 'drop':return a.fall?'CLEAR THE DROP':a.hits===2?(a.ready?'FIRE NOW  /  DROP THE CRUISER':'HOLD FOR THE GOLD SIGNAL'):'FRAY THE CABLE  /  '+a.hits+' OF 2';
      case 'root':return 'SHOOT THE TUBE ROOT';
      case 'chase':return 'FOLLOW THE BLUE TRAIL';
      default:return 'FREE THE LAUNCH'
    }
  }
  // Count impacts rather than damage so a single Force volley cannot cut all three strands.
  function strike(a,x,y,shots,act){
    if(a.cool>0)return false;
    const hit=shots.find(q=>!q.dead&&!q.pod&&!q.bit&&!q.missile&&Math.hypot(x-q.x,y-q.y)<26+q.r);
    if(!hit)return false;
    hit.dead=true;a.cool=.24;act.hit(x,y);return true
  }
  function bait(s,a,p,dt,shots,act){
    p.x=Math.min(p.x,415);
    if(a.fall){
      a.fall+=dt;
      if(a.fall>=.47&&!a.crash){a.crash=true;act.crash(642,a.echoY)}
      if(a.fall>1.55)act.pin('ambush',()=>{
        s.raid={...create(0),phase:'fleet'};s.row=1;s.next=0;s.marks.add('cover');
        s.raid.cover=act.addHusk(6,518,270,{speed:0,size:218});
        for(const y of [126,270,414])act.addHusk(1,870,y,{speed:19});
        p.inv=1.5
      });
      return
    }
    s.marks.add('bait');
    if(!a.history.length)a.history.push([-2,a.echoY]);
    a.history.push([a.age,p.y]);
    while(a.history.length>1&&a.history[1][0]<=a.age-1.45)a.history.shift();
    const copy=a.history[0][1];
    if(!a.lock){
      a.echoY+=Math.max(-320*dt,Math.min(320*dt,Math.max(170,copy)-a.echoY));
      if(p.y<185)a.high=a.age;
      if(a.high&&a.age-a.high>3)a.high=0;
      if(a.high&&copy<185&&p.y>245){a.lock=3.4;s.marks.add('baited')}
    }
    if(a.lock){
      a.lock=Math.max(0,a.lock-dt);
      if(!a.lock)a.high=0;
      if(p.y>255&&strike(a,615,354,shots,act))a.fall=dt
    }
    if(a.age>=a.next){
      a.next=a.age+1.85;
      for(const da of [-.19,0,.19])act.volley(600,a.echoY,Math.PI+da)
    }
  }
  function procession(a,act){
    a.pass++;a.fall=0;a.crash=false;a.kills=0;a.hits=0;a.cool=.45;a.wing=[];
    for(let i=0;i<4;i++)for(const y of [320,394])a.wing.push(act.wing(1150+i*62,y,y===320?0:.55))
  }
  function drop(s,a,p,dt,shots,act){
    p.x=Math.min(405,p.x);
    if(a.age>2.35)s.marks.add('salute');
    if(!a.pass)procession(a,act);
    const alive=a.wing.filter(e=>!e.dead&&e.hp>0);
    if(!a.fall){
      // Aim for the whole formation. Lead by gun travel plus the cruiser's fall.
      const lead=98*(.57+(642-p.x-35-26)/620);
      const center=(alive[0]?.x+alive[alive.length-1]?.x)/2;
      a.ready=Math.abs(center-lead-642)<54;
      // On a repeat pass, catch premature hits on the last strand until
      // at least one ship will actually be under the falling cruiser.
      a.early=a.hits===2&&a.pass>1&&alive.length&&alive[0].x>642+150+98*.57;
      if(a.early){
        for(const q of shots)if(!q.dead&&Math.hypot(q.x-642,q.y-102)<26+q.r)q.dead=true
      }
      if(!a.early&&strike(a,642,102,shots,act)&&++a.hits===3)a.fall=dt;
      if(!a.fall&&alive.every(e=>e.x<425)){act.clear();procession(a,act)}
      return
    }
    a.fall+=dt;
    if(!a.crash&&a.fall>.57){
      a.crash=true;act.crash(642,353);
      for(const e of alive)if(Math.abs(e.x-642)<157){act.crush(e);a.kills++}
      s.drops=a.kills
    }
    if(a.fall>1.58){
      if(a.kills)act.pin('procession',()=>act.enterEmbassy(2));
      else{act.clear();procession(a,act)}
    }
  }
  function update(s,p,dt,shots,act){
    const a=s.raid;a.age+=dt;a.cool=Math.max(0,a.cool-dt);
    s.fade=Math.max(0,s.fade-dt);
    if(a.phase==='echo')return bait(s,a,p,dt,shots,act);
    if(a.phase==='fleet'||a.phase==='strings'){
      const fleet=a.phase==='fleet';
      if(fleet){
        if(a.age>4&&a.cover.state==='dead')act.wakeHusk(a.cover);
        if(a.cover.state==='spent')s.marks.add('spent');
        if(a.age>8)a.cover.speed=72;
        if((a.age>2.2&&s.orders===0)||(a.age>11&&s.orders===1))act.startOrder();
        if(a.age>1&&a.age<16&&s.now>=s.next)act.sendFleet()
      }else{
        if(!s.row){s.marks.add('strings');s.bag=['top','march','gate','loop','bottom','march']}
        if(a.age<15&&s.now>=s.next)act.sendStrings();
        if(a.age>7&&s.orders===1)act.startOrder()
      }
      act.field(dt);
      if(fleet&&a.age>=21)act.enterEmbassy(1);
      if(!fleet&&a.age>=20){
        act.clear();s.raid={...create(1),phase:'drop'};s.marks.add('guard')
      }
      return
    }
    if(a.phase==='drop')return drop(s,a,p,dt,shots,act);
    if(a.phase==='court'){s.marks.add('rescue');act.updateCourt(dt)}
    if(a.phase==='chase'){
      s.marks.add('chase');
      if(a.age>=a.next&&a.next<8){
        act.gate();
        const y=a.next<4?145:394;
        for(let i=0;i<3;i++)act.wing(990+i*57,y,i*.28);
        a.next+=3.25
      }
      if(a.age>=11.5)act.finish()
    }
  }
  function sever(s,b,p,shots,dt,act){
    const a=s.raid;
    p.x=Math.min(414,p.x);if(a.boost)p.inv=1;
    b.y+=(270-b.y)*dt*5;b.x+=(794-b.x)*dt*5;
    if(a.boost){a.boost+=dt;return a.boost>.78}
    if(a.age>.4&&strike(a,b.x-113,b.y+33,shots,act)&&++a.hits===3){
      act.crash(b.x-113,b.y+33);a.boost=dt
    }
    if(a.age>=a.next){
      for(const angle of [-.32,0,.32])act.volley(b.x-99,b.y+30,Math.PI+angle);
      a.next+=1.9
    }
    return false
  }
  function tag(c,x,y,label,color){
    c.save();c.textAlign='center';c.font='bold 12px monospace';
    const w=c.measureText(label).width+20;
    c.fillStyle='#090619ed';c.fillRect(x-w/2,y-13,w,21);
    c.fillStyle=color;c.fillRect(x-w/2,y-13,3,21);c.fillText(label,x,y+2);c.restore()
  }
  function line(c,color,width,...xy){
    c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function target(c,x,y,active,n=1){
    const color=active?gold:pink;
    c.save();c.setLineDash([8,9]);line(c,color+'88',1,0,y,x-26,y);c.setLineDash([]);
    c.fillStyle='#15071bd4';c.beginPath();c.arc(x,y,23,0,2*Math.PI);c.fill();
    for(let i=0;i<n;i++){
      const t=2*Math.PI*i/n;
      c.beginPath();c.arc(x,y,22,t+.08,t+2*Math.PI/n-.08);
      c.lineWidth=3;c.strokeStyle=color;c.stroke()
    }
    c.shadowColor=pink;c.shadowBlur=12;c.fillStyle=color;c.translate(x,y);c.rotate(Math.PI/4);c.fillRect(-7,-7,14,14);c.restore()
  }
  function launch(c,x,y,power){
    c.save();c.translate(x,y);
    for(const flip of [-1,1]){
      c.save();c.scale(1,flip);
      c.beginPath();c.moveTo(-26,3);c.lineTo(24,3);c.quadraticCurveTo(8,29,-31,40);c.lineTo(-14,15);c.closePath();
      c.fillStyle='#bb6621';c.fill();c.strokeStyle=gold;c.lineWidth=1.6;c.stroke();
      for(let i=0;i<3;i++)line(c,gold,1,-12+i*12,6,-21+i*10,34-i*5);
      c.restore()
    }
    c.beginPath();c.moveTo(-56,3);c.lineTo(-9,-10);c.lineTo(33,-7);c.lineTo(44,5);c.lineTo(0,10);c.closePath();
    c.fillStyle='#fdf9ee';c.fill();c.strokeStyle='#a9742b';c.lineWidth=2;c.stroke();
    line(c,'#372a40',5,-31,3,4,-2,33,0);
    line(c,ice,2,-12,-1,1,-2);c.shadowColor=ice;c.shadowBlur=10;
    line(c,ice,power?6:2,38,4,power?140:58,4);c.restore()
  }
  function draw(c,s,b,calm,fighter,skin){
    const a=s.raid;if(!a)return;
    c.save();
    if(a.phase==='echo'){
      if(!a.fall){
        line(c,'#291c37',8,685,0,685,340,615,354);
        line(c,pink,3,685,0,685,340,615,354);
        target(c,615,354,a.lock);tag(c,615,400,a.lock?'FIRE  /  RELEASE':'RELEASE LOCKED',a.lock?gold:pink);
        if(!a.high&&!a.lock){
          c.fillStyle='#79ffff18';c.fillRect(0,72,410,113);
          tag(c,307,132,'↑  FLY HIGH',ice)
        }else tag(c,300,327,'↓  DIVE',gold)
      }
      if(!a.crash){
        c.save();c.translate(642,a.echoY);c.scale(-1.45,1.45);fighter(c,skin,0,a.age,calm);c.restore();
        tag(c,763,a.echoY,'ECHO  +1.45s',pink)
      }
      s.art.hull(c,7,652,55+560*a.fall*a.fall,282,.07+a.fall*.6,.12)
    }else if(a.phase==='fleet'&&a.cover.x>130){
      const h=a.cover;
      tag(c,h.x,h.y+77,h.state==='spent'?'COVER':h.state==='dead'?'FIRE TO WAKE':'MOVE!',h.state==='spent'?ice:pink)
    }else if(a.phase==='drop'&&a.pass){
      s.art.hull(c,9,642,234+365*a.fall*a.fall,290,-.055+a.fall*.26,.24);
      if(!a.fall){
        c.fillStyle=(a.ready?gold:pink)+'1c';c.fillRect(485,281,314,163);
        for(const x of [485,799])line(c,a.ready?gold:pink,2,x,260,x,444);
        for(let i=a.hits;i<3;i++)line(c,pink,3,628+i*14,0,642,102,614+i*28,184);
        target(c,642,102,a.ready,3-a.hits);
        tag(c,796,104,a.hits<2?'FRAY  /  '+a.hits+' OF 2':a.ready?'FIRE NOW':'HOLD FIRE',a.ready?gold:pink);
        tag(c,642,465,a.pass>1?'ANOTHER PASS':'DROP ZONE',ice);
        if(a.hits===2){
          line(c,a.ready?gold:ice,2,490,114,591,114);
          tag(c,355,114,a.ready?'FIRE NOW':'WAIT FOR GOLD',a.ready?gold:ice)
        }
      }
    }else if((a.phase==='court'||a.phase==='root')&&!b?.hidden){
      const root=a.phase==='root',x=(b?.x??794)-113,y=(b?.y??270)+33;
      const lx=x-154-1050*a.boost*a.boost,ly=y-90;
      if(!a.boost){
        c.beginPath();c.moveTo(lx+35,ly+4);c.bezierCurveTo(x-83,ly+4,x-118,y+55,x,y);
        for(const [color,w] of [['#100e24',13],['#866289',9],[pink,4]]){
          c.strokeStyle=color;c.lineWidth=w;c.stroke();c.setLineDash([7,3])
        }
        c.setLineDash([]);
        if(root){target(c,x,y,true,3-a.hits);tag(c,x,y+50,'ROOT  /  '+(3-a.hits),gold)}
      }
      launch(c,lx,ly,root)
    }else if(a.phase==='chase'){
      const x=612+a.age*32,y=125+Math.sin(a.age*1.42)*109+125;
      c.beginPath();c.moveTo(x-32,y);c.bezierCurveTo(x-180,y-90,x-670,520,x-900,183);
      for(const [width,color] of [[13,'#28cefe33'],[5,'#39baff88'],[1.7,ice]]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke()
      }
      c.translate(x,y);c.scale(1.45,1.45);fighter(c,skin,0,a.age,calm)
    }
    c.restore()
  }
  // Bake the solar granulation once, independently of combat RNG.
  let corona;
  function makeCorona(){
    const sheet=root.document.createElement('canvas');sheet.width=640;sheet.height=400;
    const c=sheet.getContext('2d');
    if(!c.createImageData)return null;
    const pixels=c.createImageData(640,400),grain=new Float32Array(65536);
    let seed=135;
    for(let i=0;i<grain.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;grain[i]=seed/4294967296
    }
    const sample=(x,y)=>grain[(x&255)+((y&255)<<8)];
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y);
      let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
      return (sample(i,j)*(1-u)+sample(i+1,j)*u)*(1-v)+(sample(i,j+1)*(1-u)+sample(i+1,j+1)*u)*v
    }
    for(let j=0;j<400;j++)for(let i=0;i<640;i++){
      const x=i*1.5-850,y=j*1.5-663,d=Math.sqrt(x*x+y*y);
      if(d>690)continue;
      const u=i+27*noise(i/66,j/60),v=j+24*noise(i/52,j/80);
      const f=.45*noise(u/26,v/16)+.26*noise(u/12,v/5)+.17*noise(u/4,v/2)+.12*noise(i,j);
      const heat=clamp((f-.28)*2.3),edge=clamp(1-Math.abs(d-562)/19);
      const n=(i+j*640)*4;
      pixels.data[n]=137+164*heat;
      pixels.data[n+1]=24+117*heat*heat+edge*95;
      pixels.data[n+2]=12+edge*38;
      pixels.data[n+3]=d<560?116:200*clamp(1-(d-560)/128)*heat*heat
    }
    c.putImageData(pixels,0,0);return sheet
  }
  function sun(c,t,calm){
    c.save();c.fillStyle='#160e27';c.fillRect(0,0,960,540);
    for(let i=0;i<110;i++){
      c.fillStyle=i%3?'#f2ac94':'#ffffff';c.fillRect((i*133.63+1920-(calm?0:t*73))%960,(i*i*7.2)%540,1.4,1.4)
    }
    c.translate(850,663);
    const g=c.createRadialGradient(0,0,100,0,0,825);
    for(const [k,v] of [[0,'#5e1622'],[.54,'#952627'],[.67,'#ff8d21'],[.686,'#fff8aa'],[.7,'#ff9433'],[.76,'#f8411666'],[1,'#bd225500']])g.addColorStop(k,v);
    c.fillStyle=g;c.fillRect(-850,-663,960,540);
    if(corona===undefined)corona=makeCorona();
    if(corona)c.drawImage(corona,-850,-663,960,600);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<34;i++){
      const u=i%17,k=(calm?0:Math.sin(t*.93+u*.1)*6);
      c.save();c.rotate(i<17?-.36:-.95);
      c.beginPath();c.moveTo(-58+u,-551);
      c.bezierCurveTo(-132+u*3,-680+k,30+u*2,-715+u*4-k,78+u,-542);
      c.strokeStyle='#ff65151f';c.lineWidth=1.8;c.stroke();c.restore()
    }
    c.restore()
  }
  function film(load){
    const hull=load('open-wide/embassy.png'),lights=load('open-wide/lights.png'),echo=load('open-wide/necropolis.png');
    const duration={entry:4.5,ambush:5.5,procession:3.4,ending:21};
    const titles={entry:'SILENT EMBASSY',ambush:'ELEVEN HOURS',procession:'HONOR GUARD',ending:'FOLLOW MY LIGHTS'};
    const alt={entry:'Echo races ahead into the fleet',ambush:'The Ambassador signals for silence as a rivet hits a warship',
      procession:'A cruiser drops through the honor guard',ending:'A false Peregrine leads Mercy Four toward the solar gate'};
    const entry=[
      [0,'DR. SEN  /  RESEARCH','Your double just overtook us.'],
      [2,'KIRA  /  PEREGRINE','Good. See that wreck hanging up there?','kira']
    ];
    const ambush=[
      [0,'AMBASSADOR  /  PRIVATE CHANNEL','Shhhhh.'],
      [1.65,'PEREGRINE  /  HULL CAM','[ One loose rivet. ]'],
      [2.7,'FLEET  /  OPEN CHANNEL','Tink.'],
      [3.38,'AMBASSADOR  /  PRIVATE CHANNEL','I had them like that for eleven hours.']
    ];
    const procession=[
      [0,'KIRA  /  PEREGRINE','How was that?','kira'],
      [1.32,'AMBASSADOR  /  LAUNCH','You can skip the speeches.']
    ];
    const ending=[
      [0,'AMBASSADOR  /  LAUNCH','I’m clear!'],
      [2.25,'KIRA  /  PEREGRINE','Mercy Four. Follow my lights.','kira'],
      [4.7,'MERCY FOUR  /  BRIDGE','Right behind you, Peregrine.'],
      [7,'KIRA  /  PEREGRINE','Sen, kill my mic.','kira'],
      [8.65,'DR. SEN  /  RESEARCH','It’s off.'],
      [10.3,'PEREGRINE  /  TRANSMITTING','[ Kira starts to laugh. ]'],
      [12.06,'PEREGRINE  /  SIGNAL LOST','[ The canopy bursts. ]'],
      [13.65,'PEREGRINE  /  TRANSMITTING','[ The laugh continues. ]'],
      [15.55,'MERCY FOUR  /  BRIDGE','All ships, on her lights.'],
      [18.18,'CONDUCTOR  /  OPEN CHANNEL','Thank you for the introduction.']
    ];
    function sound(mode,prev,t,sfx){
      const cue=x=>prev<x&&t>=x;
      if(mode==='ambush'&&cue(2.7))sfx.voice(2400,1340,.18,'sine',.09);
      if(mode==='ambush'&&cue(3.1))root.StarfighterEmbassy.sounds.wake(sfx,true);
      if(mode==='procession'&&cue(.25)||mode==='ending'&&cue(.15))sfx.enemyBreak(true);
      if(mode==='ending'&&(cue(10.32)||cue(12.03)||cue(13.68)))root.StarfighterVigil.sounds.voice(sfx);
      if(mode==='ending'&&cue(15.55))sfx.launch()
    }
    function draw(c,mode,t,clock,calm,{glow,sparks,lit}){
      function frame(sheet,i,x=700,y=280,z=1){
        const h=sheet.naturalHeight/3;
        if(calm)z=1;
        c.drawImage(sheet,0,h*i+4,sheet.naturalWidth,h-8,x*(1-z),y*(1-z),1400*z,560*z)
      }
      c.save();
      if(mode==='entry')frame(echo,2,870,245,1+t*.065);
      else if(mode==='ambush'){
        frame(hull,0);
        if(t>1&&t<2.76){
          const u=clamp((t-1)/1.7),x=430+652*u,y=192+156*u;
          c.save();c.translate(x,y);c.rotate(calm?0:t*6);c.fillStyle='#98aac6';c.fillRect(-8,-3,16,6);
          c.fillStyle='#ffefcb';c.fillRect(7,-6,3,12);c.restore()
        }
        if(t>=2.7){
          if(!calm)sparks(c,t-2.7,1082,348,50,true);
          for(let i=0;i<22;i++)glow(c,1090-i*24,347-i*5,29,'#ff1479',clamp((t-2.7-i*.035)*5))
        }
      }else if(mode==='procession'){
        frame(hull,1,680,255,1+.21*(1-clamp(t/1.4)));
        if(!calm)sparks(c,t,795,313,114,true)
      }else if(t<2.25)frame(hull,2,605,310,1+.15*(1-t/2.25));
      else if(t<9.48)frame(lights,0,238,355,1+.46*(1-clamp((t-2.25)/5.3)));
      else if(!lit||t<12)frame(lights,1,698,246,1+.27*clamp((t-9.48)/2.52));
      else if(t<13.65){
        frame(echo,1,775,203,1+(t-12)*.08);
        if(!calm)glow(c,525,225,663,'#c7fdff',1-clamp((t-12)*3))
      }else frame(lights,2,939,304,1+.52*(1-clamp((t-13.65)/5.9)));
      c.restore()
    }
    return {entry,ambush,procession,ending,duration,titles,alt,art:{},sound,draw,
      sheets:mode=>mode==='entry'?[echo]:mode==='ending'?[hull,lights,echo]:[hull]}
  }
  root.StarfighterAmbush={calls,create,update,objective,sever,draw,sun,film}
})(window);

