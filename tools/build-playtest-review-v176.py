"""Private UI review of current production. All saves remain in memory.

Only writes artifacts/playtest-review-v176.html and -game.js. The review uses
actual reward/reference renderers, frozen simulation and explicit stage buttons.
It is UI evidence, not a campaign/balance or performance measurement.
"""
from pathlib import Path
import hashlib
import re

root = Path(__file__).resolve().parent.parent
raw_source = (root / "game.js").read_bytes()
source = raw_source.decode("utf-8")
page = (root / "index.html").read_text(encoding="utf-8")
version_match = re.search(r'game\.js\?v=(\d+)', page)
assert version_match, "Production game cache tag missing"
version = version_match[1]
digest = hashlib.sha256(raw_source).hexdigest()
update_marker = "function update(dt){"
assert source.count(update_marker) == 1, "Frozen simulation marker changed"
source = source.replace(update_marker, update_marker + "return; // Private review: simulation frozen.\n", 1)

controls = r'''
  // Authored review controls. No game internals are exported to the page.
  const review176Panel=document.createElement('aside');review176Panel.id='playtest-review-tools';
  review176Panel.innerHTML='<div class="review176-toolbar"><b>PRIVATE UI FIXTURE</b><button id="review176-menu" type="button">MENU</button><button id="review176-recovery" type="button">RECOVERY</button><button id="review176-firstperk" type="button">FIRST PERK</button><button id="review176-replacement" type="button">REPLACEMENT</button><button id="review176-large" type="button">LARGE TEXT</button><span>Frozen simulation · memory-only saves · muted</span></div><div class="review176-evidence"><output id="review176-status" aria-live="polite"></output><code id="review176-source"></code></div><textarea id="review176-report" readonly hidden spellcheck="false" aria-label="Private UI review state"></textarea>';
  document.body.appendChild(review176Panel);document.querySelector('#review176-source').textContent='game.js SHA256 '+REVIEW176_SOURCE_SHA;
  let review176Stage='MENU';
  function review176Report(){
    const report={fixture:'Private staged UI; not a human campaign or timing test',build:REVIEW176_BUILD,sourceSha256:REVIEW176_SOURCE_SHA,stage:review176Stage,state,guideOpen:!!fieldGuide?.isOpen,textSize:uiText.value,hull:player?`${player.hp}/${player.maxHp}`:null,shields:player?.shield,dose:player?.dose,perks:runProgression?.perks||[],offer:runProgression?.offer||[],memoryKeys:review176Memory.size,frozen:true,muted};
    document.querySelector('#review176-report').value=JSON.stringify(report,null,2);
    document.querySelector('#review176-status').textContent=`${review176Stage} · ${state.toUpperCase()}${fieldGuide?.isOpen?' · ENCYCLOPEDIA OPEN':''} · ${uiText.value.toUpperCase()} TEXT · ${player?.hp||0}/${player?.maxHp||0} HULL · ${Math.round(player?.dose||0)}% DELTA`;
  }
  function review176CloseReference(){fieldGuide?.close();if($('#flight-deck')?.open)$('#flight-deck').close();if($('#controls-dialog')?.open)controlsUI?.close()}
  function review176Setup(perks,mission){
    review176CloseReference();goMenu();profile.progress.onboardingSeen=[...ONBOARDING_IDS];
    const examples=[
      {id:'review176-weapon',slot:'weapon',tier:2,name:'Review Siege Emitter',stats:{damagePct:5,chargePct:6},gunVariant:'siege',alignment:'VANGUARD',power:112},
      {id:'review176-armor',slot:'armor',tier:2,name:'Review Capacitor Plate',stats:{hull:1,shields:1},trait:'capacitor',alignment:'AEGIS',power:112},
      {id:'review176-engine',slot:'engine',tier:2,name:'Review Scavenger Drive',stats:{chargePct:4,profilePct:3},trait:'scavenger',alignment:'VECTOR',power:110},
      {id:'review176-pod',slot:'pod',tier:2,name:'Review Siphon Core',stats:{podDamagePct:7,weakPct:4},trait:'siphon',alignment:'VECTOR',power:113}
    ];
    garage.inventory=examples.map(item=>normalizeGearItem({...item,source:'PRIVATE UI EXAMPLE',locked:false}));garage.equipped=Object.fromEntries(garage.inventory.map(item=>[item.slot,item.id]));
    start('story');wave=mission;runProgression=runRewards.validate({...runRewards.fresh(),perks});applyRunPerks();
    player.hp=Math.min(2,player.maxHp);player.shield=1;player.dose=93;player.bits=0;player.inv=0;
    player.pod.owned=true;player.pod.mode='docked';player.pod.dockSide=player.pod.returnSide='front';player.laserColor='blue';player.laserLevel=mission<2?1:2;
    player.secondChanceReady=false;clearInput();
  }
  function review176Menu(){review176CloseReference();goMenu();review176Stage='MENU';review176Report()}
  function review176Recovery(){review176Setup([],1);review176Stage='RECOVERY';presentTacticalRetrofit(()=>{});review176Report()}
  function review176Perks(replacing=false){
    review176Setup(replacing?['secondChance','precisionRelay','coreSurge']:[],replacing?4:1);review176Stage=replacing?'REPLACEMENT':'FIRST PERK';
    const offer=replacing?['bitReclaimer','fieldNanites','deltaReserve']:['precisionRelay','bitReclaimer','fieldNanites'];
    runProgression=runRewards.validate({...runProgression,offer,pending:'perk',pendingWave:wave});
    queueRunDoctrine('PRIVATE STAGED APEX UI',wave+1,0);const queued=victoryDelay;victoryDelay=null;if(!queued?.run)throw new Error('Private perk fixture needs the production queued reward path');queued.run();
    if(replacing)document.querySelector('[data-perk="deltaReserve"]')?.click();review176Report();
  }
  document.querySelector('#review176-menu').onclick=review176Menu;
  document.querySelector('#review176-recovery').onclick=review176Recovery;
  document.querySelector('#review176-firstperk').onclick=()=>review176Perks(false);
  document.querySelector('#review176-replacement').onclick=()=>review176Perks(true);
  document.querySelector('#review176-large').onclick=()=>{uiText.set(uiText.value==='large'?'standard':'large');fitCanvas();review176Report()};
  document.addEventListener('click',review176Report);document.addEventListener('input',review176Report);document.addEventListener('close',review176Report,true);
  review176Menu();
'''

