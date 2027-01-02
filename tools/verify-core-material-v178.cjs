#!/usr/bin/env node
'use strict';
// Native-material blend verification. Uses the actual game helpers, independently
// decoded PNG texels and native call sites. Canvas traces prove state/contracts,
// not GPU filtering or visual taste; those need the private browser review.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),arg=process.argv.find(v=>v.startsWith('--source=')),sourcePath=path.resolve(root,arg?arg.slice(9):'game.js');
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
const source=fs.readFileSync(sourcePath,'utf8'),baselinePath=path.join(__dirname,'fixtures/core-feedback-v177-game.js.gz'),baseline=zlib.gunzipSync(fs.readFileSync(baselinePath)).toString('utf8'),results=[];
assert.equal(crypto.createHash('sha256').update(baseline).digest('hex'),'171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5','Frozen v177 source must match its recorded bytes');
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL '+name+'\n'+e.stack)}}
function span(text,start,end){const a=text.indexOf(start);assert.ok(a>=0,start);const b=text.indexOf(end,a);assert.ok(b>a,end);return text.slice(a,b)}
function boot(file){
 let setup=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8').split('const game = createGame();')[0].replace(/^#![^\r\n]*[\r\n]+/,'');
 setup=setup.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');",'const source = fs.readFileSync('+JSON.stringify(file)+", 'utf8');");
 const marker='globalThis.__gameTest = {';
 setup=setup.replace(marker,`const coreMaterialSamples=[];const originalCoreMaterialPainter=drawAnatomicalSocketSample;
 drawAnatomicalSocketSample=function(asset,rect,target,options){coreMaterialSamples.push({asset,rect:{...rect},target:{...target},options:{...options}});return originalCoreMaterialPainter(asset,rect,target,options)};
 ${marker}nativeCoreMaterialState:typeof nativeCoreMaterialState==='function'?nativeCoreMaterialState:null,buildNativeSocketPalette,drawAnatomicalSocketSample,drawMaterialSocketSample,nativeMaterialPalette,get coreMaterialSamples(){return coreMaterialSamples},`);
 const harness=new Function('require','__dirname',setup+'\nreturn {createGame,pngMaterial,pngMaterialPixels};')(require,__dirname);
 return{harness,...harness.createGame()};
}
// Compile only the frozen pure palette helper. Loading the whole old game with
// today's expanding integration accessors would incorrectly require future
// prototype APIs to exist in the historical source.
const oldPalette=new Function('clamp',span(baseline,'  function nativeEmissionWeight(','  const nativePaletteCache=')+'\nreturn buildNativeSocketPalette;')((v,a,b)=>Math.max(a,Math.min(b,v)));
const game=boot(sourcePath),a=game.api;
const state=options=>a.nativeCoreMaterialState(options),plain=value=>JSON.parse(JSON.stringify(value));
const frozen=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(frozen);Object.freeze(value)}return value};

