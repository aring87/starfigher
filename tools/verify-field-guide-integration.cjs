#!/usr/bin/env node
'use strict';
// Exercise the encyclopedia through the game's actual pause/input/resource
// paths. Uses the existing isolated harness; never reads real player saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const file=path.join(__dirname,'verify-game.cjs');let support=fs.readFileSync(file,'utf8');
support=support.slice(0,support.indexOf('\ntest(')).replace('globalThis.__gameTest = {','globalThis.__gameTest = {pollController,applyControlBindings,menuBack,controllerMenuRoot,get controlBindings(){return controlBindings},');
const fixtureModule=new Module(file,module);fixtureModule.filename=file;fixtureModule.paths=Module._nodeModulePaths(__dirname);fixtureModule._compile(support+'\nmodule.exports={createGame};',file);
const{createGame}=fixtureModule.exports;let passed=0;
function test(name,work){work();passed++;console.log('PASS '+name)}
function walk(root){return[root,...root.children.flatMap(walk)]}
function press(game,code){game.sandbox.dispatchEvent({type:'keydown',code,repeat:false,target:game.document.body})}
function buildSnapshot(api){return JSON.stringify({hp:api.player.hp,maxHp:api.player.maxHp,shield:api.player.shield,dose:api.player.dose,force:api.player.laserColor,forceLevel:api.player.laserLevel,gear:api.profile.garage,progress:api.profile.progress})}

test('actual guide opens from live play, clears held inputs and freezes combat resources',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api;a.start('story');a.collectCombatPickup({type:'crystal',color:'blue'});a.player.dose=73;
  press(g,'KeyD');assert.ok(a.keys.size);const before=buildSnapshot(a),shots=a.shots.length;
  a.openFieldGuide({query:'blue laser'});assert.equal(a.fieldGuide.isOpen,true);assert.equal(a.state,'paused');assert.equal(a.keys.size,0);assert.equal(a.controllerMenuRoot(),a.fieldGuide.element);assert.equal(buildSnapshot(a),before);assert.equal(a.shots.length,shots);
  a.fieldGuide.close();assert.equal(a.fieldGuide.isOpen,false);assert.equal(a.state,'paused');assert.equal(buildSnapshot(a),before);
});
test('keyboard gameplay shortcuts cannot activate Delta or resume through an open guide',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api;a.start('story');a.collectCombatPickup({type:'crystal',color:'red'});a.player.dose=100;a.openFieldGuide();
  const mode=a.player.pod.mode,shots=a.shots.length;
  for(const code of['KeyQ','KeyC','KeyP','Escape','Space'])press(g,code);
  assert.equal(a.state,'paused');assert.equal(a.player.dose,100);assert.equal(a.player.pod.mode,mode);assert.equal(a.shots.length,shots);assert.equal(a.keys.size,0);assert.equal(a.fieldGuide.isOpen,true);
  a.menuBack();assert.equal(a.fieldGuide.isOpen,false);assert.equal(a.state,'paused');
});
test('real key rebinding refreshes an open guide without changing the current choice',()=>{
  const g=createGame({ruleset:'streamlined-v1'}),a=g.api,B=g.sandbox.StarfighterBindings;a.start('story');a.openFieldGuide({query:'DOSE'});
  a.applyControlBindings(B.rebind(a.controlBindings,'keyboard','delta',0,'KeyK').bindings);
  const card=walk(a.fieldGuide.element).find(item=>item.dataset.guideEntry==='dose'),copy=card.children.find(item=>item.className==='sf-guide-summary');
  assert.match(copy.textContent,/press K to use it/);assert.equal(walk(a.fieldGuide.element).find(item=>item.id==='field-guide-search').value,'DOSE');assert.equal(a.state,'paused');
});
test('fixed controller Back closes encyclopedia without spending the Delta combat action',()=>{
  const pad={index:0,id:'Guide Test Standard Pad',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  const g=createGame({ruleset:'streamlined-v1',navigator:{getGamepads:()=>[pad]}}),a=g.api;a.start('story');a.player.dose=100;a.pollController();a.openFieldGuide();a.pollController();
  pad.buttons[1]={pressed:true,value:1};a.pollController();assert.equal(a.fieldGuide.isOpen,false);assert.equal(a.state,'paused');assert.equal(a.player.dose,100);
});
console.log(`${passed} field-guide integration checks passed.`);
