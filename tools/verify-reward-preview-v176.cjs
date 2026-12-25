#!/usr/bin/env node
'use strict';
// Exercise real reward rendering and pure projections in disposable VM saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-streamlined-integration.cjs');
let support=fs.readFileSync(file,'utf8');support=support.slice(0,support.indexOf('\ncheck('));
const isolated=new Module(file,module);isolated.filename=file;isolated.paths=Module._nodeModulePaths(__dirname);isolated._compile(support+'\nmodule.exports={game,all,perk,desiredDraft,setPerks,service,enterReward};',file);
const{game,all,perk,desiredDraft,setPerks,service,enterReward}=isolated.exports,UI=require('../run-rewards-ui.js'),model=require('../run-progression.js'),results=[];
const plain=value=>JSON.parse(JSON.stringify(value)),text=node=>String(node.textContent||'')+(node.children||[]).map(text).join(' '),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const byClass=(node,name)=>all(node).find(child=>String(child.className||'').split(' ').includes(name));
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value)}return value}
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}
const state=g=>JSON.stringify({player:g.api.player,progress:g.api.progression,garage:g.api.garage,profile:g.api.profile,storage:[...g.storage]});

check('current fighter snapshot reads actual compiled values and excludes temporary Surge',()=>{
 const player=freeze({hp:2,maxHp:5,shield:3,dose:76.25,damage:1.125,podDamage:1.234,chargeSpeed:1.1,speed:280,weakDamage:1.14,critChance:.08,doseGain:1.05,lootSurge:4,lootSurgeStrength:.1}),before=JSON.stringify(player),snapshot=UI.buildSnapshot(player),main=Object.fromEntries(snapshot.main),details=Object.fromEntries(snapshot.details);
 assert.equal(main.Hull,'2 / 5');assert.equal(main.Shields,'3 / 4');assert.equal(main['Delta charge'],'76.25%');assert.equal(main['Fighter damage'],'×1.125');assert.equal(main['Force damage'],'×1.234');assert.equal(main['Full charge · base'],'1.14 s');assert.equal(details['Flight speed · base'],'280 px/s');assert.equal(details['Critical chance'],'8%');assert.equal(details['Delta charge gain'],'×1.05');assert.equal(JSON.stringify(player),before);assert.equal(UI.buildSnapshot(null),null);
});

check('all six unowned perks preview their native numerical effects without changing frozen inputs',()=>{
 const expected={precisionRelay:['weakBreakDose',0,6.3],coreSurge:['weakOverdrive',0,4],bitReclaimer:['bitDose',0,.42],secondChance:['secondChance',0,1],fieldNanites:['repairOnApex',0,1],deltaReserve:['surplusDose',2.1,5.25]},player=freeze({doseGain:1.05,bits:0,secondChanceReady:false}),perks=freeze([]),before=JSON.stringify({player,perks});
 for(const id of Object.keys(expected)){const preview=UI.perkPreview(perks,id,null,player),[key,prior,next]=expected[id];assert.equal(preview.replacementRequired,false);assert.equal(preview.rows.length,1);assert.equal(preview.rows[0].key,key);near(preview.rows[0].before,prior);near(preview.rows[0].after,next)}assert.equal(JSON.stringify({player,perks}),before);return{perks:6,gainMultiplier:1.05};
});

check('every full three-slot replacement shows all removed and gained effects from hypothetical native configs',()=>{
 const ids=model.catalogue.map(perk=>perk.id),scaled=new Set(['weakBreakDose','bitDose','surplusDose']),player=freeze({doseGain:1.05});let replacements=0,proposals=0;
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let k=j+1;k<ids.length;k++){
  const owned=freeze([ids[i],ids[j],ids[k]]),before=model.effectConfig(owned);
  for(const incoming of ids.filter(id=>!owned.includes(id))){const proposal=UI.perkPreview(owned,incoming,null,player);assert.equal(proposal.replacementRequired,true);assert.equal(proposal.rows.length,1,'Undecided replacement must not remove an arbitrary perk');proposals++;
   for(const outgoing of owned){const preview=UI.perkPreview(owned,incoming,outgoing,player),after=model.effectConfig(owned.map(id=>id===outgoing?incoming:id)),changed=Object.keys(before).filter(key=>before[key]!==after[key]);assert.equal(preview.replacementRequired,false);assert.deepEqual(preview.rows.map(row=>row.key).sort(),changed.sort());assert.equal(preview.rows.length,2);assert.ok(preview.rows.some(row=>row.after<row.before));assert.ok(preview.rows.some(row=>row.after>row.before));for(const row of preview.rows){const gain=scaled.has(row.key)?1.05:1;near(row.before,Number(before[row.key])*gain);near(row.after,Number(after[row.key])*gain)}replacements++}
  }
 }
 return{proposals,replacements};
});