check('native pixel selection, palette generation, cache limits and approved Bloodstar painter remain identical',()=>{
 // The one allowed difference: a tablet keeps the 96 px color sample in memory, so reading it does not wait for the graphics chip. Same pixels.
 const TABLET="touchAPI?.light?view.getContext('2d',{willReadFrequently:true}):view.getContext('2d')";assert.equal(source.split(TABLET).length,2);
 // v300.10/11: weak spots set into a hull seam ask for their own inlay with `surface`. Without it the palette is unchanged.
 const INLAY='    if(options.surface)return miniInlayPalette(data,width,height,weights,options);\n';assert.equal(source.replace(/\r\n/g,'\n').split(INLAY).length,2);
 const INLAY_KEY="+(options.surface&&options.miniType<10?'/inlay/'+options.seed:'')";assert.equal(source.split(INLAY_KEY).length,2);
 for(const[start,end]of[
  ['  function buildNativeSocketPalette(','  const nativePaletteCache='],
  ['  const nativePaletteCache=','  const materialEmissionBuffer='],
  ['  const boundedMaterialSamples=','  // Physical violet claw organs']
 ])assert.equal(span(source,start,end).replace(/\r\n/g,'\n').replace(TABLET,"view.getContext('2d')").replace(INLAY,'').replace(INLAY_KEY,''),span(baseline,start,end).replace(/\r\n/g,'\n'),start);
 assert.equal(a.nativePaletteLimit,256);return{cacheLimit:256,additionalPaletteLayers:0};
});
check('closed, opening and exposed cores have distinct bounded light levels',()=>{
 const closed=state({sealed:true,health:1}),opening=state({health:1,energy:.4}),open=state({health:1,energy:.93,highlight:true}),pressure=state({sealed:true,health:1,pressure:1});
 assert.equal(closed.hotAlpha,0);assert.ok(pressure.hotAlpha>closed.hotAlpha&&pressure.hotAlpha<opening.hotAlpha);assert.ok(opening.hotAlpha<open.hotAlpha);assert.equal(opening.emissionAlpha,0);assert.ok(open.emissionAlpha>0);assert.equal(closed.sealedBrightness,1);
 return{closedHot:closed.hotAlpha,pressuredHot:pressure.hotAlpha,openingHot:opening.hotAlpha,exposedHot:open.hotAlpha};
});
check('individual damage remains visible after impact expires without pretending the core is exposed',()=>{
 let lastDark=1,lastWarm=0;for(const hp of[1,.8,.65,.4,.2,0]){const s=state({sealed:true,health:hp,hit:0});assert.ok(s.sealedBrightness<=lastDark);assert.ok(s.hotAlpha>=lastWarm);assert.ok(s.hotAlpha<state({energy:.4}).hotAlpha);lastDark=s.sealedBrightness;lastWarm=s.hotAlpha}
 const hit=state({sealed:true,health:1,hit:1});assert.ok(hit.hotAlpha>0&&hit.hotAlpha<.4);assert.equal(state({sealed:true,health:1,hit:0}).hotAlpha,0);return{damageBands:6,sealedHit:hit.hotAlpha};
});
check('destroyed sockets cannot glow or respond to pressure/hit and invalid channels stay finite',()=>{
 const dead=state({destroyed:true,health:.3,energy:1,hit:1,pressure:1,highlight:true});assert.equal(dead.hotAlpha,0);assert.equal(dead.emissionAlpha,0);assert.equal(dead.energy,0);assert.equal(dead.hit,0);assert.equal(dead.pressure,0);
 for(const bad of[NaN,Infinity,-Infinity,undefined,null,'1',{},-20,20]){const s=state({health:bad,energy:bad,hit:bad,pressure:bad,highlight:true});for(const[key,value]of Object.entries(s))if(typeof value==='number')assert.ok(Number.isFinite(value)&&value>=0&&value<=1,key+' '+bad)}
 const options=frozen({health:.4,energy:.4,hit:.5,pressure:.7,sealed:false,highlight:false}),before=JSON.stringify(options);for(let i=0;i<100;i++)state(options);assert.equal(JSON.stringify(options),before);return{invalidValues:9};
});
check('material painting restores both canvases, leaves options untouched and reuses three palette images across health states',()=>{
 a.startBossLab(4);const asset=a.boss.asset||a.coreMaterialSamples[0]?.asset||{ready:true,naturalWidth:96,naturalHeight:96,width:96,height:96},rect={x:0,y:0,w:32,h:32},target={x:10,y:20,w:24,h:24},c=a.materialContext,d=a.drawingContext;
 const describe=ctx=>({alpha:ctx.globalAlpha,filter:ctx.filter,composite:ctx.globalCompositeOperation,shadow:ctx.shadowBlur,matrix:plain(ctx.getTransform())});
 c.globalAlpha=.43;c.filter='hue-rotate(11deg)';c.globalCompositeOperation='multiply';c.shadowBlur=7;d.globalAlpha=.37;d.filter='hue-rotate(24deg)';d.globalCompositeOperation='multiply';d.shadowBlur=9;d.translate(3,5);
 const beforeC=describe(c),beforeD=describe(d),size=a.nativePaletteCache.size;
 for(const health of[1,.7,.4,.1]){const options=Object.freeze({health,sealed:true,hit:.4,pressure:.6,filter:'hue-rotate(24deg)'}),before=JSON.stringify(options);c.trace=[];d.trace=[];a.drawAnatomicalSocketSample(asset,rect,target,options);assert.equal(JSON.stringify(options),before);assert.deepEqual(describe(c),beforeC);assert.deepEqual(describe(d),beforeD);assert.equal(d.trace.filter(row=>row.op==='drawImage').length,1);assert.ok(d.trace.filter(row=>row.op==='drawImage').every(row=>row.composite==='source-atop'));assert.equal(c.trace.some(row=>row.op==='stroke'||row.op==='arc'||row.op==='ellipse'),false);}
 assert.equal(a.nativePaletteCache.size,size+1,'Changing health/hit/pressure must not create cache variants');c.trace=d.trace=null;return{variants:4,paletteEntriesAdded:1};
});

