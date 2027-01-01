#!/usr/bin/env node
'use strict';
// Bake Redlash's mechanical parts in isolation. All dimensions are local to
// the pivot. Orthographic depth, bevel normals and a shared light rig keep
// the tiny parts readable against both the hospital ship and the foundry.
const {writePng}=require('./build-bloodstar-masks.cjs');
const path=require('node:path');
const {PI,sin,cos,atan2,hypot,abs,min,max,floor,pow,exp,sqrt}=Math;
const tau=2*PI, sat=t=>min(1,max(0,t)),fract=x=>x-floor(x);
const noise=(x,y)=>fract(sin(x*45.21+y*79.7)*13047.921);
const bell=(r,c,w)=>exp(-(((r-c)/w)**2));
const bevel=(d,w)=>min(0,d/w-1);
const dark=0,steel=1,edge=2,light=3;
let z,metal,fire;
function surface(height,material,power=0){
  if(height<z)return;
  z=height;metal=material;fire=power
}
function ring(r,lo,hi,h,material,width=1.2,power=0){
  const d=min(r-lo,hi-r);
  if(d>=0)surface(h+width*bevel(d,width),material,power)
}
// Counter-rotating drums, iris leaves and slide-mounted outer armor.
function reactor(x,y,k){
  const r=hypot(x,y),a=atan2(y,x);
  if(r>98)return;
  const pupil=10+12*k;
  if(r<66)surface(1,dark);
  if(r<pupil)surface(10+sqrt(pupil*pupil-r*r)*.36,light,1.35+.9*k+.28*cos(2*a)*r/pupil);
  ring(r,pupil,pupil+3,12,light,.6,1.1);
  ring(r,pupil+3,42,8,steel,1.6);
  ring(r,pupil+5,pupil+7,9,light,.65,.76);
  ring(r,pupil+8,pupil+10,10,edge,.8);
  const vane=fract(a*14/tau+k*1.7+r*.024);
  if(r>pupil+10&&r<43&&vane>.07)surface(9+3*vane,steel,.1+.16*k);
  ring(r,38,41,14,light,.6,.75+.38*k);
  ring(r,41,44,15,edge,1.1);
  const coil=abs(fract(a*20/tau-1.4*k)-.5);
  if(coil<.46){
    ring(r,45,57,12,steel,2.2);
    if(coil<.345)ring(r,47,54,13,light,.9,.46+.53*k+.22*cos(a*4-k*6))
  }
  ring(r,56,60,16,edge,1.4);
  ring(r,62,65,9,light,1,.44+k*.48);
  const tab=fract((a+.0028*r)*12/tau+.25*k);
  const inner=54+13*k, outer=83+12*k-10*tab*tab;
  const d=min(r-inner,outer-r,tab*35,(.95-tab)*35);
  if(d>0){
    const h=17+5*sin(tab*PI)-.32*(r-inner)+3.3*bevel(d,2.8);
    surface(h,d<1.2?edge:steel);
    if(abs(tab-.48)<.096&&r>inner+5&&r<outer-5)surface(h+.1,light,.39+.45*k);
    if(abs(tab-.16)<.04&&abs(r-inner-5)<1.55)surface(h+1,edge)
  }
}
// A swept knife with overlapping scales, inlaid lighting, and recessed
// fasteners. Texture coordinates stay local to each plate as it turns.
function blade(t,off,width,k){
  const panel=fract(t*4.45-.22*off+.11*abs(off));
  const limit=1+max(0,1-t*1.6)*pow(panel,4)*.38;
  if(off>limit||off< -1)return;
  const depth=min(panel,1-panel)*25;
  const ridge=1-abs(off-.33);
  const h=7+ridge*width*.57+2*bevel((limit-off)*width,1.8);
  surface(h-2,dark,.08);
  if(off<-.67){
    surface(h-1,off<-.91?edge:dark);
    if(panel>.1&&panel<.68&&off>-.86)surface(h+.1,light,.34+.45*k)
  }else if(depth>.6){
    const seam=abs(off+.28);
    const weather=noise(floor(t*123),floor(off*28));
    const dome=h+2*panel+2*bevel(depth,1.8)+weather*.68;
    surface(dome,off>limit-.08||depth<1.3?edge:steel);
    if(seam<.16&&depth>2){
      surface(dome+.1,dark);
      if(seam<.078&&depth>3.2)surface(dome+.2,light,.68+.4*k)
    }
    if(abs(off-.66)<.035)surface(dome+.5,edge);
    const pin=hypot((panel-.22)*25,(off-.32)*width);
    if(pin<1.6)surface(dome+.7,pin<.9?dark:edge)
  }
}
// A second pair of blades fans out above the sockets. Opening the
// shoulder pulls the root up before the tip clears the front armor.
function mantle(x,y,k){
  const t=(86-x)/(150+29*k);
  if(t<=0||t>=1)return;
  const mid=60-96*sin(t*2.08)-k*(36*sin(t*PI)+23*t);
  const width=(25+10*sin(PI*t))*pow(1-t,.69);
  blade(t,(mid-y)/width,width,k);
  if(t<.52){
    const socket=hypot((t-.28)*135,(y-mid)-5);
    ring(socket,0,13,28,dark);ring(socket,10,12,29,steel,1);
    ring(socket,6,9,30,edge);ring(socket,0,5,31,light,.8,.5+.54*k)
  }
}
// The two jaws rotate around separate bearings. Each cutting edge has
// a fluted back, three interlocking guards and a recessed thermal vent.
function jaws(x,y,k){
  const angle=.07+.81*k;
  const u=32-x,v=abs(y)-14;
  const l=u*cos(angle)+v*sin(angle),w=v*cos(angle)-u*sin(angle);
  const t=l/114;
  if(t>=0&&t<=1){
    const width=(16+14*sin(PI*t))*pow(1-t,.82);
    const off=(w-23*sin(PI*t)+t*11)/width;
    blade(t,off,width,k)
  }
  const r=hypot(u,v);
  ring(r,0,13,24,dark);ring(r,9,13,26,edge,1.2);
  ring(r,0,7,27,steel);ring(r,0,4,29,light,1,.75+.48*k);
  if(x>18&&x<77){
    const f=(x-18)/59,radius=(1-f*.58)*29,dy=abs(y)/radius;
    if(dy<1){
      const panel=fract(f*3+.19*dy*dy);
      surface(9+13*sqrt(1-dy*dy),dark);
      if(panel>.08)surface(12+13*sqrt(1-dy*dy)+2*bevel(min(panel,1-panel),.13),steel);
      if(panel<.19&&panel>.1)surface(26,light,.55+.4*k)
    }
  }
}
// A traveling wave along the armored cable. Rolled edges and radial ribs
// join the cylindrical sleeve to the next segment along the spline.
function sleeve(x,y,k){
  const f=(x+90)/180;if(f<0||f>1)return;
  const radius=56+9*sin(PI*f),v=y/radius;
  if(abs(v)>1)return;
  const h=sqrt(1-v*v),a=Math.asin(v),u=f-.16*h+.09*abs(v);
  const rib=fract(a*3.6+.5);
  surface(25*h,dark,.14);
  if(rib<.83)surface(28*h+3*sin(rib*PI),steel,.05);
  if(rib<.3)surface(32*h+1,light,.31+.61*bell(f,k,.25));
  if(u>.06&&u<.84){
    const dist=min(u-.06,.84-u)*180,lip=4*bevel(dist,5);
    const panel=fract(a*1.4+.5);
    if(panel>.04)surface(38*h+lip+5*sin(panel*PI),steel,.02);
    if(dist<5||abs(u-.63)<.014)surface(41*h+lip+6,edge);
    if(abs(u-.22)<.045&&panel>.12&&panel<.85)surface(43*h+6,light,.2+.72*k);
    if(abs(panel-.17)<.04)surface(42*h+6,edge);
    if(abs(panel-.72)<.11&&u>.32&&u<.8)surface(43*h+6,light,.29+.7*k);
    if(abs(u-.47)<.085&&abs(panel-.5)<.25)surface(44*h+5,dark);
    if(abs(u-.47)<.058&&abs(panel-.5)<.105)surface(44*h+6,light,.3+.44*bell(.5,k,.28))
  }
}

