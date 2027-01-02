'use strict';
const assert=require('node:assert/strict');
const {game,read}=require('./open-wide-fixture.cjs');

// A normal campaign in a separate mock browser supplies a real pilot and save.
assert.doesNotMatch(read('index.html'), /exodus-gore\.js/, 'Live gameplay must not load the gore overlay');
const original = game('?legacy');
assert.equal(original.film.launch, undefined);
original.api.start('story');
assert.ok(!original.api.story.art.gore, 'The original campaign has no gore overlay');
assert.equal(original.api.radioCalls()[0].voice, 'E.1');
original.api.profile.name = 'PERSISTENT PILOT';
original.api.saveProfile();
const before = new Map(original.storage);
assert.ok(before.has('starfighterProfileSlot1'));
// Follow the same pilot from the menu to the last report. Encounter mechanics
// and their individual checkpoint branches are exercised below.
{
  const old=game('?nointro',before);
  old.api.reloadPreview();
  assert.equal(old.api.radioCalls()[0].voice,'E.1','Original saves keep their original encounters');
  const run=game('?nointro',before),pilot=run.api;
  pilot.start('story');
  assert.equal(pilot.chapters.length,20);
  for(const level of pilot.chapters){
    const id=level.route;
    assert.equal(pilot.chapter.route,id,'Next storyboard '+id);
    assert.ok(pilot.checkpointValid(),'Entry point '+id);
    assert.ok(pilot.profile.checkpoint.enter,'Opening '+id+' '+pilot.state);
    run.film.launch();
    assert.equal(pilot.state,'playing');
    assert.equal(pilot.currentNumber,level.number);
    assert.equal(pilot.wave,level.wave);
    assert.ok(pilot.checkpointValid(),'Flight point '+id);
    assert.ok(!pilot.story?.art?.gore);
    pilot.update(1/60);pilot.draw();
    if(!level.story&&id!=='signal')pilot.runStats.normalBosses++;
    if(['vigil','embassy'].includes(id))pilot.runStats.epicBosses++;
    if(id==='signal')assert.equal(pilot.runStats.normalBosses,9);
    if(id==='flight')assert.equal(pilot.runStats.normalBosses,10);
    const resumed=game('?nointro',new Map(run.storage));
    resumed.api.reloadPreview();
    assert.equal(resumed.api.state,'playing','Reload '+id);
    assert.equal(resumed.api.chapter.route,id);
    resumed.api.update(1/60);resumed.api.draw();
    if(id==='opening'){
      const a=resumed.api;
      assert.ok(a.story.ships.length,'The first transport needs help from frame one');
      a.setTime(46);a.update(1/60);
      assert.ok(a.miniBoss?.intercept&&a.profile.checkpoint.elite&&a.checkpointValid(),'Scrapper checkpoint');
      a.goMenu();a.loadGame();
      assert.equal(a.story.step,'intercept');assert.equal(a.miniBoss.type,0);
      a.update(1/60);a.draw();
    }
    if(!level.story&&id!=='signal'){
      const a=resumed.api;
      a.setTime(48);a.update(1/60);
      assert.ok(a.miniBoss&&a.profile.checkpoint.elite&&a.checkpointValid(),id+' elite checkpoint');
      const build=[a.player.hp,a.player.shield,a.miniBoss.hp];
      a.goMenu();a.loadGame();
      assert.deepEqual([a.player.hp,a.player.shield,a.miniBoss.hp],build,'No duplicate repairs on reload');
      a.update(1/60);a.draw()
    }
    if(['meridian','tether','deadweight','signal'].includes(id)){
      resumed.api.loseChapter();
      assert.ok(resumed.api.checkpointValid(),'Continue after loss '+id);
      assert.ok(resumed.api.retryLastCheckpoint(),'Retry '+id);
      assert.equal(resumed.api.chapter.route,id);
      assert.equal(resumed.api.state,'playing')
    }
    // Missions 1 and 2 close with a film before the debrief.
    pilot.finishChapter();
    if(run.film.dive){const done=run.film.dive;delete run.film.dive;done()}
    assert.ok(pilot.profile.progress.chapters[id]);
    const next=pilot.chapters[level.index+1];
    if(next){
      assert.equal(pilot.profile.checkpoint.chapter,next.route);
      assert.ok(pilot.checkpointValid(),'Debrief '+id);
      const copy=game('?nointro',new Map(run.storage)),saved=JSON.stringify(copy.api.profile.checkpoint);
      copy.api.openMissionSelect();copy.api.startLevelReplay(copy.api.chapters[level.index]);
      copy.film.launch();
      if(id==='deadweight'){
        copy.api.loseChapter();assert.ok(copy.api.retryLastCheckpoint());
        assert.equal(copy.api.chapter.route,id)
      }
      copy.api.finishChapter();copy.film.onNext();
      assert.equal(copy.api.state,'missions');
      assert.equal(JSON.stringify(copy.api.profile.checkpoint),saved,'Replay must preserve '+id);
      copy.api.goMenu();copy.api.reloadPreview();assert.equal(copy.api.chapter.route,next.route)
    }
    run.film.onNext()
  }
  assert.equal(pilot.state,'menu');
  assert.equal(pilot.profile.checkpoint,null);
  assert.equal(pilot.profile.lastRun.result,'complete');
  assert.equal(pilot.profile.lastRun.normalBosses,10);
  assert.equal(pilot.profile.lastRun.epicBosses,2);
  assert.equal(pilot.profile.progress.normalBossesDefeated.filter(Boolean).length,10);
  pilot.start('rush');assert.equal(pilot.chapter,null);
  assert.equal(pilot.profile.checkpoint.mode,'rush');
  console.log('PASS 20 main-story launches, reports, resume, replays, original saves and Rush')
}
const preview = game('?opening', before), a = preview.api;
assert.equal(a.state, 'menu');
preview.film.launch();
assert.notEqual(a.profile.name, 'PERSISTENT PILOT');
assert.equal(a.profile.checkpoint.story, 'exodus');
assert.deepEqual(preview.storage, before, 'The real pilot must survive the preview launch');
const art = a.story.art;
assert.ok(!art.gore, 'The opening storyboard effects must not appear in combat');
console.log('PASS only ?opening selects the preview and it starts in a disposable pilot');

{
  const quick=game('?opening&scrapper',new Map(before));
  quick.film.launch();
  const q=quick.api;
  assert.ok(q.miniBoss?.intercept&&q.checkpointValid());
  assert.equal(q.story.step,'intercept');
  q.reloadPreview();
  assert.ok(q.miniBoss?.intercept,'Retry restores the interception');
  q.update(1/60);q.draw();
  assert.deepEqual(quick.storage,before);
}
const heard = [];
function step() {
  // Protect the test fighter while it waits for enemies, calls and shuttles.
  a.player.inv = 1;
  a.update(1/60);
  if (a.line && a.line.voice !== heard.at(-1)?.voice) heard.push(a.line);
}
function until(condition, seconds, label, follow) {
  for (let i = 0; i < 60*seconds && !condition() && a.state === 'playing'; i++) {
    if (follow) { a.player.x = follow.x; a.player.y = follow.y; }
    step();
  }
  assert.ok(condition(), label + ' (state ' + a.state + ', clock ' + a.time + ')');
}
function shoot([x,y], damage) {
  a.shots.push({x,y,vx:0,vy:0,r:5,d:damage,life:1,pierce:0});
  step();
}
// The same ship and arm state should render identically in the preview and campaign.
function checkOriginalEffects() {
  function trace(renderer) {
    const ctx = a.drawingContext;
    ctx.trace = [];
    try {
      renderer.glow({ctx,story:a.story,heroX:a.player.x,heroY:a.player.y});
      assert.ok(ctx.trace.length, 'Exodus drew the rescue scene');
      return ctx.trace.map(({op,args,image,alpha,composite}) => [op,...args,image?.src,alpha,composite]);
    } finally { ctx.trace = null; }
  }
  assert.deepEqual(trace(art), trace(original.api.story.art));
}