const crops=[];
check('all 21 non-reference encounters and every phase pass each core health through their native registered painter',()=>{
 let phases=0,nodes=0;
 for(const[family,total]of[['mini',10],['main',10],['epic',2]])for(let index=0;index<total;index++){
  if(family==='main'&&index===0)continue;
  if(family==='mini')a.startMiniBossLab(index);else if(family==='main')a.startBossLab(index);else a.startEpicBossLab(index);
  const enemy=a.boss||a.miniBoss,count=family==='mini'?1:family==='epic'?4:2;
  Object.assign(enemy,{intro:0,x:710,y:263,clock:.23,hitFlash:0,recoil:0,visualAngle:0,animOffset:0,weakOpen:false,weakTelegraph:0,coreAperture:0});
  for(let phase=1;phase<=count;phase++){
   if(family!=='mini')enemy.phase=phase;
   const targets=a.activeWeakNodes(enemy);for(const node of targets){node.hp=node.max*.3;node.destroyed=false;node.hitTime=-10}
   a.coreMaterialSamples.length=0;a.draw();const samples=a.coreMaterialSamples.slice();assert.ok(samples.length>=targets.length,enemy.def.name+' phase '+phase+' must draw each core');
   assert.ok(samples.every(row=>Math.abs(row.options.health-.3)<1e-8),enemy.def.name+' damage health must remain node-local');
   assert.ok(samples.every(row=>row.options.sealed),enemy.def.name+' damage alone must not expose the core');
   phases++;nodes+=targets.length;crops.push({name:enemy.def.name,family,index,phase,sample:samples[0]});
  }
 }
 assert.equal(phases,36);return{encounters:21,phases,nodes};
});