// Render at double resolution. Estimate the normal from the nearest
// continuous face, then apply a cool key, a hot reflected strip and bloom.
function bake(name,size,part,cols=6,rows=4){
  const width=cols*size,output=Buffer.alloc(width*size*rows*4);
  const n=size*2,scale=200/n,count=n*n;
  const depth=new Float32Array(count),fuel=new Float32Array(count),mat=new Uint8Array(count);
  const halo=new Float32Array(count),tmp=new Float32Array(count);
  for(let frame=0;frame<rows*cols;frame++){
    const k=frame/(rows*cols-1);
    for(let y=0;y<n;y++)for(let x=0,i=y*n;x<n;x++,i++){
      z=-100;metal=dark;fire=0;
      part((x+.5)*scale-100,(y+.5)*scale-100,k);
      depth[i]=z;fuel[i]=fire;mat[i]=metal
    }
    halo.set(fuel);
    const radius=Math.ceil(n*.031);
    for(let pass=0;pass<3;pass++)for(const step of [1,n]){
      const input=step===1?halo:tmp,target=step===1?tmp:halo;
      for(let j=0;j<n;j++){
        const base=step===1?j*n:j;
        let sum=0;
        for(let l=-radius;l<n;l++){
          if(l+radius<n)sum+=input[base+(l+radius)*step];
          if(l>radius)sum-=input[base+(l-radius-1)*step];
          if(l>=0)target[base+l*step]=sum/(2*radius+1)
        }
      }
    }
    const offset=(floor(frame/cols)*width+frame%cols)*size;
    for(let y=0;y<n;y+=2)for(let x=0;x<n;x+=2){
      let r=0,g=0,b=0,alpha=0;
      for(const i of [y*n+x,y*n+x+1,(y+1)*n+x,(y+1)*n+x+1]){
        const glow=halo[i];
        if(depth[i]<-90){
          const a=sat(glow*2);alpha+=a;r+=a*233;g+=a*12;b+=a*38;continue
        }
        const grain=noise(i%n,floor(i/n)),s=grain-.5;
        let nx=(depth[i-1]-depth[i+1])/(2*scale)+s*.19,ny=(depth[i-n]-depth[i+n])/(2*scale)+s*.16;
        const nz=1/hypot(nx,ny,1);nx*=nz;ny*=nz;
        const key=sat(-nx*.46-ny*.79+nz*.39);
        const gloss=pow(sat(-nx*.31-ny*.48+nz*.82),32);
        const rim=pow(1-nz,3),line=bell(ny,-.51,.084)*.7+bell(nx,.57,.064)*.48;
        const shine=(gloss*103+line*72+rim*53)*(.45+.92*grain);
        const v=mat[i]===dark?.24:mat[i]===edge?1.65:1;
        const shade=(8+key*40+shine+s*21)*v;
        const hot=fuel[i],red=pow(sat(.75*ny+.65*nx),6)*91;
        r+=min(255,shade*.87+red+glow*260+hot*320);
        g+=min(255,shade*.91+glow*13+hot*45+max(0,hot-.7)*202);
        b+=min(255,shade*1.14+7+glow*45+hot*49+max(0,hot-.65)*150);
        alpha++
      }
      const a=4*(offset+y/2*width+x/2);
      if(alpha){output[a]=r/alpha;output[a+1]=g/alpha;output[a+2]=b/alpha;output[a+3]=Math.round(255*alpha/4)}
    }
  }
  writePng(path.join(__dirname,'../assets/bosses/redlash-'+name+'.png'),width,size*rows,output)
}
// A recessed drive socket, its sheared shaft, and splits in the intact armor.
// Heights slope into the bore. Uneven flange segments leave exposed windings.
function fracture(x,y,k){
  const frame=Math.round(k*11),row=floor(frame/4),heat=frame%4/3;
  const a=atan2(y,x),r=hypot(x,y),lip=r+4*sin(9*a)+2*sin(21*a)+sin(43*a);
  if(row===2){
    for(let i=0;i<5;i++){
      const t=1.31*i+.28,u=x*cos(t)+y*sin(t),v=y*cos(t)-x*sin(t);
      if(u<0||u>83-7*i)continue;
      const d=abs(v-5*sin(.21*u)-2*sin(.55*u)-.11*u*i),w=8*(1-u/(84-i*7));
      if(d<w+2)surface(2,d<w?dark:steel);
      if(d<w*.46)surface(4,light,.18+heat*1.45)
    }
    return
  }
  const shaft=row===1,slot=fract(a*12/tau+.003*r);
  if(lip<71)surface(2,dark);
  if(slot<.88&&lip<79+10*sin(5*a)&&lip>49){
    const d=min(lip-49,79+10*sin(5*a)-lip,slot*32,(.88-slot)*32);
    surface(15+.23*(75-r)+4*bevel(d,4),d<2?edge:steel);
    if(abs(slot-.43)<.12&&abs(r-64)<3)surface(24,edge)
  }
  ring(lip,43,51,17,edge,3);
  ring(r,34,43,11,steel,2);
  if(fract(a*17/tau+.01*r)<.76)ring(r,26,38,14,light,1.6,.21+heat*(1+.43*sin(5*a)));
  ring(r,19,25,shaft?22:9,edge,2);
  if(shaft&&lip<20)surface(26+.17*x+2*sin(.5*y),steel,.08+heat*.6);
  if(!shaft)ring(r,6,14,6,light,2,.08+heat*1.7);
  for(let j=0;j<5;j++){
    const t=j*1.26+.4,u=x*cos(t)+y*sin(t),v=y*cos(t)-x*sin(t);
    const d=min(6-abs(v-3*sin(.15*u)),u-39,60+26*cos(3*t)-u);
    if(d>0)surface(27+3*bevel(d,3),d<2?edge:steel,heat*(d<2?.95:.14))
  }
}
// Mercy Four grapple. Six independent meshes with local bearings. Draw
// opposite faces separately to keep the key light above both talons.
function grapple(x,y,k){
  const cell=Math.round(k*5);
  // The 200-unit bake covers 80 units in the scene.
  x*=.4;y*=.4;
  function pivot(x,y,r,h){
    const d=hypot(x,y)/r;
    ring(d,0,1,h,d>.89?edge:dark,.1);
    ring(d,.58,.86,h+1.5,steel,.08);
    ring(d,.33,.52,h+1.7,edge,.07);
    ring(d,0,.32,h+1.9,light,.08,1.26);
    if(d>.66&&d<.76&&cos(atan2(y,x)*8)>.64)surface(h+2,edge)
  }
  if(cell===0||cell===5){
    const sleeve=cell===5;
    const u=sleeve?(x+16)/32:(x+5)/42;
    if(u<0||u>1)return;
    const r=sleeve?11.6+2.6*sin(PI*u):10+9*sin(PI*pow(u,.72))-2*u;
    const v=abs(y)/r,fold=u-.17*v*v;
    if(v<1){
      const roll=sqrt(1-v*v),t=fract(fold*(sleeve?2:3));
      const h=4+roll*11+2.5*t+1.5*sin(t*PI);
      surface(2+roll*9,dark);
      if(t>.09)surface(h+2*bevel(min(t-.09,1-t),.1),t>.9||v>.92?edge:steel);
      if(abs(v-.43)<.125)surface(h+.5,dark);
      if(abs(v-.43)<.06&&t>.21&&t<.81)surface(h+1,light,sleeve?.56:.92);
      if(v<.12&&t>.2)surface(h+.5,v<.05?light:dark,v<.05?.49:0);
      if(hypot((t-.33)*10,(v-.73)*15)<.65)surface(h+1,edge)
    }
    // Back swept spurs and inset drive socket.
    const f=(u-.21)/.76;
    if(f>=0&&f<1){
      const w=(sleeve?3.5:5.6)*pow(1-f,.67),mid=(sleeve?10:14)+f*(sleeve?6:7)+2*sin(PI*f);
      blade(f,(abs(y)-mid)/w,2*w,.41)
    }
    if(!sleeve){
      pivot(x-10,abs(y)-12,6.1,21);
      pivot(x-9,y,6.4,20)
    }
    return
  }
  const hook=cell>=3,s=cell%2?-1:1;
  const t=-x/(hook?25:30),v=y*s;
  if(t>=0&&t<1){
    const w=hook?(5.8+2.6*sin(PI*t))*pow(1-t,.74):7.7-2.9*t+1.6*sin(PI*t);
    const mid=hook?4.8*sin(PI*t)-12*t*t*t:20*t+4.4*sin(PI*t);
    const off=(v-mid)/w;
    blade(t,off,w*2,.67);
    // Three hooked teeth on the inside of each blade.
    const f=fract(t*3.5);
    if(t<.83&&off<-.88&&off>-.89-(1-abs(f-.54)*2)*.7)
      surface(6+3*f,f>.56?edge:steel);
    if(hook&&t>.62&&abs(off)<.86)surface(12+2*cos(off*3),off<-.16?edge:steel)
  }
  if(hook)pivot(x,y,5.3,20);
  else{
    pivot(x,y,7.2,20);
    pivot(x+30,v-20,5.5,18);
    const u=(4-x)/23;
    if(u>0&&u<1){
      const w=4*pow(1-u,.65);
      blade(u,(v-5-21*u-3*sin(PI*u))/w,w*2,.43)
    }
  }
}
bake('grapple',256,grapple,3,2);
if(process.argv.includes('--grapple-only'))return;
bake('joint',128,fracture,4,3);
if(process.argv.includes('--joints-only'))return;
bake('reactor',192,reactor);
bake('pincers',192,jaws);
bake('mantle',176,mantle,4,4);
bake('sleeve',112,sleeve,4,2);

