#!/usr/bin/env node
'use strict';
// Pure heat budgets plus native, disposable pilots. No real saves or GPU/audio
// appeal are inspected here; a private browser review covers presentation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),source=fs.readFileSync(path.join(root,'game.js'),'utf8'),Model=require('../beam-weapon.js'),results=[];
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
let support=fs.readFileSync(file,'utf8').split('const game = createGame();')[0];
support=support.replace('globalThis.__gameTest = {',`globalThis.__gameTest = {
  startWeaponLab,beamWeaponEquipped,weaponStudyActive,weaponRangeActive,updateWeaponRange,beamStatConfig,resolveBeamTarget,updateBeamWeapon,applyBeamDamage,drawBeamWeapon,stopBeamWeapon,clearInput,
  get weaponStudy(){return weaponStudy},get prototypeWeapons(){return prototypeWeapons},get variants(){return gunVariants},
  beamPadFire(value){padFrame={...emptyPadFrame(),fire:value}},
  beamGuardians(value){epicHeavies=value},
  beamFixture(keepBoss=false){
   if(!keepBoss)boss=miniBoss=null;
   enemies=[];shots=[];enemyShots=[];stageHazards=[];epicHeavies=[];pickups=[];particles=[];debris=[];bossFragments=[];
   spawn=stageHazardClock=999;stageIntro=0;stageApexIntro=stagePostEliteClock=-1;victoryDelay=null;state='playing';
   player.x=100;player.y=270;player.inv=999;player.pod.owned=false;player.laserLevel=player.missileLevel=player.bits=0;
   keys.clear();mouse.firing=false;padFrame=emptyPadFrame();weaponStudy.model.reset();stopBeamWeapon();return boss||miniBoss;
  },
  beamPresentation(value){Object.assign(settings,value)},
`);
const loader=new Module(file,module);loader.filename=file;loader.paths=Module._nodeModulePaths(__dirname);loader._compile(support+'\nmodule.exports={createGame};',file);
const createGame=loader.exports.createGame,plain=v=>JSON.parse(JSON.stringify(v)),near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL '+name+'\n'+e.stack)}}
function boot(mode='beam',target='boss:0'){const g=createGame({ruleset:'streamlined-v1'});assert.equal(g.api.startWeaponLab(mode,target),true);g.api.beamFixture();return g}
function target(x=400,y=270,hp=20){return{x,y,r:14,hp,maxHp:hp,speed:0,phase:0,cool:999,type:'drone',c:'#55ffff',stageStyle:'drift'}}
function hold(a,seconds,hz=120){for(let n=0;n<Math.round(seconds*hz);n++)a.updateBeamWeapon(1/hz,true)}