const first = () => a.enemies.find(e => e.rider && e.x < 830);
until(first, 4, 'First parasite enters at launch');
const rider = first();
assert.equal(rider.rider.host.kind, 'bus');
checkOriginalEffects();
shoot([rider.x,rider.y], 10);
assert.ok(rider.dead);
assert.equal(a.story.thanked, 1);
assert.ok(a.pickups.some(p => p.type === 'shield'));
assert.equal(a.debris.filter(d => d.color === rider.c).length, 8, 'Standard drone wreckage');
assert.equal(a.particles.filter(p => p.spark && p.c === rider.c).length, 14, 'Standard drone sparks');
checkOriginalEffects();
for (let i=0; i<90; i++) step();
checkOriginalEffects();
console.log('PASS the boarder uses the original sparks and debris and the freed ship stays clean');

until(() => a.miniBoss?.intercept, 46, 'Scrapper cuts off the ferry');
assert.equal(a.miniBoss.type,0);
until(() => a.miniBoss.weakOpen, 4, 'First exposed sockets');
const raider=a.miniBoss, escapes=a.story.thanked, scoreBefore=a.score;
assert.ok(raider.attackCycle>0);
a.draw();
shoot([raider.x+19,raider.y+5],100);
assert.ok(raider.weakNodes.some(n=>n.destroyed),'An aimed hit breaks a socket');
assert.ok(raider.intercept.out>=0&&a.score>=scoreBefore+500);
until(() => !a.miniBoss, 2, 'Scrapper flees');
assert.equal(a.story.thanked,escapes);
assert.equal(a.story.pods.length,0);
assert.ok(!a.profile.checkpoint.elite&&a.checkpointValid());
assert.equal(a.enemyShots.length,0);
until(() => a.story.zone === 1 && a.story.pods.length, 3, 'Lifepods appear');
console.log('PASS Scrapper checkpoint, first volley, core break, bonus and escape before the pod timer');
const saved = a.story.thanked;
assert.ok(saved >= 1);
const pod = a.story.pods[0];
until(() => pod.state === 'held', 3, 'Pick up a lifepod', pod);
until(() => a.story.buses.some(bus => bus.x < 720), 12, 'Rescue shuttle arrives');
const bus = a.story.buses[0];
until(() => a.story.carried > 0, 5, 'Player boards a lifepod', bus);
assert.ok(bus.covered && a.story.pulse, 'First delivery activates the shuttle screen');
const testShot = {x:bus.x+100,y:bus.y,vx:0,vy:0,r:4};
a.enemyShots.push(testShot);
step();
assert.ok(a.enemyShots.includes(testShot), 'A shot outside the pulse is still live');
until(() => testShot.dead, .2, 'Pulse reaches and intercepts the shot');
// Follow the next pair without bypassing pickup or boarding.
until(() => a.story.carried >= 4, 35, 'Four deliveries power Mercy Four', {
  get x(){return towTarget().x}, get y(){return towTarget().y}
});
function towTarget() {
  const s = a.story;
  return (s.pods.some(p=>p.state==='held') && s.buses.find(q=>q.stay>0 && q.x<q.goal+90)) ||
    s.pods.find(p=>p.state==='drift') || a.player;
}
until(() => a.story.zone === 2, 55, 'Hospital ship appears');
assert.equal(a.story.home, 12);
assert.equal(a.story.thanked, saved);
assert.equal(a.profile.checkpoint.stageClock, a.story.pack.TIME.last);
const rescuedPods = a.story.carried;
a.reloadPreview();
assert.equal(a.story.thanked, saved);
assert.equal(a.story.carried, rescuedPods);
assert.equal(a.story.home, 12);
console.log('PASS the player delivers a pod, the final shuttle collects the rest and rescue totals survive');

until(() => a.story.reach?.mode === 'aim', 35, 'Redlash telegraphs the first lunge');
const arc = () => art.armAt(a.story.reach,.5);
const warning = arc();
until(() => a.story.reach?.u > .49, 3, 'First claw reaches the middle of the warning arc');
assert.deepEqual(arc(), warning, 'The warning matches the live strike');
until(() => a.story.reach?.mode === 'hold', 1, 'Redlash grabs Mercy Four');
const arm = a.story.reach, hp = arm.hp, bossHp = a.boss.hp;
shoot(art.armAt(arm,.5), 1);
assert.equal(arm.hp, hp - 1);
assert.ok(arm.flash > 0, 'A nonlethal hit flashes the arm');
checkOriginalEffects();
shoot(art.armAt(arm,.5), hp);
assert.equal(a.story.reach, null);
assert.ok(a.story.release && Math.abs(a.story.release.strike-.5)<.08, 'Release tracks the hit on the arc');
assert.ok(a.boss.hp < bossHp, 'Breaking the grip still damages Redlash');
assert.ok(a.boss.weakOpen && a.story.counter > 1.7, 'The cut opens a firing window');
assert.equal(a.story.pulse.x, a.story.mercy.x, 'Mercy Four returns the favor after a reload');
assert.equal(a.debris.filter(d => d.color === '#7a1636').length, 9, 'Original arm debris');
checkOriginalEffects();
for (let i=0; i<90; i++) step();
assert.equal(a.story.release,null,'Cosmetic claw clears before the next reach');
assert.equal(a.debris.filter(d => d.color === '#7a1636').length, 0, 'Arm debris expires');
checkOriginalEffects();
console.log('PASS Redlash uses the original impact and arm break effects and Mercy Four stays clean');

// Force a retreat during the next grab. Its arm also falls away but the
// player gets credit only for the first one, severed with a cannon shot.
until(() => a.story.reach?.mode === 'hold', 12, 'Redlash grabs Mercy Four again');
a.boss.hp = a.boss.max*.49;
until(() => a.story.step === 'flee', 1, 'Wounded Redlash retreats');
assert.equal(a.story.reach, null);
checkOriginalEffects();
until(() => a.story.free, 35, 'Redlash retreats and Mercy Four gets away');
assert.ok(a.story.mercy.away);
assert.deepEqual(heard.map(call => call.voice), Array.from(a.radioCalls()).filter(call => !call.sound).map(call => call.voice));
assert.deepEqual([...new Set(heard.map(call => call.on))], ['start','glass','pods','warning','behind','safe']);
assert.ok(heard.some(call => call.on === 'safe' && !call.voice.startsWith('E.')), 'Preview radio replaces the old ending');
a.player.x = 850;
const pods = a.story.carried;
until(() => !a.story, 6, 'Exodus hands off to preview results');
// The mission ends on a film. The results come after it.
assert.ok(preview.film.dive);{const done=preview.film.dive;delete preview.film.dive;done()}
assert.equal(a.state, 'complete');
assert.equal(a.runActive, false);
const result = preview.film.result;
assert.equal(result.arms, 1);
assert.equal(result.ships, saved);
assert.equal(result.pods, pods);
assert.equal(result.kills, a.kills);
assert.ok(result.score > 0);
assert.deepEqual(preview.storage, before, 'The persistent checkpoint and garage have not changed');
console.log('PASS preview calls play in order and the results match the rescues without touching the original save');

// A heavy early volley cannot bypass the arm, even on a second run.
preview.film.launch();
assert.equal(a.story.thanked, 0);
assert.equal(a.story.carried, 0);
// Park by the last shuttle with empty tow cables. Its automatic sweep
// must rescue everyone without awarding personal delivery credit.
until(() => a.miniBoss?.intercept, 47, 'Second pass', {x:90,y:65});
until(() => !a.miniBoss, 16, 'Surviving without firing advances the rescue', {x:90,y:65});
until(() => a.story.buses.some(q=>q.sweep), 44, 'Last shuttle enters', {x:90,y:65});
const sweep=a.story.buses.find(q=>q.sweep);
until(() => a.story.zone===2, 8, 'Sweep finishes', sweep);
assert.equal(a.story.home,12);
assert.equal(a.story.carried,0);
until(() => a.story.reach?.mode === 'hold', 35, 'New run reaches Mercy Four');
a.boss.hp = 1;
step();
assert.equal(a.story.step, 'fight');
assert.equal(a.boss.hp,a.boss.max*.5);
shoot(art.armAt(a.story.reach,.46), 12);
until(() => a.story.step === 'flee', 1, 'The cut releases the anchor');
assert.equal(a.story.severed, 1);
assert.ok(!a.story.pulse, 'No extra pulse for automatic pickups');
assert.deepEqual(preview.storage, before);
console.log('PASS a fresh run resets rescue counts and requires a cut even with heavy body damage');

