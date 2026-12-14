#!/usr/bin/env node
'use strict';
// Native source-pixel ownership for Bloodstar. The old wedge masks supply
// markers only; actual material connectivity follows each complete claw.
const fs=require('node:fs'),path=require('node:path');
const legacy=require('./build-bloodstar-masks.cjs');
const root=path.resolve(__dirname,'..'),SIZE=627,THRESHOLD=32;
function tracks(){const source=fs.readFileSync(path.join(root,'game.js'),'utf8'),at=source.indexOf('const bloodstarNodePixels='),end=source.indexOf(';',at);if(at<0||end<0)throw Error('Bloodstar tracks missing');return new Function(source.slice(at,end+1)+'return bloodstarNodePixels')()}
function neighbors(p,w,h,visit){const x=p%w,y=Math.floor(p/w);for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++)if(xx!==x||yy!==y)visit(yy*w+xx)}
function primarySeed(alpha,mask,joint,w,h){
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let chosen=[],best=Infinity;
 for(let start=0;start<w*h;start++){
  if(seen[start]||!mask[start]||alpha[start]<=THRESHOLD)continue;
  let head=0,tail=1,distance=Infinity;queue[0]=start;seen[start]=1;
  while(head<tail){const p=queue[head++];distance=Math.min(distance,(p%w-joint[0])**2+(Math.floor(p/w)-joint[1])**2);neighbors(p,w,h,q=>{if(!seen[q]&&mask[q]&&alpha[q]>THRESHOLD){seen[q]=1;queue[tail++]=q}})}
  if(distance<best){best=distance;chosen=Array.from(queue.subarray(0,tail))}
 }
 if(!chosen.length)throw Error('No native claw marker near joint');return chosen;
}
function classify(alpha,masks,points,w,h){
 const N=w*h,owner=new Int16Array(N),queue=new Int32Array(N),coreMarker=new Uint8Array(N),cx=points[0][0]+150,cy=(points[0][1]+points[1][1])/2;owner.fill(-3);
 const clawSeeds=masks.map((mask,k)=>primarySeed(alpha,mask,points[k+2],w,h));
 for(let p=0;p<N;p++)if(alpha[p]>THRESHOLD){const x=p%w,y=Math.floor(p/w);owner[p]=-2;if(((x-cx)/115)**2+((y-cy)/120)**2<1||(x<points[0][0]+32&&Math.abs(y-cy)<95)){owner[p]=-1;coreMarker[p]=1}}
 // A mask from an adjacent curved blade must not steal a mounting socket.
 // Resolve overlapping markers by proximity to their own socket, then seed
 // every socket itself before propagating over native visible material.
 const markerDistance=new Float64Array(N);markerDistance.fill(Infinity);
 clawSeeds.forEach((seed,k)=>{const joint=points[k+2];for(const p of seed){if(coreMarker[p])continue;const d=(p%w-joint[0])**2+(Math.floor(p/w)-joint[1])**2;if(d<markerDistance[p]){markerDistance[p]=d;owner[p]=k}}});
 points.slice(2).forEach(([x,y],k)=>{for(let yy=Math.max(0,y-10);yy<=Math.min(h-1,y+10);yy++)for(let xx=Math.max(0,x-10);xx<=Math.min(w-1,x+10);xx++){const p=yy*w+xx;if(alpha[p]>THRESHOLD&&!coreMarker[p]&&(xx-x)**2+(yy-y)**2<=100)owner[p]=k}});
 let head=0,tail=0;for(let p=0;p<N;p++)if(owner[p]>=-1)queue[tail++]=p;
 while(head<tail){const p=queue[head++];neighbors(p,w,h,q=>{if(owner[q]===-2){owner[q]=owner[p];queue[tail++]=q}})}
 // Antialias fringes and originally separate source islands inherit their
 // closest labeled material. They never remain as unowned hull outlines.
 const nearest=owner.slice();head=0;tail=0;for(let p=0;p<N;p++)if(owner[p]>=-1)queue[tail++]=p;
 while(head<tail){const p=queue[head++];neighbors(p,w,h,q=>{if(nearest[q]<-1){nearest[q]=nearest[p];queue[tail++]=q}})}
 for(let p=0;p<N;p++)if(alpha[p]>0&&owner[p]<-1)owner[p]=nearest[p];
 // Curled cables and claw-root slivers can remain connected by a one-pixel
 // bridge. Connectivity alone therefore cannot certify a complete break.
 // A small native-material opening identifies long thin posterior remnants;
 // preserve the front horn and a generous central housing, and give those
 // distal remnants to their nearest actual claw rather than erasing them.
 const depth=new Int16Array(N),radius=8;depth.fill(32767);
 for(let p=0;p<N;p++)if(owner[p]!==-1||alpha[p]<=THRESHOLD)depth[p]=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x;for(const q of[x?p-1:-1,y?p-w:-1,x&&y?p-w-1:-1,x+1<w&&y?p-w+1:-1])if(q>=0)depth[p]=Math.min(depth[p],depth[q]+1)}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const p=y*w+x;for(const q of[x+1<w?p+1:-1,y+1<h?p+w:-1,x+1<w&&y+1<h?p+w+1:-1,x&&y+1<h?p+w-1:-1])if(q>=0)depth[p]=Math.min(depth[p],depth[q]+1)}
 const opened=new Int16Array(N);opened.fill(32767);head=0;tail=0;
 for(let p=0;p<N;p++)if(depth[p]>radius){opened[p]=0;queue[tail++]=p}
 while(head<tail){const p=queue[head++];if(opened[p]>=radius)continue;neighbors(p,w,h,q=>{if(opened[q]>opened[p]+1){opened[q]=opened[p]+1;queue[tail++]=q}})}
 const limbOwner=owner.slice();head=0;tail=0;for(let p=0;p<N;p++)if(owner[p]>=0)queue[tail++]=p;
 while(head<tail){const p=queue[head++];neighbors(p,w,h,q=>{if(limbOwner[q]<0){limbOwner[q]=limbOwner[p];queue[tail++]=q}})}
 const front=Math.min(points[2][0],points[7][0])-18;
 for(let p=0;p<N;p++)if(owner[p]===-1&&alpha[p]>0&&opened[p]>radius){const x=p%w,y=Math.floor(p/w);if(x>=front&&((x-cx)/150)**2+((y-cy)/145)**2>1)owner[p]=limbOwner[p]}
 return{owner,coreMarker};
}
function build(phase){
 const data=legacy.load(phase),old=legacy.readV3(phase,data),points=tracks()[phase-1];
 const frames=data.frames.map((frame,index)=>classify(frame.S,old[index],points[index],data.w,data.h));
 for(let f=0;f<4;f++)frames[f].reassigned=repairCombinations(frames[f],data.frames[f],data.w,data.h);
 return{phase,data,frames};
}
function repairCombinations(frame,native,w,h){
 const{owner,coreMarker}=frame;let reassigned=0;
 for(let round=0;round<12;round++){
  let changed=0;
  for(const threshold of[8,0])for(let bits=1;bits<64;bits++){
   const alpha=native.S.slice();for(let p=0;p<alpha.length;p++)if(owner[p]>=0&&(bits&(1<<owner[p])))alpha[p]=0;
   const parts=legacy.components(alpha,w,h,threshold),intact=threshold===8?native.intact:legacy.components(native.S,w,h,threshold);
   for(let p=0;p<alpha.length;p++){
    if(parts.label[p]<0||parts.label[p]===parts.main||intact.label[p]!==intact.main)continue;
    if(coreMarker[p]){const px=p%w,py=Math.floor(p/w);if(px>w*.24&&px<w*.6&&py>h*.37&&py<h*.63)throw Error('A break would disconnect central native housing @'+px+','+py+' bits '+bits)}
    const x=p%w,y=Math.floor(p/w);let chosen=-1,distance=Infinity;
    for(let r=1;r<40&&chosen<0;r++)for(let yy=Math.max(0,y-r);yy<=Math.min(h-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(w-1,x+r);xx++){
     if(Math.max(Math.abs(xx-x),Math.abs(yy-y))!==r)continue;const q=yy*w+xx,k=owner[q];if(k<0||!(bits&(1<<k)))continue;const d=(xx-x)**2+(yy-y)**2;if(d<distance){distance=d;chosen=k}
    }
    if(chosen<0)throw Error('Cannot seat native remnant on its removed claw');
    owner[p]=chosen;changed++;reassigned++;
   }
  }
  if(!changed)return reassigned;
 }
 throw Error('Native claw ownership did not converge across break combinations');
}
function write(result){
 const{phase,data,frames}=result,dir='assets/bosses/weakpoint-atlases',masks=[],fragments=[];
 for(let k=0;k<6;k++){
  const mask=new Uint8Array(data.atlas.rgba.length),fragment=new Uint8Array(mask.length);
  for(let f=0;f<4;f++){const ox=f%2*data.w,oy=Math.floor(f/2)*data.h;for(let p=0;p<data.w*data.h;p++)if(frames[f].owner[p]===k&&data.frames[f].S[p]){const at=((oy+Math.floor(p/data.w))*data.atlas.width+ox+p%data.w)*4;mask.set([255,255,255,255],at);fragment.set(data.atlas.rgba.subarray(at,at+4),at)}}
  const stem=`${dir}/bloodstar-phase${phase}-tentacle${k+1}`;legacy.writePng(path.join(root,stem+'-remove-mask-v4.png'),data.atlas.width,data.atlas.height,mask);legacy.writePng(path.join(root,stem+'-fragment-v4.png'),data.atlas.width,data.atlas.height,fragment);masks.push(stem+'-remove-mask-v4.png');fragments.push(stem+'-fragment-v4.png');
 }
 return{masks,fragments};
}
module.exports={build,classify,THRESHOLD,SIZE,write,repairCombinations};
if(require.main===module){for(const phase of[1,2]){const result=build(phase);console.log(JSON.stringify({phase,...write(result)}))}}