check('recovery renders exact one-time and capped arrows beside current fighter stats',()=>{
 const g=game(),a=g.api;a.player.hp=2;a.player.maxHp=3;a.player.shield=3;a.player.dose=97;a.player.doseGain=1.5;a.presentTacticalRetrofit();
 assert.equal(a.state,'upgrade');assert.match(text(service(g,'repair')),/Hull 2 \/ 3 → 3 \/ 3/);assert.match(text(service(g,'shield')),/Shields 3 \/ 4 → 4 \/ 4/);assert.match(text(service(g,'dose')),/Delta charge 97% → 100%/);assert.ok(byClass(g.find('#upgrade-cards'),'reward-build-snapshot'));assert.match(text(g.find('#upgrade-cards')),/Go back to the Garage if you want to fit other parts/);
 const before=state(g);freeze(a.player);for(let n=0;n<5;n++)a.renderRunService();assert.equal(state(g),before);
});

check('full reserves retain disabled services and unchanged totals in every recovery preview',()=>{
 const g=game(),a=g.api;a.player.hp=a.player.maxHp;a.player.shield=4;a.player.dose=100;a.presentTacticalRetrofit();assert.equal(a.state,'upgrade');const before=state(g);a.renderRunService();for(const id of['repair','shield','dose'])assert.equal(service(g,id).disabled,true);assert.match(text(service(g,'repair')),new RegExp(`Hull ${a.player.hp} / ${a.player.maxHp} → ${a.player.hp} / ${a.player.maxHp}`));assert.match(text(service(g,'shield')),/Shields 4 \/ 4 → 4 \/ 4/);assert.match(text(service(g,'dose')),/Delta charge 100% → 100%/);assert.equal(state(g),before);
});

check('native offered cards include numeric effects and contextual inactive or next-apex conditions',()=>{
 for(const id of model.catalogue.map(perk=>perk.id)){
  const g=game(),a=g.api;a.player.bits=0;a.player.doseGain=1.05;const card=desiredDraft(g,id),preview=byClass(card,'run-effect-preview');assert.ok(preview,id);assert.match(text(preview),/→/);assert.ok(byClass(g.find('#skill-paths'),'reward-build-snapshot'));if(id==='bitReclaimer'){assert.match(text(card),/NEEDS A DEFENSE BIT/);assert.match(text(preview),/0% → 0.42%/)}if(id==='fieldNanites')assert.match(text(card),/does not repair hull now/);if(id==='secondChance')assert.match(text(card),/READY WHEN SELECTED/);if(id==='coreSurge')assert.match(text(preview),/stronger active Surge is kept/);
  const before=state(g);freeze(a.player);a.renderRunPerks();assert.equal(state(g),before);
 }
});

check('replacement inspection and cancellation preserve spent protection, rewards and saves',()=>{
 const g=game(),a=g.api;setPerks(g,['secondChance','precisionRelay','coreSurge']);a.player.secondChanceReady=false;desiredDraft(g,'deltaReserve');const before=state(g);freeze(a.player);perk(g,'deltaReserve').onclick();
 const choices=all(g.find('#skill-paths')).filter(node=>node.dataset.replacePerk);assert.equal(choices.length,3);for(const card of choices){const preview=byClass(card,'run-effect-preview'),rows=all(preview).filter(node=>node.dataset.effect);assert.equal(rows.length,2);assert.ok(rows.some(node=>String(node.className).includes('effect-loss')));assert.ok(rows.some(node=>String(node.className).includes('effect-gain')))}
 assert.match(text(choices.find(node=>node.dataset.replacePerk==='secondChance')),/USED THIS MISSION/);assert.equal(a.player.secondChanceReady,false);assert.equal(state(g),before);all(g.find('#skill-paths')).find(node=>node.dataset.cancelReplacement).onclick();assert.equal(state(g),before);assert.ok(perk(g,'deltaReserve'));return{replacementsInspected:3};
});

check('choosing recovery or a perk still applies only the genuine native reward once',()=>{
 const recovery=game(),a=recovery.api;a.player.hp=1;a.player.shield=0;a.player.dose=20;a.presentTacticalRetrofit();const button=service(recovery,'dose');button.onclick();assert.equal(a.player.dose,32);button.onclick();assert.equal(a.player.dose,32);
 const capped=game();capped.api.player.dose=97;capped.api.player.doseGain=1.5;capped.api.presentTacticalRetrofit();service(capped,'dose').onclick();assert.equal(capped.api.player.dose,100);
 const g=game(),b=g.api;b.player.hp=1;const card=desiredDraft(g,'fieldNanites');card.onclick();assert.equal(b.player.hp,1);assert.equal(b.progression.perks.includes('fieldNanites'),true);assert.equal(b.player.repairOnApex,1);
});

const passed=results.filter(row=>row.passed).length,failed=results.length-passed;
const report={sourceHashes:Object.fromEntries(['run-rewards-ui.js','run-rewards-ui.css','run-progression.js'].map(name=>[name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')])),passed,failed,results,limits:'Native reward rendering and private VM lifecycle; browser layout and physical-controller feel require separate review.'};
fs.writeFileSync(path.join(root,'artifacts/reward-preview-v176-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(`${passed} reward preview checks passed, ${failed} failed`);if(failed)process.exitCode=1;