// Each mission tells the new story and only the new story. verify-last-signal.cjs checks every line.
function told(voices,least,name) {
  const old=[...voices].filter(id=>!/^LS\.\d{3}$/.test(id));
  assert.deepEqual(old,[],name+' still plays old lines');
  assert.ok(voices.size>=least,name+' told only '+voices.size+' lines');
}

const mission = game('?meridian', before), m = mission.api, lines = new Set();
function flyTo(done, seconds) {
  for(let n=0;n<seconds*120&&!done()&&m.state==='playing';n++){
    m.player.inv=1;
    m.update(1/120);
    if(m.line)lines.add(m.line.voice);
  }
  assert.ok(done(),'Unexpected stop at '+m.time+' in '+m.state);
}
function flyFor(seconds) {
  const end=m.time+seconds;
  flyTo(()=>m.time>=end,seconds+.1);
}
mission.film.launch();
assert.ok(!m.story&&m.trap);
assert.equal(m.zone,0);
flyTo(()=>m.zone===1,21);
flyTo(()=>m.miniBoss?.intro===0,37);
assert.equal(m.miniBoss.type,0);
m.miniBoss.hp=0;
flyTo(()=>m.zone===2,3);
assert.equal(m.profile.checkpoint.segment,'postElite');
m.reloadPreview();
assert.equal(m.zone,2);
flyTo(()=>m.boss?.intro<=0,46);
assert.equal(m.boss.type,0);
told(lines,7,'Shattered Meridian');
console.log('PASS Shattered Meridian plays three decks, Scrapper, checkpoint recovery and Redlash');

// A retry at the blast door restarts Redlash with both targets intact.
function beginDoor(){
  m.boss.hp=m.boss.max*.5;
  flyTo(()=>m.trap.active,1);
  flyFor(.6);
}
function shootBolt(y){
  m.player.y=y;
  m.fire(0);
  flyFor(.85)
}
beginDoor();
shootBolt(144);
m.reloadPreview();
assert.equal(m.trap.active,false);
flyTo(()=>m.boss?.intro<=0,11);
beginDoor();
assert.equal(m.trap.objective,'SHOOT BOTH YELLOW BOLTS');
m.player.dose=100;m.activateDelta();
assert.equal(m.boss.hp,m.boss.max*.5);
shootBolt(396);
assert.equal(m.trap.objective,'UPPER BOLT LEFT');
shootBolt(144);
flyTo(()=>m.trap.objective.includes('CYAN'),2);
flyTo(()=>m.trap.attempts===1,4);
assert.ok(!mission.film.resume);
flyTo(()=>m.trap.objective.includes('CYAN'),2);
shootBolt(270);
flyTo(()=>!!mission.film.resume,2);
assert.equal(mission.film.pinCount,1);
mission.film.resume();
assert.equal(m.boss.weakOpen,true);
assert.equal(m.boss.phase,2);
console.log('PASS door retries, Delta protection, timed lock, one storyboard and exposed heart');
m.boss.hp=0;
flyTo(()=>m.trap.lens,3);
m.player.x=m.trap.lens.x;m.player.y=m.trap.lens.y;
flyTo(()=>!!mission.film.dive,24);
mission.film.dive();
assert.equal(m.state,'complete');
assert.ok(m.trap.lens.got);
assert.equal(mission.film.result.locks,2);
assert.ok(mission.film.result.score>3750);
mission.film.launch();
assert.equal(m.zone,0);
assert.equal(m.trap.lens,null);
assert.equal(m.trap.attempts,0);
assert.deepEqual(mission.storage,before);
console.log('PASS lens recovery, Meridian results and fresh replay leave the pilot save unchanged');

const rail=game('?cinder',before),r=rail.api,dispatch=new Set(),hazards=new Set();
function chaseUntil(done,seconds){
  for(let n=0;n<seconds*120&&!done()&&r.state==='playing';n++){
    r.player.inv=1;
    r.update(1/120);
    for(const h of r.stageHazards)hazards.add(h);
    if(r.line)dispatch.add(r.line.voice)
  }
  assert.ok(done(),'Cinder Rail stopped at '+r.time+' in '+r.state);
}
rail.film.launch();
assert.ok(!r.story&&!r.trap&&r.train);
assert.equal(r.zone,0);
chaseUntil(()=>r.zone===1,23);
chaseUntil(()=>r.miniBoss?.intro===0,36);
assert.equal(r.miniBoss.type,1);
assert.equal([...hazards].filter(h=>h.type==='gate').length,3);
assert.equal([...hazards].filter(h=>h.type==='runner').length,5);
told(dispatch,5,'Cinder Rail');
r.miniBoss.hp=0;
chaseUntil(()=>r.train.active,3);
r.player.y=132;
r.fire(0);
chaseUntil(()=>r.train.misses===1,1.7);
assert.ok(!rail.film.resume);
chaseUntil(()=>r.train.open,4);
r.fire(0);
chaseUntil(()=>!!rail.film.resume,2.5);
assert.equal(rail.film.pinCount,1);
assert.ok(r.train.cleared&&!r.train.active);
rail.film.resume();
assert.equal(r.profile.checkpoint.segment,'postElite');
r.reloadPreview();
assert.equal(r.zone,2);
assert.ok(!r.train.active);
hazards.clear();
console.log('PASS Cinder Rail, Smelter, missed ladle, cyan shot, one press storyboard and furnace checkpoint');
chaseUntil(()=>r.boss?.intro<=0,46);
assert.equal(r.boss.type,2);
assert.equal([...hazards].filter(h=>h.type==='gate').length,5);
told(dispatch,7,'Cinder Rail');
r.reloadPreview();
chaseUntil(()=>r.boss?.intro<=0,11);
assert.equal(r.boss.type,2);
r.boss.hp=r.boss.max*.31;
chaseUntil(()=>dispatch.has('LS.059'),12);
r.boss.hp=0;
chaseUntil(()=>!!rail.film.dive,4);
assert.ok(!rail.film.result);
rail.film.dive();
assert.equal(r.state,'complete');
assert.equal(rail.film.result.pours,2);
assert.ok(rail.film.result.score>=4700);
rail.film.launch();
assert.equal(r.zone,0);
assert.equal(r.train.misses,0);
assert.ok(!r.train.cleared);
assert.deepEqual(rail.storage,before);
console.log('PASS Spindle retry, last-car reveal, Cinder report and replay preserve the campaign save');

