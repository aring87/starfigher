"""Build a private review of native ordinary-enemy admission, tells and motion.

The source snapshot is explicit. Real pilot storage is replaced before scripts
run. Only a freeze gate, quiet backdrop, scene staging and authored review UI
are injected; production admission, combat, motion and painting stay intact.
"""
from pathlib import Path
import hashlib
import json
import re

root = Path(__file__).resolve().parent.parent
artifacts = root / "artifacts"
artifacts.mkdir(exist_ok=True)
production = (root / "game.js").read_bytes()
digest = hashlib.sha256(production).hexdigest()
source = production.decode("utf-8")
html = (root / "index.html").read_text(encoding="utf-8")
version_match = re.search(r'game\.js\?v=(\d+)', html)
assert version_match, "Production game script was not found"
version = version_match[1]
assert "combatRole" in source and "assignEnemyRoles" in source, "Install native enemy roles before building the review"


def replace_once(before, after):
    global source
    assert source.count(before) == 1, f"Production integration point changed: {before[:90]}"
    source = source.replace(before, after, 1)


replace_once("  'use strict';", "  'use strict';\n  let enemyRoleReviewLive=false;const enemyRoleReviewClean=true;")
replace_once("  function update(dt){", "  function enemyRoleReviewAuthoritativeUpdate(dt){")
replace_once("else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}", "else if(enemyRoleReviewClean){enemyRoleReviewBackdrop()}else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}")
replace_once("if(!studio)drawCombatBackdrop();", "if(!studio&&!enemyRoleReviewClean)drawCombatBackdrop();")
replace_once("ctx.restore();if(studio)drawBossStatus();else drawForeground()", "ctx.restore();if(studio)drawBossStatus();else if(!enemyRoleReviewClean)drawForeground()")

