"""Private, staged browser review for native core feedback and local exposure.

The page uses current production functions with in-memory pilot storage. Visible
toolbar actions stage encounters; the only renderer overrides are the explicit
baseline/updated material switch and an optional studio backdrop. It is not a
human playtest, natural campaign build or performance benchmark.
"""
from pathlib import Path
import hashlib
import gzip
import json
import re

root = Path(__file__).resolve().parent.parent
artifacts = root / "artifacts"
artifacts.mkdir(exist_ok=True)
source = (root / "game.js").read_text(encoding="utf-8")
digest = hashlib.sha256((root / "game.js").read_bytes()).hexdigest()
html = (root / "index.html").read_text(encoding="utf-8")
version = re.search(r"game.js\?v=(\d+)", html)[1]
baseline_bytes = gzip.decompress((root / "tools/fixtures/core-feedback-v177-game.js.gz").read_bytes())
baseline_hash = hashlib.sha256(baseline_bytes).hexdigest()
assert baseline_hash == "171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5", "Frozen v177 source changed"
baseline = baseline_bytes.decode("utf-8")
start = baseline.index("  function drawAnatomicalSocketSample(")
end = baseline.index("  const boundedMaterialSamples=", start)
old_painter = baseline[start:end].replace("function drawAnatomicalSocketSample(", "function coreReviewBaselinePainter(", 1)
assert source.count("  function update(dt){") == 1
source = source.replace("  function update(dt){", "  function coreReviewAuthoritativeUpdate(dt){", 1)
source = source.replace("  'use strict';", "  'use strict';\n  let coreReviewLive=false,coreReviewStudio=true;", 1)
source = source.replace("const studio=state==='art'&&artInspection?.isolate;", "const studio=coreReviewStudio||(state==='art'&&artInspection?.isolate);", 1)

