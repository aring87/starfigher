// Bake material variations from the game's existing 17-angle fighter renders.
// Run from the game directory with Node and sharp. No pixel processing on the tablet.
const fs=require('node:fs'),sharp=require('sharp'),assert=require('node:assert/strict');
const source=fs.readFileSync('game.js','utf8');
const colors=Array.from(source.matchAll(/^    \['\w+','[^']+','(#[\da-f]{6})','(#[\da-f]{6})','\w+',\d+,'/gmi),m=>m.slice(1).map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))));
assert.equal(colors.length,16);
const width=2720,height=112,stride=width*height*4;
const clamp=x=>Math.min(1,Math.max(0,x));
(async()=>{
  const src=await sharp('assets/fighter-bank-v307.webp').ensureAlpha().raw().toBuffer();
  assert.equal(src.length,8*stride);
  const out=Buffer.alloc(stride*colors.length);
  for(const [index,[base,trim]] of colors.entries()){
    for(let i=0;i<stride;i+=4){
      const dst=index*stride+i,alpha=src[i+3];if(!alpha)continue;
      const x=i/4%160,y=Math.floor(i/4/width),wing=Math.abs(y-55.5);
      // The Signal and Solar renders share lighting. Their differences separate
      // the lacquer from the structural ribs, canopy, exhaust and white hot glints.
      const r=src[i],g=src[i+1],b=src[i+2],flare=src[i+stride],ice=i+5*stride;
      const enamel=clamp((b-r+flare-src[i+stride+2]-12)/116);
      const accent=clamp((src[ice]-src[ice+2]-10)/110);
      const mask=Math.max(enamel,accent);
      const rail=wing>19&&x<68,spine=x>43&&x<80&&wing<10;
      const split=[x<35,rail,spine,x>87,rail||x>90,x<39||spine,wing<9,rail||spine][index%8];
      const ink=accent>.5||split?trim:base;
      const a=clamp((Math.max(r,g,b)-15)/210),hot=clamp((Math.min(r,g,b)-57)/198);
      for(let k=0;k<3;k++){
        const metal=src[i+k],shade=ink[k]*a+hot*(255-ink[k]*a);
        out[dst+k]=Math.round(metal+(shade-metal)*mask);
      }
      out[dst+3]=alpha;
    }
  }
  await sharp(out,{raw:{width,height:height*colors.length,channels:4}}).webp({quality:94,alphaQuality:100,effort:5}).toFile('assets/mission-skins-v313.webp');
})().catch(e=>{console.error(e);process.exitCode=1});
