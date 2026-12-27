// node tools/pack-story-pairs.cjs <Blender output directory> (requires sharp)
const sharp=require('sharp'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const tiles=[];
 for(let id=0;id<4;id++)for(let n=0;n<24;n++){
   const f=path.join(process.argv[2],id+'-'+String(n).padStart(2,'0')+'.png');
   const cell=sharp(f).resize(188,188);
   const data=await cell.clone().raw().toBuffer();
   assert.equal(data.length,188*188*4);
   let solid=0;
   for(let i=0;i<188*188;i++){
     const a=data[i*4+3];if(a>128)solid++;
     if(i%188===0||i%188===187||i<188||i>=187*188)assert.ok(a<16,'cut edge '+f)
   }
   assert.ok(solid>2600);
   tiles.push({input:await cell.png().toBuffer(),left:n%8*192+2,top:(id*3+Math.floor(n/8))*192+2})
 }
 console.log(await sharp({create:{width:1536,height:2304,channels:4,background:'#00000000'}}).composite(tiles)
 .webp({quality:90,alphaQuality:100,effort:6}).toFile(path.resolve(__dirname,'../assets/bosses/story-pairs-v311.webp')))
})().catch(e=>{console.error(e);process.exitCode=1});
