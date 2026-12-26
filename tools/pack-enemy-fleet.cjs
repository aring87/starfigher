// Run node tools/pack-enemy-fleet.cjs /tmp/fleet after build-enemy-fleet.py.
// Cells retain a transparent two-pixel margin when sampled at noninteger scales.
'use strict';
const sharp=require('sharp'), path=require('node:path');
const folder=process.argv[2],dir=path.join(__dirname,'..','assets','enemies');
async function pack(name,clips){
 const layers=[];
 for(const [id,start,end] of clips){
  for(let i=start;i<end;i++){
   const input=path.join(folder,id+'-'+String(i).padStart(2,'0')+'.png');
   const data=await sharp(input).ensureAlpha().resize(92,92).sharpen({sigma:.65}).raw().toBuffer();
   const n=layers.length;
   layers.push({input:data,raw:{width:92,height:92,channels:4},left:n%16*96+2,top:Math.floor(n/16)*96+2});
  }
 }
 const size=await sharp({create:{width:1536,height:layers.length/16*96,channels:4,background:'#00000000'}})
  .composite(layers).webp({quality:89,alphaQuality:100,smartSubsample:true,effort:5})
  .toFile(path.join(dir,name+'-fleet-v308.webp'));
 console.log(name,layers.length,size.size)
}
(async()=>{
 await pack('flight',[[0,0,32],[1,0,32],[2,0,32],[0,32,64],[1,32,64]]);
 await pack('specialists',[3,4,5,6].map(id=>[id,0,64]))
})().catch(e=>{console.error(e);process.exitCode=1})
