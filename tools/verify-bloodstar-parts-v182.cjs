#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const legacy=require('./build-bloodstar-masks.cjs'),builder=require('./build-bloodstar-parts-v182.cjs'),root=path.resolve(__dirname,'..'),results=[];
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
for(const phase of[1,2]){
 const data=legacy.load(phase),masks=Array.from({length:6},(_,k)=>legacy.readPng(legacy.constants.maskPath(phase,k,'v4'))),parts=Array.from({length:6},(_,k)=>legacy.readPng(`assets/bosses/weakpoint-atlases/bloodstar-phase${phase}-tentacle${k+1}-fragment-v4.png`));
 const owners=Array.from({length:4},()=>new Int16Array(data.w*data.h).fill(-1));
 check(`phase ${phase}: each removed native RGBA texel belongs to exactly one matching falling claw`,()=>{
  let pixels=0,lowAlpha=0;
  for(let k=0;k<6;k++){assert.equal(masks[k].width,data.atlas.width);assert.equal(masks[k].height,data.atlas.height);assert.equal(parts[k].width,data.atlas.width);assert.equal(parts[k].height,data.atlas.height)}
  for(let f=0;f<4;f++){const ox=f%2*data.w,oy=Math.floor(f/2)*data.h;for(let p=0;p<data.w*data.h;p++){const at=((oy+Math.floor(p/data.w))*data.atlas.width+ox+p%data.w)*4,a=data.frames[f].S[p];let owner=-1;for(let k=0;k<6;k++){const mask=masks[k].rgba[at+3],part=parts[k].rgba[at+3];assert.ok(mask===0||mask===255,'Native mask is binary');assert.equal(!!mask,!!part,'Mask and fragment cover the same material');if(!mask)continue;assert.equal(owner,-1,'No duplicate claw ownership');owner=k;assert.ok(a>0,'No mask invents native material');for(let c=0;c<4;c++)assert.equal(parts[k].rgba[at+c],data.atlas.rgba[at+c],'Falling part retains original RGBA')}owners[f][p]=owner;if(owner>=0){pixels++;if(a<255)lowAlpha++}}}
  assert.ok(pixels>10000,'Audit includes whole native limbs');return{pixels,lowAlpha,alphaNote:lowAlpha?'Native partial alpha is included':'This authored source uses binary native alpha; edge antialiasing occurs only after subtraction at display scale.'};
 });
 check(`phase ${phase}: all 63 break combinations in all four poses leave no newly detached alpha island`,()=>{
  let combinations=0;
  for(const threshold of[0,8])for(let f=0;f<4;f++){
   const native=data.frames[f],intact=legacy.components(native.S,data.w,data.h,threshold);
   for(let bits=1;bits<64;bits++){const alpha=native.S.slice();for(let p=0;p<alpha.length;p++)if(owners[f][p]>=0&&(bits&(1<<owners[f][p])))alpha[p]=0;const after=legacy.components(alpha,data.w,data.h,threshold);let orphan=0;for(let p=0;p<alpha.length;p++)if(after.label[p]>=0&&after.label[p]!==after.main&&intact.label[p]===intact.main)orphan++;assert.equal(orphan,0,`pose${f} bits${bits} threshold${threshold}`);combinations++}
  }
  return{combinations,thresholds:[0,8],scope:'All nonzero native alpha and visible material; originally separate native islands are not reclassified as newly detached.'};
 });
 check(`phase ${phase}: committed masks exactly match deterministic native source ownership`,()=>{
  const rebuilt=builder.build(phase);let reassigned=0;for(let f=0;f<4;f++){assert.deepEqual(owners[f],rebuilt.frames[f].owner.map((k,p)=>data.frames[f].S[p]?k:-1));reassigned+=rebuilt.frames[f].reassigned}return{reassignedFringeTexels:reassigned};
 });
}
check('the actual loader keeps native removal masks, compact fragments and a native627 subtraction canvas',()=>{
 const filename=path.join(__dirname,'verify-game.cjs'),support=fs.readFileSync(filename,'utf8').split('const game = createGame();')[0],loader=new Module(filename,module);loader.filename=filename;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',filename);const g=loader.exports.createGame(),api=g.api;
 const mask=api.loadBossAsset('assets/bosses/weakpoint-atlases/bloodstar-phase2-tentacle1-remove-mask-v4.png',true),fragment=api.loadBossAsset('assets/bosses/weakpoint-atlases/bloodstar-phase2-tentacle1-fragment-v4.png',true);assert.equal(mask.ready,true);assert.equal(fragment.ready,true);assert.equal(mask.naturalWidth,1254);assert.equal(mask.naturalHeight,1254);assert.equal(fragment.naturalWidth,448);assert.equal(fragment.naturalHeight,448);assert.equal(api.bloodstarScratch.width,627);assert.equal(api.bloodstarScratch.height,627);return{mask:[1254,1254],fragment:[448,448],subtractionCell:[627,627]};
});
const failed=results.filter(r=>!r.passed).length;fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts/bloodstar-parts-v182-verification.json'),JSON.stringify({sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'game.js'))).digest('hex'),passed:results.length-failed,failed,results,limits:'Native PNG ownership and simulated loader dimensions; staged browser review must assess final visual integration and motion.'},null,2)+'\n');console.log(`${results.length-failed} Bloodstar v182 groups passed, ${failed} failed`);if(failed)process.exitCode=1;
