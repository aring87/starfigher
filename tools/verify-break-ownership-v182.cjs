#!/usr/bin/env node
'use strict';
// Source-pixel regressions for specific visible remnants found in the v182
// review. Native body pieces may be separate in the original drawing; a
// disconnected-component count alone is therefore not a correctness test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),{png}=require('./verify-destruction-sprites.cjs'),{floodOutside}=require('./verify-severed-silhouettes.cjs');
const manifestPath=process.argv.find(a=>a.startsWith('--manifest='))?.slice(11)||'assets/destruction/manifest.json';
const manifest=JSON.parse(fs.readFileSync(path.join(root,manifestPath),'utf8')),results=[],foreground=new Map();
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
function visible(file){if(foreground.has(file))return foreground.get(file);const image=png(file),mask=Uint8Array.from({length:image.width*image.height},(_,p)=>image.rgba[p*4+3]>40?1:0);if(file.includes('inbetween')){const opaque=Uint8Array.from(mask,(_,p)=>image.rgba[p*4+3]>=24&&Math.max(image.rgba[p*4],image.rgba[p*4+1],image.rgba[p*4+2])>=24?1:0),outside=floodOutside(opaque,image.width,image.height);for(let p=0;p<mask.length;p++)if(outside[p])mask[p]=0}const result={...image,mask};foreground.set(file,result);return result}
function eachTile(e,fn){for(let frame=0;frame<e.cols*e.rows;frame++){const x=frame%e.cols,y=Math.floor(frame/e.cols),ox=Math.round(x*e.cellW),oy=Math.round(y*e.cellH);fn({frame,ox,oy,W:Math.round((x+1)*e.cellW)-ox,H:Math.round((y+1)*e.cellH)-oy})}}
check('Iron Bloom: original distant jaw tips and connecting strips leave with their assemblies in every pose',()=>{
 let poses=0,oldTipProbes=0;
 for(const[file,e]of Object.entries(manifest.sources).filter(([file])=>file.includes('iron-bloom'))){const source=visible(file),core=png(e.core);eachTile(e,({ox,oy,W,H})=>{poses++;let housing=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(oy+y)*source.width+ox+x;if(!source.mask[p])continue;if(x<W*.29){oldTipProbes++;assert.equal(core.rgba[p*4+3],0,`${file} old forward-tip remnant ${x},${y}`)}if(x>W*.49&&x<W*.58&&y>H*.44&&y<H*.56){assert.equal(core.rgba[p*4+3],source.rgba[p*4+3],file+' reactor housing was removed');housing++}}assert.ok(housing>500,file+' central housing probe covers source material')})}
 assert.equal(poses,16);assert.ok(oldTipProbes>30000);return{poses,oldTipProbes};
});
check('Rift Wraith: detached upper rear-blade glints do not remain, including the inbetween frame',()=>{
 let poses=0,probed=0;for(const[file,e]of Object.entries(manifest.sources).filter(([file])=>file.includes('rift-wraith-phase1'))){const source=visible(file),core=png(e.core);eachTile(e,({ox,oy,W,H})=>{poses++;for(let y=Math.floor(H*.18);y<Math.floor(H*.32);y++)for(let x=Math.floor(W*.75);x<Math.floor(W*.9);x++){const p=(oy+y)*source.width+ox+x;if(!source.mask[p])continue;probed++;assert.equal(core.rgba[p*4+3],0,`${file} rear-blade glint ${x},${y}`)}})}assert.equal(poses,8);assert.ok(probed>200);return{poses,probed};
});
check('partial breaks preserve exact native bytes of every other live assembly and remove every owned fringe texel',()=>{
 let sheets=0,poses=0,partialStates=0,fringePixels=0;
 for(const[file,e]of Object.entries(manifest.sources)){
  const source=png(file),layers=[png(e.core),...e.parts.map(p=>png(p.file))],N=source.width*source.height,owner=new Int16Array(N);owner.fill(-1);
  for(let p=0;p<N;p++){
   let owned=-1;for(let i=0;i<layers.length;i++)if(layers[i].rgba[p*4+3]){assert.equal(owned,-1,file+' overlapping owner');owned=i}
   if(!source.rgba[p*4+3]){assert.equal(owned,-1);continue}assert.notEqual(owned,-1);owner[p]=owned;
   for(let c=0;c<4;c++)assert.equal(layers[owned].rgba[p*4+c],source.rgba[p*4+c],file+' source byte changed');
   if(source.rgba[p*4+3]<255)fringePixels++;
  }
  eachTile(e,({frame,ox,oy,W,H})=>{
   poses++;for(let gone=1;gone<layers.length;gone++){
    partialStates++;let removed=0,surviving=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const p=(oy+y)*source.width+ox+x;if(owner[p]<0)continue;
     if(owner[p]===gone){removed++;for(let live=0;live<layers.length;live++)if(live!==gone)assert.equal(layers[live].rgba[p*4+3],0,file+' old outline survived in a live layer')}
     else{surviving++;assert.equal(layers[owner[p]].rgba[p*4+3],source.rgba[p*4+3])}
    }
    assert.ok(surviving>0,file+' singleton must retain hull and live neighbors');
    if(e.parts[gone-1].capFrames[frame]?.pixels)assert.ok(removed>0,file+' declared assembly must contain removable material');
    else assert.equal(removed,0,file+' an assembly absent in this phase must own no pixels');
   }
  });sheets++;
 }
 return{sheets,poses,partialStates,fringePixels};
});
const failed=results.filter(r=>!r.passed).length,report={manifest:manifestPath,manifestSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,manifestPath))).digest('hex'),passed:results.length-failed,failed,results,limits:'Raw source ownership plus native-foreground probes of reviewed ghost regions. These checks prove byte preservation and single-part exclusion, not GPU edge appearance, live transition timing or aesthetic quality.'};
fs.writeFileSync(path.join(root,'artifacts/break-ownership-v182-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${report.passed} break-ownership groups passed, ${failed} failed`);if(failed)process.exitCode=1;
