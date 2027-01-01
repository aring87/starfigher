#!/usr/bin/env node
'use strict';
// Build the moving pieces from the same plate, port and rib textures the
// destruction renderer uses. Coordinates below refer to the original sheets.
const {readPng,writePng}=require('./build-bloodstar-masks.cjs');
const {PI,cos,sin,hypot,floor,min,max,abs}=Math;
const mini='assets/destruction/elite-02-cinder-rail-atlas-alpha-v2-';
const barrel=readPng(mini+'core.png'),arch=readPng(mini+'mini-1-upper-crusher-arch.png');
const crown=readPng('assets/bosses/boss-03-helix-crown-alpha-v2.png');
const size=384,W=size*4,H=size*2,pixels=Buffer.alloc(W*H*4);
const clamp=u=>min(1,max(0,u));
let cell=0;
// Rasterize overlapping armor in assembly order. u runs along a piece,
// v across it. Each uv strip can curve and taper round its bearing.
function strip(sheet,x,y,a,length,r,uv,gain=1){
  const ca=cos(a),sa=sin(a);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const dx=(i+.5)/4-14-x,dy=(j+.5)/4-48-y;
    const u=(ca*dx+sa*dy)/length,v=(ca*dy-sa*dx)/r;
    if(u<0||u>1||abs(v)>1)continue;
    const sample=uv(u,v);
    if(!sample)continue;
    const [s,t,light=1]=sample;
    const k=(floor(s)+floor(t)*sheet.width)*4;
    if(sheet.rgba[k+3]<110)continue;
    const dest=((floor(cell/4)*size+j)*W+cell%4*size+i)*4;
    for(let ch=0;ch<3;ch++)pixels[dest+ch]=min(255,sheet.rgba[k+ch]*light*gain);
    pixels[dest+3]=255
  }
}
// Axial sections have elliptical end caps. Reuse the hot barrel interior
// along the tong and the violet conduit along the spinning arms.
function ram(sheet,x,y,a,len,r,s,t,w,h,gain=1){
  strip(sheet,x,y,a,len,r,(u,v)=>{
    const edge=min(u,1-u)*len/r;
    if(edge<.32*v*v)return;
    return [s+w*(u-.14*(.5-v*v)*r/len),t+v*h,edge<.4*v*v+.08?.23:1]
  },gain)
}
function pin(x,y,r,hot){
  const sheet=hot?barrel:crown;
  strip(sheet,x-r,y,0,2*r,r,(u,v)=>{
    const dx=u*2-1,d=hypot(dx,v);
    if(d>1)return;
    if(hot){
      if(d>.56)return [107+dx*5,145+v*30,d>.91?.26:1.24];
      return [131+dx*12,145+v*12,.96]
    }
    if(d>.68)return [326+dx*16,300+v*31,d>.91?.32:.65];
    return [342+dx*19,146+v*12,1.16]
  })
}
function carapace(x,y,a,len,r,flip=1){
  strip(arch,x,y,a,len,r,(u,v)=>{
    const s=121+u*222;
    const t=flip*v*r*2.04+78-9*sin(PI*u);
    if(v*flip>.57+.16*sin(PI*u))return;
    return [s,t]
  })
}
// Smelter's retracting ram, measured from the shoulder to the jaw axle.
cell=0;
ram(barrel,-4,1,0,73,7,157,145,149,19,.82);
ram(barrel,-5,0,0,47,10,93,145,79,33);
carapace(-9,0,-.04,52,13);
pin(0,0,9,true);
// The outer arch locks over the ram. Leave room for a separate moving bit.
cell=1;
ram(barrel,-2,0,-.07,47,9,156,145,131,20);
ram(barrel,32,-5,.42,28,10,271,145,78,30);
carapace(-10,-2,-.085,66,17);
carapace(14,-5,.31,47,14,-1);
pin(0,0,10,true);
pin(45,1,6,true);
// A nested exhaust sleeve with the same orange grating as the nose.
cell=2;
ram(barrel,-6,0,0,69,11,283,145,69,27);
ram(barrel,18,0,0,39,13,166,145,64,24);
carapace(-6,-6,.09,58,14);
carapace(-6,7,-.12,54,12,-1);
// Glowing teeth on the working side of a hinged crushing shoe.
cell=3;
ram(barrel,-5,0,0,34,9,250,145,85,29);
for(let i=0;i<3;i++)ram(barrel,9+i*7,2,1.33,12,3.2,100,145,42,21,1.28);
carapace(-8,-3,-.14,39,10);
pin(0,0,7,true);
// Spindle's hooked sickles follow the segmented armor along the top of
// the shell. Fit the outer ridge and concave return to the same spline.
cell=4;
strip(crown,-11,0,0,82,40,(u,v)=>{
  const dx=(u*82-11)/.31,dy=v*40/.31;
  const s=186+dx*.60+dy*.80,t=214-dx*.80+dy*.60;
  if(s<171||s>391||t<88||t>242)return;
  const inner=max(145,245-(s-186)*.74);
  if(t>inner||s>367&&t>140-(s-367)*1.35)return;
  return [s,t,t>inner-3?.44:1]
});
ram(crown,-5,1,.03,26,8.6,241,302,107,24);
pin(0,0,10,false);
// Strut with a hot inner race.
cell=5;
ram(crown,-7,0,0,73,9,230,302,214,29);
ram(crown,-4,0,0,47,12,292,300,116,37);
pin(57,0,9,false);
// The aft turbine sits lengthwise in the ship. Only its shutters move.
cell=6;
strip(crown,-9,0,0,69,18,(u,v)=>{
  const s=344+218*u;
  if(abs(v)>1-.61*u)return;
  return [s,868+v*48,abs(v)>.92-.61*u?.34:1]
});
// Overlapping secondary fins slide between the firing claws.
cell=7;
strip(crown,-7,0,.12,79,18,(u,v)=>{
  const s=271+u*221;
  const y=226-30*u-22*sin(PI*u);
  const taper=(1-.33*u)*min(1,(1-u)*3.7);
  if(v>taper*.74||v< -taper*.81||u<.13*abs(v)||u>1-.24*abs(v))return;
  const t=y+v*28;
  return [s,t,v>taper*.53||v< -taper*.69?.35:1]
});
pin(0,0,8.6,false);
// Continue the original one-pixel dark ink line around new outside edges.
const mask=Buffer.from(pixels);
for(let k=4*W;k<pixels.length-4*W;k+=4){
  if(mask[k+3])continue;
  if(mask[k-1]||mask[k+7]||mask[k-4*W+3]||mask[k+4*W+3]){
    pixels[k]=10;pixels[k+1]=7;pixels[k+2]=16;pixels[k+3]=215
  }
}
writePng(require('node:path').join(__dirname,'../assets/bosses/cinder-forge.png'),W,H,pixels);

