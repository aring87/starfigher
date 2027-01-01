/* Wrong Way Home / Kite Station. Only the film renderer uses the winch sheet. */
(function(root){
  'use strict';
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const u=sat(x);return u*u*(3-2*u)};
  const crew={
    mara:['MARA  //  KITE YARD','mara',[595,749]],
    kira:['KIRA  //  PEREGRINE','visor',[777,232]]
  };
  const calls=[
    ['mara','roof','They’re jumping for the cab! Sweep the roofs.'],
    ['kira','power','Main Street just went black.'],
    ['mara','lights','Hold your headlights on each switch. I’ll throw it.'],
    ['mara','clear','Last turn! Get ahead of us!'],
    ['mara','glass','Keep one grow lamp lit. That’s my sight for backing Nine in.'],
    ['mara','memory','Remember how many of those you broke?'],
    ['kira','storm','Four. The storm got the fifth.'],
    ['kira','wire','Climbers on the cable!'],
    ['mara','rush','I’ve got the drum spinning. Keep them off it!'],
    ['mara','spool','Spool feeds that shield. Hit the little one first!'],
    ['kira','open','Shield’s down. Taking the shot.'],
    ['mara','climb','Cable’s live. Give that hook some cover!']
  ].map(([key,on,line],id)=>{
    const [name,art,at]=crew[key];return {name,art,at,line,on,voice:'KS.'+id,text:true}
  });
  const switches=[[612,185],[664,331],[584,224]];
  const waves=[
    [.5,'line'],[2,'pull1'],[5.7,'climber'],[8.5,'dive1'],[11,'ring'],
    [13.4,'pull2'],[17,'climber'],[20,'line'],[22.5,'dive1'],[24,'pull1'],
    [27,'climber'],[28,'ring'],[30,'pull2'],[33.8,'dive2'],[36,'line']
  ];
  function create(){
    const convoy=new Image();convoy.src='assets/story/open-wide/convoy.png';
    let windowIndex=0;
    function createState(garden){
      windowIndex=0;
      return {age:0,dark:0,index:0,charge:0,next:13,pack:1,patrol:3.5,beat:0,road:0,train:350,garden}
    }
    function streetRun(s,d,p,dt,a){
      const u=d.age;
      s.pans.home=sat(u/34);s.lamp=1-d.dark;
      if(u>2)s.marks.add('roof');
      if(u>10)s.marks.add('power');
      if(u>12)s.marks.add('lights');
      if(u>=d.pack){a.pack(u<12?3:2);d.pack=u+(u<12?3.8:4.7)}
      if(u>=d.patrol){
        if(u<12)a.strafe(u<6?.34:.53);else a.jackal(150+60*d.index);
        d.patrol=u+5.9
      }
      const clear=d.index===3,exit=clear?u-d.next:0;
      d.dark=.91*ease((u-10.4)/.8)*(1-ease(exit/2));
      d.road+=dt*(clear?440:230-d.dark*72);
      d.train+=(350+130*ease(u/6)+d.index*39+560*ease(exit/4)-d.train)*Math.min(1,dt*4);
      if(clear){
        s.marks.add('clear');
        if(exit>4){
          Object.assign(d,createState(true));s.phase='watch';a.garden(s)
        }
      }else if(u>=d.next){
        const [x,y]=switches[d.index];
        // Keep the switch ahead of the cockpit even when a pilot flies all the way forward.
        p.x=Math.min(p.x,x-120);
        const aimed=Math.abs(p.y-y)<48&&a.lit(x,y);
        d.charge=sat(d.charge+dt*(aimed?1.65:-.58));
        if(d.charge===1){
          a.latch();d.index++;d.charge=0;d.next=u+(d.index===3?0:3.7);
          if(d.index<3)a.strafe(d.index===1?.48:.35)
        }
      }
    }
    function update(s,p,dt,a){
      const d=s.defense;d.age+=dt;s.hush=1;s.whip=Math.max(0,s.whip-dt*2);
      if(!d.garden){streetRun(s,d,p,dt,a);return}
      if(s.phase==='flight'){
        d.hookY=174-56*ease(d.age/3)-204*ease((d.age-7.7)/1.2);
        s.rush=620*ease(d.age/2);s.climb+=s.rush*dt;
        s.marks.add('climb');
        if(!d.beat){d.beat++;a.send('line')}
        if(d.age>2.6&&d.beat===1){d.beat++;a.strafe(.61);a.jackal(200)}
        if(d.age>5.4&&d.beat===2){d.beat++;a.send('line')}
        if(d.age>=9)a.finish();
        return
      }
      if(s.phase==='rig'){
        if(s.duel)a.duel(s,dt);
        if(s.duel?.mini.dead)s.marks.add('open');
        if(!s.duel){
          windowIndex=s.panes.findIndex(v=>!v);
          s.phase='film';d.age=d.beat=0;a.launch(s)
        }
        return
      }
      s.phase='watch';s.trace=.84*sat(d.age/41);s.dawn=.12+s.trace*.9;
      for(const [at,key] of [[0,'glass'],[5,'memory'],[8,'storm'],[16,'wire'],[30,'rush']]){
        if(d.age>=at)s.marks.add(key)
      }
      while(d.beat<waves.length&&d.age>=waves[d.beat][0])a.send(waves[d.beat++][1]);
      a.threats(s,dt);
      if(d.age>=41)a.pair(s)
    }
    function objective(s){
      const d=s.defense;
      if(s.phase==='flight')return 'COVER THE HOOK';
      if(d.garden)return 'GLASS  '+s.panes.filter(v=>!v).length+' / 5   ·   HOLD '+Math.ceil(Math.max(0,41-d.age))+'s';
      if(d.index===3)return 'RACE TO THE GREENHOUSE';
      if(d.age>=10.4)return d.age<d.next?'NEXT SWITCH  /  '+(switches[d.index][1]<270?'HIGH':'LOW'):'LIGHT THE SWITCH  '+(d.index+1)+' / 3';
      return 'SWEEP THE ROOFTOPS'
    }
    function hound(e,dt,p){
      const k=e.kite;k.age+=dt;
      if(!k.jump&&k.age>k.leap){k.jump=.001;k.height=Math.min(205,Math.max(80,340-p.y))}
      if(k.jump)k.jump+=dt;
      e.x-=dt*(k.jump>0&&k.jump<1.25?242:153);
      e.y=321-(k.jump?Math.sin(Math.PI*sat(k.jump/1.25))*k.height:0)
    }
    // Sheet bounds in a normalized 510 by 340 frame.
    function sprite(c,x,y,w,h,dx,dy,dw,dh){
      const sx=convoy.naturalWidth/510,sy=convoy.naturalHeight/340;
      c.drawImage(convoy,x*sx,y*sy,w*sx,h*sy,dx,dy,dw,dh)
    }
    function drawHound(c,e,still){
      if(e.dead)return;
      const k=e.kite,air=k.jump>0&&k.jump<1.25;
      if(!convoy.naturalWidth){c.fillStyle='#ffa548';c.fillRect(e.x-17,e.y-9,34,18);return}
      const frame=air||still?0:[0,1,2,1][Math.floor(k.age*12)%4],x=[2,200,368][frame],w=[198,166,139][frame];
      c.save();c.translate(e.x,e.y);if(air&&!still)c.rotate(.24*Math.cos(k.jump*2.51));
      c.shadowColor='#ffba57';c.shadowBlur=4;sprite(c,x,202,w,94,-w*.21,-20,w*.42,40);c.restore()
    }
    function tow(c,s,still){
      const y=s.defense.hookY,x=s.art.cableX(s,y-s.climb,still);
      c.save();c.translate(x,y);
      const reach=still?43:44+Math.sin(s.now*39)*8;
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.fillStyle='#fc802b';c.beginPath();c.moveTo(6,12);c.lineTo(10,reach);c.lineTo(15,12);c.fill();
        c.fillStyle='#ffe6a5';c.fillRect(7,12,6,11);
        const jaw=c.createLinearGradient(0,0,28,0);
        jaw.addColorStop(0,'#47260d');jaw.addColorStop(.55,'#f7a32e');jaw.addColorStop(1,'#fff3bb');
        c.fillStyle=jaw;c.strokeStyle='#0b111c';c.lineWidth=2;
        c.beginPath();for(const [a,b] of [[0,16],[15,16],[16,0],[29,-21],[24,-46],[12,-51],[18,-36],[16,-23],[4,-14],[0,-14]])c.lineTo(a,b);
        c.fill();c.stroke();c.fillStyle='#232025';c.fillRect(0,4,16,5);
        c.fillStyle='#fffbe0';c.fillRect(3,-6,5,4);c.restore()
      }
      c.restore()
    }
    function street(c,s,still){
      if(s.phase==='flight'){tow(c,s,still);return}
      const d=s.defense;if(d.garden)return;
      c.save();
      const offset=still?0:d.road;
      c.fillStyle='#0a111e';c.fillRect(0,340,960,58);c.fillRect(0,482,960,16);
      for(let x=-(offset%120);x<960;x+=120){
        c.fillStyle='#27334a';c.fillRect(x,342,117,6);c.fillRect(x,352,5,46);
        c.fillStyle='#9b8164';c.fillRect(x,340,118,2);c.fillRect(x,482,118,2);
        for(let i=0;i<4;i++){
          const left=x+21+i*19,lit=(Math.floor((x+offset)/120)+i)%5;
          c.fillStyle=lit?['','#da874c','#c97a42','#f8b565','#79503f'][lit]:'#17223a';c.fillRect(left,361,11,18);
          c.fillStyle='#151a28';c.fillRect(left,368,11,2);c.fillRect(left+5,361,1,18)
        }
        c.fillStyle='#191d2c';c.fillRect(x,384,117,4);c.fillRect(x+104,347,4,48);
        c.fillStyle='#95644f';c.fillRect(x+105,347,1,48);
        c.fillStyle='#494442';for(let i=0;i<6;i++)c.fillRect(x+i*20,488,12,6)
      }
      const tx=d.train,ty=383+(still?0:Math.sin(d.age*37));
      if(convoy.naturalWidth){
        for(let x=tx-192;x>-204;x-=192)sprite(c,260,36,239,132,x,ty-6,194,107);
        sprite(c,10,41,244,127,tx,ty,194,101)
      }
      const g=c.createLinearGradient(tx+175,0,tx+426,0);g.addColorStop(0,'#ffdd86ac');g.addColorStop(1,'#ffdf8f00');
      c.fillStyle=g;c.beginPath();c.moveTo(tx+176,ty+60);c.lineTo(tx+426,ty+16);c.lineTo(tx+426,ty+111);c.fill();
      c.restore()
    }
    function draw(c,s,still){
      const d=s.defense;
      if(d.garden||d.index===3||d.age<d.next-1.25)return;
      const [x,y]=switches[d.index],color=d.charge>0?'#7cfff0':'#ffd788';
      c.save();c.translate(x,y);
      if(d.age<d.next){
        c.strokeStyle='#ffd788';c.lineWidth=2;c.setLineDash([4,5]);
        c.beginPath();c.arc(0,0,24+16*(d.next-d.age),0,Math.PI*2);c.stroke();c.restore();return
      }
      c.fillStyle='#07172ad9';c.strokeStyle=color;c.lineWidth=2;
      c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.fill();c.stroke();
      c.lineWidth=5;c.beginPath();c.arc(0,0,30,-Math.PI/2,Math.PI*(2*d.charge-.5));c.stroke();
      c.fillStyle=color;c.textAlign='center';c.font='bold 17px Oxanium, sans-serif';c.fillText('0'+(d.index+1),0,6);
      c.fillStyle='#03091ded';c.fillRect(36,-13,116,26);c.fillStyle=color;
      c.font='bold 12px Oxanium, sans-serif';c.fillText(d.charge?'HOLD LIGHT':'AIM LIGHT HERE',94,5);
      c.restore()
    }
    return {createState,update,objective,hound,drawHound,street,draw,film:load=>film(load,()=>windowIndex)}
  }
  function film(load,nearest){
    const action=load('open-wide/kite.png'),map=load('open-wide/fasteners.png');
    const garden=load('kite/garden.jpg'),mercy=load('exodus/mercy-v314.webp');
    const taps=[4.68,5.08,5.48,6.44,6.83];
    function shot(c,sheet,i,zoom=1,x=700,y=280){
      const h=sheet.naturalHeight/3;
      c.drawImage(sheet,0,i*h+3,sheet.naturalWidth,h-6,x*(1-zoom),y*(1-zoom),1400*zoom,560*zoom)
    }
    function reunion(c,u,still,glow){
      const pane=nearest(),travel=.43+.29*pane,focus=still?1:ease((u-travel)/.62);
      if(focus<1){
        const x=306+112*pane;
        c.save();c.translate(700,280);c.scale(3.6+focus*3,3.6+focus*3);
        c.translate(-306-112*pane*ease(u/travel),-450);
        c.drawImage(garden,0,0,960,540);
        for(let i=0;i<pane;i++){
          c.fillStyle='#080e19ef';c.fillRect(253+i*112,401,106,97)
        }
        c.save();c.beginPath();c.rect(x-52,401,104,96);c.clip();c.translate(x-139,401);c.scale(.17,.17);
        shot(c,action,2);c.restore();glow(c,x,445,98,'#ff984d',.48);c.restore()
      }
      if(focus>0){
        c.save();c.globalAlpha=focus;shot(c,action,2,still?1:1.08-.08*ease(u/5),850,230);c.restore()
      }
      for(const [i,at] of taps.entries()){
        const age=u+2.5-at;if(age<0||age>.32)continue;
        const x=i<3?546:1050,y=i<3?216:442;
        glow(c,x,y,still?56:36+age*240,i<3?'#ffb769':'#9cdfff',.6*(1-age/.32))
      }
    }
    function fasteners(c,t,still,glow){
      const turn=ease((t-19.8)/1.55);
      c.save();
      if(!still){c.translate(700,280);c.rotate(-.095*turn);c.scale(1.16,1.16);c.translate(-700-51*turn,-280)}
      shot(c,map,1);
      for(const [i,[x,y]] of [[345,249],[569,96],[813,129],[1194,214],[1025,369]].entries()){
        if(i===4&&turn<.6)continue;
        const lit=t>15+i*.8,power=i===4?ease((turn-.6)/.4):1;
        c.save();c.globalAlpha=power;c.translate(x,y);
        if(i===2||i===4){
          for(const [r,fill] of [[46,'#100e13'],[40,'#a26a32'],[36,'#381a16'],[29,'#ffab33'],[23,'#ffe694']]){
            c.beginPath();for(let j=0;j<6;j++)c.lineTo(Math.cos(j*Math.PI/3+.3)*r,Math.sin(j*Math.PI/3+.3)*r*.84);
            c.closePath();c.fillStyle=fill;c.fill()
          }
        }
        if(lit){
          glow(c,0,0,89,'#ff9b22',.55);
          c.strokeStyle='#fff6be';c.lineWidth=2;c.beginPath();c.arc(0,0,52,0,Math.PI*2);c.stroke();
          c.fillStyle='#150f0c';c.fillRect(36,20,34,34);c.fillStyle='#ffe59c';c.textAlign='center';c.font='bold 24px sans-serif';c.fillText(i+1,53,45)
        }
        c.restore()
      }
      c.restore()
    }
    function draw(c,mode,t,clock,still,{glow,lit}){
      if(mode==='entry'){
        shot(c,action,0,still?1:1+.13*ease(t/5),1160,335);
        glow(c,1272,467,100,'#ffb74e',.4);return
      }
      if(t<2.5){
        shot(c,action,1,still?1:1+.23*ease((t-.4)/1.6),970,285);
        glow(c,822,410,206,'#ff9643',still?.16:.72*sat(1-Math.abs(t-.72)*2))
      }else if(t<7.5)reunion(c,t-2.5,still,glow);
      else if(t<14.6){
        shot(c,map,0,still?1:1+.15*ease((t-7.5)/7),772,399);
        if(t<10.1){
          c.save();c.translate(740,160);c.fillStyle='#041425ec';c.fillRect(-229,-123,458,238);
          c.strokeStyle='#88e1ff';c.strokeRect(-229,-123,458,238);
          c.fillStyle='#a3eeff';c.font='bold 17px monospace';c.fillText('MERCY FOUR   /   TOW CAM',-204,-91);
          const angle=still?0:-1.25+1.6*ease((t-7.5)/1.7);
          c.translate(-80,46);c.rotate(angle);c.beginPath();c.moveTo(0,0);c.lineTo(174,0);c.stroke();
          glow(c,0,0,34,'#ffc55f',1);c.drawImage(mercy,120,-42,148,84);c.restore()
        }
      }else if(t<24.5||!lit)fasteners(c,t,still,glow);
      else{
        shot(c,map,2,still?1:1+.75*(1-ease((t-24.5)/1.6)),385,200);
        glow(c,720,281,184,'#ff9c39',.34)
      }
    }
    function sound(prev,t,sfx){
      const crossed=at=>prev<at&&t>=at;
      if(crossed(.63)){sfx.impact();sfx.tentacleBreak()}
      taps.forEach((at,i)=>{
        if(crossed(at)){sfx.voice(i<3?310:524,130,.095,'sine',.11);sfx.noise(.037,.055,1200,'lowpass')}
      });
      for(const at of [15,15.8,16.6,17.4,20.9])if(crossed(at))root.StarfighterKite.sounds.click(sfx)
    }
    return {art:{},sheets:mode=>mode==='entry'?[action]:[action,map,garden,mercy],draw,sound,
      entry:[[0,'KIRA','Mara, where’s the space elevator?'],[2.05,'MARA','On the train. So is half the pack!']],
      ending:[[0,'MARA','Get off my winch!'],[2.5,'',''],[7.5,'MARA','Freeze it. Right where Mercy swings around the post.'],
        [10.1,'DR. SEN','Beacon Zero is fixed in space.'],[12.6,'MARA','How’s it fixed?'],[14.6,'',''],
        [18.5,'KIRA','Four.'],[20,'',''],[21.1,'MARA','Five, Kira.'],[23.3,'MARA','You’ve got the trigger.'],
        [24.51,'KIRA','Hook away!'],[26.6,'MARA','Watch your six. You’re towing a city.']]}
  }
  root.StarfighterHomefront={create,calls}
})(window);
