// Bake the original Starfighter field sprites into articulated animation clips.
// Run with Node and sharp installed. Gameplay requires only the two output WebPs.
'use strict';
const sharp=require('sharp'),path=require('node:path'),root=path.join(__dirname,'..','assets');
const S=96,N=256,pi=Math.PI,sin=Math.sin,cos=Math.cos;
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x)),ramp=(x,a,b)=>ease((x-a)/(b-a));
const kinds=['wing','drone','turret','wake-jackal','bell-tender','iris-scarab','splice-moth'];
async function source(id){
 const regular=id<3,src=regular?'combat-sprite-atlas.png':'enemies/'+kinds[id]+'.png';
 const a=sharp(path.join(root,src)),{width,height}=await a.metadata();
 const col=[0,2,0][id]||0,row=id===2?3:2;
 return a.extract(regular?{left:Math.round(width*col/4),top:Math.round(height*row/4),width:Math.floor(width/4),height:Math.floor(height/4)}:{left:0,top:0,width:512,height:256}).resize(regular?256:512,256,{fit:'fill'}).ensureAlpha().raw().toBuffer()
}
// Work in a 256-unit local rig. Each appendage rotates about its own socket.
// Sample both sides of the keyed joint from the corresponding source pose.
function render(src,id,frame){
 const regular=id<3,flight=frame<32,deploy=frame>=32&&frame<48,active=frame>=48;
 const angle=flight?frame*pi/16:active?(frame-48)*pi/8:0;
 const u=flight?0:deploy?ease((frame-32)/15):1;
 // Keep flight surfaces close to their hinges. Most of the visible
 // change on a straight pass belongs to the exhaust, along its thrust axis.
 const a=sin(angle),b=sin(2*angle),pulse=sin(2*angle),tail=sin(3*angle);
 const out=Buffer.alloc(N*N*4),pitch=regular?256:512;
 const nozzle=[177,184,0,194,194,185,196][id],axis=[120,119,0,128,128,128,128][id];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=(y*N+x)*4,side=y<axis?-1:1,d=Math.abs(y-axis);
  let X=x,Y=y,E=x,F=y,mix=u;
  if(id===2){
   // Traveling waves move down six ribbons at slightly different phases.
   const along=(x-102)*.72+(y-91)*.68,weight=ramp(along,0,106);
   const wave=angle-along*.04+(x-y)*.003;
   X-=weight*(sin(wave)*8+sin(2*wave+.8)*1.1);
   Y+=weight*(sin(wave)*8.5+sin(2*wave)*1.1);
  }else{
   // Vector nozzle, hot core and changing combustion length.
   const plume=ramp(x,nozzle-6,nozzle+10)*(1-ramp(d,21,38));
   if(plume>0){
    const thrust=1+plume*(.085*pulse+.034*tail+.085*a);
    X=E=nozzle+(x-nozzle)/thrust;
    Y=F=axis+(y-axis)/(1+plume*(.045*b+.02*tail));
   }
   if(id===0||id===1){
    // Wing leading edge and paired drone nacelles. Fade to a fixed fuselage.
    const rootX=id===0?100:108,rootY=axis+side*(id===0?24:25);
    const weight=ramp(d,14,44)*ramp(x,64,118);
    const turn=side*weight*(id===0?.042*a+.008*b:.023*a-.006*b);
    const dx=x-rootX,dy=y-rootY;
    X+=dx*(cos(turn)-1)+dy*sin(turn);
    Y+=dy*(cos(turn)-1)-dx*sin(turn);
    if(id===1)X-=weight*1.9*b;
   }else if(id===3){
    // Paired hook mandibles pivot forward on the attack.
    const w=ramp(d,12,34)*ramp(x,72,107),reach=w*(1-u);
    Y-=side*w*(a*1.85+b*.5);F-=side*w*(a*1.85+b*.5);
    Y-=side*w*u*18;F+=side*reach*18;
    X+=w*u*9;E-=reach*9;
    mix=ramp(u,.32,.68);
   }else if(id===4){
    // Hydraulic carriage extends below the hull and closes on retrieval.
    const claw=ramp(y,145,168)*(1-ramp(x,144,172));
    const travel=claw*(23*u+2*a);Y-=travel;F+=claw*23-travel;
    X-=claw*(x-96)*(.16*u);E+=claw*(x-96)*(.16*(1-u));
    mix=ramp(u,.22,.6);
    const fin=ramp(110-y,8,38)*ramp(x,66,113);
    X-=fin*2.8*a;E-=fin*2.8*a;Y+=fin*1.4*b;F+=fin*1.4*b;
   }else if(id===5){
    // Armor slides clear of the cannon. Keep its barrel on the firing axis.
    const shell=ramp(d,10,33)*(1-ramp(x,94,169));
    Y-=side*shell*(u*19+a*.85);F+=side*shell*((1-u)*19-a*.85);
    X+=shell*6*u;E-=shell*6*(1-u);
    const barrel=(1-ramp(d,11,25))*(1-ramp(x,89,145));
    E-=barrel*(1-u)*34;
    mix=ramp(u,.18,.64);
   }else if(id===6){
    // The wing roots stay at the thorax, tips sweep forward for the heal.
    const rootX=109,rootY=128+side*17,weight=ramp(d,12,34);
    const turn=side*weight*(.085*a+.012*b);
    const dx=x-rootX,dy=y-rootY;
    const p=dx*(cos(turn)-1)+dy*sin(turn),q=dy*(cos(turn)-1)-dx*sin(turn);
    X+=p+weight*49*u;Y+=q-side*weight*17*u;
    E+=p*.45-weight*49*(1-u);F+=q*.45+side*weight*17*(1-u);
    // The aft exhaust sits behind the wing. Discard a second nozzle
    // sample if a rotating pinion reaches across the engine axis.
    if(d>24&&Math.abs(Y-128)<20&&X>175){X=-1}
    if(d>24&&Math.abs(F-128)<20&&E>175){E=-1}
    mix=ramp(u,.35,.65);
   }
  }
  const at=(X,Y,offset)=>X<0||Y<0||X>=256||Y>=256?-1:((Y|0)*pitch+(X|0)+offset)*4;
  const p=at(X,Y,0),q=regular?-1:at(E,F,256),l=p<0?0:src[p+3]*(1-mix),r=q<0?0:src[q+3]*mix,alpha=l+r;
  if(alpha<1)continue;
  const power=id===2?1+.16*sin(angle*2-(x+y)*.02)*ramp(src[p]-src[p+1],44,130):1+ramp(x,nozzle-3,nozzle+15)*(.09*b+.05*tail);
  for(let k=0;k<3;k++)out[i+k]=Math.min(255,Math.round(power*((l?src[p+k]*l:0)+(r?src[q+k]*r:0))/alpha));
  out[i+3]=Math.round(alpha)
 }
 return out
}
(async()=>{
 for(const regular of [true,false]){
  const width=S*16,height=S*(regular?6:16),atlas=Buffer.alloc(width*height*4);
  let cell=0;
  for(const id of regular?[0,1,2]:[3,4,5,6]){
   const src=await source(id);
   for(let n=0;n<(regular?32:64);n++,cell++){
    const data=await sharp(render(src,id,n),{raw:{width:N,height:N,channels:4}}).resize(S-4,S-4).raw().toBuffer();
    for(let y=0;y<S-4;y++)data.copy(atlas,((Math.floor(cell/16)*S+2+y)*width+cell%16*S+2)*4,y*(S-4)*4,(y+1)*(S-4)*4)
   }
  }
  const name=(regular?'flight':'specialists')+'-motion-v307.webp';
  console.log(name,await sharp(atlas,{raw:{width,height,channels:4}}).webp({quality:91,alphaQuality:100,effort:5,smartSubsample:true}).toFile(path.join(root,'enemies',name)))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