controls = r'''
  const enemyRoleReviewPanel=document.createElement('aside');enemyRoleReviewPanel.id='enemy-role-review-tools';
  enemyRoleReviewPanel.innerHTML=`
    <div class="enemy-role-review-row"><b>PRIVATE ENEMY ROLE STUDY</b>
      <label>Role <select id="enemy-role-review-kind"><option value="sentry">AMBER SENTRY</option><option value="interceptor">INTERCEPTOR WING</option></select></label>
      <label>Mission <select id="enemy-role-review-mission"><option value="2">2</option><option value="3">3</option><option value="5">5</option><option value="10">10</option></select></label>
      <label>Player lane <select id="enemy-role-review-lane"><option value="upper">UPPER</option><option value="center" selected>CENTER</option><option value="lower">LOWER</option></select></label>
      <button id="enemy-role-review-reset">RESET SCENE</button><button id="enemy-role-review-step">STEP .15s</button><button id="enemy-role-review-live">PLAY MOTION</button><button id="enemy-role-review-cancel">DESTROY CARRIER / REAL HITS</button>
    </div>
    <div class="enemy-role-review-roles"><span style="color:#ffda77">SENTRY — one saved-aim amber lance; move after its local muzzle tell.</span><span style="color:#9de9ff">INTERCEPTOR — a committed lane change; leave its saved lane or destroy it.</span></div>
    <output id="enemy-role-review-status"></output><small id="enemy-role-review-source"></small>
    <div class="enemy-role-review-note">Frozen until STEP or PLAY · normal flight controls work during play · each PLAY lasts at most 12 seconds · muted and memory-only. Lane changes during the scene move the real fighter without rebuilding the native actor. RESET creates a new native spawn.</div>
    <details><summary>READ-ONLY SCENE REPORT</summary><textarea id="enemy-role-review-report" readonly spellcheck="false" wrap="off" aria-label="Read-only enemy role review report"></textarea></details>`;
  document.body.appendChild(enemyRoleReviewPanel);
  const enemyRoleReviewKind=document.querySelector('#enemy-role-review-kind'),enemyRoleReviewMission=document.querySelector('#enemy-role-review-mission'),enemyRoleReviewLane=document.querySelector('#enemy-role-review-lane');
  let enemyRoleReviewActor=null,enemyRoleReviewSpawn=null,enemyRoleReviewTime=0,enemyRoleReviewPlayRemaining=0,enemyRoleReviewLastReport=-1,enemyRoleReviewNotice='Ready',enemyRoleReviewEvents=[],enemyRoleReviewSignature='';
  function enemyRoleReviewPlain(value){const seen=new WeakSet();return JSON.parse(JSON.stringify(value,(key,item)=>{if(key==='owner')return item?'native owner':null;if(item&&typeof item==='object'){if(seen.has(item))return'[circular]';seen.add(item)}return typeof item==='function'?undefined:item})??'null')}
  function enemyRoleReviewBackdrop(){
    ctx.fillStyle='#08121f';ctx.fillRect(0,0,W,H);ctx.fillStyle='#436078';
    for(let i=0;i<38;i++){const x=(i*173+57)%W,y=(i*89+37)%H;ctx.globalAlpha=.25+(i%3)*.12;ctx.fillRect(x,y,i%4===0?2:1,1)}ctx.globalAlpha=1;
    ctx.fillStyle='#5c7f97';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText('NATIVE ENEMY / NATIVE FLIGHT',12,25);
  }
  function enemyRoleReviewWarnings(){return enemyShots.filter(b=>b.pressureLance||b.owner===enemyRoleReviewActor).map(b=>({x:b.x,y:b.y,px:b.px??null,py:b.py??null,vx:b.vx,vy:b.vy,r:b.r,damage:b.damage,warning:b.warn??0,warningMax:b.warnMax??0,targetX:b.targetX??null,targetY:b.targetY??null,owner:b.owner===enemyRoleReviewActor?'native actor':b.owner?'other':null,piercing:!!b.piercing,pressureLance:!!b.pressureLance,localEmitter:!!b.localEmitter,sentry:!!b.sentry,dead:!!b.dead}))}
  function enemyRoleReviewActorState(){const e=enemyRoleReviewActor;return e?{present:enemies.includes(e),dead:!!e.dead,type:e.type,role:e.role??null,combatRole:e.combatRole??null,x:e.x,y:e.y,r:e.r,hp:e.hp,maxHp:e.maxHp,speed:e.speed,phase:e.phase,cool:e.cool,fireAnim:e.fireAnim??0,fireReleased:!!e.fireReleased,roleState:enemyRoleReviewPlain(e.roleState??null),formationIndex:e.formationIndex??null,formationCount:e.formationCount??null,stageStyle:e.stageStyle,stageMotion:enemyRoleReviewPlain(e.stageMotion??null)}:null}
  function enemyRoleReviewRecord(){
    const actor=enemyRoleReviewActorState(),warnings=enemyRoleReviewWarnings(),signature=JSON.stringify({mode:actor?.roleState?.mode??null,dead:actor?.dead,present:actor?.present,warnings:warnings.map(b=>({warning:b.warning>0,owner:b.owner,dead:b.dead}))});
    if(signature!==enemyRoleReviewSignature){enemyRoleReviewEvents.push({time:enemyRoleReviewTime,actor,warnings});if(enemyRoleReviewEvents.length>64)enemyRoleReviewEvents.shift();enemyRoleReviewSignature=signature}
  }
  function enemyRoleReviewReport(){
    enemyRoleReviewRecord();const actor=enemyRoleReviewActorState(),warnings=enemyRoleReviewWarnings(),report={sourceSha256:ENEMY_ROLE_REVIEW_HASH,version:ENEMY_ROLE_REVIEW_VERSION,fixture:'private native ordinary-enemy role review',state,live:enemyRoleReviewLive,time:enemyRoleReviewTime,fieldClock:t,fieldBeat:currentFieldBeat().kind,mission:wave,requestedRole:enemyRoleReviewKind.value,roleAdmitted:actor?.combatRole===enemyRoleReviewKind.value,playSecondsRemaining:enemyRoleReviewPlayRemaining,player:{x:player.x,y:player.y,hp:player.hp,shield:player.shield,inv:player.inv},pod:{x:player.pod.x,y:player.pod.y,owned:player.pod.owned,mode:player.pod.mode},nativeSpawn:enemyRoleReviewSpawn,actor,hostileProjectiles:warnings,allHostileProjectileCount:enemyShots.length,events:enemyRoleReviewEvents,notice:enemyRoleReviewNotice,limits:'Memory-only disposable Story pilot. Native spawn forced to its existing turret/formation branch by a temporary RNG sequence; native role admission runs unchanged. Other spawned formation members removed only after admission. Actor repositioned once into the visible approach. Future field spawns/hazards silenced. Real update, role state, fire, collisions and draw. Invulnerable fighter; Force owned with no collected laser, Bits, missiles or auto-fire. A 12-second PLAY cap is per action. Last 64 mode/projectile-state events retained. Staged QA is not human campaign, input hardware, performance, final pixel or balance evidence.'};
    document.querySelector('#enemy-role-review-status').textContent=`MISSION ${wave} · ${enemyRoleReviewKind.value.toUpperCase()} · ${enemyRoleReviewLive?'PLAYING':'FROZEN'} · ${enemyRoleReviewTime.toFixed(3)}s · ${actor?.combatRole||'NO SPECIALIST ADMITTED'} / ${actor?.roleState?.mode||'ordinary approach'} · ${actor?.hp?.toFixed(2)??'—'} HP · ${warnings.length} lance packets · ${enemyRoleReviewNotice}`;
    document.querySelector('#enemy-role-review-source').textContent='game.js SHA256 '+ENEMY_ROLE_REVIEW_HASH;
    document.querySelector('#enemy-role-review-report').value=JSON.stringify(report,null,2);document.querySelector('#enemy-role-review-live').textContent=enemyRoleReviewLive?'FREEZE MOTION':'PLAY MOTION';enemyRoleReviewLastReport=enemyRoleReviewTime;
  }
  function enemyRoleReviewPaint(){fitCanvas();hud();draw();enemyRoleReviewReport()}
  function enemyRoleReviewSetLane(){player.y=enemyRoleReviewLane.value==='upper'?145:enemyRoleReviewLane.value==='lower'?H-145:H/2;if(player.pod.mode==='docked')player.pod.y=player.y;enemyRoleReviewNotice='Real fighter moved; saved enemy aim remains native';enemyRoleReviewPaint()}
  function enemyRoleReviewStage(){
    enemyRoleReviewLive=false;clearInput();start('story');wave=Number(enemyRoleReviewMission.value);boss=miniBoss=null;bossLab=bossLabMini=bossLabLevel=bossLabEpic=bossLabRunAll=false;artInspection=null;trainingSession=null;runActive=false;
    for(const array of[enemies,shots,enemyShots,stageHazards,epicHeavies,particles,debris,bossFragments,pickups])array.length=0;
    t=25;spawn=stageHazardClock=999999;stageIntro=stageFlash=0;stageApexIntro=stagePostEliteClock=-1;stageCue=null;victoryDelay=pendingUpgrade=null;miniBossSpawned=false;shake=0;
    player.x=140;player.y=enemyRoleReviewLane.value==='upper'?145:enemyRoleReviewLane.value==='lower'?H-145:H/2;player.inv=999999;player.shield=0;player.shieldWake=player.shieldHit=player.hullHit=0;player.critChance=0;player.gun=1;player.damage=player.chargeDamage=1;player.shieldedChargeBonus=0;player.weaponVariant=null;
    player.bits=player.missileLevel=player.laserLevel=0;player.laserColor=null;player.podAuto=false;player.pod.owned=true;player.pod.mode='docked';player.pod.dockSide=player.pod.returnSide='front';player.pod.x=190;player.pod.y=player.y;player.forceFireTimer=player.forcePendingCharge=0;
    const kind=enemyRoleReviewKind.value,realRandom=Math.random;let randomIndex=0;const sequence=[.5,kind==='sentry'?.01:.30,.5,.5,.5,.5,.5];
    try{Math.random=()=>sequence[Math.min(randomIndex++,sequence.length-1)];spawnEnemy()}finally{Math.random=realRandom}
    enemyRoleReviewSpawn={fieldClock:t,mission:wave,requestedBranch:kind==='sentry'?'existing turret':'existing formation',actors:enemies.map(e=>({type:e.type,x:e.x,y:e.y,hp:e.hp,maxHp:e.maxHp,speed:e.speed,combatRole:e.combatRole??null,roleState:enemyRoleReviewPlain(e.roleState??null),formationIndex:e.formationIndex??null,formationCount:e.formationCount??null})),forcedRandomCalls:randomIndex};
    enemyRoleReviewActor=enemies.find(e=>kind==='sentry'?e.type==='turret':e.type==='wing'&&e.formationIndex===3)||null;
    if(enemyRoleReviewActor){enemies.splice(0,enemies.length,enemyRoleReviewActor);const e=enemyRoleReviewActor;e.x=kind==='interceptor'?player.x+365:780;if(kind==='interceptor')e.y=player.y<H/2?player.y+120:player.y>H/2?player.y-120:player.y-90;else e.y=H/2;e.cool=kind==='sentry'?.15:e.cool;if(e.stageMotion)delete e.stageMotion}
    enemyRoleReviewTime=enemyRoleReviewPlayRemaining=0;enemyRoleReviewLastReport=-1;enemyRoleReviewEvents=[];enemyRoleReviewSignature='';enemyRoleReviewNotice=!enemyRoleReviewActor?'Native spawn missing':enemyRoleReviewActor.combatRole===kind?'Native role admitted':'Native admission kept this ordinary (Interceptor starts mission 3)';state='playing';show('');clearInput();enemyRoleReviewPaint();
  }
  function enemyRoleReviewAdvance(dt){if(state!=='playing'){enemyRoleReviewLive=false;enemyRoleReviewNotice='Game paused; resume with normal controls';enemyRoleReviewReport();return}enemyRoleReviewAuthoritativeUpdate(dt);enemyRoleReviewTime+=dt;enemyRoleReviewRecord()}
  function update(dt){if(!enemyRoleReviewLive)return;enemyRoleReviewAdvance(dt);enemyRoleReviewPlayRemaining=Math.max(0,enemyRoleReviewPlayRemaining-dt);if(enemyRoleReviewPlayRemaining<=1e-9){enemyRoleReviewLive=false;enemyRoleReviewNotice='12-second play limit; PLAY continues'}if(!enemyRoleReviewLive||enemyRoleReviewTime-enemyRoleReviewLastReport>=.1)enemyRoleReviewReport()}
  for(const control of[enemyRoleReviewKind,enemyRoleReviewMission])control.onchange=enemyRoleReviewStage;
  enemyRoleReviewLane.onchange=enemyRoleReviewSetLane;document.querySelector('#enemy-role-review-reset').onclick=enemyRoleReviewStage;
  document.querySelector('#enemy-role-review-step').onclick=()=>{enemyRoleReviewLive=false;for(let i=0;i<18&&state==='playing';i++)enemyRoleReviewAdvance(1/120);enemyRoleReviewNotice='Advanced .15 seconds';enemyRoleReviewPaint()};
  document.querySelector('#enemy-role-review-live').onclick=()=>{enemyRoleReviewLive=!enemyRoleReviewLive;if(enemyRoleReviewLive){enemyRoleReviewPlayRemaining=12;enemyRoleReviewNotice='Playing actual simulation'}else enemyRoleReviewNotice='Motion frozen';enemyRoleReviewPaint()};
  document.querySelector('#enemy-role-review-cancel').onclick=()=>{enemyRoleReviewLive=false;const e=enemyRoleReviewActor;if(!e||e.dead||!enemies.includes(e)){enemyRoleReviewNotice='No surviving carrier'}else{let hits=0;for(;hits<3&&e.hp>0&&!e.dead;hits++){const before=shots.length;fire(1);for(const b of shots.slice(before))if(!b.pod&&!b.bit&&!b.missile)Object.assign(b,{x:e.x,y:e.y,px:e.x,py:e.y,vx:0,vy:0});enemyRoleReviewAdvance(1/120)}enemyRoleReviewNotice=`Actual charged fighter packets: ${hits}; ${e.dead?'carrier destroyed':'carrier survived'}. Pending tells cancel; released shots finish.`}enemyRoleReviewPaint()};
  window.addEventListener('resize',enemyRoleReviewPaint);enemyRoleReviewStage();
'''
end = source.rfind("})();")
assert end > 0, "Production game closure was not found"
source = source[:end] + "\n  const ENEMY_ROLE_REVIEW_HASH=" + json.dumps(digest) + ",ENEMY_ROLE_REVIEW_VERSION=" + json.dumps("v" + version) + ";\n" + controls + source[end:]
(artifacts / "enemy-role-review-v180-game.js").write_text(source, encoding="utf-8", newline="")
html = html.replace("<head>", '<head><base href="../">', 1)
html, count = re.subn(r'<script src="game\.js\?v=\d+"></script>', '<script src="artifacts/enemy-role-review-v180-game.js?v=' + version + '"></script>', html)
assert count == 1, "Production game script tag changed"
memory = '''<script>(()=>{const memory=new Map([['starfighterMuted','true'],['starfighterMusicVolume','0'],['starfighterSfxVolume','0'],['starfighterDiagnostics','0'],['mouseFlight','false']]);Object.defineProperty(window,'localStorage',{value:{get length(){return memory.size},getItem:k=>memory.get(String(k))??null,setItem:(k,v)=>memory.set(String(k),String(v)),removeItem:k=>memory.delete(String(k)),clear:()=>memory.clear(),key:i=>[...memory.keys()][i]??null}});if(!new URLSearchParams(location.search).has('nointro'))history.replaceState(null,'',location.pathname+'?nointro=1');})();</script>'''
style = '''<style>body{height:100vh;padding-top:160px;box-sizing:border-box}#game-shell{width:min(100vw,calc((100vh - 160px)*16/9));max-height:calc(100vh - 160px)}#enemy-role-review-tools{position:fixed;inset:0 0 auto;z-index:5000;padding:8px 12px;background:#071522;color:#bdd7e7;font:11px/1.4 system-ui;max-height:245px;overflow:auto}.enemy-role-review-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px}.enemy-role-review-row label{display:flex;gap:4px;align-items:center}.enemy-role-review-row select,.enemy-role-review-row button{color:#dff3fd;background:#102938;border:1px solid #3d657d;font:700 10px system-ui;padding:5px 7px;letter-spacing:0}.enemy-role-review-roles{display:flex;gap:14px;flex-wrap:wrap;font-size:10px}#enemy-role-review-status{display:block;color:#ffe19a;margin-top:4px}#enemy-role-review-source,.enemy-role-review-note{display:block;color:#789eb5;font:9px/1.4 system-ui}#enemy-role-review-source{font-family:ui-monospace,monospace}#enemy-role-review-tools summary{cursor:pointer;color:#94c6e1;margin-top:3px;font-size:9px}#enemy-role-review-report{width:100%;height:150px;box-sizing:border-box;background:#050d17;color:#b6d2e4;border:1px solid #294c65;font:10px/1.4 ui-monospace,monospace;resize:vertical}@media(max-width:900px){body{padding-top:220px}#game-shell{width:min(100vw,calc((100vh - 220px)*16/9));max-height:calc(100vh - 220px)}#enemy-role-review-tools{font-size:10px}.enemy-role-review-row{gap:4px}.enemy-role-review-row select,.enemy-role-review-row button{font-size:9px;padding:4px}}</style>'''
html = html.replace("</head>", style + "</head>", 1).replace("<body>", "<body>" + memory, 1)
(artifacts / "enemy-role-review-v180.html").write_text(html, encoding="utf-8", newline="")
print(json.dumps({"html": "artifacts/enemy-role-review-v180.html?nointro=1", "script": "artifacts/enemy-role-review-v180-game.js", "version": "v" + version, "sourceSha256": digest}, indent=2))
