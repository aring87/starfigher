#!/usr/bin/env node
'use strict';
// Native pure model checks. No browser/player data or production source is edited.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Model=require('../core-exposure.js');
fs.mkdirSync(path.join(__dirname,'../artifacts'),{recursive:true});
const results=[];
function check(name,work){try{const details=work();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
const close=(actual,wanted,epsilon=1e-8)=>assert.ok(Math.abs(actual-wanted)<=epsilon,`${actual} != ${wanted}`);
const enemy=()=>({kind:'boss',type:4,phase:1,epic:false,intro:0,phaseTransition:0,hidden:false,ritual:null,weakOpen:false,lab:true,precisionExposure:true});
const node=()=>({hp:50,max:50,destroyed:false});
function harness(){const e=enemy(),nodes=[node(),node(),node()],m=Model.create({enabled:e=>e.lab&&e.precisionExposure});return{e,nodes,m,hit:(n=0,shot={charge:0})=>m.registerHit(e,nodes[n],shot),step:dt=>m.update(e,nodes,dt),view:(n=0)=>m.view(e,nodes[n])}}
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value)}return value}

check('the UMD exports match in a browser and Node and default to no prototype',()=>{
 const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../core-exposure.js'),'utf8'),sandbox);
 assert.equal(typeof sandbox.window.StarfighterCoreExposure.create,'function');assert.ok(Object.isFrozen(Model));assert.ok(Object.isFrozen(Model.policy));
 const e=enemy(),n=node(),m=Model.create();assert.equal(m.registerHit(e,n,{}).accepted,false);assert.equal(m.update(e,[n],1).updated,false);assert.equal(m.view(e,n).state,'sealed');
});
check('four spaced quick shots prime just one core with a tell before local exposure',()=>{
 const h=harness();for(let i=0;i<4;i++){if(i)h.step(.12);const result=h.hit();assert.equal(result.accepted,true);assert.equal(result.primed,i===3);close(result.stress,(i+1)/4)}
 assert.equal(h.view().state,'opening');assert.equal(h.view().open,false);assert.equal(h.view(1).stress,0);close(h.view().telegraph,0);
 h.step(.16);close(h.view().telegraph,.5);assert.equal(h.view().open,false);const result=h.step(.16);assert.equal(result.opened,1);assert.equal(h.view().open,true);close(h.view().remaining,1.8);assert.equal(h.view(1).open,false);
});
check('charge rewards are bounded by authored charge and ignore huge damage, criticals and gear',()=>{
 for(const [charge,pips]of[[0,1],[.239,1],[.24,2],[.599,2],[.6,3],[.899,3],[.9,4],[1,4],[10,4]]){const h=harness();const result=h.hit(0,{charge,d:1e20,critical:true,pierce:50});close(result.stress,pips/4);assert.equal(result.primed,pips===4)}
 for(const flags of[{pod:true,charge:1},{missile:true,charge:1}]){const h=harness();close(h.hit(0,flags).stress,.25);assert.equal(h.view().open,false)}
});
check('same-packet pellets and the same projectile cannot farm stress across frames or recovery',()=>{
 const h=harness(),shot={charge:0};assert.equal(h.hit(0,shot).accepted,true);const gated=h.hit(0,{});assert.equal(gated.reason,'hit-gate');close(gated.stress,.25);h.step(.119);assert.equal(h.hit(0,{}).accepted,false);h.step(.001);const repeated=h.hit(0,shot);assert.equal(repeated.reason,'same-projectile');close(repeated.stress,.25);assert.equal(h.hit(0,{}).accepted,true);close(h.view().stress,.5);
 h.step(.12);h.hit(0,{charge:1});h.step(Model.policy.telegraph+Model.policy.exposure+Model.policy.cooldown);assert.equal(h.view().state,'sealed');assert.equal(h.hit(0,shot).reason,'same-projectile');
});
check('a full charged fighter hit primes after a close-range weak Force packet in the same gate',()=>{
 const h=harness(),force={pod:true,charge:false,d:999},charged={charge:1,d:1};assert.equal(h.hit(0,force).accepted,true);h.step(.06);const result=h.hit(0,charged);assert.equal(result.accepted,true);assert.equal(result.primed,true);close(result.stress,1);assert.equal(h.view().state,'opening');
 h.step(.319);assert.equal(h.view().open,false);h.step(.001);assert.equal(h.view().open,true);close(h.view().remaining,1.8);
});
check('reverse packet order cannot add stress or restart the charged-hit opening tell',()=>{
 const h=harness(),charged={charge:1};assert.equal(h.hit(0,charged).primed,true);h.step(.06);const force=h.hit(0,{pod:true,charge:1});assert.equal(force.accepted,false);assert.equal(force.reason,'opening');close(force.stress,1);h.step(.259);assert.equal(h.view().open,false);h.step(.001);assert.equal(h.view().open,true);close(h.view().remaining,1.8);
});
check('same-gate upgrades add only the strongest difference and cannot slide the next hit deadline',()=>{
 const h=harness(),ignoredPellet={charge:0};h.hit(0,{pod:true});h.step(.06);close(h.hit(0,{charge:.24}).stress,.5);assert.equal(h.hit(0,ignoredPellet).accepted,false);h.step(.059);assert.equal(h.hit(0,{charge:0}).accepted,false);close(h.view().stress,.5);h.step(.001);assert.equal(h.hit(0,ignoredPellet).reason,'same-projectile');close(h.hit(0,{charge:0}).stress,.75);
 const upgrades=harness();close(upgrades.hit(0,{charge:.24}).stress,.5);close(upgrades.hit(0,{charge:.6}).stress,.75);assert.equal(upgrades.view().state,'pressured');close(upgrades.hit(0,{charge:.9}).stress,1);assert.equal(upgrades.view().state,'opening');
});
check('strongest-shot upgrades and opening endpoints agree at 30, 60 and 120 updates per second',()=>{
 const samples=[];for(const rate of[30,60,120]){const h=harness();h.hit(0,{pod:true});for(let i=0;i<rate;i++){h.step(1/rate);if(i+1===rate/10){const result=h.hit(0,{charge:1});assert.equal(result.primed,true)}}const state=h.view();assert.equal(state.open,true);close(state.remaining,1.22);samples.push(state.remaining)}close(samples[0],samples[1]);close(samples[1],samples[2]);return{rates:[30,60,120],samples};
});
check('Bits, contact, Delta and invalid inputs cannot prime a precision breach',()=>{
 for(const shot of[{bit:true},{contact:true},{forceContact:true},{delta:true},{source:'delta'},{source:'force-contact'},null,[],3,'charge']){const h=harness();assert.equal(h.hit(0,shot).accepted,false);assert.equal(h.view().stress,0)}
});
check('ordinary global exposure blocks extra stress without canceling an already primed local window',()=>{
 const h=harness();h.hit(0,{charge:1});h.e.weakOpen=true;assert.equal(h.hit(1,{charge:1}).reason,'already-open');h.step(.32);assert.equal(h.view().open,true);h.step(.5);h.e.weakOpen=false;assert.equal(h.view().open,true);close(h.view().remaining,1.3);assert.equal(h.view(1).open,false);
});
check('recovery prevents immediate repeat breaches and permits a new projectile after cooldown',()=>{
 const h=harness();h.hit(0,{charge:1});h.step(.32);h.step(1.8);assert.equal(h.view().state,'cooldown');assert.equal(h.view().open,false);assert.equal(h.hit(0,{charge:1}).reason,'cooldown');h.step(.749);assert.equal(h.hit(0,{charge:1}).accepted,false);h.step(.001);assert.equal(h.view().state,'sealed');assert.equal(h.hit(0,{charge:1}).primed,true);
});
check('partial stress holds briefly then decays analytically rather than by draw frequency',()=>{
 const values=[];for(const rate of[30,60,120]){const h=harness();h.hit();for(let i=0;i<rate*2;i++)h.step(1/rate);values.push(h.view().stress);close(h.view().stress,0)}
 const h=harness();h.hit(0,{charge:.6});h.step(1.2);close(h.view().stress,.75);h.step(.4);close(h.view().stress,.6);h.step(1.6);close(h.view().stress,0);return{rates:[30,60,120],values};
});
check('tell, exposure and cooldown endpoints agree at 30, 60 and 120 updates per second',()=>{
 for(const rate of[30,60,120]){const h=harness();h.hit(0,{charge:1});let openings=0,closings=0;for(let i=0;i<rate*3;i++){const result=h.step(1/rate);openings+=result.opened;closings+=result.closed;const time=(i+1)/rate;if(time<.32-1e-9)assert.equal(h.view().state,'opening');else if(time<2.12-1e-9)assert.equal(h.view().state,'exposed');else if(time<2.87-1e-9)assert.equal(h.view().state,'cooldown');else assert.equal(h.view().state,'sealed')}assert.equal(openings,1);assert.equal(closings,1)}
 const h=harness();h.hit(0,{charge:1});const result=h.step(10);assert.equal(result.opened,1);assert.equal(result.closed,1);assert.equal(h.view().state,'sealed');
});
check('invalid time and repeated read-only views never advance or reset a breach',()=>{
 const h=harness();h.hit(0,{charge:1});const before=h.view();for(const dt of[0,-1,NaN,Infinity,'1',null])assert.equal(h.step(dt).updated,false);for(let i=0;i<100;i++)assert.deepEqual(h.view(),before);h.step(.32);const open=h.view();assert.ok(Object.isFrozen(open));assert.throws(()=>{open.remaining=100});assert.deepEqual(h.view(),open);
});
check('disabled callbacks freeze state so Art Inspector cannot consume or erase a live local window',()=>{
 const h=harness();h.hit(0,{charge:1});h.step(.32);const open=h.view();h.e.precisionExposure=false;assert.equal(h.view().open,false);assert.equal(h.step(5).updated,false);assert.equal(h.hit().accepted,false);h.e.precisionExposure=true;assert.deepEqual(h.view(),open);h.step(.1);close(h.view().remaining,1.7);
 const throwing=Model.create({enabled(){throw new Error('UI unavailable')}});assert.equal(throwing.update(h.e,h.nodes,.1).updated,false);assert.equal(throwing.registerHit(h.e,h.nodes[0],{}).accepted,false);
});
check('protected states erase pending breach only on simulation update and block precision hits',()=>{
 for(const protectedValue of[{intro:1},{phaseTransition:.5},{hidden:true},{ritual:{}}]){const h=harness();h.hit(0,{charge:1});Object.assign(h.e,protectedValue);assert.equal(h.hit().reason,'protected');assert.equal(h.view().open,false);h.step(.1);Object.assign(h.e,{intro:0,phaseTransition:0,hidden:false,ritual:null});assert.equal(h.view().state,'sealed');assert.equal(h.view().stress,0)}
});
check('unsupported families, phases and dead cores cannot receive or display a breach',()=>{
 for(const patch of[{kind:'mini'},{type:0},{type:9},{epic:true},{phase:0},{phase:3},{lab:false}]){const h=harness();Object.assign(h.e,patch);assert.equal(h.hit(0,{charge:1}).accepted,false);assert.equal(h.step(.32).updated,false);assert.equal(h.view().open,false)}
 const h=harness();h.hit(0,{charge:1});h.step(.32);h.nodes[0].destroyed=true;assert.equal(h.view().state,'destroyed');assert.equal(h.view().open,false);h.step(1);assert.equal(h.hit().accepted,false);
});
check('phase and node replacement cannot inherit an old local opening, but other cores stay independent',()=>{
 const h=harness();h.hit(0,{charge:1});h.step(.32);assert.equal(h.view().open,true);h.e.phase=2;assert.equal(h.view().open,false);h.step(.01);assert.equal(h.view().stress,0);assert.equal(h.hit(1,{charge:1}).primed,true);h.step(.32);assert.equal(h.view(1).open,true);assert.equal(h.view().open,false);h.nodes[1]=node();assert.equal(h.view(1).open,false);h.m.reset(h.e);assert.equal(h.view().stress,0);
});
check('frozen encounter, cores and projectiles retain health, geometry, flags and serialized data',()=>{
 const e=freeze(enemy()),nodes=freeze([node(),node()]),shot=freeze({charge:1,d:800,r:17,vx:490,pierce:0}),before=JSON.stringify({e,nodes,shot}),m=Model.create({enabled:()=>true});assert.equal(m.registerHit(e,nodes[0],shot).primed,true);m.update(e,nodes,.32);assert.equal(m.view(e,nodes[0]).open,true);m.update(e,nodes,3);assert.equal(JSON.stringify({e,nodes,shot}),before);
});

const passed=results.filter(result=>result.passed).length,failed=results.length-passed;
const report={passed,failed,policy:Model.policy,results,limits:'Pure transient Iron Bloom Dev Lab model. No health, source art, real browser, controller feel or human balance validation.'};
fs.writeFileSync(path.join(__dirname,'../artifacts/core-exposure-v178-model-verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(`${passed} core-exposure model checks passed, ${failed} failed`);if(failed)process.exitCode=1;
