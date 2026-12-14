"""Private frozen Story actors, native collision/rendering, memory-only saves."""
from pathlib import Path
import hashlib
import re

r = Path(__file__).resolve().parent.parent
raw = (r / 'game.js').read_bytes()
s = raw.decode('utf-8')
digest = hashlib.sha256(raw).hexdigest()
s = s.replace('  function update(dt){', '  function storyReviewUpdate(dt){', 1)
controls = r'''
  function update(dt){} // Review advances only from its visible step controls.
  const review=document.createElement('aside');review.id='story-review';review.innerHTML='<b>PRIVATE STORY EXPOSURE REVIEW</b><label>Encounter <select id="story-kind"></select></label><label>Phase <select id="story-phase"></select></label><button id="story-charge">FULL CHARGED HIT</button><button id="story-tap">QUICK HIT</button><button id="story-step">STEP .16s</button><button id="story-recover">STEP 3s</button><button id="story-reset">RESET</button><output id="story-status"></output><small id="story-hash"></small><textarea id="story-report" hidden readonly></textarea>';document.body.appendChild(review);
  const style=document.createElement('style');style.textContent='#story-review{position:fixed;inset:0 0 auto;z-index:5000;display:flex;gap:7px;align-items:center;flex-wrap:wrap;padding:7px 12px;background:#071522;color:#bcd5df;font:10px system-ui}#story-review button,#story-review select{font:700 10px system-ui;background:#123249;color:#e6faff;border:1px solid #42677e;padding:5px}#story-status{color:#ffe59d;flex-basis:100%}#story-hash{color:#7199aa;font-size:8px}#game-shell{margin-top:92px;max-height:calc(100vh - 92px)}';document.head.appendChild(style);
  for(const[family,defs]of[['main',bossTypes],['mini',miniBossDefs],['epic',epicBossTypes]])for(let i=0;i<defs.length;i++){const option=document.createElement('option');option.value=family+':'+i;option.textContent=family.toUpperCase()+' / '+defs[i].name;$('#story-kind').appendChild(option)}
  for(let i=1;i<=4;i++){const option=document.createElement('option');option.value=String(i);option.textContent=String(i);$('#story-phase').appendChild(option)}
  function storyReviewReport(){const e=boss||miniBoss;if(!e)return;const targets=precisionTargetNodes(e),nodes=activeWeakNodes(e),result={sourceSha256:'__HASH__',state,runMode,bossLab,name:e.def.name,kind:e.kind,phase:e.phase||1,hp:e.hp,globalOpen:e.weakOpen,nodes:nodes.map((n,i)=>({index:i,target:targets.includes(n),position:worldWeakNode(e,n),hp:n.hp,cue:nodeMaterialCue(e,n,i),local:coreExposure.view(e,n)})),limits:'Staged native Story actors. Globals held closed to inspect local openings. Explicit projectile placement, frozen combat, muted audio and private memory storage. No natural playtest or performance claim.'};$('#story-report').value=JSON.stringify(result);$('#story-status').textContent=e.def.name+' / PHASE '+(e.phase||1)+' / STORY / '+nodes.map((n,i)=>{const v=coreExposure.view(e,n);return (targets.includes(n)?'TARGET ':'CORE ')+(i+1)+': '+v.state+' '+Math.round(v.stress*100)+'%'}).join(' · ');$('#story-hash').textContent='game.js SHA256 __HASH__'}
  function storyReviewPaint(){shake=0;hud();draw();storyReviewReport()}
  function storyReviewStage(){goMenu();onboardingController?.close();profile.progress.onboardingSeen=[...ONBOARDING_IDS];start('story');const[family,raw]=$('#story-kind').value.split(':'),index=Number(raw),phase=Number($('#story-phase').value);wave=index+1;if(family==='mini')makeMiniBoss();else if(family==='epic')makeEpicBoss(index,0);else makeBoss();const e=boss||miniBoss;e.phase=family==='mini'?undefined:Math.min(family==='epic'?4:2,phase);$('#story-phase').value=String(e.phase||1);Object.assign(e,{x:690,y:H/2,anchorY:H/2,targetY:H/2,intro:0,phaseTransition:0,hidden:false,ritual:null,clock:5,cool:999,weakOpen:false,weakTelegraph:0,weakTimer:999,visualAngle:0,animOffset:0});e.hp=family==='mini'?e.max:family==='epic'?e.max*(1-(e.phase-1)*.25):e.phase===2?e.max*.5:e.max;Object.assign(player,{x:145,y:H/2,inv:999,critChance:0,laserLevel:0,missileLevel:0,bits:0});player.pod.owned=false;enemies=[];shots=[];enemyShots=[];pickups=[];particles=[];debris=[];bossFragments=[];stageHazards=[];epicHeavies=[];stageIntro=0;stageApexIntro=-1;spawn=stageHazardClock=999;state='playing';show('');soundtrack.pause();storyReviewPaint()}
  function storyReviewHit(charge){const e=boss||miniBoss,n=precisionTargetNodes(e).find(n=>!n.destroyed),p=n&&worldWeakNode(e,n);if(!p)return;shots=[];fire(charge);const shot=shots[0];Object.assign(shot,{px:p.x-1,py:p.y,x:p.x,y:p.y});armoredHits(e,e.def.c1||e.def.color,1/120);shots=[];storyReviewPaint()}
  $('#story-kind').onchange=storyReviewStage;$('#story-phase').onchange=storyReviewStage;$('#story-reset').onclick=storyReviewStage;$('#story-charge').onclick=()=>storyReviewHit(1);$('#story-tap').onclick=()=>storyReviewHit(0);$('#story-step').onclick=()=>{for(let i=0;i<20;i++)storyReviewUpdate(1/120);storyReviewPaint()};$('#story-recover').onclick=()=>{for(let i=0;i<360;i++)storyReviewUpdate(1/120);storyReviewPaint()};storyReviewStage();
'''.replace('__HASH__', digest)
end = s.rfind('})();')
s = s[:end] + controls + s[end:]
(r / 'artifacts/story-exposure-review-v185-game.js').write_text(s, encoding='utf-8')
html = (r / 'index.html').read_text(encoding='utf-8').replace('<head>', '<head><base href="../">', 1)
html = re.sub(r'<script src="game.js\?v=\d+"></script>', '<script src="artifacts/story-exposure-review-v185-game.js"></script>', html)
memory = '<script>const storyMemory=new Map([["starfighterMuted","true"],["starfighterDiagnostics","0"]]);Object.defineProperty(window,"localStorage",{value:{getItem:k=>storyMemory.get(k)??null,setItem:(k,v)=>storyMemory.set(k,String(v)),removeItem:k=>storyMemory.delete(k)}});</script>'
html = html.replace('<body>', '<body>' + memory, 1)
(r / 'artifacts/story-exposure-review-v185.html').write_text(html, encoding='utf-8')
print('Built private Story exposure review:', digest)