const sea=game('?pelagic',before),p=sea.api,seen=new Set(),traffic=new Set();
function swimUntil(done,seconds,protect=true){
  for(let n=0;n<seconds*120&&!done()&&p.state==='playing';n++){
    if(protect)p.player.inv=1;
    p.update(1/120);
    for(const h of p.stageHazards)seen.add(h);
    if(p.line)traffic.add(p.line.voice)
  }
  assert.ok(done(),'Pelagic Trench stopped at '+p.time+' in '+p.state);
}
function swim(seconds,protect){
  const end=p.time+seconds;
  swimUntil(()=>p.time>=end,seconds+.1,protect)
}
sea.film.launch();
assert.ok(p.rescue&&!p.story&&!p.train&&!p.trap);
assert.equal(p.zone,0);
swimUntil(()=>p.zone===1,22);
swimUntil(()=>p.miniBoss?.intro===0,36);
assert.equal(p.miniBoss.type,2);
assert.equal([...seen].filter(h=>h.mine).length,29);
p.miniBoss.hp=0;
swimUntil(()=>p.zone===2,3);
assert.equal(p.profile.checkpoint.segment,'postElite');
p.reloadPreview();
assert.equal(p.zone,2);
swimUntil(()=>p.boss?.intro<=0,46);
assert.equal(p.boss.type,3);
assert.equal([...seen].filter(h=>h.variant==='bulkhead').length,5);
told(traffic,8,'Pelagic Trench');
console.log('PASS Pelagic minefields, Hound, bridge checkpoint, bulkheads and Razorgill');
function clampCar(){
  p.boss.hp=p.boss.max*.5;
  swimUntil(()=>p.rescue.active,.5);
  p.player.dose=100;p.activateDelta();
  assert.equal(p.boss.hp,p.boss.max*.5);
}
function retryWreck(){
  p.reloadPreview();
  assert.ok(!p.rescue.active&&!p.rescue.method);
  swimUntil(()=>p.boss?.intro<=0,11);
  assert.equal(p.boss.type,3);
  clampCar()
}
clampCar();
p.player.y=310;
swimUntil(()=>p.rescue.locked,3);
p.player.inv=0;p.player.shield=1;
swimUntil(()=>p.rescue.attempts===1,2,false);
assert.equal(p.player.shield,0);
assert.ok(!p.rescue.method);
swimUntil(()=>!p.rescue.locked,2);
p.player.y=190;
swimUntil(()=>p.rescue.locked,3);
p.player.y=320;p.player.inv=0;
const hull=p.player.hp;
swimUntil(()=>!p.rescue.active,3,false);
assert.equal(p.player.hp,hull);
assert.equal(p.rescue.method,'LANCE');
assert.ok(p.boss.weakOpen);
console.log('PASS missed lance, live beam damage, redirected lance and dodge into exposed phase two');
retryWreck();
swim(.65);
p.player.y=190;
for(let i=0;i<4&&!p.rescue.method;i++){p.fire(0);swim(.57)}
swimUntil(()=>!p.rescue.active,3);
assert.equal(p.rescue.method,'CANNON');
assert.equal(p.rescue.attempts,0);
p.boss.hp=0;
swimUntil(()=>!!sea.film.dive,4);
assert.ok(!sea.film.result);
sea.film.dive();
assert.equal(p.state,'complete');
assert.equal(sea.film.result.method,'CANNON');
sea.film.launch();
assert.equal(p.zone,0);
assert.ok(!p.rescue.method&&!p.rescue.active);
assert.deepEqual(sea.storage,before);
console.log('PASS cannon rescue, ending, replay and pilot save isolation');

const crystal=game('?vesper',before),v=crystal.api,prisms=new Set(),signals=new Set();
function glideUntil(done,seconds){
  for(let n=0;n<seconds*120&&!done()&&v.state==='playing';n++){
    v.player.inv=1;
    v.update(1/120);
    for(const h of v.stageHazards)prisms.add(h);
    if(v.line)signals.add(v.line.voice)
  }
  assert.ok(done(),'Crystal Vesper stopped at '+v.time+' in '+v.state);
}
function glide(seconds){
  const end=v.time+seconds;
  glideUntil(()=>v.time>=end,seconds+.1)
}
crystal.film.launch();
assert.ok(v.prism&&!v.story&&!v.train&&!v.rescue);
glideUntil(()=>v.zone===1,22);
glideUntil(()=>v.miniBoss?.intro===0,35);
assert.equal(v.miniBoss.type,3);
assert.equal([...prisms].filter(h=>h.variant==='prism').length,3);
assert.equal([...prisms].filter(h=>h.variant==='cavern').length,5);
v.miniBoss.hp=0;
glideUntil(()=>v.prism.active,3);
v.player.y=270;v.fire(0);
glideUntil(()=>v.prism.misses===1,6);
assert.equal(v.prism.lane,0);
assert.ok(!crystal.film.resume);
glide(.7);
const beforeLance=v.kills;
v.player.y=397;v.fire(0);
glideUntil(()=>!!crystal.film.resume,3.5);
assert.equal(v.kills,beforeLance+3);
assert.equal(v.prism.lane,397);
assert.equal(crystal.film.pinCount,1);
crystal.film.resume();
assert.equal(v.profile.checkpoint.segment,'postElite');
v.reloadPreview();
assert.equal(v.zone,2);
assert.equal(v.prism.lane,397);
glideUntil(()=>v.boss?.intro<=0,46);
assert.equal(v.boss.type,4);
assert.equal([...prisms].filter(h=>h.variant==='prism').length,10);
told(signals,8,'Crystal Vesper');
console.log('PASS cave gaps, Splinter, missed lamp, low rescue, ambush film and geode checkpoint');
function ringStart(){
  v.boss.hp=v.boss.max*.5;
  glideUntil(()=>v.prism.ring,.5);
  glide(.6);
  v.player.dose=100;v.activateDelta();
  assert.equal(v.boss.hp,v.boss.max*.5)
}
function shootRow(y){
  v.player.y=y;
  for(let i=0;i<2;i++){v.fire(0);glide(.38)}
  glide(.6)
}
ringStart();
shootRow(154);
assert.ok(v.prism.objective.includes('1 OF 3'));
v.reloadPreview();
assert.ok(!v.prism.broken&&!v.prism.ring);
glideUntil(()=>v.boss?.intro<=0,11);
ringStart();
assert.ok(v.prism.objective.includes('0 OF 3'));
for(const y of [386,270,154])shootRow(y);
assert.ok(v.prism.broken&&!v.prism.ring&&v.boss.weakOpen);
v.boss.hp=0;
glideUntil(()=>!!crystal.film.dive,4);
assert.ok(!crystal.film.result);
crystal.film.dive();
assert.equal(v.state,'complete');
assert.equal(crystal.film.result.light,'LOW');
crystal.film.launch();
assert.equal(v.zone,0);
assert.equal(v.prism.lane,0);
assert.ok(!v.prism.broken);
assert.deepEqual(crystal.storage,before);
console.log('PASS Thornwheel armor, three ring locks, retry, scan handoff and pilot save isolation');

const mill=game('?orchard',before),o=mill.api,machines=new Set(),crewCalls=new Set();
function millUntil(done,seconds){
  for(let n=0;n<seconds*120&&!done()&&o.state==='playing';n++){
    o.player.inv=1;
    o.update(1/120);
    for(const h of o.stageHazards)machines.add(h);
    if(o.line)crewCalls.add(o.line.voice)
  }
  assert.ok(done(),'Iron Orchard stopped at '+o.time+' in '+o.state);
}
function millFor(seconds){
  const end=o.time+seconds;
  millUntil(()=>o.time>=end,seconds+.1)
}
function cutLock(y){
  const rescued=o.mill.saved;
  o.player.y=y;
  // Fighters can intercept a shot on the first pass.
  for(let i=0;i<5&&o.mill.saved===rescued;i++){o.fire(0);millFor(.4)}
}
mill.film.launch();
assert.ok(o.mill&&!o.story&&!o.prism&&!o.rescue);
millFor(4.5);
cutLock(196);
assert.equal(o.mill.saved,1);
o.reloadPreview();
assert.equal(o.mill.saved,0);
millFor(4.5);
cutLock(196);
millUntil(()=>o.zone===1,16);
millUntil(()=>o.miniBoss?.intro===0,36);
assert.equal(o.miniBoss.type,4);
assert.equal([...machines].filter(h=>h.variant==='leg').length,4);
o.miniBoss.hp=0;
millUntil(()=>o.mill.active,3);
millFor(1);
assert.equal(o.mill.early,1);
assert.equal(o.mill.cargo.length,4);
assert.equal(o.zone,1);
assert.equal(o.profile.checkpoint.segment,'mission');
assert.ok(!mill.film.resume);
for(let n=0;n<5&&o.mill.saved<5;n++)cutLock(o.mill.cargo.find(p=>!p.open).y);
millUntil(()=>!!mill.film.resume,2);
assert.equal(o.mill.saved,5);
assert.equal(mill.film.pinCount,1);
mill.film.resume();
assert.equal(o.profile.checkpoint.segment,'postElite');
o.reloadPreview();
assert.equal(o.mill.saved,5);
assert.equal(o.mill.early,1);
assert.equal(o.zone,2);
console.log('PASS Iron Orchard, in-flight rescue, missed pods return, Briar and foreman checkpoint');
millUntil(()=>o.boss?.intro<=0,46);
assert.equal(o.boss.type,1);
told(crewCalls,10,'Iron Orchard');
function holdJaw(){
  o.boss.hp=o.boss.max*.5;
  millFor(.55);
  assert.equal(o.boss.phase,2);
  assert.ok(!o.mill.jaw);
  o.boss.hp=0;
  millUntil(()=>o.mill.jaw,.5);
  millFor(.7);
  o.player.dose=100;o.activateDelta();
  assert.equal(o.boss.hp,o.boss.max*.22)
}
function cutHinge(y){o.player.y=y;o.fire(0);millFor(.34);o.fire(0);millFor(.9)}
holdJaw();
cutHinge(377);
assert.ok(o.mill.objective.includes('1 OF 2'));
o.reloadPreview();
assert.ok(!o.mill.jaw);
millUntil(()=>o.boss?.intro<=0,11);
holdJaw();
assert.ok(o.mill.objective.includes('0 OF 2'));
cutHinge(296);
cutHinge(377);
millUntil(()=>!!mill.film.dive,4);
assert.ok(!mill.film.result);
mill.film.dive();
assert.equal(o.state,'complete');
assert.equal(mill.film.result.early,'1 / 4');
mill.film.launch();
assert.equal(o.mill.saved,0);
assert.equal(o.zone,0);
assert.deepEqual(mill.storage,before);
console.log('PASS both Splitjaw hinges, Delta protection, retry, roller handoff, replay and save isolation');
for(const [i,time,y] of [[1,4.5,196],[2,12,348],[3,20,244],[4,40.8,312]]){
  millUntil(()=>o.time>=time,24);
  cutLock(y);
  assert.equal(o.mill.saved,i,'First pass pod '+i)
}
millUntil(()=>o.miniBoss?.intro===0,16);
o.miniBoss.hp=0;
millUntil(()=>o.mill.active,3);
assert.equal(o.mill.early,4);
assert.equal(o.mill.cargo.length,1);
assert.equal(o.mill.cargo[0].id,4);
assert.deepEqual(mill.storage,before);
console.log('PASS all four first-pass rescues leave just the foreman at the hoist');

