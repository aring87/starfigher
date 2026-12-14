"""Staged production reward/Garage flow. Private memory saves, frozen combat."""
from pathlib import Path
import hashlib
import re

root = Path(__file__).resolve().parent.parent
raw = (root / 'game.js').read_bytes()
source = raw.decode('utf-8')
digest = hashlib.sha256(raw).hexdigest()
controls = r'''
  const flowTools=document.createElement('aside');flowTools.id='flow184-tools';
  flowTools.innerHTML='<b>PRIVATE FLOW REVIEW</b><button id="flow184-apex">APEX CLEAR</button><button id="flow184-elite">ELITE CLEAR</button><button id="flow184-final">FINAL CLEAR</button><button id="flow184-restore">RESTORE SAVE</button><button id="flow184-large">LARGE TEXT</button><output id="flow184-status"></output><small id="flow184-source"></small><textarea id="flow184-report" hidden readonly></textarea>';
  document.body.appendChild(flowTools);
  const flowStyle=document.createElement('style');flowStyle.textContent='#flow184-tools{position:fixed;top:0;left:0;right:0;z-index:9999;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:5px 12px;background:#0a1926;color:#b8d6df;font:10px system-ui;border-bottom:1px solid #426577}#flow184-tools button{padding:5px 9px;background:#123249;color:#e2faff;border:1px solid #466e83;font:700 10px system-ui}#flow184-status{color:#edd392}#flow184-source{flex-basis:100%;color:#779aaa;font-size:8px}#game-shell{margin-top:55px;min-height:calc(100vh - 55px)}';document.head.appendChild(flowStyle);
  $('#flow184-source').textContent='game.js SHA256 __FLOW184_HASH__';
  function flow184Report(){
    const result={sourceSha256:'__FLOW184_HASH__',state,wave,segment:runSegment,garageContext:!!garageRunContext,checkpoint:profile.checkpoint?{segment:profile.checkpoint.segment,valid:!!validateRunCheckpoint(profile.checkpoint)}:null,resources:player?{hp:player.hp,maxHp:player.maxHp,shields:player.shield,dose:player.dose}:null,pending:runProgression?.pending,perks:runProgression?.perks,inventory:garage.inventory.length,equipped:{...garage.equipped},mode:runMode,limits:'Authored earned-gear example and staged native victory/reward handlers. Frozen simulation, muted audio and memory-only saves. No natural playthrough, physical-controller, listening or performance claim.'};
    $('#flow184-report').value=JSON.stringify(result);$('#flow184-status').textContent=`${state.toUpperCase()} · MISSION ${wave} · ${runProgression?.pending||'NO PENDING REWARD'} · ${player?.hp||0}/${player?.maxHp||0} HULL · ${player?.shield||0} SHIELDS`;
  }
  function flow184Setup(mission=1){
    goMenu();onboardingController?.close();profile.progress.onboardingSeen=[...ONBOARDING_IDS];
    const items=[
      {id:'flow184-arc',slot:'weapon',name:'Scatter Emitter',gunVariant:'arc',alignment:'VANGUARD',stats:{damagePct:5,chargePct:2},power:112},
      {id:'flow184-plate',slot:'armor',name:'Capacitor Plate',trait:'capacitor',alignment:'AEGIS',stats:{hull:1,shields:1},power:111},
      {id:'flow184-vector',slot:'engine',name:'Vector Governor',trait:'vector',alignment:'VECTOR',stats:{chargePct:4,evadePct:1},power:111},
      {id:'flow184-relay',slot:'pod',name:'Rear Relay',trait:'relay',alignment:'VECTOR',stats:{podDamagePct:5,podSize:1},power:112},
      {id:'flow184-siege',slot:'weapon',name:'Siege Emitter',gunVariant:'siege',alignment:'VANGUARD',stats:{damagePct:7,chargePct:6},power:119},
      {id:'flow184-ablative',slot:'armor',name:'Ablative Shell',trait:'ablative',alignment:'AEGIS',stats:{hull:2,evadePct:2},power:117},
      {id:'flow184-siphon',slot:'pod',name:'Absorption Siphon',trait:'siphon',alignment:'VECTOR',stats:{podDamagePct:8,weakPct:4},power:115}
    ];
    garage.inventory=items.map(item=>normalizeGearItem({...item,tier:2,source:'PRIVATE REVIEW EXAMPLE'}));garage.equipped=Object.fromEntries(garage.inventory.slice(0,4).map(item=>[item.slot,item.id]));
    start('story');wave=mission;beginStage(false,false);player.hp=Math.min(2,player.maxHp);player.shield=1;player.dose=43;player.pod.owned=true;player.laserColor='red';player.laserLevel=Math.min(3,mission);player.bits=1;player.inv=0;sfx.setMuted(true);soundtrack.pause();
  }
  function flow184Clear(final=false){flow184Setup(final?10:1);makeBoss();handleBossDefeat(boss);const delayed=victoryDelay;victoryDelay=null;delayed?.run();flow184Report()}
  $('#flow184-apex').onclick=()=>flow184Clear(false);
  $('#flow184-elite').onclick=()=>{flow184Setup();makeMiniBoss();miniBoss=null;miniBossSpawned=true;collectGear(normalizeGearItem({id:'flow184-elite-drop',slot:'engine',tier:1,name:'Recovery Drive',trait:'scavenger',alignment:'VECTOR',power:113,stats:{speedPct:3},source:'PRIVATE ELITE DROP'}));bankRunLoot();presentTacticalRetrofit(()=>{});flow184Report()};
  $('#flow184-final').onclick=()=>flow184Clear(true);
  $('#flow184-restore').onclick=()=>{loadGame();flow184Report()};
  $('#flow184-large').onclick=()=>{uiText.set(uiText.value==='large'?'standard':'large');flow184Report()};
  setInterval(flow184Report,200);flow184Clear();
'''
controls = controls.replace('__FLOW184_HASH__', digest)
marker = '  function update(dt){'
assert source.count(marker) == 1
source = source.replace(marker, marker + 'return; // Private review: no combat ticks.\n', 1)
end = source.rfind('})();')
assert end > 0
(root / 'artifacts/garage-flow-review-v184-game.js').write_text(source[:end] + controls + source[end:], encoding='utf-8')
html = (root / 'index.html').read_text(encoding='utf-8').replace('<head>', '<head><base href="../">', 1)
html = re.sub(r'<script src="game.js\?v=\d+"></script>', '<script src="artifacts/garage-flow-review-v184-game.js"></script>', html)
memory = '<script>const flow184Memory=new Map([["starfighterMuted","true"],["starfighterDiagnostics","0"]]);Object.defineProperty(window,"localStorage",{value:{getItem:k=>flow184Memory.get(k)??null,setItem:(k,v)=>flow184Memory.set(k,String(v)),removeItem:k=>flow184Memory.delete(k)}});</script>'
html = html.replace('<body>', '<body>' + memory, 1)
(root / 'artifacts/garage-flow-review-v184.html').write_text(html, encoding='utf-8')
print('Built private Garage/reward flow review:', digest)
