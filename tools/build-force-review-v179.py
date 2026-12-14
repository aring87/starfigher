"""Build a private, reproducible browser study of the real Force weapon.

No shipped source is changed. The generated document uses memory-only storage,
muted audio, the actual Force emitter, and the actual fixed-step update. Scene
staging, a quiet backdrop, and an explicit simulation gate are the only changes.
This is staged visual QA, not campaign balance or performance evidence.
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
assert version_match, "The production game script/version was not found"
version = version_match[1]


def replace_once(before, after):
    global source
    assert source.count(before) == 1, f"Production integration point changed: {before[:90]}"
    source = source.replace(before, after, 1)


replace_once("  'use strict';", "  'use strict';\n  let forceReviewLive=false;const forceReviewClean=true;")
replace_once("  function update(dt){", "  function forceReviewAuthoritativeUpdate(dt){")
replace_once(
    "else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}",
    "else if(forceReviewClean){forceReviewBackdrop()}else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}",
)
replace_once("if(!studio)drawCombatBackdrop();", "if(!studio&&!forceReviewClean)drawCombatBackdrop();")
replace_once(
    "ctx.restore();if(studio)drawBossStatus();else drawForeground()",
    "ctx.restore();if(studio)drawBossStatus();else if(!forceReviewClean)drawForeground()",
)

controls = r'''
  const forceReviewPanel=document.createElement('aside');forceReviewPanel.id='force-review-tools';
  forceReviewPanel.innerHTML=`
    <div class="force-review-row"><b>PRIVATE FORCE STUDY</b>
      <label>Color <select id="force-review-color"><option value="red">RED</option><option value="blue">BLUE</option><option value="yellow">YELLOW</option></select></label>
      <label>Level <select id="force-review-level"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
      <label>Mount <select id="force-review-mount"><option value="front">FRONT</option><option value="rear">REAR</option><option value="deployed">DEPLOYED</option></select></label>
      <label>Target <select id="force-review-target"><option value="upper">UPPER / GUIDANCE</option><option value="center">CENTER / DIRECT</option><option value="lower">LOWER / GUIDANCE</option></select></label>
      <button id="force-review-reset">RESET SCENE</button><button id="force-review-fire">FIRE ONE FORCE VOLLEY</button><button id="force-review-step">STEP .15s</button><button id="force-review-live">PLAY MOTION</button>
    </div>
    <div id="force-review-roles"><span style="color:#ff6485">RED — direct focused fire; level 3 penetrates.</span> <span style="color:#73bfff">BLUE — wide lanes; one bank at levels 1–2, two at level 3.</span> <span style="color:#ffdc6b">YELLOW — guided waves turn toward the nearest enemy.</span></div>
    <output id="force-review-status"></output><output id="force-review-packet"></output><small id="force-review-source"></small>
    <div class="force-review-note">Frozen until STEP or PLAY. Normal flight controls work during play. Fire uses the real .24s cooldown; step twice before another volley. Each play is capped at 12 seconds. Muted · memory-only saves · staged dummy · neutral Force multipliers.</div>
    <details><summary>READ-ONLY SCENE REPORT</summary><textarea id="force-review-report" readonly spellcheck="false" wrap="off" aria-label="Read-only Force review report"></textarea></details>`;
  document.body.appendChild(forceReviewPanel);
  const forceReviewColor=document.querySelector('#force-review-color'),forceReviewLevel=document.querySelector('#force-review-level'),forceReviewMount=document.querySelector('#force-review-mount'),forceReviewTarget=document.querySelector('#force-review-target');
  let forceReviewTime=0,forceReviewPlayRemaining=0,forceReviewLastReport=-1,forceReviewNotice='Ready',forceReviewPacket=[],forceReviewVolley=0;
  function forceReviewBackdrop(){
    ctx.fillStyle='#09121e';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#28445d35';ctx.lineWidth=.5;
    for(let x=0;x<W;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(let y=0;y<H;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    ctx.strokeStyle='#47738c66';ctx.setLineDash([4,8]);for(const y of[42,H-42]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}ctx.setLineDash([]);
    ctx.fillStyle='#7893a9';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText('ACTUAL ARENA BANK LIMIT',12,33);ctx.fillText('ACTUAL ARENA BANK LIMIT',12,H-27);
  }
  function forceReviewShot(b,index){return{index,kind:b.forceKind||(b.bit?'bit':b.missile?'missile':'fighter'),x:b.x,y:b.y,px:b.px??null,py:b.py??null,vx:b.vx,vy:b.vy,d:b.d,r:b.r,pierce:b.pierce??0,forceLife:b.forceLife??null,surfaceBounce:b.surfaceBounce??0,surfaceTurn:b.surfaceTurn?{...b.surfaceTurn}:null,homingPlayer:b.homingPlayer??0,waveRay:!!b.waveRay,dead:!!b.dead}}
  function forceReviewReport(){
    const dummy=enemies.find(e=>e.role==='trainingDummy'),actual=shots.map(forceReviewShot),report={sourceSha256:FORCE_REVIEW_HASH,version:FORCE_REVIEW_VERSION,fixture:'private staged real-Force study',state,live:forceReviewLive,time:forceReviewTime,playSecondsRemaining:forceReviewPlayRemaining,color:player.laserColor,level:player.laserLevel,mount:player.pod.mode==='docked'?player.pod.dockSide:player.pod.mode,player:{x:player.x,y:player.y},pod:{x:player.pod.x,y:player.pod.y,mode:player.pod.mode,dockSide:player.pod.dockSide},target:dummy?{x:dummy.x,y:dummy.y,hp:dummy.hp,maxHp:dummy.maxHp,type:dummy.type}:null,volley:forceReviewVolley,currentPacket:forceReviewPacket,activeShots:actual.slice(-48),activeShotCount:actual.length,forceCooldown:player.forceFireTimer??0,forcePendingCharge:player.forcePendingCharge??0,notice:forceReviewNotice,limits:'No real saves or progression. Boss Lab actors cleared; ordinary drone held stationary. Neutral Force multipliers, no Bits/missiles/auto-fire. Shot creation, motion, bank collision, target hits and rendering are production code. Report lists at most 48 active shots. One PLAY action advances at most 12 seconds. Staged QA only.'};
    document.querySelector('#force-review-status').textContent=`${report.color.toUpperCase()} L${report.level} · ${report.mount.toUpperCase()} · ${forceReviewLive?'PLAYING':'FROZEN'} · ${forceReviewTime.toFixed(3)}s · ${actual.length} active shots · ${dummy?'target '+dummy.hp.toFixed(2)+'/'+dummy.maxHp+' HP':'target cleared'} · ${forceReviewNotice}`;
    document.querySelector('#force-review-packet').textContent=forceReviewPacket.length?'LAST ACTUAL VOLLEY: '+forceReviewPacket.map(b=>`${b.kind} (${b.vx.toFixed(1)}, ${b.vy.toFixed(1)}) · ${b.d.toFixed(3)} damage${b.surfaceBounce?' · '+b.surfaceBounce+' banks':''}${b.homingPlayer?' · guided':''}`).join(' / '):'LAST ACTUAL VOLLEY: none — use FIRE ONE FORCE VOLLEY';
    document.querySelector('#force-review-source').textContent='game.js SHA256 '+FORCE_REVIEW_HASH;
    document.querySelector('#force-review-report').value=JSON.stringify(report,null,2);
    document.querySelector('#force-review-live').textContent=forceReviewLive?'FREEZE MOTION':'PLAY MOTION';
    forceReviewLastReport=forceReviewTime;
  }
  function forceReviewPaint(){fitCanvas();hud();draw();forceReviewReport()}
  function forceReviewStage(){
    forceReviewLive=false;clearInput();startBossLab(0);
    boss=miniBoss=null;bossLabMini=bossLabLevel=bossLabEpic=bossLabRunAll=false;artInspection=null;trainingSession=null;runActive=false;
    for(const array of[enemies,shots,enemyShots,stageHazards,epicHeavies,particles,debris,bossFragments,pickups])array.length=0;
    spawn=999999;stageIntro=stageFlash=0;stageApexIntro=-1;stageCue=null;victoryDelay=pendingUpgrade=null;shake=0;
    const mount=forceReviewMount.value,targetY=forceReviewTarget.value==='upper'?150:forceReviewTarget.value==='lower'?H-150:H/2;
    player.x=mount==='rear'?800:140;player.y=H/2;player.inv=999999;player.shield=0;player.shieldWake=player.shieldHit=player.hullHit=0;
    player.laserColor=forceReviewColor.value;player.laserLevel=Number(forceReviewLevel.value);player.bits=player.missileLevel=0;player.podAuto=false;player.weaponVariant=null;
    for(const key of['podDamage','redForce','blueForce','blueVelocity','yellowForce','yellowGuidance','rearForce','podMove'])player[key]=1;
    player.forceFireTimer=player.forcePendingCharge=0;player.pod.owned=true;player.pod.phase=0;player.pod.mode=mount==='deployed'?'deployed':'docked';player.pod.dockSide=player.pod.returnSide=mount==='rear'?'rear':'front';player.pod.x=player.x+(mount==='rear'?-45:mount==='deployed'?205:50);player.pod.y=player.y;
    enemies.push({x:mount==='rear'?260:700,y:targetY,r:14,hp:1000,maxHp:1000,speed:0,phase:0,animOffset:0,cool:999999,role:'trainingDummy',originY:targetY,type:'drone',stageStyle:'drift',threat:sectorThreat(1),coolScale:1,c:'#91d5ed'});
    forceReviewTime=forceReviewPlayRemaining=forceReviewVolley=0;forceReviewPacket=[];forceReviewNotice='Scene reset';state='playing';show('');clearInput();forceReviewPaint();
  }
  function forceReviewAdvance(dt){
    if(state!=='playing'){forceReviewLive=false;forceReviewNotice='Game paused; resume with normal controls';forceReviewReport();return}
    forceReviewAuthoritativeUpdate(dt);forceReviewTime+=dt;
  }
  function update(dt){
    if(!forceReviewLive)return;forceReviewAdvance(dt);forceReviewPlayRemaining=Math.max(0,forceReviewPlayRemaining-dt);
    if(forceReviewPlayRemaining<=1e-9){forceReviewLive=false;forceReviewNotice='12-second play limit; press PLAY to continue'}
    if(!forceReviewLive||forceReviewTime-forceReviewLastReport>=.1)forceReviewReport();
  }
  for(const control of[forceReviewColor,forceReviewLevel,forceReviewMount,forceReviewTarget])control.onchange=forceReviewStage;
  document.querySelector('#force-review-reset').onclick=forceReviewStage;
  document.querySelector('#force-review-fire').onclick=()=>{
    const before=shots.length,fired=fireForceLaser(0);forceReviewNotice=fired?'Actual Force volley fired':'Force cooldown: advance .30s before firing again';
    if(fired){forceReviewVolley++;forceReviewPacket=shots.slice(before).map(forceReviewShot)}forceReviewPaint();
  };
  document.querySelector('#force-review-step').onclick=()=>{forceReviewLive=false;for(let n=0;n<18&&state==='playing';n++)forceReviewAdvance(1/120);forceReviewNotice='Advanced .15 seconds';forceReviewPaint()};
  document.querySelector('#force-review-live').onclick=()=>{forceReviewLive=!forceReviewLive;if(forceReviewLive){forceReviewPlayRemaining=12;forceReviewNotice='Playing actual simulation'}else forceReviewNotice='Motion frozen';forceReviewPaint()};
  window.addEventListener('resize',forceReviewPaint);
  forceReviewStage();
'''
end = source.rfind("})();")
assert end > 0, "Production game closure was not found"
source = source[:end] + "\n  const FORCE_REVIEW_HASH=" + json.dumps(digest) + ",FORCE_REVIEW_VERSION=" + json.dumps("v" + version) + ";\n" + controls + source[end:]
(artifacts / "force-review-v179-game.js").write_text(source, encoding="utf-8", newline="")

html = html.replace("<head>", '<head><base href="../">', 1)
html, count = re.subn(
    r'<script src="game\.js\?v=\d+"></script>',
    '<script src="artifacts/force-review-v179-game.js?v=' + version + '"></script>',
    html,
)
assert count == 1, "The production game script tag changed"
memory = '''<script>(()=>{const memory=new Map([['starfighterMuted','true'],['starfighterMusicVolume','0'],['starfighterSfxVolume','0'],['starfighterDiagnostics','0'],['mouseFlight','false']]);Object.defineProperty(window,'localStorage',{value:{get length(){return memory.size},getItem:k=>memory.get(String(k))??null,setItem:(k,v)=>memory.set(String(k),String(v)),removeItem:k=>memory.delete(String(k)),clear:()=>memory.clear(),key:i=>[...memory.keys()][i]??null}});if(!new URLSearchParams(location.search).has('nointro'))history.replaceState(null,'',location.pathname+'?nointro=1');})();</script>'''
style = '''<style>body{height:100vh;padding-top:175px;box-sizing:border-box}#game-shell{width:min(100vw,calc((100vh - 175px)*16/9));max-height:calc(100vh - 175px)}#force-review-tools{position:fixed;inset:0 0 auto;z-index:5000;padding:8px 12px;background:#071522;color:#bdd7e7;font:11px/1.4 system-ui;max-height:240px;overflow:auto}.force-review-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px}.force-review-row label{display:flex;gap:4px;align-items:center}.force-review-row select,.force-review-row button{color:#dff3fd;background:#102938;border:1px solid #3d657d;font:700 10px system-ui;padding:5px 7px;letter-spacing:0}#force-review-roles{display:flex;gap:14px;flex-wrap:wrap;font-size:10px}#force-review-status{display:block;color:#ffe19a;margin-top:4px}#force-review-packet{display:block;color:#d3eafa;font:10px/1.4 ui-monospace,monospace}#force-review-source,.force-review-note{display:block;color:#789eb5;font:9px/1.4 system-ui}#force-review-source{font-family:ui-monospace,monospace}#force-review-tools summary{cursor:pointer;color:#94c6e1;margin-top:3px;font-size:9px}#force-review-report{width:100%;height:120px;box-sizing:border-box;background:#050d17;color:#b6d2e4;border:1px solid #294c65;font:10px/1.4 ui-monospace,monospace;resize:vertical}@media(max-width:900px){body{padding-top:230px}#game-shell{width:min(100vw,calc((100vh - 230px)*16/9));max-height:calc(100vh - 230px)}#force-review-tools{font-size:10px}.force-review-row{gap:4px}.force-review-row select,.force-review-row button{font-size:9px;padding:4px}}</style>'''
html = html.replace("</head>", style + "</head>", 1).replace("<body>", "<body>" + memory, 1)
(artifacts / "force-review-v179.html").write_text(html, encoding="utf-8", newline="")
print(json.dumps({"html": "artifacts/force-review-v179.html?nointro=1", "script": "artifacts/force-review-v179-game.js", "version": "v" + version, "sourceSha256": digest}, indent=2))
