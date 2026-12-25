#!/usr/bin/env node
'use strict';
// Places inside a mission: their data, their random dangers and a fair way through.
// Simulated logic only. Whether a cave is fun or too dark needs a person.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),file=path.join(__dirname,'verify-stage-rhythm.cjs');
let support=fs.readFileSync(file,'utf8');support=support.slice(0,support.indexOf('let checks=0;'));
const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(support+'\nmodule.exports={production,authoredOnly,describe,factory,productionSource};',file);
const {production,authoredOnly,describe,factory,productionSource}=mod.exports,step=1/120,W=960,H=540;
const context=vm.createContext({});context.window=context;vm.runInContext(fs.readFileSync(path.join(root,'levels.js'),'utf8'),context);
const stages=context.STARFIGHTER_STAGES,rebuilt=stages.filter(stage=>stage.zones);
const game=fs.readFileSync(path.join(root,'game.js'),'utf8'),biomes=fs.readFileSync(path.join(root,'biomes.js'),'utf8');
let passed=0,failed=0,turn=0;
// All of them by default. `--part=1/2` and `--part=2/2` share the work between two runs.
const [part,parts]=(process.argv.find(arg=>arg.startsWith('--part='))||'--part=1/1').slice(7).split('/').map(Number);
// A ship that can really be hit, alone with the dangers. An invulnerable one never records a hit, so it proves nothing.
const bare=a=>{a.player.inv=0;a.player.hp=9;a.enemies.length=0;a.enemyShots.length=0};
const only=process.argv.find(arg=>arg.startsWith('--only='))?.slice(7);
function check(name,fn){if(turn++%parts!==part-1||only&&!new RegExp(only).test(name))return;try{const note=fn();passed++;console.log('PASS '+name+(note?' ('+note+')':''))}catch(error){failed++;console.error('FAIL '+name+'\n'+error.stack)}}

