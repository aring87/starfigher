#!/usr/bin/env node
'use strict';
// Orthographic relief for the Exodus swarm. Each 192 px cell covers 64
// game units with its bearing at the centre. Opposed limbs are lit separately.
const {writePng}=require('./build-bloodstar-masks.cjs');
const path=require('node:path');
const {hypot,cos,sin,floor,ceil,abs,max,min,sqrt,pow,exp}=Math;
const anchor=process.argv.includes('--anchor');
const kiln=process.argv.includes('--kiln');
const trench=process.argv.includes('--trench');
const orchard=process.argv.includes('--orchard');
const vesper=process.argv.includes('--vesper');
const unit=6,N=64*unit,cell=N/2,W=8*cell,types=trench||vesper||orchard?2:anchor||kiln?1:8,H=2*types*cell;
const pixels=Buffer.alloc(W*H*4);
const height=new Float32Array(N*N),material=new Uint8Array(N*N),power=new Float32Array(N*N);
const sat=x=>max(0,min(1,x)),noise=n=>{const x=sin(n*12.995)*48756.33;return x-floor(x)};
const [black,gun,edge,hide,muscle,ivory,copper,nerve,optic]=[0,1,2,3,4,5,6,7,8];
const colors=[[.2,.18,.32],[.69,.73,1.03],[1.29,1.4,1.67],[.64,.21,.34],[1.65,.24,.35],[2.6,2.14,1.67],[1.62,.87,.48],[2,.29,.29],[2.4,1.3,.24]];
function oval(x,y,w,h,a,z,d,m,light=0){
  const c=cos(a),s=sin(a),rx=hypot(w*c,h*s),ry=hypot(w*s,h*c);
  const left=max(0,floor(N/2+(x-rx)*unit)),right=min(N,ceil(N/2+(x+rx)*unit));
  const top=max(0,floor(N/2+(y-ry)*unit)),bottom=min(N,ceil(N/2+(y+ry)*unit));
  for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
    const u=(i+.5-N/2)/unit-x,v=(j+.5-N/2)/unit-y;
    const r=1-((u*c+v*s)/w)**2-((v*c-u*s)/h)**2;
    if(r<=0)continue;
    const k=j*N+i,q=sqrt(r),depth=z+d*q;
    if(depth<height[k])continue;
    height[k]=depth;material[k]=m;power[k]=light*(.3+.7*q)
  }
}
// Sweep an arched, tapered cross section along a quadratic curve.
function arc(x,y,cx,cy,ex,ey,w0,w1,z,m,light=0,bow=0){
  const steps=ceil(9*(hypot(cx-x,cy-y)+hypot(ex-cx,ey-cy)));
  for(let i=0;i<=steps;i++){
    const t=i/steps,u=1-t,r=max(.055,w0*u+w1*t+bow*t*u*4);
    oval(x*u*u+cx*2*u*t+ex*t*t,y*u*u+cy*2*u*t+ey*t*t,r,r,0,z,r*.62,m,light)
  }
}
function bearing(x,y,r,z){
  for(const [k,m,d] of [[1,black,0],[.87,edge,.28],[.72,gun,.57],[.53,black,.78],[.33,copper,1.05]])
    oval(x,y,k*r,k*r,0,z+d,.24,m)
}
function body(drone){
  const r=drone?10.1:7.1;
  oval(0,0,13.2,r,0,1,2.3,black);
  oval(.8,0,11.5,r*.85,0,2,2,muscle,.18);
  // Sinews drawn between layered collars, with growing ridges and vents.
  for(let i=0;i<5;i++){
    const x=11-i*3.7,h=r*(.56+.42*sin(.36+i*.64));
    for(const side of [-1,1]){
      arc(x-3,0,x-5,side*h*.69,x+2.4,side*h,1,.07,4+i*.38,gun,0,.78);
      arc(x-4,0,x-5.3,side*h*.56,x+1.1,side*h,.36,.04,5+i*.38,edge);
      arc(x-2,side*h*.39,x,side*h*.65,x+3,side*h*.68,.55,.1,5.6+i*.38,nerve,.62)
    }
  }
  for(const s of [-1,1]){
    arc(-9,0,-10,s*r*.95,-1,s*r*1.1,2,.12,6,gun,0,1);
    arc(-11,s*2,-9,s*r*.94,-3,s*r*1.1,.66,.12,7.6,edge);
    bearing(-3,s*(r-1.2),1.55,8);
    arc(-5,s*4.7,1,s*6.5,9,s*3.1,.81,.26,7.1,muscle,.4);
    if(drone){
      for(let i=0;i<3;i++){
        const x=-1+i*4.1;
        oval(x,s*5.15,2.2,2.4,0,7.5,1.36,hide);
        oval(x,s*5.15,1.65,1.9,0,8.2,1.44,muscle,.48);
        oval(x-.42,s*5.15-.53,.72,.41,-.4,9.7,.3,ivory,.28)
      }
    }
  }
  oval(1,0,11,3.9,0,7.7,1.1,black);
  for(let i=0;i<4;i++){
    const x=9-i*3.35;
    oval(x,0,3.8,3.3+.32*i,0,8+i*.51,1.08,gun);
    arc(x-.7,-2.4,x+3.6,0,x-.7,2.4,.25,.22,9.15+i*.51,i===1?nerve:edge,i===1?.95:0)
  }
  // The optic is embedded in an iris of gunmetal and brass.
  const x=-6.4;
  bearing(x,0,drone?5.1:4.6,11);
  oval(x,0,3.35,3.14,0,12.42,.8,hide);
  oval(x,0,2.86,2.55,0,13,1.42,drone?optic:nerve,1.05);
  oval(x-.19,0,.66,2.12,0,14.55,.2,black);
  oval(x-1,-1.32,1.05,.56,-.56,15,.28,ivory,.48);
  for(const s of [-1,1]){
    arc(-12,s*2,-8,s*6.6,3,s*3.6,.46,.09,13.6,gun,0,.77);
    arc(-12,s*2,-9,s*6.3,1,s*4.1,.27,.05,14.44,edge)
  }
}
function blade(s,drone){
  if(!drone){
    // Webbing between the blade spars.
    for(let i=0;i<20;i++){
      const u=i/19;
      arc(0,0,9,s*(5+6*u),17+9*u,s*(5+12*u),1.45,.16,1.7+.54*sin(i*.8),i%4?hide:muscle,.13)
    }
    for(let i=0;i<3;i++){
      const x=26-i*5,y=17-i*6;
      arc(-2,0,6,s*(y*.94+1.8),x,s*y,2,.05,3+i*.69,gun,0,1.18);
      arc(-2,s,6,s*(y*.94+3.4),x,s*y,.68,.05,5.2+i*.69,edge);
      arc(0,0,9,s*y*.64,x-1,s*(y-.3),.42,.06,5.7+i*.69,nerve,.99,.21)
    }
    arc(-2,s*.7,6,s*14,25,s*17,1.5,.03,6.9,gun,0,1.29);
    arc(-3,s*.8,6,s*15.6,25,s*17,.5,.04,8.5,edge)
  }else{
    // Tension cables and a hooked limb that folds alongside the carapace.
    arc(-2,0,6,s*11,21,s*6,3,.17,2,hide,.13,1.5);
    arc(-1,s,8,s*12,23,s*5,1.5,.13,3.5,gun,0,1.33);
    arc(0,s,8,s*14,23,s*5,.61,.06,5.35,edge);
    arc(0,0,7,s*9,19,s*6,.92,.23,5.61,muscle,.74);
    for(let i=0;i<4;i++){
      const x=13-i*3.92,y=5.9-.41*i;
      arc(x,s*y,x+1.7,s*(y+3),x+5.4,s*(y+3.9),1.99,.06,6+.46*i,gun);
      arc(x,s*(y+.6),x+1.1,s*(y+3),x+4,s*(y+3.6),.56,.12,7.35+.46*i,edge)
    }
    arc(-1,0,-7,s*8,-13,s*7,2,.1,3,gun,0,.55);
    arc(-3,0,-8,s*8,-13,s*7,.58,.07,4.6,edge);
    arc(-10,s*6.5,-15,s*8,-17,s*3.5,1.1,.03,5.1,ivory);
    bearing(-6,s*4.3,2,6.2)
  }
  bearing(0,0,3.7,9)
}
function jaw(s,drone){
  const l=drone?14:11;
  arc(0,0,-7,s*5,-l,-s*.4,3,.27,2,hide,.08,1.34);
  arc(-1,-s,-6,s*1.5,-l,-s*.4,1.63,.3,3.2,muscle,.31);
  for(let i=0;i<5;i++){
    const x=-3-i*(l-4)/4,y=sin(i*.94)*1.1;
    arc(x,s*y,x-.45,s*(y-1.6),x+.97,s*(y-(i===4?4.4:2.8)),.86,.05,4.4,ivory)
  }
  arc(0,s,-6,s*6,-l,-s*.4,2.5,.03,5,gun,0,.85);
  arc(-1,s*2,-6,s*7,-l,-s*.4,.76,.03,6.7,edge);
  arc(0,s*1.1,-6,s*3.9,-l+1,0,.65,.1,7,nerve,.63);
  arc(-3,s*3,-3,s*6,2,s*7,1.1,.04,7.6,edge);
  bearing(0,0,2.5,8)
}
function spine(index,drone){
  const r=(drone?4.1:3.2)-index*.77;
  oval(3,0,5.6,r,0,1,1.25,hide,.23);
  for(const s of [-1,1]){
    arc(0,0,1,s*r,8,s*(r+1.6),1.8,.04,2.8,gun,0,.55);
    arc(-.5,s*r*.43,2,s*(r+.9),8,s*(r+1.6),.51,.06,4.5,edge)
  }
  oval(3,0,2.61,r*.71,0,4,1.24,muscle,.43);
  if(index===2){
    arc(0,0,5,-1.6,10,0,1.5,.1,5.1,gun);
    arc(2,-.8,5,-1.7,10,0,.37,.02,6,nerve,1)
  }else bearing(0,0,r*.65,5.75)
}
// Each strain has a different load-bearing limb and an illuminated tendon.
function strainLimb(row,s){
  function tine(x,y,cx,cy,tx,ty,r,z){
    arc(x,y*s,cx,cy*s,tx,ty*s,r,.05,z,gun,0,1.24);
    arc(x,(y+r*.55)*s,cx,(cy+r)*s,tx,ty*s,r*.33,.04,z+r*.9,edge);
    arc(x,y*s,cx,cy*s,tx,ty*s,r*.38,.04,z+r,muscle,.59)
  }
  if(row===2){ // Razors point both edges forward.
    tine(0,0,-1,19,-21,14,4,2);
    tine(0,0,9,9,15,9,3,4);
    tine(-4,8,-6,18,-15,19,2.7,6);
    bearing(-4,9*s,2.4,9)
  }else if(row===3){ // Bellows with ribbed gas bladders
    oval(8,6*s,13,6,.24*s,2,3,hide,.17);
    oval(8,6*s,11,4,.24*s,4,3,muscle,.59);
    for(let j=0;j<4;j++)tine(4*j,3+j,2+4*j,12+j,8+4*j,11+j,2,6);
    tine(-7,0,-5,14,26,13,3,6);
    tine(0,0,13,1,28,9,2.8,7)
  }else if(row===4){ // Split swept needles
    tine(-4,1,9,9,29,4,4,2);
    tine(-4,0,4,6,23,15,2,5);
    tine(0,0,-6,5,-15,4,2.2,6);
    bearing(5,5*s,2.55,7)
  }else if(row===5){ // Overlapping cheek shields
    oval(-3,5*s,13,7,0,2,4,gun);
    for(let j=0;j<4;j++){
      const x=7-j*5;
      tine(x,1,x-7,11,x+8,11,4.4,4+j);
      oval(x,5*s,1.2,1.6,.46*s,10,1.7,nerve,.82)
    }
    tine(-6,0,-18,4,-19,-3,3.1,8)
  }else if(row===6){ // Comb of recurved spines
    for(let j=0;j<5;j++)tine(j*2,2+j,15-j*5,10+j,22-j*8,13+7*sin(j*.78),2.7,2+j);
    tine(-3,0,1,9,19,6,3,7);
    bearing(5,6*s,2.3,10)
  }else{ // Crown with a second set of tusks
    tine(0,0,3,21,-16,15,4.1,2);
    tine(0,0,12,18,25,5,4.4,4);
    tine(-1,0,-11,15,-20,1,3.5,6);
    arc(-14,s*6,-20,s*5,-22,-2*s,2,.05,9,ivory);
    for(let j=-1;j<=1;j++)bearing(5*j,(9-j*j)*s,2.8,10)
  }
  bearing(0,0,3.7,11)
}
const glows=[null,null,[.15,.89,1],[1,.54,.12],[.66,1,.16],[.69,.35,1],[1,.21,.64],[.97,.83,.46]];
// Meridian siege sentry. Bearing locations correspond to the eight moving
// pieces of the live rig. The two rail tips separate as the gun charges.
function anchorPart(col,s){
  if(!col){
    body(true);
    for(const side of [-1,1]){
      arc(-10,side*4,-5,side*14,10,side*8,2.1,.55,12,gun,0,1.2);
      arc(-10,side*5,-5,side*14,10,side*8,.68,.12,14,edge);
      bearing(-3,side*9,2.6,15);
      arc(0,side*3,6,side*5,12,side*2,1.2,.25,13,copper);
      arc(0,side*3,6,side*5,12,side*2,.55,.12,15,optic,.9)
    }
  }else if(col<=2){
    oval(4,s*4,13,5.6,-s*.12,1,3,hide);
    for(let j=0;j<5;j++){
      const x=j*3;
      arc(x,0,x+2,s*7,x+6,s*8,1.55,.22,5,muscle,.38)
    }
    arc(-8,0,-8,15*s,21,s*9,5.2,.3,7,gun,0,2.8);
    arc(-12,0,-12,14*s,20,s*9,1.3,.1,10,edge);
    arc(-8,0,-6,13*s,17,s*9,1.1,.08,12,copper);
    for(let j=0;j<3;j++){
      const x=-3+j*4;
      arc(x,6*s,x+1,8*s,x+4,10*s,1.45,.8,13,black);
      arc(x,6*s,x+1,8*s,x+4,10*s,.78,.3,14.6,optic,1)
    }
    bearing(-7,2*s,3.45,13);bearing(0,0,3.1,11)
  }else if(col<=4){
    arc(2,0,-9,3*s,-18,0,3.8,1.55,5,black);
    arc(2,0,-10,3*s,-18,0,3.2,1.15,6,gun);
    arc(-3,2*s,-8,4*s,-17,s,.84,.28,10,edge);
    arc(-2,-2*s,-10,0,-18,-s,.86,.5,10,optic,.92);
    for(let i=0;i<3;i++)oval(-4-3*i,s,1.12,3.25,-s*.14,10,1.67,i===1?copper:gun);
    oval(-17,0,1.45,1.9,0,9,1,optic,1);bearing(0,0,2.9,12)
  }else{
    const r=7.5-(col-5)*1.35;
    oval(3,0,6.8,r,0,2,3,hide);
    for(const side of [-1,1]){
      arc(-2,0,3,r*side,10,r*side*.89,2.7,.28,6,gun,0,1);
      arc(-2,0,3,r*side,10,r*side*.89,.7,.08,9,edge);
      arc(3,0,5,r*.46*side,8,r*side*.44,1.05,.6,9,nerve,.91)
    }
    oval(3,0,1.65,r*.64,0,11,1,gun);
    if(col===7)oval(9,0,1.4,2.9,0,12,1,optic,.92)
  }
}
// Cinder Rail. The exchanger fins pivot independently around a living
// boiler. Each cylinder has a bright glass centre under two bands of steel.
function kilnPart(col,s){
  if(!col){
    body(true);
    for(const side of [-1,1]){
      arc(-9,side*3,-1,side*15,12,side*6,2,.1,12,gun,0,1.4);
      arc(-9,side*4,-1,side*16,12,side*6,.72,.05,14,edge);
      for(let j=0;j<3;j++){
        const x=4*j-2;
        oval(x,side*4.4,2.4,3.2,.46*side,14,2,black);
        oval(x,side*4.4,1.6,2.7,.46*side,15,2,optic,.94)
      }
    }
    bearing(-6,0,4.4,17);
    oval(-6,0,3,3,0,19,.75,nerve,1);
    oval(-6,0,1.1,2,0,20,.5,ivory,.8)
  }else if(col<3){
    arc(-3,0,6,s*11,18,s*6,4,2,3,hide,.1);
    for(let j=2;j>=0;j--){
      const x=j*6,y=2*j,sweep=17-j*3,z=6+(2-j)*4;
      arc(x,0,x-5,s*sweep,x+10,s*sweep,3.3,.2,z,gun,0,1);
      arc(x-1,0,x-7,s*sweep,x+10,s*sweep,1.2,.08,z+2,edge);
      arc(x,0,x-3,s*(sweep-2),x+7,s*(sweep-1),1.33,.1,z+2.5,muscle,.6);
      arc(x,0,x-3,s*(sweep-2),x+4,s*(sweep-2),.63,.06,z+3.6,optic,1);
      bearing(x,s*(2+y),2.5,z+4)
    }
    bearing(0,0,3.4,21)
  }else if(col<5){
    jaw(s,true);
    arc(-1,s,-12,s*13,-17,0,2.7,.08,10,copper,0,.6);
    arc(-1,s*2,-12,s*13,-17,0,.83,.06,13,ivory);
    bearing(-5,s*5,2.8,14);oval(-5,s*5,1.4,1.4,0,16,1,optic,.8)
  }else{
    const h=6-(col-5)*1.2;
    oval(3,0,6,h,0,1,2,hide);
    oval(3,0,4.8,h*.7,0,2,1.8,optic,.77);
    oval(1,0,2.2,h*1.2,0,4,2,gun);
    oval(1,0,.64,h*1.16,0,6,.5,copper);
    for(const side of [-1,1])arc(0,h*.7*side,5,h*side,10,side*h*.7,1.45,.05,5,edge)
  }
}
// Pelagic variants. The roots are covered by the shoulder sockets in the
// live pose. Narrow ribs catch the light as the membrane turns edge-on.
function trenchPart(row,col,s){
  const heavy=row===1;
  if(!col){
    body(heavy);
    for(const side of [-1,1]){
      const h=heavy?9:6;
      arc(-12,0,-10,side*(h+4),10,side*h,2.7,.19,10,gun,0,1);
      arc(-12,0,-10,side*(h+5),10,side*h,.85,.12,13,edge);
      for(let i=0;i<4;i++){
        const x=i*3.1-2;
        arc(x-2,side*2,x-1,side*h,x+3,side*h,1,.2,13,nerve,.72);
        oval(x,side*h,1.25,1.07,0,15,1,optic,.9)
      }
    }
    if(heavy){
      arc(-3,-7,-6,-26,-19,-15,1.3,.42,14,edge);
      bearing(-19,-15,2.8,16);
      oval(-19,-15,2.1,2.1,0,18,1,optic,1)
    }
  }else if(col<=2){
    if(heavy){
      for(let k=0;k<3;k++){
        const r=15-k*4;
        arc(0,0,6,s*r,21+k*2,s*r,3.6,.07,3+k*2,muscle,.14,1.3);
        arc(0,0,6,s*(r+1),20+k*2,s*r,1.9,.05,6+k*2,gun);
        arc(0,0,6,s*(r+1),18+k*2,s*r,.63,.05,8+k*2,nerve,.83)
      }
    }else{
      for(let j=0;j<19;j++){
        const u=j/18,x=-4+u*17,y=25-16*u;
        arc(x,0,-3+u*14,s*y,17+u*3,s*y,2.5,.09,2,hide,.18,.94)
      }
      for(let k=0;k<6;k++){
        const x=-5+3*k,y=26-3.4*k;
        arc(x,0,x,s*y,18,s*y,2.2,.05,5,gun,0,.84);
        arc(x,0,x-1,s*y,18,s*y,.68,.09,7,k?nerve:edge,k?.84:.1);
        oval(x+1,s*(7+k%2*2),.85,1.36,-.38*s,9,.9,optic,1)
      }
      arc(-6,0,-11,14*s,18,26*s,1.43,.13,10,edge)
    }
    bearing(0,0,3.6,13)
  }else if(col<5){
    if(heavy)jaw(s,true);
    else{
      arc(0,0,-11,s*7,-12,s*14,2.54,.13,5,gun,0,1);
      arc(-1,0,-11,s*7,-12,s*14,1,.05,7,edge);
      arc(0,0,-9,s*5,-10,s*10,.92,.05,8,nerve,.88)
    }
  }else{
    spine(col-5,true);
    if(col===7)for(const side of [-1,1]){
      const w=heavy?13:6;
      arc(1,0,6,w*side,15,w*side,2.5,.12,6,hide,.34,1);
      arc(1,0,5,w*side,15,w*side,1,.04,8,edge);
      arc(2,0,7,w*side*.72,12,w*side*.88,1,.08,9,nerve,.8)
    }
  }
}
// Crystal Vesper. A four-sided ridge gives each blade a hard change of
// normal at its spine, while the root is rounded into the bearing.
function prism(x,y,X,Y,w,z){
  const dx=X-x,dy=Y-y,len=hypot(dx,dy),u=dx/len,v=dy/len;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=(i+.5-N/2)/unit-x,b=(j+.5-N/2)/unit-y,t=(a*u+b*v)/len;
    if(t<0||t>1)continue;
    const f=(b*u-a*v)/w,span=t<.32?.49+t*1.59:(1-t)/.68;
    if(abs(f)>span)continue;
    const k=j*N+i,h=z+(span-abs(f))*w*.74;
    if(h<height[k])continue;
    height[k]=h;
    material[k]=abs(f)>span-.09?edge:f<0?nerve:hide;
    power[k]=(.21+.72*t)*(f<0?1:.6)
  }
}
function vesperPart(row,col,s){
  const heavy=row===1;
  if(!col){
    body(heavy);
    for(const d of [-1,1]){
      const h=heavy?8:5;
      arc(-11,0,-10,(h+6)*d,12,d*h,2.3,.13,11,gun,0,1);
      arc(-12,0,-10,(h+6)*d,12,d*h,.69,.05,14,edge);
      for(let j=0;j<3;j++){
        const x=j*3.5-3;
        prism(x,d*2,x+8,d*(h+1),2.3,14-j*.2);
        bearing(x,d*h,1.31,17)
      }
    }
    bearing(-7,0,heavy?5.2:3.85,17);
    oval(-7,0,heavy?3.52:2.5,heavy?3.52:2.5,0,19,1.45,optic,1);
    oval(-7,0,.85,2.35,0,21,1,ivory,1)
  }else if(col<=2){
    const reach=heavy?21:25;
    arc(-2,0,-6,s*15,16,s*16,4.6,.2,3,hide,.2,1.4);
    for(let j=3;j>=0;j--){
      const x=j*3.1-4,z=9-j,tx=heavy?2+j*7:14+j*4,ty=reach-j*4;
      prism(x,0,tx,ty*s,j===0?4.2:3.1,z);
      arc(x,0,x+1,ty*s*.44,tx,s*ty,1.78,.04,z+.47,gun);
      arc(x,0,x+1,ty*s*.44,tx,s*ty,.57,.02,z+2,edge);
      oval(x+1,s*3.5,1.5,2.2,-s*.6,14,1,nerve,.8)
    }
    arc(-6,0,-13,s*13,heavy?2:14,s*reach,2.4,.07,13,gun,0,1);
    arc(-6,0,-14,s*12,heavy?2:14,s*reach,.8,.04,15,edge);
    bearing(-4,s*5,2.6,16);bearing(0,0,3.4,17)
  }else if(col<5){
    if(heavy)jaw(s,true);
    prism(0,0,heavy?-18:-13,s*(heavy?8:1),heavy?2.8:2.2,9);
    arc(0,0,-7,s*6,heavy?-19:-14,s*(heavy?9:0),2,.09,11,gun);
    arc(0,0,-7,s*6,heavy?-19:-14,s*(heavy?9:0),.55,.03,13,edge);
    bearing(0,0,2.64,14)
  }else{
    spine(col-5,heavy);
    if(col===7){
      prism(0,0,heavy?15:11,0,2.77,9);
      if(heavy)for(const d of [-1,1])prism(0,0,10,d*7,2.1,8)
    }
  }
}
// Iron Orchard. Each sickle is ground metal over a contracting tendon.
// The drone carries two toothed flywheels on independent shafts.
function orchardPart(row,col,s){
  const mill=row===1;
  if(!col){
    body(mill);
    for(const d of [-1,1]){
      arc(-11,0,-5,13*d,13,d*2,3.4,.28,11,hide,.18,1);
      for(let j=0;j<4;j++){
        const x=-3+3.4*j,y=(6-j*.55)*d;
        oval(x,y,4.9,2.85,-d*.55,11-j*.23,2.5,gun);
        arc(x-3,y+d,x,y+4*d,x+4,y-d,1,.1,14,copper);
        oval(x,y,1.54,.53,-d*.65,15,.5,nerve,.72)
      }
    }
    bearing(-7,0,mill?6.2:4.6,16);
    oval(-7,0,mill?4.4:3.4,mill?4.4:3.4,0,19,2,optic,.84);
    oval(-7,0,1.21,3.2,0,22,1,ivory,1)
  }else if(col<=2){
    if(mill){
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,b=a+.29;
        arc(7*cos(a),7*sin(a),12*cos(a),12*sin(a),14*cos(b),14*sin(b),2.64,.08,3,edge);
        arc(6*cos(a),6*sin(a),10*cos(a),10*sin(a),13*cos(b),13*sin(b),1.84,.08,5,copper)
      }
      bearing(0,0,10,6);
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4;
        oval(6.75*cos(a),6.75*sin(a),1.2,2.45,a,11,1,black);
        oval(6.75*cos(a),6.75*sin(a),.76,1.72,a,12,.44,optic,.64)
      }
      bearing(0,0,4.2,13)
    }else{
      arc(0,0,15,6*s,25,2*s,5,.14,3,hide,.25,2);
      for(let j=2;j>=0;j--){
        const x=16-8*j,y=3+j*6,z=5+(2-j)*2;
        arc(-4,0,-6,y*s*1.55,x,y*s,4.6,.04,z,gun,0,2.2);
        arc(-6,0,-8,(y+6)*s,x,y*s,2.1,.1,z+2,copper);
        arc(-7,0,-10,(y+7)*s,x,y*s,.88,.05,z+3,edge);
        arc(-2,0,-3,y*s,x,y*s,1.9,.06,z+3,muscle,.35)
      }
      arc(-6,0,-2,17*s,21,20*s,3.1,.05,13,gun);
      arc(-6,0,-2,18*s,21,20*s,1.15,.01,14,edge);
      bearing(-4,2*s,3.3,16);bearing(0,0,4,17)
    }
  }else if(col<5){
    const reach=mill?-15:-18;
    arc(0,0,-9,10*s,reach,0,3.85,.15,5,gun,0,1.3);
    arc(0,0,-10,8*s,reach,0,1.7,.13,7,copper);
    arc(-5,2*s,-10,5*s,reach,0,1.4,.03,8,ivory);
    oval(-4,2*s,3.7,1.07,-s*.67,9,1,nerve,.91);
    bearing(0,0,3.1,9)
  }else{
    spine(col-5,mill);
    for(const d of [-1,1]){
      const end=col===7?13:7;
      arc(-1,0,2,6*d,end,3*d,1.85,.05,8,copper);
      arc(0,0,3,5*d,end,3*d,.82,.03,10,edge)
    }
  }
}
function render(row,col){
  height.fill(-10);power.fill(0);
  const s=col%2?-1:1;
  const drone=row%2;
  if(orchard)orchardPart(row,col,s);
  else if(vesper)vesperPart(row,col,s);
  else if(trench)trenchPart(row,col,s);
  else if(kiln)kilnPart(col,s);
  else if(anchor)anchorPart(col,s);
  else if(col===0){
    body(drone);
    // Adapted sensors and plating over the common spinal chassis.
    for(const side of [-1,1]){
      if(row===2||row===4){
        const tip=row===2?-16:-21;
        arc(-3,side*5,-12,side*3,tip,side*1.6,1.55,.05,16,gun);
        arc(-4,side*5,-11,side*4,tip,side*1.6,.62,.03,17.6,edge)
      }
      if(row===3||row===7){
        for(let i=0;i<(row===3?1:3);i++){
          const x=i*3.8-1.8,y=side*(row===3?6.1:5);
          bearing(x,y,2.15,14);
          oval(x,y,1.16,1.15,0,16,1,optic,1)
        }
      }
      if(row===5||row===6){
        const w=row===5?4:2.2;
        arc(-9,side*4,-2,side*w,12,side*8,w,.13,15,gun);
        arc(-11,side*3,-3,side*(w+1),12,side*8,.79,.06,18,edge);
        arc(-8,side*2.3,-4,side*(w-2),10,side*7,.66,.14,19,nerve,.88)
      }
    }
  }
  else if(col<3)row<2?blade(s,drone):strainLimb(row,s);
  else if(col<5)jaw(s,drone);
  else{
    spine(col-5,drone);
    if(col===7)for(const side of [-1,1]){
      if(row===2||row===6)arc(0,0,8,side*8,13,side*7,1.62,.05,6,gun);
      if(row===4)arc(0,0,9,side,17,0,1.35,.05,6,edge);
      if(row===3||row===7){
        oval(5,side*2.6,4,2.8,side*.4,6,1.5,gun);
        oval(6,side*2.6,2.8,1.6,side*.4,7,1.68,muscle,.74)
      }
    }
  }
  for(let j=0;j<N;j+=2)for(let i=0;i<N;i+=2){
    const rgb=[0,0,0];let count=0;
    for(const k of [0,1,N,N+1]){
      const p=j*N+i+k,z=height[p];if(z<0)continue;
      count++;
      const grain=noise(p)-.5,m=material[p],f=power[p],skin=m===muscle||m===hide;
      const flake=skin?.22:.11;
      let nx=(height[p-1]-height[p+1])*unit*.5+grain*flake;
      let ny=(height[p-N]-height[p+N])*unit*.5+(noise(p+34)-.5)*flake;
      const nz=1/hypot(nx,ny,1);nx*=nz;ny*=nz;
      const key=sat(-nx*.53-ny*.74+nz*.4),rim=pow(1-nz,3);
      const gloss=pow(sat(-nx*.32-ny*.51+nz*.798),skin?20:34);
      const shave=pow(sat(nx*.44-ny*.62+nz*.647),17);
      const shade=(14+key*71+rim*34+grain*20)*(.77+.23*sat(z/4));
      const spec=(gloss*174+shave*99+rim*40)*(m===black?.27:1);
      const reflected=pow(sat(ny*.84+nx*.28+nz*.28),4);
      const tone=colors[m],emit=m===optic?[255,158,24]:[223,27,47];
      for(let channel=0;channel<3;channel++){
        rgb[channel]+=sat((tone[channel]*shade+spec*(.86+.07*channel)+emit[channel]*f+
          reflected*[139,32,43][channel]+[2,4,11][channel])/255)*255
      }
    }
    if(!count)continue;
    if(orchard){
      const fire=max(0,rgb[0]-.81*rgb[2]),tone=row?[1.13,.64,.06]:[.5,1.14,.53];
      for(let c=0;c<3;c++)rgb[c]=min(255*count,max(0,rgb[c]+fire*(tone[c]-[1,.19,.13][c])))
    }else if(vesper){
      const glow=max(0,rgb[0]-rgb[2]*.72),tone=row?[1,.33,1.18]:[.58,.62,1.35];
      for(let c=0;c<3;c++)rgb[c]=min(255*count,max(0,rgb[c]+glow*(tone[c]-[1,.18,.14][c])))
    }else if(trench){
      const red=max(0,rgb[0]-.72*rgb[2]),ink=row?[.25,.96,.46]:[.24,.79,1.1];
      for(let c=0;c<3;c++)rgb[c]=min(255*count,max(0,rgb[c]+red*(ink[c]-[1,.19,.13][c])))
    }else if(glows[row]){
      const red=max(0,rgb[0]-rgb[2]);
      for(let c=0;c<3;c++)rgb[c]=min(255*count,rgb[c]+red*(glows[row][c]-[1,.17,.15][c]))
    }
    for(let cold=0;cold<2;cold++){
      const offset=4*((cell*(row+types*cold)+j/2)*W+col*cell+i/2);
      const luma=(rgb[0]*.31+rgb[1]*.54+rgb[2]*.15)/count;
      for(let c=0;c<3;c++)pixels[offset+c]=cold?(.56+.043*c)*luma+.16*rgb[c]/count:rgb[c]/count;
      pixels[offset+3]=Math.round(count*255/4)
    }
  }
}
for(let row=0;row<types;row++)for(let col=0;col<8;col++)render(row,col);
writePng(path.join(__dirname,'../assets/enemies/'+(orchard?'orchard-reapers':vesper?'vesper-shards':trench?'pelagic-shoal':kiln?'cinder-kiln':anchor?'meridian-anchor':'exodus-swarm')+'.png'),W,H,pixels);

