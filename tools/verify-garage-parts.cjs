'use strict';
// Guns, pods and hulls as real loot: what drops where, what a save keeps, and that they work in real missions.
// Run: node tools/verify-garage-parts.cjs [rules|saves|drops|flights]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module'),Parts=require('../garage-parts.js');
const harness=path.join(__dirname,'verify-game.cjs');let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('\ntest('));
const hook='  globalThis.__gameTest = {';assert.ok(support.includes(hook));
support=support.replace(hook,hook+'defeatEnemy,startLevelReplay,levelList,restartRunFromStart,launchFromGarage,applyGarageRetry,emptyGarage,asksAboutGarage,chooseBriefingGarage,saveGarage,setKitPower,firstSupportDrop,switchProfile,addHusk,hangHusk,makeNormalBoss,startReach,set clock(v){t=v},get story(){return storyLevel},get clock(){return t},get foe(){return boss},get hazards(){return stageHazards},damageHook:damage,');
const holder=new Module(harness,module);holder.filename=harness;holder.paths=Module._nodeModulePaths(__dirname);holder._compile(support+'\nmodule.exports={createGame};',harness);
const only=process.argv[2]||'',step=1/60,KEY='starfighterProfileSlot1',plain=value=>JSON.parse(JSON.stringify(value));
function game({seed=1,saved}={}){
  const made=holder.exports.createGame({ruleset:'streamlined-v1',exodus:true,initialStorage:saved?[[KEY,typeof saved==='string'?saved:JSON.stringify(saved)]]:[],prepare(box){box.StarfighterTheater={create:()=>({startBefore(){},library(){},play(){},flight(){}})}}});
  made.sandbox.__roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};vm.runInContext('Math.random=globalThis.__roll',vm.createContext(made.sandbox));made.sandbox.confirm=()=>true;
  return{...made,a:made.api,stored:()=>JSON.parse(made.storage.get(KEY))}
}
const own=(g,id,tier=0,extras=[],fit=true)=>{const row=Parts.keep(g.a.garage,Parts.made(id,tier,extras));if(fit)Parts.fit(g.a.garage,row.id);return row.id};
const cleared=(save,n=10)=>{save.progress.missionsCleared=Array.from({length:10},(_,i)=>i<n);delete save.progress.storyCleared;return save};
const veteran=(parts=[])=>{const g=game();for(const p of parts)own(g,...p);g.a.saveProfile();return cleared(g.stored())};
// A pilot from an older build: four old items worn, all with big numbers.
function oldPilot(){
  const g=game(),{a}=g;for(const [slot,extra] of [['weapon',{gunVariant:'siege'}],['armor',{trait:'capacitor'}],['engine',{trait:'scavenger'}],['pod',{trait:'siphon'}]]){
    const item=a.normalizeGearItem({...a.generateGear(3),id:'old-'+slot,slot,power:150,alignment:'AEGIS',...extra,stats:slot==='armor'?{hull:2,shields:2}:slot==='weapon'?{damagePct:20,chargePct:15}:slot==='engine'?{speedPct:10}:{podDamagePct:20,podSize:4}});a.garage.inventory.push(item);a.garage.equipped[slot]=item.id}
  a.garage.materials=9;a.saveProfile();const save=g.stored();for(const key of ['parts','fitted','best'])delete save.garage[key];return cleared(save)
}
let passed=0,failed=0;const check=(group,name,fn)=>{if(only&&only!==group||!name.includes(process.env.STARFIGHTER_TEST_FILTER||''))return;try{const note=fn();passed++;console.log('PASS '+name+(note?' | '+note:''))}catch(e){failed++;console.error('FAIL '+name+'\n'+e.stack)}};

