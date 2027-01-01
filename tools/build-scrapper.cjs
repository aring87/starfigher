#!/usr/bin/env node
'use strict';
// Two independently driven coaxial tools. Each phase advances one tooth, so
// frame 31 -> 0 has the same travel as all the intermediate steps.
const {writePng}=require('./build-bloodstar-masks.cjs');
const path=require('node:path');
const {PI,abs,min,max,pow,sin,cos,sqrt,hypot,asin,exp,floor}=Math;
const sat=x=>max(0,min(1,x)),fract=x=>x-floor(x),bell=x=>exp(-x*x);
const size=144,cols=8,rows=4;
function tool(x,y,phase,collar){
  // Profile in millimetres. The rings are projected ellipses, tallest at
  // the near shoulder. The dark back bevel overlaps the cannon socket.
  let u=(x+18)/34,r=1+u*14.7;
  if(collar){u=(x+9)/18;r=15.6*sqrt(max(0,1-((u-.53)*1.6)**2))}
  if(abs(y)>r||u<0||u>1)return;
  const ny=y/r,nz=sqrt(1-ny*ny),a=asin(ny);
  const along=u+.09*nz*(collar?1:u),ridge=fract(along*(collar?2:4.5));
  const flute=fract(a*(collar?16:10)/(2*PI)+phase+along*(collar?-.52:1.5));
  const cut=flute<.09||flute>.95;
  const edge=ridge<.08||ridge>.92,band=ridge>.55&&ridge<.82;
  const bevel=bell((ridge-.14)/.035)+bell((ridge-.85)/.042)+.76*bell((flute-.14)/.054);
  const steel=(edge?.19:cut?.27:1)*(.55+flute*.52);
  const z=ny+.07*cos(6.28*flute)+.045*sin(6.28*ridge);
  const key=sat(.53*nz-.74*ny);
  const spec=bell((z+.52)*8)+.64*bell((z-.29)*21)+.44*bell((z+.91)*45);
  const patina=fract(sin(floor(x*3.5)*41.367+floor(y*3.5)*83.15)*23015);
  const v=(9+key*46+spec*123+bevel*(33+61*key)+13*patina)*steel;
  const port=collar?bell((flute-.46)*4.7)*sat(1.36-abs(ridge-.5)*3):
    (band?(.62+.46*cos(flute*2*PI)):0)+.48*bell((ridge-.67)*5);
  const fuel=port*(.42+.58*nz)*(u>.91?.22:1);
  const rim=pow(1-nz,2)*105;
  const white=sat((fuel-.74)*3.3)*174;
  return [v*.82+rim*.51+white+fuel*(collar?193:12),v*.97+rim*.9+4+white+fuel*(collar?31:210),v*1.26+rim+11+white+fuel*300]
}
for(const collar of [false,true]){
  const width=size*cols,rgba=Buffer.alloc(width*size*rows*4);
  for(let f=0;f<cols*rows;f++){
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const index=((floor(f/cols)*size+j)*width+f%cols*size+i)*4;
      let n=0,r=0,g=0,b=0;
      for(const y of [.25,.75])for(const x of [.25,.75]){
        const p=tool(((i+x)/size-.5)*40,((j+y)/size-.5)*40,f/(cols*rows),collar);
        if(!p)continue;
        n++;r+=min(p[0],255);g+=min(p[1],255);b+=min(p[2],255)
      }
      if(n){rgba[index]=r/n;rgba[index+1]=g/n;rgba[index+2]=b/n;rgba[index+3]=Math.round(n*255/4)}
    }
  }
  writePng(path.join(__dirname,'../assets/bosses/scrapper-'+(collar?'collar':'auger')+'.png'),width,size*rows,rgba)
}

