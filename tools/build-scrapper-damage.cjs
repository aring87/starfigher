#!/usr/bin/env node
'use strict';
// Scrapper's severed actuators. Work in hull units, with positive v toward
// the missing fin. The top and bottom receive the same world-space light.
const {writePng}=require('./build-bloodstar-masks.cjs');
const path=require('node:path');
const {PI,abs,cos,sin,atan2,hypot,min,max,floor,pow,sqrt,exp}=Math;
const sat=q=>min(1,max(q,0)),frac=q=>q-floor(q),hash=q=>frac(sin(q*93.817+20.38)*28497.2);
function noise(x){
  const i=floor(x);
  return (hash(i)-.5)*(1-x+i)+(hash(i+1)-.5)*(x-i)
}
const steel=0,ash=1,nickel=2,copper=3,voidMetal=4;
const colors=[[.74,.85,1.13],[.5,.46,.47],[1.1,1.16,1.2],[1.29,.67,.36],[.17,.16,.23]];
let z,mat,heat,alpha;
function layer(h,material=steel,fire=0,a=1){
  if(z>h)return;
  z=h;mat=material;heat=fire;alpha=a
}
function bevel(d,h,m,hue=0,w=.45){
  if(d>=0)layer(h-min(1,max(0,1-d/w))*.72,m,hue)
}
function cable(x,y,x0,y0,x1,y1,r,h,m,bow=0){
  const dx=x1-x0,dy=y1-y0;
  const u=((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy);
  if(u<0||u>1)return;
  const q=hypot(x-x0-u*dx,y-y0-u*dy-bow*u*(1-u)*4);
  if(q<r)layer(h+sqrt(r*r-q*q),m,u>.91?.82:0)
}
function root(x,y,side,loose){
  const arch=22.85-.0023*(x+1)*(x+1);
  const v=(y-arch)*(loose?-1:1);
  const end=sat((x+36)/11)*sat((65-x)/13);
  if(end<=0||abs(v)>14)return;
  const p=x+17*side+(loose?8:0);
  const tear=noise(p*.35)*3.8+noise(p*1.11)*1.75+noise(p*3.1)*.67;
  const strength=.2+.8*sat(1-abs(x-14)/42);
  const fire=strength*(.25+.7*hash(floor(p*1.3)));
  const bed=(loose?1.6:2.3)+tear*.58;
  // Scorched paint, a recessed frame and two torn layers of armor.
  if(v<bed)layer(.1,ash,0,end*sat((v+10+tear)*.13)*.86);
  bevel(min(bed-v,v+end*6+tear*.4,end*2),1.3,voidMetal);
  const lip=v+end*4-.62*tear;
  bevel(min(lip,1.3+noise(p*.5)-lip,end*2),2.2,ash);
  bevel(min(lip,.38-lip,end*2),2.6,nickel,.35*fire);
  const edge=bed-v;
  bevel(min(edge,1.15-edge,end*2),2.3,steel,fire*.44);
  // Breaks run between adjacent ribs, leaving different lengths on either half.
  const q=x+38+v*.36+2*side,j=floor(q/7.5),dx=frac(q/7.5)*7.5-3.75;
  const high=end*(1.25+hash(j+side*3)*5.6)+tear*.64;
  const d=min(2.6-abs(dx),v+3.3+1.75*hash(j+11),high-v,end*2);
  bevel(d,2.7+.19*dx,hash(j+8)>.55?steel:ash);
  if(d>0&&high-v<.83)layer(3.9+.17*dx,nickel,fire);
  if(d>.3&&abs(dx)<1.1&&high-v>1.5)layer(3.4,voidMetal);
  // Folded outer shields overlap the recess, with a broken face at the open end.
  for(const [cx,w,top,lean] of loose?[[-16,7,3,.3],[-4,3,7,-.3],[25,4,4,.45],[39,7,3,-.85]]:[[-20,6,4,-.48],[-6,5,7,.41],[32,6,5,-.5],[49,4,3,.38]]){
    const a=x-cx-lean*v,b=top-v+tear*.47-.56*abs(a);
    const dist=min(w-abs(a),b,v+5-abs(a)*.38);
    bevel(dist,4.3+.16*a,steel,0,.8);
    if(dist>0&&b<.72)layer(5.4,nickel,.66*fire);
    if(dist>.5&&abs(a)<w*.49&&b>1)layer(4.95+.13*a,ash);
    if(dist>.4&&abs(a-w*.47)<.44)layer(5.8,steel,.04);
    if(dist>.4&&abs(a+w*.5)<.31)layer(5.2,nickel);
  }
  // Sheared hydraulic piston and a pair of severed copper mains.
  const hub=side>0?10:16;
  if(abs(x-hub)<20){
    if(!loose){
      const r=hypot((x-hub)/1.62,(v+.35)*1.21);
      bevel(6.3-r,5,ash);
      bevel(5.6-r,5.6,steel);
      bevel(4.55-r,6,voidMetal);
      bevel(3.5-r+.4*tear,6.8,copper,fire*.73);
      bevel(2.55-r,7,voidMetal);
      cable(x,v,hub-1,-1,hub-4,6.6,1,7.3,nickel);
      cable(x,v,hub+2,0,hub+7,4.3,.64,7.5,copper,1.6);
      cable(x,v,hub-9,-2,hub-15,5.6,.63,6.6,ash,1.7);
    }else{
      const stem=x-hub-.25*v;
      bevel(min(6-abs(stem),3-v,6+v),5,ash);
      bevel(min(4-abs(stem),5-v,6+v),6,steel);
      if(v<4&&v>-5&&abs(stem)<3.7)layer(6.3+.66*cos(v*3),steel);
      cable(x,v,hub-1,-3,hub+2,7.6,1.67,7.5,nickel);
      cable(x,v,hub+4,-2,hub+10,6,.76,7.7,copper,-1.3);
      cable(x,v,hub-4,-3,hub-11,3,.61,7.7,steel,1.5)
    }
  }
}
// Penetrating hit. The smaller stamps are for intact, damaged armor.
// The last layer exposes a destroyed central socket under the shutter.
function impact(x,y,dead){
  const a=atan2(y,x),r=hypot(x*.87,y*1.15);
  const bent=r*(.86+.16*sin(5*a+1.7)+.12*cos(9*a)+.08*sin(17*a));
  const radius=dead?8.3:3.5;
  const k=bent/radius,edge=noise(x*2+y*5);
  if(k<1.95)layer(0,voidMetal,0,sat((1.95-k)*.77+edge*.21));
  if(k<1.25+edge*.1)layer(1,ash,edge+.4);
  if(k<1.08)layer(2+noise(a*9),nickel,edge*.45+.5);
  if(k<.94)layer(2.6,voidMetal);
  if(k>1&&k<3.8){
    for(const angle of [-2.65,-1.44,-.34,.36,1.4,2.64]){
      const dx=x*cos(angle)+y*sin(angle),d=y*cos(angle)-x*sin(angle)+noise(dx*.8)*1.6;
      if(dx>0&&abs(d)<.62&&dx<14)layer(2+(d>0?.5:0),d>0?voidMetal:ash,d<0?.62/k:0,sat((14-dx)/4))
    }
  }
  if(!dead||k>1.2)return;
  const band=frac((a+3.15)*2.55);
  if(r>4&&r<7.2&&band>.17&&sin(3*a+.2)<.77)layer(3+band,copper,.26+edge*.35);
  if(r<3.4)layer(3.5,ash);
  if(r<2.6)layer(4,voidMetal);
  cable(x,y,-4,5,1,1,.7,4.2,nickel,.7);
  cable(x,y,0,-3,5,-5,.55,4.6,copper,.3)
}
// Bulkhead viewed along the axis of the drill. Individual sectors have
// bent flanges, a recessed cooling duct and a scorched central bearing.
function bulkhead(x,y){
  const r=hypot(x,y),a=atan2(y,x),tooth=frac(a*16/(2*PI)+.5),j=floor(a*16/(2*PI)+.5);
  const rim=13.5+noise(a*17)*.8-.9*hash(j);
  bevel(rim-r,1,ash);
  if(r<rim-.4&&tooth>.08)bevel(r-9.7,2.4+tooth,steel,.12);
  bevel(9.8-r,3,copper,.31);
  bevel(8.8-r,4,voidMetal);
  if(tooth>.41)bevel(7.8-r,5,ash,.48*hash(j));
  bevel(5.6-r,6,steel);
  bevel(3.9-r,7,copper,.48);
  bevel(2.8-r,8,voidMetal)
}
const S=4,W=112*S,H=32*S,rows=7,rgba=Buffer.alloc(W*2*H*rows*4);
const depth=new Float32Array(W*H),fuel=new Float32Array(W*H),material=new Uint8Array(W*H),opacity=new Float32Array(W*H);
for(let row=0;row<rows;row++){
  const side=row%2?1:-1;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const n=j*W+i,x=(i+.5)/S,y=(j+.5)/S-16;
    z=-1;heat=alpha=mat=0;
    if(row<4)root(x-42,22+side*y,side,row>=2);
    else if(row===6)bulkhead(x-56,y);
    else impact(x-56,y,row===5);
    depth[n]=z;material[n]=mat;fuel[n]=heat;opacity[n]=alpha;
  }
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
    const n=j*W+i,index=4*(2*W*(row*H+j)+i),h=depth[n];
    const grain=hash(n)-.5;
    if(h>=0){
      let nx=(depth[n-1]-depth[n+1])*1.6+grain*.32,ny=(depth[n-W]-depth[n+W])*1.6+grain*.4;
      const nz=1/hypot(nx,ny,1);nx*=nz;ny*=nz;
      const key=sat(-nx*.43-ny*.79+nz*.43),rim=pow(1-nz,3);
      const v=(14+key*62+pow(sat(-nx*.37-ny*.49+nz*.79),18)*150+rim*55+grain*28)*(.7+.3*sat(h/3));
      const m=colors[material[n]];
      rgba[index]=min(255,max(0,m[0]*v+3));rgba[index+1]=min(255,max(0,m[1]*v+3));
      rgba[index+2]=min(255,max(0,m[2]*v+11));rgba[index+3]=255*opacity[n];
    }
    let glow=0;
    for(let dy=-6;dy<=6;dy+=2)for(let dx=-6;dx<=6;dx+=2)glow+=(fuel[n+dy*W+dx]||0)/(2+dx*dx+dy*dy);
    const hot=fuel[n]+glow*.47,o=index+W*4;
    rgba[o]=255;rgba[o+1]=min(240,45+150*hot);rgba[o+2]=min(180,15+180*max(0,hot-.6));rgba[o+3]=255*sat(hot*1.08)
  }
}
writePng(path.join(__dirname,'../assets/bosses/scrapper-damage.png'),W*2,H*rows,rgba);