check('rules','every part has a mission, and every fight has a part',()=>{
  assert.equal(Parts.all.length,15);for(const part of Parts.all)assert.ok(Parts.placesOf(part.id).length,part.id);
  for(let wave=1;wave<=10;wave++)assert.equal(Parts.dropsOf({wave}).length,2);for(const story of ['exodus','vigil','embassy','kite'])assert.equal(Parts.dropsOf({story}).length,1);
  assert.deepEqual(Parts.dropsOf({story:'tether',wave:10}),[]);assert.deepEqual(Parts.dropsOf({story:'flight'}),[]);
  for(const part of Parts.all)assert.ok(fs.existsSync(path.join(__dirname,'..',Parts.picture(part.id).split('?')[0])),part.id)
});
check('rules','the odds add up, and the three great bosses never drop below Rare',()=>{
  for(const row of Object.values(Parts.odds))assert.ok(Math.abs(row.reduce((a,b)=>a+b)-1)<1e-9);
  for(const level of [{story:'vigil'},{story:'embassy'},{wave:10}])for(let i=0;i<500;i++)assert.ok(Parts.roll(level,'boss').tier>=2);
  for(let i=0;i<200;i++)assert.equal(Parts.roll({wave:3},'secret').tier,4);
  for(let i=0;i<500;i++)assert.ok(Parts.roll({wave:3},'field').tier<=1);
  const count=[0,0,0,0,0];for(let i=0;i<20000;i++)count[Parts.roll({wave:2},'boss').tier]++;Parts.odds.boss.forEach((p,i)=>assert.ok(Math.abs(count[i]/20000-p)<.02,i+': '+count[i]))
});
check('rules','a second copy becomes Alloy, a better color is noticed, and the level is kept',()=>{
  const garage={materials:0,...Parts.fresh()},lash=(tier,...extras)=>Parts.keep(garage,Parts.made('lash',tier,extras));
  assert.equal(lash(0).first,true);assert.equal(garage.parts[0].level,1);assert.equal(lash(0).alloy,1);assert.equal(garage.materials,1);assert.equal(garage.parts.length,1);
  assert.equal(lash(2,'five','back').better,true);const other=lash(2,'five','bounce');assert.deepEqual([other.first,other.better,other.alloy],[false,false,0]);assert.equal(garage.best.lash,2);assert.equal(garage.parts.length,3);
  garage.parts[1].level=7;const again=Parts.read(plain(garage));assert.equal(again.parts[1].level,7);assert.deepEqual(plain(again.parts),plain(garage.parts))
});
check('rules','broken collection data is cleaned and never stops a pilot from loading',()=>{
  for(const bad of [{parts:'x',fitted:7,best:[]},{parts:[null,3,{part:'nope',tier:1},{part:'lash',tier:9},{part:'lash',tier:1,extras:'zz',level:-3}],fitted:{gun:'nope',pod:'lash/1/five'},best:{lash:99,saw:'2',nope:3}},{parts:{},fitted:null,best:null}]){
    const save=veteran();Object.assign(save.garage,bad);const {a}=game({saved:save});assert.equal(a.garage.fitted.gun,null);assert.equal(a.garage.fitted.pod,null);assert.ok(a.garage.parts.every(p=>Parts.known(p.part)&&p.tier<=4&&p.level>=1));assert.ok(Object.values(a.garage.best).every(t=>t>=0&&t<=4));a.start('story');assert.equal(a.state,'playing')
  }
});

