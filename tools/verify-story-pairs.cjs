#!/usr/bin/env node
// Exercise both story pair fights in the real gameplay update loop.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('const pendingTests ='));
const hook='  globalThis.__gameTest = {';
support=support.replace(hook,hook+'startPairLab,startStoryLab,skipStoryPart,damageFieldHull,fire,activateDelta,pairSheet,get story(){return storyLevel},')
 .replace('  return item;', '  drawingContext.canvas=item;return item;');
const mod=new Module(harness,module);mod.filename=harness;mod.paths=Module._nodeModulePaths(__dirname);
mod._compile(support+'\nmodule.exports=createGame;',harness);
for(const [i,id] of ['kite','tether'].entries()){
 const {api:a,find}=mod.exports({ruleset:'streamlined-v1'});
 const step=()=>a.update(1/60);
 const tick=n=>{while(n-->0)step()};
 find('#boss-lab-menu-btn').onclick();
 const button=find('#boss-lab-grid').children[10+i];
 assert.ok(button.innerHTML.includes(i?'LODESTAR':'GLASSWING'));
 const save=JSON.stringify(a.profile);
 button.onclick();a.player.inv=80;
 const d=a.story.duel,{main,mini}=d;
 assert.equal(a.enemies.length,2);assert.equal(d.lab,true);
 tick(90);assert.ok(main.x<900&&mini.x<main.x);
 a.draw();assert.equal(find('#encounter-name').textContent,main.title);
 assert.ok(find('#encounter-instruction').textContent.includes(mini.title));
 assert.equal(a.damageFieldHull(main,4,'beam'),i?4:1);
 a.player.dose=100;a.activateDelta();
 assert.ok(main.hp>0&&mini.hp>0&&mini.hp<mini.maxHp);
 tick(60);assert.ok(d.lock);assert.equal(a.enemyShots.length,0);
 a.player.y=d.lock.y+46;
 const before=a.player.y;step();if(i)assert.ok(a.player.y<before);else assert.equal(a.player.y,before);
 const rays=d.lock.angles.slice();a.draw();
 tick(56);assert.equal(a.enemyShots.length,rays.length);
 for(const [k,b] of a.enemyShots.entries())assert.ok(Math.abs(Math.cos(rays[k])-b.vx/Math.hypot(b.vx,b.vy))<.001);
 assert.ok(main.open);
 // Fire a real shot at the helper. Only its last HP is scripted.
 mini.hp=.01;a.player.x=mini.x-102;a.player.y=mini.y;a.fire(0);
 tick(16);assert.ok(mini.dead);assert.ok(d.stun>2&&d.stun<=2.4);
 assert.equal(a.enemyShots.length,0);assert.equal(a.damageFieldHull(main,4,'force-contact'),8);
 a.draw();assert.ok(find('#encounter-instruction').textContent.includes('EXPOSED'));
 a.player.x=145;main.hp=main.maxHp*.45;tick(196);assert.equal(d.phase,2);
 assert.equal(d.stun,0);assert.equal(a.damageFieldHull(main,4,'beam'),4);
 tick(60);assert.ok(d.lock);assert.ok(d.lock.angles.length>rays.length);
 a.player.y=d.lock.y+48;const released=a.player.y;step();assert.equal(a.player.y,released);
 a.settings.reducedMotion=true;a.draw();
 main.hp=.01;a.player.x=main.x-144;a.player.y=main.y;a.fire(0);tick(18);
 assert.equal(a.state,'bosslab');assert.equal(a.enemies.length+a.enemyShots.length,0);
 assert.equal(JSON.stringify(a.profile),save);
 a.startPairLab(id);a.player.inv=90;
 a.player.x=770;a.player.y=370;tick(120);assert.ok(a.story.duel.main.hp>0,"ramming must not erase the boss");a.player.x=130;
 tick(2050);assert.equal(a.state,'bosslab');assert.equal(a.enemies.length+a.enemyShots.length,0);
 a.startPairLab(id);a.skipStoryPart();assert.equal(a.state,'bosslab');assert.equal(a.enemies.length,0);
 console.log('PASS',id,main.title,mini.title,'aim, support, Delta, bullets, phase two, stun, victory, timeout, skip, profile')
}
