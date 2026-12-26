// Run after build-fighter.py with the frames directory as the argument.
const sharp=require('sharp'),path=require('node:path');
(async()=>{
 const layers=[];
 for(let r=0;r<8;r++)for(let f=0;f<17;f++){
  const src=path.join(process.argv[2],r+'-'+String(f).padStart(2,'0')+'.png');
  const input=await sharp(src).resize(160,112).sharpen({sigma:.7}).png().toBuffer();
  layers.push({input,left:f*160,top:r*112})
 }
 await sharp({create:{width:2720,height:896,channels:4,background:'#00000000'}}).composite(layers)
 .webp({quality:83,alphaQuality:100,smartSubsample:true,effort:5})
 .toFile(path.resolve(__dirname,'../assets/fighter-bank-v307.webp'))
})().catch(e=>{console.error(e);process.exitCode=1})