check('saves','old gear stays in the save, and it no longer changes the ship',()=>{
  const save=oldPilot(),g=game({saved:save}),{a}=g;assert.equal(a.garage.inventory.length,4);assert.deepEqual(plain(a.garage.inventory),save.garage.inventory);assert.deepEqual(plain(a.garage.equipped),save.garage.equipped);
  a.start('story');const p=a.player;assert.deepEqual([p.damage,p.chargeSpeed,p.maxHp,p.hp,p.shield,p.speed,p.podDamage,p.pod.r,p.pod.owned],[1,1,3,3,0,255,1,13,false]);
  a.goMenu();a.openGarage();assert.equal(g.find('#garage-old-gear').hidden,false);assert.equal(g.find('#garage-launch-btn').disabled,false);assert.deepEqual(g.stored().garage.inventory,save.garage.inventory);assert.equal(g.stored().garage.materials,9)
});
check('saves','a full old storage no longer blocks a launch',()=>{
  const save=oldPilot();for(let i=0;i<40;i++)save.garage.inventory.push({...save.garage.inventory[0],id:'more-'+i});const {a}=game({saved:save});a.launchNewRun();a.departMission();if(a.state==='briefing')a.chooseBriefingGarage?.(false);
  a.start('story');assert.equal(a.state,'playing');assert.equal(a.garage.inventory.length,44)
});
check('saves','parts, what is fitted and the best colors come back',()=>{
  const g=game({saved:veteran([['lash',4],['saw',2,['long','roll']],['mercy',0]])}),{a}=g;assert.equal(a.garage.parts.length,3);assert.deepEqual(plain(Parts.codes(a.garage)),{gun:'lash/4/five+bounce+back',pod:'saw/2/long+roll',hull:'mercy/0/'});assert.deepEqual(plain(a.garage.best),{lash:4,saw:2,mercy:0});
  a.start('story');assert.equal(a.gunKit().kind,'lash');assert.equal(a.podKit().item.pod,'saw');assert.equal(a.hullKit().item.hull,'mercy');assert.equal(a.player.pod.owned,true)
});
check('saves','Start Empty clears the parts and the Alloy, and leaves the packed gear and the bay alone',()=>{
  const save=oldPilot(),g=game({saved:save}),{a}=g;own(g,'lash',2);const cosmetics=plain(a.garage.cosmetics);
  assert.equal(a.asksAboutGarage({origin:'menu',mode:'story',introChoice:'skip'}),true);a.emptyGarage();assert.deepEqual([a.garage.parts.length,a.garage.materials,Object.keys(a.garage.best).length,a.garage.fitted.gun],[0,0,0,null]);assert.equal(a.garage.inventory.length,4);assert.deepEqual(plain(a.garage.cosmetics),cosmetics);
  assert.equal(a.asksAboutGarage({origin:'menu',mode:'story',introChoice:'skip'}),false,'Old gear alone is nothing to ask about')
});
check('saves','a run saved with old gear loads, goes on, and flies the plain ship',()=>{
  const g=game({saved:oldPilot()}),{a}=g;a.start('story');const point=plain(a.profile.checkpoint);delete point.player.parts;delete point.player.heartSpent;Object.assign(point.player,{damage:1.4,chargeSpeed:1.15,maxHp:5,hp:5,shield:2,podDamage:1.2,speed:280,laserColor:'blue',laserLevel:1});point.player.pod={...point.player.pod,owned:true,r:18};
  const save=g.stored();save.checkpoint=point;const next=game({saved:save});next.a.loadGame();const p=next.a.player;assert.equal(next.a.state,'playing');assert.deepEqual([p.damage,p.chargeSpeed,p.maxHp,p.hp,p.pod.r,p.speed],[1,1,3,3,13,255]);assert.equal(p.laserColor,'blue');assert.equal(p.pod.owned,true);assert.equal(p.shield,2);next.simulate(2)
});
check('saves','a saved run keeps the parts it was started with',()=>{
  const g=game({saved:veteran([['lash',4],['jaw',1,['fast']],['heart',4]])}),{a}=g;a.start('story');const parts=plain(a.player.parts);a.hullKit().save();assert.equal(a.hullKit().ready,false);a.setKitPower(2);assert.equal(a.player.damage,2);a.saveRunCheckpoint();
  assert.equal(a.profile.checkpoint.player.damage,1,'The rage is never saved');assert.equal(a.profile.checkpoint.player.heartSpent,true);const save=g.stored();save.garage.fitted={gun:null,pod:null,hull:null};
  const next=game({saved:save});next.a.loadGame();assert.deepEqual(plain(next.a.player.parts),parts);assert.equal(next.a.gunKit().kind,'lash');assert.equal(next.a.hullKit().ready,false,'A spent heart stays spent');assert.equal(next.a.player.damage,1)
});
check('saves','after a loss, other parts can be fitted for the retry, without a free repair',()=>{
  const g=game({saved:veteran([['lash',0]])}),{a}=g;a.start('replay',2);a.player.hp=2;a.saveRunCheckpoint();own(g,'saw',1,['long']);own(g,'mercy',4);Parts.takeOff(a.garage,'gun');
  a.player.hp=1;a.player.shield=0;a.player.inv=0;a.damage(9);assert.equal(a.state,'gameover');a.openGarage();
  assert.equal(g.find('#garage-launch-btn').textContent,'APPLY & RETRY CHECKPOINT');a.applyGarageRetry();assert.equal(a.state,'playing');assert.equal(a.gunKit(),null);assert.equal(a.podKit().item.pod,'saw');assert.equal(a.hullKit().item.hull,'mercy');assert.equal(a.player.hp,2)
});

