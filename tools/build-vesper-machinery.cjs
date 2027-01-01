#!/usr/bin/env node
'use strict';
// Crystal Vesper mechanical layers. Each bearing has a fixed centre so
// the same parts work for flight, impact, and the final frozen hull.
const {writePng}=require('./build-bloodstar-masks.cjs');
const path=require('node:path');
const {hypot,cos,sin,atan2,abs,min,max,pow,floor,sqrt,PI}=Math;
const cell=384,W=cell*4,H=cell*4,buf=Buffer.alloc(W*H*4);
const sat=v=>max(0,min(1,v)),fract=v=>v-floor(v);
const tint=(a,v,h=0)=>[a[0]*v+h,a[1]*v+h,a[2]*v+h];
const violet=[127,75,255],ice=[87,205,255],pink=[244,51,169],gold=[233,136,55];
const steel=[65,62,92],dark=[12,9,29],white=[234,247,255];
function metal(c,s,n){
  return tint(c,.44+.45*s+.12*n,16*s+129*pow(sat(s),8))
}
function iris(x,y,r,c,n){
  const u=x/r,v=y/r,d=hypot(u,v),a=atan2(v,u);
  const h=(.5-.33*u-.35*v),ray=fract(a*6/PI);
  if(d>.98)return dark;
  if(d>.94)return metal(steel,.48+.49*cos(a+.83),n);
  if(d>.87)return ray<.07?dark:metal(steel,.48+.45*cos(a+.83+16*(1-d)),n);
  if(d>.84)return dark;
  if(d>.79)return ray<.14?dark:metal(gold,.44+.51*cos(a+.77),n);
  if(d>.63)return ray<.22?dark:ray<.41?tint(c,1.34,65):metal(steel,h*.93,n);
  if(d>.53)return metal(steel,.55+.44*cos(a+4+17*d),n);
  if(d>.49)return dark;
  if(d>.44)return tint(c,1.4,32);
  const shine=pow(sat(1-hypot(u+.13,v+.19)*5),2)*200;
  const pupil=hypot(u*4,v*1.33);
  return pupil<.45?tint(white,1.15-pupil*.5):tint(c,1.78-3.22*d+.18*sin(a*37),shine+max(0,.25-d)*356)
}
function blade(x,y,i,n){
  const hook=i!==1,c=i===0?violet:i===1?ice:pink;
  const u=x/78;
  const sweep=hook?36*u*u-12*u:3*sin(u*PI);
  const w=(hook?16:13)*min(.56+u*1.54,(1-u)*1.38);
  const v=(y-sweep)/w,d=abs(v);
  const beam=i===1?violet:c;
  if(hypot(x,y)<12)return iris(x,y,12,beam,n);
  if(u<.012||u>1||d>1)return;
  // Carbon spine, copper collars, and individually ground glass facets.
  if(d>.963)return v>0?dark:white;
  if(d>.72&&u<.78||u<.26+.12*v){
    if(abs(d-.86)<.032)return metal(gold,.5+.45*cos(u*18),n);
    if(d>.92||abs(v+.34)<.037)return metal(steel,.89,n);
    if(fract(u*18+.6*v)<.08&&u<.35)return dark;
    if(abs(v)<.13&&u<.29)return tint(beam,1.2,40);
    return metal(steel,.51-.22*v+.22*cos(v*13+u*7),n)
  }
  const f=v+.19-.25*sin(PI*u);
  const bevel=abs(f+.52);
  const stripe=fract(3.6*u+.95*v);
  const flare=max(0,1-abs(.64-u+.21*v)*12);
  if(abs(f)<.035||bevel<.026||u>.955)return tint(white,.98);
  const br=f<-.51?.56:f<0?1.29:f<.48?.75:.35;
  const shard=stripe<.024?.47:stripe<.5?.11:-.02;
  const base=br+.21*n+shard+.55*flare+.43*u;
  return tint(f<-.51?ice:c,base,flare*98+(f<0?31:2))
}
function drill(x,y,phase,n){
  if(x<-8||x>65)return;
  if(x<12){
    const u=(x+8)/20,r=15+4*sin(PI*u),v=y/r;
    if(abs(v)>1)return;
    const a=fract(u*4+.47*v*v),b=fract(Math.asin(v)*3.2+phase);
    const light=.54+.39*cos(v*4-1.3);
    if(a<.11||b<.041)return dark;
    if(a<.23)return metal(gold,light,n);
    if(a<.32&&b<.76)return tint(ice,light*1.42,34);
    if(b>.87)return metal(steel,.91,n);
    return metal(steel,light*.74+.26*cos(a*4.76),n)
  }
  const u=(x-12)/53,v=y/(15.5*(1-u));
  if(abs(v)>1)return;
  // Rotation around the long axis. Thread spacing narrows at the tip.
  const thread=fract(phase+3.4*u+1.04*u*u+Math.asin(v)*.44);
  const light=.67+.32*cos(v*4-1.35)+.30*u+.11*n;
  if(thread<.083)return tint(white,light*1.22);
  if(thread<.17)return tint(ice,light*1.4);
  if(thread<.43)return tint(violet,light*1.18,23);
  if(thread<.55)return tint(steel,.53);
  return tint(ice,light*(.5+u*.5),u*144+n*13)
}
for(let i=0;i<16;i++)for(let j=0;j<cell;j++)for(let k=0;k<cell;k++){
  const x=(k+.5)/4-(i===2?48:14),y=(j+.5)/4-48;
  const n=fract(sin(12.54*floor(x*2)+77.32*floor(y*2))*4321);
  const col=i===2?(hypot(x,y)<=40?iris(x,y,40,violet,n):null):
    i<4?blade(x,y,i,n):drill(x,y,(i-4)/12,n);
  if(!col)continue;
  const at=4*((floor(i/4)*cell+j)*W+i%4*cell+k);
  for(let c=0;c<3;c++)buf[at+c]=max(0,min(255,col[c]));
  buf[at+3]=255
}
writePng(path.join(__dirname,'../assets/bosses/vesper-machinery.png'),W,H,buf);

