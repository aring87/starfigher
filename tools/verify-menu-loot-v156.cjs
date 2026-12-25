#!/usr/bin/env node
'use strict';
// Real pickup, Pause->Menu, banking and persistence paths in disposable pilots.
// Checkpoint fields deliberately stay at their existing stage boundary.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-game.cjs'),baseline=process.argv.includes('--baseline');
const sourceFile=baseline?'artifacts/session-v156-baseline-game.js':'game.js';
let support=fs.readFileSync(file,'utf8').split('\ntest(')[0];
support=support.replace("const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');",`const source = fs.readFileSync(path.join(root, ${JSON.stringify(sourceFile)}), 'utf8');`);
support=support.replace('globalThis.__gameTest = {','globalThis.__gameTest = {switchProfile,');
const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(__dirname);mod._compile(support+'\nmodule.exports={createGame};',file);
const{createGame}=mod.exports,plain=v=>JSON.parse(JSON.stringify(v)),results=[];
const boot=(initialStorage=[])=>{const g=createGame({ruleset:'streamlined-v1',initialStorage});g.api.start('story');return g};
// A different part for every number: all fifteen in grey, then in green.
function piece(a,n,tier=n<15?0:1){const part=a.garageParts.all[n%15];return a.garageParts.made(part.id,tier,tier?a.garageParts.roll(part.id,tier).extras:[])}
function held(a,part){return a.garage.parts.filter(x=>x.id===a.garageParts.codeOf(part)).length}
function pickup(g,gear){const a=g.api,before=a.runStats.gearCollected;a.pickups.push({type:'gear',gear,x:a.player.x+.1,y:a.player.y,r:13,spin:0});a.update(1/120);assert.equal(a.runStats.gearCollected,before+1,'Native collision must collect one part');assert.equal(held(a,gear),1)}

function leave(g){g.api.pause();assert.equal(g.api.state,'paused');g.find('#pause-menu-btn').onclick();assert.equal(g.api.state,'menu')}
function reload(g){return createGame({ruleset:'streamlined-v1',initialStorage:[...g.storage]})}
function check(name,fn){try{const details=fn();results.push({name,passed:true,details});console.log('PASS '+name)}catch(error){results.push({name,passed:false,error:error.stack});console.error('FAIL '+name+'\n'+error.stack)}}