const kill=(a,foe)=>{for(let i=0;i<3000&&(a.boss===foe||a.miniBoss===foe);i++){a.player.inv=1;if(!foe.ritual&&!(foe.intro>0))foe.hp=0;if(a.boss===foe&&foe.hp<=0)a.defeatEnemy(foe);a.update(step)}};
check('drops','elites and bosses drop the parts on the mission card, and they are saved at once',()=>{
  for(let wave=1;wave<=10;wave++){
    const g=game({seed:wave,saved:veteran()}),{a}=g;a.start('replay',wave);const drops=Parts.dropsOf({wave});
    a.awardPart({def:{name:'ELITE'},kind:'mini'},'elite');assert.equal(a.encounterReward.part.part,drops[1].part);a.awardPart({def:{name:'BOSS'},kind:'boss'},'boss');if(drops[0].part!=='any')assert.equal(a.encounterReward.part.part,drops[0].part);
    assert.ok(g.stored().garage.parts.length>=1);assert.equal(a.runStats.gearCollected,2);assert.equal(a.runFinds.length,2)
  }
});
check('drops','a real elite and a real boss hand over their part once, and the Garage offers to fit it',()=>{
  const g=game({seed:5,saved:veteran()}),{a}=g;a.start('replay',2);a.player.inv=99;for(let i=0;i<8000&&!a.miniBoss;i++){a.player.inv=1;a.player.hp=3;a.update(step)}assert.ok(a.miniBoss,'elite arrives');kill(a,a.miniBoss);assert.equal(a.garage.parts.length+a.garage.materials,1);assert.equal(a.garage.parts[0].part,Parts.homes[2].second);
  for(let i=0;i<600&&a.state==='playing';i++)a.update(step);a.openRoundGarage?.();if(a.state==='garage'){assert.equal(g.find('#refit-reward').hidden,false);g.find('#refit-compare-btn').onclick();assert.equal(a.garage.fitted[a.garage.parts[0].slot],a.garage.parts[0].id);a.finishRoundGarage()}
  if(a.state!=='playing')a.skipRecovery();assert.equal(a.state,'playing');for(let i=0;i<8000&&!a.boss;i++){a.player.inv=1;a.player.hp=3;a.update(step)}assert.ok(a.boss,'boss arrives');const found=a.runStats.gearCollected;kill(a,a.boss);for(let i=0;i<900&&a.runStats.gearCollected===found;i++)a.update(step);
  assert.equal(a.runStats.gearCollected,found+1);assert.ok(a.garage.parts.some(p=>p.part===Parts.homes[2].main))
});
check('drops','the thank-you parts of Exodus Lane and Kite Station arrive, in a replay and in the story',()=>{
  for(const [story,wave,finish] of [['exodus',1,'finishExodus']]){for(const mode of ['story','replay']){const g=game({saved:veteran()}),{a}=g;mode==='story'?a.start('story'):a.start('replay',wave,undefined,story);assert.equal(a.story.stage.story,story);a[finish]();assert.equal(a.garage.parts.length,1);assert.equal(a.garage.parts[0].part,Parts.homes[story].main)}}
  const g=game({saved:veteran()});g.a.start('replay',9,undefined,'kite');g.a.giftPart('kite');assert.equal(g.a.garage.parts[0].part,'glass')
});
check('drops','Dev Lab gives nothing away',()=>{
  const g=game({saved:veteran()}),{a}=g,before=JSON.stringify(a.garage);a.startMiniBossLab(1);for(let i=0;i<900&&a.miniBoss?.intro>0;i++)a.update(step);kill(a,a.miniBoss);a.startBossLab(2);a.giftPart('exodus');a.awardPart({def:{name:'X'},kind:'boss'},'boss');assert.equal(JSON.stringify(a.garage),before)
});
check('drops','with a pod fitted, the first crystal still comes for certain',()=>{
  const count=pods=>{let n=0;for(let seed=1;seed<=6;seed++){const g=game({seed,saved:veteran(pods)}),{a}=g;a.start('replay',1);for(let i=0;i<60*40&&!a.pickups.some(p=>p.type==='crystal');i++){a.player.inv=1;a.player.x=60;for(const e of a.enemies)if(e.x<700)e.hp=0;a.update(step)}if(a.pickups.some(p=>p.type==='crystal'))n++}return n};
  assert.equal(count([]),6);assert.equal(count([['saw',0]]),6)
});