const throat=game('?hollow',before),h=throat.api,insideHazards=new Set(),insideCalls=new Set();
function throatUntil(done,seconds,protect=true){
  for(let i=0;!done()&&h.state==='playing'&&i<seconds*120;i++){
    if(protect)h.player.inv=1;
    h.update(1/120);
    for(const hazard of h.stageHazards)insideHazards.add(hazard);
    if(h.line)insideCalls.add(h.line.voice)
  }
  assert.ok(done(),'Hollow Engine stopped at '+h.time+' in '+h.state+' / '+h.optic.phase)
}
function throatFor(seconds){
  const end=h.time+seconds;
  throatUntil(()=>h.time>=end,seconds+.1)
}
throat.film.launch();
assert.ok(h.optic&&!h.story&&!h.mill&&!h.prism);
throatUntil(()=>h.miniBoss?.intro===0,56);
assert.equal(h.miniBoss.type,5);
assert.equal(h.zone,1);
h.miniBoss.hp=0;
throatUntil(()=>h.zone===2,4);
assert.equal(h.profile.checkpoint.segment,'postElite');
throatUntil(()=>h.boss?.intro<=0,48);
assert.equal(h.boss.type,5);
assert.ok([...insideHazards].some(x=>x.type==='claw'));
assert.equal([...insideHazards].filter(x=>x.type==='tide').length,2);
assert.equal([...insideHazards].filter(x=>x.variant==='organic').length,9);
told(insideCalls,8,'Hollow Engine');
console.log('PASS Hollow Engine, claws, teeth, both acid floods, Gullet and Undertow');
function startClamps(){
  h.boss.hp=h.boss.max*.5;
  throatFor(.72);assert.equal(h.boss.phase,2);assert.ok(!h.optic.phase);
  h.boss.hp=0;throatFor(.85);
  assert.equal(h.optic.phase,'cut');
  h.player.dose=100;h.activateDelta();
  assert.equal(h.boss.hp,h.boss.max*.32)
}
function cutClamp(y){h.player.y=y;throatFor(.12);h.fire(0);throatFor(.78)}
startClamps();
cutClamp(391);
assert.ok(h.optic.objective.includes('1 OF 3'));
h.reloadPreview();
assert.ok(!h.optic.phase);
throatUntil(()=>h.boss?.intro<=0,12);
startClamps();
assert.ok(h.optic.objective.includes('0 OF 3'));
for(const y of [270,391,149])cutClamp(y);
throatUntil(()=>h.optic.phase==='dodge',3);
h.player.shield=1;h.player.inv=0;
throatUntil(()=>h.optic.phase==='recoil',2,false);
assert.equal(h.player.shield,0,'Undertow hits once when you stay in its path');
assert.equal(h.optic.attempts,1);
throatUntil(()=>h.optic.phase==='dodge',4);
h.player.y=334;
throatUntil(()=>h.optic.phase==='blink',2);
throatUntil(()=>!!throat.film.dive,4);
assert.ok(!throat.film.result);
throat.film.dive();
assert.equal(h.state,'complete');
assert.equal(throat.film.result.lunges,2);
throat.film.launch();
assert.equal(h.optic.attempts,0);
assert.equal(h.zone,0);
assert.deepEqual(throat.storage,before);
console.log('PASS clamp order, checkpoint reset, failed lunge, dodge, blink, replay and pilot save isolation');

// Necropolis Relay uses the level's native dish pulses and delayed flight record.
{
  const run=game('?necropolis',before),a=run.api,seen=new Set(),calls=new Set();
  function until(done,seconds){
    for(let i=0;i<seconds*120&&a.state==='playing'&&!done();i++){
      a.player.inv=1;a.update(1/120);
      for(const hazard of a.stageHazards)seen.add(hazard);
      if(a.line)calls.add(a.line.voice)
    }
    assert.ok(done(),'Necropolis stopped at '+a.time+' / '+a.array.phase+' / '+a.array.lit)
  }
  function fly(seconds){
    const end=a.time+seconds;
    until(()=>a.time>=end,seconds+.1)
  }
  function light(y){
    const count=a.array.lit;
    a.player.y=y;fly(.1);
    for(let i=0;i<9&&a.array.lit===count;i++){a.fire(0);fly(.33)}
    assert.ok(a.array.lit>count,'Could not light dish at '+y)
  }
  run.film.launch();
  assert.ok(a.array&&!a.optic&&!a.story);
  until(()=>a.miniBoss?.intro===0,55);
  assert.equal(a.miniBoss.type,6);
  a.miniBoss.hp=0;
  until(()=>a.zone===2,4);
  assert.equal(a.profile.checkpoint.segment,'postElite');
  until(()=>a.array.phase==='bank',39);
  assert.equal(a.array.lit,0);
  assert.equal(a.stageHazards.length,3);
  assert.equal([...seen].filter(x=>x.type==='dish').length,17);
  for(const type of ['echo','gate','ring','mast'])assert.ok([...seen].some(x=>x.type===type),type);
  fly(3);
  for(const y of [402,137,270])light(y);
  assert.equal(a.array.lit,3);
  until(()=>a.boss?.intro<=0,11);
  assert.equal(a.boss.type,6);
  told(calls,14,'Necropolis Relay');
  a.reloadPreview();
  assert.equal(a.array.lit,3);
  until(()=>a.boss?.intro<=0,12);
  until(()=>a.stageHazards.some(x=>x.type==='mast'),6);
  a.boss.hp=a.boss.max*.5;fly(.9);assert.equal(a.boss.phase,2);
  a.boss.hp=0;
  until(()=>!!run.film.resume,3);
  assert.equal(run.film.pinCount,1);
  assert.ok(!run.film.dive);
  console.log('PASS Necropolis Relay, 14 moving dishes, fallback bank, Static, checkpoint and Shatterwing');
  run.film.resume();
  assert.equal(a.array.phase,'duel');
  a.player.y=148;fly(2);
  a.fire(0);fly(1.15);
  assert.equal(a.array.echo.hp,6,'The lock must be broken before the canopy is vulnerable');
  a.player.y=387;fly(.52);
  assert.equal(a.array.echo.y,148);
  assert.ok(a.enemyShots.some(s=>s.echo&&s.y===148&&s.vx<0),'Echo fires down the old lane');
  fly(.94);assert.equal(a.array.echo.y,148);
  fly(.085);assert.equal(a.array.echo.y,387);
  a.fire(0);fly(1.1);assert.ok(a.array.echo.hp<6);
  a.reloadPreview();
  assert.equal(a.array.phase,'duel');
  assert.equal(a.array.echo.hp,6);
  assert.equal(a.array.lit,3);
  a.player.y=330;fly(2);a.player.y=118;fly(1.75);
  assert.ok(!a.boss);
  for(let i=0;i<10&&!run.film.dive;i++){a.fire(0);until(()=>!!run.film.dive||a.shots.length===0,4)}
  assert.ok(run.film.dive&&!run.film.result);
  run.film.dive();
  assert.equal(a.state,'complete');
  assert.equal(run.film.result.dishes,3);
  run.film.launch();
  assert.equal(a.array.lit,0);assert.equal(a.array.phase,'');
  fly(9.3);
  light(194.4);
  assert.deepEqual(run.storage,before);
  console.log('PASS Echo, 1.5 second replay, cockpit hits, duel retry, finisher, moving dish and save isolation');
}

