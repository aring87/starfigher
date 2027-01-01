// Exodus Lane. Positions in the atlas are in painting space; one transform
// drives the visible skeleton, its contacts and the detached pieces.
window.ExodusBestias=(()=>{
  'use strict';
  const sheets={},maps=window.ExodusJoints;
  // Threat tier follows the creature, even while it is boarding a transport.
  const tiers={
    Wing:    {color:'#56eaff',size:1.32},
    Drone:   {color:'#ffcd48',size:1.28},
    Scrapper:{color:'#cc86ff',size:1.09},
    Redlash: {color:'#ff4a52',size:1.08}
  };
  let bloody=true,lowFX=false;
  function effects(enabled,limited){bloody=enabled;lowFX=limited}
  // Filter the fine stippling before a moving joint is sampled at phone size.
  // Keep atlas coordinates in the rig's original space, including severed parts.
  const resolution={};
  function flightSheet(im,name){
    const small=name==='Drone'||name==='Wing',divisor=small?8:2;
    const a=document.createElement('canvas');
    a.width=Math.ceil(im.naturalWidth/divisor);a.height=Math.ceil(im.naturalHeight/divisor);
    const c=a.getContext('2d');
    if(!c)return;
    c.imageSmoothingQuality='high';
    c.drawImage(im,0,0,im.naturalWidth/divisor,im.naturalHeight/divisor);
    // Match the convoy's blue-black recesses, silver plates and warm key light.
    // Separate red tissue from neutral metal before increasing contrast.
    let pixels;
    try{pixels=c.getImageData(0,0,a.width,a.height)}
    catch(err){
      // Local-file previews can still draw an atlas even if readback is disabled.
      if(err.name==='SecurityError')return;
      throw err
    }
    const d=pixels.data;
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const r=d[i],g=d[i+1],b=d[i+2],y=.28*r+.54*g+.18*b;
      const warm=sat((r-Math.max(g,b)*1.04-4)/28);
      const l=sat((y-12)/(small?112:141)),edge=4*l*(1-l);
      const value=12+232*l+edge*(small?9:3),cool=(1-warm)*(11+edge*22);
      d[i]=value+(r-y)*1.83-cool*.59+warm*31;
      d[i+1]=value+(g-y)*1.58+cool*.27-warm*9;
      d[i+2]=value+(b-y)*1.72+cool+warm*7
    }
    c.putImageData(pixels,0,0);
    resolution[name]=1/divisor;sheets[name]=a
  }
  function prepare(){
    for(const name of [...Object.keys(maps),'Rupture','Boarder']){
      if(sheets[name])continue;
      const im=sheets[name]=new Image();
      if(tiers[name])im.onload=()=>flightSheet(im,name);
      if(name==='Boarder')im.onload=()=>{
        const a=document.createElement('canvas');
        // Prefilter before the individual joints rotate. Otherwise the tiny
        // bright rivets strobe on a one-pixel-per-unit phone canvas.
        a.width=im.naturalWidth/2;a.height=im.naturalHeight/2;
        const c=a.getContext('2d');
        if(!c)return;
        c.imageSmoothingQuality='high';
        if('filter' in c)c.filter='brightness(1.19)';
        c.drawImage(im,0,0,a.width,a.height);
        resolution[name]=.5;sheets[name]=a
      };
      im.src='assets/enemies/exodus/'+name+'.webp?v=2';
    }
  }
  const ready=name=>!!(sheets[name]?.naturalWidth||sheets[name]?.width);
  // Assemble animated parts before outlining, so there are no internal
  // lines across a jaw, wing hinge or a tentacle's bending joints.
  const layers=new Map();
  let pendingBlood=null;
  const directions=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
  function outlined(out,name,paint,density){
    const small=name==='Wing'||name==='Drone';
    const w=small?132:name==='Scrapper'?206:356,h=small?88:name==='Scrapper'?186:268;
    const key=w*density;
    let layer=layers.get(key);
    if(!layer){
      const surface=()=>{
        const a=document.createElement('canvas');a.width=w*density;a.height=h*density;
        return a.getContext('2d')
      };
      layer={body:surface(),mask:surface()};layers.set(key,layer)
    }
    const {body,mask}=layer,px=w*density,py=h*density;
    const sprays=[];
    body.save();pendingBlood=sprays;
    try{
      body.clearRect(0,0,px,py);
      body.setTransform(density,0,0,density,px/2,py/2);
      if(paint(body)===false)return false
    }finally{body.restore();pendingBlood=null}
    mask.clearRect(0,0,px,py);mask.drawImage(body.canvas,0,0);
    mask.globalCompositeOperation='source-in';
    out.save();
    const stroke=(color,r)=>{
      mask.fillStyle=color;mask.fillRect(0,0,px,py);
      for(const [x,y] of directions)out.drawImage(mask.canvas,x*r-w/2,y*r-h/2,w,h)
    };
    const flash=out.filter;out.filter='none';
    stroke('#050c1c',small?2.15:2.52);
    const rim=mask.createLinearGradient(0,py*.26,0,py*.77),color=tiers[name].color;
    rim.addColorStop(0,color);rim.addColorStop(.56,color+'db');rim.addColorStop(1,color+'74');
    stroke(rim,small?1.06:1.22);
    mask.globalCompositeOperation='source-over';
    out.filter=flash;out.drawImage(body.canvas,-w/2,-h/2,w,h);
    // Blood belongs outside the targeting silhouette.
    if(sprays.length){
      out.translate(-w/2,-h/2);out.scale(1/density,1/density);
      for(const {matrix,size,age} of sprays){
        const {a,b,c,d,e,f}=matrix;
        out.save();out.transform(a,b,c,d,e,f);bleed(out,size,age,false);out.restore()
      }
    }
    out.restore();return true
  }
  function region(c,name,x,y,w,h,dx,dy,dw,dh){
    const s=resolution[name]||1;
    c.drawImage(sheets[name],x*s,y*s,w*s,h*s,dx,dy,dw,dh)
  }
  function part(c,name,id,ox=0,oy=0,k=1){
    const [x,y,w,h,u,v]=maps[name][id];
    region(c,name,x,y,w,h,(u-ox)*k,(v-oy)*k,w*k,h*k)
  }
  function light(c,x,y,r,color,strength){
    if(strength<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=Math.min(1,strength);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
  }
  // Hinge centres in the two original paintings.
  const sat=x=>Math.max(0,Math.min(1,x));
  // Several pulses leave a torn vessel at different speeds. Render in the
  // wound's own space so both cut ends keep bleeding through the recoil.
  function bleed(c,size,age,calm){
    if(calm||lowFX||size<9||age>1.84)return;
    if(pendingBlood){pendingBlood.push({matrix:c.getTransform(),size,age});return}
    c.save();c.lineCap='round';
    for(let i=0;i<4;i++){
      const lifetime=.52+.14*(i%3);
      const u=(age-[0,.048,.32,.84][i])/lifetime;
      if(u<0||u>=1)continue;
      const reach=Math.min(24,size)*(i<2?2.68:1.86)*(1-Math.exp(-4*u));
      const base=reach*sat((u-.43)/.57)**1.45;
      const r=size*(i===0?.14:.095)*(1-.72*u);
      const rise=size*Math.sin(3.4*u+i*2)*.32;
      c.save();c.rotate([.12,-.48,.62,-.19][i]);
      c.globalAlpha*=sat((1-u)*2.3);
      // The flow separates into droplets, wider and more dispersed at the tip.
      for(let j=0;j<18;j++){
        const f=j/17,wave=Math.sin(7*j+3*i-9*u);
        const x=base+(reach-base)*f*(1+.35*f);
        const y=rise*f*.65+wave*size*f*f*(.13+.48*u);
        const h=r*(1.25-.8*f)*(.94+.3*wave);
        const w=h*(1.32+.62*Math.cos(i+j*3)+.63*(1-f));
        c.beginPath();c.ellipse(x,y,w,h,wave*.36,0,Math.PI*2);
        c.fillStyle=j%3?'#83041a':'#b10921';c.fill();
        if(j%3===0){
          c.beginPath();c.ellipse(x,y-h*.42,w*.48,h*.15,wave*.36,0,Math.PI*2);
          c.fillStyle='#ff948b9c';c.fill()
        }
      }
      c.restore()
    }
    c.restore()
  }
  // Separate irregular pieces of membrane, never the entire round wound.
  function tissue(c,index,r,u){
    if(!bloody||lowFX||!ready('Rupture'))return;
    const [x,y,w,h]=[[46,211,101,91],[284,121,97,112],[143,294,129,72],[84,86,101,68]][index%4];
    c.save();c.rotate(u*(index%2?7:-9));
    c.beginPath();c.ellipse(0,0,r*.94,r*.57,0,0,Math.PI*2);c.clip();
    c.drawImage(sheets.Rupture,x,y,w,h,-r,-r*.6,r*2,r*1.2);c.restore()
  }
  // A sheared bearing is a separate sprite. The exposed face turns with the
  // local socket while its cut wires recoil around the same pivot.
  function fracture(c,x,y,angle,size,age,calm,flat=.66){
    if(!ready('Coupling'))return;
    c.save();c.translate(x,y);c.rotate(angle);
    const spring=calm?0:Math.sin(age*28)*Math.exp(-age*6);
    c.save();
    c.scale(flat+.08*spring,1);
    c.drawImage(sheets.Coupling,-size*.5,-size*.5,size,size);
    if(bloody&&ready('Rupture')){
      const r=size*(.69+.04*spring);
      c.drawImage(sheets.Rupture,-r,-r,2*r,2*r);
    }
    if(size>=10){
      c.lineCap='round';
      const heat=Math.exp(-age*4);
      for(let i=-1;i<=1;i++){
        const bend=size*(.16*i+spring*.24);
        const reach=size*(.5+.13*i+heat*(calm?0:.66));
        c.beginPath();c.moveTo(size*.04,size*.08*i);
        c.quadraticCurveTo(reach*.68,bend,reach,bend+size*(.25*i-.09));
        c.strokeStyle=i?'#4b1320':'#100e14';c.lineWidth=size*.088;c.stroke();
        c.strokeStyle=i?'#c06256':'#938176';c.lineWidth=size*.024;c.stroke()
      }
      light(c,0,0,size*.7,'#fc3a1c',heat*.54)
    }
    c.restore();
    if(bloody)bleed(c,size,age,calm);
    c.restore()
  }
  // Stored in the same order as the cells: hull, paired appendages,
  // jaws/winglets, then three spinal links or pressure sacs.
  const separation=[
    [[.105,-20,6,2],[0,30,-94,-4.7],[.026,48,62,5.4],
      [.087,-61,-39,-5],[.058,-39,64,8],[.144,49,4,-2],[.109,71,-15,4],[.077,102,21,7]],
    [[.16,-11,8,1.3],[.094,-78,-46,-4.2],[.13,-62,60,4.9],
      [.105,65,-45,7],[.138,44,54,-6],[.0,-15,-32,-3],[.057,13,-44,2],[.112,39,-27,4]]
  ];
  const pivots=[
    [[520,580],[510,501],[748,555],[324,544],[302,657],[993,692],[1152,659],[1301,619]],
    [[811,498],[492,290],[522,721],[1280,350],[1362,432],[808,312],[974,271],[1120,247]]
  ];
  function swarmSize(row,grip){return (row?tiers.Drone:tiers.Wing).size*(grip?1.17:1)}
  // Roof lines at the cutter, far grip and each foot. Offsets measured
  // from the rider's seat on the painted hulls, in game units.
  const decks={
    bus:[[23,21,23,24,23,22]],
    ferry:[[24,22,25,25,25,25],[25,25,26,21,22,29]],
    hauler:[[22,23,26,21,23,26],[24,25,22,24,24,24]],
    tanker:[[27,21,14,13,24,33],[19,14,22,33,24,16]],
    window:[[22,25,24,26,25,24]]
  };
  // The first eight slots retain the pressure-release and cable conventions
  // of a flying Drone. Each leg gets its own break at the hip.
  const gripOrder=[9,11,3,4,0,7,6,5,1,10,8,2];
  const gripBreaks=[
    [.138,11,-50,2.5],[.082,-65,-46,-4.8],[.129,-75,42,-6],[.05,-17,62,3.1],
    [.022,78,-71,8],...separation[1].slice(5),
    [.101,-43,54,7],[.038,-32,-36,-6],[.146,54,35,-5],[.073,79,6,6]
  ];
  function boarderPose(p,m,rider,charge,snap){
    const grip=rider.under?-1:1,parts=[],until=rider.bite;
    const deck=decks[rider.host.kind]?.[rider.seat]||decks.window[0];
    const ease=t=>{t=sat(t);return t*t*(3-2*t)};
    const shot=1-(rider.recoil||0),recoil=m*Math.sin(shot*Math.PI)*(1-shot)*1.54,beat=Math.sin(p)*m;
    // The wrist leads the impact. The heavier abdomen catches up and then
    // pulls back against the fixed talons as the cutters wrestle the plate.
    const wind=m*ease((.43-until)/.31),chop=m*ease((.12-until)/.12);
    const impact=m*Math.max(chop,Math.abs(snap));
    const load=wind*(1-chop),pull=m*Math.sin(Math.PI*impact);
    const x=1.45*beat+3*load-2.6*impact+2.1*pull+recoil*3;
    const y=-1.4+1.1*m*Math.cos(p)-2.7*load+3*impact-2.1*charge;
    const pitch=.043*beat+.12*load-.11*impact+.076*charge;
    function add(i,x,y,a=0,h=1){
      return parts[i]={x,y:y*grip,a:a*grip,h:h*grip}
    }
    add(0,6+x,y,pitch,1+.025*beat);
    const head=add(1,-13+x-1.3*impact,-2+y+2.4*impact-3*load-2*charge,
      pitch-.16-.14*impact+.24*load+.29*charge);
    add(4,20+x,-5+y,.09+.24*m*Math.sin(2*p)+.34*impact-.42*charge);
    for(let j=0;j<3;j++){
      const pump=(.5+.5*Math.cos(p-j*1.08))*m;
      const swell=ease((charge-j*.19)*2.8);
      const sac=add(5+j,-3+x+j*10,[-12,-14.5,-11][j]+y+(j-1)*pitch*10,
        pitch+(j-1)*.28,1+.12*pump+.19*swell);
      sac.heat=.24*pump+.76*swell
    }
    for(let j=0;j<2;j++){
      const arm=add(2+j,-4+x+4*j,6+y);
      const raise=j?5*pull:8.5*load*(1-.57*charge)+1.3*beat*(1-impact);
      const reach=j?2*pull:-2.2*load-1.6*impact;
      arm.wx=(j?-11:-21)+reach-arm.x;
      arm.wy=deck[j]-(j?13:11.5)-raise-arm.y*grip;
      // Scissor edges meet at ~0.35 radians on either side of the pin.
      arm.gape=j?.34+.23*pull:.35+.32*load+.095*(1-impact);
      arm.aim=j?-1.18+.12*pull:-.78+.28*load
    }
    for(let j=0;j<4;j++){
      const side=j<2?-1:1,far=j%2;
      const leg=add(8+j,6+x+side*(far?7:10),6+y+side*9*pitch);
      // Two-link inverse kinematics with the knee angled out. Very steep
      // changes in deck height extend the short hydraulic cylinder.
      const dx=[-7,3,17,30][j]-leg.x,dy=deck[2+j]-leg.y*grip;
      const d=Math.hypot(dx,dy),shin=Math.max(16,d-8),thigh=11.6;
      const along=(d*d+thigh*thigh-shin*shin)/(2*d);
      const bend=side*Math.sqrt(Math.max(0,thigh*thigh-along*along));
      leg.kx=(dx*along+dy*bend)/d;leg.ky=(dy*along-dx*bend)/d;
      leg.fx=dx;leg.fy=dy
    }
    const wrist=parts[2],tip=wrist.aim+wrist.gape;
    return {row:1,scale:1,parts,paint:true,boarder:true,grip,drive:impact,charge,
      contact:{x:wrist.x+wrist.wx-14.5*Math.cos(tip)-8*Math.sin(tip),y:grip*deck[0]},
      muzzle:{x:head.x-11*Math.cos(head.a)-grip*5*Math.sin(head.a),
        y:head.y-11*Math.sin(head.a)+grip*5*Math.cos(head.a)},
      order:gripOrder,breaks:gripBreaks,light:.25+charge}
  }
  // Bounds and hinge registrations on the separate 480px animation atlas.
  const cells=[
    [1,19,166,130,84,86],[178,16,141,140,249,88],[332,20,145,132,404,92],
    [3,201,154,71,138,248],[165,178,152,113,298,216],[332,222,144,59,456,249],
    [7,341,153,88,143,388],[183,305,96,161,258,329],[320,316,159,133,339,433]
  ];
  function piece(c,id,k){
    const [x,y,w,h,px,py]=cells[id];
    region(c,'Boarder',x,y,w,h,(x-px)*k,(y-py)*k,w*k,h*k)
  }
  function strut(c,id,x,y,dx,dy,k){
    const [u,v]=id===6?[-114,17]:id===7?[-67,132]:[-115,0];
    c.save();c.translate(x,y);
    c.rotate(Math.atan2(dy,dx)-Math.atan2(v,u));
    c.scale(Math.hypot(dx,dy)/Math.hypot(u,v),k);
    piece(c,id,1);c.restore()
  }
  function boarderPart(c,pose,i,age,cool){
    const b=pose.parts[i],elapsed=age-gripBreaks[i][0],loose=sat(elapsed/.23);
    c.save();
    c.globalAlpha*=1-.64*cool;
    if(!i){
      piece(c,0,.276);
      if(age>0)for(const j of [1,2,4,8,10]){
        if(age<gripBreaks[j][0])continue;
        const p=pose.parts[j];
        fracture(c,p.x-b.x,(p.y-b.y)*pose.grip,j===1?Math.PI:1.6,6,age-gripBreaks[j][0],true)
      }
    }else if(i===1){
      piece(c,1,.222);
      light(c,-6.5,-.55,5,'#ffbf28',.46+pose.charge);
      if(pose.charge>.05)light(c,-8,5,9,'#ff6916',pose.charge)
    }else if(i<=3){
      if(i===3)c.globalAlpha*=.78;
      strut(c,3,0,0,b.wx,b.wy,.132);
      c.translate(b.wx,b.wy);c.rotate(b.aim);
      const open=b.gape+.36*loose;
      c.rotate(-open);piece(c,5,.115);c.rotate(open*2);piece(c,4,.112)
    }else if(i===4){
      c.rotate(-.27);piece(c,8,.122);c.rotate(.48);piece(c,8,.105)
    }else if(i<8){
      const burst=sat(elapsed/.12);
      c.scale(1+.14*b.heat+.15*Math.sin(burst*Math.PI),1-.9*burst);
      c.globalAlpha*=1-burst*burst;
      piece(c,2,i===6?.103:.084);light(c,-1,-1,6,'#ff2435',b.heat)
    }else{
      if(i%2)c.globalAlpha*=.81;
      const curl=(i<10?1:-1)*loose;
      strut(c,6,0,0,b.kx,b.ky,.132);
      c.translate(b.kx,b.ky);c.rotate(curl*1.4);
      strut(c,7,0,0,b.fx-b.kx,b.fy-b.ky,.132)
    }
    c.restore()
  }
  function swarmPose(pose,p,m,bank,bite,snap,charge,grip=0,until=1){
    const {parts,row}=pose,drone=row===1,base=pivots[row],k=drone?.034:.042;
    const [cx,cy]=base[0];
    // Load the cutting jaw, drive it into the plating, then let the weight
    // settle. The last part of the downswing meets the first frame of recoil.
    const drive=m*Math.max(Math.abs(snap),grip?sat(1-until/.086)**2:0);
    const load=m*bite,stroke=Math.sin(p)*m;
    const lift=grip*(drive*1.6-load*1.35+.28*stroke);
    const roll=grip*(.076*load-.092*drive)-.12*bank;
    const co=Math.cos(roll),si=Math.sin(roll);
    parts[0].y=lift;parts[0].a=roll;parts[0].h=1+.024*stroke+.04*charge;
    pose.scale*=swarmSize(row,grip);
    pose.drive=drive;pose.grip=grip;
    let tailTurn=0;
    for(let i=1;i<8;i++){
      const [x,y]=base[i],q=parts[i],s=i%2?-1:1;
      q.x=((x-cx)*co-(y-cy)*si)*k;q.y=lift+((y-cy)*co+(x-cx)*si)*k;
      if(!drone&&i>=5){
        if(i>5){
          const prev=parts[i-1],dx=(x-base[i-1][0])*k,dy=(y-base[i-1][1])*k;
          q.x=prev.x+dx*Math.cos(tailTurn)-dy*Math.sin(tailTurn);
          q.y=prev.y+dy*Math.cos(tailTurn)+dx*Math.sin(tailTurn);
        }
        q.a+=roll+grip*(.13*drive-.18*load);
        tailTurn=q.a;
      }else if(drone&&i>=5){
        q.a=roll;q.h=1+m*.105*Math.sin(p-i*.88)+.15*charge;
      }else if(drone&&i>=3){
        q.a=roll+m*(.34*Math.sin(p*2+s*.57)+s*.24*charge);q.h=1+.17*stroke;
      }else if(drone){
        q.a=roll-s*(.18*stroke+.28*charge)+.14*bank;q.h=1;
        if(grip)q.a=roll-grip*(s===grip?.24+.19*drive-.35*load:.1+.23*load+.28*drive-.24*charge+.08*stroke);
      }else if(i<3){
        const phase=p-.52*(i-1),sweep=m*(Math.sin(phase)+.16*Math.sin(phase*2));
        q.a=roll+.31*sweep+.13*bank+.17*charge;
        q.h=1-.29*sweep-.16*charge;
      }else{
        q.a=roll+(i===3?.065*stroke+.11*charge:-.08-.12*stroke-.31*charge-.34*load);
        if(grip)q.a-=grip*(.29+.12*drive)
      }
    }
    if(grip){
      const q=parts[(drone?1:3)+(grip>0?1:0)],len=drone?14.6:9;
      pose.contact={x:(q.x-len*Math.cos(q.a))*pose.scale,
        y:(q.y-len*Math.sin(q.a)+(drone?1:4)*grip)*pose.scale}
    }
    pose.paint=true;pose.unit=k;return pose
  }
  function boardingShadow(c,pose){
    if(pose.boarder){
      c.save();
      for(let i=8;i<12;i++){
        const leg=pose.parts[i];
        disc(c,leg.x+leg.fx,leg.y+pose.grip*leg.fy,6,1.65,'#010514ae')
      }
      c.restore()
    }
    c.save();c.translate(-3,pose.grip*6);c.scale(1.5,.84);
    const shade=c.createRadialGradient(0,0,6,0,0,34);
    shade.addColorStop(0,'#020816ef');shade.addColorStop(.55,'#04091ccc');shade.addColorStop(1,'#040a1800');
    c.fillStyle=shade;c.fillRect(-34,-34,68,68);c.restore()
  }
  function contactLight(c,{contact,drive}){
    if(drive>.1)light(c,contact.x,contact.y,10,'#ffab43',drive)
  }
  function trim(c,tint,width,...path){
    c.strokeStyle=tint;c.lineWidth=width;c.beginPath();c.moveTo(path[0],path[1]);
    for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
    c.stroke()
  }
  function disc(c,x,y,w,h,fill){
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
  }
  // Broad, joint-local material accents remain readable after the original
  // fasteners and cables are smaller than one screen pixel.
  function details(c,pose,i){
    const steel='#d3edff',ink='#09152a';
    c.lineJoin='round';
    if(pose.row){
      if(i===0){
        trim(c,ink,2.7,-4,2,2,-3,10,-4,15,-1);
        trim(c,'#92b8d9',1.9,-4,1,2,-4,10,-5,15,-2);
        trim(c,steel,.92,-4,1,2,-4,7,-4.7);
        trim(c,'#ff9d44',1.38,5,-2.4,9,-3);
        trim(c,ink,3.6,-11,.8,-6,-.55);
        trim(c,'#ffb810',2.25,-11,.8,-6,-.55);
        trim(c,'#fff7b2',.91,-10.9,.51,-7,-.5)
      }else if(i<=2){
        c.scale(1,i===1?1:-1);
        trim(c,ink,1.8,-6,1.2,-3,-1.5,0,-2,3,-1);
        trim(c,steel,.9,-6,1,-3,-1.8,0,-2.3,3,-1.3);
        disc(c,-.4,.25,1.68,1.68,ink);disc(c,-.4,.25,.95,.95,'#ffb049')
      }else if(i>=5){
        const x=i===5?-1.3:.3,y=i===5?-1.85:-1.65;
        disc(c,x,y,2.04,1.98,'#ae092e');disc(c,x-.3,y-.42,1.51,1.22,'#ff3341');
        disc(c,x-.75,y-.94,.75,.46,'#ffceab')
      }
    }else if(i===0){
      for(let j=0;j<3;j++)trim(c,j===2?'#f86753':'#96b5cd',.88,1+j*3,-1,2.3+j*3,.7,2.8+j*3,4)
    }else if(i<=2){
      c.save();if(i===1)c.translate(-1,-4.3);else c.translate(2,1.7);
      trim(c,'#193752',1.38,-3,-1.7,4,-4.92,12,-7.65,18,-8.65);
      trim(c,steel,.86,-3,-2,4,-5.24,12,-7.94,18,-8.94);
      trim(c,'#fe6043',1.21,6,-5.66,9,-6.67);c.restore();
    }else if(i===3){
      trim(c,steel,1.13,-10,.7,-6,-2,-2,-3,2.3,-5);
      disc(c,-4.3,.52,2.6,2.24,ink);disc(c,-4.3,.52,1.94,1.76,'#ff1c36');
      disc(c,-4.5,.38,.63,1.36,'#fff5cb')
    }
  }
  function brace(c,pose){
    // Fold the knees as the thorax drops, keeping both feet on the hull.
    const s=pose.grip;
    for(const j of [0,1]){
      const x=1+j*8,knee=x+4+j*1.7,end=x+1+j*7;
      const path=[x,s*5,knee,s*10,end,s*17-pose.parts[0].y,end-3,s*17-pose.parts[0].y];
      trim(c,'#0a1226',3.1,...path);trim(c,'#7995ad',1.7,...path);
      disc(c,knee,s*10,1.22,1.22,'#ffe0a1')
    }
  }
  function swarmPart(c,pose,i,age,cool){
    if(pose.boarder)return boarderPart(c,pose,i,age,cool);
    const {row,unit:k}=pose,[x,y]=pivots[row][i];
    const elapsed=age-separation[row][i][0];
    c.save();
    if(row&&i>=5&&elapsed>0){
      const u=sat(elapsed/.116);
      c.scale(1+.12*Math.sin(u*3.14),1-.91*u);
      c.globalAlpha*=1-u*u
    }
    if(row&&!i&&elapsed>0){
      const fold=sat(elapsed/.18);
      c.scale(1-.16*fold,1-.65*fold)
    }
    c.globalAlpha*=1-cool*.66;
    if(!i&&pose.grip&&age<.12)brace(c,pose);
    part(c,row?'Drone':'Wing',i,x,y,k);
    details(c,pose,i);
    if(age>0&&!i)for(const j of row?[1,2,5,6,7]:[1,2,5]){
      const dt=age-separation[row][j][0];if(dt<0)continue;
      const p=pose.parts[j];
      fracture(c,p.x,p.y,Math.atan2(p.y,p.x),row?6:4,dt,true,.86)
    }
    if(!i)light(c,row?-8.7:-12.6,row?0:-1,5.6,row?'#ffb81e':'#ff202d',(.21+pose.light*.68)*(1-cool));
    c.restore()
  }
  const miniPins=[[20,-38],[15,-1],[17,38]];
  // Trace the visible half of the spiral on a cone. A ridge disappears at
  // the far side, so there is no backwards jump at the end of a revolution.
  function auger(c,rig){
    const turn=rig.turn*Math.PI*2;
    c.save();c.lineCap='round';
    for(let i=0;i<2;i++){
      c.beginPath();
      let visible=false;
      for(let j=0;j<=80;j++){
        const u=j/80,angle=turn+i*Math.PI-14.6*u;
        if(Math.cos(angle)<0){visible=false;continue}
        const x=-75+35*u,y=(.7+13*u)*Math.sin(angle);
        if(visible)c.lineTo(x,y);else c.moveTo(x,y);
        visible=true
      }
      c.strokeStyle='#071226c9';c.lineWidth=2.8;c.stroke();
      c.strokeStyle='rgb('+Math.round(195+60*rig.charge)+',230,'+Math.round(255-74*rig.charge)+')';
      c.lineWidth=1.07;c.stroke()
    }
    c.restore()
  }
  // Jaw coordinates are registered to the open-mouth cell in Scrapper.webp.
  // The two sets of teeth are rigid. Their roots tuck under the eye and
  // cheek, with the stationary motor behind the cutting edges.
  function scrapperJaws(c,upper,lower){
    c.save();c.scale(.192,.192);c.translate(-262,-691);
    const jaw=()=>region(c,'Scrapper',2,540,212,315,2,540,212,315);
    c.save();
    const tuck=1-upper;
    c.translate(166,676);c.rotate(-.39*tuck);c.translate(-166+38*tuck,-676+13*tuck);
    c.beginPath();c.moveTo(0,540);c.lineTo(88,540);
    c.bezierCurveTo(162,552,186,622,184,703);c.lineTo(126,703);
    c.lineTo(129,668);c.lineTo(113,673);c.lineTo(123,654);c.lineTo(102,654);
    c.lineTo(112,628);c.lineTo(86,638);c.lineTo(93,609);c.lineTo(63,627);
    c.lineTo(69,593);c.lineTo(37,617);c.lineTo(40,594);c.lineTo(8,615);
    c.lineTo(0,613);c.closePath();c.clip();
    jaw();c.restore();
    c.save();
    const close=1-lower;
    c.translate(165,715);c.rotate(.41*close);c.translate(-165+35*close,-715-13*close);
    c.beginPath();c.moveTo(124,684);c.lineTo(182,684);c.lineTo(191,783);
    c.quadraticCurveTo(133,862,30,852);c.lineTo(1,795);c.lineTo(28,801);
    c.lineTo(28,783);c.lineTo(48,797);c.lineTo(44,778);c.lineTo(72,794);
    c.lineTo(65,774);c.lineTo(91,785);c.lineTo(83,766);c.lineTo(110,780);
    c.lineTo(99,753);c.lineTo(125,764);c.lineTo(111,732);
    c.lineTo(126,740);c.closePath();c.clip();
    jaw();c.restore();
    // Roll the muscular lip back over the roots of the fangs. This strip
    // excludes the small teeth painted on the resting body.
    const roll=.5*(upper+lower);
    c.save();
    c.translate(159+17*roll,699+12*(lower-upper));c.scale(.96-.7*roll,.965+.19*roll);c.translate(-143,-699);
    c.beginPath();c.moveTo(-2,615);
    c.bezierCurveTo(52,550,144,597,147,699);
    c.bezierCurveTo(149,778,47,845,1,808);
    c.bezierCurveTo(46,779,83,747,82,699);
    c.bezierCurveTo(81,659,39,626,-2,620);
    c.closePath();c.clip();
    region(c,'Scrapper',2,85,185,265,-15,556,185,265);c.restore();
    c.restore()
  }
  function scrapperMotor(c,extension){
    // The auger rides on a telescoping spindle. The side facing the throat
    // is in shadow even when both rows of teeth are fully exposed.
    const metal=c.createLinearGradient(0,-10,0,14);
    for(const [stop,color] of [[0,'#121221'],[.18,'#394659'],[.3,'#718197'],
      [.42,'#283344'],[.64,'#151b27'],[.89,'#252536'],[1,'#090917']])metal.addColorStop(stop,color);
    c.save();c.translate(0,2);
    for(let i=0;i<3;i++){
      const x=-29-i*(6+extension*.65),h=13-i*.78;
      disc(c,x,0,3.9,h,metal);
      c.fillStyle=metal;c.fillRect(x-7,-h,7,h*2);
      disc(c,x-7,0,4.4,h,metal);
      c.beginPath();c.ellipse(x-5.5,0,4.4,h,0,-1.62,1.57);
      c.strokeStyle='#090d1ab3';c.lineWidth=1.1;c.stroke();
      c.beginPath();c.ellipse(x-6.5,0,4.4,h,0,-1.15,-.17);
      c.strokeStyle='#a9bed0a1';c.lineWidth=.56;c.stroke()
    }
    c.restore()
  }
  function scrapper(c,e,capture,broken,flex,calm,exposure,rig=e.cutter){
    const nodes=e.weakNodes;
    const gape=rig.gape??0,damage=rig.rupture??0;
    const k=.192;
    c.save();c.imageSmoothingEnabled=true;
    // The fins hinge at the rivet line. Capture only that piece on sever.
    for(let i=0;i<2;i++){
      const id=i?'mini-0-ventral-fin':'mini-0-dorsal-fin';
      if(capture?capture!==id:broken.has(id))continue;
      const side=i?1:-1;
      // The base follows the sloping back. Flex further at the thin tip.
      const bend=flex[i],rootY=i?36:-34;
      c.save();c.translate(16,rootY-side*1.65);c.transform(1,0,side*bend*.88,1+bend,0,0);
      c.translate(-16,-rootY);
      part(c,'Scrapper',i+1,435,430,k);c.restore()
    }
    if(!capture){
      const a=c.globalAlpha;
      if(e.hitFlash>0)c.filter='brightness('+ (1+3*e.hitFlash) +')';
      // The jaw socket stays dark behind the moving lips and motor.
      disc(c,-34,2,13,17,'#180e1c');
      disc(c,-36,2,9,13,'#0c101b');
      // The drill spins about its long axis. Sweep reflections down the
      // flutes while the motor recoils independently of the lips.
      const slide=rig.slide??gape;
      scrapperMotor(c,slide);
      c.save();c.translate(-3*slide,2.4);
      c.scale(1+.067*gape,1+.028*Math.sin(rig.turn*6.28));
      // The drill atlas includes a few pixels of the original stationary lip.
      c.beginPath();c.moveTo(-82,-1);c.lineTo(-45,-12);
      c.quadraticCurveTo(-34,-18,-34,0);c.quadraticCurveTo(-35,17,-45,13);
      c.lineTo(-82,1);c.closePath();c.clip();
      part(c,'Scrapper',3,435,443,k);
      if(!calm){
        c.globalAlpha=a*sat(.12+.72*rig.charge+.12*Math.sin(rig.turn*12.56));
        part(c,'Scrapper',13,430,443,k);c.globalAlpha=a
      }
      if(!calm)auger(c,rig);
      c.restore();
      // Muscle behind the hinged teeth follows the skull as they fold in.
      c.save();c.beginPath();c.moveTo(-27,-34);
      c.bezierCurveTo(-42,-20,-16,-17,-22,4);
      c.bezierCurveTo(-24,19,-42,18,-44,22);
      c.lineTo(-46,33);c.lineTo(-10,37);c.lineTo(-10,-30);c.closePath();c.clip();
      part(c,'Scrapper',0,435,430,k);c.restore();
      scrapperJaws(c,rig.upper??gape,rig.lower??gape);
      c.save();
      c.beginPath();c.moveTo(-25,-48);c.lineTo(-25,-34);
      c.bezierCurveTo(-39,-21,-19,-13,-21,3);
      c.bezierCurveTo(-23,17,-28,23,-43,26);
      c.lineTo(-45,52);c.lineTo(85,52);c.lineTo(85,-48);c.closePath();c.clip();
      part(c,'Scrapper',0,435,430,k);c.restore();
      // Only lasting damage exposes the ventral wound.
      if(damage>.005){
        c.save();c.beginPath();c.moveTo(-19,33);c.lineTo(34,11);c.lineTo(42,12);
        c.lineTo(42,52);c.lineTo(-19,52);c.clip();
        c.globalAlpha=a*damage;part(c,'Scrapper',10,435,430,k);c.restore()
      }
      c.save();c.translate(17.5,-3);
      const spin=calm?0:rig.turn*.46;
      for(let i=0;i<3;i++){
        const angle=spin+i*2.094;
        c.beginPath();c.arc(0,0,18.8,angle,angle+.59+rig.charge*.5);
        c.strokeStyle='#071632';c.lineWidth=2.6;c.stroke();
        c.strokeStyle=i===0?'#ffb75d':'#caeaff';c.lineWidth=1.16;c.stroke()
      }
      c.restore();
      light(c,-18,-24,5,'#ff8f3f',.55+gape);
      light(c,50,-2,12,'#da57ff',.37+.23*Math.cos(rig.beat)+rig.kick);
      for(let i=0;i<3;i++){
        const [x,y]=miniPins[i],n=nodes[i];
        if(n.destroyed){
          const age=Math.max(0,e.clock-(n.hitTime??e.clock));
          if(i===1)fracture(c,x,y,.2,33,age,calm,.94);
          else fracture(c,x,i===0?-35:35,i===0?-1.34:1.29,36,age,calm,.36);
          continue
        }
        light(c,x,y,i===1?22:11,'#d84cff',exposure[i]?.96:.22+.5*rig.charge)
      }
    }
    c.restore();return true
  }
  const K=.243,ox=373,oy=422;
  const arms=[
    [[510,197],[599,204],[681,151],[758,103],[855,99]],
    [[548,283],[627,294],[715,250],[795,210],[922,203]],
    [[597,377],[682,400],[760,363],[820,337],[930,351]],
    [[568,483],[648,512],[732,484],[795,471],[925,516]],
    [[506,553],[595,589],[662,586],[749,591],[836,628]],
    [[436,611],[497,654],[549,663],[604,658],[697,697]]
  ];
  const toLocal=([x,y])=>[(x-ox)*K,(y-oy)*K];
  function root(i){return toLocal(i<2?[[332,385],[413,463]][i]:arms[i-2][0])}
  // Bending waves travel from socket to loaded hook. Every slice inherits
  // the end point of the preceding one; the steel hook stays rigid.
  function limb(c,i,time,calm,age=0,contacts=null,motion={}){
    const path=arms[i],[ax,ay,w,h,u,v]=maps.Redlash[i+1];
    const side=(i-2.5)/2.5,fan=(motion.spread||0)*Math.exp(-age*4);
    const recoil=(motion.kick||0)*Math.exp(-age*4);
    let [x,y]=toLocal(path[0]);
    for(let slice=0;slice<10;slice++){
      const j=Math.floor(slice/3),f=(slice%3)/3,span=j===3?1:1/3;
      const [x0,y0]=path[j],[x1,y1]=path[j+1],z=j+f;
      const a=x0+(x1-x0)*f,b=y0+(y1-y0)*f,d=a+(x1-x0)*span,e=b+(y1-y0)*span;
      // Adjacent tendons share a slow current. The stronger wave travels
      // outward while the wrist trails the base and curls back under load.
      const ripple=Math.sin(3.95*time-.91*z+i*.96);
      const turn=calm?0:(.105+.058*z)*ripple*(1-.32*fan)
        +.12*Math.sin(2.18*time+i*.53-.55*z)
        +side*(fan*(.56-.26*z)-recoil*.43)
        +Math.min(1,age*3)*.19*z*Math.sin(age*6+i);
      const dx=K*((d-a)*Math.cos(turn)-(e-b)*Math.sin(turn));
      const dy=K*((d-a)*Math.sin(turn)+(e-b)*Math.cos(turn));
      if(c){
        const l=slice===0?u:a-3,r=j===3?u+w:d+3;
        c.save();c.translate(x,y);c.rotate(turn);
        region(c,'Redlash',ax+l-u,ay,r-l,h,(l-a)*K,(v-b)*K,(r-l)*K,h*K);
        c.restore()
      }
      if(contacts){
        contacts.push({slot:i,x:x+dx*.5,y:y+dy*.5,r:j===0?11:7});
        if(j===3)contacts.push({slot:i,x:x+dx,y:y+dy,r:8})
      }
      x+=dx;y+=dy
    }
    return [x,y]
  }
  function beak(c,opening){
    const jaw=sat(opening),shut=1-jaw;
    // Separate the keratin plates at their actual hinges. The throat stays
    // behind both cutting edges, with the armoured cheek covering the pivots.
    c.save();c.translate(-40,1);c.scale(1,.18+.82*jaw);c.translate(40,-1);
    c.beginPath();c.moveTo(-72,-18);c.lineTo(-32,-19);c.lineTo(-28,24);
    c.lineTo(-68,36);c.lineTo(-61,10);c.closePath();c.clip();
    part(c,'Redlash',10,ox,oy,K);c.restore();
    c.save();c.translate(-45,6);c.rotate(.39*shut);c.scale(1-.2*shut,1-.45*shut);c.translate(45,-6);
    c.beginPath();c.moveTo(-89,22);c.lineTo(-73,27);c.lineTo(-57,12);
    c.lineTo(-45,4);c.lineTo(-24,7);c.lineTo(-29,51);c.lineTo(-88,50);c.closePath();c.clip();
    part(c,'Redlash',10,ox,oy,K);c.restore();
    c.save();c.translate(-41,-15);c.rotate(.5*jaw);c.translate(41,15);
    c.beginPath();c.moveTo(-90,-33);c.lineTo(-37,-28);c.lineTo(-31,-2);
    c.lineTo(-42,4);c.quadraticCurveTo(-70,2,-75,24);c.lineTo(-89,26);c.closePath();c.clip();
    part(c,'Redlash',0,ox,oy,K);c.restore();
  }
  function redlash(c,b,nodes,motion,hit,calm,reach,exposure){
    const {windup,aperture,kick}=motion;
    const beat=calm?0:Math.sin(b.clock*6.6);
    const damage=sat(1-b.hp/b.max);
    const attack=sat(.74*aperture+.45*windup+.38*kick+.25*damage);
    c.save();c.imageSmoothingEnabled=true;
    for(let i=0;i<6;i++){
      if(nodes[i+2].detached)continue;
      if(i===reach?.slot){
        if(reach.mode!=='aim')continue;
        const t=sat((1-reach.warn/reach.full)*1.48),u=t*t*(3-2*t);
        const [x,y]=root(i+2);
        c.save();c.translate(x,y);c.rotate((i<3?-1:1)*u*2.76);
        c.scale(1-.38*u,1-.28*u);c.translate(-x,-y);
        c.globalAlpha*=1-sat((u-.66)/.34);
        limb(c,i,b.clock,calm,0,null,motion);c.restore()
      }else limb(c,i,b.clock,calm,0,null,motion)
    }
    const a=c.globalAlpha;
    if(hit>0)c.filter='brightness('+(1+hit*3)+')';
    beak(c,attack);
    c.save();c.beginPath();c.moveTo(-57,-27);c.lineTo(-41,-13);
    c.lineTo(-43,6);c.lineTo(-44,23);c.lineTo(-50,74);c.lineTo(53,79);c.lineTo(53,-75);c.lineTo(-57,-75);
    c.closePath();c.clip();
    part(c,'Redlash',0,ox,oy,K);
    // Keep the hard outer shell stable while the exposed heart swells.
    c.save();c.translate(4,1);c.scale(1+.035*beat,1+.05*beat);c.translate(-4,-1);
    c.beginPath();c.ellipse(4,1,21+8*attack,19+11*attack,-.6,0,Math.PI*2);c.clip();
    c.globalAlpha=a*sat(.08+.77*attack+damage*.5);
    part(c,'Redlash',10,ox,oy,K);c.restore();
    c.restore();
    light(c,4,0,31+beat*3,'#ff152e',.16+.12*beat+.22*attack);
    light(c,-37,-31,7,'#ff7233',.4+.65*windup);
    for(let i=0;i<nodes.length;i++){
      const [x,y]=root(i),node=nodes[i];
      if(i-2===reach?.slot)continue;
      if(node.detached){
        const direction=(i-4.5)*.42;
        fracture(c,x-3*Math.cos(direction),y-3*Math.sin(direction),direction,22,b.clock-node.severedAt,calm);
      }else if(!node.destroyed&&exposure[i])light(c,x,y,i<2?13:10,'#ff795e',.8)
    }
    c.restore();return true
  }
  function hook(c){
    const [x,y,w,h,u,v]=maps.Redlash[3];
    c.scale(-1,1);
    region(c,'Redlash',x+812-u,y,u+w-812,h,-10,(v-331)*.39,(u+w-812)*.39,h*.39)
  }
  // Taper continuous fibres along the grab path, even after the halves separate.
  function muscle(c,points,time,pale,cut){
    const rows=points.map(([x,y,u],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const r=(14-6*u)*(1+.084*Math.cos(u*33-time*4)+.062*Math.sin(u*51+time*1.3));
      return {x,y,u,angle,nx:-r*Math.sin(angle),ny:r*Math.cos(angle)}
    });
    const colors=pale?['#301e35','#79616a','#b99e94','#ffe2bc']:['#120f28','#59102d','#9e1636','#f46668'];
    if(!cut)for(const side of [-1,1]){
      c.beginPath();
      for(const {x,y,nx,ny} of rows)c.lineTo(x+nx*side,y+ny*side);
      c.strokeStyle='#0b0917';c.lineWidth=4.6;c.stroke();
      c.strokeStyle=tiers.Redlash.color;c.lineWidth=1.95;c.stroke()
    }
    const bands=[0,1,2,1,2,3,2,0];
    for(let i=0;i<rows.length-1;i++){
      const a=rows[i],b=rows[i+1];
      const g=c.createLinearGradient(a.x-a.nx,a.y-a.ny,a.x+a.nx,a.y+a.ny);
      bands.forEach((key,j)=>g.addColorStop(j/7,colors[key]));
      c.fillStyle=g;c.beginPath();
      const dx=(b.x-a.x)*.04,dy=(b.y-a.y)*.04;
      c.moveTo(a.x-a.nx-dx,a.y-a.ny-dy);c.lineTo(a.x+a.nx-dx,a.y+a.ny-dy);
      c.lineTo(b.x+b.nx,b.y+b.ny);c.lineTo(b.x-b.nx,b.y-b.ny);c.fill()
    }
    for(let i=-7;i<=7;i++){
      c.beginPath();
      for(const {x,y,u,nx,ny} of rows){
        const z=i/8+Math.sin(i*5+u*17-time*1.2)*.069+.048*Math.sin(i+u*53+time*2);
        c.lineTo(x+nx*z,y+ny*z)
      }
      c.strokeStyle=i===7?'#cee7ff99':i%3?'#230e197a':'#ffcbc75a';
      c.lineWidth=.8+.35*Math.sin(i*5);c.stroke()
    }
    const [sx,sy,,,u,v]=maps.Redlash[3];
    for(const {x,y,u:t,angle} of rows){
      if(![3,10,16,21].includes(Math.round(t*24)))continue;
      c.save();c.translate(x,y);c.rotate(angle);c.scale(1-t*.29,1-t*.29);
      region(c,'Redlash',sx+566-u,sy+340-v,50,83,-10,-17,20,34);
      c.restore()
    }
  }
  return {prepare,ready,swarmSize,swarmPose,boarderPose,swarmPart,boardingShadow,contactLight,miniPins,scrapper,root,limb,redlash,hook,muscle,fracture,separation,effects,tissue,tiers,outlined}
})();
