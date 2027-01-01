#!/usr/bin/env node
'use strict';
// Optical depth and reflections for free-floating propellant. An implicit
// surface joins nearby beads with thinning necks. The bottom row holds
// four expanding vapor textures, lit from inside.
const {writePng}=require('./build-bloodstar-masks.cjs');
const {max,min,floor,sqrt,hypot,sin,cos,atan2,exp}=Math;
const side=128,w=side*4,h=side*3,rgba=Buffer.alloc(w*h*4);
const clamp=n=>min(1,max(0,n)),bell=(d,w)=>exp(-((d/w)**2));
const clusters=[
  [[0,0,.73]],
  [[-.24,-.07,.56],[.44,.14,.32],[.25,.08,.23]],
  [[.18,-.12,.59],[-.46,.25,.33],[-.24,.12,.23]],
  [[0,.17,.59],[-.21,-.43,.36],[.36,-.24,.22]],
  [[-.32,.1,.48],[.34,-.13,.45],[0,0,.27]],
  [[-.05,0,.66],[.56,.14,.2],[-.48,-.4,.19]],
  [[.09,0,.63],[-.52,.07,.23],[.38,-.5,.24]],
  [[-.34,-.23,.36],[.14,.13,.57],[-.53,.32,.22]]
];
function liquid(x,y,form){
  let f=0,gx=0,gy=0;
  for(const [cx,cy,r] of form){
    const u=x-cx,v=y-cy,d=(u*u+v*v)/(r*r),weight=exp(-3*d);
    f+=weight;gx+=weight*u/(r*r);gy+=weight*v/(r*r)
  }
  if(f<.04979)return [0,0,0,0];
  const z=sqrt(max(0,1+Math.log(f)/3)),n=hypot(gx,gy)||1;
  const l=sqrt(max(0,1-z*z)),nx=gx/n*l,ny=gy/n*l;
  const rim=(1-z)**2,shadow=bell(l,.83,.055);
  const reflect=bell(nx+.38,.3)*bell(ny+.55,.12)+bell(nx+.57,.13)*bell(ny+.36,.1);
  const sky=bell(ny+.78,.095)*(.7-.29*nx)+rim*.8;
  const ember=bell(l,.71,.2)*clamp(ny+nx*.44+.12);
  const caustic=bell(l,.86,.091)*clamp(ny+nx*.49+.15);
  const body=(.3+.52*(1-z)+.29*ny+.21*nx)*(1-.68*shadow);
  const glint=bell(nx-.28,.14)*bell(ny-.62,.06);
  return [body*198+ember*196+caustic*235+sky*148+reflect*425+glint*230,
    body*83+ember*111+caustic*172+sky*204+reflect*424+glint*211,
    19+body*17+ember*14+caustic*53+sky*268+reflect*420+glint*118,
    175+75*clamp(l+.43*reflect)]
}
function vapor(x,y,j){
  const a=atan2(y,x),r=hypot(x,y);
  const turbulence=sin(5*a+j+4*r)*.12+cos(9*a-2*j-5*r)*.085+sin(19*a+j+11*r)*.054;
  const f=r*(1+turbulence),core=clamp(1-f*1.4);
  const noise=.6+.17*sin(x*24+j)*cos(y*17)+.14*sin(31*x+16*y+.6*j);
  return [255,78+164*core,18+154*core*core,255*clamp((1-r**4)*noise*(.9*core+bell(f,.54,.13)*.87))]
}
for(let i=0;i<12;i++)for(let j=0;j<side;j++)for(let k=0;k<side;k++){
  const p=4*((floor(i/4)*side+j)*w+(i%4)*side+k);
  const x=(k+.5)*2/side-1,y=(j+.5)*2/side-1;
  const values=i<8?liquid(x,y,clusters[i]):vapor(x,y,i);
  for(let c=0;c<4;c++)rgba[p+c]=Math.round(min(255,values[c]))
}
writePng(require('node:path').join(__dirname,'../assets/story/exodus/propellant.png'),w,h,rgba);

