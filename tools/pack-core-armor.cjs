// Run with node tools/pack-core-armor.cjs /tmp/cores after the Blender export.
const sharp=require('sharp'),path=require('node:path');
(async()=>{
 const layers=[];
 for(let r=0;r<12;r++)for(let f=0;f<32;f++){
  const name=[r,f].map(n=>String(n).padStart(2,'0')).join('-')+'.png';
  const data=await sharp(path.join(process.argv[2],name)).ensureAlpha().resize(60,60).raw().toBuffer();
  for(let j=0;j<60;j++)for(let k of [j,59*60+j,j*60,j*60+59]){
   if(data[k*4+3]>64)throw Error('Clipped edge in '+name)
  }
  layers.push({input:data,raw:{width:60,height:60,channels:4},left:(f%16)*64+2,top:(2*r+(f>>4))*64+2})
 }
 const size=await sharp({create:{width:1024,height:1536,channels:4,background:'#00000000'}})
  .composite(layers).webp({quality:92,alphaQuality:100,smartSubsample:true,effort:5})
  .toFile(path.join(__dirname,'../assets/bosses/core-armor-v309.webp'));
 console.log(layers.length+' frames, '+size.size+' bytes')
})().catch(e=>{console.error(e);process.exitCode=1})