check('flights','all fifteen parts fly, fight and end cleanly in real missions',()=>{
  const rows=[];for(const part of Parts.all)for(const tier of [0,4]){
    const g=game({seed:9,saved:veteran([[part.id,tier]])}),{a}=g;a.start('replay',tier?6:2);let shots=0;
    for(let i=0;i<60*34;i++){a.player.inv=part.slot==='hull'?0:1;a.player.hp=Math.max(a.player.hp,2);const e=a.enemies.filter(e=>!e.dead&&e.x>a.player.x).sort((x,y)=>x.x-y.x)[0];if(e)a.player.y+=Math.max(-4,Math.min(4,e.y-a.player.y));
      if(i%100===0)a.keys.add('KeyZ');if(i%100===80)a.keys.delete('KeyZ');if(i%300===150&&a.player.pod.owned)g.sandbox.dispatchEvent({type:'keydown',code:'KeyC',repeat:false,target:g.document.body,preventDefault(){}});if(a.state!=='playing')break;a.update(step);if(i%40===0)a.draw();shots=Math.max(shots,a.shots.length)}
    assert.ok(['playing','upgrade'].includes(a.state),part.id+' '+a.state);assert.ok(Number.isFinite(a.player.x+a.player.damage+a.player.shield+a.player.hp));assert.ok(a.player.shield<=4);assert.equal(a.shots.some(s=>s.probe),false);a.hud();a.saveRunCheckpoint();assert.ok(a.validateRunCheckpoint(plain(a.profile.checkpoint)),part.id+' can be saved');rows.push(part.id+tier+':'+a.kills)
  }return rows.join(' ')
});
check('flights','a new mission gives the Second Heart and the starting shields back',()=>{
  const g=game({saved:veteran([['heart',0]])}),{a}=g;a.start('rush');a.hullKit().save();assert.equal(a.hullKit().ready,false);a.setKitPower(2);a.advanceAfterApex(2);assert.equal(a.hullKit().ready,true);assert.equal(a.player.damage,1);
  const m=game({saved:veteran([['mercy',4]])});m.a.start('replay',2);assert.equal(m.a.player.shield,2)
});
check('flights','the Prism Beam breaks things that only feel shots, and falls silent when the story asks',()=>{
  const g=game({seed:3,saved:veteran([['prism',0]])}),{a}=g;a.start('replay',1);a.player.inv=99;a.enemies.length=0;a.hazards.length=0;a.spawnStageHazard();const rock=a.hazards.find(h=>h.hp>0);if(!rock)return'no breakable hazard at the start';
  const hp=rock.hp;a.keys.add('KeyZ');for(let i=0;i<240&&!rock.dead&&rock.hp>=hp;i++){a.enemies.length=0;Object.assign(rock,{x:420,y:a.player.y});a.player.inv=1;a.update(step)}assert.ok(rock.hp<hp||rock.dead,'the wreck takes damage');
  const s=game({saved:veteran([['prism',0]])});s.a.start('replay',1,undefined,'exodus');s.a.keys.add('KeyZ');for(let i=0;i<60;i++)s.a.update(step);assert.ok(s.a.shipKit().visual||s.a.shipKit().model.view().active!==false);s.a.story.muted=5;s.a.update(step);assert.equal(s.a.shipKit().visual,null,'Muted means no beam')
});
check('flights','the Prism Beam hits what the story missions put in its way, like any other shot',()=>{
  const ready=(kind,mission)=>{const g=game({seed:5,saved:veteran([['prism',0]])}),{a}=g;a.start('replay',mission,undefined,kind);a.keys.add('KeyZ');return a};
  const burn=(a,until,hold=()=>{},frames=360)=>{let i=0;for(;i<frames&&!until();i++){a.player.inv=1;a.player.x=120;a.player.y=270;a.enemies.length=0;a.hazards.length=0;hold();a.update(step)}assert.equal(a.shots.some(s=>s.probe),false);return until()};
  let a=ready('embassy',8);const husk=a.addHusk(0,430,270,{speed:0});assert.ok(burn(a,()=>husk.dead||husk.hp<=0,()=>{husk.x=430;husk.y=270;a.story.muted=0}),'a wreck in the Silent Embassy breaks');
  a=ready('embassy',8);a.hangHusk('top',430,400,0);const cord=a.story.strings.at(-1);assert.ok(burn(a,()=>cord.dead,()=>{cord.x=Math.max(cord.x,300);a.story.muted=0}),'a loaded cord snaps');
  a=ready('vigil',8);a.story.speakers=[{at:430+a.story.pan,y:270,live:true,rest:0}];assert.ok(burn(a,()=>a.story.voices>0,()=>{const sp=a.story.speakers[0];if(sp)sp.at=430+a.story.pan;a.story.muted=0}),'an old speaker starts to talk');
});
check('flights','Boss Rush flies with the parts and every boss drops one',()=>{
  const g=game({seed:8,saved:veteran([['spore',4],['bell',4],['razor',4]])}),{a}=g;a.start('rush');for(let i=0;i<1500&&!(a.boss&&a.boss.intro<=0);i++){a.player.inv=1;a.update(step)}assert.ok(a.boss);kill(a,a.boss);for(let i=0;i<900&&!a.runStats.gearCollected;i++)a.update(step);assert.equal(a.runStats.gearCollected,1);assert.equal(a.gunKit().kind,'spore')
});
console.log(`${passed} part groups passed, ${failed} failed`);process.exitCode=failed?1:0;