function cropPixels(sample){
 const bounded=sample.asset.frameSample,asset=bounded?.source||sample.asset,file=asset.sourcePath||asset.src;
 if(!file||!fs.existsSync(path.join(root,file.split('?')[0])))return null;
 const decoded=game.harness.pngMaterial(file,true),rgba=new Uint8ClampedArray(decoded.rgba),surfaceW=asset.naturalWidth||asset.width,surfaceH=asset.naturalHeight||asset.height;
 if(file.startsWith('assets/minibosses/'))game.sandbox.StarfighterDestruction.cleanMiniAtlas(rgba,decoded.width,decoded.height);
 const rect=bounded?.rect||sample.rect,bounds=bounded?.bounds||{x:0,y:0,w:surfaceW,h:surfaceH},w=48,h=48,pixels=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const sx=rect.x+(x+.5)/w*rect.w,sy=rect.y+(y+.5)/h*rect.h;
  if(sx<bounds.x||sy<bounds.y||sx>=bounds.x+bounds.w||sy>=bounds.y+bounds.h||sx<0||sy<0||sx>=surfaceW||sy>=surfaceH)continue;
  const px=Math.floor(sx*decoded.width/surfaceW),py=Math.floor(sy*decoded.height/surfaceH),at=(py*decoded.width+px)*4;pixels.set(rgba.subarray(at,at+4),(y*w+x)*4);
 }
 return{file,w,h,pixels,options:sample.options};
}
check('real source PNG crops retain every palette byte, selected-texel boundary and original alpha across states',()=>{
 let decoded=0,texels=0,selected=0,inlays=0;
 for(const row of crops){
  const patch=cropPixels(row.sample);assert.ok(patch,row.name+' source crop must resolve');const before=patch.pixels.slice(),layers=a.buildNativeSocketPalette(patch.pixels,patch.w,patch.h,patch.options),prior=oldPalette(patch.pixels,patch.w,patch.h,patch.options);
  // A seam inlay is its own painting (v300.10/11). Take `surface` away and its palette must still match the frozen one; the alpha rules below apply to the real inlay.
  const same=patch.options.surface?a.buildNativeSocketPalette(patch.pixels,patch.w,patch.h,{...patch.options,surface:undefined}):layers;if(patch.options.surface)inlays++;
  assert.deepEqual(patch.pixels,before,row.name+' source immutable');
  for(const key of['weights','sealed','hot','emission'])assert.deepEqual(Buffer.from(same[key].buffer,same[key].byteOffset,same[key].byteLength),Buffer.from(prior[key].buffer,prior[key].byteOffset,prior[key].byteLength),row.name+' '+key+' byte identical');
  for(let p=0;p<patch.w*patch.h;p++){
   const i=p*4;texels++;if(layers.weights[p])selected++;
   for(const key of['sealed','hot','emission']){assert.ok(layers[key][i+3]<=patch.pixels[i+3]);if(!layers.weights[p]&&!patch.options.surface)assert.equal(layers[key][i+3],0);}
   // CSS brightness/saturation/hue/contrast do not alter alpha. The painter
   // finishes source-atop, so the existing body alpha remains the exact output
   // alpha even where several source-selected material layers overlap.
   for(const options of[{sealed:true,health:1},{sealed:true,health:.2,pressure:1},{health:.2,energy:.4},{health:.2,energy:.93,highlight:true}]){
    const material=state(options),sa=layers.sealed[i+3]/255*material.sealedAlpha,ha=layers.hot[i+3]/255*material.hotAlpha,ea=layers.emission[i+3]/255*material.emissionAlpha,overlay=1-(1-sa)*(1-ha)*(1-ea),da=patch.pixels[i+3]/255,out=overlay*da+(1-overlay)*da;
    assert.ok(Math.abs(out-da)<1e-12);if(!layers.weights[p]&&!patch.options.surface)assert.equal(overlay,0);
   }
  }
  decoded++;game.harness.pngMaterialPixels.clear();
 }
 assert.equal(decoded,36);assert.ok(selected>0);return{realCrops:decoded,seamInlays:inlays,texels,selected};
});
const passed=results.filter(row=>row.passed).length,failed=results.length-passed,report={source:path.relative(root,sourcePath),sourceSha256:crypto.createHash('sha256').update(source).digest('hex'),baselineSha256:crypto.createHash('sha256').update(baseline).digest('hex'),passed,failed,results,limits:'Actual helpers/call sites with mock Canvas traces, real independently decoded PNG texels and compositing algebra. Does not emulate GPU filters, antialiased raster boundaries, visual contrast or animation appeal. Approved Bloodstar painter unchanged; it already has persistent local damage cracks.'};
fs.writeFileSync(path.join(root,'artifacts/core-material-v178-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} native core-material checks passed, ${failed} failed`);if(failed)process.exitCode=1;
