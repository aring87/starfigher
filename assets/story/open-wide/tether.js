/* Wrong Way Home / Tether Line. The knock response happens in flight. */
(function(root){
  'use strict';
  const sat=x=>Math.max(0,Math.min(1,x)),tau=2*Math.PI;
  const calls=[
    ['mara','start','Drum’s running hot. Stay above the bow in the cable!'],
    ['kira','arc','Those ships are throwing arcs. I’ll slip through between flashes.'],
    ['kira','teeth','Lampreys! They’re eating the line!'],
    ['mara','kick','I’ll knock three times. Tap Fire twice and I’ll kick the winch.'],
    ['kira','second','Line’s clean. How much cable do we have left?'],
    ['mara','short','See the red paint on it?'],
    ['kira','paint','Yeah.'],
    ['mara','end','That was the end.'],
    ['mara','drive','Hook’s lined up with the lighthouse. Give me another kick!'],
    ['mara','coil','Coil’s dragging you into the guns! Take it out!'],
    ['kira','loose','Pull’s gone. Lodestar’s all mine.']
  ].map(([art,on,line],i)=>({name:art==='mara'?'MARA  //  WINCH':'KIRA  //  PEREGRINE',
    art:art==='mara'?art:'visor',at:art==='mara'?[595,749]:[777,232],voice:'TL.'+i,line,on,text:true}));
  const chase=[
    [[.5,'wing',.4],[1,'start'],[2,'whip'],[4.4,'jackal',330],[6.9,'static'],[7,'arc'],
      [9.8,'wing',.54],[13.2,'ring'],[16.4,'whip'],[17,'teeth'],[18,'jackal',208],[21,'wing',.36],[22,'whip'],[23,'kick']],
    [[.5,'wing',.55],[.8,'second'],[1.6,'whip'],[4.6,'short'],[5,'jackal',184],[6.1,'static'],
      [7.2,'paint'],[8.4,'ring'],[9.3,'end'],[12.6,'wing',.39],[15.6,'whip'],[16.5,'jackal',310],
      [19.8,'reach'],[21,'wing',.64],[24.1,'whip'],[25.4,'ring'],[28,'drive'],[28.6,'reach']]
  ];
  const hazards={whip:'CABLE WAVE',static:'ARC SHIPS',reach:'TRACTOR SWEEP'};
  function leg(index){return {leg:index,next:0}}
  function update(s,a){
    const d=s.tow,list=chase[d.leg];
    while(d.next<list.length&&s.age>=list[d.next][0]){
      const [,kind,n]=list[d.next++];
      if(hazards[kind])a.hazard(kind,hazards[kind]);
      else if(kind==='wing')a.wing(n,n>.5);
      else if(kind==='jackal')a.jackal(n);
      else if(kind==='ring')a.ring();
      else s.marks.add(kind)
    }
    if(s.age>=(d.leg?33:28))a.hold(s)
  }
  function objective(s){
    if(s.hold)return s.hold.faint<3?'WAIT FOR THREE KNOCKS':s.hold.count?'TAP AGAIN!':'TAP FIRE TWICE';
    if(s.rest>0)return 'RELEASE FIRE';
    if(s.tow.leg)return 'DRIVE THE HOOK HOME';
    return s.age>=17?'CLEAR THE LAMPREYS':'CHASE THE HOOK'
  }
  // Each sucker follows a point on the moving cable. The tail trails its jaw.
  function lamprey(c,x,y,side,phase){
    c.save();c.translate(x,y);c.scale(1,side);
    for(let i=16;i>=0;i--){
      const u=i/16,r=2+14*(1-u);
      c.save();c.translate(105*u+8*Math.sin(phase)*u,-90*u-26*Math.sin(5*u+phase)*u);
      c.rotate(.62+.44*Math.sin(phase+u*5));
      c.fillStyle='#070915';c.strokeStyle='#7789b0';c.lineWidth=1;
      c.beginPath();c.moveTo(-r,5);c.lineTo(-r*1.4,-r);c.lineTo(0,-r*.52);c.lineTo(r,-r);c.lineTo(r,4);c.fill();c.stroke();
      c.fillStyle='#947fea';c.fillRect(-r*.55,-2,r*.45,2);c.restore()
    }
    for(const [r,col] of [[21,'#94abcc'],[19,'#151526'],[15,'#674f86'],[12,'#060617']]){
      c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
    }
    for(let i=0;i<15;i++){
      c.rotate(tau/15);c.fillStyle='#ffdfa9';c.beginPath();c.moveTo(-2,14);c.lineTo(2,14);c.lineTo(1,7);c.fill()
    }
    c.restore()
  }
  function draw(c,s,still){
    const pack=root.StarfighterTether,leg=s.tow.leg;
    if(leg===2)return;
    const y=x=>pack.cableY(s,x,still);
    if(!leg)for(let i=0;i<4;i++){
      const u=sat((s.age-16-i*1.75)/2);if(!u)continue;
      const side=i%2?-1:1,x=405+105*i+(1-u)*320;
      lamprey(c,x,y(x)-side*(1-u)*295,side,i+(still?0:s.now*5))
    }
    if(leg&&s.age>=4&&s.age<13){
      const x=880-(s.age-4)*126;
      c.save();c.strokeStyle='#ff6033';c.lineWidth=7;c.beginPath();
      for(let i=0;i<70;i+=2)c.lineTo(x+i,y(x+i));c.stroke();c.restore()
    }
    const x=pack.heartAt(s.now).x-35;
    c.save();c.translate(x,y(x));c.rotate(-.26);
    c.fillStyle='#211b2a';c.strokeStyle='#f6b656';c.lineWidth=3;c.fillRect(-24,-10,28,20);c.strokeRect(-24,-10,28,20);
    for(const side of [-1,1]){
      c.save();c.scale(1,side);c.beginPath();c.moveTo(-5,4);c.lineTo(14,19);c.lineTo(34,14);c.lineTo(24,11);c.lineTo(15,12);c.lineTo(0,1);c.fill();c.stroke();c.restore()
    }
    c.restore();
    if(s.hold&&s.hold.faint===3){
      const k=s.hold,remaining=k.count?1-(k.age-k.last)/pack.HOLD.knock:1-k.age/k.ring;
      // The binding-aware prompt is at y=104. Leave its two keycaps visible.
      c.save();c.fillStyle='#040919ed';c.fillRect(300,148,240,8);
      c.fillStyle='#9cf6ff';c.fillRect(302,150,236*sat(remaining),4);c.restore()
    }else if(s.hold){
      c.save();c.fillStyle='#040919dd';c.fillRect(288,76,264,60);
      c.textAlign='center';c.font='bold 14px Oxanium, sans-serif';c.fillStyle='#fff2d0';c.fillText('MARA  /  WAIT FOR THREE',420,100);
      for(let i=0;i<3;i++){c.fillStyle=i<s.hold.faint?'#ffcb74':'#536079';c.fillRect(350+i*50,112,40,8)}
      c.restore()
    }
  }
  function film(load){
    const hook=load('open-wide/fasteners.png'),sheet=load('open-wide/tether.png');
    const duration={entry:4.6,cut:3.1,strike:3.8,snap:5.3};
    const title={entry:'TETHER LINE',cut:'FIRST KICK',strike:'SECOND KICK',snap:'UNDER TENSION'};
    const description={entry:'The Peregrine races a rocket hook.',cut:'The cable cuts the lampreys apart.',
      strike:'The hook punches through Beacon Zero into the Conductor.',snap:'A broken strand lashes past the cockpit.'};
    function draw(c,mode,t,clock,still,{glow,sparks}){
      const im=mode==='entry'?hook:sheet,h=im.naturalHeight/3;
      const [i,x,y]=({entry:[2,990,215],cut:[0,625,270],strike:[1,856,314],snap:[2,596,320]})[mode];
      const u=sat(t/duration[mode]),zoom=still?1:1+(mode==='entry'?.12*u:.23*(1-Math.pow(u,.42)));
      c.drawImage(im,0,i*h+3,im.naturalWidth,h-6,x*(1-zoom),y*(1-zoom),1400*zoom,560*zoom);
      glow(c,x,y,185,mode==='snap'?'#b9eaff':'#ff9937',still?.09:.55*sat(1-t*1.6));
      if(!still&&mode!=='entry')sparks(c,t,x,y,74,true)
    }
    function sound(mode,prev,t,sfx){
      if(prev<.19&&t>=.19){
        if(mode==='cut')sfx.tentacleBreak();
        if(mode==='strike')sfx.impact();
        if(mode==='snap')root.StarfighterTether.sounds.whip(sfx)
      }
    }
    return {art:{},title,description,duration,draw,sound,sheets:mode=>[mode==='entry'?hook:sheet],
      entry:[[0,'KIRA','Mara, the hook’s overtaking me.'],[2.1,'MARA','Then quit letting it.']],
      cut:[[0,'',''],[.45,'KIRA','Clean through. All four of them.']],
      strike:[[0,'MARA','Did I hit the lighthouse?'],[1.7,'KIRA','And the thing behind it.']],
      snap:[[0,'',''],[.85,'KIRA','That strand just took my antenna.'],[3.1,'MARA','I can still hear you. Keep flying.']]}
  }
  root.StarfighterTow={calls,leg,update,draw,objective,film}
})(window);

