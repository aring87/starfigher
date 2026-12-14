"""Private beam presentation review. All fire, heat and damage are production.

The visible controls use memory-only, muted pilots, held/repositioned targets,
and explicit simulation steps. This is not a natural campaign or performance run.
"""
from pathlib import Path
import hashlib
import json
import re

root = Path(__file__).resolve().parent.parent
out = root / "artifacts"
out.mkdir(exist_ok=True)
raw = (root / "game.js").read_bytes()
source = raw.decode("utf-8")
digest = hashlib.sha256(raw).hexdigest()
html = (root / "index.html").read_text(encoding="utf-8")
version = re.search(r"game.js\?v=(\d+)", html)[1]
def replace_once(a, b):
    global source
    assert source.count(a) == 1, a
    source = source.replace(a, b, 1)
replace_once("  'use strict';", "  'use strict';\n  let beamReviewLive=false;")
replace_once("  function update(dt){", "  function beamReviewAuthoritativeUpdate(dt){")
replace_once("else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}", "else{ctx.fillStyle='#091320';ctx.fillRect(0,0,W,H)}")
replace_once("if(!studio)drawCombatBackdrop();", "if(!studio){ctx.strokeStyle='#28405222';ctx.lineWidth=.5;for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}}")
replace_once("ctx.restore();if(studio)drawBossStatus();else drawForeground()", "ctx.restore();if(studio)drawBossStatus()")
controls = r'''
  const beamReviewPanel=document.createElement('aside');beamReviewPanel.id='beam-review-tools';
  beamReviewPanel.innerHTML=`<b>PRIVATE WEAPON STUDY</b> <label>Weapon <select id="beam-review-mode"><option value="beam">PRISM BEAM</option><option value="cannon">STANDARD CANNON</option></select></label> <label>Scene <select id="beam-review-scene"><option value="targets">NEAREST TARGET</option><option value="debris">DEBRIS BLOCKER</option><option value="sealed">SEALED BOSS</option><option value="exposed">EXPOSED CORES</option><option value="protected">PROTECTED ARRIVAL</option><option value="guardian">ACTIVE GUARDIAN</option></select></label> <button id="beam-review-reset">RESET</button> <button id="beam-review-hold">HOLD FIRE</button> <button id="beam-review-release">RELEASE FIRE</button> <button id="beam-review-step">STEP .2s</button> <button id="beam-review-live">PLAY MOTION</button><output id="beam-review-status"></output><small id="beam-review-source"></small><p>Actual weapon simulation · staged target poses/health · neutral kit · muted · memory-only saves · each PLAY capped at 12 seconds</p><textarea id="beam-review-report" readonly hidden></textarea>`;
  document.body.appendChild(beamReviewPanel);
  const beamReviewMode=document.querySelector('#beam-review-mode'),beamReviewScene=document.querySelector('#beam-review-scene');
  let beamReviewTime=0,beamReviewPlayLeft=0,beamReviewHeld=false,beamReviewLast=0;
  function beamReviewReport(){
    const visible=weaponStudy?.visual,targets=[...enemies,...stageHazards,...epicHeavies];
    const result={sourceSha256:BEAM_REVIEW_HASH,version:'v'+BEAM_REVIEW_VERSION,scene:beamReviewScene.value,mode:weaponStudy?.mode,time:beamReviewTime,live:beamReviewLive,held:beamReviewHeld,state,weapon:player.weaponVariant,heat:weaponStudy?.model.view(),stats:beamStatConfig(),visual:visible?{x:visible.ray.x,y:visible.ray.y,endX:visible.endX,zone:visible.hit?.zone||null,targetHp:visible.hit?.target.hp??null}:null,actors:targets.map(e=>({type:e.type,kind:e.kind||null,x:e.x,y:e.y,hp:e.hp,max:e.maxHp||e.max||null,dead:!!e.dead,active:e.active??null})),boss:boss?{type:boss.type,phase:boss.phase,hp:boss.hp,max:boss.max,hidden:!!boss.hidden,protected:!bossDamageAllowed(boss),weakOpen:!!boss.weakOpen,nodes:activeWeakNodes(boss).map(n=>({hp:n.hp,max:n.max,destroyed:n.destroyed}))}:null,projectiles:shots.length,beamAudioActive:!!sfx.beamNodes,limits:'Private staged, muted, memory-only review. Actors repositioned/held and target health staged. This is not natural combat, a frame benchmark, input hardware or listening validation.'};
    document.querySelector('#beam-review-report').value=JSON.stringify(result);document.querySelector('#beam-review-status').textContent=`${result.mode?.toUpperCase()} · ${result.scene.toUpperCase()} · ${beamReviewHeld?'HELD':'RELEASED'} · ${beamReviewLive?'LIVE':'FROZEN'} · ${beamReviewTime.toFixed(2)}s · HEAT ${Math.round((result.heat?.heat||0)*100)}%${result.heat?.locked?' / COOLING':''} · ${visible?.hit?.zone||'no beam contact'}`;
    document.querySelector('#beam-review-source').textContent='game.js SHA256 '+BEAM_REVIEW_HASH;
  }
  function beamReviewPaint(){draw();beamReviewReport()}
  function beamReviewStage(){
    beamReviewLive=beamReviewHeld=false;beamReviewTime=beamReviewPlayLeft=0;clearInput();
    const scene=beamReviewScene.value;startWeaponLab(beamReviewMode.value,scene==='guardian'?'epic:0':'boss:4');
    enemies=[];enemyShots=[];shots=[];stageHazards=[];epicHeavies=[];particles=[];debris=[];bossFragments=[];pickups=[];stageIntro=0;stageApexIntro=stagePostEliteClock=-1;spawn=stageHazardClock=999;t=25;shake=0;player.x=100;player.y=270;player.inv=99999;
    if(['targets','debris'].includes(scene)){
      boss=miniBoss=null;const random=Math.random;try{Math.random=()=>.01;for(const x of[440,650]){spawnEnemy();const e=enemies.at(-1);Object.assign(e,{x,y:270,hp:100,maxHp:100,speed:0,cool:999,phase:0,combatRole:undefined,roleState:undefined,stageStyle:'drift'});delete e.stageMotion}}finally{Math.random=random}
      if(scene==='debris')stageHazards.push({type:'debris',x:300,y:270,r:24,hp:100,life:999,speed:0,vy:0,rot:0,vr:0,phase:0,color:'#8c98ae'});
    }else{
      Object.assign(boss,{x:610,y:270,clock:3,intro:scene==='protected'?5:0,phaseTransition:0,hidden:false,ritual:null,cool:999,weakOpen:scene==='exposed',weakTimer:999,weakTelegraph:0,hitFlash:0});
      if(scene==='exposed'){const node=activeWeakNodes(boss).find(n=>n.ironBloomIndex===1)||activeWeakNodes(boss)[0];player.y=worldWeakNode(boss,node).y}
      if(scene==='guardian'){beginEpicRitual(boss);for(const h of epicHeavies){h.cool=999;h.x=h.active?440:700;h.y=h.active?270:120}}
    }
    player.pod.x=player.x+50;player.pod.y=player.y;beamReviewPaint()
  }
  function beamReviewAdvance(dt){if(state!=='playing'){beamReviewLive=false;return}beamReviewAuthoritativeUpdate(dt);beamReviewTime+=dt;shake=0}
  function update(dt){if(!beamReviewLive)return;beamReviewAdvance(dt);beamReviewPlayLeft-=dt;if(beamReviewPlayLeft<=0)beamReviewLive=false;if(beamReviewTime-beamReviewLast>=.1||!beamReviewLive){beamReviewLast=beamReviewTime;beamReviewReport()}}
  for(const control of[beamReviewMode,beamReviewScene])control.onchange=beamReviewStage;
  document.querySelector('#beam-review-reset').onclick=beamReviewStage;
  document.querySelector('#beam-review-hold').onclick=()=>{beamReviewHeld=true;keys.add(controlBindings.keyboard.fire[0]);beamReviewReport()};
  document.querySelector('#beam-review-release').onclick=()=>{beamReviewHeld=false;keys.clear();releaseCharge();beamReviewPaint()};
  document.querySelector('#beam-review-step').onclick=()=>{beamReviewLive=false;for(let n=0;n<24;n++)beamReviewAdvance(1/120);beamReviewPaint()};
  document.querySelector('#beam-review-live').onclick=()=>{beamReviewLive=!beamReviewLive;beamReviewPlayLeft=12;document.querySelector('#beam-review-live').textContent=beamReviewLive?'FREEZE MOTION':'PLAY MOTION';beamReviewReport()};
  window.addEventListener('resize',beamReviewPaint);beamReviewStage();
'''
end = source.rfind("})();")
assert end > 0
source = source[:end] + "\nconst BEAM_REVIEW_HASH=" + json.dumps(digest) + ",BEAM_REVIEW_VERSION=" + json.dumps(version) + ";\n" + controls + source[end:]
(out / "beam-review-v181-game.js").write_text(source, encoding="utf-8", newline="")
html = html.replace("<head>", '<head><base href="../">', 1)
html, n = re.subn(r'<script src="game.js\?v=\d+"></script>', '<script src="artifacts/beam-review-v181-game.js?v=' + version + '"></script>', html)
assert n == 1
memory = '''<script>const beamReviewMemory=new Map([['starfighterMuted','true'],['starfighterMusicVolume','0'],['starfighterSfxVolume','0'],['starfighterDiagnostics','0']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>beamReviewMemory.get(String(k))??null,setItem:(k,v)=>beamReviewMemory.set(String(k),String(v)),removeItem:k=>beamReviewMemory.delete(String(k))}});</script>'''
style = '''<style>body{padding-top:120px;box-sizing:border-box}#game-shell{width:min(100vw,calc((100vh - 120px)*16/9));max-height:calc(100vh - 120px)}#beam-review-tools{position:fixed;inset:0 0 auto;z-index:5000;padding:8px 12px;background:#071522;color:#c6dce7;font:10px/1.4 system-ui;max-height:170px;overflow:auto}#beam-review-tools select,#beam-review-tools button{color:#dff7ff;background:#123044;border:1px solid #4b6b7c;font:700 10px system-ui;padding:5px;margin:2px}#beam-review-status{display:block;color:#c8fff1;margin:4px 0}#beam-review-source{display:block;color:#7c9baf;font:9px ui-monospace,monospace}#beam-review-tools p{margin:4px 0;color:#7c9baf}#beam-review-report[hidden]{display:none}</style>'''
html = html.replace("</head>", style + "</head>", 1).replace("<body>", "<body>" + memory, 1)
(out / "beam-review-v181.html").write_text(html, encoding="utf-8", newline="")
print(json.dumps({"page":"artifacts/beam-review-v181.html?nointro=1","sourceSha256":digest,"version":version},indent=2))
