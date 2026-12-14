#!/usr/bin/env node
'use strict';
// Native formatter + actual training controller in disposable DOM/VM storage.
// Gameplay sources are captured before compilation to identify exact inputs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-training-integration.cjs');
const captured=Object.fromEntries(['game.js','training.js','flight-school-boot.js'].map(name=>[name,fs.readFileSync(path.join(root,name),'utf8')]));
const frozenFs={...fs,readFileSync(file,options){const name=path.relative(root,path.resolve(file)).replaceAll('\\','/');if(Object.hasOwn(captured,name)){return typeof options==='string'||options?.encoding?captured[name]:Buffer.from(captured[name])}return fs.readFileSync(file,options)}};
let support=fs.readFileSync(file,'utf8');support=support.slice(0,support.indexOf('\ntest('));
support=support.replace('beginTrainingPractice,setupTrainingLesson,updateTrainingScene,trainingTick,','beginTrainingPractice,setupTrainingLesson,updateTrainingScene,trainingTick,formatInputLesson,applyControlBindings,setInputDevice,get bindingConfig(){return controlBindings},');
const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(__dirname);const nativeRequire=mod.require.bind(mod);mod.require=name=>name==='node:fs'||name==='fs'?frozenFs:nativeRequire(name);mod._compile(support+'\nmodule.exports={createGame,installRealController};',file);
const{createGame,installRealController}=mod.exports;
const B=require('../input-bindings.js'),results=[],plain=v=>JSON.parse(JSON.stringify(v));
function config(){let c=B.normalize(B.defaults);for(const[action,key]of Object.entries({up:'Numpad8',left:'Numpad4',down:'Numpad2',right:'Numpad6',fire:'KeyK',precision:'KeyR',force:'KeyF',mount:'KeyG',delta:'KeyE',pause:'KeyO',tree:'KeyU'}))c=B.rebind(c,'keyboard',action,0,key).bindings;c=B.rebind(c,'keyboard','fire',1,'KeyJ').bindings;c=B.rebind(c,'keyboard','fire',2,'KeyH').bindings;c=B.rebind(c,'controller','fire',0,5).bindings;c=B.rebind(c,'controller','up',0,10).bindings;return c}
function boot(search='?course=intro&device=keyboard'){const initial=[['starfighterControls',JSON.stringify(config())],['starfighterProfileSlot1','REAL PILOT SENTINEL'],['starfighterMuted','true']],g=createGame({trainingBoot:true,trainingSearch:search,initialStorage:initial}),ui=installRealController(g);return{...g,ui,initial}}
function key(g,action){
  const found=g.ui.nodes().find(n=>n.tagName==='KBD'&&n.dataset.inputAction===action);
  assert.ok(found,'Visible radio control for '+action);
  return found.textContent;
}
function reach(g,id){
  const controller=g.api.trainingController;
  for(let i=0;i<160&&controller.active&&controller.lessonId!==id;i++)controller.tick(1);
  assert.equal(controller.lessonId,id);
}
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
check('the flight radio uses the current movement, firing, Force and Delta keys',()=>{
  const g=boot(),cfg=g.api.bindingConfig;
  assert.equal(key(g,'move'),['up','left','down','right'].map(a=>B.labelKey(cfg.keyboard[a][0])).join(' '));
  assert.equal(key(g,'precision'),'R');
  for(const [cue,action,expected] of [['fire','fire','K'],['mount','force','F'],['rear','mount','G'],['delta','delta','E']]){
    reach(g,cue);assert.equal(key(g,action),expected);
  }
});
check('rebinds and device switches update the active transmission in place',()=>{
  const g=boot();reach(g,'fire');const radio=g.ui.rootElement.querySelector('.first-flight-radio'),progress=radio.querySelector('progress').value;
  const before=JSON.stringify(g.api.profile),ship=g.api.player;
  g.api.applyControlBindings(B.rebind(g.api.bindingConfig,'keyboard','fire',0,'KeyL').bindings);
  assert.equal(key(g,'fire'),'L');
  g.api.setInputDevice('controller');assert.equal(key(g,'fire'),B.labelButton(g.api.bindingConfig.controller.fire[0]));
  g.api.setInputDevice('keyboard');assert.equal(key(g,'fire'),'L');
  assert.equal(g.ui.rootElement.querySelector('.first-flight-radio'),radio);assert.equal(radio.querySelector('progress').value,progress);
  assert.equal(g.api.player,ship);assert.equal(g.api.trainingController.lessonId,'fire');
  assert.equal(JSON.stringify(g.api.profile),before);assert.deepEqual(plain(Array.from(g.storage)),plain(g.initial));
});
check('the parent transfers the current device and full bindings to the private flight',()=>{
  const parent=createGame({ruleset:'streamlined-v1'});parent.api.applyControlBindings(config());parent.api.setInputDevice('controller');
  const before=JSON.stringify(parent.api.profile);parent.api.openFlightSchool(false,'intro');
  const params=new URL(parent.api.trainingFrame.src,'http://practice.test').searchParams;
  assert.equal(params.get('device'),'controller');assert.deepEqual(JSON.parse(params.get('controls')),plain(parent.api.bindingConfig));
  const child=createGame({trainingBoot:true,trainingSearch:'?'+params.toString(),initialStorage:[['starfighterProfileSlot1','ORIGINAL']]});
  const g={...child,ui:installRealController(child)};assert.equal(key(g,'move'),'Left stick');
  reach(g,'fire');assert.equal(key(g,'fire'),B.labelButton(parent.api.bindingConfig.controller.fire[0]));
  assert.equal(JSON.stringify(parent.api.profile),before);assert.equal(child.storage.get('starfighterProfileSlot1'),'ORIGINAL');
});
check('invalid device hints fall back to the current keyboard movement keys',()=>{
  for(const value of ['','unknown','CONTROLLER','controller%00','keyboard']){
    const g=boot('?course=intro&device='+value);
    assert.equal(key(g,'move'),['up','left','down','right'].map(a=>B.labelKey(g.api.bindingConfig.keyboard[a][0])).join(' '));
  }
});
check('optional targeted drills still list alternate keys, directions and gamepad bindings',()=>{
  for(const device of ['keyboard','controller']){
    const g=boot('?course=full&device='+device);
    const labels=device==='controller'?B.labelButton:B.labelKey,sep=device==='controller'?' or ':' / ';
    const binding=a=>g.api.bindingConfig[device][a].map(labels).join(sep);
    const row=a=>g.ui.nodes().find(node=>node.dataset?.inputAction===a).querySelector('kbd').textContent;
    for(const action of ['up','left','down','right','precision','pause'])assert.equal(row(action),binding(action));
    const select=g.ui.rootElement.querySelector('select');
    for(const index of [1,4,5,7]){select.value=String(index);select.change();assert.equal(row('fire'),binding('fire'))}
  }
});
const failed=results.filter(r=>!r.passed).length;fs.writeFileSync(path.join(root,'artifacts/intro-bindings-v159-verification.json'),JSON.stringify({sourceHashes:Object.fromEntries(Object.entries(captured).map(([k,v])=>[k,crypto.createHash('sha256').update(v).digest('hex')])),passed:results.length-failed,failed,results,limits:'Native formatter and real training-controller DOM in isolated VM storage; no physical gamepad or browser layout assertion.'},null,2)+'\n');console.log(`${results.length-failed} intro binding check groups passed, ${failed} failed`);if(failed)process.exitCode=1;