// Long Vigil shares the campaign station and Blight, with a separate raid director.
{
  const run=game('?vigil',before),a=run.api,heard=new Set(),hazards=new Set();
  function until(done,seconds,protect=true){
    for(let i=0;i<seconds*120&&a.state==='playing'&&!done();i++){
      if(protect)a.player.inv=1;
      a.update(1/120);
      assert.ok(!a.story.page);
      if(a.line)heard.add(a.line.voice);
      for(const h of a.stageHazards)hazards.add(h.type)
    }
    assert.ok(done(),'Vigil stopped at '+a.time+' / '+a.story.raid.phase)
  }
  function fly(seconds){
    const end=a.time+seconds;
    until(()=>a.time>=end,seconds+.1)
  }
  function shoot(y){a.player.y=y;fly(.1);a.fire(0)}
  function lure(y){
    shoot(y);
    until(()=>!!a.story.voice,1.4)
  }
  run.film.launch();
  assert.equal(a.profile.checkpoint.story,'vigil');
  until(()=>a.story.raid.phase==='lure',40);
  assert.equal(a.zone,1);
  fly(2);lure(174);fly(1.45);
  assert.ok(a.enemies.length>0&&a.enemies.every(e=>Math.abs(e.y-174)<58));
  a.player.inv=0;a.player.shield=1;
  until(()=>a.story.raid.hit,1,false);
  assert.equal(a.player.shield,0,'Staying in the beam should cost one shield');
  until(()=>!!run.film.resume,2);
  assert.equal(run.film.pinCount,1);
  assert.equal(a.enemies.length,0);
  run.film.resume();
  a.reloadPreview();
  assert.equal(a.zone,2);assert.equal(a.story.voices,1);
  until(()=>a.story.raid.phase==='lure',23);
  fly(1.8);lure(317);a.player.y=124;
  until(()=>a.zone===3,4);
  for(const kind of ['watch','debris','bulkhead','pod'])assert.ok(hazards.has(kind),kind);
  told(heard,10,'Long Vigil');
  console.log('PASS Long Vigil, two sterilizers, guard lure, beam damage, checkpoints and no page stops');
  a.reloadPreview();
  assert.equal(a.zone,3);assert.equal(a.story.voices,2);
  until(()=>a.boss?.intro<=0,9);
  assert.equal(a.boss.epicId,1);
  told(heard,11,'Long Vigil');
  for(const [phase,speaker,sac] of [[1,352,153],[2,143,334],[3,390,206]]){
    assert.equal(a.boss.phase,phase);
    a.boss.hp=a.boss.max*(1-phase*.25);
    until(()=>a.story.raid.phase==='guard',1);
    if(phase===1){
      shoot(sac);fly(1.2);
      assert.equal(a.story.raid.sac.hp,2,'Guardian blocks direct fire');
      lure(speaker);until(()=>a.story.raid.phase==='exposed',1);
      until(()=>a.story.raid.phase==='guard',5);
      assert.equal(a.boss.phase,1,'No free phase skip on timeout');
      assert.equal(a.story.speakers[0].rest,0)
    }
    lure(speaker);until(()=>a.story.raid.phase==='exposed',1);
    shoot(sac);fly(.28);a.fire(0);
    until(()=>a.boss.phase===phase+1&&a.boss.intro<=0,5)
  }
  a.boss.hp=0;
  until(()=>!!run.film.dive,3);
  assert.ok(!run.film.result);
  run.film.dive();
  assert.equal(run.film.result.calls,6);
  assert.equal(a.state,'complete');
  run.film.launch();
  assert.equal(a.zone,0);assert.equal(a.story.voices,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS Blight, guard timeout, three poison sacs, trace handoff, replay and save isolation')
}

// Silent Embassy uses the native hulls, guns, kill credits and Force guardians.
{
  const run=game('?embassy',before),a=run.api,raid=()=>a.story.raid;
  function until(done,seconds){
    for(let i=0;i<seconds*120&&a.state==='playing'&&!done();i++){
      a.player.inv=1;a.update(1/120)
    }
    assert.ok(done(),'Embassy stalled at '+a.time+' / '+raid().phase+' / '+raid().hits)
  }
  function fly(seconds){
    const end=a.time+seconds;
    until(()=>a.time>=end,seconds+.1)
  }
  run.film.launch();
  assert.equal(a.profile.checkpoint.story,'embassy');
  a.player.y=354;a.fire();fly(2);
  assert.equal(raid().fall,0,'Echo needs bait');
  a.player.y=125;fly(1.7);a.player.y=354;fly(.2);
  assert.ok(raid().lock);a.fire();
  until(()=>run.film.pinCount===1,4);
  run.film.resume();a.player.y=270;fly(.1);a.fire();fly(2);
  assert.equal(raid().cover.state,'spent');
  until(()=>a.zone===1,21);
  assert.ok(a.story.answers>=4);
  a.reloadPreview();assert.equal(a.zone,1);
  until(()=>raid().phase==='drop',21);
  a.player.y=102;fly(.2);
  for(let i=1;i<=3;i++){a.fire();fly(.85);assert.equal(raid().hits,i)}
  until(()=>raid().pass===2,3);
  assert.equal(run.film.pinCount,1,'Early drop must miss and offer another pass');
  a.fire();fly(.88);a.fire();fly(.88);
  assert.equal(raid().hits,2);
  until(()=>raid().wing[0].x<718,5);
  assert.ok(raid().ready);a.fire();
  until(()=>run.film.pinCount===2,4);
  const crushed=a.story.drops;
  assert.equal(crushed,8);
  run.film.resume();a.reloadPreview();
  assert.equal(a.story.drops,crushed);
  assert.equal(a.zone,2);
  until(()=>a.boss?.intro<=0,9);
  assert.equal(a.boss.epicId,0);
  // Fly on the boss's row and fire normal volleys all the way to each transition.
  function attack(){
    for(let i=0;i<480&&raid().phase==='court'&&!a.boss.ritual;i++){
      a.player.y=a.boss.y;a.fire();fly(.16)
    }
  }
  for(let phase=1;phase<=3;phase++){
    attack();
    until(()=>!!a.boss.ritual,1);
    assert.equal(a.escorts.length,phase===3?2:1);
    if(phase===1){
      a.boss.ritual.timer=.01;fly(.08);
      assert.equal(a.boss.ritual.result,null,'Guard cannot be skipped by waiting')
    }
    if(phase===2){a.togglePodMount();fly(.5)}
    for(let i=0;i<90&&a.boss.ritual?.result===null;i++){a.fire();fly(.16)}
    until(()=>a.boss.phase===phase+1&&a.boss.intro<=0,5)
  }
  attack();
  until(()=>raid().phase==='root',1);
  a.player.y=303;fly(.8);
  assert.ok(a.boss.hp>0);
  a.fire();fly(.84);a.fire();fly(.84);
  assert.equal(raid().hits,2);a.fire();
  until(()=>!!run.film.dive,5);
  assert.ok(!run.film.result);
  run.film.dive();assert.equal(raid().phase,'chase');
  until(()=>a.state==='complete',13);
  assert.equal(run.film.result.crushed,crushed);
  run.film.launch();assert.equal(raid().phase,'echo');assert.equal(a.story.drops||0,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS Silent Embassy, delayed Echo, spent guns, cruiser miss and retry, eight crushes, Force guardians, rescue and playable pursuit')
}

// Solar pursuit. Bank sunlight, then cut both phase-two weapons under fire.
{
  const run=game('?helios',before),a=run.api,h=a.sunRun,seen=new Set();
  function until(done,seconds,pilot){
    for(let i=0;i<seconds*120&&a.state==='playing'&&!done();i++){
      a.player.inv=1;
      const storm=a.stageHazards.find(x=>x.type==='storm'&&!x.dead);
      const ray=a.stageHazards.find(x=>x.type==='ray'&&x.on>.1);
      if(storm)seen.add(storm.variant);
      if(a.line)seen.add(a.line.voice);
      if(pilot==='light'){
        if(storm)a.player.y=a.stormRow(storm,storm.rows[0]);
        else if(ray)a.player.y=ray.y
      }
      if(pilot==='dark')a.player.y=54;
      a.update(1/120)
    }
    assert.ok(done(),'Helios stopped at '+a.time+' / '+h.charge+' / '+h.chain?.mode+' / '+a.boss?.hp)
  }
  function fly(n,pilot){const end=a.time+n;until(()=>a.time>=end,n+.12,pilot)}
  function fireAt(y){a.player.y=y;a.fire();fly(.16)}
  run.film.launch();
  assert.equal(a.wave,8);assert.equal(a.story,null);assert.equal(h.charge,0);
  fly(4,'light');
  assert.ok(h.charge>0&&h.charge<1);
  until(()=>a.miniBoss?.intro<=0,50,'dark');
  assert.equal(a.miniBoss.type,7);assert.ok(seen.has('sun'));
  for(let i=0;i<520&&a.miniBoss;i++)fireAt(a.miniBoss.y);
  until(()=>a.post>=0,3);
  const bank=h.charge;
  assert.ok(bank<1);
  a.reloadPreview();assert.equal(h.charge,bank);assert.equal(a.post,0);
  until(()=>h.collecting,38,'dark');
  assert.ok(seen.has('toll'));told(new Set([...seen].filter(id=>/\.\d+$/.test(id))),8,'Helios Scar');assert.ok(!a.boss&&h.charge<1);
  until(()=>a.stageApexIntro>=0,10,'light');
  assert.equal(h.charge,1);
  a.reloadPreview();
  assert.equal(h.charge,1);assert.equal(h.collecting,false);
  until(()=>a.boss?.intro<=0,10);
  assert.equal(a.boss.type,7);
  for(let i=0;i<620&&!h.chain;i++)fireAt(a.boss.y);
  assert.ok(h.chain);assert.equal(a.boss.phase,2);
  for(let side=0;side<2;side++){
    assert.equal(h.chain.side,side);
    const y=h.chain.y;
    a.player.y=y;fly(.77);a.fire();fly(.88);
    assert.equal(h.chain.hits,1);
    if(!side){
      const first=h.chain.toll;
      until(()=>h.chain.toll!==first,5);
      assert.equal(h.chain.hits,1,'Missed window keeps first hit');
    }
    a.fire();fly(.88);assert.equal(h.chain.mode,'broken');
    assert.equal(a.boss.weakNodes2[2+side].destroyed,true);
    until(()=>h.chain.mode==='pass',5);
    a.player.y=h.chain.gap;fly(1.2);
    assert.ok(a.enemyShots.length>=12);
    assert.ok(a.enemyShots.every(q=>Math.abs(q.y-a.player.y)>60));
    until(()=>!h.chain||h.chain.side!==side,4)
  }
  assert.equal(h.cut,true);
  for(let i=0;i<680&&a.boss;i++)fireAt(a.boss.y);
  until(()=>!!run.film.dive,4);
  assert.ok(!run.film.result);
  run.film.dive();assert.equal(run.film.result.evaded,h.evaded);
  assert.equal(a.state,'complete');
  run.film.launch();assert.equal(h.charge,0);assert.equal(h.cut,false);assert.equal(h.evaded,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS Helios Scar, Torch, sunlight recovery, both checkpoints, two severed weights, barrage gaps and Deathknell')
}

// Eventide Engine. Use the production guns, laser and pilot checkpoints.
{
  const run=game('?eventide',before),a=run.api,e=a.engineRun,seen=new Set();
  function until(done,seconds){
    for(let i=0;i<seconds*120&&a.state==='playing'&&!done();i++){
      a.player.inv=1;
      for(const h of a.stageHazards)seen.add(h.type);
      if(a.line)seen.add(a.line.voice);
      a.update(1/120)
    }
    assert.ok(done(),'Eventide stopped at '+a.time+' / '+e.rescue+' / '+a.boss?.hp)
  }
  function fly(n){const end=a.time+n;until(()=>a.time>=end,n+.05)}
  function steer(x,y,n){Object.assign(a.player,{x,y});fly(n)}
  function volley(y){Object.assign(a.player,{x:180,y});a.fire();fly(.16)}
  run.film.launch();
  assert.equal(a.wave,9);
  fly(5.5);
  const row=a.enemies.filter(o=>o.blockade);
  assert.equal(row.length,9);
  for(let i=0;i<21&&!row[4].dead;i++)volley(270);
  assert.ok(row[4].dead,'A shot should clear the middle ship');
  until(()=>a.miniBoss?.intro<=0,46);
  for(const type of ['herd','horizon','pocket'])assert.ok(seen.has(type),type);
  assert.equal(a.miniBoss.type,8);
  for(let i=0;i<620&&a.miniBoss;i++)volley(a.miniBoss.y);
  until(()=>a.post>=0,4);a.reloadPreview();assert.equal(a.post,0);
  until(()=>a.stageApexIntro>=0,38);
  a.reloadPreview();until(()=>a.boss?.intro<=0,10);
  assert.equal(a.boss.type,8);
  for(let i=0;i<620&&!e.beam;i++)volley(a.boss.y);
  assert.ok(e.beam);
  steer(205,90,3.5);
  assert.equal(e.beam.attempt,2);assert.ok(!e.severed&&!run.film.resume);
  const y=e.beam.y;
  steer(205,y,.23);
  until(()=>e.beam.fire,2);
  a.fire();fly(.08);a.player.y=275;
  until(()=>!!run.film.resume,1.2);
  assert.equal(a.boss.laser,null);
  assert.ok(a.boss.weakNodes2[1].destroyed);
  assert.equal(run.film.pinCount,1);
  run.film.resume();
  for(let i=0;i<700&&a.boss;i++)volley(a.boss.y+(i%40<20?-43:43));
  until(()=>e.rescue==='lure',4);
  a.reloadPreview();assert.equal(e.rescue,'lure');assert.ok(!a.boss);
  steer(623,154,.3);a.fire();fly(.7);assert.equal(e.rescue,'lure');
  steer(370,350,.46);steer(395,166,.38);steer(623,154,1.5);
  assert.ok(e.echo.trapped);
  a.fire();until(()=>e.rescue==='catch',1);
  a.reloadPreview();assert.equal(e.rescue,'catch');
  fly(5.65);assert.equal(e.throws,2,'Missed line comes back');
  steer(405,395,2);assert.equal(e.rescue,'wrap');
  steer(655,247,.2);assert.equal(e.turn,0,'Cannot skip the turn');
  steer(322,284,.2);steer(490,113,.2);steer(655,247,.2);
  assert.equal(e.rescue,'reel');
  until(()=>!!run.film.dive,24);
  run.film.dive();assert.equal(run.film.result.throws,2);assert.equal(a.state,'complete');
  run.film.launch();assert.equal(e.rescue,'');assert.equal(e.throws,0);assert.ok(!e.severed);
  assert.deepEqual(run.storage,before);
  console.log('PASS Eventide Engine, wall breach, Slingshot, Sunfang beam, Echo trap, tow retry, mooring turn and safe lane')
}

// Kite Station. Fly through the blackout, then defend the live panes with the normal gun.
{
  const run=game('?kite',before),a=run.api;
  run.film.launch();
  function fly(n,y){
    for(let i=0;i<n*120&&a.state==='playing'&&a.story.phase!=='film';i++){
      a.player.inv=1;
      if(typeof y==='number')a.player.y=y;
      else if(y==='defend'&&i%13===0){
        const threat=a.enemies.filter(e=>!e.dead&&e.kite?.pane>=0&&e.kite.mode!=='leave'&&e.y>=45)
          .sort((a,b)=>b.kite.risk-a.kite.risk)[0];
        a.player.x=128;if(threat)a.player.y=threat.y;a.fire()
      }
      a.update(1/120)
    }
  }
  fly(3);assert.ok(a.enemies.some(e=>e.kite?.kind==='hound'));
  fly(13,410);assert.equal(a.story.defense.index,0);
  fly(1,185);assert.equal(a.story.defense.index,1);
  fly(5,331);fly(5,224);assert.equal(a.story.defense.index,3);
  fly(5);assert.equal(a.story.phase,'watch');
  fly(41);assert.equal(a.state,'gameover');assert.ok(a.story.panes.every(Boolean));
  assert.ok(a.retryLastCheckpoint());assert.equal(a.story.zone,3);assert.ok(a.story.panes.every(v=>!v));
  fly(42,'defend');
  assert.ok(a.story.duel?.glass);
  const panes=Array.from(a.story.panes),kept=panes.filter(v=>!v).length;
  assert.ok(kept>0);a.reloadPreview();assert.deepEqual(Array.from(a.story.panes),panes);
  assert.equal(a.story.duel.left,36);
  const d=a.story.duel;
  for(let i=0;i<100&&!d.mini.dead;i++){a.player.y=d.mini.y;a.fire();fly(.1)}
  assert.ok(d.mini.dead&&d.stun>0);
  a.player.hp=1;fly(37);
  assert.equal(a.player.hp,Math.min(a.player.maxHp,1+kept));
  assert.equal(a.story.phase,'film');run.film.dive();
  assert.equal(a.state,'complete');
  assert.equal(run.film.result.panes,kept+' / 5');
  run.film.launch();assert.equal(a.story.zone,0);assert.equal(a.story.defense.index,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS Kite Station, rooftop hounds, blackout, glass loss, retries, Spool, repair and tow')
}

// Two tractor fields. Neither a held trigger nor two taps before the third knock can kick the winch.
{
  const run=game('?tether',before),a=run.api,seen=new Set();
  run.film.launch();
  function fly(n){
    for(let i=0;i<n*120&&a.state==='playing';i++){
      a.player.inv=1;a.update(1/120);
      for(const h of a.stageHazards)seen.add(h.type);
      if(['strike','snap'].includes(a.story.phase))break
    }
  }
  function tap(){a.keys.add('KeyZ');fly(.05);a.keys.delete('KeyZ');fly(.12)}
  fly(27);a.keys.add('KeyZ');fly(3);
  assert.equal(a.story.hold.faint,3);assert.equal(a.story.hold.count,0);
  a.keys.clear();fly(.1);tap();fly(1.6);assert.equal(a.story.hold.count,0);
  fly(6.2);assert.equal(a.story.misses,1);assert.ok(a.story.hold);
  a.player.hp=1;
  tap();tap();assert.equal(run.film.pinCount,undefined);fly(1.4);tap();tap();
  assert.equal(a.story.phase,'strike');assert.equal(run.film.pinCount,1);run.film.resume();
  assert.equal(a.player.hp,3,'First kick repairs up to two points of hull');
  a.reloadPreview();assert.equal(a.story.tow.leg,1);assert.equal(a.story.misses,1);
  assert.equal(a.player.hp,3);a.player.hp=1;
  fly(35);assert.equal(a.story.hold.faint,3);tap();tap();
  assert.equal(run.film.pinCount,2);run.film.resume();
  assert.equal(a.player.hp,2);
  fly(2);a.reloadPreview();assert.equal(a.story.duel.left,36);
  assert.equal(a.player.hp,2,'Reloading the duel must not pay out the kick twice');
  assert.equal(a.story.duel.mini.title,'COIL');assert.equal(a.story.duel.main.title,'LODESTAR');
  fly(37);assert.equal(run.film.pinCount,3);run.film.resume();
  assert.equal(run.film.result.misses,1);assert.equal(a.state,'complete');
  for(const h of ['static','whip','reach'])assert.ok(seen.has(h),h);
  run.film.launch();assert.equal(a.story.tow.leg,0);assert.equal(a.story.misses,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS Tether Line, wave, arc, tractor retries, both kicks, Coil, Lodestar and strand snap')
}

// Fly the four approaches using the regular guns and a scripted pilot.
for(const [id,total] of [['deadweight',14],['reef',9],['bite',9],['blind',5]]){
  const run=game('?'+id,before),a=run.api;run.film.launch();
  let retried=false;
  for(let i=0;i<120*120&&!run.film.resume&&a.state==='playing';i++){
    const s=a.story,o=s.target,p=a.player;
    p.inv=1;
    if(o){
      if(id==='blind'){p.x=o.armor.hp>0?120:o.x;p.y=o.y;if(o.armor.hp>0&&i%14===0)a.releaseCharge()}
      else if(id==='reef')p.y=o.lock?(o.y<270?430:100):o.y;
      else {p.y=o.y;if(i%14===0)a.releaseCharge()}
    }
    a.update(1/120);
    if(!retried&&s.count>Math.floor(total/2)){
      a.reloadPreview();retried=true;
      assert.equal(a.story.count,Math.floor(total/2));
      assert.equal(a.story.target,null)
    }
  }
  assert.ok(retried&&run.film.resume,id+' stopped at '+a.story.count+' / '+a.state);
  run.film.resume();assert.equal(a.state,'complete');
  assert.equal(run.film.result.performance,total+' / '+total);
  run.film.launch();assert.equal(a.story.count,0);
  assert.deepEqual(run.storage,before);
  console.log('PASS '+id+', objective, midpoint retry, exit, replay and save isolation')
}

// Last Signal and the playable rescue.
{
  const run=game('?signal',before),a=run.api;run.film.launch();
  function fly(n){
    for(let i=0;i<120*n&&!run.film.dive&&a.state==='playing';i++){
      a.player.inv=1;
      if(a.story.phase==='lanes')a.player.y=a.story.band?456:165;
      const target=a.miniBoss||a.boss;
      if(target){a.player.x=320;a.player.y=target.y;if(i%15===0)a.releaseCharge()}
      a.update(1/120)
    }
  }
  fly(22);assert.equal(a.story.count,3);assert.equal(a.miniBoss.type,9);
  a.reloadPreview();for(let i=0;i<85&&!a.boss;i++)fly(1);assert.equal(a.boss.type,9);
  a.reloadPreview();for(let i=0;i<90&&a.boss?.phase===1;i++)fly(1);
  assert.equal(a.boss.phase,2);assert.equal(a.boss.weakNodes2.length,5);
  fly(100);assert.ok(run.film.dive);run.film.dive();
  assert.equal(a.state,'complete');assert.equal(run.film.result.performance,3);
  assert.deepEqual(run.storage,before);console.log('PASS Last Signal, Echo bait, Blackout, Conductor, checkpoint and signal')
}
{
  const run=game('?flight',before),a=run.api;run.film.launch();
  function fly(n){for(let i=0;i<120*n;i++)a.update(1/120)}
  a.keys.add('KeyZ');fly(12);assert.equal(a.story.phase,'fall');
  a.keys.clear();fly(2);a.keys.add('KeyZ');fly(.05);a.keys.clear();
  assert.equal(a.story.phase,'catch');run.film.resume();fly(17.5);assert.equal(a.story.phase,'exit');
  run.film.resume();assert.equal(a.state,'complete');assert.equal(run.film.result.performance,1);
  assert.deepEqual(run.storage,before);console.log('PASS Both Engines Out, missed line, fresh loop, rescue and finish')
}