end = source.rfind("})();")
assert end >= 0, "Production closure marker missing"
injected = f"const REVIEW176_SOURCE_SHA={digest!r},REVIEW176_BUILD='v{version}';\n" + controls
artifacts = root / "artifacts"
artifacts.mkdir(exist_ok=True)
(artifacts / "playtest-review-v176-game.js").write_text(source[:end] + injected + source[end:], encoding="utf-8")

page = page.replace("<head>", '<head><base href="../">', 1)
page, replaced = re.subn(r'<script src="game\.js\?v=\d+"></script>', f'<script src="artifacts/playtest-review-v176-game.js?v={version}-{digest[:12]}"></script>', page)
assert replaced == 1, "Expected exactly one production script tag"
memory = r'''<script>
// Page-local storage substitute installed before any game/settings script.
const review176Memory=new Map([['starfighterMuted','true'],['starfighterMusicVolume','0'],['starfighterSfxVolume','0']]);
Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:key=>review176Memory.get(String(key))??null,setItem:(key,value)=>review176Memory.set(String(key),String(value)),removeItem:key=>review176Memory.delete(String(key)),clear:()=>review176Memory.clear(),key:index=>[...review176Memory.keys()][index]??null,get length(){return review176Memory.size}}});
const review176Url=new URL(window.location.href);review176Url.searchParams.set('nointro','1');window.history.replaceState(null,'',review176Url);
</script>'''
style = r'''<style>
body{height:100vh;padding-top:68px}
#game-shell{width:min(100vw,calc((100vh - 68px)*16/9));max-height:calc(100vh - 68px)}
#playtest-review-tools{position:fixed;inset:0 0 auto;z-index:4000;min-height:60px;padding:5px 9px;background:#071522;color:#cde5ef;font:10px/1.3 system-ui;text-align:left;border-bottom:1px solid #38576a}
.review176-toolbar,.review176-evidence{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.review176-toolbar button{padding:5px 8px;border:1px solid #46778e;background:#123042;color:#d6ecf6;font:700 10px/1.2 system-ui;letter-spacing:0;cursor:pointer}
.review176-toolbar button:focus-visible{outline:2px solid #ffd166;outline-offset:2px}
.review176-toolbar span{color:#95b1c2}.review176-evidence{margin-top:5px;justify-content:space-between}
#review176-status{color:#f7d886}#review176-source{color:#85a5b9;font:9px/1.25 ui-monospace,monospace;overflow-wrap:anywhere}
@media(max-width:760px){body{padding-top:105px}#game-shell{width:min(100vw,calc((100vh - 105px)*16/9));max-height:calc(100vh - 105px)}#playtest-review-tools{min-height:96px}}
</style>'''
page = page.replace("</head>", style + "</head>", 1).replace("<body>", "<body>" + memory, 1)
(artifacts / "playtest-review-v176.html").write_text(page, encoding="utf-8")
print(f"Built private v{version} review; game.js SHA256 {digest}.")
print("Open artifacts/playtest-review-v176.html?nointro=1. Default MENU; staged, frozen, memory-only, muted.")
