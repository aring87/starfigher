#!/usr/bin/env node
'use strict';

// Observe the production module's real transformed cap draws, then project
// the actual PNG alpha independently. The canvas harness records commands;
// it does not pretend its opaque placeholder readbacks are rendered pixels.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs');
const harness=fs.readFileSync(file,'utf8').split('const game = createGame();')[0],loader=new Module(file,module);
loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(harness+'\nmodule.exports={createGame};',file);
const {png}=require('./verify-destruction-sprites.cjs');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/destruction/manifest.json'),'utf8'));
const capMeta=JSON.parse(fs.readFileSync(path.join(root,'assets/destruction/joint-caps.json'),'utf8')),capArt=png(capMeta.file);
const g=loader.exports.createGame(),moduleAPI=g.sandbox.StarfighterDestruction,create=g.document.createElement;
g.document.createElement=tag=>{const element=create(tag);if(tag==='canvas')element.getContext('2d').trace=[];return element};
const styles={1:10,2:11,3:12,4:13,5:2,6:14,7:6,8:13,9:15};
function styleFor(sheet){const [family,index]=sheet.uses[0].split(':');return family==='mini'?+index:family==='epic'?(+index===0?15:13):styles[index]}
function point(m,x,y){return[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
function inverse(m,x,y){const d=m[0]*m[3]-m[1]*m[2];return[(m[3]*(x-m[4])-m[2]*(y-m[5]))/d,(-m[1]*(x-m[4])+m[0]*(y-m[5]))/d]}
function projectCap(draw,core){
 const [,sx,sy,sw,sh,dx,dy,dw,dh]=draw.args,m=draw.matrix;
 const corners=[[dx,dy],[dx+dw,dy],[dx,dy+dh],[dx+dw,dy+dh]].map(([x,y])=>point(m,x,y));
 const left=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[0])))),right=Math.min(core.width,Math.ceil(Math.max(...corners.map(p=>p[0]))));
 const top=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[1])))),bottom=Math.min(core.height,Math.ceil(Math.max(...corners.map(p=>p[1]))));
 let capSamples=0,legacyOutside=0,newAlpha=0,supported=0;
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  const [lx,ly]=inverse(m,x+.5,y+.5),u=(lx-dx)/dw,v=(ly-dy)/dh;if(u<0||u>=1||v<0||v>=1)continue;
  const from=(Math.floor(sy+v*sh)*capArt.width+Math.floor(sx+u*sw))*4,sa=capArt.rgba[from+3]/255*draw.alpha;if(!sa)continue;
  const da=core.rgba[(y*core.width+x)*4+3]/255;
  // Independent Porter-Duff equations, driven by the observed production
  // operation. A mutation back to source-over must reproduce the old fault.
  const result=draw.composite==='source-atop'?sa*da+da*(1-sa):draw.composite==='source-over'?sa+da*(1-sa):NaN;
  assert.ok(Number.isFinite(result),'Unexpected production cap operation '+draw.composite);
  capSamples++;if(sa>.16&&da<=.16)legacyOutside++;if(result>da+1e-8)newAlpha++;if(sa>.16&&da>.16)supported++;
 }
 return{capSamples,legacyOutside,newAlpha,supported};
}
const results=[],totals={sheets:0,partialComposites:0,allBrokenComposites:0,transformedCaps:0,projectedSamples:0,legacyOutsideSamples:0,newAlphaSamples:0,supportedSamples:0};
let riftUnsupported=0;
for(const [source,sheet]of Object.entries(manifest.sources)){
 const core=png(sheet.core),asset=new g.sandbox.Image();asset.src=source;asset.sourcePath=source;moduleAPI.preload(asset);
 const sourceResult={source,uses:sheet.uses,transformedCaps:0,legacyOutsideSamples:0,newAlphaSamples:0};
 for(const broken of [...sheet.parts.map(p=>new Set([p.id])),new Set(sheet.parts.map(p=>p.id))]){
  const composite=moduleAPI.surface(asset,broken,{style:styleFor(sheet)});assert.ok(composite?.ready);
  const draws=composite.getContext('2d').trace.filter(row=>row.op==='drawImage');
  assert.equal(draws[0].args[0],sheet.core);assert.equal(draws[0].composite,'source-over');
  const caps=draws.filter(row=>row.args[0]===capMeta.file);assert.ok(caps.length,'Expected transformed cap samples');
  let lastCap=-1;
  for(const draw of caps){
   assert.equal(draw.composite,'source-atop',source+' cap may not extend surviving alpha');
   const projected=projectCap(draw,core);assert.equal(projected.newAlpha,0,source+' cap added alpha outside surviving material');
   totals.transformedCaps++;sourceResult.transformedCaps++;totals.projectedSamples+=projected.capSamples;totals.legacyOutsideSamples+=projected.legacyOutside;totals.newAlphaSamples+=projected.newAlpha;totals.supportedSamples+=projected.supported;sourceResult.legacyOutsideSamples+=projected.legacyOutside;sourceResult.newAlphaSamples+=projected.newAlpha;
   if(source.includes('rift-wraith')&&projected.supported===0&&projected.legacyOutside>100)riftUnsupported++;
   lastCap=Math.max(lastCap,draws.indexOf(draw));
  }
  for(let index=lastCap+1;index<draws.length;index++)assert.equal(draws[index].composite,'source-over',source+' live neighbor must retain full alpha');
  const liveFiles=draws.filter(row=>sheet.parts.some(p=>p.file===row.args[0]));
  assert.equal(liveFiles.length,sheet.parts.filter(p=>!broken.has(p.id)).length,'Only live neighbors follow cap confinement');
  if(broken.size===sheet.parts.length)totals.allBrokenComposites++;else totals.partialComposites++;
 }
 totals.sheets++;results.push(sourceResult);
}
assert.ok(totals.legacyOutsideSamples>10000,'Regression must exercise the original outside-alpha fault');
assert.ok(totals.supportedSamples>10000,'Supported mount material must still receive treatment');
assert.ok(riftUnsupported>0,'Disconnected Rift blade caps must be exercised');
assert.equal(totals.newAlphaSamples,0);
// Loaded native poses remain ready even if unrelated level art is prefetched.
// Changing the actual encounter owner releases the pins without growing caches.
const cacheGame=loader.exports.createGame(),cacheAPI=cacheGame.sandbox.StarfighterDestruction,entries=Object.entries(manifest.sources),cacheImages=[];
for(const [source]of entries.slice(0,6)){const asset=new cacheGame.sandbox.Image();asset.src=source;asset.sourcePath=source;cacheImages.push(asset)}
cacheAPI.begin({encounter:'four-sheet-native-owner'});
for(let index=0;index<4;index++){cacheAPI.preload(cacheImages[index]);assert.ok(cacheAPI.surface(cacheImages[index],new Set([entries[index][1].parts[0].id]))?.ready)}
assert.equal(cacheAPI.inspect().pinnedSources,4);
cacheAPI.preload(cacheImages[4]);assert.equal(cacheAPI.ready(cacheImages[4]),false,'Extra speculative sheet defers instead of evicting current poses');
for(let index=0;index<4;index++){assert.equal(cacheAPI.ready(cacheImages[index]),true,'Previously painted native pose must stay ready');assert.ok(cacheAPI.surface(cacheImages[index],new Set([entries[index][1].parts[0].id]))?.ready)}
assert.equal(cacheAPI.inspect().sources,4);assert.equal(cacheAPI.inspect().pinnedSources,4);
cacheAPI.begin({encounter:'next-native-owner'});assert.equal(cacheAPI.inspect().pinnedSources,0);cacheAPI.preload(cacheImages[4]);assert.equal(cacheAPI.ready(cacheImages[4]),true);assert.ok(cacheAPI.surface(cacheImages[4],new Set([entries[4][1].parts[0].id]))?.ready);assert.equal(cacheAPI.inspect().pinnedSources,1);assert.equal(cacheAPI.inspect().sources,4);
// Exercise the game's wrapper, not only the cache API: Prism Warden uses the
// largest four-sheet key/intermediate set across its two actual phase clocks.
const integration=loader.exports.createGame(),api=integration.api,liveCache=integration.sandbox.StarfighterDestruction;
api.startBossLab(6);const owner=api.boss,paintedKeys=new Set();
function paintPrism(phase,frame){
 Object.assign(owner,{phase,clock:(frame+.02)/((phase===2?4.05:3.5)*3),intro:0,hitFlash:.1,weakOpen:true,weakTelegraph:0,coreAperture:1});
 const node=api.activeWeakNodes(owner).find(member=>api.nativeFractureBaseProfile(owner,member));node.destroyed=true;node.hp=0;
 api.drawingContext.trace=[];api.drawNativeFracturedBody(owner,()=>api.paintNativeFractureBody(owner));
 const layers=api.drawingContext.trace.filter(row=>row.op==='drawImage'&&manifest.sources[row.image?.sourcePath]);
 assert.ok(layers.length,'Native broken painter emits prepared art');
 for(const layer of layers){assert.equal(layer.image.destructionComposite,true,'Broken native painter may not regrow an intact source');paintedKeys.add(layer.image.sourcePath)}
}
for(const phase of[1,2])for(let frame=0;frame<32;frame++)paintPrism(phase,frame);
assert.equal(paintedKeys.size,4);assert.equal(liveCache.inspect().pinnedSources,4);
for(const [source]of entries.slice(0,6))liveCache.preload(source);
for(const source of paintedKeys)assert.equal(liveCache.ready(source),true,'Actual game source remains ready after unrelated preloads');
for(const phase of[1,2])for(const frame of[0,1,17,31])paintPrism(phase,frame);
assert.equal(liveCache.inspect().sources,4);assert.equal(liveCache.inspect().pinnedSources,4);
api.startBossLab(1);assert.equal(liveCache.inspect().pinnedSources,0,'Starting a new native encounter releases prior owner pins');
const report={sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'destruction.js'))).digest('hex'),gameSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'game.js'))).digest('hex'),passed:true,totals,riftUnsupportedCaps:riftUnsupported,cacheContracts:{maxSources:4,protectedPaintedSources:4,extraPreloadDeferred:true,nextOwnerLoads:true,actualPrismSources:paintedKeys.size,actualPrismPaints:72,actualNewEncounterReleasesPins:true},results,limits:'Production draw operations plus independent nearest-neighbor PNG alpha projection. Not a browser antialias/GPU capture, anatomy approval or natural fight review.'};
fs.writeFileSync(path.join(root,'artifacts/joint-cap-alpha-v182-verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(`PASS confined cap alpha: ${totals.sheets} sheets, ${totals.transformedCaps} transformed caps, ${totals.legacyOutsideSamples} former outside-alpha samples, 0 added-alpha samples; ${riftUnsupported} unsupported Rift caps suppressed`);
console.log('PASS bounded native-pose pinning: four actual sheets stay ready under speculative preloads; new owner releases pins and loads normally');
console.log('PASS native game integration: 72 broken Prism paints keep all four source sheets ready through unrelated preloads and release pins on the next encounter');