check('every rebuilt mission has three named places with known dangers and ambushes',()=>{
  assert.ok(rebuilt.length>0);
  for(const stage of rebuilt){
    assert.equal(stage.zones.length,3,stage.name);assert.equal(new Set(stage.zones.map(zone=>zone.id)).size,3);
    const first=stage.zones[0];assert.ok(first.hazard===stage.hazard||first.wild.some(kind=>stage.briefing.toLowerCase().includes(kind)),stage.name+' opens with its briefed danger');
    for(const zone of stage.zones){
      assert.ok(zone.name&&zone.note&&zone.note.length<=48,zone.id+' caption');
      assert.ok(game.includes("case '"+zone.hazard+"':"),zone.id+' danger '+zone.hazard);
      assert.ok(zone.wild?.length>=2,zone.id+' has a random pool');
      for(const kind of zone.wild)assert.ok(game.includes(kind+":'"),zone.id+' random danger '+kind);
      for(const beat of zone.beats||[])assert.ok(game.includes("beat.kind==='"+beat.kind+"'"),zone.id+' ambush '+beat.kind);
      if(zone.dark)assert.ok(zone.dark<=.95&&/^#[0-9a-f]{6}$/.test(zone.night),zone.id+' darkness');
    }
  }
  return rebuilt.map(stage=>stage.name).join(', ')
});
check('authored ambushes never break the quiet breathers',()=>{
  let count=0;
  for(const stage of rebuilt)stage.zones.forEach((zone,index)=>{
    // People asleep in their pods, dead dishes, open sunlight, slow time and Mara's two taps are not an ambush. A quiet stretch is the right place to meet them.
    for(const beat of (zone.beats||[]).filter(beat=>!['sleepers','dishes','rays','pocket','taps'].includes(beat.kind))){const now=describe(stage.id,index===2,beat.at);if(stage.id===1)assert.ok(beat.count<=2,'the first mission keeps its ambushes small');assert.ok(now.enemyScale>0,`${zone.id} at ${beat.at}s lands in ${now.id}`);count++}
  });
  return count+' ambushes'
});
check('no caption before the last mission gives away the knock',()=>{
  for(const stage of stages.filter(stage=>stage.id<10))for(const zone of stage.zones||[])assert.ok(!/knock|three taps|\btaps?\b/i.test(zone.name+' '+zone.note),zone.id)
});
check('the join between two places is covered with every display option',()=>{
  const part=name=>{const from=biomes.indexOf('    function '+name+'(');assert.ok(from>0,name);return biomes.slice(from,biomes.indexOf('\n    }\n',from))};
  assert.ok(/if\(view\.clear\)paintJoin\(view\)/.test(part('middle')),'behind the fight when clear combat skips the foreground');assert.ok(/paintJoin\(view\)/.test(part('near')),'in front otherwise')
});
check('scenery never uses the random numbers that decide play',()=>assert.ok(!/Math\.random/.test(biomes)));

const kindOf=h=>h.label;
check('random dangers appear in a different order each flight, only while waves run, and always leave a way through',()=>{
  const orders=new Set();let total=0,ladles=0,curtains=0,tightest=H;
  for(const stage of rebuilt)for(const seed of [11,1103,2026,7349,90210]){
    const {api:a}=production(seed);let order='';
    for(const post of [false,true]){
      a.rhythmSetup(stage.id,post);const seen=new Set();
      for(let tick=0;tick<(post?36:48)*120;tick++){
        const clock=tick*step;a.player.inv=9;a.player.x=170;a.player.y=H/2+140*Math.sin(clock*.8);a.update(step);
        if(a.miniBoss||a.stageApexIntro>=0)break;
        const live=a.stageHazards.filter(h=>!h.dead),wild=live.filter(h=>['fall','spear','gust','strike','saw','claw','tide','mast','echo','hand','infall','horizon','gear','cue','blackout'].includes(h.type)||h.variant==='jelly'),runners=live.filter(h=>h.type==='runner');
        for(const h of runners)if(!seen.has(h)){seen.add(h);assert.ok(h.warn>=1.2,'a ladle lights its rail first');ladles++}
        if(runners.length)assert.ok(!wild.length&&!live.some(h=>h.type==='gate'&&h.x>a.player.x),'a ladle never crosses another danger');
        for(const h of wild)if(!seen.has(h)){
          seen.add(h);
          // Mission 1 has no rhythm windows. Its dangers wait for the scripted wreckage instead.
          if(stage.id===1)assert.ok(!live.some(other=>other.scripted&&other.x>a.player.x+20),'spawned on top of the scripted wreckage');
          else assert.equal(describe(stage.id,post,clock).hazards,true,'spawned in a breather');
          // Jellyfish drift in from the edge, so the whole field is their warning.
          if(h.variant==='jelly'){assert.ok(h.x>=W+30&&h.speed<=90,'a jellyfish drifts in from outside');curtains++}
          else assert.ok(h.warn>=.85,'warned before it can hurt');
          if(!order.endsWith(h.label[0]+h.label.at(-1)))order+=h.label[0]+h.label.at(-1);
          total++
        }
        if(wild.length)assert.ok(!live.some(h=>h.type==='beam'),'a beam never fires through a random danger');
        if(wild.some(h=>h.type==='gust'))assert.ok(!live.some(h=>h.type==='gate'&&Math.abs(h.x-a.player.x)<60),'a draft never catches a ship inside a gap');
        if(tick%6)continue;
        for(let x=70;x<=600;x+=10){
          const solid=[];
          for(const h of live){
            if(h.type==='gate'&&Math.abs(h.x-x)<h.width*.55+10)solid.push([0,h.gapY-h.gap/2],[h.gapY+h.gap/2,H]);
            else if(h.type==='spear'&&Math.abs(h.x-x)<h.width/2+30)solid.push(h.top?[0,h.reach]:[H-h.reach,H]);
            else if(h.type==='runner')solid.push([h.y-h.r,h.y+h.r]);
            else if(h.type==='claw'&&h.warn<=0)solid.push([h.y-46,h.y+46]);
            else if(h.type==='mast'&&h.warn<=0&&(x-h.x)*h.side>-20&&Math.abs(x-h.x)<322)solid.push([H-Math.sqrt(322*322-(x-h.x)*(x-h.x)),H]);
            else if(h.type==='gear'&&Math.abs(h.x-x)<h.r)solid.push(h.top?[0,h.y+h.r]:[h.y-h.r,H]);
            else if(h.type==='hand'&&h.warn<=0&&Math.abs(h.x-x)<310)solid.push(h.top?[0,h.y+h.long]:[h.y-h.long,H]);
            else if(h.type==='tide'&&h.warn<=0)solid.push([H-h.reach-6,H]);
            else if(h.type==='saw'&&h.warn<=0&&Math.abs(h.bx-x)<h.r+12)solid.push([h.by-h.r,h.by+h.r]);
            else if(h.variant==='jelly'&&Math.abs(h.x-x)<h.r+34)solid.push([h.y-h.r,h.y+h.r]);
            else if(h.type==='fall'&&h.warn<=0&&Math.abs(h.x-x)<h.r+10)solid.push([h.y-h.r,h.y+h.r])
          }
          if(!solid.length)continue;
          solid.sort((p,q)=>p[0]-q[0]);let edge=0,best=0;for(const [from,to] of solid){best=Math.max(best,from-edge);edge=Math.max(edge,to)}
          best=Math.max(best,H-edge);tightest=Math.min(tightest,best)
        }
      }
    }
    orders.add(stage.id+order)
  }
  assert.ok(tightest>=110,'tightest gap '+tightest);assert.ok(ladles>=5,'runaway ladles '+ladles);assert.ok(curtains>=8,'jellyfish '+curtains);
  assert.ok(orders.size>=rebuilt.length*4,'orders '+[...orders].join(' '));
  return `${orders.size} different orders, ${total} dangers, ${ladles} ladles, ${curtains} jellyfish, tightest gap ${Math.round(tightest)}`
});
check('a shoal opens around the ship, so flying straight through its middle is always safe',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='shoal')));if(!stage)return 'no shoals yet';
  let rings=0,closest=999;
  for(const seed of [11,2026,90210])for(const post of [false,true]){
    const {api:a}=production(seed);a.rhythmSetup(stage.id,post);
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      a.player.inv=9;const ring=a.enemies.filter(e=>e.shoal&&!e.dead);a.player.x=170;if(ring.length)a.player.y=ring[0].shoal.y;a.update(step);
      if(a.miniBoss||a.stageApexIntro>=0)break;
      for(const e of ring){if(!e.counted){e.counted=true;rings++}if(!e.dead&&e.hp===e.maxHp)closest=Math.min(closest,Math.hypot(e.x-a.player.x,e.y-a.player.y)-e.r-a.player.r)}
    }
  }
  assert.ok(rings>=40,'ships in rings '+rings);assert.ok(closest>24,'closest pass '+closest);return `${rings} ships, never closer than ${Math.round(closest)} px`
});
check('lightning always leaves open air between two lines, and never strikes a ship busy with a gap',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.wild.includes('lightning')));if(!stage)return 'no lightning yet';
  let lines=0,storms=0,narrowest=W;
  for(const seed of [11,1103,2026,7349,90210,515]){
    const {api:a}=production(seed);a.rhythmSetup(stage.id,false);const seen=new Set();
    for(let tick=0;tick<48*120-2;tick++){
      a.player.inv=9;a.player.x=150+90*Math.sin(tick*.004);a.player.y=H/2+120*Math.sin(tick*.007);a.update(step);if(a.miniBoss)break;
      const strikes=a.stageHazards.filter(h=>h.type==='strike'&&!h.dead).sort((p,q)=>p.x-q.x);if(!strikes.length)continue;
      const fresh=strikes.filter(h=>!seen.has(h));
      for(const h of strikes)assert.ok(!a.stageHazards.some(gate=>gate.type==='gate'&&!gate.dead&&gate.x>a.player.x-60&&Math.abs(gate.x-h.x)<100),'a line never lands beside a gap');
      if(fresh.length){
        storms++;for(const h of fresh){seen.add(h);lines++;assert.ok(h.warn>=1.15,'warned '+h.warn);assert.ok(h.x>=90&&h.x<=W-90,'a line stays on the field')}
        assert.ok(strikes.length>=2,'a storm has at least two lines');
        for(let i=1;i<strikes.length;i++)narrowest=Math.min(narrowest,strikes[i].x-strikes[i-1].x-strikes[i].width-a.player.r)
      }
    }
  }
  assert.ok(storms>=6,'storms '+storms);assert.ok(narrowest>=90,'open air '+narrowest);return `${storms} storms, ${lines} lines, at least ${Math.round(narrowest)} px of open air`
});
check('the harvester lifts every leg in time: a ship flying low is never touched, wherever it sits',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='harvester')));if(!stage)return 'no harvester yet';
  let legs=0,lowest=H,planted=0;
  for(const [seed,x,sway] of [[11,145,0],[2026,300,90],[7349,520,140],[90210,90,40]]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,false);
    for(let tick=0;tick<48*120-2;tick++){
      bare(a);a.player.x=x+sway*Math.sin(tick*.013);a.player.y=H-70;a.update(step);if(a.miniBoss)break;
      for(const h of a.stageHazards)if(h.variant==='leg'&&!h.dead){
        if(!seen.has(h)){seen.add(h);legs++}
        if(h.foot>H-20&&h.x>0&&h.x<W)planted++;
        if(Math.abs(h.x-a.player.x)<h.width*.55+a.player.r){assert.ok(!h.hit,'touched by a leg');assert.ok(Math.abs(a.player.y-h.gapY)<=h.gap/2-a.player.r,'the leg is up');lowest=Math.min(lowest,H-h.foot)}
      }
    }
  }
  assert.equal(legs,16);assert.ok(planted>100,'the legs really come down');assert.ok(lowest>=180,'room under a leg '+lowest);return `${legs} legs, at least ${Math.round(lowest)} px underneath`
});
check('sleepers can never be hurt or hurt anybody: they stop fire, wake to gunfire and reward patience',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='sleepers')));if(!stage)return 'no sleepers yet';
  const update=game.slice(game.indexOf('  function updateSleeper('),game.indexOf('  function spearGrowth('));
  assert.ok(!/strikeStageHazard|damage\(|h\.hp/.test(update),'nothing in a pod can hurt or be hurt');assert.match(update,/!shot\.homingPlayer/);
  let pods=0;
  for(const rude of [false,true]){
    const {api:a}=production(2026);a.rhythmSetup(stage.id,true);const groups=new Set();
    for(let tick=0;tick<36*120-2;tick++){
      a.player.inv=9;a.player.y=H/2;a.enemies.length=0;const pod=a.stageHazards.find(h=>h.type==='sleeper'&&!h.dead&&h.x<W-60);
      if(pod&&!groups.has(pod.group)){groups.add(pod.group);pods+=pod.group.count}
      if(rude&&pod&&!pod.woken)a.shots.push({x:pod.x,y:pod.y,vx:0,vy:0,r:4,d:5});
      a.update(step);if(a.stageApexIntro>=0)break
    }
    assert.equal(groups.size,2,'pods arrive twice');for(const group of groups){assert.equal(group.left,0,'every pod drifts past');assert.equal(group.woken,rude?group.count:0);assert.equal(group.paid,rude?undefined:150*group.count)}
  }
  return pods+' pods'
});
check('claws always leave a whole row of sky open and never meet a gap',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.wild.includes('claws')));if(!stage)return 'no claws yet';
  let volleys=0,claws=0;
  for(const seed of [11,1103,2026,7349,90210,515]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,false);
    for(let tick=0;tick<22*120;tick++){
      a.player.inv=9;const live=a.stageHazards.filter(h=>h.type==='claw'&&!h.dead),open=[0,1,2].filter(lane=>!live.some(h=>h.lane===lane));
      if(live.length){a.player.y=120+open[0]*150;assert.ok(live.length<=2&&open.length>=1,'a row stays open');assert.ok(!a.stageHazards.some(h=>!h.dead&&['gate','spear','gust'].includes(h.type)),'nothing else closes that row')}
      a.update(step);
      for(const h of live){if(!seen.has(h)){seen.add(h);claws++;if(!h.lane||live[0]===h)volleys++;assert.ok(h.warn>=1.3||h.warn<=0||h.phase>0,'warned '+h.warn)}assert.ok(Math.abs(a.player.y-h.y)>=46+a.player.r*.55+20,'the open row is clear')}
    }
  }
  assert.ok(claws>=6,'claws '+claws);return claws+' claws'
});
check('acid has the throat to itself, shows its height first and leaves half the field dry',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.wild.includes('acid')));if(!stage)return 'no acid yet';
  let floods=0,driest=H;
  for(const seed of [11,1103,2026,7349,90210,515]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,false);
    for(let tick=0;tick<48*120-2;tick++){
      a.player.inv=9;a.player.x=170;a.player.y=H/2-60;a.update(step);if(a.miniBoss)break;
      const tide=a.stageHazards.find(h=>h.type==='tide'&&!h.dead);if(!tide)continue;
      if(!seen.has(tide)){seen.add(tide);floods++;assert.ok(tide.warn>=1.35);driest=Math.min(driest,H-tide.reach-45)}
      assert.ok(!a.stageHazards.some(h=>!h.dead&&['spear','fall','strike','saw','claw','beam'].includes(h.type)),'nothing hangs down into the acid');
      if(tide.warn<=0)assert.ok(!a.stageHazards.some(h=>h.type==='gate'&&!h.dead&&Math.abs(h.x-a.player.x)<100),'no jaws while the floor is flooded')
    }
  }
  assert.ok(floods>=6,'floods '+floods);assert.ok(driest>=230,'dry field '+driest);return `${floods} floods, ${driest} px stay dry`
});
check('eggs hurt nobody, a shot egg never opens and none opens on top of the ship',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='eggs')));if(!stage)return 'no eggs yet';
  const update=game.slice(game.indexOf('  function updateEgg('),game.indexOf('  function addAlarm('));assert.ok(!/strikeStageHazard|damage\(/.test(update),'an egg cannot hurt');
  let opened=0,popped=0;
  for(const shoot of [false,true])for(const seed of [11,2026]){
    const {api:a}=production(seed),known=new Set();a.rhythmSetup(stage.id,false);
    for(let tick=0;tick<48*120-2;tick++){
      a.player.inv=9;a.player.x=320;const before=a.stageHazards.filter(h=>h.type==='egg'&&!h.dead);
      if(shoot)for(const h of before)if(h.x<W-40)a.shots.push({x:h.x,y:h.y,vx:0,vy:0,r:4,d:5});
      a.update(step);if(a.miniBoss)break;
      for(const e of a.enemies)if(e.hatch&&!known.has(e)){known.add(e);opened++;assert.ok(!shoot,'a shot egg stays shut');assert.ok(Math.abs(e.x-a.player.x)>110,'opened '+Math.abs(e.x-a.player.x)+' px away')}
      if(shoot)popped+=before.filter(h=>h.dead).length
    }
  }
  assert.ok(opened>=8&&popped>=8,`${opened} opened, ${popped} shot`);return `${opened} opened, ${popped} shot first`
});
check('the heart goes quiet before the pale cells come, one hit pops them and none turns back',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='alarm')));if(!stage)return 'no alarm yet';
  let cells=0;
  for(const seed of [11,2026,90210])for(const shoot of [false,true]){
    const {api:a}=production(seed),born=new Map();a.rhythmSetup(stage.id,true);let quiet=0;
    for(let tick=0;tick<36*120-2;tick++){
      a.player.inv=9;a.player.x=170;a.player.y=H/2;a.update(step);if(a.stageApexIntro>=0)break;
      const live=a.stageHazards.filter(h=>h.type==='cell'&&!h.dead);if(a.stageHazards.some(h=>h.type==='alarm')&&!live.length&&!born.size)quiet+=step;
      for(const h of live){
        if(!born.has(h)){born.set(h,h.x);cells++;assert.ok(quiet>=1.8,'silence first '+quiet);assert.ok(h.x>=W+20,'comes from outside')}
        if(h.x<a.player.x-10)assert.ok(Math.abs(h.vy)<66,'it lets go');
        const last=born.get(h);born.set(h,h.x);if(!a.stageHazards.some(other=>other.flow&&!other.dead))assert.ok(h.x<=last,'never turns back');
        if(shoot&&h.x<W-60){a.shots.push({x:h.x,y:h.y,vx:0,vy:0,r:4,d:1});a.update(step);assert.ok(h.dead,'one hit is enough')}
      }
    }
  }
  assert.equal(cells,30);return cells+' cells'
});
check('dead dishes hurt nobody and cost nothing: gunfire lights them, and a lit one wipes nearby fire but no amber',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.relay));if(!stage)return 'no dishes yet';
  const update=game.slice(game.indexOf('  function updateDish('),game.indexOf('  const RING_SPEED='));assert.ok(!/strikeStageHazard|damage\(player/.test(update),'a dish cannot hurt');
  let lit=0,wiped=0;
  for(const shoot of [false,true])for(const post of [false,true]){
    const {api:a}=production(2026);a.rhythmSetup(stage.id,post);const rows=new Set(),seen=new Set();
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      a.player.inv=9;a.player.x=145;a.enemies.length=0;a.enemyShots.length=0;
      for(const h of a.stageHazards)if(h.type==='dish'){
        seen.add(h);rows.add(h.row);assert.ok(h.y-h.r>=110&&h.y+h.r<=H-110,'stands in reach');
        if(shoot&&!h.on&&h.x<W-70){
          for(let i=0;i<5;i++)a.shots.push({x:h.x,y:h.y,vx:0,vy:0,r:4,d:1});
          a.enemyShots.push({x:h.x-60,y:h.y,vx:0,vy:0,r:4,damage:1},{x:h.x-60,y:h.y+20,vx:0,vy:0,r:4,damage:1,pressureLance:true},{x:h.x-400,y:h.y,vx:0,vy:0,r:4,damage:1});
          const [near,amber,far]=a.enemyShots;for(let i=0;i<60;i++){a.player.inv=9;a.enemies.length=0;a.update(step)}
          assert.ok(h.on>0,'it lights');lit++;assert.ok(near.dead&&!amber.dead&&!far.dead,'only ordinary fire close by');wiped++
        }
      }
      a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break
    }
    assert.equal(seen.size,post?6:8,'dishes met');for(const row of rows)assert.equal(row.paid,shoot?100*row.count:undefined)
  }
  return `${lit} lit, ${wiped} rings`
});
check('every signal pulse has a straight way through, marked first, that an ordinary ship can reach',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.hazard==='rings'));if(!stage)return 'no pulses yet';
  let pulses=0,slowest=9;
  for(const seed of [11,1103,2026,7349,90210,515]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,false,17);
    for(let tick=0;tick<31*120-2;tick++){
      bare(a);a.player.x=170;const rings=a.stageHazards.filter(h=>h.type==='ring'&&!h.dead&&(h.warn>0||h.radius<Math.hypot(a.player.x-h.ox,a.player.y-h.oy)+20));
      const next=rings.sort((p,q)=>p.warn-q.warn||q.radius-p.radius)[0];
      // Never faster than the ship flies with no gear, and never before the marks appear.
      if(next){const want=next.oy+(a.player.x-next.ox)*next.uy/next.ux,go=want-a.player.y;a.player.y+=Math.max(-200*step,Math.min(200*step,go))}
      a.update(step);if(a.miniBoss)break;
      for(const h of a.stageHazards)if(h.type==='ring'){if(!seen.has(h)){seen.add(h);pulses++;slowest=Math.min(slowest,h.warn);assert.ok(h.gap>=150,'gap '+h.gap)}assert.ok(!h.hit,'touched by a pulse at '+a.t)}
    }
  }
  assert.ok(pulses>=12&&slowest>=1.25,`${pulses} pulses, ${slowest} s`);return `${pulses} pulses, marked ${slowest.toFixed(1)} s ahead`
});
check('a falling mast stays under the curve it draws, and flattens what is beneath it',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.wild.includes('masts')));if(!stage)return 'no masts yet';
  let masts=0;
  for(const seed of [11,1103,2026,7349,90210,515])for(const post of [false,true]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);
    for(let tick=0;tick<(post?36:18)*120-2;tick++){
      bare(a);a.player.x=170;a.player.y=H-352;a.update(step);if(a.stageApexIntro>=0)break;
      for(const h of a.stageHazards)if(h.type==='mast'){if(!seen.has(h)){seen.add(h);masts++;assert.ok(h.warn>=1.35)}assert.ok(!h.hit,'reached above its curve')}
    }
  }
  assert.ok(masts>=6,'masts '+masts);return masts+' masts'
});
check('the echo comes on every flight, flies your own rows a moment late, never rams you and can be shot down',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>(zone.beats||[]).some(beat=>beat.kind==='echo')));if(!stage)return 'no echo yet';
  let echoes=0,off=0;
  for(const seed of [11,1103,2026,7349,90210,515])for(const post of [false,true]){
    const {api:a}=production(seed),rows=[];a.rhythmSetup(stage.id,post,post?0:12);let met=0,fallen=0;
    for(let tick=0;tick<36*120-2;tick++){
      a.player.inv=9;a.player.x=170;a.player.y=H/2+120*Math.sin(tick*.011);rows.push(a.player.y);a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;
      const h=a.stageHazards.find(h=>h.type==='echo'&&!h.dead);if(!h)continue;
      if(!h.counted){h.counted=true;met++;echoes++;assert.ok(h.warn>=1.3)}
      assert.ok(h.x>a.player.x+300,'keeps its distance');
      if(h.warn<=0&&h.active>1&&h.active<5.4)off=Math.max(off,Math.abs(h.y-rows[Math.max(0,rows.length-1-Math.round(1.5*120))]));
      if(h.warn<=0&&h.active<2){for(let i=0;i<14;i++)a.shots.push({x:h.x,y:h.y,vx:0,vy:0,r:4,d:1});a.update(step);rows.push(a.player.y);assert.ok(h.dead,'it can be shot down');fallen++}
    }
    assert.ok(met>=1,`seed ${seed} ${post?'after':'before'} the elite met no echo`);assert.equal(fallen,met)
  }
  assert.ok(off<40,'follows your rows within '+off);return `${echoes} echoes, within ${Math.round(off)} px of the rows you flew`
});
const eventsIn=(stage,kind)=>stage.zones.some(zone=>zone.wild.includes(kind)||(zone.beats||[]).some(beat=>beat.kind===kind));
check('every flare and every toll marks a safe row first, one a slow ship can reach, and it really is safe there',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'storm'));if(!stage)return 'no flares yet';
  const met={sun:0,toll:0};let soonest=9,caught=0;
  for(const seed of [11,1103,2026,7349,90210,515])for(const post of [false,true])for(const still of [false,true]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);let y=H/2;
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      bare(a);a.player.x=170;const h=a.stageHazards.find(h=>h.type==='storm'&&!h.dead);
      // The row moves, so read it from where the safe edge is drawn: base, way and distance.
      if(h&&!still){
        const whole=h.full+1.5,age=h.warn>0?h.full-h.warn:whole-h.active,u=Math.max(0,Math.min(1,(age-1)/(whole-1))),rows=h.rows.map(row=>row.y+row.way*row.run*u*u*(3-2*u));
        const want=rows.sort((p,q)=>Math.abs(p-y)-Math.abs(q-y))[0];y+=Math.max(-200*step,Math.min(200*step,want-y))
      }else if(!h)y+=Math.max(-200*step,Math.min(200*step,H/2+150*Math.sin(tick*.004+seed)-y));
      a.player.y=y;a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;
      if(!h)continue;if(!seen.has(h)){seen.add(h);if(!still)met[h.variant]++;soonest=Math.min(soonest,h.full);assert.ok(h.half*2>=130,'row '+h.half*2)}
      if(still){if(h.touched)caught++,h.touched=false,h.active=0}else assert.ok(!h.hit&&!h.touched,`${h.variant} reached its own safe row, seed ${seed}, ${a.t}`);
      // Harmless light must never point somewhere else while a storm is on.
      if(h.phase>.75)for(const ray of a.stageHazards)if(ray.type==='ray')assert.ok(ray.on<.05,'two kinds of light at once')
    }
    if(!post&&!still)assert.ok(seen.size>=2,'flares '+seen.size);if(post&&!still)assert.ok(seen.size>=2,'tolls '+seen.size)
  }
  assert.ok(soonest>=2,'warned '+soonest);assert.ok(caught>=6,'a ship that ignores them is caught '+caught);return `${met.sun} flares, ${met.toll} tolls, marked ${soonest.toFixed(1)} s ahead`
});
check('open sunlight hurts nobody and only fills the emitter',()=>{
  const from=game.indexOf('  function addRays('),to=game.indexOf('  const STORM_TIME=');if(from<0)return 'no sunlight yet';
  assert.ok(!/strikeStageHazard|damage\(/.test(game.slice(from,to)),'light cannot hurt');
  const update=game.slice(game.indexOf('  function updateSunlight('),game.indexOf('  function updateStormCall('));assert.ok(!/player\.hp|damage\(|state=/.test(update),'the gauges only report')
});
check('a plasma loop is drawn first, and both under it and over it stay open',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'loops'));if(!stage)return 'no loops yet';
  let loops=0,room=999,touched=0;
  for(const seed of [11,1103,2026,7349,90210,515,77,4242])for(const way of ['under','over','line']){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,false,17);let y=H/2;
    for(let tick=0;tick<31*120-2;tick++){
      bare(a);a.player.x=170;const h=a.stageHazards.find(h=>h.type==='loop'&&!h.dead),top=h?h.floor-h.ry*Math.sqrt(Math.max(0,1-((170-h.x)/h.rx)**2)):0;
      const want=!h?H/2:way==='under'?H-70:way==='over'?Math.max(40,h.floor-h.ry-70):top;y+=Math.max(-200*step,Math.min(200*step,want-y));a.player.y=y;a.update(step);if(a.miniBoss)break;
      for(const loop of a.stageHazards)if(loop.type==='loop'){
        if(!seen.has(loop)){seen.add(loop);if(way==='under')loops++;assert.ok(loop.warn>=1.35);room=Math.min(room,loop.ry-23,H-loop.ry+14-11)}
        if(way==='line')touched+=loop.hit?1:0;else assert.ok(!loop.hit,`${way} the loop is not safe, seed ${seed}, ${a.t}`)
      }
    }
  }
  assert.ok(loops>=6,'loops '+loops);assert.ok(room>=110,'room '+room);assert.ok(touched>0,'a ship on the line is hit');return `${loops} loops, ${Math.round(room)} px or more on each side`
});
check('a burning glass keeps to the line it drew, and stepping off that line is enough',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'lens'));if(!stage)return 'no burning glass yet';
  let spots=0,touched=0;
  for(const seed of [11,1103,2026,7349,90210,515])for(const dodge of [true,false]){
    const {api:a}=production(seed),known=new Map();a.rhythmSetup(stage.id,false);let y=H/2;
    for(let tick=0;tick<18*120-2;tick++){
      bare(a);a.player.x=170;const h=a.stageHazards.find(h=>h.type==='lens'&&!h.dead);
      const want=!h?H/2:dodge?(h.row>H/2?h.row-95:h.row+95):h.row;y+=Math.max(-200*step,Math.min(200*step,want-y));a.player.y=y;a.update(step);
      for(const l of a.stageHazards)if(l.type==='lens'){
        if(!known.has(l)){known.set(l,[l.row,l.from]);if(dodge)spots++;assert.ok(l.warn>=1.35)}assert.deepEqual([l.row,l.from],known.get(l),'the line never moves');
        if(dodge)assert.ok(!l.hit,`off the line but burned, seed ${seed}, ${a.t}`);else touched+=l.hit?1:0
      }
    }
  }
  assert.ok(spots>=4,'spots '+spots);assert.ok(touched>0,'a ship on the line is burned');return spots+' burning spots'
});
const bodyOf=name=>{const from=game.indexOf('  function '+name+'(');assert.ok(from>0,name);return game.slice(from,game.indexOf('\n  function ',from+20))};
check('the swarm that pushes hurts nobody, comes on every flight, and after the first time always leaves a gap',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'herd'));if(!stage)return 'no herd yet';
  assert.ok(!/strikeStageHazard|damage\(/.test(bodyOf('updateHerd')),'pushing never hurts');
  let walls=0,gaps=0,far=0,slipped=0;
  for(const seed of [11,1103,2026,7349])for(const post of [false,true])for(const slip of [false,true]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);let y=H/2;a.player.x=170;
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      bare(a);a.player.inv=9;const h=a.stageHazards.find(h=>h.type==='herd'&&!h.dead);
      const want=h&&slip&&h.gap>0?h.gap:H/2;y+=Math.max(-200*step,Math.min(200*step,want-y));a.player.y=y;a.player.x+=Math.max(-240*step,Math.min(240*step,170-a.player.x));
      const before=a.player.x;a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;if(!h)continue;
      if(!seen.has(h)){
        seen.add(h);walls++;assert.ok(h.warn>=1.4,'marked first');const rows=h.ships.map(ship=>ship.y);
        if(h.gap>0){gaps++;assert.ok(Math.min(...rows.filter(y=>y>h.gap))-Math.max(...rows.filter(y=>y<h.gap))>=150,'the gap is wide enough')}
      }
      assert.ok(h.warn<=0||Math.abs(a.player.x-before)<4,'nobody is pushed before it arrives');
      const edge=a.stageHazards.find(o=>o.type==='horizon'&&!o.dead);far=Math.max(far,a.player.x);
      // A ship that only gives way must still fit between the swarm and the edge.
      if(edge)assert.ok(edge.reach-a.player.x>90,'crushed between them at '+a.player.x);
      if(slip&&h.slipped&&!h.counted){h.counted=true;slipped++}
    }
    assert.ok(seen.size>=(post?1:2),`walls ${seen.size}, seed ${seed}, ${post}`)
  }
  assert.ok(gaps>=4&&slipped>=4,`gaps ${gaps}, slipped ${slipped}`);return `${walls} walls, ${gaps} with a gap, ${slipped} slipped through, pushed as far as ${Math.round(far)}`
});
check('clock hands, gears, falling wrecks, orbiting rocks and the edge stay inside their marks: a slow ship that reads them is safe',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'hands'));if(!stage)return 'none yet';
  const kinds=['hand','gear','infall','horizon','moon'],met={},caught={};
  for(const seed of [11,1103,2026,7349,90210,515,77,4242])for(const post of [false,true])for(const careful of [true,false]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);let y=H/2;a.player.x=170;
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      bare(a);const px=a.player.x,live=a.stageHazards.filter(h=>!h.dead&&!(h.warn>0&&h.type==='moon'));
      if(careful&&tick%4===0){
        const bad=row=>live.some(h=>h.type==='hand'?(h.top?row<h.y+h.long+26:row>h.y-h.long-26):h.type==='gear'?h.x-px<h.r+330&&h.x-px>-h.r-40&&Math.abs(row-h.y)<h.r+26:h.type==='infall'?h.x<px+70&&Math.abs(row-h.y)<h.r+26:h.type==='well'?Math.abs(h.x-px)<250&&Math.abs(row-h.y)<(live.some(m=>m.host===h)?146:80):false);
        let best=1e9;a.goal=a.player.y;for(let row=62;row<=H-62;row+=8)if(!bad(row)&&Math.abs(row-a.player.y)<best){best=Math.abs(row-a.player.y);a.goal=row}
      }
      a.player.y+=careful?Math.max(-200*step,Math.min(200*step,a.goal-a.player.y)):Math.max(-200*step,Math.min(200*step,H/2+120*Math.sin(tick*.005+seed)-a.player.y));
      if(careful)a.player.x+=Math.max(-240*step,Math.min(240*step,170-a.player.x));
      a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;
      for(const h of a.stageHazards)if(kinds.includes(h.type)){
        if(!seen.has(h)){seen.add(h);if(careful)met[h.type]=(met[h.type]||0)+1;if(h.type!=='moon')assert.ok(h.warn>=1.35,h.type+' warned '+h.warn)}
        if(h.hit){if(careful)assert.fail(`${h.type} hit a careful ship, seed ${seed}, ${post?'after':'before'} the elite, ${(tick*step).toFixed(1)} s, ship ${Math.round(a.player.x)},${Math.round(a.player.y)}, danger ${Math.round(h.x)},${Math.round(h.y)}`);caught[h.type]=(caught[h.type]||0)+1}
      }
    }
  }
  for(const kind of kinds)assert.ok(met[kind]>=2,kind+' met '+met[kind]);assert.ok(Object.keys(caught).length>=3,'a careless ship is caught '+JSON.stringify(caught));
  return Object.entries(met).map(([k,n])=>n+' '+k).join(', ')+'; careless ships were caught by '+Object.keys(caught).join(', ')
});
check('slow time and the clock at home hurt nobody: fire crawls inside, the ship does not',()=>{
  const stage=rebuilt.find(stage=>stage.zones.some(zone=>zone.clock));if(!stage)return 'no clock yet';
  for(const name of ['updatePocket','slowTime','updateKiteClock'])assert.ok(!/strikeStageHazard|damage\(|player\.(hp|speed|x|y)\s*[-+]?=|state=/.test(bodyOf(name)),name+' only reports');
  assert.ok(!/strikeStageHazard|damage\(|player\.hp|state=/.test(bodyOf('updateHoleHold')),'The hole only holds the ship while they talk');
  let last=0;for(const zone of stage.zones){assert.ok(zone.clock.range[0]>=last&&zone.clock.range[1]>zone.clock.range[0]&&(zone.clock.fight||zone.clock.range[1])<28,'the hours run forward');last=zone.clock.range[1]}
  const {api:a}=production(11);a.rhythmSetup(stage.id,false,18.5);let pocket;
  for(let tick=0;tick<1200&&!(pocket&&pocket.x<700);tick++){bare(a);a.player.inv=9;a.player.x=170;a.player.y=80;a.update(step);pocket=a.stageHazards.find(h=>h.type==='pocket')}
  assert.ok(pocket,'a pocket comes');a.stageHazards.splice(0,a.stageHazards.length,pocket);a.enemies.length=a.enemyShots.length=0;
  const make=(x,y)=>({x,y,vx:-200,vy:0,r:4,damage:1}),inside=make(pocket.x+40,pocket.y),outside=make(pocket.x+40,pocket.y>H/2?70:H-70),from=[inside.x,outside.x];a.enemyShots.push(inside,outside);
  a.player.x=pocket.x;a.player.y=pocket.y-60;const ship=a.player.x;for(let tick=0;tick<48;tick++){a.player.inv=9;a.enemies.length=0;a.update(step)}
  const slow=from[0]-inside.x,fast=from[1]-outside.x;assert.ok(slow<fast*.45&&slow>fast*.25,`inside ${slow}, outside ${fast}`);assert.ok(Math.abs(a.player.x-ship)<1,'the ship keeps its place');
  return `fire crosses it at ${Math.round(slow/fast*100)}% speed`
});
check('Mission 1 keeps every hand-written wave: same ships, same moment, same row',()=>{
  let waves=0;
  for(const seed of [11,2026])for(const post of [false,true]){
    const log=make=>{
      const {api:a}=make(seed),known=new Set(),births=[];a.rhythmSetup(1,post);
      for(let tick=0;tick<(post?36:48)*120-2;tick++){
        a.player.inv=9;a.update(step);
        for(const e of a.enemies)if(!known.has(e)){known.add(e);if(!e.lurk)births.push([tick,e.type,e.role,Math.round(e.originY*100)/100,e.maxHp,e.speed].join())}
      }
      return births
    };
    const before=log(authoredOnly),after=log(production);assert.ok(before.length>50);assert.deepEqual(after,before);waves+=after.length
  }
  return waves+' ships compared'
});
check('gold marks armored turrets and special hunters, never ordinary wings, drones or ambushers',()=>{
  const from=game.indexOf("  const nightHunters="),to=game.indexOf('  const nightRaster=');assert.ok(from>0&&to>from);
  const tough=vm.runInNewContext(game.slice(from,to)+';toughEnemy');let gold=0,plain=0;
  for(const stage of stages)for(const post of [false,true]){
    const {api:a}=production(2026),known=new Set();a.rhythmSetup(stage.id,post);
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      a.player.inv=9;a.update(step);
      for(const e of a.enemies)if(!known.has(e)){
        known.add(e);const hunter=['wake-jackal','bell-tender','iris-scarab','splice-moth'].includes(e.combatRole),want=hunter||e.type==='turret'&&!e.lurk;
        assert.equal(tough(e),want,`${stage.name}: ${e.type} ${e.combatRole||''} ${e.maxHp}`);if(want)gold++;else plain++
      }
      if(a.miniBoss||a.stageApexIntro>=0)break
    }
  }
  assert.ok(gold>10&&plain>gold*3,`${gold} gold, ${plain} plain`);return `${gold} gold, ${plain} plain across ${stages.length} missions`
});
check('the conducted volley is called before it fires, one row at a time, and always leaves time to reach the next free row',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'cue'));if(!stage)return 'none yet';
  const rows=[95,H/2,H-95];let calls=0,fired=0,still=0,reader=0,stillHits=0;
  for(const seed of [11,1103,2026,7349,90210,515])for(const post of [false,true])for(const reads of [true,false]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);let y=H/2;a.player.x=145;
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      bare(a);const h=a.stageHazards.find(h=>h.type==='cue'&&!h.dead);
      if(reads&&h){
        // A slow ship. It only ever steps out of the row that is next, into the nearest one.
        const now=h.order.findIndex((row,i)=>h.phase<h.show+i*.84+.36),row=h.order[now];
        const free=[0,1,2].filter(k=>k!==row).sort((p,q)=>Math.abs(rows[p]-y)-Math.abs(rows[q]-y))[0];
        y+=Math.max(-320*step,Math.min(320*step,(now<0?H/2:rows[free])-y))
      }else y+=Math.max(-320*step,Math.min(320*step,H/2-y));
      a.player.y=y;const before=a.player.hp;a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;if(!h)continue;
      if(!seen.has(h)){
        seen.add(h);calls++;assert.ok(h.warn>=2.2,'called out first: '+h.warn);assert.ok(h.order.length>=3&&new Set(h.order).size===3,'every row is used');
        h.order.forEach((row,i)=>assert.ok(!i||row!==h.order[i-1],'never the same row twice running'));
        assert.ok(!a.stageHazards.some(o=>o!==h&&!o.dead&&!(o.type==='debris'&&o.x<W*.4)&&o.type!=='taps'),'it has the field to itself')
      }
      if(h.warn>0)assert.ok(!h.hit,'no harm during the call');
      if(a.player.hp<before){if(reads)reader++;else stillHits++}
    }
    if(!reads)still++;fired+=seen.size
  }
  assert.ok(calls>=24,'calls '+calls);assert.equal(reader,0,'a ship that reads the numbers is never hit, but was '+reader+' times');assert.ok(stillHits>=calls/2,'staying put is punished: '+stillHits);
  return `${calls} volleys, reader hit ${reader} times, a ship that stays put ${stillHits}`
});
check('in the blackout the lights fail with a warning, ships stop in the headlights, and the dark always ends',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'blackout'));if(!stage)return 'none yet';
  const lamp="window.StarfighterBiomes?.create({W,H,image:zoneImage,story:storyArt})||null";assert.ok(productionSource.includes(lamp));
  const lit=factory(productionSource.replace(lamp,"new Proxy({},{get:(_,key)=>key==='lit'?(beam,x,y)=>x>beam.x&&Math.abs(y-beam.y)<70?1:0:key==='darkness'?()=>conductor.out:()=>null})"),'production');
  let nights=0,held=0,crept=0,longest=0;
  for(const seed of [11,1103,2026,7349])for(const post of [false,true]){
    const {api:a}=lit(seed),seen=new Set();a.rhythmSetup(stage.id,post);let dark=0;
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      a.player.inv=9;a.player.x=145;a.player.y=H/2;const spots=new Map(a.enemies.filter(e=>e.dread&&!e.dead).map(e=>[e,e.x]));a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;
      const h=a.stageHazards.find(h=>h.type==='blackout'&&!h.dead);
      if(h&&!seen.has(h)){seen.add(h);nights++;assert.ok(h.warn>=1,'the lights flicker first');assert.ok(!a.enemies.some(e=>e.dread&&!e.dead),'nothing is waiting before the lights fail')}
      for(const [e,x] of spots)if(!e.dead&&!e.dread.over){if(e.dread.seen>=1&&e.x<W-20&&e.dread.pace<1){held++;assert.ok(Math.abs(e.x-x)<.02,'lit ships hold still')}else if(e.dread.seen<=0&&x-e.x>1)crept++}
      dark=a.rhythmConductor.out>.2?dark+step:0;longest=Math.max(longest,dark)
    }
  }
  assert.ok(nights>=6,'blackouts '+nights);assert.ok(held>200&&crept>200,`held ${held}, crept ${crept}`);assert.ok(longest<8,'dark for '+longest);
  return `${nights} blackouts, never longer than ${longest.toFixed(1)} s`
});
check('two taps hold every ship and shot still, and nothing is hit or lost while they do',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'taps'));if(!stage)return 'none yet';let holds=0,frozen=0,drift=0;
  for(const seed of [11,2026,90210]){
    const {api:a}=production(seed);a.rhythmSetup(stage.id,true);let was=0;
    for(let tick=0;tick<36*120-2;tick++){
      a.player.inv=9;a.player.x=145;a.player.y=H/2+120*Math.sin(tick*.01);
      const calm=a.rhythmConductor.hush>.05,before=calm?[...a.enemies,...a.enemyShots].filter(o=>!o.dead&&o.x<W).map(o=>[o,o.x,o.y]):[];
      a.update(step);if(a.stageApexIntro>=0)break;
      if(!was&&a.rhythmConductor.hush>0)holds++;was=a.rhythmConductor.hush;
      for(const [o,x,y] of before)if(!o.dead){frozen++;o.pin??={x,y,hold:holds};if(o.pin.hold!==holds)o.pin={x,y,hold:holds};drift=Math.max(drift,Math.hypot(o.x-o.pin.x,o.y-o.pin.y))}
    }
  }
  assert.equal(holds,6);assert.ok(frozen>2000,'frozen '+frozen);assert.ok(drift<4,'drifted '+drift);return `${holds} holds, nothing moved more than ${drift.toFixed(1)} px`
});
check('ships on wires mirror the player after a moment, and stay on the field',()=>{
  const stage=rebuilt.find(stage=>eventsIn(stage,'strings'));if(!stage)return 'none yet';let puppets=0,mirrored=0,looked=0;
  for(const seed of [11,2026])for(const post of [false,true]){
    const {api:a}=production(seed),seen=new Set();a.rhythmSetup(stage.id,post);
    for(let tick=0;tick<(post?36:48)*120-2;tick++){
      a.player.inv=9;a.player.x=145;a.player.y=H/2+150*Math.sin(tick*.004);a.update(step);if(a.miniBoss||a.stageApexIntro>=0)break;
      for(const e of a.enemies)if(e.wire&&!e.dead){if(!seen.has(e)){seen.add(e);puppets++}assert.ok(e.y>=50&&e.y<=H-50,'on the field');if(Math.abs(a.player.y-H/2)>110&&e.x<W-60&&a.rhythmConductor.hush<=0){looked++;if((e.y-H/2)*(a.player.y-H/2)<0)mirrored++}}
    }
  }
  assert.ok(puppets>=16&&mirrored>looked*.85,`${puppets} puppets, ${mirrored}/${looked} mirrored`);return `${puppets} ships on wires`
});
check('the last button waits as long as the player needs, ignores a held trigger, and only then sends the signal',()=>{
  const {api:a}=production(2026);a.setWave(10);a.makeBoss();a.handleBossDefeat(a.boss);a.keys.add('Space');
  assert.ok(a.rhythmHold,'the story waits');for(let i=0;i<120*6;i++)a.update(step);
  assert.equal(a.rhythmHold.armed,false,'still held down from the fight');assert.equal(a.rhythmSend(),false);a.keys.delete('Space');
  for(let i=0;i<120*90;i++){a.update(step);assert.ok(!a.enemies.length&&!a.enemyShots.length&&!a.stageHazards.length,'nothing can hurt anyone here')}
  assert.ok(a.rhythmHold&&a.rhythmHold.armed&&!a.rhythmHold.sent,'ninety seconds later it is still waiting');
  assert.equal(a.rhythmSend(),true);assert.equal(a.rhythmSend(),false,'once is enough');for(let i=0;i<120*4;i++)a.update(step);assert.ok(!a.rhythmHold,'the story goes on')
});
check('boss practice, Rush and Flight School keep their fights free of random dangers',()=>{
  const update=game.slice(game.indexOf('  function updateStageHazards(dt){'),game.indexOf('for(const h of stageHazards){h.life-=dt'));
  assert.match(update,/if\(bossLab&&!bossLabLevel\)return/);assert.match(update,/approach=!storyLevel&&!boss&&!miniBoss/);
  assert.ok(update.indexOf('updateWildHazards(dt)')>update.indexOf('currentFieldBeat().hazards'));
  assert.match(update,/stage\.id===1&&fieldSpecialistsEnabled\(\)\)updateWildHazards/);
  const place=game.slice(game.indexOf('  function stageZoneIndex(){'),game.indexOf('  function stageZone(){'));
  assert.ok(place.indexOf('trainingSession')>0&&place.indexOf('return 0')<place.indexOf('return last'),'Flight School stays in the first place')
});
console.log(`${passed} biome checks passed, ${failed} failed`);process.exitCode=failed?1:0;