check('a part collected through its native collision is saved at once, and kept after Pause to Menu and browser reload',()=>{
 const g=boot(),a=g.api,item=piece(a,0);const checkpoint=JSON.stringify(a.profile.checkpoint),life=plain(a.profile.lifetime);pickup(g,item);assert.equal(held(reload(g).api,item),1,'Saved before anything else happens');leave(g);
 assert.equal(held(a,item),1);assert.equal(JSON.stringify(a.profile.checkpoint),checkpoint);assert.deepEqual(plain(a.profile.lifetime),life);
 const b=reload(g).api;assert.equal(held(b,item),1);assert.equal(JSON.stringify(b.profile.checkpoint),checkpoint);return{hull:a.player.hp,checkpointAdvanced:false};
});
check('twenty pickup and checkpoint-resume cycles retain each part once without finalizing extra runs',()=>{
 let g=boot();const list=[];
 for(let pass=0;pass<20;pass++){const item=piece(g.api,pass);list.push(item);pickup(g,item);leave(g);g.api.goMenu();g=reload(g);assert.equal(g.api.garage.parts.length,list.length);for(const expected of list)assert.equal(held(g.api,expected),1);assert.equal(g.api.profile.lifetime.runs,0);g.api.loadGame();assert.equal(g.api.state,'playing')}
 return{cycles:20};
});
check('exactly the same part again becomes Alloy once, however often she leaves',()=>{
 const g=boot(),a=g.api,item=piece(a,3,2);pickup(g,item);assert.equal(a.garage.materials,0);pickup(g,item);assert.equal(a.garage.parts.length,1);assert.equal(a.garage.materials,4);leave(g);
 for(let repeat=0;repeat<5;repeat++)a.goMenu();assert.equal(a.garage.materials,4);const b=reload(g).api;assert.equal(b.garage.parts.length,1);assert.equal(b.garage.materials,4);return{alloy:4};
});
check('packed-away gear stays whole beside new parts and never blocks a new campaign',()=>{
 const g=boot(),a=g.api;for(let i=0;i<33;i++)a.garage.inventory.push(a.normalizeGearItem({id:'old-'+i,slot:'weapon',tier:0,power:100,name:'old-'+i,gunVariant:'siege',alignment:'AEGIS',source:'FIELD ASTERPRINT',stats:{damagePct:3},locked:true}));a.garage.equipped.weapon='old-0';a.saveProfile();const old=plain(a.garage.inventory);
 pickup(g,piece(a,4,4));leave(g);assert.deepEqual(plain(a.garage.inventory),old);a.start('story');assert.equal(a.state,'playing');assert.equal(a.player.damage,1);const b=reload(g).api;assert.deepEqual(plain(b.garage.inventory),old);assert.equal(b.garage.equipped.weapon,'old-0');assert.equal(b.garage.parts.length,1);return{keptItems:33};
});
check('DEV rewards never enter a pilot Garage',()=>{
 const g=boot(),a=g.api;a.saveProfile();const before=plain(a.garage),stored=g.storage.get('starfighterProfileSlot1');a.startBossLab(0);a.collectPart(piece(a,5,4));a.goMenu();assert.deepEqual(plain(a.garage),before);assert.equal(g.storage.get('starfighterProfileSlot1'),stored);
});
check('explicit campaign restart keeps found parts, resets the attempt and changes no lifetime totals',()=>{
 const g=boot(),a=g.api,item=piece(a,6);pickup(g,item);const life=plain(a.profile.lifetime);
 a.pause();
 const restart=g.find('#restart-btn'),pending=plain(a.runFinds),parts=plain(a.garage.parts);
 restart.onclick();
 assert.equal(a.state,'paused');assert.equal(restart.dataset.armed,'true');
 assert.deepEqual(plain(a.runFinds),pending);assert.deepEqual(plain(a.garage.parts),parts);
 restart.onclick();
 assert.equal(a.state,'playing');assert.equal(held(a,item),1);assert.equal(a.runFinds.length,0);assert.equal(a.runStats.gearCollected,0);assert.equal(a.wave,1);assert.equal(a.time,0);assert.deepEqual(plain(a.profile.lifetime),life);assert.equal(held(reload(g).api,item),1);return{restart:'native pause action',extraFinalizations:0};
});
check('pagehide keeps the part without advancing the checkpoint or resuming paused simulation',()=>{
 const g=boot(),a=g.api,item=piece(a,7);pickup(g,item);const checkpoint=JSON.stringify(a.profile.checkpoint),life=plain(a.profile.lifetime),clock=a.time;
 for(let repeat=0;repeat<10;repeat++){g.sandbox.dispatchEvent({type:'pagehide'});g.sandbox.dispatchEvent({type:'pageshow'});assert.equal(a.state,'paused');assert.equal(a.time,clock);assert.equal(held(a,item),1);assert.equal(a.garage.materials,0);assert.equal(JSON.stringify(a.profile.checkpoint),checkpoint);assert.deepEqual(plain(a.profile.lifetime),life)}
 const b=reload(g).api;assert.equal(held(b,item),1);assert.equal(JSON.stringify(b.profile.checkpoint),checkpoint);return{cycles:10};
});
check('pagehide and restart keep DEV rewards disposable',()=>{
 const g=boot(),a=g.api;a.saveProfile();const before=plain(a.garage),stored=g.storage.get('starfighterProfileSlot1');a.startBossLab(0);a.collectPart(piece(a,8,4));g.sandbox.dispatchEvent({type:'pagehide'});assert.deepEqual(plain(a.garage),before);g.sandbox.dispatchEvent({type:'pageshow'});g.find('#restart-btn').onclick();assert.deepEqual(plain(a.garage),before);assert.equal(g.storage.get('starfighterProfileSlot1'),stored);
});
check('a found part stays with its own pilot when another profile is selected',()=>{
 const g=boot(),a=g.api,item=piece(a,9);pickup(g,item);leave(g);a.switchProfile(1);a.saveProfile();assert.equal(a.garage.parts.length,0);a.goMenu();a.switchProfile(0);assert.equal(held(a,item),1);
});
const failed=results.filter(x=>!x.passed).length,label=baseline?'baseline':'live';
fs.writeFileSync(path.join(root,`artifacts/menu-loot-v156-${label}.json`),JSON.stringify({sourceFile,sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,sourceFile))).digest('hex'),scope:'Native collect/pause/menu/bank/reload actions with deliberately staged item rolls and capacity. No real pilot writes, campaign difficulty or rendering claim.',passed:results.length-failed,failed,results},null,2)+'\n');
console.log(`${results.length-failed} menu loot check groups passed, ${failed} failed`);process.exitCode=failed?1:0;