controls = r'''
  const coreReviewPanel=document.createElement('aside');coreReviewPanel.id='core-review-tools';
  coreReviewPanel.innerHTML='<div class="core-review-row"><b>PRIVATE CORE STUDY</b><label>Encounter <select id="core-review-kind"></select></label><label>Phase <select id="core-review-phase"></select></label><label>Core <select id="core-review-node"></select></label><button id="core-review-healthy">HEALTHY</button><button id="core-review-half">HALF ONE CORE</button><button id="core-review-open">EXPOSED</button><button id="core-review-break">BREAK FIRST PART</button></div><div class="core-review-row"><button id="core-review-baseline">BASELINE MATERIAL</button><button id="core-review-updated">UPDATED MATERIAL</button><button id="core-review-studio">SHOW STAGE</button><button id="core-review-precision">PRECISION TEST</button><button id="core-review-prime">PRIME BEAK</button><button id="core-review-step">STEP .4s</button><button id="core-review-live">PLAY STAGED MOTION</button><span>Staged actors · held global windows · muted · memory-only saves</span></div><output id="core-review-status"></output><small id="core-review-source"></small><textarea id="core-review-report" readonly hidden spellcheck="false" wrap="off"></textarea>';
  document.body.appendChild(coreReviewPanel);
  const coreReviewKind=document.querySelector('#core-review-kind'),coreReviewPhase=document.querySelector('#core-review-phase'),coreReviewNode=document.querySelector('#core-review-node'),coreReviewUpdatedPainter=drawAnatomicalSocketSample;
  let coreReviewMode='updated',coreReviewShowing='half',coreReviewLastReport=0;
  for(const[family,definitions]of[['mini',miniBossDefs],['main',bossTypes],['epic',epicBossTypes]])for(let index=0;index<definitions.length;index++){
    const option=document.createElement('option');option.value=family+':'+index;option.textContent=(family==='mini'?'ELITE ':family==='epic'?'EPIC ':'APEX ')+definitions[index].name;coreReviewKind.append(option);
  }
  function coreReviewTarget(){return boss||miniBoss}
  function coreReviewPaint(){draw();coreReviewReport()}
  function coreReviewResetOptions(select,total,wanted=0){select.replaceChildren();for(let index=0;index<total;index++){const option=document.createElement('option');option.value=String(index);option.textContent=String(index+1);select.append(option)}select.value=String(Math.max(0,Math.min(total-1,wanted)))}
  function coreReviewSyncHp(e){const nodes=activeWeakNodes(e),floor=e.kind!=='boss'?0:e.epic?e.max*(1-e.phase*.25):e.phase===1?e.max*.5:0;e.hp=floor+nodes.reduce((sum,node)=>sum+node.hp,0)}
  function coreReviewClearEffects(){shots.length=0;enemyShots.length=0;particles.length=0;debris.length=0;bossFragments.length=0;pickups.length=0;shake=0}
  function coreReviewStage({precision=coreReviewTarget()?.precisionExposure===true&&coreReviewKind.value==='main:4',phase=Number(coreReviewPhase.value||0)+1,showing=coreReviewShowing}={}){
    coreReviewLive=false;document.querySelector('#core-review-live').textContent='PLAY STAGED MOTION';
    if(precision){coreReviewKind.value='main:4';startPrecisionBreachLab()}else{
      const[family,raw]=coreReviewKind.value.split(':'),index=Number(raw);if(family==='mini')startMiniBossLab(index);else if(family==='epic')startEpicBossLab(index);else startBossLab(index);
    }
    const e=coreReviewTarget(),phaseCount=e.kind==='mini'?1:e.epic?4:2;e.phase=e.kind==='mini'?undefined:Math.max(1,Math.min(phaseCount,phase));
    Object.assign(e,{intro:0,phaseTransition:0,clock:5,x:700,y:H/2,hitFlash:0,recoil:0,visualAngle:0,animOffset:0,weakOpen:false,weakTelegraph:0,weakTimer:999,cool:999,phaseFlash:0});
    if(e.kind==='mini'){e.anchorY=e.targetY=e.y;e.coreAperture=0;}else e.chargeWindow=0;
    player.inv=999;player.x=120;player.y=H/2;spawn=999;stageIntro=0;stageApexIntro=-1;victoryDelay=null;pendingUpgrade=null;state='playing';artInspection=null;
    const desired=Number(coreReviewNode.value||1),nodes=activeWeakNodes(e);coreReviewResetOptions(coreReviewPhase,phaseCount,(e.phase||1)-1);coreReviewResetOptions(coreReviewNode,nodes.length,desired);
    for(const node of nodes){node.hp=node.max;node.destroyed=false;node.hitTime=e.clock-1;node.damageShown=false;node.damageStage=0;node.detached=false;}
    coreReviewShowing=showing;if(coreReviewShowing==='half'){const node=nodes[Number(coreReviewNode.value)];node.hp=node.max*.5;}
    if(coreReviewShowing==='exposed'){e.weakOpen=true;e.weakTimer=999;}
    coreReviewSyncHp(e);coreReviewClearEffects();show('');hud();coreReviewPaint();
  }
  function coreReviewReport(){
    const e=coreReviewTarget();if(!e)return;
    const nodes=activeWeakNodes(e),report={sourceSha256:CORE_REVIEW_HASH,version:CORE_REVIEW_VERSION,fixture:'private staged native-core study',state,mode:coreReviewMode,live:coreReviewLive,studio:coreReviewStudio,showing:coreReviewShowing,name:e.def.name,kind:e.kind,type:e.type,phase:e.phase||1,clock:e.clock,hp:e.hp,max:e.max,globalOpen:!!e.weakOpen,globalTimer:e.weakTimer,precision:!!e.precisionExposure,nodes:nodes.map((node,index)=>({index,hp:node.hp,max:node.max,destroyed:!!node.destroyed,cue:nodeMaterialCue(e,node,index),local:coreExposure.view(e,node),material:nativeCoreMaterialState({...nodeMaterialCue(e,node,index),health:node.hp/node.max,hit:Math.max(0,1-(e.clock-(node.hitTime??-10))/.14),destroyed:node.destroyed})})),limits:'Explicit staged health/shot controls. Normal global windows held closed or open for inspection. No player storage, human balance or performance evidence.'};
    document.querySelector('#core-review-status').textContent=`${e.def.name} · PHASE ${e.phase||1} · ${coreReviewMode.toUpperCase()} · ${coreReviewShowing.toUpperCase()} · ${coreReviewLive?'LIVE STAGED':'FROZEN'} · ${e.precisionExposure?'PRECISION PROTOTYPE':'NORMAL CORES'} · ${e.hp.toFixed(1)}/${e.max} HP`;
    document.querySelector('#core-review-source').textContent='game.js SHA256 '+CORE_REVIEW_HASH;
    document.querySelector('#core-review-report').value=JSON.stringify(report,null,2);
  }
  function update(dt){if(coreReviewLive){coreReviewAuthoritativeUpdate(dt);if(t-coreReviewLastReport>.2){coreReviewLastReport=t;coreReviewReport()}}}
  coreReviewKind.onchange=()=>coreReviewStage({phase:1});coreReviewPhase.onchange=()=>coreReviewStage();coreReviewNode.onchange=()=>coreReviewStage();
  document.querySelector('#core-review-healthy').onclick=()=>coreReviewStage({showing:'healthy'});
  document.querySelector('#core-review-half').onclick=()=>coreReviewStage({showing:'half'});
  document.querySelector('#core-review-open').onclick=()=>coreReviewStage({showing:'exposed'});
  document.querySelector('#core-review-break').onclick=()=>{const e=coreReviewTarget(),nodes=activeWeakNodes(e),node=nodes.find(item=>!item.destroyed&&(item.tentacleIndex>=0||nativeFractureBaseProfile(e,item)?.groupId))||nodes.find(item=>!item.destroyed);if(node){const group=nativeFractureBaseProfile(e,node)?.groupId,parts=group?nodes.filter(item=>!item.destroyed&&nativeFractureBaseProfile(e,item)?.groupId===group):[node];for(const part of parts)damageWeakNode(e,part,part.hp);coreReviewShowing='broken part';coreReviewPaint()}};
  document.querySelector('#core-review-baseline').onclick=()=>{drawAnatomicalSocketSample=coreReviewBaselinePainter;coreReviewMode='baseline';coreReviewPaint()};
  document.querySelector('#core-review-updated').onclick=()=>{drawAnatomicalSocketSample=coreReviewUpdatedPainter;coreReviewMode='updated';coreReviewPaint()};
  document.querySelector('#core-review-studio').onclick=()=>{coreReviewStudio=!coreReviewStudio;document.querySelector('#core-review-studio').textContent=coreReviewStudio?'SHOW STAGE':'STUDIO BACKDROP';coreReviewPaint()};
  document.querySelector('#core-review-precision').onclick=()=>{coreReviewNode.value='1';coreReviewStage({precision:true,phase:1,showing:'healthy'})};
  document.querySelector('#core-review-prime').onclick=()=>{
    let e=coreReviewTarget();if(!e?.precisionExposure){coreReviewStage({precision:true,phase:1,showing:'healthy'});e=coreReviewTarget()}
    const node=activeWeakNodes(e).find(item=>item.ironBloomIndex===1&&!item.destroyed),point=node&&worldWeakNode(e,node);if(point){e.weakOpen=false;e.weakTimer=999;shots.length=0;shots.push({x:point.x,y:point.y,px:point.x-1,py:point.y,vx:620,vy:0,r:1,d:1,charge:1,pierce:0});armoredHits(e,e.def.c1,0);shots.length=0;shake=0;coreReviewShowing='primed front beak';coreReviewPaint()}
  };
  document.querySelector('#core-review-step').onclick=()=>{for(let step=0;step<48&&state==='playing';step++)coreReviewAuthoritativeUpdate(1/120);shake=0;coreReviewPaint()};
  document.querySelector('#core-review-live').onclick=()=>{coreReviewLive=!coreReviewLive;document.querySelector('#core-review-live').textContent=coreReviewLive?'FREEZE MOTION':'PLAY STAGED MOTION';coreReviewPaint()};
  window.addEventListener('resize',()=>{fitCanvas();coreReviewPaint()});
  coreReviewKind.value='main:4';coreReviewStage({phase:1,showing:'half'});
'''
end = source.rfind("})();")
assert end > 0
source = source[:end] + "\nconst CORE_REVIEW_HASH=" + json.dumps(digest) + ",CORE_REVIEW_VERSION=" + json.dumps("v" + version) + ";\n" + old_painter + controls + source[end:]
(artifacts / "core-review-v178-game.js").write_text(source, encoding="utf-8", newline="")
html = html.replace("<head>", '<head><base href="../">', 1)
html = re.sub(r'<script src="game.js\?v=\d+"></script>', '<script src="artifacts/core-review-v178-game.js?v=' + version + '"></script>', html)
memory = '''<script>const coreReviewMemory=new Map([['starfighterMuted','true'],['starfighterMusicVolume','0'],['starfighterSfxVolume','0'],['starfighterDiagnostics','0']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>coreReviewMemory.get(String(k))??null,setItem:(k,v)=>coreReviewMemory.set(String(k),String(v)),removeItem:k=>coreReviewMemory.delete(String(k))}});if(!new URLSearchParams(location.search).has('nointro'))history.replaceState(null,'',location.pathname+'?nointro=1');</script>'''
style = '''<style>body{height:100vh;padding-top:94px}#game-shell{width:min(100vw,calc((100vh - 94px)*16/9));max-height:calc(100vh - 94px)}#core-review-tools{position:fixed;inset:0 0 auto;z-index:5000;padding:7px 10px;background:#071522;color:#bdd7e7;font:10px/1.4 system-ui;max-height:130px;overflow:auto}.core-review-row{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin:0 0 5px}.core-review-row label{display:flex;gap:4px;align-items:center}.core-review-row select{color:#dff3fd;background:#102938;border:1px solid #3d657d;max-width:240px;font:10px system-ui;padding:4px}.core-review-row button{color:#dff3fd;background:#102938;border:1px solid #3d657d;font:700 9px system-ui;padding:5px 7px;letter-spacing:0}.core-review-row span{color:#86a7bc}#core-review-status{display:block;color:#ffe19a}#core-review-source{display:block;color:#7199b0;font:9px/1.4 ui-monospace,monospace}#core-review-report[hidden]{display:none}@media(max-width:850px){body{padding-top:130px}#game-shell{width:min(100vw,calc((100vh - 130px)*16/9));max-height:calc(100vh - 130px)}}</style>'''
html = html.replace("</head>", style + "</head>", 1).replace("<body>", "<body>" + memory, 1)
(artifacts / "core-review-v178.html").write_text(html, encoding="utf-8", newline="")
print(json.dumps({"html":"artifacts/core-review-v178.html?nointro=1","script":"artifacts/core-review-v178-game.js","version":"v"+version,"sourceSha256":digest,"baselineSha256":baseline_hash},indent=2))
