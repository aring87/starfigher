/* The last two missions of the alternate campaign. */
(function(root){
  'use strict';
  const missions=[
    ['signal','Last Signal','ECHO HITS','performance','A hundred cities turned.','Mercy Four is doubling back. Catch the striped line.'],
    ['flight','Both Engines Out','LOOPS','performance','Peregrine. Turning back.','Both engines are out. Mercy Four is coming for you.']
  ];
  const tau=2*Math.PI,sat=x=>Math.max(0,Math.min(1,x));
  function plate(c,sheet,i,x,y,w,h){
    const band=sheet.naturalHeight/5;if(band)c.drawImage(sheet,0,i*band+3,sheet.naturalWidth,band-6,x,y,w,h)
  }
  function create(route){
    if(route!=='signal'&&route!=='flight')return null;
    const signal=route==='signal',flight=!signal,index=signal?4:5,number=15+index;
    const sheet=new Image(),medic=new Image(),gate=new Image();
    sheet.src='assets/story/open-wide/finale.png';
    if(signal)gate.src='assets/story/tether/beacon.webp';
    else medic.src='assets/story/exodus/mercy-v314.webp';
    const calls=(signal?[
      ['track','mara','It always calls your lane first. Let Echo follow you in.'],
      ['dodge','kira','Wait for the number. Move before the flash.'],
      ['fake','mara','They hit the copy! Keep feeding it to them.'],
      ['guard','kira','Blackout’s blocking the tower. I’ll take the guns.'],
      ['crown','mara','Get that crown off. I need a clear shot at the bolts.'],
      ['locks','kira','Five fasteners. Going for the core!']
    ]:[
      ['way','kira','Mercy Four, you’re going the wrong way.'],
      ['lights','mercy','I know. Follow my lights.'],
      ['joke','kira','So there I am, upside down, both engines out…'],
      ['engine','mara','One’s running.'],
      ['tell','kira','Would you let me tell it?']
    ]).map(([on,who,line],i)=>({on,name:who==='mara'?'MARA  //  NINE':who==='mercy'?'MERCY FOUR':'KIRA  //  PEREGRINE',
      line,voice:route+'.'+i,text:true,art:who==='kira'?'visor':who==='mara'?'mara':'hangar',
      at:who==='kira'?[777,232]:who==='mara'?[595,749]:[690,249]}));
    const art={prepare(){},glow(){},lights(){},front(){},
      far({ctx:c,story:s,calm}){
        c.fillStyle='#040719';c.fillRect(0,0,960,540);
        if(s.phase==='lanes')plate(c,sheet,1,-186-(calm?0:5*s.age),0,1350,540);
        else if(gate.naturalWidth)c.drawImage(gate,-120,-30,1500,600);
        c.fillStyle='#02071b9e';c.fillRect(0,0,960,540);return true
      }
    };
    function start(base,saved){
      const name=missions[index-4][1].toUpperCase();
      const stage={...base,story:route,name,id:100+number,previewNumber:number,sector:signal?'THE THRONE':'HOME SKY',
        accent:'#7ddeff',briefing:signal?'Draw Echo into lane one.':'Follow Mercy Four.',
        zones:[{...base.zones[0],name,wild:[]}]};
      return {stage,pack:{calls},art,zone:0,phase:saved?.phase||(signal?'lanes':'fall'),now:0,age:0,hush:1,
        marks:new Set(),count:saved?.count||0,patrol:1,round:0,band:null,trace:[],echo:270,
        held:true,pass:0,loops:0,muted:flight?1:0}
    }
    function checkpoint(s){return {phase:s.phase,count:s.count}}
    function update(s,p,shots,dt,a){
      s.age+=dt;
      if(s.phase==='blackout'){s.marks.add('guard');return}
      if(s.phase==='conductor'){s.marks.add(a.apex()?.phase===2?'locks':'crown');return}
      if(s.phase!=='lanes')return;
      s.trace.push([s.age,p.y]);while(s.trace.length>1&&s.trace[1][0]<=s.age-1.5)s.trace.shift();s.echo=s.trace[0][1];
      if(s.age>.8)s.marks.add('track');
      if(s.age>4)s.marks.add('dodge');
      if(s.round)s.marks.add('order');
      if(s.count)s.marks.add('fake');
      if(s.age>=s.patrol){a.wave(s.round%3,s.round%2?.62:.35);s.patrol=s.age+4.3}
      if(!s.band&&s.age>=3+s.round*6){
        const row=Math.max(0,Math.min(4,Math.floor((p.y-20)/100)));
        s.band={at:s.age,lanes:[row,(row+2)%5,(row+4)%5],hit:0};a.cue()
      }
      const b=s.band;if(!b)return;
      const elapsed=s.age-b.at;
      if(b.hit<3&&elapsed>=1.5+b.hit*.83){
        const i=b.hit++,y=b.lanes[i]*100+70;
        if(!i&&Math.abs(s.echo-y)<=51&&Math.abs(p.y-y)>50){s.count++;a.reward(508,y,'#fff5d2')}
        if(Math.abs(p.y-y)<=50&&!a.strike('volley'))return
      }
      if(elapsed>4.1){
        s.round++;s.band=null;
        if(s.count>=3)a.fight(s,'blackout')
      }
    }
    function objective(s){
      if(flight){
        if(s.phase==='lap')return 'FLY WITH THE GULLS';
        if(s.age>6&&s.held)return 'RELEASE FIRE';
        return s.pass>1.7&&s.pass<4.6?'LOOP NOW':'FOLLOW MERCY FOUR'
      }
      if(s.phase==='blackout')return 'BREAK BLACKOUT';
      if(s.phase==='conductor')return 'STRIP THE ARMOR';
      if(s.band)return (s.band.hit?'AVOID THE NEXT LANES':'LEAVE THE GOLD LANE')+'  '+s.count+'/3';
      return 'BAIT ECHO  '+s.count+' / 3'
    }
    function draw(c,s,p,still,fighter,skin){
      if(s.phase!=='lanes')return;
      c.save();
      if(s.band){
        const b=s.band;
        b.lanes.forEach((row,i)=>{
          const y=row*100+70,u=s.age-b.at-1.5-i*.83;if(u>.4)return;
          const ink=i?'#ec91ff':'#ffb566';
          if(u>=0){
            c.fillStyle='#fff8dc99';c.fillRect(0,y-49,960,98);
            c.strokeStyle=ink;c.lineWidth=1;c.strokeRect(0,y-49,960,98)
          }
          c.fillStyle='#080e20';c.fillRect(720,y-20,158,40);c.fillStyle=ink;c.font='bold 15px Oxanium, sans-serif';
          c.fillText('0'+(i+1)+(i===b.hit?'  /  DODGE':i<b.hit?'  /  CLEAR':'  /  NEXT'),737,y+5);
          c.fillRect(720,y+15,158*sat(1+u/1.5),4)
        })
      }
      c.translate(508,s.echo);c.globalAlpha=.65;
      if(!s.band?.hit)fighter(c,skin,0,s.age,still);
      c.globalAlpha=1;c.strokeStyle='#ffffff';c.lineWidth=3;c.beginPath();c.arc(0,0,40,.35,5.98);c.stroke();c.restore()
    }
    function caught(s){
      s.phase='lap';s.age=0;s.held=true;s.pass=0;s.flight.enter('spark')
    }
    function glide(s,dt,input,a){
      if(!s.flight){
        s.surface=document.createElement('canvas');s.surface.width=960;s.surface.height=540;
        s.flight=root.StarfighterLastFlight.create(s.surface);s.flight.enter('fall')
      }
      s.age+=dt;s.now+=dt;
      const fresh=input.fire&&!s.held;s.held=input.fire;
      const loop=fresh&&s.age>=3.5&&s.flight.state.ship.loop<=0;
      if(loop)s.loops++;
      s.flight.step(dt,{...input,loop});
      if(s.phase==='fall'){
        if(s.age>1)s.marks.add('way');
        if(s.age>4)s.marks.add('lights');
        if(s.age>3.5&&s.flight.state.stage==='fall')s.flight.enter('glide');
        if(s.age>6){
          s.pass=(s.age-6)%6;
          if(s.pass>1.7&&s.pass<4.6&&loop){
            s.phase='catch';a.rescue(s)
          }
        }
      }else if(s.phase==='lap'){
        if(s.age>=2.6&&s.flight.state.stage==='spark')s.flight.enter('up');
        if(s.age>=5&&s.flight.state.stage==='up')s.flight.enter('sun');
        if(s.age>1)s.marks.add('joke');
        if(s.age>4.6)s.marks.add('engine');
        if(s.age>7)s.marks.add('tell');
        if(s.age>13&&(!a.talking?.()||s.age>24)){s.phase='exit';a.finish()}
      }
    }
    function sky(c,s,still,key){
      if(!s.flight)return;
      s.flight.calm=still;s.flight.draw();c.save();c.drawImage(s.surface,0,0,960,540);
      const [x,y]=s.flight.state.at;
      if(s.phase==='fall'&&s.age>=6){
        const u=s.pass/6,tx=1100-u*1420,ty=104+Math.sin(u*Math.PI)*51,live=s.pass>1.7&&s.pass<4.6;
        c.save();c.translate(tx,ty);c.scale(-1,1);
        if(medic.naturalWidth)c.drawImage(medic,-104,-47,208,94);c.restore();
        const hx=live?x:tx+162,hy=live?y+66:ty+142;
        c.lineWidth=6;c.strokeStyle='#092446';c.beginPath();c.moveTo(tx+38,ty);c.quadraticCurveTo(tx+140,ty+118,hx,hy);c.stroke();
        c.lineWidth=4;c.strokeStyle='#fff1bd';c.setLineDash([12,9]);c.stroke();c.setLineDash([]);
        c.strokeStyle='#ffcf69';c.beginPath();c.arc(hx,hy,12,0,tau*.82);c.stroke();
        c.fillStyle='#041530ea';c.fillRect(315,445,330,41);c.fillStyle=live?'#ffe69d':'#c6e6ff';c.textAlign='center';c.font='bold 16px Oxanium, sans-serif';
        const prompt=s.held?'RELEASE '+key.toUpperCase():live?key.toUpperCase()+'  /  LOOP UNDER THE LINE':'MERCY FOUR  /  STAND BY';
        c.fillText(prompt,480,471);
        c.fillStyle='#466078';c.fillRect(328,478,304,4);
        c.fillStyle=live?'#ffe69d':'#8deaff';
        c.fillRect(328,478,304*(live?(4.6-s.pass)/2.9:s.pass<=1.7?s.pass/1.7:0),4)
      }
      c.restore()
    }
    function film(load,fighter){
      const bolts=load('open-wide/breach.png');
      function drawScene(c,mode,t,clock,still,{glow,sparks,plunge,sent}){
        const entry=mode==='entry',leaving=mode==='ending',dt=t-11;
        if(entry&&signal){
          const h=bolts.naturalHeight/4;
          c.drawImage(bolts,0,h*3+4,bolts.naturalWidth,h-8,0,0,1400,560);return
        }
        const i=entry?2:mode==='catch'?3:mode==='exit'?4:t<3||t===3&&!plunge?1:t<7?0:t<23?1:2;
        const zoom=still?1:1+.05*sat(t/6);
        plate(c,sheet,i,700*(1-zoom),280*(1-zoom),1400*zoom,560*zoom);
        if(!leaving)return;
        if(i===0&&!still)sparks(c,t-3,990,287,120,true);
        if(i===1){
          const flash=at=>sent?sat(1-Math.abs(dt-at)/.78):0;
          glow(c,1230,438,375,'#ffffff',flash(0)*.85);
          glow(c,116,265,422,'#8deaff',flash(1.5));
          c.save();c.strokeStyle='#ffffff';c.lineWidth=3;
          c.beginPath();c.arc(116,265,20,clock,clock+5.4);c.stroke();
          if(dt>1.5){
            const u=sat((dt-1.5)/9);
            for(let j=0;j<52;j++){
              const x=(j*263+167)%1380,y=124+j*199%382;
              const turn=sat((u*1.6-(1-x/1400)*.6)*3);
              c.save();c.translate(x-160*turn,y-j%5*turn*7);c.scale(.27*Math.cos(turn*Math.PI),.27);
              fighter(c,0,0,clock,still);c.restore()
            }
          }
          c.restore()
        }
      }
      function sound(mode,prev,t,sfx){
        if(mode!=='ending')return;
        for(const at of [.55,1.04,1.53])if(prev<at&&t>=at)sfx.voice(305,150,.12,'triangle',.085);
        if(prev<5.2&&t>=5.2)sfx.voice(740,740,.21,'sine',.07);
        if(prev<12.5&&t>=12.5)sfx.launch()
      }
      return {art:{},duration:{entry:4.8,ending:31,catch:3.8,exit:6.4},sound,
        sheets:mode=>mode==='entry'&&signal?[bolts]:[sheet],draw:drawScene,
        description:{entry:signal?'Five locks hold the Conductor.':'Kira falls through the clouds.',ending:'The cable tears the Conductor out of the Throne.',catch:'Mercy Four pulls the jaw off the canopy.',exit:'The calf offers Kira a tooth.'},
        verb:signal?'TAKE THE TOWER':'GLIDE',
        entry:signal?[[0,'MARA','The guns fire on your lane first.'],[2.3,'KIRA','Let’s put Echo in it.']]:[[0,'KIRA','Both engines out.'],[2,'MERCY FOUR','Peregrine, I’ve got eyes on you.']],
        ending:[[0,'CONDUCTOR','Carrier Nine, you are facing the wrong…'],[3.01,'MARA','Reverse!'],[5,'',''],[7,'DR. SEN','You get one flash.'],[9,'KIRA','I get two.'],[11.01,'',''],[23,'KIRA','Mercy Four?'],[26,'KIRA','I could use a hand.']],
        catch:[[0,'MERCY FOUR','Got you!'],[2,'KIRA','One engine’s catching.']],
        exit:[[0,'KIRA','Is that my tooth?'],[2.6,'MARA','Throw it again.'],[5.1,'','']]}
    }
    return {index,signal,flight,film,start,checkpoint,update,objective,calls,draw,glide,caught,sky,result:s=>signal?s.count:s.loops}
  }
  root.StarfighterFinale={missions,create}
})(window);

