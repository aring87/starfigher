// node tools/pack-depth.cjs <render folder> (requires sharp)
const sharp=require('sharp'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 for(let i=0;i<10;i++){
  const tiles=[];
  for(let n=0;n<32;n++){
    const f=path.join(process.argv[2],i+'-'+String(n).padStart(2,'0')+'.png');
    const cell=sharp(f).resize(188,188);
    const raw=await cell.clone().raw().toBuffer();
    assert.equal(raw.length,188*188*4);
    let solid=0;
    for(let p=0;p<188*188;p++){
      let a=raw[p*4+3];if(a>128)solid++;
      if(p%188===0||p%188===187||p<188||p>=187*188)assert.ok(a<16,'cut edge '+f)
    }
    assert.ok(solid>500);
    tiles.push({input:await cell.png().toBuffer(),left:n%8*192+2,top:Math.floor(n/8)*192+2})
  }
  const info=await sharp({create:{width:1536,height:768,channels:4,background:'#00000000'}}).composite(tiles)
   .webp({quality:87,alphaQuality:96,effort:4}).toFile(path.resolve(__dirname,'../assets/field/depth-'+(i+1)+'-v312.webp'));
  console.log(i+1,info.size);
 }
})().catch(e=>{console.error(e);process.exitCode=1})