check('pure heat/pulse budgets agree at 30, 60 and 120 Hz, including the ramped 44.8-damage burst and forced recovery',()=>{
 const rows=[];for(const hz of[30,60,120]){const m=Model.create(),key={},totals={seconds:0,damage:0,pulses:0,overheats:0};for(let n=0;n<12*hz;n++){const r=m.advance(1/hz,{held:true,target:key});totals.seconds+=r.seconds;totals.damage+=r.damage;totals.pulses+=r.pulses;totals.overheats+=Number(r.overheated)}near(totals.seconds,7.2);assert.equal(totals.pulses,72);assert.equal(totals.overheats,3);near(totals.damage,134.4);rows.push({hz,damage:totals.damage,...plain(m.view())})}near(rows[0].damage/12,11.2);return rows;
});
check('misses, target swaps, release, disabled contexts and long gaps cannot bank damage credit',()=>{
 const m=Model.create(),a={},b={};near(m.advance(.05,{held:true,target:a}).pulses,0);assert.equal(m.advance(.05,{held:true,target:b}).pulses,0);m.advance(.05,{held:false});assert.equal(m.advance(.05,{held:true,target:b}).pulses,0);const h=m.view().heat;m.advance(3,{held:true,target:b});near(m.view().heat,h);assert.equal(m.advance(.05,{held:true,target:b}).pulses,0);m.advance(.05,{enabled:false});assert.equal(m.advance(.05,{held:true,target:b}).pulses,0);m.reset();for(let n=0;n<20;n++)m.advance(.05,{held:true,target:null});assert.equal(m.advance(.05,{held:true,target:b}).pulses,0);return{creditInterval:Model.policy.pulse};
});
check('cooling is bounded and charge speed changes recovery rather than beam damage',()=>{
 for(const hz of[30,60,120]){const m=Model.create();for(let n=0;n<Math.round(2.4*hz);n++)m.advance(1/hz,{held:true,target:null});assert.equal(m.view().locked,true);for(let n=0;n<Math.round(.8*hz);n++)m.advance(1/hz,{held:true,cooling:2});near(m.view().heat,0);assert.equal(m.view().locked,false)}const {api:a}=boot();const base=a.beamStatConfig();a.player.damage=1.1;a.player.critChance=.08;a.player.chargeSpeed=1.25;const improved=a.beamStatConfig();near(improved.beamDamagePerSecond,8*1.1*1.08);near(improved.beamCoolingSeconds,1.6/1.25);return{base,improved};
});
check('ray intersections handle nearest surfaces, muzzle overlap, finite range and invalid geometry',()=>{
 const ray=Object.freeze({x:100,y:200,range:560,width:3}),circle=Object.freeze({x:300,y:200,r:10});near(Model.circleEntry(ray,circle),187);assert.equal(Model.circleEntry(ray,{x:700,y:200,r:10}),null);assert.equal(Model.circleEntry(ray,{x:50,y:200,r:10}),null);assert.equal(Model.circleEntry(ray,{x:105,y:200,r:10}),0);assert.equal(Model.circleEntry(ray,{x:300,y:240,r:10}),null);assert.equal(Model.circleEntry(ray,{x:NaN,y:200,r:10}),null);assert.ok(Object.isFrozen(ray)&&Object.isFrozen(circle));
});
check('the real bench uses a neutral kit and never changes equipped gear, profiles or checkpoint data',()=>{
 const g=createGame({ruleset:'streamlined-v1'}),a=g.api;const item=a.normalizeGearItem({id:'beam-save-proof',slot:'weapon',tier:2,power:125,alignment:'VANGUARD',gunVariant:'siege',stats:{damagePct:5,chargePct:5},name:'Kept weapon'});a.garage.inventory.push(item);a.garage.equipped.weapon=item.id;const before=JSON.stringify(a.profile),garage=JSON.stringify(a.garage);assert.equal(a.startWeaponLab('beam','field:2'),true);assert.equal(a.player.damage,1);assert.equal(a.player.chargeDamage,1);assert.equal(a.player.weaponVariant,'beam');assert.equal(a.diagnosticBuild().equipment.length,0);assert.equal(!!a.saveRunCheckpoint('mission'),false);a.goMenu();assert.equal(JSON.stringify(a.profile),before);assert.equal(JSON.stringify(a.garage),garage);a.start('story');assert.equal(a.player.weaponVariant,'siege');assert.ok(a.player.damage>1);assert.equal(a.beamWeaponEquipped(),false);return{inventory:item.id};
});
check('nearest target receives the only damage budget, independent of enemy array order and with no kill-through',()=>{
 const {api:a}=boot(),far=target(500),nearEnemy=target(300),beyond=target(800);a.enemies.push(far,beyond,nearEnemy);hold(a,.1);near(nearEnemy.hp,19.15);near(far.hp,20);near(beyond.hp,20);near(a.weaponStudy.visual.endX,283);nearEnemy.hp=.1;hold(a,.1);assert.equal(nearEnemy.dead,true);near(far.hp,20);hold(a,.1);near(far.hp,19.15);
});
check('native animated targets receive the same sustained damage at 30, 60 and 120 Hz',()=>{
 const rows=[];for(const hz of[30,60,120]){const {api:a}=boot(),e={...target(400,270,100),type:'turret',r:17};a.enemies.push(e);a.keys.add('KeyZ');for(let n=0;n<Math.round(2.4*hz);n++)a.update(1/hz);near(e.hp,55.2);rows.push({hz,hp:e.hp,animationPhase:e.phase})}return rows;
});
check('comparison cannon keeps its charged burst and both real bench buttons use the chosen encounter',()=>{
 const g=createGame({ruleset:'streamlined-v1'}),a=g.api;g.find('#weapon-lab-target').value='mini:2';g.find('#weapon-lab-beam-btn').onclick();assert.equal(a.miniBoss.type,2);assert.equal(a.player.weaponVariant,'beam');assert.equal(a.weaponStudy.mode,'beam');g.find('#weapon-lab-cannon-btn').onclick();assert.equal(a.miniBoss.type,2);assert.equal(a.weaponStudy.mode,'cannon');assert.equal(a.player.weaponVariant,null);a.fire(1);const fighter=a.shots.filter(s=>!s.pod&&!s.missile&&!s.bit);assert.equal(fighter.length,1);near(fighter[0].d,8);const previous=a.player;assert.equal(a.startWeaponLab('beam','boss:99'),false);assert.equal(a.player,previous);
});
check('destructible debris occludes enemies, while a miss does not transfer stored time to a later target',()=>{
 const {api:a}=boot(),enemy=target(450),rock={type:'debris',x:280,y:270,r:20,hp:2,life:10,color:'#aabbcc'};a.enemies.push(enemy);a.stageHazards.push(rock);hold(a,.1);near(rock.hp,1.15);near(enemy.hp,20);a.player.y=100;hold(a,.05);a.player.y=270;hold(a,.05);near(rock.hp,1.15);hold(a,.05);near(rock.hp,.3);
});
check('Iris Scarab shell attenuates beam pulses and the exposed hull takes the full pulse',()=>{
 const {api:a}=boot(),scarab={...target(400,270,5),type:'turret',combatRole:'iris-scarab',roleState:{mode:'braced'}};
 a.enemies.push(scarab);hold(a,.1);near(5-scarab.hp,.85/4);
 const before=scarab.hp;a.stopBeamWeapon();scarab.roleState.mode='windup';hold(a,.1);near(before-scarab.hp,.85);
});
check('all 22 encounters and 38 phases retain native full-core and quarter-armor contracts',()=>{
 const g=boot(),a=g.api;let phases=0;
 for(const[family,count,total]of[['mini',10,1],['boss',10,2],['epic',2,4]])for(let index=0;index<count;index++){
  a.startWeaponLab('beam',family+':'+index);a.beamFixture(true);const e=a.boss||a.miniBoss;
  for(let phase=1;phase<=total;phase++){
   Object.assign(e,{phase:family==='mini'?undefined:phase,x:480,y:270,intro:0,phaseTransition:0,hidden:false,ritual:null,clock:3,hitFlash:0,weakOpen:true});const nodes=a.activeWeakNodes(e);for(const n of nodes){n.hp=n.max;n.destroyed=false;n.detached=false}e.hp=e.max;
   const point=a.worldWeakNode(e,nodes[0]);a.player.y=point.y;stop(a);const hit=a.resolveBeamTarget().hit;assert.ok(hit&&hit.zone==='core',family+index+' phase'+phase);const before=e.hp,nodeHp=hit.node.hp;a.player.weakDamage=1.2;hold(a,.1);near(before-e.hp,1.02);near(nodeHp-hit.node.hp,1.02);
   e.weakOpen=false;e.hitFlash=0;a.player.y=e.y;a.player.weakDamage=1;stop(a);const armorHp=e.hp;assert.equal(a.resolveBeamTarget().hit.zone,'armor');hold(a,.1);near(armorHp-e.hp,.2125);phases++;
  }
 }
 assert.equal(phases,38);return{encounters:22,phases};
 function stop(a){a.weaponStudy.model.reset();a.stopBeamWeapon()}
});
check('protected boss surfaces block the beam and do not expose a target behind them',()=>{
 const g=boot('beam','boss:4'),a=g.api;a.startWeaponLab('beam','boss:4');const e=a.beamFixture(true);Object.assign(e,{x:400,y:270,intro:2,phaseTransition:0,hidden:false,ritual:null,weakOpen:true});const enemy=target(550);a.enemies.push(enemy);const before=e.hp;assert.equal(a.resolveBeamTarget().hit.zone,'protected');hold(a,.3);near(e.hp,before);near(enemy.hp,20);e.intro=0;e.phaseTransition=1;hold(a,.1);near(e.hp,before);assert.ok(a.weaponStudy.model.view().heat>0);
});
check('hidden rituals route only to the live active guardian and finish its ritual once',()=>{
 const {api:a}=boot();a.startWeaponLab('beam','epic:0');const e=a.beamFixture(true);Object.assign(e,{hidden:true,intro:0,phaseTransition:0,ritual:{result:null,timer:10,finishing:0}});const inactive={...target(250),active:false,color:'#ff55ff'},active={...target(450,270,.5),active:true,color:'#ff55ff'};a.beamGuardians([inactive,active]);assert.equal(a.resolveBeamTarget().hit.target,active);hold(a,.1);assert.equal(active.dead,true);assert.equal(e.ritual.result,true);near(inactive.hp,20);assert.equal(a.resolveBeamTarget().hit,null);
});
check('actual keyboard, mouse and simulated-pad holds fire without a charged release packet',()=>{
 for(const input of['keyboard','mouse','pad']){const g=boot(),a=g.api,e=target();a.enemies.push(e);if(input==='keyboard')a.keys.add('KeyZ');if(input==='mouse')a.mouse.firing=true;if(input==='pad')a.beamPadFire(true);for(let n=0;n<12;n++)a.update(1/120);assert.ok(e.hp<20,input);assert.equal(a.player.charge,0);assert.equal(a.shots.length,0);a.clearInput();const hp=e.hp;a.releaseCharge();for(let n=0;n<12;n++)a.update(1/120);near(e.hp,hp);assert.equal(a.shots.length,0);assert.equal(a.weaponStudy.visual,null)}return{inputs:['keyboard','mouse','simulated pad']};
});
check('pause, focus loss, Inspector and leaving the lab stop emission and cannot enable a Story beam',()=>{
 const g=boot('beam','boss:0'),a=g.api,e=target();a.enemies.push(e);a.keys.add('KeyZ');for(let n=0;n<24;n++)a.update(1/120);a.pause();const heat=a.weaponStudy.model.view().heat,hp=e.hp;for(let n=0;n<20;n++)a.loop(1000+n*16);near(a.weaponStudy.model.view().heat,heat);near(e.hp,hp);assert.equal(a.weaponStudy.visual,null);a.pause();for(let n=0;n<12;n++)a.update(1/120);near(e.hp,hp);a.goMenu();assert.equal(a.weaponStudy,null);a.start('story');a.player.weaponVariant='beam';assert.equal(a.beamWeaponEquipped(),false);a.fire(1);assert.ok(a.shots.some(s=>s.charge===1));g.sandbox.STARFIGHTER_TRAINING_SANDBOX=true;assert.equal(a.startWeaponLab('beam'),false);
 for(const reason of['blur','hidden','inspector']){
  const context=boot('beam','boss:4'),api=context.api;
  if(reason==='inspector'){api.startWeaponLab('beam','boss:4');api.beamFixture(true)}
  api.sfx.setMuted(false);api.keys.add('KeyZ');hold(api,.2);
  assert.ok(api.weaponStudy.visual,reason+' starts visibly');assert.ok(api.sfx.beamNodes,reason+' starts a sound node');
  const priorHeat=api.weaponStudy.model.view().heat;
  if(reason==='blur')context.sandbox.dispatchEvent({type:'blur'});
  if(reason==='hidden'){context.document.hidden=true;context.document.dispatchEvent({type:'visibilitychange'})}
  if(reason==='inspector')api.openArtInspection();
  assert.equal(api.weaponStudy.visual,null,reason+' clears emission');assert.equal(api.sfx.beamNodes,null,reason+' stops sound');assert.equal(api.keys.size,0);
  if(reason==='inspector'){assert.equal(api.state,'art');api.advanceArtInspection(.3);api.closeArtInspection()}
  else{assert.equal(api.state,'paused');context.document.hidden=false;context.sandbox.dispatchEvent({type:'focus'});api.pause()}
  near(api.weaponStudy.model.view().heat,priorHeat);assert.equal(api.state,'playing');api.updateBeamWeapon(1/120,false);assert.equal(api.weaponStudy.visual,null);assert.equal(api.sfx.beamNodes,null);
 }
});
check('beam drawing is narrow, clipped to impact, deterministic and isolated from canvas/model state',()=>{
 const {api:a}=boot(),e=target();a.enemies.push(e);a.keys.add('KeyZ');hold(a,.15);const ctx=a.drawingContext;ctx.globalAlpha=.7;ctx.strokeStyle='#123456';ctx.trace=[];const state=plain(a.weaponStudy.model.view()),visual=plain(a.weaponStudy.visual.ray),alpha=ctx.globalAlpha,stroke=ctx.strokeStyle;for(const reduced of[false,true]){a.beamPresentation({reducedMotion:reduced});a.drawBeamWeapon()}assert.deepEqual(plain(a.weaponStudy.model.view()),state);assert.deepEqual(plain(a.weaponStudy.visual.ray),visual);assert.equal(ctx.globalAlpha,alpha);assert.equal(ctx.strokeStyle,stroke);assert.ok(ctx.trace.some(row=>row.op==='lineTo'&&row.args[0]<=a.weaponStudy.visual.endX));assert.equal(ctx.trace.some(row=>row.op==='arc'),false);
});
check('beam diagnostics use a distinct damage source and neutral diagnostic build rather than fake gear',()=>{
 const {api:a}=boot();a.diagnostics.setEnabled(true);a.diagnostics.captureBuild('encounter');const e=target();a.enemies.push(e);a.keys.add('KeyZ');for(let n=0;n<24;n++)a.update(1/120);const data=JSON.parse(a.diagnostics.exportText()).sessions.at(-1).combat;assert.ok(data.sources.some(s=>s.source==='beam'&&s.damage>0));const build=data.builds.find(b=>b.arsenal?.weaponVariant==='beam');assert.ok(build);assert.equal(build.diagnostic,true);assert.equal(build.equipment.length,0);near(build.effective.beamDamagePerSecond,8);near(build.effective.beamPeakDamagePerSecond,24);near(build.effective.beamCoolingSeconds,1.6);assert.equal(data.sources.some(s=>s.source==='charge'),false);
});
check('prototype registration leaves all permanent drop identities and legacy fallback code unchanged',()=>{
 const before=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/core-feedback-v177-game.js.gz'))).toString('utf8');const span=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a))).replace(/\r\n/g,'\n');for(const[a,b]of[['  const gunVariants=','  const gearTraits='],['  function normalizeGearItem(','  function gearColor(']])assert.equal(span(source,a,b),span(before,a,b));const {api:a}=boot();assert.equal(a.variants.length,5);for(let n=0;n<300;n++){const item=a.generateGear(n%5);assert.notEqual(item.gunVariant,'beam')}return{gearSamples:300,dropIntrinsics:5};
});
check('power grows only with uninterrupted same-target contact and heat still rises while missing',()=>{
 const m=Model.create(),a={},b={},pulses=[];for(let i=0;i<24;i++)pulses.push(m.advance(.1,{held:true,target:a}).damage);
 near(pulses[0],.85);near(pulses[15],2.35);near(pulses[16],2.4);near(pulses.reduce((x,y)=>x+y,0),44.8);assert.equal(m.view().locked,true);
 for(let i=0;i<15;i++)assert.equal(m.advance(.1,{held:true,target:a}).damage,0);assert.equal(m.view().locked,true);m.advance(.1,{held:true,target:a});assert.equal(m.view().locked,false);near(m.advance(.1,{held:true,target:a}).damage,.85);
 near(m.advance(.1,{held:true,target:b}).damage,.85);const heat=m.view().heat;m.advance(.1,{held:true,target:null});assert.ok(m.view().heat>heat);near(m.view().intensity,0);near(m.advance(.1,{held:true,target:b}).damage,.85);m.stop();near(m.view().intensity,0);
});
check('default quiet range offers one harmless target, no waves/hazards/support fire, and a delayed single replacement',()=>{
 for(const mode of['beam','cannon']){
  const g=createGame(),a=g.api,before=JSON.stringify(a.profile);g.find('#weapon-lab-target').value='range:0';assert.equal(a.startWeaponLab(mode),true);assert.equal(a.weaponRangeActive(),true);assert.equal(a.enemies.length,1);assert.equal(a.enemies[0].hp,100);assert.equal(a.player.pod.owned,false);a.player.x=300;
  for(let i=0;i<600;i++){a.update(.1);assert.equal(a.enemies.filter(e=>!e.dead).length,1);assert.equal(a.enemyShots.length,0);assert.equal(a.stageHazards.length,0);assert.equal(a.boss,null);assert.equal(a.miniBoss,null)}
  const first=a.enemies[0];first.hp=0;a.update(.1);assert.equal(a.enemies.length,0);for(let i=0;i<10;i++)a.update(.1);assert.equal(a.enemies.length,0);for(let i=0;i<6;i++)a.update(.1);assert.equal(a.enemies.length,1);assert.notEqual(a.enemies[0],first);near(a.enemies[0].hp,100);assert.equal(a.pickups.length,0);a.goMenu();assert.equal(JSON.stringify(a.profile),before);
 }return{seconds:60,modes:['beam','cannon'],maxTargets:1};
});
const passed=results.filter(r=>r.passed).length,failed=results.length-passed;
fs.writeFileSync(path.join(root,'artifacts/beam-weapon-v183-verification.json'),JSON.stringify({sourceHash:crypto.createHash('sha256').update(source).digest('hex'),modelHash:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'beam-weapon.js'))).digest('hex'),passed,failed,results,limits:'Native disposable VM pilots and pure model/canvas traces; not human weapon feel, GPU appearance, physical controller, listening quality or natural campaign balance.'},null,2)+'\n');console.log(`${passed} beam weapon groups passed, ${failed} failed`);if(failed)process.exitCode=1;
