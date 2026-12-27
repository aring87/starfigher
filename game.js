(() => {
  'use strict';
  const canvas=document.querySelector('#game'),W=canvas.width,H=canvas.height;
  let ctx=canvas.getContext('2d');
  const $=s=>document.querySelector(s),keys=new Set(),screens=[...document.querySelectorAll('.screen')];
  // Preserve the authored 960x540 arena while matching a large/high-DPI display.
  // The 2x ceiling bounds GPU cost and leaves input/collision coordinates intact.
  function fitCanvas(){
    const rect=canvas.getBoundingClientRect(),density=Number(window.devicePixelRatio)||1,scale=Math.min(window.StarfighterTouch?.renderLimit||2,Math.max(1,rect.width/W*density));
    const width=Math.round(W*scale),height=Math.round(H*scale);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(fitCanvas).observe(canvas);
  addEventListener('resize',fitCanvas);document.addEventListener('fullscreenchange',fitCanvas);fitCanvas();
  const storage=(()=>{
    const memory=new Map(),sessionKeys=new Set(),protectedKeys=new Set();let sessionOnly=false,hardFailure=false;
    function unavailable(reason='Browser storage is blocked or full.',preserved=false){sessionOnly=true;if(!preserved)hardFailure=true;const status=$('#save-status');if(status){status.hidden=false;status.textContent='SESSION SAVE ONLY';status.title=reason+' Progress remains available in this tab but may be lost when it closes.'}}
    function settle(){if(!sessionOnly||hardFailure||protectedKeys.size||sessionKeys.size)return;sessionOnly=false;const status=$('#save-status');if(status){status.hidden=true;status.textContent='';status.title=''}}
    return{
      get sessionOnly(){return sessionOnly},
      getItem(key){key=String(key);if(sessionKeys.has(key))return memory.get(key)??null;try{const value=localStorage.getItem(key);if(value===null)memory.delete(key);else memory.set(key,value);return value}catch{unavailable();return memory.get(key)??null}},
      setItem(key,value){key=String(key);value=String(value);memory.set(key,value);if(protectedKeys.has(key)){sessionKeys.add(key);unavailable('An existing save could not be read and has been preserved.',true);return}try{localStorage.setItem(key,value);sessionKeys.delete(key)}catch{sessionKeys.add(key);unavailable()}},
      removeItem(key){key=String(key);memory.delete(key);try{localStorage.removeItem(key);sessionKeys.delete(key);protectedKeys.delete(key)}catch{sessionKeys.add(key);unavailable()}settle()},
      protectItem(key){protectedKeys.add(String(key));unavailable('An existing save could not be read and has been preserved.',true)}
    }
  })();
  const touchAPI=window.StarfighterTouch,bindingsAPI=window.StarfighterBindings,controlsStorage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)};
  let controlBindings=bindingsAPI.load(controlsStorage),controlsUI=null,gamepadController=null,inputDevice=(device=>touchAPI?.startDevice(device)||device)(window.STARFIGHTER_TRAINING_SANDBOX&&window.STARFIGHTER_INPUT_DEVICE==='controller'?'controller':'keyboard'),touchUI=null,controlsReturnFocus=null,padNavDirection='',padNavNext=0,padNavRoot=null,inputFocused=true;
  let fieldGuide=null,fieldGuideReturnFocus=null,diagnosticLoadout=null,diagnosticEncounter='';
  const uiText=window.StarfighterUiText.create({document,storage:window.STARFIGHTER_TRAINING_SANDBOX?{getItem:key=>controlsStorage.getItem(key),setItem(key,value){controlsStorage.setItem(key,value);return false}}:controlsStorage,
    onChange(value,{persist}){if(persist&&window.STARFIGHTER_TRAINING_SANDBOX)window.parent?.postMessage?.({type:'starfighter-ui-text-changed',value},window.location.origin)}});
  const releaseNumber=(document.querySelector?.('script[src*="game.js"]')?.src||'').match(/[?&]v=(\d+(?:\.\d+)?)/)?.[1];
  const recorder=window.STARFIGHTER_TRAINING_SANDBOX?null:window.StarfighterRecorder?.create({document,canvas,width:W,height:H});
  const releaseTag=releaseNumber?'v'+releaseNumber:'dev';
  $('#release-number').textContent=releaseTag;
  // Opt-in local performance log (see diagnostics.js). Uses the raw browser store, never the game's save wrapper,
  // and is inert in the isolated Flight School document. Every call below is a no-op while the log is off.
  const diagnostics=window.StarfighterDiagnostics?.create?.({window,document,sandbox:!!window.STARFIGHTER_TRAINING_SANDBOX,
    version:releaseTag,
    storage:{getItem:key=>{try{return window.localStorage.getItem(key)}catch{return null}},setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>{try{window.localStorage.removeItem(key)}catch{}}}})
    ||{active:false,enabled:false,frame(){},idle(){},mark(){},setContext(){},setKey(){},setSettings(){},setEnvironment(){},bind(){return false}};
  diagnostics.setKey(()=>boss?`${boss.epic?'epic':'boss'}:${boss.type}:p${boss.phase}`:miniBoss?`mini:${miniBoss.type??'x'}`:`field:${runMode}:${wave}`);
  diagnostics.setContext(()=>({state,mode:runMode,segment:runSegment,wave,lab:!!bossLab,
    boss:boss?{kind:boss.kind,type:boss.type,epic:!!boss.epic,phase:boss.phase,hp:+(boss.hp/boss.max||0).toFixed(2),weakOpen:!!boss.weakOpen,exposedCores:activeWeakNodes(boss).filter(node=>nodeIsExposed(boss,node)).length,precisionTest:bossLab&&boss.precisionExposure===true}:null,
    mini:miniBoss?{type:miniBoss.type,hp:+(miniBoss.hp/miniBoss.max||0).toFixed(2)}:null,
    enemies:enemies?.length,enemyShots:enemyShots?.length,shots:shots?.length,particles:particles?.length,debris:debris?.length,fragments:bossFragments?.length,pickups:pickups?.length,
    paletteCache:nativePaletteCache.size,runSeconds:Math.round(runElapsed)}));
  diagnostics.setSettings(()=>({reducedMotion:!!settings.reducedMotion,clearCombat:!!settings.clearCombat,collisionGuide:!!settings.collisionGuide,uiText:uiText.value,
    muted:!!muted,musicVolume,sfxVolume,mouseFlight:!!mouse.move,inputDevice}));
  diagnostics.setEnvironment(()=>({canvas:[canvas.width,canvas.height],fullscreen:!!document.fullscreenElement}));
  // Only explicit combat fields cross this boundary. Pilot names, inventories,
  // checkpoints and user-authored text never enter the playtest export.
  diagnostics.setBuild?.(()=>diagnosticBuild());
  diagnostics.bind(document);
  const emptyPadFrame=()=>({connected:false,moveX:0,moveY:0,fire:false,precision:false,pressed:{},nav:{x:0,y:0},rawButtons:[]});
  let padFrame=emptyPadFrame();
  const keyHeld=action=>(controlBindings.keyboard[action]||[]).some(code=>keys.has(code));
  const inputLabel=action=>inputDevice==='touch'?touchAPI.label(action):inputDevice==='controller'&&controlBindings.controller[action]?bindingsAPI.labelButton(controlBindings.controller[action][0]):bindingsAPI.labelKey(controlBindings.keyboard[action][0]);
  let bossLabMini=false,artInspection=null;
  const mouse={x:W*.5,y:H*.5,inside:false,firing:false,move:storage.getItem('mouseFlight')==='true'};
  const settings=window.STARFIGHTER_SETTINGS||{reducedMotion:false,clearCombat:false,collisionGuide:false};
  const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const spriteAtlas=new Image();spriteAtlas.src='assets/combat-sprite-atlas.png';
  const bossSpriteFiles=['boss-01-bloodstar-animated-v2.png','boss-02-twin-maw-alpha-v2.png','boss-03-helix-crown-alpha-v2.png','boss-04-rift-wraith-alpha-v2.png','boss-05-iron-bloom-screen.png','boss-06-void-leviathan-screen.png','boss-07-prism-warden-screen.png','boss-08-gravebell-screen.png','boss-09-solar-hydra-screen.png','boss-10-omega-heart-screen.png'];
  const bossSprites=bossSpriteFiles.map((name,index)=>loadBossAsset(`assets/bosses/${name}`,index>=1&&index<=3));
  const bloodstarPhaseSprites=[
    loadBossAsset('assets/bosses/boss-01-bloodstar-phase1-4frame-alpha-v4.png',true,true),
    loadBossAsset('assets/bosses/boss-01-bloodstar-phase2-4frame-alpha-v4.png',true,true)
  ];
  const riftPhaseSprites=[
    loadBossAsset('assets/bosses/boss-04-rift-wraith-phase1-4frame-alpha-v5.png',true,true),
    loadBossAsset('assets/bosses/boss-04-rift-wraith-phase2-4frame-alpha-v3.png',true,true)
  ];
  const riftPhase1InbetweenSprite=loadBossAsset('assets/bosses/boss-04-rift-wraith-phase1-inbetweens-4frame-alpha-v2.png',true,true);
  const ironBloomPhaseSprites=[
    loadBossAsset('assets/bosses/boss-05-iron-bloom-phase1-4frame-alpha-v2.png',true,true),
    loadBossAsset('assets/bosses/boss-05-iron-bloom-phase2-4frame-alpha-v2.png',true,true)
  ];
  const ironBloomInbetweenSprites=[
    loadBossAsset('assets/bosses/boss-05-iron-bloom-phase1-inbetweens-4frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-05-iron-bloom-phase2-inbetweens-4frame-alpha-v1.png',true,true)
  ];
  const voidLeviathanGranularSprites=[
    loadBossAsset('assets/bosses/boss-06-void-leviathan-phase1-granular-16frame-alpha-v3.png',true,true),
    loadBossAsset('assets/bosses/boss-06-void-leviathan-phase2-granular-16frame-alpha-v3.png',true,true)
  ];
  const voidLeviathanTentacleWeakSprites=[
    loadBossAsset('assets/bosses/boss-06-void-leviathan-phase1-tentacle-weak-mask-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-06-void-leviathan-phase2-tentacle-weak-mask-16frame-alpha-v1.png',true,true)
  ];
  const prismWardenGranularSprites=[
    loadBossAsset('assets/bosses/boss-07-prism-warden-phase1-granular-16frame-alpha-v3.png',true,true),
    loadBossAsset('assets/bosses/boss-07-prism-warden-phase2-granular-16frame-alpha-v3.png',true,true)
  ];
  const prismWardenWeakGlowSprites=[
    loadBossAsset('assets/bosses/boss-07-prism-warden-phase1-weak-glow-mask-16frame-alpha-v2.png',true,true),
    loadBossAsset('assets/bosses/boss-07-prism-warden-phase2-weak-glow-mask-16frame-alpha-v2.png',true,true)
  ];
  const gravebellGranularSprites=[
    loadBossAsset('assets/bosses/boss-08-gravebell-phase1-granular-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-08-gravebell-phase2-granular-16frame-alpha-v1.png',true,true)
  ];
  const gravebellWeakGlowSprites=[
    loadBossAsset('assets/bosses/boss-08-gravebell-phase1-weak-glow-mask-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-08-gravebell-phase2-weak-glow-mask-16frame-alpha-v1.png',true,true)
  ];
  const solarHydraGranularSprites=[
    loadBossAsset('assets/bosses/boss-09-solar-hydra-phase1-granular-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-09-solar-hydra-phase2-granular-16frame-alpha-v1.png',true,true)
  ];
  const omegaHeartGranularSprites=[
    loadBossAsset('assets/bosses/boss-10-omega-heart-phase1-granular-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-10-omega-heart-phase2-granular-16frame-alpha-v1.png',true,true)
  ];
  const omegaHeartWeakGlowSprites=[
    loadBossAsset('assets/bosses/boss-10-omega-heart-phase1-weak-glow-mask-16frame-alpha-v1.png',true,true),
    loadBossAsset('assets/bosses/boss-10-omega-heart-phase2-weak-glow-mask-16frame-alpha-v1.png',true,true)
  ];
  const bossInbetween32Files={
    5:['boss-06-void-leviathan-phase1-inbetweens-16frame-alpha-v1.png','boss-06-void-leviathan-phase2-inbetweens-16frame-alpha-v1.png'],
    6:['boss-07-prism-warden-phase1-inbetweens-16frame-alpha-v1.png','boss-07-prism-warden-phase2-inbetweens-16frame-alpha-v1.png'],
    7:['boss-08-gravebell-phase1-inbetweens-16frame-alpha-v1.png','boss-08-gravebell-phase2-inbetweens-16frame-alpha-v1.png'],
    8:['boss-09-solar-hydra-phase1-inbetweens-16frame-alpha-v1.png','boss-09-solar-hydra-phase2-inbetweens-16frame-alpha-v1.png'],
    9:['boss-10-omega-heart-phase1-inbetweens-16frame-alpha-v1.png','boss-10-omega-heart-phase2-inbetweens-16frame-alpha-v1.png']
  },bossInbetween32Dimensions={5:[1254,1254],6:[1536,1024],7:[1280,1280],8:[1280,1280],9:[1280,1280]},bossInbetween32Sprites={};
  const bloodstarWeakpointAtlases=[
    Array.from({length:8},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase1-node${index+1}-pixel-weakpoint-v3.png`,true)),
    Array.from({length:8},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase2-node${index+1}-pixel-weakpoint-v3.png`,true))
  ];
  const bloodstarTentacleMasks=[
    Array.from({length:6},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase1-tentacle${index+1}-remove-mask-v4.png`,true)),
    Array.from({length:6},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase2-tentacle${index+1}-remove-mask-v4.png`,true))
  ];
  const bloodstarTentacleFragments=[
    Array.from({length:6},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase1-tentacle${index+1}-fragment-v4.png`,true)),
    Array.from({length:6},(_,index)=>loadBossAsset(`assets/bosses/weakpoint-atlases/bloodstar-phase2-tentacle${index+1}-fragment-v4.png`,true))
  ];
  // Remove native ownership before resampling; subtracting separately scaled
  // edge coverage leaves a translucent outline even with a correct mask.
  const bloodstarScratch=document.createElement('canvas'),bloodstarScratchCtx=bloodstarScratch.getContext('2d');bloodstarScratch.width=bloodstarScratch.height=627;
  const bossWeakpointFiles=['boss-01-bloodstar-weakpoints.png','boss-02-twin-maw-weakpoints.png','boss-03-helix-crown-weakpoints.png','boss-04-rift-wraith-weakpoints.png','boss-05-iron-bloom-weakpoints.png','boss-06-void-leviathan-weakpoints.png','boss-07-prism-warden-weakpoints.png','boss-08-gravebell-weakpoints.png','boss-09-solar-hydra-weakpoints.png','boss-10-omega-heart-weakpoints.png'];
  const bossWeakpointSprites=bossWeakpointFiles.map(name=>loadBossAsset(`assets/weakpoints/${name}`));
  const stageDefs=Array.isArray(window.STARFIGHTER_STAGES)&&window.STARFIGHTER_STAGES.length?window.STARFIGHTER_STAGES:[{id:1,name:'LAST SIGNAL',sector:'DEEP SPACE',art:null,briefing:'Survive the signal corridor.',hazard:'wreck',hazardLabel:'DEBRIS',sky:['#030612','#13234a','#4d1d57'],accent:'#4ef5ff',accent2:'#ff4f9a',silhouette:'#03050a',enemyStyle:'drift',scroll:1}];
  const miniBossDefs=[
    {file:'elite-01-shattered-meridian-atlas-alpha-v2.png',color:'#62eaff',accent:'#d66cff',w:190,h:128,r:48,rate:8.6,flex:3.2,key:true,weak:[[-9,-31],[7,0],[-9,31]]},
    {file:'elite-02-cinder-rail-atlas-alpha-v2.png',color:'#ff9d25',accent:'#44f6df',w:192,h:128,r:49,rate:8.2,flex:3.8,key:true,weak:[[-4,-30],[-8,0],[-4,30]]},
    {file:'elite-03-pelagic-trench-atlas-alpha-v2.png',color:'#55fff0',accent:'#82ff72',w:198,h:126,r:48,rate:8,flex:5,key:false,weak:[[-3,-33],[5,0],[-3,33]]},
    {file:'elite-04-crystal-vesper-atlas-alpha-v2.png',color:'#d7fbff',accent:'#df78ff',w:190,h:130,r:48,rate:8.5,flex:4.2,key:false,weak:[[-4,-32],[4,0],[-4,32]]},
    {file:'elite-05-iron-orchard-atlas-alpha-v2.png',color:'#ffca4a',accent:'#5fffd2',w:198,h:132,r:50,rate:7.8,flex:5.2,key:false,weak:[[-3,-34],[8,0],[-3,34]]},
    {file:'elite-06-hollow-engine-atlas-alpha-v2.png',color:'#6cff88',accent:'#ff526e',w:194,h:132,r:50,rate:8.8,flex:4.6,key:true,weak:[[-10,-30],[-15,0],[-10,30]]},
    {file:'elite-07-necropolis-relay-atlas-alpha-v2.png',color:'#87efff',accent:'#ad79ff',w:190,h:126,r:48,rate:8.1,flex:3.7,key:true,weak:[[-5,-31],[8,0],[-5,31]]},
    {file:'elite-08-helios-scar-atlas-alpha-v2.png',color:'#ffb03c',accent:'#ff5c31',w:196,h:132,r:50,rate:8.7,flex:4.8,key:true,weak:[[-8,-33],[-12,0],[-8,33]]},
    {file:'elite-09-eventide-engine-atlas-alpha-v2.png',color:'#baf7ff',accent:'#9e68ff',w:188,h:130,r:49,rate:7.9,flex:5,key:true,weak:[[-2,-34],[4,0],[-2,34]]},
    {file:'elite-10-last-signal-atlas-alpha-v2.png',color:'#58efff',accent:'#ff4fbd',w:194,h:130,r:50,rate:8.4,flex:4.3,key:true,weak:[[-6,-33],[7,0],[-6,33]]}
  ];
  // Native emissive anatomy measured in each 384x256 atlas cell, mapped
  // into the authored render size. These tracks drive art and hit detection.
  const miniBossCoreTracks=[
    [[[12.77,-20.29],[27.26,8.08],[10.69,29.72]],[[14.9,-16.7],[21.45,7.31],[18.15,32.94]],[[15.11,-13.99],[19.14,7.54],[17.99,31.44]],[[12.27,-14.76],[12.94,6.63],[13.3,30.03]],[[12.33,-16.74],[26.71,6.12],[10.86,29.76]],[[15.79,-16.08],[19.86,6.29],[19.57,31.02]],[[14.49,-16.05],[19.43,6.2],[19.68,36.01]],[[16.51,-20.27],[13.02,5.89],[10.63,28.64]],[[12.54,-16.5],[26.54,5.15],[8.69,26.72]],[[14.18,-15.69],[21.36,4.59],[16.54,35.79]],[[11.37,-15.28],[19.47,4.62],[17.36,34.5]],[[15.51,-17.94],[12.79,4.03],[14.71,36.28]],[[20.27,-16.16],[26.14,3.35],[8.97,29.28]],[[13.34,-16.57],[20.37,2.77],[17.74,31.46]],[[12.8,-18.72],[18.24,2.59],[16.78,32.49]],[[15.79,-20.17],[14.03,2.26],[15.72,35.81]]],
    [[[23.59,-18.66],[-0.89,7.78],[20.44,33.74]],[[21.8,-16.58],[-2.67,7.85],[17.11,33.61]],[[22.02,-16.43],[-4.08,7.82],[18.82,32.96]],[[18.98,-16.65],[-5.42,7.95],[18.04,32.17]],[[26.89,-21.57],[-1.02,6.17],[19.39,31.88]],[[22.94,-21.67],[-2.86,6.3],[16.4,30.83]],[[24.3,-21.14],[-4.27,5.86],[15.31,30.19]],[[22.68,-19.34],[-6.48,5.35],[17.89,27.48]],[[25.45,-25.23],[-3.36,4.25],[13.14,32.82]],[[26.79,-23.87],[-4.4,4.23],[11.38,32.11]],[[25.6,-24.31],[-5.95,3.76],[11.26,34.03]],[[24.31,-24.98],[-8.08,4.23],[7.0,29.0]],[[29.04,-27.31],[-3.35,1.17],[17.7,35.57]],[[28.63,-27.16],[-3.46,1.18],[17.11,34.07]],[[25.42,-26.84],[-5.0,1.43],[17.3,37.21]],[[22.4,-27.01],[-7.65,1.5],[15.21,37.17]]],
    [[[-23.22,-28.23],[15.47,2.98],[-18.01,30.24]],[[-28.74,-30.42],[11.33,4.5],[-23.99,31.58]],[[-28.99,-30.25],[12.05,4.43],[-24.05,31.57]],[[-31.95,-33.21],[9.48,4.86],[-29.27,33.1]],[[-23.82,-29.05],[14.16,2.33],[-15.38,28.5]],[[-26.97,-30.63],[13.01,2.42],[-21.42,30.75]],[[-29.52,-31.54],[12.38,2.2],[-22.05,30.41]],[[-33.05,-34.02],[8.43,2.12],[-27.41,32.87]],[[-26.86,-30.47],[17.23,0.29],[-14.41,28.26]],[[-30.19,-32.98],[13.5,0.3],[-20.0,29.52]],[[-32.12,-33.26],[12.68,0.03],[-21.13,30.58]],[[-32.79,-35.37],[9.45,0.41],[-26.1,32.79]],[[-26.11,-32.13],[16.78,-1.16],[-14.58,26.54]],[[-31.12,-33.95],[14.54,-1.51],[-19.32,29.22]],[[-31.63,-33.88],[13.12,-1.56],[-20.18,29.42]],[[-33.88,-35.56],[10.32,-2.22],[-25.62,30.83]]],
    [[[-15.4,-27.42],[5.39,6.45],[4.01,37.52]],[[-18.75,-28.65],[2.35,7.06],[-1.75,39.07]],[[-16.28,-27.9],[4.52,7.21],[0.05,37.77]],[[-16.88,-28.19],[4.5,6.68],[0.11,37.96]],[[-15.32,-28.4],[6.63,7.01],[0.31,36.82]],[[-19.61,-29.3],[3.91,7.56],[-1.1,37.73]],[[-18.78,-28.39],[4.88,7.41],[-0.8,36.52]],[[-18.34,-28.87],[5.58,7.69],[-1.59,36.55]],[[-15.21,-28.73],[6.73,7.74],[1.89,36.59]],[[-19.19,-28.61],[4.0,7.38],[-1.59,37.59]],[[-16.44,-28.4],[6.2,7.83],[1.88,37.07]],[[-17.23,-28.7],[4.15,7.56],[0.2,37.41]],[[-16.07,-30.11],[6.48,7.25],[3.67,34.75]],[[-19.19,-29.32],[4.18,6.97],[0.92,36.63]],[[-17.49,-29.67],[6.65,7.49],[2.84,35.34]],[[-17.33,-29.8],[5.45,7.01],[2.19,35.89]]],
    [[[-7.69,-29.82],[25.98,7.73],[-8.05,36.11]],[[-12.65,-34.28],[25.28,8.01],[-13.07,38.62]],[[-13.44,-34.85],[24.45,7.91],[-12.81,38.5]],[[-12.79,-34.4],[24.07,8.98],[-13.86,38.58]],[[-12.63,-33.8],[25.49,9.29],[-10.39,36.32]],[[-12.72,-34.25],[24.65,8.34],[-11.37,37.4]],[[-11.43,-32.8],[24.96,7.63],[-10.65,37.07]],[[-11.87,-33.26],[24.49,7.61],[-11.39,36.93]],[[-10.0,-32.48],[27.16,6.45],[-7.64,34.89]],[[-12.47,-34.01],[26.61,5.53],[-9.44,35.32]],[[-12.22,-34.03],[26.26,5.64],[-9.86,35.43]],[[-12.46,-34.2],[24.44,6.77],[-12.28,37.63]],[[-13.91,-36.31],[28.07,4.65],[-4.75,32.65]],[[-10.92,-35.19],[27.46,4.32],[-6.91,33.81]],[[-12.24,-35.06],[26.87,4.37],[-7.24,33.86]],[[0.75,-26.06],[25.56,4.25],[-8.24,35.39]]],
    [[[-3.5,-22.66],[23.92,6.59],[21.1,26.47]],[[-7.1,-29.43],[22.42,4.63],[16.17,22.25]],[[-1.0,-23.0],[24.0,4.55],[16.68,21.44]],[[-1.0,-23.0],[21.96,5.14],[22.0,25.0]],[[-4.16,-23.21],[23.83,3.95],[21.17,25.05]],[[-9.77,-26.7],[19.5,2.13],[14.52,22.47]],[[-4.26,-16.3],[21.82,7.42],[22.0,25.0]],[[-4.28,-16.96],[20.8,10.32],[22.0,25.0]],[[-5.11,-24.93],[22.61,1.44],[21.96,22.63]],[[-10.99,-25.04],[21.43,-0.03],[13.06,26.41]],[[-4.28,-18.6],[25.91,8.49],[22.0,25.0]],[[-3.58,-19.19],[20.76,9.58],[22.0,25.0]],[[-6.48,-25.12],[21.64,-0.28],[22.96,20.68]],[[-7.83,-25.98],[19.85,4.23],[13.01,25.3]],[[-4.95,-21.7],[26.06,6.86],[-8.589,21.656]],[[-5.16,-22.65],[21.73,7.74],[-12.63,21.141]]],
    [[[-6.8,-23.97],[28.25,5.35],[2.45,25.8]],[[-13.89,-25.27],[23.61,5.04],[-0.46,26.84]],[[-0.63,-25.71],[17.72,4.88],[-2.78,27.11]],[[-1.03,-24.5],[17.97,5.08],[-5.99,26.77]],[[-9.07,-26.04],[28.36,3.51],[0.5,25.6]],[[-16.13,-27.94],[23.08,3.13],[-0.98,26.3]],[[-1.05,-25.27],[18.59,3.3],[-5.54,25.16]],[[-1.35,-25.08],[18.13,2.76],[-5.74,24.93]],[[-12.05,-28.46],[27.35,1.35],[0.77,23.06]],[[-17.29,-28.5],[22.53,0.75],[-2.21,22.9]],[[0.85,-28.64],[18.4,0.63],[-5.26,22.53]],[[1.66,-29.43],[20.52,0.67],[-4.52,22.66]],[[-14.29,-29.91],[25.16,0.09],[-1.55,21.41]],[[-14.33,-26.66],[22.21,-1.43],[-0.88,20.16]],[[1.79,-26.89],[17.98,-1.4],[-5.53,20.09]],[[1.61,-30.82],[20.12,-1.57],[-6.12,19.35]]],
    [[[-10.33,-20.75],[-11.9,6.73],[13.15,29.02]],[[-13.86,-22.03],[-11.85,6.69],[14.43,29.29]],[[-19.99,-22.64],[-9.83,4.04],[13.41,31.48]],[[-16.41,-23.98],[-9.66,4.93],[11.07,31.64]],[[-13.72,-23.26],[-12.82,2.75],[12.31,27.58]],[[-16.2,-25.33],[-12.05,1.3],[16.07,25.79]],[[-18.49,-23.83],[-8.64,2.39],[14.66,25.63]],[[-11.84,-16.47],[-10.19,4.69],[9.98,25.18]],[[-15.66,-19.88],[-14.07,1.25],[14.16,25.86]],[[-14.17,-18.79],[-10.36,3.97],[14.34,25.37]],[[-12.04,-16.51],[-5.64,7.91],[13.39,25.15]],[[-9.61,-15.97],[-9.29,7.15],[10.84,24.65]],[[-14.09,-17.72],[-7.38,4.02],[16.66,23.62]],[[-13.61,-16.77],[-4.78,7.85],[16.38,23.55]],[[-11.77,-17.09],[-7.4,6.49],[9.3,23.15]],[[-10.61,-17.83],[-10.74,5.01],[5.01,23.45]]],
    [[[9.12,-11.73],[-13.44,16.06],[17.78,35.11]],[[3.08,-11.84],[-15.79,16.11],[9.68,31.87]],[[17.4,-10.6],[-11.45,15.71],[8.12,30.4]],[[15.73,-10.6],[-11.09,16.07],[23.43,30.66]],[[12.11,-9.73],[-14.3,16.37],[16.13,33.35]],[[4.94,-13.14],[-13.48,16.62],[11.15,28.75]],[[15.12,-11.74],[-11.6,16.26],[6.33,34.99]],[[13.39,-11.17],[-10.93,16.02],[21.69,31.43]],[[10.11,-10.03],[-15.59,16.78],[14.75,31.28]],[[6.91,-14.42],[-13.39,15.77],[7.07,26.69]],[[12.08,-11.93],[-11.68,15.74],[6.95,26.99]],[[12.66,-10.22],[-10.65,15.92],[21.32,29.7]],[[9.39,-17.05],[-15.29,11.66],[9.24,26.07]],[[8.19,-11.24],[-8.84,17.47],[-3.427,19.805]],[[16.23,-13.48],[-11.52,15.96],[-11.26,17.773]],[[20.66,-13.59],[-15.37,14.82],[-14.198,14.219]]],
    [[[6.94,-17.77],[0.82,5.35],[4.96,28.83]],[[1.93,-23.19],[-5.49,5.62],[1.59,30.89]],[[-1.2,-25.07],[-9.13,5.74],[-2.84,34.62]],[[-7.59,-28.69],[-1.32,13.58],[-6.66,36.8]],[[4.43,-23.25],[-0.55,3.25],[5.5,28.87]],[[-1.61,-23.16],[-5.82,3.46],[0.02,27.83]],[[-3.4,-26.19],[-6.48,5.91],[-2.37,29.37]],[[-7.5,-26.83],[-4.38,11.07],[-8.19,34.42]],[[4.9,-24.48],[0.56,1.67],[6.3,25.47]],[[0.13,-24.79],[-4.68,1.31],[1.97,26.43]],[[-4.61,-24.1],[-5.22,4.35],[0.79,28.87]],[[-7.74,-28.28],[-4.17,8.28],[-5.01,31.36]],[[2.44,-26.6],[-5.33,3.38],[6.02,23.63]],[[-2.08,-27.27],[1.89,1.6],[8.7,23.52]],[[-4.43,-23.67],[-0.72,3.08],[-0.81,26.02]],[[-1.79,-15.27],[-7.3,4.19],[-5.01,22.99]]],
  ];
  const miniBossCoreProfiles=[
    [[14,14],[14,9],[15,14]],
    [[16,13],[9,11],[16,13]],
    [[16,16],[15,8],[16,16]],
    [[17,17],[8,17],[18,15]],
    [[20,17],[15,8],[20,17]],
    [[13,15],[12,12],[13,14]],
    [[17,13],[10,12],[17,13]],
    [[16,14],[13,16],[16,14]],
    [[16,14],[14,15],[16,14]],
    [[15,16],[8,13],[17,15]]
  ];
  const miniBossMaterialHues=[[192,268,192],[172,28,172],[125,125,125],[260,260,260],[170,170,170],[0,95,0],[258,255,258],[20,20,20],[263,225,263],[305,190,305]];
  // Each tracked outer core controls an actual silhouette appendage. The
  // middle reactor is deliberately solid: a broken core scorches its housing.
  // Joint offsets follow the measured native track in every atlas cell.
  const miniBossAppendageMaps=[
    {upper:{id:'dorsal-fin',offset:[-5,-11],axis:[.05,-1],width:48,spread:.18},lower:{id:'ventral-fin',offset:[0,3],axis:[.05,1],width:52,spread:.18}},
    {upper:{id:'upper-crusher-arch',offset:[-8,-9],axis:[.1,-1],width:58,spread:.15},lower:{id:'lower-crusher-arch',offset:[-5,0],axis:[.05,1],width:58,spread:.15}},
    {upper:{id:'upper-pressure-fin',offset:[6,4],axis:[-.12,-1],width:45,spread:.18},lower:{id:'lower-pressure-fin',offset:[6,-2],axis:[-.12,1],width:45,spread:.18}},
    {upper:{id:'upper-prism-wing',offset:[5,4],axis:[.15,-1],width:40,spread:.2},lower:{id:'lower-prism-wing',offset:[-4,-8],axis:[.14,1],width:42,spread:.2}},
    {upper:{id:'upper-blade-petal',offset:[6,7],axis:[.45,-1],width:45,spread:.18},lower:{id:'lower-blade-petal',offset:[5,-6],axis:[.45,1],width:45,spread:.18}},
    {upper:{id:'upper-jaw-blade',offset:[24,15],axis:[-.18,-1],width:30,spread:.18},lower:{id:'lower-jaw-blade',offset:[5,-10],axis:[-.2,1],width:28,spread:.18}},
    {upper:{id:'upper-relay-wing',offset:[5,0],axis:[.2,-1],width:50,spread:.18},lower:{id:'lower-relay-wing',offset:[0,-1],axis:[.2,1],width:46,spread:.18}},
    {upper:{id:'upper-coronal-blade',offset:[6,-6],axis:[.15,-1],width:55,spread:.17},lower:{id:'lower-coronal-blade',offset:[4,-2],axis:[.2,1],width:52,spread:.17}},
    {upper:{id:'upper-gravity-fin',offset:[-3,-15],axis:[.1,-1],width:53,spread:.16},lower:{id:'lower-gravity-fin',offset:[-4,-7],axis:[.05,1],width:50,spread:.16}},
    {upper:{id:'upper-signal-wing',offset:[-3,-10],axis:[.1,-1],width:48,spread:.18},lower:{id:'lower-signal-wing',offset:[0,-2],axis:[.1,1],width:50,spread:.18}}
  ];
  function miniBossFractureProfile(e,node,frameOverride){
    const index=node.miniIndex??Math.max(0,activeWeakNodes(e).indexOf(node));if(index===1)return null;
    const frame=Number.isInteger(frameOverride)?((frameOverride%16)+16)%16:miniBossFrame(e),tracks=miniBossCoreTracks[e.type]?.[frame],point=tracks?.[index],center=tracks?.[1],map=miniBossAppendageMaps[e.type]?.[index===0?'upper':'lower'];
    if(!point||!center||!map)return null;
    const motion=bossSpriteMotion(e),magnitude=Math.hypot(...map.axis),axis=map.axis.map(value=>value/magnitude),tangent=[-axis[1],axis[0]],joint=[point[0]+map.offset[0],point[1]+map.offset[1]];
    const clearance=e.type===5?25:22,projection=(joint[0]-center[0])*axis[0]+(joint[1]-center[1])*axis[1],shift=Math.max(0,clearance-projection);joint[0]+=axis[0]*shift;joint[1]+=axis[1]*shift;
    const length=Math.max(e.def.w,e.def.h)*1.65,half=map.width/2,farHalf=half+length*map.spread;
    const at=(distance,side)=>[(joint[0]+axis[0]*distance+tangent[0]*side)*motion.x,(joint[1]+axis[1]*distance+tangent[1]*side)*motion.y];
    const cutlineVertices=[at(0,-half),at(1.5,0),at(0,half)],vertices=[...cutlineVertices,at(length,farHalf),at(length,-farHalf)],xs=vertices.map(point=>point[0]),ys=vertices.map(point=>point[1]);
    return{x:joint[0]*motion.x,y:joint[1]*motion.y,w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),angle:0,scaleX:motion.x,scaleY:motion.y,index,groupId:`mini-${e.type}-${map.id}`,name:map.id,axis,vertices,cutlineVertices,protectedHousing:{x:center[0]*motion.x,y:center[1]*motion.y,rx:18*motion.x,ry:18*motion.y}}
  }
  const miniBossSprites=Array(miniBossDefs.length);
  const stageArt=stageDefs.map(stage=>stage.art?loadBossAsset(stage.art):null);
  // Places inside a mission. Painting lives in biomes.js; the rules below only read the clock.
  const zoneArt=new Map(),ZONE_TURN=18,headlights={power:0,age:0};
  let zoneShown='',zoneCaption=0;
  function zoneImage(src){if(!src)return null;const own=stageArt[stageDefs.findIndex(stage=>stage.art===src)];if(own)return own;if(!zoneArt.has(src))zoneArt.set(src,loadBossAsset(src));return zoneArt.get(src)}
  // Kite Station, the story level between Missions 9 and 10. `storyLevel` holds the visit while it is flown.
  const kitePack=window.StarfighterKite||null,kiteArt=kitePack?.create({W,H})||null;
  const tetherPack=window.StarfighterTether||null,tetherArt=tetherPack?.create({W,H})||null;
  // Long Vigil waits between Missions 7 and 8.
  const vigilPack=window.StarfighterVigil||null,vigilArt=vigilPack?.create({W,H})||null;
  // Silent Embassy follows it, still before Mission 8.
  const embassyPack=window.StarfighterEmbassy||null,embassyArt=embassyPack?.create({W,H})||null;
  // Exodus Lane comes before Mission 1. A new story run starts there.
  const exodusPack=window.StarfighterExodus||null,exodusArt=exodusPack?.create({W,H})||null;
  let storyLevel=null;
  // All sixteen levels in story order. `wave` is the game's own mission number; a story level is flown
  // before that mission, and the last flight comes after Mission 10. `runStory` names the story level a replay is of.
  const storyPacks={exodus:exodusPack,vigil:vigilPack,embassy:embassyPack,kite:kitePack,tether:tetherPack};
  const levelList=[['exodus',1],[1],[2],[3],[4],[5],[6],[7],['vigil',8],['embassy',8],[8],[9],['kite',10],['tether',10],[10],['flight',10]]
    .map(entry=>entry.length>1?{story:entry[0],wave:entry[1]}:{story:null,wave:entry[0]});
  let runStory=null;
  // Whichever story level is being flown paints itself.
  const storyArt={far:(view,zone)=>!!storyLevel?.art?.far(view,zone),glow:(view,tools)=>storyLevel?.art?.glow(view,tools),lights:(view,add)=>storyLevel?.art?.lights(view,add)};
  const biomes=window.StarfighterBiomes?.create({W,H,image:zoneImage,story:storyArt})||null;
  let state='menu',last=0,t=0,score=0,wave=1,kills=0,best=+(storage.getItem('lastSignalBest')||0),muted=storage.getItem('starfighterMuted')==='true',bossLab=false,bossLabLevel=false,bossLabEpic=false,bossLabRunAll=false,bossLabIndex=0;
  let player,shots,enemies,enemyShots,particles,debris,bossFragments,pickups,stars,depthRocks,depthDust,spawn,scroll,boss,miniBoss,miniBossSpawned,shake,pendingUpgrade,victoryDelay,upgradeOpensTree=false,runElapsed=0,runStats,runEpicEncounter=null,epicHeavies=[],stageHazards=[],stageIntro=0,stageHazardClock=0,stageFlash=0,stageEvent=0,stageEncounterCursor=0,stageCue=null,stagePostEliteClock=-1,stageApexIntro=-1;
  let selectedMode='story',runMode='story',runStartWave=1,runSegment='mission',runActive=false,runOutcome='lost',pendingBriefing=null,garageRunContext=null,lossGarageContext=null,garageIntroContext=null;
  let trainingController=null,trainingSession=null,trainingFrame=null,trainingReturn=null,trainingOverlay=null,onboardingController=null;
  const RUN_CHECKPOINT_VERSION=1,CLASSIC_RULESET='classic-v1',CLASSIC_BUILD_VERSION=1,DEFAULT_RUN_RULESET='streamlined-v1',RUN_MODES=['story','rush','replay'],CHECKPOINT_SEGMENTS=['mission','postElite','apex','module','doctrine'];
  const runRewards=window.StarfighterRunProgression;
  let runRuleset=CLASSIC_RULESET,runProgression=null,runEpoch=0;
  const streamlined=()=>runRuleset===runRewards.ruleset&&!trainingSession;
  function applyRunPerks(){if(!streamlined())return;const owned=player.secondChance,ready=player.secondChanceReady;Object.assign(player,runRewards.effectConfig(runProgression.perks));player.secondChanceReady=player.secondChance&&(owned?ready:true)}
  const savedVolume=(key,fallback)=>{const raw=storage.getItem(key),value=Number(raw);return raw!==null&&Number.isFinite(value)?clamp(value,0,1):fallback};
  let musicVolume=savedVolume('starfighterMusicVolume',.3),sfxVolume=savedVolume('starfighterSfxVolume',.82);
  const soundtrack=new Audio();soundtrack.loop=true;soundtrack.preload='auto';soundtrack.volume=musicVolume;let musicKey='';
  soundtrack.id='game-soundtrack';soundtrack.hidden=true;document.body.append(soundtrack);
  const menuMusicStates=new Set(['menu','garage','profiles','missions','briefing','lootguide','bosslab']);
  const radio={current:null,queue:[],sent:new Set(),spoken:new Set(),gap:0,asked:false,duck:0};
  let bossAudioFade=null,spotifyCtl=null,spotifyHeld=false,introActive=false,theater=null,endingShown=false;

  const musicBags={level:[],boss:[],epic:[]},lastMusicTrack={level:0,boss:0,epic:0};
  const rarityData=[
    {key:'common',name:'COMMON',color:'#b7c0ca',affixes:1},
    {key:'uncommon',name:'UNCOMMON',color:'#72d68c',affixes:1},
    {key:'rare',name:'RARE',color:'#55a7ff',affixes:2},
    {key:'superrare',name:'SUPER RARE',color:'#b978ff',affixes:2},
    {key:'exotic',name:'EXOTIC',color:'#ffd166',affixes:3}
  ];
  const gearSlots=['weapon','armor','engine','pod'];
  const gearAlignments=['VANGUARD','AEGIS','VECTOR'];
  const GARAGE_CAPACITY=32;
  const gearAffixes={
    weapon:[['damagePct','Fighter Damage',[[2,3],[3,4],[4,5],[5,6],[6,7]],false],['chargePct','Charge Speed',[[2,4],[3,5],[4,6],[5,7],[6,8]],false],['critPct','Critical Chance',[[1,1],[1,2],[2,3],[3,4],[4,5]],false],['weakPct','Core Damage',[[2,4],[3,5],[4,6],[5,8],[7,9]],false]],
    armor:[['hull','Maximum Hull',[[1,1],[1,1],[1,1],[1,1],[1,1]],true],['shields','Starting Shields',[[1,1],[1,1],[1,1],[1,1],[1,1]],true],['evadePct','Evasion',[[1,1],[1,2],[2,3],[2,3],[3,4]],false],['podSize','Pod Barrier Size',[[1,1],[1,1],[1,1],[1,2],[2,2]],true]],
    engine:[['speedPct','Flight Speed',[[2,4],[3,5],[4,6],[5,7],[6,8]],false],['profilePct','Collision Profile',[[2,3],[2,4],[3,5],[4,6],[5,7]],false],['chargePct','Charge Speed',[[2,4],[3,5],[4,6],[5,7],[6,8]],false],['evadePct','Evasion',[[1,1],[1,2],[2,3],[2,3],[3,4]],false]],
    pod:[['podDamagePct','Pod Damage',[[3,5],[4,6],[5,7],[6,9],[8,10]],false],['podSize','Pod Barrier Size',[[1,1],[1,1],[1,1],[1,2],[2,2]],true],['weakPct','Core Damage',[[2,4],[3,5],[4,6],[5,8],[7,9]],false],['shields','Starting Shields',[[1,1],[1,1],[1,1],[1,1],[1,1]],true]]
  };
  const gunVariants=[
    {id:'arc',name:'ARC SPLITTER',desc:'Normal shots add two diagonal bolts at 22% damage.',apply:p=>p.weaponVariant='arc'},
    {id:'siege',name:'SIEGE COIL',desc:'Charged shots deal 12% more damage and grow 10% larger.',apply:p=>{p.weaponVariant='siege';p.chargeDamage*=1.12}},
    {id:'core',name:'CORE BORER',desc:'Exposed weak points take 10% more damage.',apply:p=>{p.weaponVariant='core';p.weakDamage*=1.1}},
    {id:'null',name:'NULL LANCE',desc:'Charged shots penetrate one additional target.',apply:p=>p.weaponVariant='null'},
    {id:'sync',name:'POD SYNCHRONIZER',desc:'The deployed Force auto-fires and gains 6% output.',apply:p=>{p.weaponVariant='sync';p.podAuto=true;p.podDamage*=1.06}}
  ];
  const gearTraits={
    armor:[
      {id:'recovery',name:'RECOVERY WEAVE',desc:'Collecting an Asterprint repairs one missing hull, once each mission.',apply:p=>p.salvageRepair=true},
      {id:'capacitor',name:'CAPACITOR PLATING',desc:'Shield pickups also generate 8% DOSE.',apply:p=>p.shieldDose=8},
      {id:'ablative',name:'ABLATIVE MEMORY',desc:'Incoming hull damage is reduced by one, once per stage.',apply:p=>{p.ablativeOwned=true;p.ablativeReady=true}}
    ],
    engine:[
      {id:'scavenger',name:'SCAVENGER DRIVE',desc:'Gear pickups boost flight and charge speed by 10% for four seconds.',apply:p=>p.lootSurgePower=.1},
      {id:'phase',name:'PHASE TURBINE',desc:'Collecting gear grants two seconds of immunity to incoming hits.',apply:p=>p.lootInvulnerability=2},
      {id:'vector',name:'VECTOR GOVERNOR',desc:'Force deployment and recall are 12% faster.',apply:p=>p.podMove*=1.12}
    ],
    pod:[
      {id:'siphon',name:'ABSORPTION SIPHON',desc:'Force blocks generate an additional 0.6% DOSE.',apply:p=>p.podBlockDose=.6},
      {id:'shepherd',name:'SALVAGE SHEPHERD',desc:'Asterprints are pulled toward the fighter from farther away.',apply:p=>p.gearMagnet+=170},
      {id:'relay',name:'REAR RELAY',desc:'Rear-mounted Force output gains 8%.',apply:p=>p.rearForce*=1.08}
    ]
  };
  const gearCombos=[
    {id:'absorptionCircuit',name:'ABSORPTION CIRCUIT',requires:[['weapon','sync','POD SYNCHRONIZER'],['pod','siphon','ABSORPTION SIPHON']],desc:'Force blocks generate another 0.4% DOSE.',apply:p=>p.podBlockDose+=.4},
    {id:'chargedBastion',name:'CHARGED BASTION',requires:[['weapon','siege','SIEGE COIL'],['armor','capacitor','CAPACITOR PLATING']],desc:'Charged fighter shots gain 6% damage while a shield remains.',apply:p=>p.shieldedChargeBonus=.06},
    {id:'salvageMomentum',name:'SALVAGE MOMENTUM',requires:[['armor','recovery','RECOVERY WEAVE'],['engine','scavenger','SCAVENGER DRIVE']],desc:'Collecting gear grants a six-second Surge instead of four.',apply:p=>p.lootSurgeDuration=6},
    {id:'rearGuard',name:'REAR GUARD',requires:[['engine','vector','VECTOR GOVERNOR'],['pod','relay','REAR RELAY']],desc:'Rear-mounted Force output gains 8%; deployment and recall gain 6% speed.',apply:p=>{p.rearForce*=1.08;p.podMove*=1.06}}
  ];
  const gearNames={weapon:['Kestrel Pulse Lens','Morrow Wave Emitter','Vigil Plasma Fork'],armor:['Bastion Hull Lattice','Pilgrim Aegis Plate','Harrow Reactive Shell'],engine:['Comet Vector Drive','Riftline Turbine','Mercury Ion Thruster'],pod:['Choir Signal Core','Shepherd Drone Matrix','Halo Barrier Orb']};
  // Experimental identities are deliberately outside the permanent drop and
  // legacy-fallback pool. Testing cannot reroll or replace stored equipment.
  const prototypeWeapons=Object.freeze({beam:Object.freeze({id:'beam',name:'PRISM BEAM',apply:p=>{p.weaponVariant='beam'}})});
  let weaponStudy=null,gunLab=null;
  // The new parts: what drops where, and the collection in the Garage. The old numbered gear is packed away.
  // It stays in the save untouched, but it no longer drops, shows or changes the ship.
  const garageParts=window.StarfighterGarageParts,oldGear={on:false};
  // What the ship flies with right now, and the parts found in this run.
  let runParts=null,runFinds=[],garageView=null;
  let activeLabLoadout=null;
  // Each row is a separately painted render of the same 3D airframe.
  // Keep IDs stable across releases. The order here matches the baked atlas.
  const liveries=[
    {id:'signal',name:'Signal Blue',paint:'#287bff',jet:'#16cbff'},
    {id:'flare',name:'Solar Flare',paint:'#ff3343',jet:'#ff5525'},
    {id:'jade',name:'Jade Vector',paint:'#0fe1a5',jet:'#00f6ad',wins:1},
    {id:'amber',name:'Sunstrike',paint:'#ffbd16',jet:'#ff9900',drop:true},
    {id:'void',name:'Void Bloom',paint:'#9951ff',jet:'#c043ff',wins:3},
    {id:'frost',name:'Whiteout',paint:'#edfbff',jet:'#8ce8ff',drop:true},
    {id:'pulse',name:'Neon Pulse',paint:'#ff429c',jet:'#ff2784',drop:true},
    {id:'eclipse',name:'Eclipse',paint:'#ffc457',jet:'#ffbd35',wins:10}
  ];
  const fighterSheet=new Image();fighterSheet.src='assets/fighter-bank-v307.webp';
  function readPaint(raw,progress){
    const wins=progress.normalBossesDefeated.filter(Boolean).length;
    const owned=liveries.filter(l=>l.drop?Array.isArray(raw?.owned)&&raw.owned.includes(l.id):!l.wins||wins>=l.wins).map(l=>l.id);
    return {owned,active:owned.includes(raw?.active)?raw.active:'signal',
      misses:Number.isInteger(raw?.misses)?clamp(raw.misses,0,3):0,
      fresh:owned.includes(raw?.fresh)?raw.fresh:null}
  }
  function skinIndex(){return Math.max(0,liveries.findIndex(l=>l.id===garage.cosmetics.paint.active))}
  function awardPaint(source,roll){
    if(bossLab||trainingSession||window.STARFIGHTER_TRAINING_SANDBOX)return;
    const before=garage.cosmetics.paint,paint=garage.cosmetics.paint=readPaint(before,profile.progress);
    // A bonus roll, independent of the parts table and combat random sequence.
    if(source==='elite'){
      const pool=liveries.filter(l=>l.drop&&!paint.owned.includes(l.id));
      if(pool.length){
        if(roll===undefined){
          const entropy=new Uint32Array(1);
          if(window.crypto?.getRandomValues)window.crypto.getRandomValues(entropy);
          else entropy[0]=Math.imul(Date.now(),2654435761)>>>0;
          roll=entropy[0]/4294967296
        }
        const chance=paint.misses===3?1:.25;
        if(roll<chance){paint.owned.push(pool[Math.floor(roll/chance*pool.length)].id);paint.misses=0}
        else paint.misses++
      }
    }
    const gained=liveries.find(l=>paint.owned.includes(l.id)&&!before.owned.includes(l.id));
    if(gained)paint.fresh=gained.id;
    if(gained||paint.misses!==before.misses)saveGarage();
    return gained
  }
  function paintButton(){
    const p=garage.cosmetics.paint,btn=$('#skin-btn'),newSkin=liveries.find(l=>l.id===p.fresh);
    btn.textContent=newSkin?'NEW SKIN · '+newSkin.name.toUpperCase():'SHIP SKINS';
    btn.style.setProperty('--paint',(newSkin||liveries[skinIndex()]).paint);
    btn.hidden=!!garageIntroContext
  }
  let previewSkin=0;
  function selectPaint(i){
    previewSkin=i;
    const l=liveries[i],p=garage.cosmetics.paint,owned=p.owned.includes(l.id),active=l.id===p.active;
    const wins=profile.progress.normalBossesDefeated.filter(Boolean).length;
    const hint=l.drop?'Elite bonus drop · 25% chance of a new skin. Guaranteed within '+(4-p.misses)+' more elite '+(p.misses===3?'win':'wins')+'.':
      'Defeat '+l.wins+' different campaign '+(l.wins===1?'boss':'bosses')+' · '+wins+' / '+l.wins;
    $('#skin-label').textContent=l.name;
    $('#skin-help').textContent=owned?'Cosmetic only · Same stats and hitbox.':hint;
    $('#skin-count').textContent=p.owned.length+' / '+liveries.length+' OWNED';
    const b=$('#skin-equip');b.disabled=active||!owned;b.textContent=active?'EQUIPPED':owned?'EQUIP SKIN':'LOCKED';
    $('#skin-shop').style.setProperty('--paint',l.paint);
    for(const [j,row] of liveries.entries()){
      const option=$('#skin-'+row.id);
      option.setAttribute('aria-pressed',String(i===j));
      option.textContent=row.name+(p.active===row.id?' ✓':p.owned.includes(row.id)?'':' · LOCKED')
    }
    previewFrame(-1)
  }
  function previewFrame(ms){
    if(!$('#skin-shop').open)return;
    const c=$('#skin-preview').getContext('2d'),calm=settings.reducedMotion;
    c.clearRect(0,0,600,370);c.save();c.translate(316,185);c.scale(5.9,5.9);
    const ok=paintFighter(c,previewSkin,calm||ms<0?0:.95*Math.sin(ms*.00155),calm||ms<0?0:ms*.001,calm);
    c.restore();
    if(!ok){c.fillStyle='#d9f5ff';c.font='22px sans-serif';c.textAlign='center';c.fillText(fighterSheet.complete?'Preview unavailable':'Loading airframe…',300,182)}
  }
  function initPaint(){
    const shop=$('#skin-shop');
    for(const l of liveries){
      const b=document.createElement('button');b.type='button';b.id='skin-'+l.id;
      b.style.setProperty('--chip',l.paint);
      b.onclick=()=>selectPaint(liveries.indexOf(l));$('#skin-options').appendChild(b)
    }
    let frame=0;
    const tick=ms=>{
      if(!shop.open)return;
      previewFrame(ms);
      if(!settings.reducedMotion||!fighterSheet.complete)frame=requestAnimationFrame(tick)
    };
    $('#skin-btn').onclick=()=>{
      if(state!=='garage'||shop.open)return;
      shop.showModal();
      const p=garage.cosmetics.paint;
      selectPaint(p.fresh?liveries.findIndex(l=>l.id===p.fresh):skinIndex());
      if(p.fresh){p.fresh=null;saveGarage();paintButton()}
      frame=requestAnimationFrame(tick)
    };
    $('#skin-equip').onclick=()=>{
      const p=garage.cosmetics.paint,l=liveries[previewSkin];
      if(!shop.open||!p.owned.includes(l.id))return;
      p.active=l.id;saveGarage();paintButton();selectPaint(previewSkin);sfx.menu()
    };
    $('#skin-close').onclick=()=>shop.close();
    shop.addEventListener('close',()=>{if(frame)cancelAnimationFrame(frame);frame=0;$('#skin-btn').focus()})
  }
  // Local coordinates are centered on the original player. Roll is sampled
  // from stick travel. Only the engines animate when the pilot holds course.
  function paintFighter(c,row,bank,clock,calm,rear=false){
    if(!fighterSheet.complete||fighterSheet.naturalWidth!==2720)return false;
    const frame=8+Math.round(clamp(bank,-1,1)*8),color=liveries[row].jet;
    if(!rear){
      const thrust=calm?12:16+2.6*Math.sin(clock*23)+1.6*Math.sin(clock*37);
      const plume=c.createLinearGradient(-36,0,-38-thrust,0);
      plume.addColorStop(0,'#ffffff');plume.addColorStop(.38,color);plume.addColorStop(1,color+'00');
      c.fillStyle=plume;c.beginPath();c.moveTo(-35,-4.5);
      c.quadraticCurveTo(-44,-4,-40-thrust,0);c.quadraticCurveTo(-44,4,-35,4.5);c.fill();
      c.fillStyle='#eafeffdb';c.beginPath();c.moveTo(-36,-2.4);
      c.lineTo(-37-thrust*.5,0);c.lineTo(-36,2.4);c.fill()
    }
    c.imageSmoothingEnabled=true;
    c.drawImage(fighterSheet,frame*160,row*112,160,112,-43,-30.1,86,60.2);
    return true
  }
  const garageThemes=[{id:'signal',name:'SIGNAL BLUE',cost:0},{id:'cinder',name:'CINDER FOUNDRY',cost:18},{id:'nebula',name:'NEBULA VEIL',cost:28},{id:'solar',name:'SOLAR VAULT',cost:42},{id:'void',name:'VOID CATHEDRAL',cost:60}];
  const garageEmblems=[{id:'signal',name:'LAST SIGNAL',glyph:'◇',cost:0},{id:'wing',name:'VOID WING',glyph:'≪',cost:10},{id:'comet',name:'COMET SPEAR',glyph:'✦',cost:18},{id:'crown',name:'APEX CROWN',glyph:'♢',cost:30}];
  const PROFILE_SLOTS=3,profileStorageKey=slot=>`starfighterProfileSlot${slot+1}`; 
  const escapeHTML=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function freshGarage(){return{inventory:[],equipped:{weapon:null,armor:null,engine:null,pod:null},materials:0,capacity:GARAGE_CAPACITY,...garageParts.fresh(),cosmetics:{paint:{active:'signal',owned:['signal','flare'],misses:0,fresh:null},theme:'signal',owned:['signal'],emblem:'signal',ownedEmblems:['signal'],bayName:'LAST SIGNAL BAY'}}}
  function loadLegacyGarage(){try{const saved=JSON.parse(storage.getItem('starfighterGarage')||'null');if(saved&&Array.isArray(saved.inventory)&&saved.equipped)return saved}catch{}return freshGarage()}
  function freshLifetime(){return{runs:0,bestScore:0,waves:0,kills:0,bosses:0,epicBosses:0,miniBosses:0,playSeconds:0,gear:0,exotics:0,ritualsWon:0,ritualsFailed:0}}
  function finiteOr(value,fallback=0){const number=Number(value);return Number.isFinite(number)?number:fallback}
  function textOr(value,fallback){const text=typeof value==='string'||(typeof value==='number'&&Number.isFinite(value))?String(value):'';return text||(typeof fallback==='function'?fallback():fallback)}
  const ONBOARDING_IDS=['missile','bit','shield','delta','gear','module','doctrine','synergy'];
  function freshStoryCleared(){return Object.fromEntries(Object.keys(storyPacks).map(id=>[id,false]))}
  // Which story levels are behind this pilot. Saves from before they were counted still tell it by the saved run.
  function readStoryCleared(progress,point){
    const cleared=freshStoryCleared(),known=progress.storyCleared;
    for(const id of Object.keys(cleared))cleared[id]=known?.[id]===true;
    if(!point||typeof point!=='object'||point.mode!=='story')return cleared;
    const place=levelList.findIndex(level=>level.wave===point.wave&&(point.story?level.story===point.story:!level.story));
    levelList.forEach((level,i)=>{if(level.story in cleared&&i<place)cleared[level.story]=true});return cleared
  }
  // A story level is open once it was beaten, or once the mission after it was.
  function levelCleared(level){const p=profile.progress;return !!(level?.story&&p.storyCleared[level.story]||p.missionsCleared[level?.wave-1])}
  function levelReady(level){return level.story==='flight'?!!theater?.flight:!level.story||!!storyPacks[level.story]}
  function replayOpen(mission,story=null){const level=levelList.find(row=>row.wave===mission&&row.story===story);return !!level&&story!=='flight'&&levelReady(level)&&levelCleared(level)}
  function anyLevelCleared(){return levelList.some(level=>levelReady(level)&&levelCleared(level))}
  function freshProfile(slot=0){return{version:6,name:`PILOT ${String(slot+1).padStart(2,'0')}`,garage:freshGarage(),progress:{normalBossesDefeated:Array(10).fill(false),missionsCleared:Array(10).fill(false),storyCleared:freshStoryCleared(),epicUnlocked:false,epicBossesDefeated:[0,0],trainingComplete:false,trainingSkipped:false,introComplete:false,onboardingSeen:[]},lifetime:freshLifetime(),history:[],lastRun:null,checkpoint:null}}
  function normalizeProfile(saved,slot=0){
    if(!saved||typeof saved!=='object'||Array.isArray(saved))return null;const priorVersion=saved.version===undefined?0:saved.version;if(typeof priorVersion!=='number'||!Number.isInteger(priorVersion)||priorVersion<0||priorVersion>6)return null;saved.version=6;saved.name=textOr(saved.name,`PILOT ${String(slot+1).padStart(2,'0')}`).slice(0,20);const fallback=slot===0?loadLegacyGarage():freshGarage();const garageUsable=!!saved.garage&&Array.isArray(saved.garage.inventory);if(!garageUsable&&saved.garage!==undefined&&saved.garage!==null&&!fallback.inventory.length)return null;saved.garage=garageUsable?saved.garage:fallback;saved.garage.equipped=saved.garage.equipped&&typeof saved.garage.equipped==='object'&&!Array.isArray(saved.garage.equipped)?saved.garage.equipped:freshGarage().equipped;saved.garage.materials=Math.max(0,finiteOr(saved.garage.materials,0));if(saved.garage.focusSlot)saved.garage.materials+=6;delete saved.garage.focusSlot;saved.garage.capacity=GARAGE_CAPACITY;const cosmeticDefaults=freshGarage().cosmetics,cosmetics=saved.garage.cosmetics||{},ownedThemes=Array.from(new Set(['signal',...(Array.isArray(cosmetics.owned)?cosmetics.owned:[])])),ownedEmblems=Array.from(new Set(['signal',...(Array.isArray(cosmetics.ownedEmblems)?cosmetics.ownedEmblems:[])]));saved.garage.cosmetics={theme:ownedThemes.includes(cosmetics.theme)?cosmetics.theme:'signal',owned:ownedThemes,emblem:ownedEmblems.includes(cosmetics.emblem)?cosmetics.emblem:'signal',ownedEmblems,bayName:textOr(cosmetics.bayName,cosmeticDefaults.bayName).slice(0,22)};saved.garage.inventory=saved.garage.inventory.map(item=>normalizeGearItem(item,priorVersion<5));garageParts.read(saved.garage);
    saved.progress=saved.progress||{};saved.progress.normalBossesDefeated=Array.from({length:10},(_,i)=>!!saved.progress.normalBossesDefeated?.[i]);const cleared=Array.isArray(saved.progress.missionsCleared)?saved.progress.missionsCleared:priorVersion<6?saved.progress.normalBossesDefeated:[];saved.progress.missionsCleared=Array.from({length:10},(_,i)=>!!cleared[i]);saved.progress.storyCleared=readStoryCleared(saved.progress,saved.checkpoint);saved.progress.trainingComplete=!!saved.progress.trainingComplete;saved.progress.trainingSkipped=!!saved.progress.trainingSkipped;saved.progress.introComplete=!!saved.progress.introComplete;const learned=Array.isArray(saved.progress.onboardingSeen)?saved.progress.onboardingSeen:saved.progress.trainingComplete?ONBOARDING_IDS:[];saved.progress.onboardingSeen=Array.from(new Set(learned.filter(id=>ONBOARDING_IDS.includes(id))));saved.progress.epicUnlocked=!!saved.progress.epicUnlocked;saved.progress.epicBossesDefeated=Array.from({length:2},(_,i)=>Math.max(0,finiteOr(saved.progress.epicBossesDefeated?.[i],0)));const plainRecord=entry=>!!entry&&typeof entry==='object'&&!Array.isArray(entry),lifetimeDefaults=freshLifetime();saved.lifetime={...lifetimeDefaults,...(plainRecord(saved.lifetime)?saved.lifetime:{})};for(const key of Object.keys(lifetimeDefaults))saved.lifetime[key]=Math.max(0,finiteOr(saved.lifetime[key],0));saved.history=Array.isArray(saved.history)?saved.history.filter(plainRecord).slice(0,20):[];if(plainRecord(saved.lastRun)){for(const key of['wave','score','kills','normalBosses','epicBosses','miniBosses','shotsFired','chargedShots','damageDealt','damageTaken','shieldsLost','evades','weakspotsDestroyed','gearCollected'])saved.lastRun[key]=finiteOr(saved.lastRun[key],0);for(const key of['duration','commonDrops','uncommonDrops','rareDrops','superDrops','exoticDrops','ritualsWon','ritualsFailed','buffsEarned'])if(key in saved.lastRun)saved.lastRun[key]=finiteOr(saved.lastRun[key],0)}else saved.lastRun=null;saved.garage.cosmetics.paint=readPaint(cosmetics.paint,saved.progress);return saved
  }
  function readProfileSlot(slot){let key=profileStorageKey(slot),raw=storage.getItem(key);if(!raw&&slot===0){key='starfighterProfile';raw=storage.getItem(key)}if(!raw)return null;try{const saved=normalizeProfile(JSON.parse(raw),slot);if(!saved)throw new Error('Unreadable profile');return saved}catch{storage.protectItem(key);storage.protectItem(profileStorageKey(slot));if(slot===0)for(const alias of['starfighterProfile','starfighterGarage','lastSignalBest'])storage.protectItem(alias);return null}}
  function damagedSlot(slot){const key=profileStorageKey(slot);return !!(storage.getItem(key)||(slot===0&&storage.getItem('starfighterProfile')))&&!readProfileSlot(slot)}
  let activeProfileSlot=clamp(Math.floor(finiteOr(storage.getItem('starfighterActiveProfile'),0)),0,PROFILE_SLOTS-1),profile=readProfileSlot(activeProfileSlot)||freshProfile(activeProfileSlot),garage=profile.garage;best=Number(profile.lifetime.bestScore||0);let lootToastTimer=0;
  function saveProfile(message='PROFILE SAVED'){profile.garage=garage;profile.lifetime.bestScore=Math.max(profile.lifetime.bestScore||0,best);storage.setItem(profileStorageKey(activeProfileSlot),JSON.stringify(profile));storage.setItem('starfighterActiveProfile',activeProfileSlot);if(activeProfileSlot===0){storage.setItem('starfighterProfile',JSON.stringify(profile));storage.setItem('starfighterGarage',JSON.stringify(garage));storage.setItem('lastSignalBest',best)}const status=$('#profile-save-status');if(status)status.textContent=message}
  function saveGarage(){saveProfile()}
  function renderProfileMenu(){
    const holder=$('#profile-menu-slots');if(!holder)return;holder.innerHTML='';
    for(let slot=0;slot<PROFILE_SLOTS;slot++){
      const saved=readProfileSlot(slot),row=document.createElement('div'),button=document.createElement('button'),actions=document.createElement('div'),select=document.createElement('button'),remove=document.createElement('button'),bosses=saved?.progress?.normalBossesDefeated?.filter(Boolean).length||0,active=slot===activeProfileSlot,damaged=!saved&&damagedSlot(slot);
      row.className='profile-slot-row'+(saved?'':damaged?' damaged':' empty');button.className='profile-slot'+(active?' active':'')+(saved?'':damaged?' damaged':' empty');
      button.innerHTML=saved?'<b>SLOT '+String(slot+1).padStart(2,'0')+' // '+escapeHTML(saved.name)+'</b><span>BEST '+String(saved.lifetime.bestScore||0).padStart(6,'0')+' // '+bosses+'/10 BOSSES // '+(saved.lifetime.runs||0)+' RUNS</span>':damaged?'<b>SLOT '+String(slot+1).padStart(2,'0')+' // DAMAGED SAVE</b><span>COULD NOT BE READ // KEPT UNTOUCHED // CLEAR IT TO REUSE THIS SLOT</span>':'<b>SLOT '+String(slot+1).padStart(2,'0')+' // EMPTY</b><span>SELECT THIS SLOT OR CREATE A NEW GAME</span>';
      button.onclick=()=>activateProfile(slot);actions.className='profile-slot-actions';select.className='profile-select';select.textContent=saved?(active?'ACTIVE // CONTINUE':'SELECT PROFILE'):damaged?'SLOT LOCKED':'CREATE NEW GAME';select.disabled=damaged;
      select.onclick=event=>{event.stopPropagation();if(saved)activateProfile(slot);else if(!damaged){switchProfile(slot);newGame()}};remove.className='profile-delete';remove.textContent=saved?'DELETE SAVE':damaged?'CLEAR DAMAGED SAVE':'NO SAVE DATA';remove.disabled=!saved&&!damaged;remove.onclick=event=>{event.stopPropagation();deleteProfile(slot)};
      actions.appendChild(select);actions.appendChild(remove);row.appendChild(button);row.appendChild(actions);holder.appendChild(row)
    }
    $('#active-profile-name').textContent=profile.name;$('#best-menu').textContent='BEST: '+best.toString().padStart(6,'0');const menuButton=$('#profiles-menu-btn');if(menuButton)menuButton.textContent='PROFILES // '+profile.name;renderRunMenu()
  }
  function activateProfile(slot){if(damagedSlot(slot)){const notice=$('#profiles-status');if(notice)notice.textContent='SLOT '+(slot+1)+' HAS A DAMAGED SAVE // CLEAR IT TO REUSE THE SLOT OR PICK ANOTHER';return}const saved=readProfileSlot(slot);switchProfile(slot);if(saved&&state==='profiles')goMenu()}
  function switchProfile(slot){clearGarageIntro();lossGarageContext=null;onboardingController?.close();activeProfileSlot=clamp(Math.floor(slot),0,PROFILE_SLOTS-1);storage.setItem('starfighterActiveProfile',activeProfileSlot);profile=readProfileSlot(activeProfileSlot)||freshProfile(activeProfileSlot);garage=profile.garage;best=Number(profile.lifetime.bestScore||0);renderProfileMenu();const status=$('#profiles-status');if(status)status.textContent='SLOT '+(activeProfileSlot+1)+' // '+(readProfileSlot(activeProfileSlot)?'PROFILE ACTIVE':'EMPTY SLOT SELECTED')}
  function openProfiles(){state='profiles';$('#hud').classList.add('hidden');renderProfileMenu();show('profiles');const status=$('#profiles-status');if(status)status.textContent='ACTIVE SLOT '+(activeProfileSlot+1)+' // SELECT A PROFILE TO CONTINUE'}
  function deleteProfile(slot){
    const saved=readProfileSlot(slot),damaged=!saved&&damagedSlot(slot);if(!saved&&!damaged)return;if(!window.confirm(saved?'Delete '+saved.name+' from slot '+(slot+1)+'? This save cannot be recovered.':'Clear the damaged save in slot '+(slot+1)+'? The game could not read it and has kept it untouched. This cannot be undone.'))return;
    storage.removeItem(profileStorageKey(slot));if(slot===0){storage.removeItem('starfighterProfile');storage.removeItem('starfighterGarage');storage.removeItem('lastSignalBest')}
    if(slot===activeProfileSlot){const replacement=Array.from({length:PROFILE_SLOTS},(_,index)=>index).find(index=>readProfileSlot(index));activeProfileSlot=replacement??slot;storage.setItem('starfighterActiveProfile',activeProfileSlot);profile=readProfileSlot(activeProfileSlot)||freshProfile(activeProfileSlot);garage=profile.garage;best=Number(profile.lifetime.bestScore||0)}
    renderProfileMenu();const status=$('#profiles-status');if(status)status.textContent='SLOT '+(slot+1)+(damaged?' CLEARED':' DELETED')
  }
  function newGame(){let target=activeProfileSlot,current=readProfileSlot(target);if(current){const empty=Array.from({length:PROFILE_SLOTS},(_,slot)=>slot).find(slot=>!readProfileSlot(slot)&&!damagedSlot(slot));if(empty!==undefined)target=empty;else if(!window.confirm('Overwrite '+current.name+' in profile slot '+(target+1)+'? This cannot be undone.'))return}clearGarageIntro();activeProfileSlot=target;profile=freshProfile(target);garage=profile.garage;best=0;saveProfile('NEW PROFILE CREATED');renderProfileMenu();openGarage();$('#profile-save-status').textContent='NEW PROFILE // NAME AND SAVE'}
  function freshRunStats(){return{finalized:false,shotsFired:0,chargedShots:0,damageDealt:0,damageTaken:0,shieldsLost:0,evades:0,weakspotsDestroyed:0,miniBosses:0,normalBosses:0,epicBosses:0,gearCollected:0,commonDrops:0,uncommonDrops:0,rareDrops:0,superDrops:0,exoticDrops:0,ritualsWon:0,ritualsFailed:0,buffsEarned:0}}
  function finalizeRunProfile(){
    if(bossLab||!runStats||runStats.finalized)return;runStats.finalized=true;
    const record={date:Date.now(),mode:runMode,result:runOutcome,duration:Math.round(runElapsed),score:score|0,wave,kills,shotsFired:runStats.shotsFired,chargedShots:runStats.chargedShots,damageDealt:Math.round(runStats.damageDealt),damageTaken:runStats.damageTaken,shieldsLost:runStats.shieldsLost,evades:runStats.evades,weakspotsDestroyed:runStats.weakspotsDestroyed,miniBosses:runStats.miniBosses,normalBosses:runStats.normalBosses,epicBosses:runStats.epicBosses,gearCollected:runStats.gearCollected,commonDrops:runStats.commonDrops,uncommonDrops:runStats.uncommonDrops,rareDrops:runStats.rareDrops,superDrops:runStats.superDrops,exoticDrops:runStats.exoticDrops,ritualsWon:runStats.ritualsWon,ritualsFailed:runStats.ritualsFailed,buffsEarned:runStats.buffsEarned};
    profile.lastRun=record;profile.history.unshift(record);profile.history=profile.history.slice(0,20);const life=profile.lifetime;life.runs++;life.bestScore=Math.max(life.bestScore||0,record.score);life.waves+=record.normalBosses+record.epicBosses;life.kills+=record.kills;life.bosses+=record.normalBosses;life.epicBosses+=record.epicBosses;life.miniBosses+=record.miniBosses;life.playSeconds+=record.duration;life.gear+=record.gearCollected;life.exotics+=record.exoticDrops;life.ritualsWon+=record.ritualsWon;life.ritualsFailed+=record.ritualsFailed;saveProfile('RUN AUTOSAVED')
  }
  function rollInt(a,b){return Math.floor(rand(a,b+1))}
  function randomGearAffixes(slot,count){
    const pool=[...gearAffixes[slot]];
    for(let i=0;i<count;i++){const pick=i+Math.floor(rand(0,pool.length-i));[pool[i],pool[pick]]=[pool[pick],pool[i]]}
    return pool.slice(0,count)
  }
  function gearHash(value=''){let hash=2166136261;for(const char of String(value)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619)}return Math.abs(hash)}
  function profilePowerFloor(){const cleared=profile?.progress?.normalBossesDefeated?.filter(Boolean).length||0,epic=(profile?.progress?.epicBossesDefeated||[]).reduce((sum,value)=>sum+Number(value||0),0);return Math.min(145,100+cleared*4+Math.min(5,epic)*2)}
  function normalizeGearItem(item,legacyTier=false){
    const gear=item&&typeof item==='object'&&!Array.isArray(item)?item:{};if(!gear.legacySource||gear.legacySource.version!==1||!gear.legacySource.item||typeof gear.legacySource.item!=='object'||Array.isArray(gear.legacySource.item)){const{legacySource,...original}=gear;gear.legacySource={version:1,tierSchema:legacyTier?'pre-v5':'v5',item:JSON.parse(JSON.stringify(original))}}gear.id=textOr(gear.id,()=>`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`);gear.slot=gearSlots.includes(gear.slot)?gear.slot:'weapon';const rawTier=clamp(Math.floor(finiteOr(gear.tier,0)),0,4);gear.tier=legacyTier===true?[0,2,3][Math.min(2,rawTier)]:rawTier;gear.rarity=rarityData[gear.tier].key;const incomingStats=gear.stats&&typeof gear.stats==='object'?gear.stats:{},allowedStats=Object.fromEntries(gearAffixes[gear.slot].map(([key,,ranges])=>[key,ranges[gear.tier][1]])),statLimit=rarityData[gear.tier].affixes;gear.stats=Object.fromEntries(Object.entries(incomingStats).filter(([key])=>Object.prototype.hasOwnProperty.call(allowedStats,key)).slice(0,statLimit).map(([key,value])=>[key,clamp(Math.round(finiteOr(value,0)),0,allowedStats[key])]));gear.power=clamp(Math.round(finiteOr(gear.power||100+gear.tier*4,100+gear.tier*4)),100,160);gear.alignment=gearAlignments.includes(gear.alignment)?gear.alignment:gearAlignments[gearHash(gear.id)%gearAlignments.length];gear.source=textOr(gear.source,'LEGACY CACHE');gear.locked=!!gear.locked;delete gear.masterwork;delete gear.godRoll;
    if(gear.slot==='weapon'){gear.gunVariant=gunVariants.some(v=>v.id===gear.gunVariant)?gear.gunVariant:gunVariants[gearHash(gear.id+'weapon')%gunVariants.length].id;gear.trait=null}else{const traits=gearTraits[gear.slot];gear.trait=traits.some(t=>t.id===gear.trait)?gear.trait:traits[gearHash(gear.id+'trait')%traits.length].id;gear.gunVariant=null}gear.name=textOr(gear.name,()=>gearNames[gear.slot][gearHash(gear.id)%gearNames[gear.slot].length]);return gear
  }
  function generateGear(tier=0,quality=1,customPrefix='',options={}){
    tier=clamp(Math.floor(tier),0,4);const rarity=rarityData[tier],slot=gearSlots[Math.floor(rand(0,gearSlots.length))],pool=randomGearAffixes(slot,rarity.affixes),stats={};for(const [key,,ranges] of pool){const [a,b]=ranges[tier];stats[key]=rollInt(a,b)}
    const base=gearNames[slot][Math.floor(rand(0,gearNames[slot].length))],prefix=String(customPrefix||'').replace(rarityNamePrefix,'').trim(),gunVariant=slot==='weapon'?(options.gunVariant||gunVariants[Math.floor(rand(0,gunVariants.length))].id):null,traits=gearTraits[slot]||[],trait=slot==='weapon'?null:(options.trait||traits[Math.floor(rand(0,traits.length))].id),source=String(options.source||'FIELD ASTERPRINT'),power=clamp(profilePowerFloor()+[0,2,5,9,14][tier]+Math.floor(rand(0,5))+(source.includes('APEX')?3:source.includes('ELITE')?1:0),100,160);return normalizeGearItem({id:`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`,slot,rarity:rarity.key,tier,name:prefix?`${prefix} ${base}`:base,stats,gunVariant,trait,alignment:options.alignment||gearAlignments[Math.floor(rand(0,gearAlignments.length))],power,source,locked:tier===4})
  }
  function gearColor(gear){return rarityData[gear?.tier||0].color}
  const rarityNamePrefix=/^(?:super[\s-]*rare|uncommon|common|rare|exotic)(?:\s+|$)/i;
  function gearIntrinsic(gear){if(gear.slot==='weapon')return gunVariants.find(v=>v.id===gear.gunVariant);return gearTraits[gear.slot]?.find(t=>t.id===gear.trait)}
  function equippedGear(slot){return oldGear.on&&garage.inventory.find(g=>g.id===garage.equipped[slot])||null}
  function ownedGearForIntrinsic(slot,id){
    const key=slot==='weapon'?'gunVariant':'trait';
    return garage.inventory.filter(item=>item.slot===slot&&item[key]===id).reduce((best,item)=>!best||item.power>best.power||item.power===best.power&&item.tier>best.tier?item:best,null)
  }
  function gearComboStates(items=gearSlots.map(equippedGear)){return gearCombos.map(combo=>{const requirements=combo.requires.map(([slot,id,name])=>({slot,id,name,met:items.find(item=>item?.slot===slot)?.[slot==='weapon'?'gunVariant':'trait']===id,owned:ownedGearForIntrinsic(slot,id)}));return{...combo,requirements,active:requirements.every(item=>item.met),available:requirements.every(item=>item.owned)}})}
  function loadoutSignalPower(items=gearSlots.map(equippedGear)){items=items.filter(Boolean);return items.length?Math.round(items.reduce((sum,item)=>sum+Number(item.power||100),0)/items.length):100}
  function applyGearStats(gear,target=player){const s=gear.stats;if(s.damagePct)target.damage*=1+s.damagePct/100;if(s.chargePct)target.chargeSpeed*=1+s.chargePct/100;if(s.critPct)target.critChance+=s.critPct/100;if(s.weakPct)target.weakDamage*=1+s.weakPct/100;if(s.hull)target.maxHp+=s.hull;if(s.shields)target.shield+=s.shields;if(s.evadePct)target.evade+=s.evadePct/100;if(s.speedPct)target.speed*=1+s.speedPct/100;if(s.profilePct)target.r*=1-s.profilePct/100;if(s.podDamagePct)target.podDamage*=1+s.podDamagePct/100;if(s.podSize)target.pod.r+=s.podSize;const intrinsic=gearIntrinsic(gear);if(intrinsic)intrinsic.apply(target)}
  function applyEquipmentLoadout(target,items=gearSlots.map(equippedGear)){
    items=items.filter(Boolean);const counts=Object.fromEntries(gearAlignments.map(alignment=>[alignment,items.filter(item=>item.alignment===alignment).length])),pairs=gearComboStates(items).filter(pair=>pair.active);
    target.shieldedChargeBonus=0;target.lootSurgeDuration=4;for(const gear of items)applyGearStats(gear,target);target.signalPower=loadoutSignalPower(items);target.damage*=1+clamp((target.signalPower-100)/1000,0,.05);if(counts.VANGUARD>=2)target.weakDamage*=1.04;if(counts.AEGIS>=2)target.shield++;if(counts.VECTOR>=2)target.doseGain*=1.05;if(counts.VANGUARD>=4){target.damage*=1.03;target.podDamage*=1.03}if(counts.AEGIS>=4)target.pod.r+=1;if(counts.VECTOR>=4){target.chargeSpeed*=1.04;target.podMove*=1.04}for(const combo of pairs)combo.apply(target);target.resonance=gearAlignments.filter(alignment=>counts[alignment]>=2).join('+')||'NONE';target.critChance=Math.min(target.critChance,.08);target.evade=Math.min(target.evade,.08);target.hp=target.maxHp;
    return{equipment:items.map(item=>({slot:item.slot,rarity:item.rarity,power:item.power,intrinsic:item.slot==='weapon'?item.gunVariant:item.trait,alignment:item.alignment,stats:{...item.stats}})),sets:gearAlignments.map(alignment=>({alignment,count:counts[alignment]})),pairs:pairs.map(pair=>pair.id)}
  }
  function applyLoadout(){diagnosticLoadout=applyEquipmentLoadout(player)}
  function diagnosticBuild(){
    if(!player)return null;
    const effective={};for(const key of['r','maxHp','speed','rate','gun','damage','chargeDamage','shieldedChargeBonus','critChance','chargeSpeed','podDamage','weakDamage','evade','doseGain','podMove','redForce','blueForce','blueVelocity','yellowForce','yellowGuidance','missileDamage','missileGuidance','bitDose','podBlockDose','shieldDose','weakBreakDose','weakOverdrive','surplusDose','lootSurgePower','lootSurgeDuration','lootSurgeStrength','lootSurge','rearForce','signalPower'])effective[key]=player[key];
    effective.podRadius=player.pod.r;effective.chargeSeconds=1.25/chargeSpeedNow();if(beamWeaponEquipped())Object.assign(effective,beamStatConfig());effective.secondChance=!!player.secondChance;effective.ablativeOwned=!!player.ablativeOwned;effective.secondChanceReady=!!player.secondChanceReady;effective.ablativeReady=!!player.ablativeReady;
    return{runId:runEpoch,mode:runMode,mission:wave,ruleset:runRuleset,diagnostic:!!bossLab,equipmentKnown:!!diagnosticLoadout,equipmentBasis:diagnosticLoadout?'applied':'checkpoint-unknown',parts:{...player.parts},equipment:diagnosticLoadout?.equipment||[],sets:diagnosticLoadout?.sets||[],pairs:diagnosticLoadout?.pairs||[],perks:streamlined()?runProgression.perks.slice():[],effective,arsenal:{forceColor:player.laserColor,forceLevel:player.laserLevel,missiles:player.missileLevel,bits:player.bits,weaponVariant:player.weaponVariant||'standard'},resources:{hp:player.hp,maxHp:player.maxHp,shields:player.shield,dose:player.dose}};
  }
  function diagnosticTrack(target){
    if(!diagnostics.active||!target)return;
    const kind=target.kind==='boss'?(target.epic?'epic':'boss'):target.kind==='mini'?'mini':'enemy';
    diagnostics.trackTarget?.(target,{kind,type:target.type??'guardian',phase:kind==='enemy'?0:target.phase||1,maxHp:kind==='boss'?target.max/2:kind==='epic'?target.max/4:target.maxHp||target.max||target.hp,role:target.combatRole||target.role||''});
  }
  function diagnosticHit(target,before,attempted,source,zone='body'){
    if(!diagnostics.active)return;diagnosticTrack(target);diagnostics.hitTarget?.(target,{before,after:target.hp,attempted,source,zone});
  }
  function diagnosticSource(shot){return shot?.beam?'beam':shot?.missile?'missile':shot?.bit?'bit':shot?.pod?`force-${Object.keys(forceColors).find(key=>forceColors[key]===shot.forceColor)||player.laserColor||'red'}`:shot?.charge?'charge':'fighter'}
  function diagnosticFire(first){if(!diagnostics.active)return;const counts={};for(let i=first;i<shots.length;i++){const source=diagnosticSource(shots[i]);counts[source]=(counts[source]||0)+1}for(const source of Object.keys(counts))diagnostics.event?.('fire',{source,amount:counts[source]})}
  function diagnosticAbandon(){if(!diagnostics.active)return;for(const target of [...(enemies||[]),boss,miniBoss,...(epicHeavies||[])])if(target&&!target.dead)diagnostics.finishTarget?.(target,'abandoned')}
  const equipmentPodRadius=13,equipmentBase={r:12,maxHp:3,speed:255,damage:1,chargeDamage:1,shieldedChargeBonus:0,critChance:0,chargeSpeed:1,podDamage:1,weakDamage:1,evade:0,repairOnApex:0,podAuto:false,redForce:1,blueForce:1,yellowForce:1,missileDamage:1,missileGuidance:1,bitDose:0,podBlockDose:0,shieldDose:0,doseGain:1,podMove:1,rearForce:1,signalPower:100,resonance:'NONE',gearMagnet:210,lootSurgeDuration:4,lootSurgePower:.06,lootInvulnerability:0,salvageRepair:false,ablativeOwned:false,weakBreakDose:0,weakOverdrive:0,secondChance:false,surplusDose:2,weaponVariant:null};
  function compileRunEquipment(live,items=gearSlots.map(equippedGear),context={}){
    const mode=context.mode||runMode,ruleset=context.ruleset||runRuleset,stage=context.wave||wave,progression=context.progression||runProgression,newRun=!!context.newRun;
    const rebuilt={...live,...equipmentBase,hp:3,shield:0,ablativeReady:false,secondChanceReady:false,pod:{...live?.pod,r:13}},loadout=applyEquipmentLoadout(rebuilt,items);
    if(mode==='rush')rebuilt.maxHp=Math.max(rebuilt.maxHp,8);
    if(ruleset===runRewards.ruleset)Object.assign(rebuilt,runRewards.effectConfig(progression?.perks||[]));
    else{
      // Legacy numeric effects still close over player. Point only those
      // callbacks at the detached projection; immediate resource grants are
      // not persistent stats and must never run while comparing equipment.
      const previous=player;try{player=rebuilt;
        for(const path of skillPaths)for(const node of path.nodes)if(live?.skills?.[node.id]&&node.id!=='a1')node.apply();
        for(const retrofit of tacticalRetrofits){if(['fieldPatch','aegisReserve'].includes(retrofit.key))continue;const count=live?.retrofits?.[retrofit.key]||0;for(let i=0;i<count;i++)retrofit.apply()}
      }finally{player=previous}
    }
    if(newRun){rebuilt.hp=rebuilt.maxHp;rebuilt.shield=clamp(Math.max(mode==='rush'?3:0,rebuilt.shield),0,MAX_CAMPAIGN_SHIELDS);rebuilt.secondChanceReady=rebuilt.secondChance}
    else{
      rebuilt.hp=clamp(live?.hp||0,0,rebuilt.maxHp);rebuilt.shield=clamp(live?.shield||0,0,MAX_CAMPAIGN_SHIELDS);
      const spent=live?.loadoutAblativeSpentStage===stage||live?.ablativeOwned&&!live?.ablativeReady;
      rebuilt.ablativeReady=rebuilt.ablativeOwned&&!spent;if(spent)rebuilt.loadoutAblativeSpentStage=stage;
      rebuilt.secondChanceReady=rebuilt.secondChance&&!!live?.secondChanceReady;
    }
    return{player:rebuilt,loadout}
  }
  function rebuildRunLoadout(){
    if(!player?.pod)return false;
    endRage();const live=player,compiled=compileRunEquipment(live),rebuilt=compiled.player;
    if(runParts?.owner===live&&runParts.hull)live.heartSpent=!runParts.hull.ready;
    for(const key of Object.keys(equipmentBase))live[key]=rebuilt[key];
    live.pod.r=rebuilt.pod.r;live.hp=rebuilt.hp;live.ablativeReady=rebuilt.ablativeReady;live.secondChanceReady=rebuilt.secondChanceReady;
    if(rebuilt.loadoutAblativeSpentStage!==undefined)live.loadoutAblativeSpentStage=rebuilt.loadoutAblativeSpentStage;
    live.parts=garageParts.codes(garage);fitRunParts();
    diagnosticLoadout=compiled.loadout;enforceCombatProgression();diagnostics.event?.('refit',{});diagnostics.captureBuild?.('refit');return true
  }
  // A part goes straight into the Garage, so nothing is lost when a run ends early. Picking it up also charges the Delta a little.
  function collectPart(drop){
    trainingNote('gear');diagnostics.event?.('pickup',{type:'gear'});
    const dose=[6,9,13,18,25][drop.tier],result=bossLab?{part:drop}:garageParts.keep(garage,drop),card=garageParts.describe(result.part),toast=$('#loot-toast');
    if(runStats&&!bossLab){runStats.gearCollected++;runStats[['commonDrops','uncommonDrops','rareDrops','superDrops','exoticDrops'][drop.tier]]++;runFinds.push(result);saveGarage()}
    if(player){addDose(dose);if(streamlined())player.lootSurgeStrength=Math.max(player.lootSurge>0?player.lootSurgeStrength||.06:0,player.lootSurgePower);player.lootSurge=Math.max(player.lootSurge,player.lootSurgeDuration||4)}
    lootToastTimer=3.6;toast.className=`loot-toast show rarity-${rarityData[drop.tier].key}`;toast.style.color='';toast.textContent=`${card.tier} ${card.name}${bossLab?'':' // '+findNote(result)}`;
    diagnostics.captureBuild?.('gear-pickup');hud();sfx.pickup(drop.tier);requestOnboarding('gear');return result
  }
  function findNote(result){return result.alloy?`YOU HAVE THIS ONE · +${result.alloy} ALLOY`:result.first?'NEW PART':result.better?'YOUR BEST COLOR YET':'OTHER EXTRAS'}
  function openGarage(){if(state==='gameover'&&canRetryPoint())lossGarageContext={profile,slot:activeProfileSlot,epoch:runEpoch,point:retryPoint};else if(state!=='garage')lossGarageContext=null;state='garage';sfx.stopCharge();$('#hud').classList.add('hidden');renderGarage();show('garage')}
  const garageIntroSteps=[
    {title:'Your ship',copy:'This is your real Garage. Your ship carries one gun, one pod and one hull. An empty place means the plain one it was built with.',targets:['garage-slots']},
    {title:'Your collection',copy:'There are fifteen parts to find. A dark one is still missing, and it tells you which mission has it. Bosses always drop a part, and so do elites.',targets:['garage-collection']},
    {title:'Colors and extras',copy:'The color says how many extras a part has: none on Common, up to three on Super Rare, and Exotic adds a special gold one. Pick a part to read what yours do, then choose FIT.',targets:['garage-part-card']},
    {title:'Come back for better ones',copy:'You can fly every mission you have beaten again from Mission Select. The same boss can drop the same part in a better color. Parts stay with this pilot, unless you start a New Game empty.',targets:['garage-collection']}
  ];
  function validGarageIntro(){return!!(garageIntroContext&&garageIntroContext.profile===profile&&garageIntroContext.briefing===pendingBriefing&&pendingBriefing?.profile===profile&&pendingBriefing.mode==='story'&&pendingBriefing.introChoice==='play')}
  function clearGarageIntro(){
    garageIntroContext=null;const guide=$('#garage-intro-guide');if(guide)guide.hidden=true;
    for(const id of ['garage-slots','garage-collection','garage-part-card'])$('#'+id)?.classList.remove('garage-tour-target');
  }
  function renderGarageIntro(focus=false){
    for(const id of ['garage-slots','garage-collection','garage-part-card'])$('#'+id)?.classList.remove('garage-tour-target');
    const guide=$('#garage-intro-guide');if(!validGarageIntro()){clearGarageIntro();return}
    const index=garageIntroContext.step,step=garageIntroSteps[index];guide.hidden=false;guide.dataset.step=String(index);
    $('#garage-intro-progress').textContent=`FIRST FLIGHT / GARAGE ${index+1} OF ${garageIntroSteps.length}`;
    $('#garage-intro-title').textContent=step.title;$('#garage-intro-copy').textContent=step.copy;
    $('#garage-intro-prev-btn').disabled=index===0;$('#garage-intro-next-btn').textContent=index===garageIntroSteps.length-1?'RETURN TO BRIEFING':'NEXT';
    for(const id of step.targets)$('#'+id)?.classList.add('garage-tour-target');
    if(focus){$('#garage-intro-next-btn').focus({preventScroll:true});$('#'+step.targets[0])?.scrollIntoView?.({block:'nearest',inline:'nearest'})}
  }
  function beginGarageIntro(briefing){
    if(state!=='briefing'||briefing!==pendingBriefing||briefing?.profile!==profile||briefing.mode!=='story'||briefing.introChoice!=='play'||garageRunContext||lossGarageContext)return false;
    clearGarageIntro();garageIntroContext={profile,briefing,step:0};onboardingController?.close();openGarage();$('#garage').scrollTop=0;$('#garage-intro-next-btn').focus({preventScroll:true});return true
  }
  function finishGarageIntro(){
    if(state!=='garage'||!garageIntroContext)return false;
    if(!validGarageIntro()){clearGarageIntro();goMenu();return false}
    clearGarageIntro();state='briefing';$('#briefing-intro-choice').hidden=$('#briefing-garage-choice').hidden=true;$('#briefing-depart-btn').disabled=false;show('mission-briefing');focusMenuControl($('#briefing-depart-btn'),true);return true
  }
  function moveGarageIntro(direction){
    if(state!=='garage'||!validGarageIntro())return;
    if(direction>0&&garageIntroContext.step===garageIntroSteps.length-1){finishGarageIntro();return}
    garageIntroContext.step=clamp(garageIntroContext.step+direction,0,garageIntroSteps.length-1);renderGarageIntro(true)
  }
  function renderGarageCustomizer(){
    const screen=$('#garage'),box=$('#garage-customizer'),cosmetics=garage.cosmetics,theme=garageThemes.find(item=>item.id===cosmetics.theme)||garageThemes[0],emblem=garageEmblems.find(item=>item.id===cosmetics.emblem)||garageEmblems[0],bayName=escapeHTML(cosmetics.bayName);for(const item of garageThemes)screen.classList.remove(`garage-theme-${item.id}`);screen.classList.add(`garage-theme-${theme.id}`);box.innerHTML=`<section class="hangar-preview"><small>CUSTOM HANGAR // COSMETIC ONLY</small><b>${emblem.glyph} <span>${bayName}</span> ${emblem.glyph}</b><div class="hangar-ship"><i></i><i></i><i></i></div><label>BAY NAME <input id="bay-name" maxlength="22" value="${bayName}"></label></section><section class="cosmetic-market"><div><b>ALLOY ${garage.materials}</b><span>Dismantled gear funds themes and emblems only. No gameplay effect.</span></div><div id="theme-options" class="cosmetic-options"></div><div id="emblem-options" class="cosmetic-options"></div></section>`;
    const bayInput=$('#bay-name');bayInput.onchange=()=>{cosmetics.bayName=(bayInput.value.trim()||'LAST SIGNAL BAY').slice(0,22);saveGarage();renderGarage()};const themeBox=$('#theme-options');for(const item of garageThemes){const owned=cosmetics.owned.includes(item.id),button=document.createElement('button');button.className=cosmetics.theme===item.id?'active':'';button.disabled=!owned&&garage.materials<item.cost;button.textContent=`${item.name} // ${owned?(cosmetics.theme===item.id?'ACTIVE':'OWNED'):`${item.cost} ALLOY`}`;button.onclick=()=>{if(!owned){garage.materials-=item.cost;cosmetics.owned.push(item.id)}cosmetics.theme=item.id;saveGarage();renderGarage()};themeBox.appendChild(button)}const emblemBox=$('#emblem-options');for(const item of garageEmblems){const owned=cosmetics.ownedEmblems.includes(item.id),button=document.createElement('button');button.className=cosmetics.emblem===item.id?'active':'';button.disabled=!owned&&garage.materials<item.cost;button.textContent=`${item.glyph} ${item.name} // ${owned?(cosmetics.emblem===item.id?'ACTIVE':'OWNED'):`${item.cost} ALLOY`}`;button.onclick=()=>{if(!owned){garage.materials-=item.cost;cosmetics.ownedEmblems.push(item.id)}cosmetics.emblem=item.id;saveGarage();renderGarage()};emblemBox.appendChild(button)}
  }
  // Keep the just-earned item visible even if another drop sorted above it.
  // Identity is scoped to this run. A loaded checkpoint has no stale selection.
  let encounterReward=null;
  // Which mission is being flown, for the table of drops.
  function levelHere(){return{story:storyLevel?.stage.story||null,wave}}
  function awardPart(enemy,source){encounterReward={...collectPart(garageParts.roll(levelHere(),source)),owner:player,wave,from:enemy.def.name,kind:enemy.kind};
    const skin=awardPaint(source);
    if(skin)$('#loot-toast').textContent+=' · NEW SKIN '+skin.name.toUpperCase()
  }
  // Two missions end without a boss. The people she helped give her something instead.
  function giftPart(story){if(!bossLab)collectPart(garageParts.roll({story},'gift'))}
  function renderRefitReward(){
    const box=$('#refit-reward'),button=$('#refit-compare-btn'),drop=encounterReward,inRun=!!garageRunContext;
    $('#garage').classList.toggle('in-run',inRun);
    box.hidden=true;button.onclick=null;
    if(!inRun||!drop||drop.owner!==player||drop.wave!==wave||(drop.kind==='mini')!==(garageRunContext.state==='upgrade'))return;
    const card=garageParts.describe(drop.part),fitted=garage.fitted[drop.part.slot]===drop.id;
    box.hidden=false;box.style.setProperty('--drop',card.color);$('#refit-pic').src=garageParts.picture(card.id);
    $('#refit-origin').textContent=`FROM ${drop.from}`;$('#refit-gear').textContent=`${card.tier} ${card.name}`;
    $('#refit-power').textContent=fitted?'FITTED':findNote(drop);
    button.hidden=fitted;button.textContent='FIT IT';
    button.onclick=()=>{garageParts.fit(garage,drop.id);saveGarage();sfx.menu();renderGarage(drop.part.part);focusMenuControl($('#garage-launch-btn'),true)}
  }
  // MISSION 2, in the numbers the player sees.
  function placeName(level){const tactics=window.StarfighterEncounterTactics;return`MISSION ${Number(level.story?tactics.storyNumbers[level.story]:tactics.missionNumber(level.wave))}`}
  function renderGarage(show=null){
    const lastRun=profile.lastRun,inRun=!!garageRunContext,loss=lossGarageContext;
    $('#profile-name').value=profile.name;$('#profile-save-status').textContent='PROFILE READY';renderGarageCustomizer();paintButton();$('#garage-bay').hidden=inRun;renderRefitReward();
    garageView?.render(garage,show||(!$('#refit-reward').hidden?encounterReward.part.part:null));
    const launch=$('#garage-launch-btn'),note=$('#garage-return-note');
    launch.disabled=!!loss&&!validLossGarageContext();launch.textContent=loss?'APPLY & RETRY CHECKPOINT':inRun?roundGarageNextLabel():'LAUNCH';$('#garage-back-btn').textContent=loss?'BACK TO FLIGHT REPORT':'MAIN MENU';
    note.hidden=!(inRun||loss);note.textContent=loss?'Fit other parts here, then try again from the checkpoint. Hull and shields stay as they were there, and the score starts over.':roundGarageSteps();
    $('#garage-old-gear').hidden=!garage.inventory.length;
    $('#garage-run-stats').innerHTML=lastRun?`<b>LAST RUN</b> SCORE ${lastRun.score} · ${lastRun.kills} DESTROYED · ${lastRun.miniBosses} ELITES · ${lastRun.normalBosses+lastRun.epicBosses} BOSSES · ${lastRun.gearCollected} PARTS FOUND`:'<b>LAST RUN</b> NOTHING RECORDED YET';
    renderGarageIntro();if(validGarageIntro()){launch.textContent='RETURN TO BRIEFING';$('#garage-back-btn').textContent='SKIP GUIDE & RETURN'}
    if(garage.parts.length)requestOnboarding('gear')
  }
  // The Garage page calls this after each change made on it.
  function garageChanged(kind){saveGarage();if(kind!=='seen')sfx.menu();renderRefitReward();$('#profile-save-status').textContent='SAVED'}
  function goMenu(){recorder?.reset();diagnosticAbandon();stopBeamWeapon();if(weaponStudy)$('#loot-toast').className='loot-toast';weaponStudy=null;clearGarageIntro();lossGarageContext=null;if(trainingSession){finishTrainingPractice({completed:false});return}onboardingController?.close();trainingController?.close();garageRunContext=null;pendingBriefing=null;artInspection=null;bossLabMini=false;$('#art-inspector').hidden=true;$('#game-shell').dataset.artView='false';state='menu';wave=1;t=0;scroll=0;bossLab=false;bossLabLevel=false;bossLabEpic=false;bossLabRunAll=false;upgradeOpensTree=false;mouse.firing=false;sfx.stopCharge();boss=miniBoss=null;victoryDelay=pendingUpgrade=null;if(shots)shots.length=0;if(enemyShots)enemyShots.length=0;if(enemies)enemies.length=0;$('#hud').classList.add('hidden');show('menu');renderProfileMenu()}
  function runLoadoutKey(){return JSON.stringify(garageParts.codes(garage))}
  function roundGarageNextLabel(){
    if(garageRunContext?.state==='upgrade')return streamlined()?'NEXT: CHOOSE RECOVERY':'NEXT: CHOOSE FIELD MODULE';
    return runMode==='replay'||wave>=10?'NEXT: FINISH RUN':streamlined()?'NEXT: CHOOSE RUN PERK':'NEXT: CHOOSE RUN UPGRADE'
  }
  function roundGarageSteps(){
    if(garageRunContext?.state==='upgrade')return`Fit parts here if you like, then choose ${streamlined()?'one recovery service':'one Field Module'} and go on to the boss. New parts do not refill hull or shields.`;
    if(runMode==='replay'||wave>=10)return'Everything you found is already in your Garage. Go on to finish this run.';
    return`Fit parts here if you like, then choose ${streamlined()?'a perk for this run':'a run upgrade'} and depart for ${runMode==='rush'?'the next boss':'Mission '+Number(missionNumber(nextStage()))}. New parts do not refill hull or shields.`
  }
  function openRoundGarage(){
    if(bossLab||trainingSession||window.STARFIGHTER_TRAINING_SANDBOX||!runActive||!(state==='upgrade'||state==='skilltree'&&runSegment==='doctrine'&&pendingUpgrade))return false;
    garageRunContext={profile,state,screen:state==='upgrade'?'upgrade':'skill-tree',segment:runSegment,source:profile.checkpoint?.source,loadout:runLoadoutKey()};
    onboardingController?.close();saveRunCheckpoint(runSegment);openGarage();
    const guide=$('#garage-return-note');guide.tabIndex=-1;guide.focus?.({preventScroll:true});$('#garage').scrollTop=0;return true
  }
  function finishRoundGarage(returnToRound=true){
    const saved=garageRunContext;if(state!=='garage'||!saved)return;
    if(saved.profile!==profile||!runActive){garageRunContext=null;goMenu();return}
    if(saved.loadout!==runLoadoutKey())rebuildRunLoadout();
    garageRunContext=null;state=saved.state;$('#hud').classList.remove('hidden');
    if(state==='upgrade'){if(streamlined())renderRunService();else renderRetrofitBrief();for(const card of $('#upgrade-cards').querySelectorAll('[data-module]')){const module=tacticalRetrofits.find(u=>u.key===card.dataset.module),context=card.querySelector('.choice-context');if(module&&context)context.textContent=retrofitContext(module)}}else renderSkillTree();
    show(saved.screen);saveRunCheckpoint(saved.segment,{source:saved.source});hud();
    if(!returnToRound)goMenu();else requestOnboarding(saved.state==='upgrade'?'module':'doctrine')
  }
  function leaveGarage(){if(garageIntroContext){finishGarageIntro();return}if(lossGarageContext){if(!returnToLossReport()){lossGarageContext=null;goMenu()}return}if(garageRunContext)finishRoundGarage(false);else goMenu()}
  function launchFromGarage(){if(garageIntroContext){finishGarageIntro();return}if(lossGarageContext){applyGarageRetry();return}if(garageRunContext)finishRoundGarage();else launchNewRun()}
  function syncRoundGarageButtons(){
    $('#upgrade-garage-btn').hidden=!(runActive&&!bossLab&&state==='upgrade');
    $('#tree-garage-btn').hidden=!(runActive&&!bossLab&&state==='skilltree'&&runSegment==='doctrine'&&pendingUpgrade)
  }
  class SFX{
    // +1.94 dB before the gameplay limiter. Intro and story effects bypass that graph.
    static mixGain=1.25;
    constructor(){this.c=null;this.sampleContext=null;this.samples=window.StarfighterSfxSamples?.create()||null;this.master=null;this.detail=null;this.speech=null;this.cueOutput=null;this.silent=false;this.chargeNodes=null;this.cueTimes=Object.create(null);this.focusUntil=0;this.lastEnemyShot=-Infinity;this.lastBreak=0;this.lastPlayerShot=0;this.lastImpact=0}
    init(){if(muted||document.hidden||this.silent)return null;if(!this.c){this.c=new(window.AudioContext||window.webkitAudioContext);this.master=this.c.createGain();this.master.gain.value=sfxVolume;this.detail=this.c.createGain();this.detail.gain.value=.82;this.speech=this.c.createGain();this.detail.connect(this.speech).connect(this.master);const presence=this.c.createBiquadFilter(),air=this.c.createBiquadFilter(),drive=this.c.createGain(),limiter=this.c.createDynamicsCompressor();presence.type='peaking';presence.frequency.value=2450;presence.Q.value=.72;presence.gain.value=2.2;air.type='highshelf';air.frequency.value=5200;air.gain.value=1.15;drive.gain.value=1.32*SFX.mixGain;limiter.threshold.value=-10;limiter.knee.value=7;limiter.ratio.value=12;limiter.attack.value=.002;limiter.release.value=.095;this.master.connect(presence).connect(air).connect(drive).connect(limiter).connect(this.c.destination)}if(this.c.state==='suspended')this.c.resume().catch(()=>{});if(this.samples&&this.sampleContext!==this.c){this.sampleContext=this.c;this.samples.prepare(this.c)}return this.c}
    setMuted(value){this.silent=!!value;if(value){this.stopCharge();this.stopBeam();this.samples?.stopAll()}if(this.master&&this.c)this.master.gain.setTargetAtTime(value?0:sfxVolume,this.c.currentTime,.015)}
    setVolume(value){sfxVolume=clamp(value,0,1);if(this.master&&this.c)this.master.gain.setTargetAtTime(muted||document.hidden||this.silent?0:sfxVolume,this.c.currentTime,.02)}
    output(){return this.cueOutput||this.detail||this.master}
    duckForSpeech(amount){if(this.speech&&this.c)this.speech.gain.setTargetAtTime(1-.45*amount,this.c.currentTime,.05)}
    sample(key,gain){const context=this.init();return !!(context&&this.samples?.play(key,{context,output:this.output(),gain}))}
    admitCue(key,interval){const c=this.init();if(!c)return false;const before=this.cueTimes[key]??-Infinity;if(c.currentTime-before<interval)return false;this.cueTimes[key]=c.currentTime;return true}
    foreground(duration,work){const c=this.init();if(!c)return;const now=c.currentTime;this.focusUntil=Math.max(this.focusUntil,now+duration);this.detail.gain.cancelScheduledValues(now);this.detail.gain.setTargetAtTime(.28,now,.008);this.detail.gain.setTargetAtTime(.82,this.focusUntil,.075);const previous=this.cueOutput;this.cueOutput=this.master;try{return work()}finally{this.cueOutput=previous}}
    voice(f1=440,f2=220,d=.08,type='square',v=.04,delay=0,attack=.004){const c=this.init();if(!c)return;const n=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(25,f1),n);o.frequency.exponentialRampToValueAtTime(Math.max(25,f2),n+d);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),n+attack);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g).connect(this.output());o.start(n);o.stop(n+d+.02)}
    filteredVoice(f1=440,f2=220,d=.1,type='triangle',v=.035,cutoff=3200,delay=0,attack=.004){const c=this.init();if(!c)return;const n=c.currentTime+delay,o=c.createOscillator(),filter=c.createBiquadFilter(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(25,f1),n);o.frequency.exponentialRampToValueAtTime(Math.max(25,f2),n+d);filter.type='lowpass';filter.Q.value=.72;filter.frequency.setValueAtTime(Math.max(260,cutoff),n);filter.frequency.exponentialRampToValueAtTime(Math.max(260,cutoff*.76),n+d);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),n+attack);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(filter).connect(g).connect(this.output());o.start(n);o.stop(n+d+.02)}
    noise(d=.08,v=.025,freq=1400,type='bandpass',delay=0){const c=this.init();if(!c)return;const length=Math.max(1,Math.floor(c.sampleRate*d)),buffer=c.createBuffer(1,length,c.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);const src=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain(),n=c.currentTime+delay;filter.type=type;filter.frequency.value=freq;filter.Q.value=type==='bandpass'?1.6:.7;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.0001,n+d);src.buffer=buffer;src.connect(filter).connect(g).connect(this.output());src.start(n);src.stop(n+d+.02)}
    tone(f=440,d=.05,type='square',v=.025,slide=0){this.voice(f,Math.max(30,f+slide),d,type,v)}
    harmonicBurst(root,end,d=.09,v=.035,delay=0,attack=.006){this.voice(root,end,d,'sine',v,delay,attack);this.voice(root*1.5,end*1.5,d*.94,'triangle',v*.42,delay+.002,attack);this.voice(root*2,end*2,d*.82,'sine',v*.2,delay+.004,attack)}
    launch(){
      if(this.sample('peregrine-launch',.138))return;
      this.voice(75,420,.32,'sawtooth',.05);this.voice(150,920,.38,'sine',.04,.03);this.noise(.28,.03,900,'lowpass')
    }
    shot(charge=0){
      const c=this.init();if(!c)return;const variation=rand(.985,1.015),crowded=c.currentTime-this.lastPlayerShot<.075,gain=crowded?.72:1;this.lastPlayerShot=c.currentTime;
      if(charge>.2){
        this.stopCharge();
        if(this.sample('charged-cannon-discharge',.15*gain))return;
        // Charged phonetic contour: a crisp KSH release followed by a deep VWOOM body.
        this.noise(.058,.031*gain,3650,'bandpass');this.noise(.038,.014*gain,6900,'highpass',.002);
        this.filteredVoice(410*variation,105*variation,.36,'sawtooth',.078*gain,3300,0,.006);this.voice(116*variation,43*variation,.47,'sine',.096*gain,.004,.009);
        this.voice(820*variation,290*variation,.2,'triangle',.032*gain,.012,.003);this.voice(1230*variation,610*variation,.1,'sine',.015*gain,.025,.002);this.noise(.2,.028*gain,700,'lowpass',.006)
      }else{
        if(this.sample('primary-cannon',.13*gain))return;
        // Preserve the original quick shot if Flux Pulse is still loading or unavailable.
        this.noise(.022,.014*gain,4700,'bandpass');this.noise(.014,.006*gain,7200,'highpass',.002);
        this.filteredVoice(880*variation,410*variation,.085,'triangle',.041*gain,5200,.002,.0018);this.voice(1320*variation,690*variation,.052,'sine',.013*gain,.004,.0015);this.voice(285*variation,155*variation,.075,'sine',.022*gain,.004,.003)
      }
    }
    startCharge(speed=1){
      const c=this.init();if(!c||this.chargeNodes)return;
      const n=c.currentTime,gain=c.createGain(),loop=this.samples?.chargeLoop?.(c);
      gain.connect(this.detail);
      if(loop){
        const source=c.createBufferSource();
        try{
          source.buffer=loop.buffer;source.loop=true;source.loopStart=loop.loopStart;source.loopEnd=loop.buffer.duration;
          source.playbackRate.value=speed;
          // Leave room for the charged shot and keep quick taps quiet.
          gain.gain.value=0;gain.gain.setTargetAtTime(.22,n+.055,.03);
          source.connect(gain);source.onended=()=>{source.disconnect();gain.disconnect()};
          source.start(n);this.chargeNodes={source,gain,speed};return;
        }catch{source.disconnect();gain.gain.cancelScheduledValues(n)}
      }
      const osc=c.createOscillator(),harmonic=c.createOscillator(),filter=c.createBiquadFilter();
      osc.type='sawtooth';harmonic.type='sine';osc.frequency.value=72;harmonic.frequency.value=144;filter.type='lowpass';filter.frequency.value=420;
      gain.gain.setValueAtTime(.0001,n);gain.gain.exponentialRampToValueAtTime(.037,n+.08);
      osc.connect(filter);harmonic.connect(filter);filter.connect(gain);osc.start();harmonic.start();this.chargeNodes={osc,harmonic,gain,filter}
    }
    updateCharge(amount,speed=1){
      if(!this.chargeNodes)return;
      const n=this.c.currentTime,{source,osc,harmonic,filter}=this.chargeNodes;
      if(source){
        if(speed!==this.chargeNodes.speed){source.playbackRate.setTargetAtTime(speed,n,.02);this.chargeNodes.speed=speed}
        return;
      }
      osc.frequency.setTargetAtTime(72+amount*210,n,.025);harmonic.frequency.setTargetAtTime(145+amount*460,n,.025);filter.frequency.setTargetAtTime(420+amount*1700,n,.035)
    }
    stopCharge(){
      if(!this.chargeNodes||!this.c)return;
      const nodes=this.chargeNodes,n=this.c.currentTime;this.chargeNodes=null;
      nodes.gain.gain.cancelScheduledValues(n);
      if(nodes.source){
        nodes.gain.gain.setTargetAtTime(0,n,.009);nodes.source.stop(n+.05);return;
      }
      nodes.gain.gain.setTargetAtTime(.0001,n,.025);try{nodes.osc.stop(n+.14);nodes.harmonic.stop(n+.14)}catch{}
    }
    beam(heat=0){
      // One recording covers the full 2.4 s hold. Only a new firing cycle can restart it.
      if(this.beamNodes?.sample)return;
      const c=this.init();if(!c)return;
      if(!this.beamNodes){
        if(this.sample('sustained-beam',.204)){this.beamNodes={sample:'sustained-beam'};return}
        const osc=c.createOscillator(),gain=c.createGain(),filter=c.createBiquadFilter(),n=c.currentTime;
        osc.type='triangle';osc.frequency.value=150;filter.type='lowpass';filter.frequency.value=950;
        gain.gain.setValueAtTime(.0001,n);gain.gain.setTargetAtTime(.014,n,.025);
        osc.connect(filter).connect(gain).connect(this.detail);osc.start();this.beamNodes={osc,gain,filter}
      }
      this.beamNodes.osc.frequency.setTargetAtTime(150+clamp(heat,0,1)*22,c.currentTime,.04)
    }
    stopBeam(){
      if(!this.beamNodes||!this.c)return;
      const nodes=this.beamNodes,n=this.c.currentTime;this.beamNodes=null;
      if(nodes.sample){this.samples.stop(nodes.sample);return}
      nodes.gain.gain.cancelScheduledValues(n);nodes.gain.gain.setTargetAtTime(.0001,n,.02);try{nodes.osc.stop(n+.12)}catch{}
    }
    beamOverheat(){if(!this.sample('beam-overheat',.13))this.voice(260,180,.07,'triangle',.008)}
    chargeReady(){this.voice(620,1040,.12,'sine',.035);this.voice(930,1260,.1,'square',.015,.025)}
    podDetach(){if(this.sample('pod-detach',.18))return;this.voice(1710,1680,.045,'sine',.024);this.noise(.025,.03,3600,'bandpass');this.noise(.29,.033,3200,'bandpass',.09)}
    podRecall(){if(this.sample('pod-recall',.18))return;this.noise(.205,.035,3200,'bandpass')}
    podAttach(){if(this.sample('pod-attach',.18))return;this.noise(.03,.032,2800,'bandpass');this.voice(1350,1320,.055,'sine',.027);this.voice(360,340,.045,'triangle',.021)}
    enemyShot(heavy=false){
      const c=this.init();if(!c)return;
      const now=c.currentTime;if(now-this.lastEnemyShot<(heavy?.075:.11))return;this.lastEnemyShot=now;
      if(this.sample(heavy?'enemy-shot-heavy':'enemy-shot',heavy ? .136 : .107))return;
      const variation=rand(.97,1.03),root=(heavy?220:360)*variation,end=root*(heavy?.4:.48);
      this.voice(root,end,heavy?.16:.085,'triangle',heavy?.032:.017,0,.006);
      this.voice(root*1.5,end*1.5,heavy?.14:.075,'sine',heavy?.014:.007,.003,.007);
      this.noise(heavy?.11:.04,heavy?.016:.0065,heavy?520:1500,heavy?'lowpass':'bandpass')
    }
    enemyBreak(heavy=false){
      if(!this.init())return;
      if(!heavy&&(!this.admitCue('enemyBreak',.055)||this.sample('enemy-break',.118)))return;
      const variation=rand(.975,1.025);
      if(heavy)this.foreground(.25,()=>{if(this.sample('boss-destruction',.19))return;this.noise(.065,.044,2450,'bandpass');this.filteredVoice(245*variation,78*variation,.31,'triangle',.068,3100,.003,.005);this.voice(92*variation,41*variation,.41,'sine',.088,.006,.009);this.noise(.3,.051,620,'lowpass',.012);this.voice(368*variation,176*variation,.16,'sine',.023,.052,.006)});
      else{
        this.noise(.085,.031,2200,'bandpass');
        this.filteredVoice(310*variation,125*variation,.16,'triangle',.043,3400,0,.004);
        this.voice(465*variation,220*variation,.09,'sine',.016,.03,.004)
      }
    }
    tentacleBreak(){this.foreground(.26,()=>{if(this.sample('core-break',.16))return;const variation=rand(.98,1.02);this.noise(.068,.052,2650,'bandpass');this.filteredVoice(390*variation,145*variation,.24,'triangle',.071,3300,.003,.004);this.voice(112*variation,49*variation,.4,'sine',.092,.007,.008);this.noise(.27,.046,660,'lowpass',.017);this.noise(.11,.011,4100,'highpass',.028);this.voice(585*variation,292*variation,.18,'sine',.027,.047,.005);this.voice(780*variation,390*variation,.15,'sine',.015,.06,.005)})}
    impact(){if(!this.admitCue('impact',.045))return;if(this.sample('field-impact',.12))return;this.noise(.047,.023,2600,'bandpass');this.filteredVoice(430,165,.075,'triangle',.021,3600,0,.0025);this.voice(645,325,.05,'sine',.008,.008,.003)}
    armorHit(){if(!this.admitCue('armorHit',.07))return;if(this.sample('armor-hit',.11))return;this.noise(.025,.029,1850,'bandpass');this.voice(235,145,.04,'triangle',.027)}
    coreHit(){if(!this.admitCue('coreHit',.06))return;if(this.sample('core-hit',.135))return;this.voice(1120,1510,.055,'sine',.037);this.voice(1680,2010,.043,'triangle',.015,.007)}
    podBlock(){if(!this.admitCue('podBlock',.09))return;if(this.sample('force-block',.18))return;this.voice(850,1220,.045,'sine',.057);this.noise(.025,.024,3500,'highpass')}
    weakOpen(){if(this.sample('core-open',.096))return;this.voice(880,760,.06,'sine',.013);this.voice(1320,1140,.07,'sine',.009,.04)}
    weakBreak(){this.foreground(.24,()=>{if(this.sample('core-break',.16))return;this.noise(.06,.04,2450,'bandpass');this.filteredVoice(430,155,.23,'triangle',.061,3200,0,.004);this.voice(98,49,.29,'sine',.067,.004,.008);this.noise(.17,.037,700,'lowpass',.014);this.voice(1260,1840,.12,'sine',.024,.035)})}
    shield(){this.foreground(.22,()=>{if(this.sample('shield-hit',.115))return;this.voice(260,980,.22,'sine',.055);this.voice(520,1380,.16,'triangle',.025,.035)})}
    hurt(){this.foreground(.36,()=>{if(this.sample('hull-hit',.15))return;this.voice(110,42,.3,'sawtooth',.075);this.noise(.22,.055,380,'lowpass')})}
    evade(){this.voice(520,1320,.13,'sine',.035);this.noise(.1,.015,3200,'highpass')}
    pickup(tier=0){if(this.sample('pickup-confirm',.11))return;const root=[440,520,620,720,820][tier]||440;this.voice(root,root*1.5,.12,'sine',.032);this.voice(root*1.25,root*2,.16,'triangle',.022,.07);if(tier>=3)this.voice(root*2,root*3,.28,'sine',.026,.15)}
    powerup(){if(this.sample('combat-powerup',.13))return;this.voice(390,780,.11,'square',.025);this.voice(590,1180,.16,'sine',.03,.08)}
    bossIntro(main=true){if(!main&&this.sample('miniboss-entrance',.156))return;this.voice(main?48:72,main?33:110,main?.8:.42,'sawtooth',main?.09:.055);this.noise(main?.7:.35,main?.07:.04,main?260:420,'lowpass');if(main)this.voice(96,46,.9,'square',.025,.09)}
    phase(){this.voice(58,720,.78,'sawtooth',.095);this.noise(.65,.075,520,'lowpass');this.voice(460,1320,.4,'sine',.04,.2)}
    delta(){this.foreground(.32,()=>{if(!this.sample('delta-activation',.12))this.phase()})}
    lastSignal(){this.foreground(.4,()=>{if(this.sample('last-signal',.46))return;for(let i=0;i<4;i++)this.voice([260,390,520,780][i],[390,520,780,1040][i],.18,'sine',.03,i*.08)})}
    gameover(){this.stopCharge();this.foreground(.75,()=>{if(this.sample('game-over',.145))return;this.voice(220,44,.85,'sawtooth',.075);this.voice(110,32,1.05,'sine',.065,.12);this.noise(.65,.055,300,'lowpass')})}
    upgrade(){if(this.sample('recovery-upgrade',.119))return;this.voice(330,660,.18,'sine',.04);this.voice(495,990,.2,'triangle',.026,.08)}
    // The original soft beep covers a press that comes before the recording is ready.
    menu(){if(!this.sample('menu-button',.088))this.tone(690,.045,'square',.012,-160)}
    skill(){if(this.sample('skill-unlock',.121))return;this.voice(510,1020,.14,'sine',.035);this.voice(765,1530,.2,'triangle',.025,.08)}
    laser(){if(this.sample('enemy-laser-sweep',.132))return;this.voice(85,560,.52,'sawtooth',.045);this.noise(.4,.025,1100,'bandpass')}
    bellBuoyPulse(){
      // Deep Current A at the approved +2 dB, applied once to the clean master.
      if(this.sample('bell-buoy-pulse',.153*10**(2/20)))return;
      this.voice(235,95,.22,'sine',.035)
    }
    stitchwingRepair(){
      if(this.sample('stitchwing-repair',.14))return;
      this.voice(440,440,.4,'sine',.026,0,.028);
      this.voice(659,659,.37,'sine',.019,.055,.018);
      this.voice(880,880,.43,'sine',.014,.11,.015)
    }
  }
  const sfx=new SFX();
  const hit=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r;
  const sweptLineHit=(x0,y0,x1,y1,r,target)=>{const dx=x1-x0,dy=y1-y0,lengthSq=dx*dx+dy*dy,along=lengthSq?clamp(((target.x-x0)*dx+(target.y-y0)*dy)/lengthSq,0,1):0,x=x0+dx*along,y=y0+dy*along;return Math.hypot(x-target.x,y-target.y)<r+target.r};
  const sweptHit=(shot,target)=>{const x0=shot.px??shot.x,y0=shot.py??shot.y,turn=shot.surfaceTurn;return turn?sweptLineHit(x0,y0,turn.x,turn.y,shot.r,target)||sweptLineHit(turn.x,turn.y,shot.x,shot.y,shot.r,target):sweptLineHit(x0,y0,shot.x,shot.y,shot.r,target)};
  function clearInput(){resetMenuNavigation();keys.clear();padFrame=gamepadController?.requireNeutral()||emptyPadFrame();mouse.firing=false;mouse.inside=false;const pointerId=mouse.pointerId;mouse.pointerId=null;if(pointerId!=null&&canvas.hasPointerCapture?.(pointerId))canvas.releasePointerCapture(pointerId);if(player){player.charge=0;player.focus=false}sfx.stopCharge();stopBeamWeapon()}
  function musicPlaybackAllowed(){return!trainingFrame&&!spotifyHeld&&!introActive&&!theater?.active&&(menuMusicStates.has(state)||state==='playing'||state==='upgrade')&&!document.hidden&&!$('#flight-deck')?.open&&!fieldGuide?.isOpen}
  function show(id){
    if(id!=='gameover')recorder?.pause();if(id&&id!=='pause')setEncounterStripVisible(false);
    if(['menu','gameover','complete','bosslab'].includes(state))runActive=false;
    clearInput();sfx.setMuted(muted||document.hidden);
    // Keyboard and controller navigation can skip the button sound that starts decoding.
    if((id==='mission-briefing'||id==='boss-lab')&&sfx.samples&&!sfx.sampleContext)sfx.init();
    if(!musicPlaybackAllowed())pauseMusic();screens.forEach(s=>s.classList.toggle('active',s.id===id));syncRoundGarageButtons();
    if(menuMusicStates.has(state))resumeMusic();
    if(state==='playing'){canvas.focus?.({preventScroll:true});$('#audio-mixer')?.classList.remove('open')}else focusMenuControl();
    onboardingController?.tick(0)
  }
  function pauseMusic(){soundtrack.pause()}
  function cancelBossMusicFade(){bossAudioFade=null;applyMusicVolume()}
  function applyMusicVolume(){const fade=bossAudioFade,factor=(!fade?1:fade.phase==='out'?1-clamp(fade.elapsed/4.2,0,1):clamp(fade.elapsed/.65,0,1))*(1-.5*radio.duck)*(victoryDelay?.hold?1-conductor.open:1)*(storyLevel?storyLevel.hush:1)*(victoryDelay?.talk?.hush??1);soundtrack.volume=musicVolume*factor;spotifyCtl?.setLevel(musicVolume*factor,muted)}
  function beginBossMusicFade(){cancelBossMusicFade();bossAudioFade={phase:'out',elapsed:0};resumeMusic()}
  function updateBossAudio(dt){const fade=bossAudioFade;if(!fade)return;fade.elapsed+=dt;if(fade.phase==='in'&&fade.elapsed>=.65)bossAudioFade=null;applyMusicVolume()}
  function playMusic(key,src,fadeIn=false){
    if(fadeIn)bossAudioFade={phase:'in',elapsed:0};else cancelBossMusicFade();
    if(musicKey!==key){musicKey=key;soundtrack.src=src;soundtrack.load()}soundtrack.muted=muted;applyMusicVolume();if(musicPlaybackAllowed())soundtrack.play().catch(()=>{})
  }

  function nextMusicTrack(kind,source){if(!musicBags[kind].length){const bag=Array.isArray(source)?[...source]:Array.from({length:source},(_,i)=>i+1);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}if(bag.length>1&&bag[bag.length-1]===lastMusicTrack[kind])[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];musicBags[kind]=bag}const track=musicBags[kind].pop();lastMusicTrack[kind]=track;return track}
  function playLevelMusic(){
    const track=nextMusicTrack('level',[1,2,3,4,5,6,7,8,9,10,'galaxy-groove','level11','level12','level13','level14','level15','level16']);
    playMusic(`level-${track}`,typeof track==='number'?`music/level${track}.mp3`:`music/${track}.ogg`);
  }
  function playBossMusic(){
    const track=nextMusicTrack('boss',[1,3,4,11,12,13,14,'deep-space-808','galactic-house','boss15','boss16','boss17','boss18','boss19']);
    playMusic(`boss-${track}`,typeof track==='number'?`music/bosses/boss${track}.mp3`:`music/bosses/${track}.ogg`,!!bossAudioFade);
  }
  function playEpicBossMusic(){
    const track=nextMusicTrack('epic',[1,2,4,5,6,'epic7']);
    playMusic(`epic-${track}`,typeof track==='number'?`music/epic/epic${track}.mp3`:`music/epic/${track}.ogg`,!!bossAudioFade);
  }
  function resumeMusic(){
    soundtrack.muted=muted;if(!musicPlaybackAllowed())return;
    if(menuMusicStates.has(state)&&!(state==='garage'&&garageRunContext)){if(bossAudioFade)cancelBossMusicFade();if(musicKey!=='menu-intro'){playMusic('menu-intro','music/menu-intro.mp3');return}}
    if(soundtrack.paused)soundtrack.play().catch(()=>{})
  }

  function reset(ruleset=DEFAULT_RUN_RULESET,progression=null,neutralLoadout=false){recorder?.reset();impactCue=null;encounterReward=null;stopBeamWeapon();weaponStudy=null;enemyRoleHints.clear();diagnosticAbandon();diagnosticEncounter='';clearGarageIntro();runEpoch++;lossGarageContext=null;lastCombatLoss=null;retryPoint=null;runRuleset=ruleset===CLASSIC_RULESET?CLASSIC_RULESET:runRewards.ruleset;runProgression=runRewards.validate(progression)||runRewards.fresh();onboardingController?.close();garageRunContext=null;cancelBossMusicFade();pendingBriefing=null;bossLabMini=false;artInspection=null;$('#art-inspector').hidden=true;$('#game-shell').dataset.artView='false';t=score=kills=scroll=shake=0;wave=1;bossLab=false;bossLabLevel=false;bossLabEpic=false;bossLabRunAll=false;bossLabIndex=0;storyLevel=null;runStory=null;upgradeOpensTree=false;boss=miniBoss=null;miniBossSpawned=false;pendingUpgrade=victoryDelay=null;lootToastTimer=0;$('#loot-toast').className='loot-toast';shots=[];enemies=[];enemyShots=[];particles=[];debris=[];bossFragments=[];pickups=[];spawn=.8;stars=Array.from({length:150},()=>({x:rand(0,W),y:rand(0,H),z:rand(.04,.95),warm:Math.random()<.12}));depthRocks=Array.from({length:20},(_,i)=>({x:rand(0,W+260),y:rand(70,H-70),z:rand(.12,.62),r:rand(7,30),rot:rand(0,Math.PI*2),shape:5+i%4}));depthDust=Array.from({length:38},()=>({x:rand(0,W),y:rand(35,H-35),z:rand(.65,1.35),r:rand(.7,2.4)}));player={x:145,y:H/2,r:12,hp:3,maxHp:3,speed:255,rate:.16,gun:1,damage:1,chargeDamage:1,critChance:0,chargeSpeed:1,podDamage:1,weakDamage:1,evade:0,repairOnVictory:0,repairOnApex:0,podAuto:false,podAutoTimer:0,rank:1,skillPoints:0,skillsSpent:0,skillCap:10,skills:{},upgrades:{},retrofits:{},fire:0,charge:0,shield:0,shieldWake:0,shieldHit:0,hullHit:0,inv:.8,laserColor:null,laserLevel:0,redForce:1,blueForce:1,blueVelocity:1,yellowForce:1,yellowGuidance:1,missileLevel:0,missileTimer:0,missileDamage:1,missileGuidance:1,bits:0,bitDose:0,podBlockDose:0,shieldDose:0,dose:0,doseGain:1,deltaFlash:0,podMove:1,rearForce:1,signalPower:100,resonance:'NONE',gearMagnet:210,lootSurge:0,lootSurgePower:.06,lootInvulnerability:0,salvageRepair:false,salvageRepairStage:-1,ablativeOwned:false,ablativeReady:false,weakBreakDose:0,weakOverdrive:0,surplusDose:2,lootSurgeStrength:.06,secondChance:false,secondChanceReady:false,pod:{owned:false,mode:'docked',dockSide:'front',returnSide:'front',x:195,y:H/2,r:13,phase:0}};if(neutralLoadout)diagnosticLoadout={equipment:[],sets:[],pairs:[]};else applyLoadout();player.parts=neutralLoadout?{}:garageParts.codes(garage);runFinds=[];applyRunPerks();beginStage(false);hud();updateControlHints()}
  function rollEpicEncounter(){if(!profile.progress.epicUnlocked)return null;const roll=Math.random();if(roll>=.1)return null;return{id:roll<.05?0:1,wave:1+Math.floor(Math.random()*10)}}
  // On screen every level carries its number in story order. `wave`, `stage.id` and comments keep the game's own one to ten.
  function missionNumber(stage){const tactics=window.StarfighterEncounterTactics;return String(tactics.storyNumbers[stage.story]||tactics.missionNumber(stage.id)).padStart(2,'0')}
  // Rush and the single boss tests count fights instead.
  function levelNumber(){return!bossLab&&runMode==='rush'||bossLab&&!bossLabLevel?String(wave).padStart(2,'0'):missionNumber(currentStage())}
  // Where she really flies next: a story level waits in front of two of the missions.
  function nextStage(){const own=stageDefs[wave]||currentStage();if(runMode!=='story'||bossLab)return own;return wave===7&&vigilArt?vigilPack.stage:wave===9&&kiteArt?kitePack.stage:own}
  function runModeName(mode=runMode){return mode==='rush'?'BOSS RUSH':mode==='replay'?'MISSION REPLAY':'STORY'}
  function checkpointLabel(saved){if(saved.story==='exodus')return`${runModeName(saved.mode)} · ${missionNumber(saved)} EXODUS LANE · ${saved.stageClock>=96?'THE BACK OF THE LINE':saved.stageClock>=46?'THE BROKEN FERRY':'LEVEL START'}`;if(saved.story==='embassy')return`${runModeName(saved.mode)} · ${missionNumber(saved)} SILENT EMBASSY · ${saved.stageClock>=108?'THE EMPTY COURT':saved.stageClock>=47?'THE CUT STRINGS':'LEVEL START'}`;if(saved.story==='vigil')return`${runModeName(saved.mode)} · ${missionNumber(saved)} LONG VIGIL · ${saved.stageClock>=300?'THE LAST ROOM':saved.stageClock>=150?'THE GROWING ROOM':'LEVEL START'}`;if(saved.story)return`${runModeName(saved.mode)} · ${missionNumber(saved)} ${saved.story==='tether'?'TETHER LINE':'KITE STATION'} · ${saved.stageClock>30?saved.story==='tether'?'THE EMPTY SEAT':'THE GREENHOUSE':'LEVEL START'}`;const modern=saved.ruleset===runRewards.ruleset,segment=saved.segment==='postElite'&&saved.postEliteClock>=STAGE_POST_ELITE_TIME?'APEX APPROACH':{mission:'MISSION START',postElite:'POST-ELITE',apex:'APEX START',module:modern?'RECOVERY SERVICE':'FIELD MODULE',doctrine:modern?(saved.mode==='replay'||saved.wave===10?'FINAL BUILD':'RUN PERK'):'DOCTRINE'}[saved.segment];return`${runModeName(saved.mode)} · ${saved.mode==='rush'?String(saved.wave).padStart(2,'0'):missionNumber(stageDefs[saved.wave-1])} ${stageDefs[saved.wave-1].name} · ${segment}`}
  function checkpointObject(value){return!!value&&typeof value==='object'&&!Array.isArray(value)}
  function checkpointTreeSafe(value,depth=0){
    if(depth>7)return false;if(value===null||typeof value==='boolean')return true;
    if(typeof value==='number')return Number.isFinite(value)&&Math.abs(value)<=1e15;
    if(typeof value==='string')return value.length<=240;
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>120)return false;
    return Object.entries(value).every(([key,item])=>!['__proto__','prototype','constructor'].includes(key)&&checkpointTreeSafe(item,depth+1))
  }
  function validateRunCheckpoint(value){
    try{
      if(!checkpointObject(value)||value.version!==RUN_CHECKPOINT_VERSION||!RUN_MODES.includes(value.mode)||!CHECKPOINT_SEGMENTS.includes(value.segment))return null;
      const ruleset=value.ruleset===undefined?CLASSIC_RULESET:value.ruleset,buildVersion=value.buildVersion===undefined?CLASSIC_BUILD_VERSION:value.buildVersion;if(![CLASSIC_RULESET,runRewards.ruleset].includes(ruleset)||buildVersion!==CLASSIC_BUILD_VERSION)return null;
      const {progression:storedProgression,...envelope}=value,progression=ruleset===runRewards.ruleset?runRewards.validate(storedProgression):null;
      if(ruleset===runRewards.ruleset){if(!progression)return null;const pending=value.segment==='module'?'service':value.segment==='doctrine'&&value.mode!=='replay'&&value.wave<10?'perk':null;if(progression.pending!==pending||pending&&progression.pendingWave!==value.wave)return null}else if(storedProgression!==undefined)return null;
      if(!Number.isInteger(value.wave)||value.wave<1||value.wave>10||!Number.isInteger(value.startWave)||value.startWave<1||value.startWave>10)return null;
      if(value.mode!=='replay'&&value.startWave!==1||value.mode==='replay'&&(value.wave!==value.startWave||!replayOpen(value.wave,value.story===undefined?null:value.story)))return null;
      if(value.mode==='rush'&&!['apex','doctrine'].includes(value.segment)||value.mode!=='rush'&&value.segment==='apex')return null;
      if(value.story!==undefined&&(!['exodus','kite','tether','vigil','embassy'].includes(value.story)||value.mode==='rush'||value.wave!==({exodus:1,vigil:8,embassy:8}[value.story]||10)||value.segment!=='mission'))return null;
      if(!checkpointTreeSafe(envelope)||!checkpointObject(value.player)||!checkpointObject(value.stats))return null;
      for(const key of['score','kills','elapsed','stageClock','postEliteClock'])if(!Number.isFinite(value[key])||value[key]<0||value[key]>1e8)return null;
      if(!Number.isInteger(value.kills)||!Number.isInteger(value.cleared)||value.cleared<0||value.cleared>10)return null;
      const p=value.player;
      if(progression){const config=runRewards.effectConfig(progression.perks);if(Object.entries(config).some(([key,expected])=>p?.[key]!==expected)||p.skillsSpent!==0||p.skillPoints!==0||Object.keys(p.retrofits||{}).length||Object.keys(p.skills||{}).length)return null;if(p.lootSurgeStrength!==undefined&&(!Number.isFinite(p.lootSurgeStrength)||p.lootSurgeStrength<0||p.lootSurgeStrength>.1))return null}
      const required='x y r hp maxHp speed rate gun damage chargeDamage critChance chargeSpeed podDamage weakDamage evade rank skillPoints skillsSpent skillCap laserLevel missileLevel bits dose doseGain podMove rearForce signalPower gearMagnet'.split(' ');
      if(required.some(key=>!Number.isFinite(p[key])))return null;
      if(p.shieldedChargeBonus!==undefined&&(!Number.isFinite(p.shieldedChargeBonus)||p.shieldedChargeBonus<0||p.shieldedChargeBonus>.06))return null;
      if(p.lootSurgeDuration!==undefined&&(!Number.isFinite(p.lootSurgeDuration)||p.lootSurgeDuration<4||p.lootSurgeDuration>6))return null;
      if(Object.values(p).some(item=>typeof item==='number'&&(!Number.isFinite(item)||Math.abs(item)>1e7)))return null;
      if(p.hp<1||p.hp>p.maxHp||p.maxHp>100||p.r<=0||p.r>80||p.speed<=0||p.speed>2000||p.rate<.02||p.rate>10||p.damage<=0||p.damage>1000)return null;
      for(const[key,max]of[['gun',5],['laserLevel',3],['missileLevel',2],['bits',2],['skillPoints',10],['skillsSpent',10]])if(!Number.isInteger(p[key])||p[key]<0||p[key]>max)return null;
      if(!Number.isInteger(p.rank)||p.rank<1||p.rank>11||p.skillCap!==10||p.skillsSpent+p.skillPoints>10||p.dose<0||p.dose>100)return null;
      if(!checkpointObject(p.pod)||typeof p.pod.owned!=='boolean'||!['docked','deployed','returning'].includes(p.pod.mode)||!['front','rear'].includes(p.pod.dockSide)||!['front','rear'].includes(p.pod.returnSide))return null;
      if(['x','y','r','phase'].some(key=>!Number.isFinite(p.pod[key]))||p.pod.r<1||p.pod.r>80||![null,'red','blue','yellow'].includes(p.laserColor))return null;
      if(!checkpointObject(p.skills)||!checkpointObject(p.retrofits)||!checkpointObject(p.upgrades))return null;
      const skillIds=new Set(skillPaths.flatMap(path=>path.nodes.map(node=>node.id)));
      if(Object.entries(p.skills).some(([key,owned])=>!skillIds.has(key)||owned!==true)||Object.keys(p.skills).length!==p.skillsSpent)return null;
      if(Object.entries(p.retrofits).some(([key,count])=>!tacticalRetrofits.some(item=>item.key===key)||!Number.isInteger(count)||count<0||count>100))return null;
      const expected=freshRunStats();for(const[key,initial]of Object.entries(expected)){const actual=value.stats[key];if(typeof initial==='boolean'?actual!==false:!Number.isFinite(actual)||actual<0||actual>1e8)return null}
      if(value.segment==='doctrine'&&value.nextWave!==value.wave+1)return null;
      if(value.epic!==null&&(!checkpointObject(value.epic)||![0,1].includes(value.epic.id)||!Number.isInteger(value.epic.wave)||value.epic.wave<1||value.epic.wave>10||value.epic.used!==undefined&&typeof value.epic.used!=='boolean'))return null;
      return{...JSON.parse(JSON.stringify(value)),ruleset,buildVersion,...(progression?{progression}:{})}
    }catch{return null}
  }
  function renderRunMenu(){
    const saved=validateRunCheckpoint(profile.checkpoint),cleared=levelList.filter(levelCleared).length;
    for(const mode of['story','rush']){const button=$(`#${mode}-mode-btn`);if(button){button.setAttribute('aria-pressed',String(selectedMode===mode));button.classList.toggle('active',selectedMode===mode)}}
    const summary=$('#mode-summary');if(summary)summary.textContent=selectedMode==='rush'?'Ten apex encounters. Ready Force arsenal. Earn gear and run perks; mission replays unlock in Story.':'Fly the Peregrine through sixteen missions to sever the Dark Bestias’ command signal.';
    const load=$('#load-game-btn');if(load)load.disabled=!saved;
    const hint=$('#continue-summary');if(hint)hint.textContent=saved?checkpointLabel(saved):profile.checkpoint?'CHECKPOINT UNAVAILABLE · SAVE KEPT':'NO RUN CHECKPOINT · START A NEW GAME';
    const missions=$('#missions-menu-btn');if(missions)missions.disabled=!anyLevelCleared();
    const progress=$('#menu-progress');if(progress)progress.textContent=`${cleared} / ${levelList.length} MISSIONS CLEARED · ${profile.progress.normalBossesDefeated.filter(Boolean).length} / 10 APEX SIGNALS`;
  }
  function selectRunMode(mode){if(!['story','rush'].includes(mode))return;selectedMode=mode;renderRunMenu()}
  function saveRunCheckpoint(segment=runSegment,details={}){
    if(bossLab||!runActive||!runStats||runStats.finalized||player.hp<=0)return;
    if(streamlined()){if(segment==='module')runProgression=runRewards.offerService(runProgression,wave);else if(segment==='doctrine'&&runMode!=='replay'&&wave<10)runProgression=runRewards.offerPerks(runProgression,wave,`${profile.name}:${wave}:${Date.now()}`)}
    runSegment=segment;const saved={version:RUN_CHECKPOINT_VERSION,ruleset:runRuleset,buildVersion:CLASSIC_BUILD_VERSION,mode:runMode,startWave:runStartWave,wave,segment,savedAt:Date.now(),score,kills,elapsed:runElapsed,stageClock:Math.max(0,t),postEliteClock:Math.max(0,stagePostEliteClock),cleared:runStats.normalBosses+runStats.epicBosses,player:JSON.parse(JSON.stringify(player)),stats:{...runStats},epic:runEpicEncounter?{...runEpicEncounter}:null};
    if(streamlined())saved.progression=runRewards.validate(runProgression);
    if(storyLevel)saved.story=storyLevel.stage.story;
    if(runParts?.owner===player&&runParts.power!==1)saved.player.damage=player.damage/runParts.power;
    if(runParts?.hull)saved.player.heartSpent=!runParts.hull.ready;
    saved.player.charge=0;saved.player.focus=false;saved.player.fire=0;saved.player.inv=Math.max(1,saved.player.inv||0);
    if(segment==='module')saved.recoveryApplied=details.recoveryApplied!==false;
    if(segment==='doctrine'){saved.nextWave=wave+1;saved.source=String(details.source||profile.checkpoint?.source||'APEX SECURED // DOCTRINE POINT AWARDED')}
    profile.checkpoint=saved;saveProfile('RUN CHECKPOINT SAVED');renderRunMenu()
  }
  function clearRunCheckpoint(){profile.checkpoint=null}
  let lastCombatLoss=null,retryPoint=null;
  function noteCombatLoss(source){lastCombatLoss=window.StarfighterCombatLoss.describe(source)}
  function captureRetryPoint(){
    retryPoint=null;if(bossLab||trainingSession||!runActive||runStats?.finalized)return;
    const saved=validateRunCheckpoint(profile.checkpoint);
    if(saved&&['mission','postElite','apex'].includes(saved.segment)&&saved.wave===wave&&saved.mode===runMode&&saved.ruleset===runRuleset){
      if(firstBossMission()&&saved.segment==='postElite'&&saved.postEliteClock>=LEVEL_ONE_POST_TIME)saved.player.hp=Math.max(saved.player.hp,saved.player.maxHp);
      retryPoint={profile,slot:activeProfileSlot,epoch:runEpoch,saved};
    }
  }
  function canRetryPoint(point=retryPoint){return !!(point&&point.profile===profile&&point.slot===activeProfileSlot&&point.epoch===runEpoch)}
  function validLossGarageContext(){const context=lossGarageContext;return !!(context&&context.profile===profile&&context.slot===activeProfileSlot&&context.epoch===runEpoch&&context.point===retryPoint&&canRetryPoint())}
  function returnToLossReport(){
    if(state!=='garage'||!validLossGarageContext())return false;
    lossGarageContext=null;state='gameover';renderCombatLoss();show('gameover');return true;
  }
  function applyGarageRetry(){
    if(state!=='garage'||!validLossGarageContext())return false;
    return retryLastCheckpoint({refit:true,fromGarage:true});
  }
  function refitRetryCheckpoint(saved){
    // Compile against an isolated copy before replacing the recorded checkpoint.
    // Reuse live-refit rules, including HP clamping and consumed stage guards.
    const previous={player,wave,runMode,runRuleset,runProgression};
    try{
      player=JSON.parse(JSON.stringify(saved.player));wave=saved.wave;runMode=saved.mode;runRuleset=saved.ruleset;
      if(saved.progression)runProgression=runRewards.validate(saved.progression);
      if(!rebuildRunLoadout())return null;
      return validateRunCheckpoint({...saved,player:JSON.parse(JSON.stringify(player))});
    }catch{return null}
    finally{player=previous.player;wave=previous.wave;runMode=previous.runMode;runRuleset=previous.runRuleset;runProgression=previous.runProgression}
  }
  function retryLastCheckpoint({refit=false,fromGarage=false}={}){
    const point=retryPoint;
    if((fromGarage?state!=='garage'||!validLossGarageContext():state!=='gameover')||!canRetryPoint(point))return false;
    let saved=validateRunCheckpoint(point.saved);if(!saved)return false;
    // The failed attempt is already banked and counted. Retain the recorded
    // build, never its reward queue or cumulative accounting a second time.
    saved.score=0;saved.kills=0;saved.elapsed=0;saved.cleared=0;saved.stats=freshRunStats();
    diagnostics.event?.('retry',{reason:refit?'refit':'checkpoint'});if(refit){saved=refitRetryCheckpoint(saved);if(!saved){$('#profile-save-status').textContent='REFIT COULD NOT BE APPLIED; CHECKPOINT KEPT';return false}}
    profile.checkpoint=saved;saveProfile('CHECKPOINT RETRY READY');loadGame();return true;
  }
  function renderCombatLoss(){
    const stage=currentStage();
    $('#gameover').style.setProperty('--sector-art','url("'+stage.art+'")');
    $('#loss-sector').textContent=(bossLab?'DEV LAB':runModeName())+'   /   '+levelNumber()+'   /   '+stage.name;
    $('#loss-title').textContent=bossLab?'TEST ENDED':'SIGNAL LOST';
    $('#gameover').scrollTop=0;
    const loss=lastCombatLoss||window.StarfighterCombatLoss.describe();$('#loss-cause').textContent=loss.label;$('#loss-tip').textContent=loss.tip;
    const point=retryPoint,canRetry=!!(point&&point.profile===profile&&point.slot===activeProfileSlot&&point.epoch===runEpoch);
    $('#retry-btn').textContent=canRetry?'RETRY CHECKPOINT':bossLab?'RETRY ENCOUNTER':'RELAUNCH';
    const saved=canRetry?point.saved:null;
    // A story level says where in it she returns to, in the words of the Load Game line.
    const [,level,place]=saved?.story?checkpointLabel(saved).split(' · '):[];
    const destination=saved&&(saved.story?place==='LEVEL START'?level.slice(3).toLowerCase().replace(/\b\w/g,letter=>letter.toUpperCase()):place[0]+place.slice(1).toLowerCase():saved.segment==='apex'||saved.segment==='postElite'&&saved.postEliteClock>=STAGE_POST_ELITE_TIME?'Apex approach':saved.segment==='postElite'?'After the elite':'Mission start');
    $('#retry-details').textContent=saved?
      destination+'  ·  Hull '+saved.player.hp+'/'+saved.player.maxHp+'  ·  Shields '+(saved.player.shield||0)+'\nCheckpoint loadout restored. Attempt score resets.':
      bossLab?'Restart this study. Test data stays out of your campaign.':'Start another run with your Garage loadout.';
    $('#restart-run-btn').hidden=!canRetry;resetLossRestart();
  }
  function resetLossRestart(){
    const restart=$('#restart-run-btn');restart.dataset.armed='false';restart.textContent=runMode==='rush'?'RESTART BOSS RUSH':runMode==='replay'?'RESTART MISSION':'RESTART CAMPAIGN';
  }
  function launchNewRun(){if(trainingSession){finishTrainingPractice({completed:false});return}openMissionBriefing(selectedMode,1,state==='garage'?'garage':'menu')}
  function openMissionBriefing(mode,mission,origin='menu',storyId=null){
    if(!RUN_MODES.includes(mode)||!Number.isInteger(mission)||mission<1||mission>stageDefs.length||mode!=='replay'&&mission!==1)return;
    if(mode==='replay'&&!replayOpen(mission,storyId))return;
    clearGarageIntro();
    const opening=mode==='story'?exodusPack?.stage:mode==='replay'&&storyPacks[storyId]?.stage,stage=opening||stageDefs[mission-1],rush=mode==='rush';
    pendingBriefing={mode,mission,story:mode==='replay'?storyId:null,origin,profile,introChoice:mode==='story'?null:'skip'};
    $('#briefing-mode').textContent=rush?'BOSS RUSH // TEN APEX ENCOUNTERS':mode==='replay'?'MISSION REPLAY // CLEARED SECTOR':'COALITION FLIGHT CONTROL // TRIANGULAM';
    $('#briefing-title').textContent=rush?bossTypes[bossTypeForWave(1)].name:stage.name;
    const number=rush?'APEX '+String(mission).padStart(2,'0'):'MISSION '+missionNumber(stage);
    $('#briefing-sector').textContent=`${number} // ${stage.sector}`;
    $('#briefing-copy').textContent=rush?'Engage ten apex bosses back to back. Your Force, missiles, Bits and Delta are ready. Build up to three run perks between victories.':mode==='story'?
      'You took the only Peregrine fitted with a short-range emitter. Get close to the hive and disrupt its command signal.':stage.briefing;
    const story=mode==='story';
    $('#briefing-log-btn').hidden=!story;
    $('#briefing-film').hidden=!story||!theater;
    $('#briefing-voice').textContent=story?'KIRA // PEREGRINE TEST PILOT':rush?'RUSH MODE':'FLIGHT RECORDER';
    $('#briefing-headline').textContent=story?'I HEARD THE ORDER.':rush?'TEN APEX FIGHTS':stage.name;
    $('#briefing-record').textContent=story?'“Five years since my sister went off the air. I’m done listening to an empty channel.”':
      rush?'Attack the exposed cores. Break outer parts to thin the next volley.':stage.dispatch||stage.zones?.[1]?.note||'';
    $('#briefing-system').textContent=story?'PROTOTYPE EMITTER':rush?'ARSENAL':'SECTOR';
    $('#briefing-status').textContent=story?'STANDBY':rush?'READY':stage.sector;
    $('#briefing-hazard').textContent=rush?'APPROACH BYPASSED':stage.hazardLabel;
    $('#briefing-elite').textContent=rush?'BYPASSED IN RUSH':opening?({kite:'SPOOL',tether:'COIL'}[stage.story]||'NONE REPORTED'):miniBossDefs[mission-1].name;
    $('#briefing-apex').textContent=storyApexName(opening&&stage.story)||bossTypes[bossTypeForWave(mission)].name;
    const drops=rush?[]:garageParts.dropsOf(mode==='story'?{story:'exodus'}:{story:storyId,wave:mission}),partBox=$('#briefing-parts');partBox.innerHTML='';$('#briefing-parts-row').hidden=!drops.length&&!rush;
    if(rush)partBox.textContent='EVERY BOSS DROPS ONE';else for(const drop of drops)partBox.appendChild(dropLabel(drop.part));
    $('#briefing-card-label').textContent=`${number} // ${runModeName(mode)}`;
    $('#briefing-art').style.setProperty('--briefing-art',`url("${stage.art}")`);
    $('#briefing-art').setAttribute('aria-label',`${stage.name} environment`);
    $('#briefing-depart-btn').disabled=mode==='story';
    $('#briefing-intro-choice').hidden=mode!=='story';$('#briefing-garage-choice').hidden=true;
    state='briefing';$('#hud').classList.add('hidden');show('mission-briefing')
  }
  // Who waits at the end of a story level. Two of them have no boss at all.
  function storyApexName(story){return{vigil:epicBossTypes[1].name,embassy:epicBossTypes[0].name,kite:'GLASSWING',tether:'LODESTAR'}[story]||''}
  function closeMissionBriefing(){
    if(state!=='briefing')return;const origin=pendingBriefing?.origin;pendingBriefing=null;
    if(origin==='missions'&&anyLevelCleared())openMissionSelect();else if(origin==='garage')openGarage();else goMenu()
  }
  function chooseBriefingIntro(play=false){
    const selection=pendingBriefing;if(state!=='briefing'||!selection||selection.mode!=='story'||selection.profile!==profile||trainingFrame)return;
    selection.introChoice=play?'play':'skip';$('#briefing-intro-choice').hidden=true;$('#briefing-depart-btn').disabled=false;
    if(play)openFlightSchool(false,'intro');else focusMenuControl($('#briefing-depart-btn'),true)
  }
  // A new game may start empty, but the pilot, unlocked missions, records and bay style always stay.
  // So does the old gear, which is packed away and not shown.
  function emptyGarage(){garage=profile.garage={...freshGarage(),inventory:garage.inventory,equipped:garage.equipped,cosmetics:garage.cosmetics}}
  // Only the menu's New Game asks. Launch With Loadout and replays always bring the gear along.
  function asksAboutGarage(selection){return selection.origin==='menu'&&selection.mode!=='replay'&&selection.introChoice&&!selection.garage&&(garage.parts.length>0||garage.materials>0)}
  function askAboutGarage(){
    const parts=garage.parts.length,alloy=garage.materials;
    $('#briefing-garage-note').textContent=`You have ${[parts?`${parts} ${parts===1?'part':'parts'}`:'',alloy?`${alloy} Alloy`:''].filter(Boolean).join(' and ')} from earlier runs. Starting empty removes ${parts+alloy===1?'it':'them'} for good.${profile.checkpoint?' Your saved run is replaced either way.':''}`;
    $('#briefing-garage-choice').hidden=false;$('#briefing-depart-btn').disabled=true;focusMenuControl($('#briefing-keep-garage-btn'),true)
  }
  function chooseBriefingGarage(empty){
    const selection=pendingBriefing;if(state!=='briefing'||!selection||selection.profile!==profile||$('#briefing-garage-choice').hidden)return;
    selection.garage=empty?'empty':'keep';$('#briefing-garage-choice').hidden=true;$('#briefing-depart-btn').disabled=false;departMission()
  }
  function departMission(){
    if(state!=='briefing'||!pendingBriefing)return;const selection=pendingBriefing;
    if(selection.profile!==profile||selection.mode==='replay'&&!replayOpen(selection.mission,selection.story)){pendingBriefing=null;goMenu();return}
    if(asksAboutGarage(selection)){askAboutGarage();return}
    const empties=selection.garage==='empty';
    if(selection.mode==='story'&&!selection.introChoice)return;
    // The Garage question already says that the saved run is replaced.
    if(profile.checkpoint&&!selection.garage&&!window.confirm('Depart on a new '+runModeName(selection.mode)+' run? Your current run checkpoint will be replaced. Your Garage and pilot profile will be kept.'))return;
    pendingBriefing=null;$('#briefing-depart-btn').disabled=true;
    const launch=()=>{if(empties)emptyGarage();start(selection.mode,selection.mission,undefined,selection.story)};
    if(selection.mode==='story'&&!selection.watched&&theater?.startBefore(1,launch))return;
    launch()
  }
  function start(mode=selectedMode,mission=1,ruleset=DEFAULT_RUN_RULESET,story=null){
    if(!RUN_MODES.includes(mode))mode=selectedMode;if(mode==='replay'&&(!Number.isInteger(mission)||!replayOpen(mission,story)))return;
    endingShown=false;reset(ruleset);runMode=mode;runStory=mode==='replay'?story:null;runStartWave=mode==='replay'?mission:1;wave=runStartWave;runActive=true;runOutcome='lost';runSegment=mode==='rush'?'apex':'mission';runElapsed=0;runStats=freshRunStats();runEpicEncounter=mode==='story'?rollEpicEncounter():null;epicHeavies=[];player.weaponVariant=player.weaponVariant||null;
    if(mode==='rush'){player.pod.owned=true;player.pod.mode='docked';player.pod.dockSide=player.pod.returnSide='front';player.laserColor='red';player.laserLevel=3;player.missileLevel=2;player.bits=2;player.dose=100;player.maxHp=Math.max(player.maxHp,8);player.hp=player.maxHp;player.shield=Math.max(player.shield,3)}
    if(mode==='story'&&!window.STARFIGHTER_TRAINING_SANDBOX)storyLevel=newStoryLevel(0,'exodus');else if(runStory)storyLevel=newStoryLevel(0,runStory);
    beginStage(mode!=='rush');diagnostics.event?.('run-start',{reason:mode});diagnostics.captureBuild?.('run-start');state='playing';show('');$('#hud').classList.remove('hidden');if(mode==='rush'){miniBossSpawned=true;stageIntro=0;spawn=999;beginApexArrival()}else playLevelMusic();sfx.launch();saveRunCheckpoint();hud()
  }
  function loadGame(){
    const saved=validateRunCheckpoint(profile.checkpoint);if(!saved){renderRunMenu();return}
    endingShown=false;reset(saved.ruleset,saved.progression);runMode=saved.mode;runStory=runMode==='replay'&&saved.story||null;selectedMode=runMode==='rush'?'rush':'story';runStartWave=saved.startWave;wave=saved.wave;runActive=true;runOutcome='lost';runSegment=saved.segment;score=saved.score;kills=saved.kills;runElapsed=saved.elapsed;runStats={...saved.stats};runEpicEncounter=saved.epic;epicHeavies=[];
    diagnosticLoadout=null;player={...player,...saved.player,pod:{...player.pod,...saved.player.pod},skills:{...saved.player.skills},retrofits:{...saved.player.retrofits},upgrades:{...saved.player.upgrades}};
    player.forceFireTimer=0;player.forcePendingCharge=0;enforceCombatProgression();
    // A run saved before the new parts still carries the old gear's numbers. They come off here.
    if(saved.player.parts)fitRunParts();else rebuildRunLoadout();
    // Resume the recorded stage without refreshing its consumed guard charges.
    if(saved.story)storyLevel=newStoryLevel(saved.stageClock,saved.story);
    beginStage(runMode!=='rush',false);t=saved.stageClock;if(storyLevel&&t>5)stageIntro=0;player.inv=Math.max(1,player.inv);state='playing';show('');$('#hud').classList.remove('hidden');
    if(saved.segment==='mission'&&wave===3&&t>=bellTenderArrival){
      stageEncounterCursor=1;
      nextBellTenderAt=bellTenderArrival+bellTenderSpacing
    }
    if(saved.segment==='apex'){stageIntro=0;spawn=999;miniBossSpawned=true;beginApexArrival()}
    else if(saved.segment==='module'){miniBossSpawned=true;playLevelMusic();presentTacticalRetrofit(()=>{},saved.recoveryApplied!==false)}
    else if(saved.segment==='doctrine'){miniBossSpawned=true;pendingUpgrade=()=>advanceAfterApex(saved.nextWave);state='skilltree';$('#tree-kicker').textContent=restoredApexSource(saved.source);$('#tree-title').textContent=`RANK ${player.rank} // COMMIT ONE DOCTRINE NODE`;renderSkillTree();show('skill-tree')}
    else{playLevelMusic();if(saved.segment==='postElite'){
      miniBossSpawned=true;stageIntro=0;stagePostEliteClock=saved.postEliteClock;spawn=.4;stageHazardClock=3.5;
      if(wave===1){stageEncounterCursor=levelOnePostMiniTimeline.findIndex(beat=>beat.at>stagePostEliteClock);if(stageEncounterCursor<0)stageEncounterCursor=levelOnePostMiniTimeline.length}
      else if(authoredCounterattackMission()&&stagePostEliteClock>=counterattackArrival)stageEncounterCursor=1
    }}
    if(saved.segment==='doctrine')openRoundGarage();
    diagnostics.captureBuild?.('checkpoint-load');renderRunMenu();hud()
  }
  // One part a mission can drop: its picture, its name and the best color found so far.
  function dropLabel(id){
    const label=document.createElement('span'),name=document.createElement('b'),state=document.createElement('i'),part=garageParts.known(id),best=garage.best[id],tier=garageParts.tiers[best];
    label.className='drop-label'+(part&&!tier?' missing':'');
    if(part){const pic=document.createElement('img');pic.src=garageParts.picture(id);pic.alt='';label.appendChild(pic)}
    name.textContent=part?part.name:'ANY PART';state.textContent=part?tier?tier.name:'NOT FOUND YET':'RARE OR BETTER';if(tier)state.style.color=tier.color;
    label.appendChild(name);label.appendChild(state);return label
  }
  function renderMissionSelect(){
    const grid=$('#mission-grid');grid.innerHTML='';
    $('#mission-count').textContent=`${levelList.filter(levelCleared).length} / ${levelList.length}`;
    $('#mission-select-status').textContent='Pick a mission to fly it again. Its card shows which parts it drops, and the best color you have found.';
    for(const level of levelList){
      const flight=level.story==='flight',stage=flight?{story:'flight',name:'BOTH ENGINES OUT',art:'assets/story/flight/sky.jpg'}:storyPacks[level.story]?.stage||stageDefs[level.wave-1];
      const button=document.createElement('button'),open=levelReady(level)&&levelCleared(level);
      button.className='mission-card';button.disabled=!open;button.style.setProperty('--mission-art',`url("${stage.art}")`);
      button.innerHTML=`<small class="mission-number">MISSION ${missionNumber(stage)}</small><b class="mission-name">${stage.name}</b><span class="mission-state">${open?flight?'ONE MINUTE · NO GEAR':'FLY AGAIN':'LOCKED'}</span>`;
      if(open){const drops=garageParts.dropsOf(level);if(drops.length){const list=document.createElement('span');list.className='mission-drops';for(const drop of drops)list.appendChild(dropLabel(drop.part));button.appendChild(list)}}
      button.onclick=()=>startLevelReplay(level);grid.appendChild(button)
    }
  }
  function openMissionSelect(){if(!anyLevelCleared())return;state='missions';$('#hud').classList.add('hidden');renderMissionSelect();show('mission-select')}
  function startMissionReplay(index){if(!Number.isInteger(index)||index<0||index>=10||!replayOpen(index+1))return;openMissionBriefing('replay',index+1,'missions')}
  function startLevelReplay(level){
    if(!levelReady(level)||!levelCleared(level))return;
    // The last flight is part of a film, so it opens by itself and comes back to this screen.
    if(level.story==='flight'){theater.flight();return}
    openMissionBriefing('replay',level.wave,'missions',level.story)
  }
  // A beaten story level is remembered. A replay ends here; the story goes on.
  function storyLevelDone(id){profile.progress.storyCleared[id]=true;if(runMode!=='replay')return false;completeRun();return true}
  function restoredApexSource(source){
    if(!source||typeof source!=='string')return 'APEX SECURED // RESTORED DOCTRINE';
    const old=encounters.find(row=>source.startsWith(row.previous.toUpperCase()+' '));
    return old?old.name+source.slice(old.previous.length):source
  }
  function advanceAfterApex(nextWave){
    if(runMode==='replay'||nextWave>10){completeRun();return}
    // After Mission 7 she follows the strange signal. Before the last mission she goes home.
    // The mission itself waits until she leaves again.
    storyLevel=runMode!=='story'||bossLab||trainingSession?null:nextWave===8&&vigilArt?newStoryLevel(0,'vigil'):nextWave===10&&kiteArt?newStoryLevel(0):null;
    wave=nextWave;t=0;spawn=1;miniBossSpawned=runMode==='rush';beginStage(runMode!=='rush');if(!streamlined()&&player.repairOnApex)player.hp=Math.min(player.maxHp,player.hp+1);
    if(runMode==='rush'){stageIntro=0;spawn=999;beginApexArrival()}else playLevelMusic();saveRunCheckpoint(runMode==='rush'?'apex':'mission');
    // The new sector is safely banked before playback. Reloads resume directly in flight.
    if(runMode==='story'&&!bossLab&&!trainingSession&&!storyLevel)theater?.startBefore(wave,()=>canvas.focus?.({preventScroll:true}))
  }
  function queueRunDoctrine(source,nextWave,delay,defeated){
    player.rank++;if(!streamlined()&&player.skillsSpent+player.skillPoints<player.skillCap)player.skillPoints++;if(streamlined()){const recovery=runRewards.consumeApexRepair(runProgression,wave);runProgression=recovery.state;if(recovery.repair)player.hp=Math.min(player.maxHp,player.hp+1)}saveRunCheckpoint('doctrine',{source});victoryDelay=defeatMoment(defeated,delay,()=>presentBossDoctrine(source,()=>advanceAfterApex(nextWave),false));
    if(runActive&&runMode==='story'&&wave===stageDefs.length&&!bossLab&&!trainingSession){
      holdForSignal(delay);
      // Cut from the wave to the film. The debrief is already saved, so closing
      // the tab during the final call cannot undo a win or repeat its reward.
      const debrief=victoryDelay.run;
      victoryDelay.run=()=>{
        if(theater?.startBefore(stageDefs.length+1,debrief))endingShown=true;
        else debrief()
      }
    }else openTalk()
  }
  function completeRun(){
    if(bossLab||!runActive)return;diagnostics.event?.('run-end',{reason:'complete'});diagnostics.captureBuild?.('run-complete');diagnosticAbandon();runOutcome='complete';runActive=false;clearRunCheckpoint();best=Math.max(best,score|0);finalizeRunProfile();state='complete';boss=miniBoss=null;pendingUpgrade=victoryDelay=null;clearInput();$('#hud').classList.add('hidden');
    $('#complete-title').textContent=runMode==='rush'?'RUSH COMPLETE':runMode==='replay'?'MISSION COMPLETE':'LAST SIGNAL SENT';
    $('#complete-subtitle').textContent=runMode==='rush'?'TEN APEX SIGNALS SILENCED':runMode==='replay'?(storyPacks[runStory]?.stage||stageDefs[runStartWave-1]).name:'PEREGRINE // HIVE COMMAND DISRUPTED';
    const response=$('#complete-story');
    response.hidden=runMode!=='story';
    response.textContent=runMode==='story'?'DR. SEN:  I played your recorder to every ship, Peregrine. Everybody knows what we did to her.\nMERCY FOUR:  We turned around, Peregrine. We’re coming to bring you both home. She won’t make the trip alone.':'';
    $('#run-complete').dataset.mode=runMode;
    $('#run-complete').style.setProperty('--last-sector','url("'+(storyPacks[runStory]?.stage||currentStage()).art+'")');
    $('#result-score').textContent=(score|0).toString().padStart(6,'0');
    $('#result-apex').textContent=String(runStats.normalBosses+runStats.epicBosses);
    $('#result-elites').textContent=String(runStats.miniBosses);
    $('#result-kills').textContent=String(kills);
    $('#result-time').textContent=flightTime(runElapsed);
    const finds=[...runFinds].sort((a,b)=>b.part.tier-a.part.tier),list=$('#result-parts');list.innerHTML='';list.hidden=!finds.length;
    for(const find of finds.slice(0,4)){
      const card=garageParts.describe(find.part),row=document.createElement('div'),pic=document.createElement('img'),name=document.createElement('b'),note=document.createElement('span');
      row.className='result-part';pic.src=garageParts.picture(card.id);pic.alt='';name.textContent=`${card.tier} ${card.name}`;name.style.color=card.color;note.textContent=findNote(find);
      row.appendChild(pic);row.appendChild(name);row.appendChild(note);list.appendChild(row)
    }
    if(finds.length>4){const more=document.createElement('p');more.textContent=`and ${finds.length-4} more in your Garage`;list.appendChild(more)}
    show('run-complete');renderRunMenu();
    // The combined radio exchange belongs on the final card. The film times its taps to separate shots.
    const celebrate=()=>sfx.lastSignal();
    if(runMode==='story'&&(endingShown||!theater?.startBefore(stageDefs.length+1,celebrate)))celebrate()
  }
  function renderBossLab(status='SELECT A LEVEL, STANDARD BOSS, OR EPIC BOSS'){
    const miniGrid=$('#mini-lab-grid'),levelGrid=$('#level-lab-grid'),grid=$('#boss-lab-grid'),epicGrid=$('#epic-boss-lab-grid');miniGrid.innerHTML='';levelGrid.innerHTML='';grid.innerHTML='';epicGrid.innerHTML='';$('#boss-lab-status').textContent=status;
    const addLevel=(label,name,open,story)=>{const button=document.createElement('button');button.className='boss-lab-boss level-test'+(story?' story-level':'');button.innerHTML=`<b>${label}</b><span>${name}</span>`;button.onclick=open;levelGrid.appendChild(button)};
    // The list follows the story and counts 1 to 16. `n` is the game's own mission number (0 is before the first).
    const storyLevels={
      0:[exodusArt&&['EXODUS LANE',()=>startStoryLab(false,0,'exodus')]],
      7:[vigilArt&&['LONG VIGIL',()=>startStoryLab(false,0,'vigil')],embassyArt&&['SILENT EMBASSY',()=>startStoryLab(false,0,'embassy')]],
      9:[kiteArt&&['KITE STATION',()=>startStoryLab()],tetherArt&&['TETHER LINE',()=>startStoryLab(false,0,'tether')]],
      10:[theater?.flight&&['BOTH ENGINES OUT',()=>theater.flight()]]
    };
    let place=0;const title=()=>`MISSION ${String(++place).padStart(2,'0')}`;
    for(let n=0;n<=stageDefs.length;n++){
      if(n)addLevel(title(),stageDefs[n-1].name,()=>startLevelLab(n-1));
      for(const level of storyLevels[n]||[]){const label=title();if(level)addLevel(label,...level,true)}
    }
    miniBossDefs.forEach((def,index)=>{const button=document.createElement('button');button.className='boss-lab-boss';button.innerHTML=`<b>ELITE ${String(index+1).padStart(2,'0')} / ${index===0?120:110+(index+1)*12} HP</b><span>${def.name}</span>`;button.onclick=()=>startMiniBossLab(index);miniGrid.appendChild(button)});
    bossRotation.forEach((type,index)=>{const def=bossTypes[type],button=document.createElement('button');button.className='boss-lab-boss';button.innerHTML=`<b>TEST ${(index+1).toString().padStart(2,'0')}</b><span>${def.name}</span>`;button.onclick=()=>startBossLab(type,false);grid.appendChild(button)});
    for(const [id,title] of [['kite','GLASSWING + SPOOL'],['tether','LODESTAR + COIL']]){
      if(!storyPacks[id])continue;
      const button=document.createElement('button');button.className='boss-lab-boss';
      button.innerHTML='<b>PAIR TEST / MISSION '+(id==='kite'?13:14)+'</b><span>'+title+'</span>';
      button.onclick=()=>startPairLab(id);grid.appendChild(button)
    }
    epicBossTypes.forEach((def,index)=>{const button=document.createElement('button');button.className='boss-lab-boss epic-test';button.innerHTML=`<b>EPIC TEST 0${index+1} // FOUR PHASES</b><span>${def.name}</span>`;button.onclick=()=>startEpicBossLab(index,false);epicGrid.appendChild(button)});renderWeaponLabOptions()
  }
  function openBossLab(status){window.StarfighterDestruction?.begin?.(null);stopBeamWeapon();if(weaponStudy)$('#loot-toast').className='loot-toast';weaponStudy=null;state='bosslab';boss=null;miniBoss=null;victoryDelay=null;mouse.firing=false;sfx.stopCharge();$('#hud').classList.add('hidden');renderBossLab(status);show('boss-lab')}
  function readLabLoadout(){
    if(state!=='bosslab')return bossLab?activeLabLoadout:null;
    const panel=$('#lab-loadout');
    if(!panel)return null;
    const value=name=>panel.querySelector(`select[name="${name}"]`).value;
    return{gun:value('gun'),pod:value('pod'),hull:value('hull'),color:Number(value('color')),cannon:Number(value('cannon')),force:value('force'),forceLevel:Number(value('forceLevel')),missiles:Number(value('missiles')),bits:Number(value('bits')),shields:value('shields'),dose:Number(value('dose'))};
  }
  function resetBossLabLoadout(neutralLoadout){
    const kit=neutralLoadout?null:readLabLoadout();
    reset(DEFAULT_RUN_RULESET,null,neutralLoadout||!!kit);
    activeLabLoadout=kit;
    bossLab=true;
    if(!kit)return;

    // Each place takes the part fitted in the Garage, nothing, or any part in the chosen color.
    const own=garageParts.codes(garage),pick=slot=>kit[slot]==='garage'?own[slot]:garageParts.known(kit[slot])?garageParts.codeOf(garageParts.made(kit[slot],kit.color,[])):null;
    player.parts={gun:pick('gun'),pod:pick('pod'),hull:pick('hull')};fitRunParts();
    kit.startingShields=kit.shields==='hull'?runParts.hull?.shields||0:Number(kit.shields);
    player.gun=kit.cannon;
    player.shield=kit.startingShields;
    player.dose=kit.dose;
    player.laserColor=kit.force||null;
    player.laserLevel=kit.force?kit.forceLevel:0;
    player.pod.owned=!!(kit.force||runParts.pod);
    player.missileLevel=kit.missiles;
    player.bits=kit.bits;
  }
  function startLevelLab(index=0,neutralLoadout=false){resetBossLabLoadout(neutralLoadout);bossLabLevel=true;bossLabEpic=false;bossLabRunAll=false;bossLabIndex=clamp(Math.floor(index),0,stageDefs.length-1);wave=bossLabIndex+1;t=0;spawn=.35;miniBoss=null;miniBossSpawned=false;enemies.length=0;enemyShots.length=0;shots.length=0;stageHazards=[];player.maxHp=activeLabLoadout?player.maxHp+5:Math.max(player.maxHp,8);player.hp=player.maxHp;player.shield=activeLabLoadout?.startingShields??Math.max(player.shield,3);player.inv=2;beginStage();state='playing';show('');$('#hud').classList.remove('hidden');playLevelMusic(wave);sfx.launch();hud()}
  function startStoryLab(neutralLoadout=false,clock=0,id='kite'){startLevelLab({exodus:0,vigil:7,embassy:7}[id]??9,neutralLoadout);storyLevel=newStoryLevel(clock,id);beginStage();t=clock;stageIntro=0;hud()}
  function startMiniBossLab(index=0,neutralLoadout=false){
    startLevelLab(index,neutralLoadout);bossLabMini=true;bossLabLevel=false;equipBossLabArsenal();spawn=999;stageIntro=0;makeMiniBoss();hud()
  }
  function startCounterattackLab(mission){
    startLevelLab(mission-1);
    stageIntro=0;t=STAGE_ELITE_TIME;miniBossSpawned=true;hud()
  }
  function startBellTenderLab(){
    startLevelLab(2);stageIntro=0;t=bellTenderArrival-.4;hud()
  }
  function equipBossLabArsenal(){player.skillPoints=1;if(activeLabLoadout)return;player.pod.owned=true;player.pod.mode='docked';player.pod.dockSide='front';player.pod.returnSide='front';player.laserColor='red';player.laserLevel=3;player.missileLevel=2;player.bits=2;player.dose=100}
  function launchBossLabBoss(index){clearEncounterEffects();bossLabLevel=false;bossLabEpic=false;bossLabIndex=clamp(Math.floor(index),0,bossTypes.length-1);wave=bossLabIndex+1;t=0;spawn=999;miniBoss=null;miniBossSpawned=true;enemies.length=0;enemyShots.length=0;shots.length=0;player.hp=player.maxHp;player.shield=activeLabLoadout?.startingShields??Math.max(player.shield,3);player.inv=2;makeBoss();boss.intro=.75;boss.weakTimer=1.25;hud()}
  function startBossLab(type=0,runAll=false,neutralLoadout=false){resetBossLabLoadout(neutralLoadout);bossLabLevel=false;bossLabEpic=false;bossLabRunAll=runAll;equipBossLabArsenal();player.maxHp=activeLabLoadout?player.maxHp+5:Math.max(player.maxHp,8);player.hp=player.maxHp;state='playing';show('');$('#hud').classList.remove('hidden');sfx.launch();launchBossLabBoss(bossRotation.indexOf(type))}
  function startPrecisionBreachLab(){
    if(trainingSession||window.STARFIGHTER_TRAINING_SANDBOX)return false;
    startBossLab(4,false);boss.precisionExposure=true;
    systemToast('PRECISION TEST // AIM AT THE SEALED FRONT BEAK','#ffd166');hud();return true;
  }
  function renderWeaponLabOptions(){
    const select=$('#weapon-lab-target');if(!select)return;const previous=select.value;select.innerHTML='';
    for(const[value,label]of[['range:1','TARGET PRACTICE / SIX TARGETS / YOU CANNOT LOSE'],['range:0','ONE TOUGH TARGET / NO RETURN FIRE']]){const range=document.createElement('option');range.value=value;range.textContent=label;select.appendChild(range)}
    for(const[family,defs,label]of[['field',stageDefs,'LEVEL'],['mini',miniBossDefs,'ELITE'],['boss',bossRotation.map(type=>bossTypes[type]),'APEX'],['epic',epicBossTypes,'EPIC']])for(const[index,def]of defs.entries()){
      const option=document.createElement('option');option.value=family+':'+(family==='boss'?bossRotation[index]:index);option.textContent=label+' / '+def.name;select.appendChild(option)
    }
    select.value=/^(range|field|mini|boss|epic):\d+$/.test(previous||'')?previous:'range:1'
  }
  function startWeaponLab(mode='beam',selection=$('#weapon-lab-target')?.value||'range:0'){
    if(trainingSession||window.STARFIGHTER_TRAINING_SANDBOX||!window.StarfighterBeamWeapon||!['beam','cannon'].includes(mode))return false;
    const match=/^(range|field|mini|boss|epic):(\d+)$/.exec(selection||'');if(!match)return false;
    const family=match[1],index=Number(match[2]),defs={range:[true,true],field:stageDefs,mini:miniBossDefs,boss:bossTypes,epic:epicBossTypes}[family];if(!defs[index])return false;
    if(family==='range'){startLevelLab(2,true);bossLabLevel=false;stageIntro=0;stageHazards=[];miniBossSpawned=true;spawn=stageHazardClock=999;stageApexIntro=stagePostEliteClock=-1;enemies=[]}
    else if(family==='field')startLevelLab(index,true);else if(family==='mini')startMiniBossLab(index,true);else if(family==='epic')startEpicBossLab(index,false,true);else startBossLab(index,false,true);
    Object.assign(player,{maxHp:8,hp:8,shield:3,dose:0,skillPoints:0,laserColor:null,laserLevel:0,missileLevel:0,bits:0,podAuto:false,weaponVariant:null});
    Object.assign(player.pod,{owned:true,mode:'docked',dockSide:'front',returnSide:'front'});
    runActive=false;runMode='story';runSegment='mission';
    weaponStudy={owner:player,mode,target:selection,model:window.StarfighterBeamWeapon.create(),visual:null,contact:null,contactKey:null};
    if(mode==='beam')prototypeWeapons.beam.apply(player);
    if(family==='range'){player.pod.owned=false;weaponStudy.rangeWait=0;updateWeaponRange(0)}
    diagnostics.captureBuild?.('encounter');systemToast(mode==='beam'?`PRISM BEAM // HOLD ${inputLabel('fire')} · RELEASE TO COOL`:'CANNON COMPARISON // SAME NEUTRAL KIT','#9cfff1');hud();return true
  }
  // The gun, pod and hull on the ship. Dev Lab's bench holds its own set; everywhere else it is what the run was started with.
  function shipKit(){return weaponStudyActive()?weaponStudy:runParts?.owner===player?runParts:null}
  function gunKit(){return shipKit()?.gun||null}
  function podKit(){return shipKit()?.pod||null}
  function hullKit(){return shipKit()?.hull||null}
  // `player.parts` holds three short codes and travels in the checkpoint. This turns them into working parts.
  function fitRunParts(){
    endRage();stopBeamWeapon();runParts=null;if(!player?.pod)return;
    const item=slot=>garageParts.kitItem(garageParts.fromCode(player.parts?.[slot],slot)),gun=item('gun'),pod=item('pod'),hull=item('hull'),beam=gun?.gun==='prism'&&!!window.StarfighterBeamWeapon;
    runParts={owner:player,mode:beam?'beam':'cannon',model:window.StarfighterBeamWeapon?.create()||null,visual:null,contact:null,contactKey:null,power:1};player.weaponVariant=beam?'beam':null;
    if(gun)runParts.gun=window.StarfighterGunParts.create(gunHost,gun);
    if(pod){runParts.pod=window.StarfighterPodParts.create(podHost,pod);player.pod.owned=true}
    if(hull)runParts.hull=window.StarfighterHullParts.create(hullHost,hull,{spent:!!player.heartSpent});
    player.pod.r=runParts.pod?.radius||equipmentPodRadius
  }
  // The Second Heart's short rage doubles the ship's damage. The plain number is kept apart, so a save never holds the doubled one.
  function endRage(){if(runParts?.owner===player&&runParts.power!==1){player.damage/=runParts.power;runParts.power=1}}
  function setKitPower(times){const kit=shipKit();if(!kit)return;kit.baseDamage=player.damage/(kit.power||1);kit.power=times;player.damage=kit.baseDamage*times}
  const chargeSpeedNow=(p=player)=>p.chargeSpeed*(p===player?gunKit()?.speed||1:1);
  function gunHits(x,y,reach,allCores=false){
    const hits=[],away=shape=>Math.hypot(shape.x-x,shape.y-y)-shape.r,add=(target,zone,shape,node=null)=>{if(away(shape)<reach)hits.push({target,zone,node,x:shape.x,y:shape.y,r:shape.r})};
    for(const e of enemies)if(!e.dead&&e.hp>0&&e.x<W+20)add(e,'body',e);
    for(const h of stageHazards)if((h.type==='debris'||h.type==='bell-buoy')&&!h.dead&&h.hp>0&&h.life>0)add(h,'debris',h);
    if(boss?.epic&&boss.ritual?.result===null)for(const guardian of epicHeavies)if(guardian.active&&!guardian.dead&&guardian.hp>0&&!guardian.rearForceOnly)add(guardian,'guardian',guardian);
    for(const e of[miniBoss,boss]){
      if(!e||e.hidden||e.ritual||e.hp<=0||!bossDamageAllowed(e))continue;
      const open=activeWeakNodes(e).filter(node=>nodeIsExposed(e,node)).map(node=>({node,point:worldWeakNode(e,node)})).filter(core=>away(core.point)<reach).sort((a,b)=>away(a.point)-away(b.point));
      if(open.length)for(const core of allCores?open:open.slice(0,1))add(e,'core',core.point,core.node);else add(e,'armor',e)
    }
    return hits.sort((a,b)=>away(a)-away(b))
  }
  const gunHost={width:W,height:H,player:()=>player,shots:()=>shots,pink:()=>enemyShots,near:gunHits,hurt:(hit,amount)=>applyBeamDamage(hit,amount,'fighter'),
    canPull:e=>!(e.combatRole||e.wakeEscort||e.kite||e.rider||e.courier||e.vigil),beamOn:()=>!!shipKit()?.visual,calm:()=>!!settings.reducedMotion,
    sparks:(x,y,color,count,speed)=>particlesAt(x,y,color,count,speed),shake:amount=>{shake=Math.max(shake,amount)},
    sound:kind=>{if(kind==='boom')sfx.enemyBreak(true);else if(kind==='open')sfx.podRecall();else if(kind==='echo')sfx.shot(0);else if(kind==='burst')sfx.impact()}};
  const podHost={...gunHost,hurt:(hit,amount)=>applyBeamDamage(hit,amount,'force-contact'),
    sound:kind=>{if(kind==='ring')sfx.bellBuoyPulse();else if(kind==='block')sfx.podBlock();else if(kind==='huge')sfx.shot(1);else if(kind==='home')sfx.podRecall();else if(kind==='ready')sfx.skill();else if(kind==='no')sfx.menu();else sfx.impact()}};
  const hullHost={...gunHost,kills:()=>kills,foe:()=>boss||miniBoss,shield:()=>grantShield(1),heal:()=>{player.hp=Math.min(player.maxHp,player.hp+1);hud()},safe:seconds=>{player.inv=Math.max(player.inv,seconds)},
    delta:amount=>addDose(amount),power:setKitPower,say:(text,color)=>systemToast(text,color),
    sound:kind=>{if(kind==='save'||kind==='grow')sfx.upgrade();else if(kind==='gift')sfx.powerup();else if(kind==='shell')sfx.shield();else if(kind==='glass')sfx.podBlock();else if(kind==='slow')sfx.podRecall();else if(kind==='miss')sfx.evade();else sfx.impact()}};
  const gunPictures=new Map();
  function gunPicture(id){let image=gunPictures.get(id);if(!image){image=new Image();image.src=`assets/parts/${id}.webp?v=282`;gunPictures.set(id,image)}return image.naturalWidth?image:null}
  function fitTestGun(item){
    const beam=item.gun==='prism',card=window.StarfighterGunParts.describe(item);
    stopBeamWeapon();weaponStudy.model.reset();player.charge=0;sfx.stopCharge();
    weaponStudy.mode=beam?'beam':'cannon';player.weaponVariant=beam?'beam':null;
    weaponStudy.gun=window.StarfighterGunParts.create(gunHost,item);
    gunLab?.set(item);systemToast(`${card.tier} ${card.name}`,card.color);hud()
  }
  function fitTestPod(item){
    const card=window.StarfighterPodParts.describe(item),kit=weaponStudy.pod=window.StarfighterPodParts.create(podHost,item);
    Object.assign(player.pod,{owned:true,mode:'docked',returnSide:player.pod.dockSide,latchPending:false,r:kit.radius});
    gunLab?.set(item);systemToast(`${card.tier} ${card.name}`,card.color);hud()
  }
  // The first hull of a flight also sets up the ship: no free shields, and in target practice the game's real three hull.
  function fitTestHull(item){
    const card=window.StarfighterHullParts.describe(item),first=!weaponStudy.hull;
    setKitPower(1);if(first&&weaponStudy.target==='range:1')player.hp=player.maxHp=3;
    const kit=weaponStudy.hull=window.StarfighterHullParts.create(hullHost,item);player.shield=kit.shields;if(kit.shields)player.shieldWake=.65;
    gunLab?.set(item);systemToast(`${card.tier} ${card.name}`,card.color);hud()
  }
  function startGunLab(item,selection=$('#weapon-lab-target')?.value||'range:1',pod=null,hull=null){
    if(!window.StarfighterGunParts||!item||!startWeaponLab(item.gun==='prism'?'beam':'cannon',selection))return false;
    fitTestGun(item);if(pod&&window.StarfighterPodParts)fitTestPod(pod);if(hull&&window.StarfighterHullParts)fitTestHull(hull);return true
  }
  // 1, 2 and 3 fit the next gun, pod or hull. 4, 5 and 6 change their colors. 7 drops any of them.
  function swapTestPart(code){
    const number=Number(/^Digit([1-7])$/.exec(code)?.[1]);if(!number)return;
    const slots=[[window.StarfighterGunParts,'guns','gun',fitTestGun],[window.StarfighterPodParts,'pods','pod',fitTestPod],[window.StarfighterHullParts,'hulls','hull',fitTestHull]];
    const fitted=slots.filter(([,,key])=>weaponStudy[key]);
    if(number===7){const[parts,,,fit]=fitted[Math.floor(Math.random()*fitted.length)];fit(parts.drop());return}
    const slot=slots[(number-1)%3];if(!fitted.includes(slot))return;
    const[parts,list,key,fit]=slot,item=weaponStudy[key].item,all=parts[list];
    fit(number<4?parts.roll(all[(all.findIndex(p=>p.id===item[key])+1)%all.length].id,item.tier):parts.roll(item[key],(item.tier+1)%window.StarfighterGunParts.tiers.length))
  }
  function gunCard(){return window.StarfighterGunParts.describe(shipKit().gun.item)}
  function podCard(){return window.StarfighterPodParts.describe(shipKit().pod.item)}
  function hullCard(){return window.StarfighterHullParts.describe(shipKit().hull.item)}
  function weaponStudyActive(){return !!(bossLab&&weaponStudy?.owner===player&&!trainingSession&&!window.STARFIGHTER_TRAINING_SANDBOX)}
  function weaponRangeActive(){return weaponStudyActive()&&weaponStudy.target.startsWith('range:')}
  function updateWeaponRange(dt){
    if(!weaponRangeActive())return;
    const group=weaponStudy.target==='range:1',live=enemies.filter(e=>!e.dead&&e.hp>0);
    if(group){
      if(!weaponStudy.hull)player.hp=player.maxHp;weaponStudy.rangeFire=(weaponStudy.rangeFire??1.4)-dt;
      if(weaponStudy.rangeFire<=0&&live.length){weaponStudy.rangeFire=.6;weaponStudy.rangeTurn=(weaponStudy.rangeTurn||0)+1;const e=live[weaponStudy.rangeTurn%live.length],a=Math.atan2(player.y-e.y,player.x-e.x);enemyShots.push({x:e.x-14,y:e.y,vx:Math.cos(a)*125,vy:Math.sin(a)*125,r:5,damage:1})}
    }
    if(live.length)return;
    weaponStudy.rangeWait=Math.max(0,(weaponStudy.rangeWait||0)-dt);if(weaponStudy.rangeWait>0)return;
    const stage=currentStage();
    if(group){[[520,270],[570,150],[690,205],[740,300],[570,385],[700,420]].forEach(([x,y],i)=>{const type=i===0?'turret':i%3===1?'drone':'wing';enemies.push({type,x,y,r:i===0?17:i%3===1?14:11,hp:6,maxHp:6,speed:0,phase:i,cool:1e9,coolScale:1,contactDamage:0,c:i%3===1?stage.accent2:stage.accent,stageStyle:'drift',animOffset:i*.4,rangeTarget:true})});weaponStudy.rangeWait=1.2;return}
    enemies.push({type:'turret',x:600,y:H/2,r:20,hp:100,maxHp:100,speed:0,phase:0,cool:1e9,coolScale:1,contactDamage:0,c:stage.accent2,stageStyle:'drift',animOffset:0,rangeTarget:true});weaponStudy.rangeWait=1.5
  }
  function beamWeaponEquipped(){return shipKit()?.mode==='beam'&&player.weaponVariant==='beam'}
  function stopBeamWeapon(){beamRow=beamStop=null;for(const kit of[weaponStudy,runParts])if(kit?.model){kit.model.stop();kit.visual=null;kit.contact=null;kit.contactKey=null}sfx.stopBeam()}
  function beamStatConfig(p=player){
    const damage=Number.isFinite(p?.damage)?Math.max(0,p.damage):1,critical=Number.isFinite(p?.critChance)?clamp(p.critChance,0,.08):0,cooling=Number.isFinite(p?.chargeSpeed)?clamp(chargeSpeedNow(p),.5,2):1;
    const policy=window.StarfighterBeamWeapon.policy;return{beamDamagePerSecond:policy.damagePerSecond*damage*(1+critical),beamPeakDamagePerSecond:policy.peakDamagePerSecond*damage*(1+critical),beamCoolingSeconds:policy.cooldown/cooling,beamSustainSeconds:policy.sustain,beamRampSeconds:policy.ramp}
  }
  // The beam is not made of shots, so things that only feel shots would ignore it. While it burns, a row of hidden
  // shots stands along it for the moment those things look for one. The first thing hit that way also stops the beam.
  let beamRow=null,beamStop=null;
  function withBeamShots(look,again=false){
    const row=beamRow;if(!again)beamRow=null;if(!row){look();return}
    const probes=[];for(let x=row.x+7;x<=row.end;x+=22)probes.push({x,y:row.y,vx:620,vy:0,r:7,d:row.d,charge:0,critical:false,pierce:0,probe:true});
    shots.push(...probes);look();shots=shots.filter(shot=>!shot.probe);
    const hit=probes.find(shot=>shot.dead);if(hit){beamStop={x:hit.x,y:hit.y,until:t+.16};row.end=Math.min(row.end,hit.x)}
  }
  function resolveBeamTarget(){
    const policy=window.StarfighterBeamWeapon.policy,ray={x:player.x+35,y:player.y,range:Math.max(0,Math.min(policy.range,W-12-player.x-35)),width:policy.halfWidth};
    if(beamStop&&(t>beamStop.until||Math.abs(beamStop.y-ray.y)>16))beamStop=null;if(beamStop)ray.range=Math.max(0,Math.min(ray.range,beamStop.x-ray.x));
    let best=null;const offer=(target,zone,shape=target,node=null)=>{const distance=window.StarfighterBeamWeapon.circleEntry(ray,shape);if(distance!==null&&(!best||distance<best.distance))best={target,node,zone,distance,x:ray.x+distance,y:ray.y,phase:target.kind==='boss'?target.phase||1:0}};
    for(const e of enemies)if(!e.dead&&e.hp>0)offer(e,'body');
    for(const h of stageHazards)if((h.type==='debris'||h.type==='bell-buoy')&&!h.dead&&h.hp>0&&h.life>0)offer(h,'debris');
    if(boss?.epic&&boss.ritual){if(boss.ritual.result===null)for(const guardian of epicHeavies)if(guardian.active&&!guardian.dead&&guardian.hp>0&&!guardian.rearForceOnly)offer(guardian,'guardian')}
    for(const e of[miniBoss,boss]){
      if(!e||e.hidden||e.ritual||e.hp<=0)continue;
      if(!bossDamageAllowed(e)){offer(e,'protected');continue}
      let core=null,coreDistance=Infinity;
      for(const node of activeWeakNodes(e))if(nodeIsExposed(e,node)){const point=worldWeakNode(e,node),distance=window.StarfighterBeamWeapon.circleEntry(ray,point);if(distance!==null&&distance<coreDistance){core={node,point};coreDistance=distance}}
      // The existing shot path leaves an open channel to aligned native cores.
      // Apply that same encounter contract, without tunneling through another
      // enemy or piece of debris in front of the selected core.
      if(core)offer(e,'core',core.point,core.node);else offer(e,'armor');
    }
    return{ray,hit:best,endX:best?best.x:ray.x+ray.range}
  }
  function applyBeamDamage(hit,amount,source='beam'){
    const e=hit.target;
    if(hit.zone==='protected'){diagnosticHit(e,e.hp,amount,source,'protected');return}
    if(hit.zone==='core'){if(!hit.node.destroyed&&nodeIsExposed(e,hit.node)&&bossDamageAllowed(e))damageWeakNode(e,hit.node,amount*player.weakDamage,'core',source);return}
    if(hit.zone==='armor'){damageBossArmor(e,source==='beam'?{d:amount,beam:true}:{d:amount,y:hit.y});return}
    if(hit.zone==='debris'){
      e.hp=Math.max(0,e.hp-amount);if(e.hp<=0){e.dead=true;if(!e.burst){e.burst=true;score+=15;particlesAt(e.x,e.y,e.color,12,150)}}return
    }
    if(e.dead||e.hp<=0)return;
    damageFieldHull(e,amount,source);e.hitFlash=Math.max(e.hitFlash||0,.04);
    if(e.hp<=0){if(hit.zone==='guardian')defeatEpicGuardian(boss,e);else defeatEnemy(e)}
  }
  function updateBeamWeapon(dt,held){
    if(!beamWeaponEquipped())return;
    const kit=shipKit(),enabled=state==='playing'&&!document.hidden&&!artInspection&&!victoryDelay&&player.hp>0&&stageApexIntro<0&&!storyLevel?.hold&&!(storyLevel?.muted>0);
    const sample=enabled&&held?resolveBeamTarget():null,hit=sample?.hit||null,old=kit.contact;
    if(!old||old.target!==hit?.target||old.node!==hit?.node||old.zone!==hit?.zone||old.phase!==hit?.phase){kit.contactKey=hit?{}:null;kit.contact=hit}
    const config=beamStatConfig(),policy=window.StarfighterBeamWeapon.policy,result=kit.model.advance(dt,{held,enabled,cooling:policy.cooldown/config.beamCoolingSeconds,target:kit.contactKey});
    kit.visual=result.active&&sample?{...sample,heat:result.heat}:null;
    if(result.started)diagnostics.event?.('fire',{source:'beam',count:1});
    if(result.damage&&hit){applyBeamDamage(hit,result.damage*config.beamDamagePerSecond/policy.damagePerSecond);if(hit.zone!=='protected'){particlesAt(hit.x,hit.y,fieldImpactColor(hit.target,hit.zone==='core'?'#fff7cc':'#9cfff1'),2,45)}}
    kit.gun?.beam({active:result.active,ray:sample?.ray,end:sample?.endX,hit,damage:result.damage*config.beamDamagePerSecond/policy.damagePerSecond,overheated:result.overheated});
    // The model only counts damage on a normal target, so the row for everything else keeps its own beat.
    kit.rowClock=result.active&&sample?(kit.rowClock||0)+dt:0;
    if(kit.rowClock>=policy.pulse){kit.rowClock-=policy.pulse;if(!hit?.zone?.startsWith('p'))beamRow={x:sample.ray.x,y:sample.ray.y,end:sample.endX-(hit?18:0),d:config.beamDamagePerSecond*policy.pulse*(1+2*Math.min(1,result.heat*1.5))*.6}}
    if(result.active)sfx.beam(result.heat);else sfx.stopBeam();
    if(result.overheated)sfx.beamOverheat()
  }
  function drawBeamWeapon(){
    const kit=shipKit();
    if(!beamWeaponEquipped()||state!=='playing'||artInspection||!kit.visual||!chargeKeyHeld()&&!mouse.firing)return;
    const beam=kit.visual,power=kit.model.view().intensity,x=beam.ray.x,y=beam.ray.y,end=beam.endX;if(end<=x)return;
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#081324';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(end,y);ctx.stroke();
    ctx.strokeStyle='#8589ff';ctx.globalAlpha=.48;ctx.lineWidth=5+power*2;ctx.stroke();ctx.strokeStyle='#9cfff1';ctx.globalAlpha=.95;ctx.lineWidth=settings.reducedMotion?2.4+power:2.4+power+Math.sin(t*43)*.25;ctx.stroke();ctx.strokeStyle='#f2fffc';ctx.lineWidth=.9;ctx.stroke();
    ctx.fillStyle='#ddfff9';ctx.fillRect(x-2,y-3,5,6);if(beam.hit){ctx.fillStyle=beam.hit.zone==='protected'?'#8da6b7':beam.hit.zone==='core'?'#fff2ba':'#9cfff1';ctx.fillRect(end-2,y-3,4,6)}ctx.restore()
  }
  function launchEpicBossLabBoss(index){clearEncounterEffects();bossLabLevel=false;bossLabEpic=true;bossLabIndex=clamp(Math.floor(index),0,epicBossTypes.length-1);wave=bossLabIndex+1;t=0;spawn=999;miniBoss=null;miniBossSpawned=true;enemies.length=0;enemyShots.length=0;shots.length=0;epicHeavies=[];player.hp=player.maxHp;player.shield=activeLabLoadout?.startingShields??Math.max(player.shield,6);player.inv=2;makeEpicBoss(bossLabIndex,bossLabIndex);boss.intro=.75;boss.weakTimer=1.25;hud()}
  function startEpicBossLab(index=0,runAll=false,neutralLoadout=false){resetBossLabLoadout(neutralLoadout);bossLabLevel=false;bossLabEpic=true;bossLabRunAll=runAll;equipBossLabArsenal();player.maxHp=activeLabLoadout?player.maxHp+9:Math.max(player.maxHp,12);player.hp=player.maxHp;state='playing';show('');$('#hud').classList.remove('hidden');sfx.launch();launchEpicBossLabBoss(index)}
  function skipBossLabSegment(){if(!bossLab||state!=='playing')return;if(victoryDelay?.talk){victoryDelay.talk.done=true;return}if(storyLevel&&!boss){skipStoryPart();return}if(miniBoss){miniBoss.hp=0;return}if(boss){if(boss.epic&&boss.ritual){for(const heavy of epicHeavies)if(heavy.active&&!heavy.dead)heavy.hp=0;updateEpicRitual(boss,0);return}if(boss.epic){boss.hp=boss.max*(1-boss.phase*.25);return}boss.hp=0;return}if(bossLabLevel){const levelOne=currentStage().id===1&&wave===1;if(!miniBossSpawned)t=(levelOne?LEVEL_ONE_ELITE_TIME:STAGE_ELITE_TIME)+.1;else stagePostEliteClock=levelOne?LEVEL_ONE_POST_TIME:STAGE_POST_ELITE_TIME}}
  function currentStage(){return storyLevel?.stage||stageDefs[(Math.max(1,wave)-1)%stageDefs.length]}
  // First place, then the second from the first lull through the elite, then the
  // apex's own ground. Boss practice and Rush start where that enemy lives.
  function stageZoneIndex(){
    if(storyLevel)return storyLevel.zone;
    const last=(currentStage().zones?.length||1)-1;
    // Lessons stay in the open, well-lit first place.
    if(trainingSession||window.STARFIGHTER_TRAINING_SANDBOX)return 0;
    if(stagePostEliteClock>=0||boss||stageApexIntro>=0)return last;
    if(miniBoss||miniBossSpawned)return Math.min(1,last);
    if(bossLab&&!bossLabLevel||runActive&&runMode==='rush')return last;
    return t<(currentStage().turn||ZONE_TURN)?0:Math.min(1,last)
  }
  function stageZone(){return currentStage().zones?.[stageZoneIndex()]||null}
  function updateBiome(dt){
    const stage=currentStage(),zone=stageZone(),key=zone?stage.id+'/'+zone.id:'';
    updateRelay(dt);updateSunlight(dt);updateKiteClock(dt);updateHoleHold(dt);updateConductor(dt);
    if(key!==zoneShown){
      relay.lit=relay.due=sunlight.got=sunlight.due=kiteClock.due=conductor.due=0;conductor.knock=false;sunlight.rays=null;
      const arriving=zoneShown.startsWith(stage.id+'/');zoneShown=key;
      // The first place waits for the mission card. A reloaded checkpoint stays quiet.
      const opening=!arriving&&t<2&&stagePostEliteClock<0&&fieldSpecialistsEnabled();
      zoneCaption=zone&&(arriving||opening)&&!miniBoss&&!boss&&stageApexIntro<0?.3:0
    }
    // A place introduces itself once the mission's own callouts have cleared.
    if(zoneCaption>0){
      if(miniBoss||boss||stageApexIntro>=0)zoneCaption=0;
      else if(stageIntro<=0&&(!stageCue||stageCue.time<=0)){zoneCaption-=dt;if(zoneCaption<=0){zoneCaption=0;setStageCue(zone.name,zone.note,4.2)}}
    }
    const needed=!!biomes&&!!zone&&!!player&&biomes.darkness(biomeView(),player.x+90)>.3;
    headlights.age=needed?headlights.age+dt:0;
    headlights.power=clamp(headlights.power+(needed?dt*5:-dt*2),0,1)
  }
  // The dead relay of Mission 7. `shown` is how much of it is running, from 0 to 1.
  // Nothing here can fail a mission: an unlit dish only leaves the fog where it was.
  const relay={shown:0,hidden:0,lit:0,taught:false,heard:false,due:0,track:[]};
  function updateRelay(dt){
    const look=stageZone()?.relay;if(!look||!player){relay.shown=relay.hidden=0;relay.track.length=0;return}
    const fallen=!!victoryDelay&&!boss&&stagePostEliteClock>=0,snuffed=!fallen&&(!!boss||stageApexIntro>=0);
    // Shatterwing puts the dishes out one after another. When it falls they all come back.
    const goal=fallen?1:snuffed?0:look.range[0]+(look.range[1]-look.range[0])*Math.min(1,relay.lit/look.dishes);
    relay.shown+=clamp(goal-relay.shown,-dt*.34,dt*(fallen?3.4:.4));
    relay.hidden=fallen?Math.min(1,relay.hidden+dt/.95):0;
    relay.track.push({t,y:player.y});while(relay.track.length>2&&relay.track[1].t<t-2.4)relay.track.shift()
  }
  // The echo is this place's big moment, so it waits for open air instead of being skipped.
  function updateEchoCall(dt){
    if(relay.due<=0)return;relay.due-=dt;
    if(miniBoss||boss||stageApexIntro>=0||!currentFieldBeat().hazards){relay.due=0;return}
    stageHazardClock=Math.max(stageHazardClock,.8);if(addWildHazard('echo')){relay.due=0;stageHazardClock=Math.max(stageHazardClock,2);spawn=Math.max(spawn,1.1)}
  }
  // The sun of Mission 8. `charge` is how full the emitter is, `awake` how well Mara is holding on.
  // Nothing here can fail a mission: an empty emitter costs the bonus, never the ending.
  const sunlight={charge:0,awake:1,got:0,due:0,kind:'',rays:null,wait:0,lit:0,toll:9,blaze:0,seen:{}};
  function updateSunlight(dt){
    const look=stageZone()?.sunlight;
    if(!look||!player){sunlight.charge=sunlight.lit=sunlight.blaze=0;sunlight.awake=1;sunlight.toll=9;return}
    const fallen=!!victoryDelay&&!boss&&stagePostEliteClock>=0,goal=fallen?1:look.range[0]+(look.range[1]-look.range[0])*Math.min(1,sunlight.got/look.need);
    sunlight.charge=Math.max(sunlight.charge+clamp(goal-sunlight.charge,-dt*.5,dt*(fallen?1.4:.3)),look.range[0]);
    // Each toll takes some of her voice away. The light, and time, bring it back. The bell's end brings back all of it.
    const rest=fallen?1:boss?.58:1;sunlight.awake=clamp(sunlight.awake+(sunlight.awake<rest?dt*(fallen?1.8:.034):0),.12,1);
    sunlight.toll+=dt;sunlight.lit=Math.max(0,sunlight.lit-dt*3);sunlight.blaze=fallen?Math.min(1,sunlight.blaze+dt/.9):0
  }
  function tollBell(cost){if(!stageZone()?.sunlight)return;sunlight.toll=0;sunlight.awake=Math.max(.12,sunlight.awake-cost)}
  // A flare or a toll needs the field to itself, so the next one waits for room instead of being skipped.
  function updateStormCall(dt){
    if(sunlight.rays){
      sunlight.wait-=dt;
      if(sunlight.wait<=0||miniBoss||boss||stageApexIntro>=0)sunlight.rays=null;
      else if(sunlight.due<=0&&!stageHazards.some(h=>!h.dead&&h.type==='storm')){addRays(sunlight.rays);sunlight.rays=null}
    }
    if(sunlight.due<=0)return;sunlight.due-=dt;
    if(miniBoss||boss||stageApexIntro>=0||!currentFieldBeat().hazards){sunlight.due=0;return}
    stageHazardClock=Math.max(stageHazardClock,.8);
    // After the first flare they come with a wall of fire, and the shadow rides its opening.
    const paired=sunlight.kind==='storm'&&sunlight.seen.storm&&!stageHazards.some(h=>!h.dead&&!['debris','dish','sleeper','ray'].includes(h.type));
    if(paired)addStageGate('flare',160,168);
    if(addWildHazard(sunlight.kind)){sunlight.due=0;stageHazardClock=.4}
  }
  // Mission 9: what time it is at Kite Station, in hours, 24 being midnight. It races near the hole.
  // The clock only reports. Nobody can save or lose time in a way that changes the ending.
  const kiteClock={now:0,hold:'',race:0,parted:0,due:0,rush:0,pair:false,herds:0,tick:0,told:false};
  const inPocket=(h,o)=>Math.hypot(o.x-h.x,o.y-h.y)<h.r;
  function updateKiteClock(dt){
    const look=stageZone()?.clock;
    kiteClock.hold='';if(!look||!player){kiteClock.now=kiteClock.race=kiteClock.parted=0;return}
    const fallen=!!victoryDelay&&!boss&&stagePostEliteClock>=0,fight=!!boss||stageApexIntro>=0,[from,to]=look.range;
    const slow=stageHazards.some(h=>h.type==='pocket'&&!h.dead&&inPocket(h,player));
    kiteClock.race=clamp(kiteClock.race+(slow?dt*4:-dt*2),0,1);
    kiteClock.now=Math.max(kiteClock.now,from);
    // After every silence the swarm makes up for lost time.
    if(kiteClock.rush>0){kiteClock.rush-=dt;if(spawn>0&&!miniBoss&&!boss)spawn-=dt*1.1}
    // The flight itself takes most of a place's hours. Slow pockets take theirs on top, up to the same end.
    const talk=victoryDelay?.talk,waits=fallen&&talk&&!talk.done,falling=waits&&!radio.spoken.has('M.89'),stopped=!waits||radio.spoken.has('M.87');
    const end=fallen?stopped?28:27.98:fight?look.fight||to:to-.02,rate=fallen?stopped?1.5:Math.max(.012,(27.98-kiteClock.now)/7):(to-from)/look.over*(.72+3.4*kiteClock.race);
    if(kiteClock.now<end)kiteClock.now=Math.min(end,kiteClock.now+rate*dt);
    kiteClock.parted=fallen&&!falling?Math.min(1,kiteClock.parted+dt/1.2):0;
    kiteClock.hold=falling?'falling':waits&&kiteClock.parted<1?'thrown':''
  }
  // While they talk after the fight the hole keeps the ship. Afterwards it is thrown back out.
  function updateHoleHold(dt){
    if(kiteClock.hold==='falling'){if(player.x<470)player.x+=30*dt;if(!settings.reducedMotion)shake=Math.max(shake,1.6)}
    else if(kiteClock.hold==='thrown')player.x+=(260-player.x)*dt*1.6
  }
  // The swarm needs the field to itself, so it waits for room instead of being skipped.
  function updateHerdCall(dt){
    if(kiteClock.due<=0)return;kiteClock.due-=dt;
    if(miniBoss||boss||stageApexIntro>=0||!currentFieldBeat().hazards){kiteClock.due=0;return}
    stageHazardClock=Math.max(stageHazardClock,.8);
    if(addHerd()){kiteClock.due=0;if(kiteClock.pair)addHorizon(652,2.5)}
  }
  // Where the ship was a moment ago, for the echo that flies it back.
  function trackedRow(age){const at=t-age;for(let i=relay.track.length-1;i>=0;i--)if(relay.track[i].t<=at)return relay.track[i].y;return relay.track[0]?.y??player.y}
  function biomeView(){return{ctx,story:storyLevel,pressure:!!miniBoss||!!storyLevel?.duel,sun:sunlight,night:kiteClock,fight:!!boss||stageApexIntro>=0||!!victoryDelay,post:stagePostEliteClock,relay:relay.shown,hidden:relay.hidden,stage:currentStage(),zone:stageZoneIndex(),scroll,t,heroY:player?.y??H/2,alarm:stageHazards.find(h=>h.type==='alarm'&&!h.dead)?.phase??-1,score:conductor,out:conductor.out,heroX:player?.x??170,calm:settings.reducedMotion,clear:settings.clearCombat}}
  function headlightBeam(){
    if(!player||headlights.power<=0)return null;
    // Two cold starts, then a steady lamp.
    const age=headlights.age,catching=!settings.reducedMotion&&age>0&&(age>.09&&age<.17||age>.26&&age<.38);
    return{x:player.x+25,y:player.y+1,angle:wake.owner===player&&!settings.reducedMotion?wake.bank*1.35:0,power:headlights.power*(catching?.12:1)}
  }
  function currentFieldBeat(){if(storyLevel)return{id:'story',kind:'pressure',hazards:storyHazardsOpen(),enemyScale:1,end:1e9};return window.StarfighterStageRhythm.describe({stage:currentStage().id,post:stagePostEliteClock>=0,clock:stagePostEliteClock>=0?stagePostEliteClock:t})}
  function clearEncounterEffects(){
    bossFragments.length=0;
    debris.length=0;
    particles.length=0;
    shake=0;
  }
  function beginStage(prefetchEncounter=true,refreshGuards=true){recorder?.reset();resetRadio();impactCue=null;clearEncounterEffects();window.StarfighterDestruction?.begin?.(null);stageHazards=[];eggHint=relay.taught=relay.heard=false;relay.shown=relay.hidden=relay.lit=relay.due=relay.track.length=0;Object.assign(sunlight,{charge:0,awake:1,got:0,due:0,rays:null,lit:0,toll:9,blaze:0,seen:{}});Object.assign(kiteClock,{now:0,race:0,parted:0,due:0,rush:0,herds:0,told:false});zoneShown=wildHazards.zone='';zoneCaption=0;headlights.power=headlights.age=0;stageIntro=bossLab&&!bossLabLevel?0:5.2;stageHazardClock=5.4;stageFlash=0;stageEvent=0;stageEncounterCursor=0;wakeJackalWait=null;nextBellTenderAt=0;stageCue=null;stagePostEliteClock=-1;stageApexIntro=-1;if(player){player.forceFireTimer=0;player.forcePendingCharge=0;enforceCombatProgression();if(refreshGuards){player.ablativeReady=player.ablativeOwned;player.secondChanceReady=player.secondChance;player.heartSpent=false;fitRunParts();player.shield=Math.max(player.shield,runParts.hull?.shields||0)}}prefetchStageAssets(prefetchEncounter)}
  // Each route describes the center of a viable flight lane, in arena-height
  // fractions. Mirror the route on the return leg after the elite.
  function sectorLane(stage,ordinal=stageEvent){
    const lanes=stageZone()?.lanes||stage.lanes||[.5],slot=(Math.max(1,ordinal)-1)%lanes.length;
    return H*(stagePostEliteClock<0?lanes[slot]:1-lanes[slot])
  }
  function addStageDebris(count=3,mine=false){
    const stage=currentStage(),lane=sectorLane(stage),side=stageEvent%2?1:-1;
    for(let i=0;i<count;i++){
      const row=side*(i%2?1:-1),rank=Math.floor(i/2);
      const x=W+70+i*rand(50,70),y=clamp(lane+row*(94+rank*46)+rand(-8,8),58,H-58);
      stageHazards.push({type:'debris',mine,x,y,r:rand(mine?13:10,mine?24:30),speed:rand(mine?105:125,mine?125:155),
        vy:row*rand(0,5),rot:rand(0,Math.PI*2),vr:rand(-1.3,1.3),hp:mine?2:rand(1,4),
        life:14,phase:rand(0,7),color:i%2?stage.accent:stage.accent2})
    }
  }
  function addStageGate(variant,gap=165,speed=105){
    const stage=currentStage(),lane=sectorLane(stage)+rand(-10,10);
    const entryX=W+Math.max(92,speed*1.15-44);
    const gate={type:'gate',variant,x:entryX,entryX,gapY:lane,lane,gap,baseGap:gap,width:variant==='organic'?68:variant==='vine'?58:52,
      speed,warn:1.15,life:15,phase:rand(0,7),color:stage.accent,direction:lane<H/2?1:-1};
    updateGateOpening(gate);stageHazards.push(gate)
  }
  function updateGateOpening(h){
    if(!Number.isFinite(h.lane))return;
    if(h.variant==='leg'){stepLeg(h);return}
    const u=clamp((h.entryX-h.x)/(h.entryX+92),0,1),sweep=u*u*(3-2*u);
    let offset=0;
    switch(h.variant){
      case 'metal':break; // Anchored industrial pistons alternate lanes.
      case 'vine':offset=38*Math.sin(u*6.28);break;
      case 'organic':h.gap=h.baseGap+24*(1-Math.cos(u*6*Math.PI));break;
      case 'emp':offset=68*clamp((u-.25)*4,0,1);break;
      case 'flare':offset=146*sweep;break;
      case 'collapse':offset=65*Math.sin(u*Math.PI);break
    }
    h.gapY=clamp(h.lane+h.direction*offset,h.gap/2+42,H-h.gap/2-42)
  }
  const REFRACTION_WARN=1.35,REFRACTION_FIRE_TIME=1.25;
  function addStageBeam(variant='prism'){
    const stage=currentStage(),target=stageEvent===1?H*.5:clamp(player.y,105,H-105);
    const y=target+rand(-8,8),slope=rand(.18,.38),angle=(stageEvent%2?-1:1)*slope;
    // Pin both the preview and the hot beam to one line through the saved row.
    stageHazards.push({type:'beam',variant,x:clamp(player.x,120,W-120),y,angle,speed:0,warn:REFRACTION_WARN,active:REFRACTION_FIRE_TIME,
      life:4.2,color:stage.accent,phase:rand(0,7)})
  }
  const GRAVITY_PULL_RANGE=290,GRAVITY_ENTRY_OFFSET=132;
  function spawnStageHazard(){
    const stage=currentStage(),fieldClock=stagePostEliteClock>=0?STAGE_ELITE_TIME+stagePostEliteClock:t,late=fieldClock>28;stageEvent++;
    switch(stageZone()?.hazard||stage.hazard){
      case 'wreck':addStageDebris(late?5:3);break;
      case 'piston':addStageGate('metal',late?142:170,118);break;
      case 'current':addStageDebris(late?5:3,true);stageFlash=.35;break;
      case 'prism':addStageBeam('prism');break;
      case 'runner':addRunaways(late?2:1);break;
      case 'bulkhead':addStageGate('bulkhead',late?148:172,112);break;
      case 'vine':addStageGate('vine',late?135:158,108);break;
      case 'cavern':addStageGate('cavern',late?146:172,112);break;
      case 'maw':addStageGate('organic',late?126:150,102);break;
      case 'emp':addStageGate('emp',late?142:176,132);stageFlash=.55;break;
      case 'rings':addRings(late?3:2);break;
      case 'flare':addStageGate('flare',late?150:188,168);break;
      case 'loops':addLoops(late?2:1);break;
      case 'gravity':{
        // Cross the rear edge before expiring. Earlier wells vanished mid-lane.
        const speed=late?112:102;
        stageHazards.push({type:'well',x:W+GRAVITY_ENTRY_OFFSET,y:sectorLane(stage)+rand(-14,14),r:30,speed,
          life:(W+GRAVITY_ENTRY_OFFSET+128)/speed,phase:rand(0,7),color:stage.accent2});break
      }
      default:
        if(stageEvent%3===1)addStageGate('collapse',138,150);
        else if(stageEvent%3===2)addStageDebris(6);
        else addStageBeam('collapse')
    }
  }
  // Dangers that belong to a place. Each zone lists its own; the order is drawn at
  // random without repeats, so two flights through the same cave never match.
  const wildHazards={bag:[],last:'',clock:3.4,zone:''},WILD_CLEARANCE=175;
  const wildLabels={ladder:'DYING SHIELD',cue:'CONDUCTED VOLLEY',arcs:'BROKEN BEACON RING',blackout:'SHIPS IN THE DARK',rockfall:'ROCKFALL',shardfall:'FALLING CRYSTAL',spears:'CRYSTAL SPEARS',draft:'CAVE DRAFT',plating:'LOOSE HULL PLATES',flares:'FUEL FLARES',cables:'LIVE CABLES',breach:'HULL BREACH',roots:'REDLASH ROOTS',
    pours:'MOLTEN POUR',cinders:'FALLING SLAG',panes:'FALLING GLASS',steam:'STEAM JETS',geysers:'MOLTEN GEYSERS',updraft:'RISING HEAT',
    undertow:'UNDERTOW',stingers:'STINGING JELLYFISH',smokers:'BLACK SMOKERS',sinking:'SINKING WRECKAGE',
    lightning:'LIGHTNING',squall:'STORM GUST',saws:'PRUNING SAW',seeds:'SPINNING SEEDS',briars:'IRON BRIARS',
    claws:'CLAWS',pull:'ITS PULL',breath:'IT IS BREATHING',acid:'ACID RISING',eggs:'EGGS',feelers:'FEELERS',
    icicles:'FALLING ICE',masts:'TOPPLING MAST',beacons:'SIGNAL BEAMS',echo:'YOUR OWN ECHO',
    lens:'BURNING GLASS',foil:'TORN MIRRORS',storm:'SOLAR FLARE',loops:'PLASMA LOOP',toll:'THE BELL',weights:'CHAIN WEIGHTS',
    hands:'CLOCK HAND',infall:'FALLING PAST YOU',moons:'ORBITING ROCKS',gears:'LOOSE GEAR',horizon:'THE EDGE IS GROWING'};
  const spearLook={spears:['crystal',''],flares:['flare','#ffb04a'],cables:['cable','#8fe9ff'],roots:['root','#ff5236'],pours:['pour','#ffb648','ceiling'],steam:['steam','#e4f6f8'],geysers:['geyser','#ff9a30','floor'],smokers:['smoker','#ffb06a','floor'],briars:['briar','#ffd27a'],feelers:['feeler','#b8ffc4'],weights:['weight','#d9ccff','ceiling']};
  function updateWildHazards(dt){
    const zone=stageZone(),gentle=currentStage().gentle;if(!zone?.wild?.length)return;
    if(wildHazards.zone!==zoneShown){wildHazards.zone=zoneShown;wildHazards.bag=[];wildHazards.clock=gentle?rand(2.6,4.6):rand(1.6,3.6)}
    // Mission 1 flies a fixed script, so its random dangers wait for the scripted wreckage to pass.
    const open=currentStage().id===1?!stageHazards.some(h=>h.scripted&&!h.dead&&h.x>player.x-50):currentFieldBeat().hazards;
    if(!open||authoredCounterattackActive()||bellTenderDebutActive()||stageHazards.some(h=>h.type==='alarm'&&h.phase<5.4))return;
    wildHazards.clock-=dt;if(wildHazards.clock>0)return;
    if(!wildHazards.bag.length){
      wildHazards.bag=[...zone.wild];
      for(let i=wildHazards.bag.length-1;i>0;i--){const j=Math.floor(rand(0,i+1));[wildHazards.bag[i],wildHazards.bag[j]]=[wildHazards.bag[j],wildHazards.bag[i]]}
      if(wildHazards.bag.length>1&&wildHazards.bag[0]===wildHazards.last)wildHazards.bag.push(wildHazards.bag.shift())
    }
    if(addWildHazard(wildHazards.bag[0])){wildHazards.last=wildHazards.bag.shift();wildHazards.clock=gentle?rand(4.6,8):storyLevel?.pace?rand(...storyLevel.pace):rand(3.8,7.2)}
    else{
      // Acid needs an empty throat, so the next jaws wait until it has been and gone.
      if(['acid','storm','toll','loops','hands','horizon','gears','cue','blackout'].includes(wildHazards.bag[0]))stageHazardClock=Math.max(stageHazardClock,1.3);
      // The wide ones need a lot of room. Let something smaller go first.
      if(wildHazards.bag.length>1&&['saws','lightning'].includes(wildHazards.bag[0]))wildHazards.bag.push(wildHazards.bag.shift());
      wildHazards.clock=.6
    }
  }
  // Ladle cars with nobody driving. The rail they will use lights up first.
  function addRunaways(count){
    if(stageHazards.some(h=>!h.dead&&h.type==='gate'&&h.x>player.x-90))return;
    const first=clamp(player.y+rand(-26,26),112,H-104),rows=[first];
    if(count>1)rows.push(first<H/2?clamp(first+rand(168,230),H/2,H-92):clamp(first-rand(168,230),100,H/2));
    rows.forEach((y,i)=>stageHazards.push({type:'runner',label:'RUNAWAY LADLES',x:W+64,y,r:25,speed:0,run:rand(470,520),warn:1.3+i*.5,life:7,phase:0,color:'#ffb648'}))
  }
  // The harvester has the field to itself until its tail is past the middle.
  const CLAW_TIME=1.34,BREATH_TIME=2.7,TIDE_TIME=3.7;
  // How far a claw is through its thrust, and how thick it is at one spot.
  const clawTip=h=>{const u=CLAW_TIME-h.active;return W+70-(W+44)*(u<.24?smoothStep(u/.24):u<.78?1:1-smoothStep((u-.78)/.56))};
  const clawHalf=(h,x)=>8+38*smoothStep((x-clawTip(h))/330);
  const smoothStep=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  function tideTop(h){const u=TIDE_TIME-h.active;return H-12-(h.warn>0?0:(h.reach-12)*(u<.95?smoothStep(u/.95):u<2.75?1:1-smoothStep((u-2.75)/.95)))}
  // Eggs sit on the walls and never hurt anyone. What comes out of them might.
  function addEggs(beat){
    const count=beat.count||3,start=beat.sides==='floor'?0:beat.sides==='ceiling'?1:Math.random()<.5?0:1;
    for(let i=0;i<count;i++){
      const top=beat.sides==='both'?(i+start)%2===1:!!start;
      stageHazards.push({type:'egg',top,x:W+44+i*112,y:top?70:H-44,r:22,speed:92,hp:3,hatch:-1,opens:rand(560,690),life:16,phase:i*1.7,seed:i,color:'#a9ff9a'})
    }
    if(!eggHint){eggHint=true;setStageCue('EGGS ON THE WALLS','SHOOT THEM BEFORE THEY HATCH.',3)}
  }
  let eggHint=false;
  function updateEgg(h,dt){
    h.x-=h.speed*dt;
    for(const shot of shots){if(h.hp<=0)break;if(shot.dead||Math.hypot((shot.x-h.x)/(20+shot.r),(shot.y-h.y)/(27+shot.r))>1)continue;h.hp-=shot.d;h.jolt=.18;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,'#d6ffc0',3,80)}
    if(h.hp>0&&player.pod.owned&&hit(player.pod,h))h.hp=0;
    h.jolt=Math.max(0,(h.jolt||0)-dt);
    if(h.hp<=0){h.dead=h.burst=true;score+=30;particlesAt(h.x,h.y,h.color,14,150);return}
    if(h.x<-50){h.dead=h.burst=true;return}
    // Nothing opens on top of the ship.
    if(h.hatch<0){if(h.x<h.opens&&h.x>player.x+230)h.hatch=1.15;return}
    h.hatch-=dt;if(h.hatch>0)return;
    h.dead=h.burst=true;particlesAt(h.x,h.y,h.color,12,130);
    if(boss||miniBoss)return;
    const side=h.top?-1:1,to=H/2+side*(24+(h.seed*53)%116);zoneEnemy('wing',h.x,h.y,{speed:104*sectorThreat().movementScale,hatch:{time:0,from:h.y,to}})
  }
  // It has heard the ship. The heart misses a beat, and then the cells come.
  function addAlarm(count){
    stageHazards.push({type:'alarm',x:W/2,y:H/2,speed:0,count,wait:1.9,life:9,phase:0,color:'#fff3dc'});stageHazardClock=Math.max(stageHazardClock,5.6);
    setStageCue('THE HEARTBEAT STOPPED','IT KNOWS YOU ARE IN HERE.',3)
  }
  const walkerNear=h=>h.type==='walker'&&!h.dead&&h.x>480;
  function wildHazardActive(){return stageHazards.some(h=>!h.dead&&(h.type==='fall'||h.type==='spear'||h.type==='gust'||h.type==='runner'||walkerNear(h)||h.type==='strike'||h.type==='saw'||h.type==='claw'||h.type==='tide'||h.type==='alarm'&&h.phase<5.4||h.type==='sleeper'||h.type==='mast'||h.type==='echo'||h.type==='storm'||h.type==='cue'||h.type==='blackout'||h.type==='taps'||h.type==='loop'||h.type==='lens'||h.type==='hand'||h.type==='horizon'||h.type==='infall'||h.type==='herd'&&h.active>1.5||h.type==='gear'&&h.x>W*.72||ringNear(h)||h.type==='dish'&&h.x>W-50||h.variant==='jelly'&&h.x>520))}
  // Never stack two demands on one spot: keep clear of gates, wells and hot beams.
  function wildColumn(width,speed,wait){
    if(stageHazards.some(h=>walkerNear(h)||['beam','runner','tide','claw'].includes(h.type)&&!h.dead))return null;
    const spots=[];
    for(let x=230;x<=W-120;x+=46){
      const clear=stageHazards.every(h=>h.dead||h.type==='debris'||h.type==='bell-buoy'||h.type==='gust'||h.type==='sleeper'||h.type==='dish'||h.type==='walker'||[0,wait*.5,wait].every(s=>Math.abs((h.x-(h.speed||0)*s)-(x-speed*s))>width/2+WILD_CLEARANCE+(h.half||0)));
      if(clear)spots.push(x)
    }
    return spots.length?spots[Math.floor(rand(0,spots.length))]:null
  }
  function addWildHazard(kind){
    const zone=stageZone(),gentle=!!currentStage().gentle,late=stagePostEliteClock>=0||t>28&&!gentle,label=stageZone()?.labels?.[kind]||wildLabels[kind],drift=44,grace=gentle?.25:0;
    // A signal ring, an echo and a falling mast each want the whole field.
    if(stageHazards.some(h=>!h.dead&&(ringNear(h)||['echo','mast','storm','loop','lens','hand','horizon','herd','infall','gear','cue','blackout'].includes(h.type))))return false;
    if(kind==='ladder')return addLadder(label);
    if(['satellites','cableice','whip','static','reach','heartring'].includes(kind))return addTetherHazard(kind,label);
    if(['watch','floes','bulkhead','clean','pods'].includes(kind))return addVigilHazard(kind,label);
    if(['derelict','reactor','guard','swing','spark'].includes(kind))return addEmbassyHazard(kind,label);
    if(['dart','box','wash','fuel','drum'].includes(kind))return addExodusHazard(kind,label);
    if(kind==='cue')return addCue(late);
    if(kind==='blackout')return addBlackout(late);
    if(kind==='arcs'){
      // Pieces of the beacon's own rings, still turning. Each one has open sky on both sides.
      if(stageHazards.some(h=>!h.dead&&(['beam','runner','spear'].includes(h.type)||h.type==='gate'&&h.x>W-240)))return false;
      const count=late?4:3;let y=rand(120,H-120);
      for(let i=0;i<count;i++){stageHazards.push({type:'debris',variant:'arc',label,x:W+60+i*150,y,r:27,speed:104,vy:0,rot:rand(0,6.28),vr:(i%2?1:-1)*rand(.7,1.2),hp:3,life:15,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#c9b2ff'});y+=y<H/2?rand(150,210):-rand(150,210);y=clamp(y,96,H-96)}
      return true
    }
    if(kind==='echo')return addEcho(late);
    if(kind==='hands')return addHand(late);
    if(kind==='horizon')return addHorizon(late?500:540);
    if(kind==='infall')return addInfall(late?3:2);
    if(kind==='gears')return addGears(late?2:1);
    if(kind==='moons'){
      // A well that already caught something. The circle its rocks fly on is drawn.
      if(stageHazards.some(h=>!h.dead&&h.type==='well'&&h.x>W*.3))return false;
      const speed=102,host={type:'well',label,x:W+GRAVITY_ENTRY_OFFSET+MOON_REACH,y:clamp(sectorLane(currentStage())+rand(-10,10),178,H-178),r:30,speed,life:(W+GRAVITY_ENTRY_OFFSET+MOON_REACH*2+128)/speed,phase:rand(0,7),color:currentStage().accent2};
      stageHazards.push(host);const way=Math.random()<.5?-1:1,from=rand(0,6.28);
      for(let i=0;i<2;i++)stageHazards.push({type:'moon',variant:'rock',host,first:!i,way,turn:from+i*Math.PI,x:host.x,y:host.y,r:17,speed:0,rot:rand(0,6.28),hp:4,warn:0,life:host.life,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#c9b8ff'});
      stageHazardClock=Math.max(stageHazardClock,4.4);return true
    }
    if(kind==='storm'||kind==='toll')return addStorm(kind,late);
    if(kind==='loops')return addLoops(late?2:1);
    if(kind==='lens')return addLens();
    if(kind==='foil'){
      // Scraps of a mirror sail. Thin, bright and in the way.
      if(stageHazards.some(h=>!h.dead&&(['beam','runner','spear'].includes(h.type)||h.type==='gate'&&h.x>W-200)))return false;
      const rows=[0,1,2,3,4];for(let i=4;i>0;i--){const j=Math.floor(rand(0,i+1));[rows[i],rows[j]]=[rows[j],rows[i]]}
      for(let i=0;i<(late?5:4);i++)stageHazards.push({type:'debris',variant:'foil',label,x:W+50+i*92,y:92+rows[i]*89+rand(-12,12),r:20,speed:122,vy:rand(-9,9),rot:rand(0,6.28),vr:(i%2?1:-1)*rand(.5,1.1),hp:1.5,life:14,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#ffdf9a'});
      return true
    }
    if(kind==='masts'){
      // A dead mast lets go and comes down like the hand of a clock. The air above it stays clear.
      const count=late?2:1,side=Math.random()<.5?-1:1,first=clamp(player.x-side*rand(80,190),side>0?46:200,W-(count>1?420:190)),need=1.4+MAST_FALL+(count-1)*.6;
      const low=Math.min(first,first+(count-1)*220)-(side<0?MAST_LONG:0)-70,high=Math.max(first,first+(count-1)*220)+(side>0?MAST_LONG:0)+70;
      if(stageHazards.some(h=>!h.dead&&(['beam','runner','spear','strike','fall','gust'].includes(h.type)||h.type==='gate'&&[0,.5,1].some(k=>{const x=h.x-h.speed*need*k;return x>low&&x<high}))))return false;
      for(let i=0;i<count;i++)stageHazards.push({type:'mast',label,x:first+i*220,y:H,side,r:20,speed:drift,warn:1.4+i*.6,active:MAST_FALL+.55,life:7,phase:0,seed:Math.floor(rand(0,900)),color:'#ffd9a0'});
      return true
    }
    if(kind==='draft'||kind==='breach'||kind==='updraft'||kind==='undertow'||kind==='squall'){
      // Never blow the ship around while a gap is reaching it.
      if(stageHazards.some(h=>h.type==='gust'||walkerNear(h)||h.type==='saw'||h.type==='beam'||h.type==='runner'||h.type==='gate'&&h.x>player.x-110&&h.x-h.speed*3.1<player.x+130))return false;
      stageHazards.push({type:'gust',water:kind==='undertow',label,x:W/2,y:H/2,speed:0,push:(kind==='updraft'||Math.random()<.5?-1:1)*(gentle?62:late?92:74),warn:.9+grace,active:2.1,life:3.1,phase:0,seed:rand(0,900),color:kind==='updraft'?'#ffc27a':kind==='squall'?'#d6f0ff':zone.night?'#bfeaff':currentStage().accent});return true
    }
    if(kind==='breath'||kind==='pull'){
      // In, then out. It moves the ship along the lane, never into a wall. The shape outside only pulls.
      if(stageHazards.some(h=>!h.dead&&(['gust','tide','claw','beam','spear'].includes(h.type)||h.type==='gate'&&h.x>player.x-150&&h.x-h.speed*3.7<player.x+230)))return false;
      stageHazards.push({type:'gust',flow:kind,label,x:W/2,y:H/2,speed:0,push:late?168:140,warn:.95,active:BREATH_TIME,life:4.4,phase:0,seed:rand(0,900),color:kind==='pull'?'#e2c4ff':'#ffd9c4'});return true
    }
    if(kind==='claws'){
      // Two lanes of three at most. One row of the sky is always left open.
      if(stageHazards.some(h=>!h.dead&&['claw','gate','beam','runner','spear','gust'].includes(h.type)))return false;
      const lanes=[0,1,2],first=t<9.5?1:2;for(let i=2;i>0;i--){const j=Math.floor(rand(0,i+1));[lanes[i],lanes[j]]=[lanes[j],lanes[i]]}
      for(let i=0;i<first;i++)stageHazards.push({type:'claw',label,x:W/2,y:120+lanes[i]*150,lane:lanes[i],r:46,speed:0,warn:1.4+i*.28,active:CLAW_TIME,life:5,phase:0,seed:Math.floor(rand(0,900)),color:'#ff9ad0'});
      return true
    }
    if(kind==='acid'){
      // The floor floods. It never shares the throat with jaws or anything that hangs down.
      const need=1.4+TIDE_TIME;
      if(stageHazards.some(h=>!h.dead&&(['gust','tide','claw','beam','spear','fall','strike','saw','runner'].includes(h.type)||h.type==='gate'&&h.x>player.x-130&&h.x-h.speed*need<player.x+150)))return false;
      stageHazards.push({type:'tide',label,x:W/2,y:H,speed:0,reach:late?232:204,warn:1.4,active:TIDE_TIME,life:need+.4,phase:0,seed:rand(0,900),color:'#c8ff5a'});return true
    }
    if(kind==='eggs'){addEggs({count:late?4:3,sides:'both'});return true}
    if(kind==='stingers'){
      // A loose curtain of jellyfish with one wide opening. Shoot them or take the gap.
      if(stageHazards.some(h=>!h.dead&&(h.type==='gate'||h.type==='beam'||h.type==='runner'||h.type==='spear')&&h.x>player.x-40))return false;
      const gap=clamp(player.y+(Math.random()<.5?-1:1)*rand(70,150),130,H-130),clear=late?86:98;let rank=0;
      for(let y=70;y<=H-66;y+=62){
        if(Math.abs(y-gap)<clear)continue;
        stageHazards.push({type:'debris',variant:'jelly',label,x:W+48+(rank%2)*44+rand(-8,8),y,r:19,speed:84,vy:0,rot:0,vr:0,hp:gentle?1:late?2:1.5,life:14,phase:rand(0,7),color:'#a9c8ff'});rank++
      }
      return true
    }
    if(kind==='lightning'||kind==='beacons'){
      const tower=kind==='beacons',hold=tower?1.05:.34;
      // The storm walks: one line after another, always with open air between two of them.
      if(stageHazards.some(h=>!h.dead&&!['debris','sleeper','dish','ring','gate'].includes(h.type)&&(h.type!=='walker'||walkerNear(h))))return false;
      const gates=stageHazards.filter(h=>h.type==='gate'&&!h.dead&&h.x>player.x-150),pitch=tower?176:150,way=Math.random()<.5?-1:1,under=clamp(player.x+rand(-24,24),96,W-120);
      let count=late?4:3,first=0;
      for(;count>1;count--){
        const slot=Math.floor(rand(0,count)),last=1.26+hold+(count-1)*.42,end=(count-1)*pitch;first=clamp(under-slot*pitch,96,W-120-end);
        // Every line has to be spent before the next gap comes near it.
        if(gates.every(h=>h.x-h.speed*last>first+end+110))break
      }
      if(count<2)return false;
      for(let i=0;i<count;i++){const at=way>0?i:count-1-i;stageHazards.push({type:'strike',variant:tower?'tower':'bolt',label,x:first+at*pitch,y:H/2,r:18,width:tower?40:34,speed:0,warn:1.2+i*.42,active:hold,life:5,phase:0,seed:Math.floor(rand(0,900)),color:tower?'#ffe2a6':'#cfeaff'})}
      return true
    }
    if(kind==='saws'){
      // A pruning saw on a long cable. It only ever swings through the middle of the field.
      if(stageHazards.some(h=>walkerNear(h)||!h.dead&&['beam','runner','spear','strike','saw'].includes(h.type)))return false;
      const half=190,spots=[],blocks=stageHazards.filter(h=>!h.dead&&(h.type==='gate'&&h.x>player.x-160||h.type==='fall'));
      for(let at=220;at<=W-150;at+=40)if(blocks.every(h=>[0,1,2,3,4,5,5.8].every(s=>h.x-h.speed*s<player.x-160||Math.abs(h.x-h.speed*s-at-60+drift*s)>half+95)))spots.push(at);
      if(!spots.length)return false;const x=spots[Math.floor(rand(0,spots.length))];
      const long=late?330:300,side=Math.random()<.5?-1:1;
      stageHazards.push({type:'saw',label,x:x+60,y:0,half,long,side,swing:.62,bx:0,by:0,r:25,speed:drift,warn:1.25,active:SAW_TIME,life:8,phase:0,spin:0,hp:late?9:7,color:'#ffd27a'});placeSaw(stageHazards.at(-1));return true
    }
    if(kind==='seeds'||kind==='sinking'||kind==='rockfall'||kind==='shardfall'||kind==='icicles'||kind==='plating'||kind==='cinders'||kind==='panes'){
      const sunk=kind==='sinking',seed=kind==='seeds',plate=kind==='plating'||sunk,pane=kind==='panes',cinder=kind==='cinders',count=(late?4:3)-(gentle?1:0)+(seed?1:0),ice=kind==='icicles',crystal=kind==='shardfall'||ice,width=(count-1)*66,x=wildColumn(width,drift,2.2);if(x===null)return false;
      const order=Math.random()<.5?-1:1;
      for(let i=0;i<count;i++){
        const at=order>0?i:count-1-i,r=crystal?rand(15,19):plate||pane?rand(16,20):rand(15,22);
        stageHazards.push({type:'fall',water:sunk||seed,variant:seed?'key':ice?'icicle':crystal?'crystal':plate?'plate':pane?'pane':cinder?'cinder':'rock',label,x:x-width/2+at*66+rand(-9,9),y:crystal?16:10,r:sunk?r+3:r,speed:drift,vy:0,hp:crystal?1.4:pane||seed?1:2,warn:.95+grace+i*(crystal?.2:.26),life:7,phase:0,rot:crystal?0:pane?rand(-.2,.2):rand(0,6.28),vr:crystal?0:pane||sunk?rand(-.8,.8):rand(-2.4,2.4),art:Math.floor(rand(0,3)),color:seed?'#ffe08a':ice?'#c6f1ff':crystal?currentStage().accent2:plate?'#ffb869':pane?'#ffd06a':cinder?'#ffa63a':'#ffc98a'})
      }
      return true
    }
    if(spearLook[kind]){
      // One rule for everything that reaches in from a wall: crystal, fire, current or root.
      // Jellyfish already close the row they drift through. Never reach into the way they leave open.
      if(stageHazards.some(h=>!h.dead&&h.variant==='jelly'&&h.x>player.x-40))return false;
      const [variant,own,wall]=spearLook[kind],count=late&&!gentle?3:2,pitch=gentle?138:122,width=(count-1)*pitch,x=wildColumn(width,drift,2.8);if(x===null)return false;
      let top=wall?wall==='ceiling':Math.random()<.5;
      for(let i=0;i<count;i++,top=wall?top:!top)
        stageHazards.push({type:'spear',variant,label,x:x-width/2+i*pitch,y:top?0:H,top,r:18,width:rand(38,46),reach:gentle?rand(172,212):rand(205,248),lean:rand(-26,26),grow:0,speed:drift,warn:1.15+grace+i*.24,active:1.5,life:6,phase:0,seed:Math.floor(rand(0,900)),color:own||currentStage().accent2});
      return true
    }
    return false
  }
  // The colony's harvester walks through. Its body passes behind the field; only the legs block it.
  function addHarvester(){
    const look=biomes?.machine?.(currentStage(),stageZone()),w=look?.w||960,speed=150;
    stageHazards.push({type:'walker',x:W+40+w,y:0,w,speed,life:24,phase:0,color:'#ffd27a'});
    [222,438,654,870].forEach((at,i)=>{
      const x=W+40+at,leg={type:'gate',variant:'leg',label:'HARVESTER LEGS',x,entryX:x,lane:H/2,gapY:H/2,gap:H,baseGap:H,width:66,speed,warn:1.15,life:24,phase:i*1.7,color:'#ffd27a',lift:i%2?204:168,sink:i%2?-20:118,down:true};
      stepLeg(leg);stageHazards.push(leg)
    });
    setStageCue('HARVESTER OVERHEAD','FLY LOW. EACH LEG LIFTS AS IT REACHES YOU.',3.6)
  }
  // Where a leg is in its step depends only on how near it is, so it is always up in time.
  function stepLeg(h){
    const near=h.x-player.x,ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)},ground=H-12;
    const up=near>0?ease((560-near)/200):1-ease((-near-130)/80),settle=h.lift+h.sink*ease((330-near)/360);
    const foot=ground+(settle-ground)*up,down=foot>ground-3;
    if(down&&!h.down&&h.x>-40&&h.x<W+40){
      if(!settings.reducedMotion){shake=Math.max(shake,4);for(let i=0;i<10;i++)addParticle({x:h.x+rand(-34,34),y:H-rand(8,20),vx:rand(-90,90),vy:rand(-70,-10),life:rand(.3,.7),c:i%2?'#8d8f66':'#4a5747',s:rand(1.4,3)})}
      sfx.impact()
    }
    h.down=down;h.foot=foot;h.gap=Math.max(1,H-foot);h.gapY=foot+h.gap/2
  }
  const SAW_TIME=4.5;
  function placeSaw(h){
    const swung=h.warn>0?0:SAW_TIME-h.active,reach=h.warn>0?h.long*.42:h.long*(.42+.58*clamp(swung/.5,0,1))*clamp(h.active/.45,.2,1);
    h.angle=h.side*h.swing*Math.cos(swung*1.75);h.reach=reach;h.bx=h.x+Math.sin(h.angle)*reach;h.by=-26+Math.cos(h.angle)*reach
  }
  // ---- The dead relay -------------------------------------------------------
  // Dishes stand in the flight lane. They block nothing and hurt nobody. Gunfire wakes them.
  function addDishes(beat){
    const row={count:beat.count,lit:0,left:beat.count},behind=stageHazards.reduce((x,h)=>h.type==='gate'&&!h.dead?Math.max(x,h.x+150):x,W+66);
    for(let i=0;i<beat.count;i++)stageHazards.push({type:'dish',row,x:behind+i*222,y:H*beat.rows[i%beat.rows.length],r:34,speed:132,life:26,phase:i*1.9,hp:5,max:5,on:0,jolt:0,color:'#ffd27a'})
  }
  const DISH_WAVE=.6,DISH_REACH=170;
  function updateDish(h,dt){
    h.x-=h.speed*dt;h.jolt=Math.max(0,h.jolt-dt);
    if(!h.on){
      for(const shot of shots){
        if(shot.dead||h.x>W+20||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;
        h.hp-=Math.max(1,shot.d);h.jolt=.16;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,'#ffe6b0',3,80);if(h.hp<=0)break
      }
      if(h.hp>0&&player.pod.owned&&h.x<W&&hit(player.pod,h))h.hp=0;
      if(h.hp<=0){
        h.on=.001;h.row.lit++;relay.lit++;relay.taught=true;score+=100;sfx.pickup(2);particlesAt(h.x+16,h.y-22,'#dffcff',16,170);
        if(h.row.lit===h.row.count){const bonus=h.row.paid=100*h.row.count;score+=bonus;setStageCue('WHOLE ROW LIT','+'+bonus+'. '+stageZone().relay.note,2.6)}
      }
    }else{
      // The first signal in years goes out as a ring, and takes enemy fire with it.
      const before=h.on;h.on+=dt;
      if(before<DISH_WAVE){const reach=DISH_REACH*Math.min(1,h.on/DISH_WAVE);for(const shot of enemyShots)if(!shot.dead&&!shot.pressureLance&&Math.hypot(shot.x-h.x,shot.y-h.y)<reach){shot.dead=true;particlesAt(shot.x,shot.y,'#bff6ff',2,50)}}
    }
    if(h.x<-90)h.dead=h.burst=true
  }
  // One pulse from a dish out of sight. The way through is a straight corridor and is drawn first.
  const RING_SPEED=305;
  function ringNear(h){return h.type==='ring'&&!h.dead&&(h.warn>0||h.radius<Math.hypot(player.x-h.ox,player.y-h.oy)+70)}
  function addRings(count){
    if(stageHazards.some(h=>!h.dead&&(ringNear(h)||['echo','mast','strike','fall','spear','gust','beam'].includes(h.type)||h.type==='gate'&&h.x>player.x-90)))return false;
    const late=count>2,ox=W+90,oy=clamp(sectorLane(currentStage())+rand(-20,20),150,H-150),way=player.y<H/2?1:-1;let row=clamp(player.y+way*rand(60,125),112,H-112);
    for(let i=0;i<count;i++){
      const dx=player.x-ox,dy=row-oy,far=Math.hypot(dx,dy)||1;
      stageHazards.push({type:'ring',label:'SIGNAL PULSE',x:W/2,y:H/2,ox,oy,ux:dx/far,uy:dy/far,row,gap:late?156:172,radius:34,speed:0,warn:1.3+i*.78,first:i===0,active:9,life:9,phase:0,color:'#8fe9ff'});
      row=clamp(row+(late?1:.6)*(row>H/2?-1:1)*58,112,H-112)
    }
    return true
  }
  const ringOff=(h,x,y)=>Math.abs((y-h.oy)*h.ux-(x-h.ox)*h.uy);
  function updateRing(h,dt){
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0){sfx.impact();if(!settings.reducedMotion)stageFlash=Math.max(stageFlash,.2)}return}
    h.radius+=RING_SPEED*dt;if(h.radius>1180){h.dead=h.burst=true;return}
    // A pulse this loud also stops a Bestia thinking for a moment.
    for(const e of enemies)if(!e.dead&&e.rung!==h&&e.cool<90&&Math.hypot(e.x-h.ox,e.y-h.oy)<h.radius&&ringOff(h,e.x,e.y)>h.gap/2){e.rung=h;e.cool=Math.max(e.cool,.45);e.hitFlash=.08}
    if(Math.abs(Math.hypot(player.x-h.ox,player.y-h.oy)-h.radius)<7+player.r*.55&&ringOff(h,player.x,player.y)>h.gap/2-player.r*.6)strikeStageHazard(h)
  }
  // ---- The sun and the bell -------------------------------------------------
  // Open light between the mirrors. It hurts nobody: it fills the emitter and a little of the delta charge.
  function addRays(beat){
    const gap=beat.gap||3.6,hold=beat.hold||4.6;
    beat.rows.forEach((row,i)=>stageHazards.push({type:'ray',x:W/2,y:H*row,base:H*row,half:44,way:i%2?-1:1,delay:i*gap,hold,on:0,filled:0,speed:0,life:i*gap+hold+.8,phase:0,seed:i*37,color:'#ffe9a8'}))
  }
  function updateRay(h,dt){
    const age=h.phase-h.delay;if(age<0)return;
    h.on=smoothStep(Math.min(age/.6,(h.hold+.6-age)/.6));h.y=h.base+h.way*34*Math.sin(age*.85);
    if(age>h.hold+.6){h.dead=h.burst=true;return}
    if(h.on<.6||Math.abs(player.y-h.y)>h.half)return;
    const before=h.filled;h.filled+=dt;drinkLight(dt);addDose(3.2*dt);
    if(Math.floor(h.filled*2)>Math.floor(before*2)){score+=25;particlesAt(player.x+rand(-6,22),player.y+rand(-12,12),'#fff0b8',3,60)}
    if(before<.9&&h.filled>=.9)sfx.pickup(1)
  }
  function drinkLight(dt){sunlight.got+=dt;sunlight.lit=Math.min(1,sunlight.lit+dt*6);sunlight.awake=Math.min(1,sunlight.awake+dt*.2);sunlight.seen.ray=true}
  // One rule, two ways up. When the sun flares, only the shadow is safe. When the bell tolls, only the light is.
  // The safe row is marked first, drifts slowly, and is never further off than a slow ship can fly.
  const STORM_TIME=1.5;
  function stormRow(h,row){const whole=h.full+STORM_TIME,age=h.warn>0?h.full-h.warn:h.full+STORM_TIME-h.active;return row.y+row.way*row.run*smoothStep((age-1)/(whole-1))}
  function stormFront(h){return h.warn>0?W+80:W+40-(W+90)*smoothStep((STORM_TIME-h.active)/(h.variant==='toll'?.8:.3))}
  function stormSafe(h,y,room=0){return h.rows.some(row=>Math.abs(y-stormRow(h,row))<h.half+room)}
  function addStorm(kind,late){
    const toll=kind==='toll',first=!sunlight.seen[kind];
    const gates=stageHazards.filter(h=>!h.dead&&h.type==='gate'&&h.x>player.x-90);
    if(gates.length>1||stageHazards.some(h=>!h.dead&&!['debris','dish','sleeper','ray','gate'].includes(h.type)))return false;
    const half=late?66:74,rows=[],place=y=>{const way=y<H/2?1:-1,run=rand(34,70);rows.push({y,way,run})};
    // With a wall of fire on the field, the safe row is the opening in it, and moves as it moves.
    if(gates.length)rows.push({y:gates[0].gapY,way:0,run:0,gate:gates[0]});
    else if(!first&&Math.random()<.45){place(rand(118,168));place(rand(H-168,H-118))}
    else{
      const side=player.y<150?1:player.y>H-150?-1:Math.random()<.5?-1:1,far=rand(118,first?170:225);let y=player.y+side*far;
      if(y<half+44||y>H-half-44)y=player.y-side*far;place(clamp(y,half+44,H-half-44))
    }
    // The better Mara is holding on, the sooner she can say that it is coming.
    const warn=2+.7*sunlight.awake+(first?.5:0);sunlight.seen[kind]=true;
    for(const h of stageHazards)if(h.type==='ray')h.hold=Math.min(h.hold,Math.max(0,h.phase-h.delay));
    stageHazards.push({type:'storm',variant:toll?'toll':'sun',label:wildLabels[kind],x:W/2,y:H/2,r:20,rows,half,speed:0,warn,full:warn,active:STORM_TIME,life:warn+STORM_TIME+.6,phase:0,touched:false,seed:Math.floor(rand(0,900)),color:toll?'#d9ccff':'#ffd27a'});
    spawn=Math.max(spawn,.5);
    if(first)toll?setStageCue('THE BELL IS RINGING','THIS TIME, STAY IN THE LIGHT.',3.4):setStageCue('THE SUN IS ABOUT TO FLARE','GET INTO THE SHADOW.',3.4);
    return true
  }
  function updateStorm(h,dt){
    const toll=h.variant==='toll';for(const row of h.rows)if(row.gate&&!row.gate.dead)row.y=row.gate.gapY;
    if(h.warn>0){
      h.warn=Math.max(0,h.warn-dt);
      if(h.warn===0){sfx.impact();if(toll)tollBell(.34);if(!settings.reducedMotion)shake=Math.max(shake,toll?5:4)}
      return
    }
    h.active-=dt;
    if(h.active<=0){h.dead=h.burst=true;if(!h.touched){score+=150;sunlight.got+=1;setStageCue(toll?'SHE IS STILL AWAKE':'SAFE IN THE SHADOW','+150',1.8)}return}
    const front=stormFront(h);
    for(const e of enemies)if(!e.dead&&e.stormed!==h&&e.x>front&&e.x<W+20&&!stormSafe(h,e.y)){
      e.stormed=h;e.hitFlash=.12;
      if(toll){if(e.cool<90)e.cool=Math.max(e.cool,.5)}else{e.hp=Math.max(0,e.hp-1);if(e.hp<=0)defeatEnemy(e)}
    }
    if(!toll){
      for(const shot of enemyShots)if(!shot.dead&&!shot.pressureLance&&shot.x>front&&!stormSafe(h,shot.y)){shot.dead=true;particlesAt(shot.x,shot.y,'#ffe2a0',2,50)}
      for(const d of stageHazards)if(d.type==='debris'&&!d.dead&&d.x>front&&d.x<W+20&&!stormSafe(h,d.y)){d.hp=0;d.dead=true}
    }
    const safe=stormSafe(h,player.y,-player.r*.35);
    if(toll&&safe)drinkLight(dt);
    if(!safe&&!h.touched&&player.x>front&&h.active>.12){h.touched=true;if(toll)sunlight.awake=Math.max(.12,sunlight.awake-.16);strikeStageHazard(h)}
  }
  // An arch of burning gas between two feet on the sun. Under it is a shelter, over it is open sky.
  const LOOP_WARN=1.4,LOOP_TIME=2.1,LOOP_HALF=9;
  function loopGap(h,x,y){
    const dx=(x-h.x)/h.rx,dy=(y-h.floor)/h.ry,f=Math.hypot(dx,dy)||.001,slope=Math.hypot(dx/h.rx,dy/h.ry)/f||.001;
    return Math.abs(f-1)/slope
  }
  function addLoops(count){
    if(stageHazards.some(h=>!h.dead&&(['spear','strike','storm','loop','lens','fall','gust','beam'].includes(h.type)||h.type==='gate'&&h.x>player.x-90)))return false;
    let x=clamp(player.x+rand(50,140),232,450),rx=rand(178,206);
    for(let i=0;i<count;i++){
      const ry=rand(268,312);
      stageHazards.push({type:'loop',label:wildLabels.loops,x,y:H-ry*.5,r:20,rx,ry,floor:H+14,speed:40,warn:LOOP_WARN+i*.5,active:LOOP_TIME,life:LOOP_WARN+LOOP_TIME+i*.5+.5,phase:0,seed:Math.floor(rand(0,900)),color:'#ffb04a'});
      const next=rand(150,186);x+=rx+next+44;rx=next
    }
    return true
  }
  function updateLoop(h,dt){
    h.x-=h.speed*dt;
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0)sfx.impact();return}
    h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
    const age=LOOP_TIME-h.active;if(age<.16||h.active<.18)return;
    for(const shot of enemyShots)if(!shot.dead&&!shot.pressureLance&&shot.y<h.floor&&loopGap(h,shot.x,shot.y)<LOOP_HALF+3){shot.dead=true;particlesAt(shot.x,shot.y,'#ffd08a',2,50)}
    for(const e of enemies)if(!e.dead&&e.looped!==h&&loopGap(h,e.x,e.y)<LOOP_HALF+e.r*.5){e.looped=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-2);if(e.hp<=0)defeatEnemy(e)}
    for(const d of stageHazards)if(d.type==='debris'&&!d.dead&&loopGap(h,d.x,d.y)<LOOP_HALF+d.r*.6){d.hp=0;d.dead=true}
    if(loopGap(h,player.x,player.y)<LOOP_HALF+player.r*.5)strikeStageHazard(h)
  }
  // Sunlight through a broken lens: one burning spot that follows a line it has already drawn.
  // ---- The black hole of Mission 9 ------------------------------------------
  // Most of this comes from behind or from the side, because that is where everything is falling.
  const MOON_REACH=96,HAND_LONG=330,HAND_BACK=44,HAND_TICKS=5,HAND_SNAP=.17,HERD_WARN=1.6,HERD_TIME=4,HERD_OUT=1.1,HERD_HUSH=2.3,HORIZON_TIME=3.3;
  const wellAhead=()=>stageHazards.some(h=>!h.dead&&h.type==='well'&&h.x>player.x-90);
  // The hand of a clock as big as the field. It only moves on the tick, and shows its next place first.
  const handAngle=(h,n)=>h.side*(-1.2+2.4*clamp(n,0,HAND_TICKS)/HAND_TICKS);
  const handTip=(h,a,long=h.long)=>({x:h.x+Math.sin(a)*long,y:h.y+(h.top?1:-1)*Math.cos(a)*long});
  function addHand(late){
    if(wellAhead()||stageHazards.some(h=>!h.dead&&!['debris','pocket','well'].includes(h.type)))return false;
    const top=player.y<H/2,x=clamp(player.x+rand(70,210),240,W-330);
    stageHazards.push({type:'hand',label:wildLabels.hands,x,y:top?-HAND_BACK:H+HAND_BACK,top,side:Math.random()<.5?-1:1,r:20,long:HAND_LONG,speed:0,warn:1.5,step:late?.62:.74,n:0,time:0,at:0,life:9,phase:0,color:'#ffd27a'});
    const h=stageHazards.at(-1);h.at=handAngle(h,0);return true
  }
  function updateHand(h,dt){
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0){h.n=1;h.time=0;sfx.impact()}return}
    h.time+=dt;
    if(h.n>HAND_TICKS){h.long=HAND_LONG*(1-smoothStep(h.time/.45));if(h.time>=.45){h.dead=h.burst=true}return}
    h.at=handAngle(h,h.n-1)+(handAngle(h,h.n)-handAngle(h,h.n-1))*smoothStep(h.time/HAND_SNAP);
    const tip=handTip(h,h.at),dx=tip.x-h.x,dy=tip.y-h.y,near=o=>{const u=clamp(((o.x-h.x)*dx+(o.y-h.y)*dy)/(dx*dx+dy*dy),0,1);return Math.hypot(o.x-h.x-dx*u,o.y-h.y-dy*u)};
    for(const e of enemies)if(!e.dead&&e.handed!==h&&e.x<W+10&&near(e)<9+e.r*.7){e.handed=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-4);if(e.hp<=0)defeatEnemy(e)}
    if(near(player)<8+player.r*.55)strikeStageHazard(h);
    if(h.time>=h.step){h.n++;h.time=0;if(h.n<=HAND_TICKS)sfx.impact()}
  }
  // Whatever could not hold on any longer comes past from behind.
  function addInfall(count){
    const wells=stageHazards.filter(h=>!h.dead&&h.type==='well'&&h.x>-40);
    if(stageHazards.some(h=>!h.dead&&['moon','beam','gate'].includes(h.type)))return false;
    const rows=[],free=y=>rows.every(row=>Math.abs(row-y)>=128)&&wells.every(w=>Math.abs(w.y-y)>=96);
    for(let i=0;i<40&&rows.length<count;i++){const y=!rows.length&&i<12?clamp(player.y+rand(-34,34),82,H-78):rand(82,H-78);if(free(y))rows.push(y)}
    if(!rows.length)return false;
    rows.forEach((y,i)=>stageHazards.push({type:'infall',label:wildLabels.infall,x:-90,y,r:21,speed:0,run:190,warn:1.4+i*.42,life:8,phase:0,seed:Math.floor(rand(0,900)),color:'#9fe4ff'}));
    return true
  }
  function updateInfall(h,dt){
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0)sfx.impact();return}
    h.run+=540*dt;h.x+=h.run*dt;
    if(!settings.reducedMotion&&Math.random()<dt*30)addParticle({x:h.x-rand(20,70),y:h.y+rand(-9,9),vx:h.run*.55,vy:rand(-14,14),life:rand(.2,.45),c:Math.random()<.5?'#dff6ff':'#7fb6ff',s:rand(1,2)});
    for(const e of enemies)if(!e.dead&&e.fallen!==h&&Math.hypot(e.x-h.x,e.y-h.y)<e.r+h.r*.8){e.fallen=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e)}
    if(Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r*.8)strikeStageHazard(h);
    if(h.x>W+130)h.dead=h.burst=true
  }
  function updateMoon(h,dt){
    const w=h.host;if(w.dead||w.life<=0||w.x<=-158){h.dead=h.burst=true;return}
    h.turn+=h.way*dt*1.75;h.x=w.x+Math.cos(h.turn)*MOON_REACH;h.y=w.y+Math.sin(h.turn)*MOON_REACH;h.rot+=dt*h.way;
    for(const shot of shots){if(h.hp<=0)break;if(shot.dead||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,h.color,4,85)}
    if(h.hp>0&&player.pod.owned&&hit(player.pod,h))h.hp=0;
    if(h.hp>0&&Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r*.85){h.hp=0;strikeStageHazard(h)}
    if(h.hp<=0)h.dead=true
  }
  // A cog that broke loose and rolls along the wall. Nothing gets through it, not even fire.
  function addGears(count){
    if(stageHazards.some(h=>!h.dead&&(['moon','beam','gate'].includes(h.type)||h.type==='well'&&h.x>W*.5)))return false;
    const start=Math.random()<.5;
    for(let i=0;i<count;i++){const r=i?132:150,top=i?!start:start;stageHazards.push({type:'gear',label:wildLabels.gears,top,x:W+r+190+i*470,y:top?26:H-26,r,speed:136,turn:0,warn:1.4+i*1.6,life:16,phase:0,seed:i,color:'#ffcf7a'})}
    stageHazardClock=Math.max(stageHazardClock,3.4+(count-1)*3.2);return true
  }
  function updateGear(h,dt){
    h.x-=h.speed*dt;h.warn=Math.max(0,h.warn-dt);h.turn+=(h.top?1:-1)*h.speed/h.r*dt;if(h.x>W+h.r)return;
    const rim=h.r-5;
    for(const list of [shots,enemyShots])for(const shot of list)if(!shot.dead&&!shot.pressureLance&&Math.hypot(shot.x-h.x,shot.y-h.y)<rim){shot.dead=true;particlesAt(shot.x,shot.y,'#ffe0a0',2,60)}
    for(const e of enemies)if(!e.dead&&e.ground!==h&&Math.hypot(e.x-h.x,e.y-h.y)<rim+e.r*.4){e.ground=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-4);if(e.hp<=0)defeatEnemy(e)}
    if(!settings.reducedMotion&&Math.random()<dt*26)addParticle({x:h.x+rand(-12,12),y:h.top?rand(8,20):H-rand(8,20),vx:rand(40,150),vy:(h.top?1:-1)*rand(10,90),life:rand(.2,.5),c:Math.random()<.5?'#fff0b8':'#ff9a3c',s:rand(1,2.2)});
    if(Math.hypot(player.x-h.x,player.y-h.y)<rim+player.r*.5)strikeStageHazard(h)
  }
  // The black edge swells toward the ship and pulls, then sinks back. A dashed curve shows how far it will come.
  const horizonSwell=h=>{const u=HORIZON_TIME-h.active;return h.warn>0?0:u<1.35?smoothStep(u/1.35):u<2.15?1:1-smoothStep((u-2.15)/(HORIZON_TIME-2.15))};
  const horizonAt=(h,y,swell=horizonSwell(h))=>W+150-(W+150-h.reach)*swell+Math.pow((y-H/2)/(H/2),2)*150;
  function addHorizon(reach,wait=1.7){
    if(wellAhead()||stageHazards.some(h=>!h.dead&&!['debris','pocket','well','herd'].includes(h.type)))return false;
    stageHazards.push({type:'horizon',label:wildLabels.horizon,x:W/2,y:H/2,r:20,reach,speed:0,warn:wait,full:wait,active:HORIZON_TIME,life:wait+HORIZON_TIME+.5,phase:0,color:'#ffb35a'});
    stageHazardClock=Math.max(stageHazardClock,2);return true
  }
  function updateHorizon(h,dt){
    if(h.warn<=0&&h.active>1.3){spawn=Math.max(spawn,.1);kiteClock.rush=Math.max(kiteClock.rush,5)}
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0)sfx.impact();return}
    h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
    const swell=horizonSwell(h);player.x=clamp(player.x+118*swell*dt,35,W-90);
    for(const e of enemies)if(!e.dead&&e.x<W+30&&e.x-e.r>horizonAt(h,e.y,swell)){e.hp=0;defeatEnemy(e)}
    for(const shot of enemyShots)if(!shot.dead&&!shot.pressureLance&&shot.x>horizonAt(h,shot.y,swell)+6)shot.dead=true;
    if(player.x+player.r*.5>horizonAt(h,player.y,swell))strikeStageHazard(h)
  }
  // The swarm holds its fire, comes up from behind and pushes the ship toward the hole. It never hurts anyone.
  // The first wall is whole, so everybody feels it. Every later one has a way through.
  function addHerd(){
    if(stageHazards.some(h=>!h.dead&&!['debris','pocket'].includes(h.type)&&!(h.type==='well'&&(h.x<player.x-90||h.x>W-40))))return false;
    const first=!kiteClock.herds++,gap=first?-1:clamp(Math.round((player.y-54)/72)+(Math.random()<.5?-2:2),1,5),ships=[];
    for(let i=0;i<7;i++)if(i!==gap)ships.push({x:-60,y:54+i*72+(gap<0?0:i===gap-1?-9:i===gap+1?9:0),hp:2,look:{type:'wing',x:0,y:0,r:10,hp:1,maxHp:1,speed:0,phase:i*1.7,cool:99,hitFlash:0,c:currentStage().accent,stageStyle:currentStage().enemyStyle}});
    stageHazards.push({type:'herd',label:'SWARM BEHIND YOU',x:-60,y:H/2,r:20,speed:0,reach:first?352:372,gap:gap<0?-1:54+gap*72,ships,warn:HERD_WARN,active:HERD_TIME,life:HERD_WARN+HERD_TIME+.5,phase:0,slipped:false,color:currentStage().accent});
    first?setStageCue('THEY STOPPED SHOOTING','THEY ARE PUSHING THE SHIP.',3.4):setStageCue('THEY ARE BEHIND YOU AGAIN','FIND THE GAP IN THE LINE.',2.8);
    return true
  }
  function updateHerd(h,dt){
    // While they come up and push, nobody fires. Once the ship is where they want it, that is over.
    if(h.active>HERD_TIME-HERD_HUSH){spawn=Math.max(spawn,.12);kiteClock.rush=6.5;for(const e of enemies)if(e.cool<90)e.cool=Math.max(e.cool,.4)}
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);return}
    stageHazardClock=Math.max(stageHazardClock,2.6);
    h.active-=dt;if(miniBoss||boss||stageApexIntro>=0)h.active=Math.min(h.active,HERD_OUT);if(h.active<=0){h.dead=h.burst=true;return}
    const age=HERD_TIME-h.active,out=smoothStep((HERD_OUT-h.active)/HERD_OUT);h.x=-60+(h.reach+60)*smoothStep(age/2.1);
    let behind=player.x<h.x-34;
    for(const ship of h.ships){
      if(ship.hp<=0)continue;const row=ship.y,side=row<H/2?-1:1;
      ship.x=h.x-Math.abs(row-H/2)*.09+4*Math.sin(h.phase*2.3+row)-out*out*430;ship.at=row+side*out*70+3*Math.sin(h.phase*3+row*.7);
      for(const shot of shots){if(shot.dead||Math.hypot(shot.x-ship.x,shot.y-ship.at)>16+shot.r)continue;ship.hp-=shot.d;ship.look.hitFlash=.12;if(shot.pierce>0)shot.pierce--;else shot.dead=true;if(ship.hp<=0){score+=25;particlesAt(ship.x,ship.at,'#ffcf8a',12,150);break}}
      ship.look.hitFlash=Math.max(0,ship.look.hitFlash-dt);
      if(!out&&Math.abs(player.y-ship.at)<48&&player.x<ship.x+32&&player.x>ship.x-30){player.x=Math.min(W-90,ship.x+32);behind=false}
    }
    if(behind&&!h.slipped&&!out){h.slipped=true;score+=150;setStageCue('YOU SLIPPED THROUGH','+150',1.8)}
  }
  // A place where time has nearly stopped. Everything in it crawls except this ship, and the clock at home races.
  const POCKET_PACE=.34;
  function addPocket(beat){
    stageHazards.push({type:'pocket',x:W+128,y:H*beat.y,r:118,speed:70,life:19,phase:0,seed:Math.floor(rand(0,900)),color:'#ffe6b0'});
  }
  function updatePocket(h,dt){
    h.x-=h.speed*dt;
    if(!kiteClock.told&&h.x<W-60&&stageIntro<=0&&zoneCaption<=0&&(!stageCue||stageCue.time<=0)){kiteClock.told=true;setStageCue('TIME HAS NEARLY STOPPED IN THERE','EVERYTHING CRAWLS EXCEPT YOU.',3.6)}
  }
  function slowTime(dt){
    const pockets=stageHazards.filter(h=>h.type==='pocket'&&!h.dead);if(!pockets.length)return;
    const tick=++kiteClock.tick,crawl=o=>{
      if(o.slowTick===tick-1&&pockets.some(h=>inPocket(h,o))){o.x=o.slowX+(o.x-o.slowX)*POCKET_PACE;o.y=o.slowY+(o.y-o.slowY)*POCKET_PACE;if(o.cool<90)o.cool+=dt*(1-POCKET_PACE)}
      o.slowX=o.x;o.slowY=o.y;o.slowTick=tick
    };
    enemies.forEach(crawl);enemyShots.forEach(crawl);for(const h of stageHazards)if(h.type==='infall')crawl(h)
  }
  const LENS_TIME=3.1,LENS_R=30;
  function lensAt(h,u){const v=(u-.78)/.78;return{x:W-54-(W-70)*u,y:h.row+(h.from-h.row)*(u<.78?v*v:-1.6*v*v)}}
  function addLens(){
    const near=[.62,.78,.94].map(u=>1.4+u*LENS_TIME);
    if(stageHazards.some(h=>!h.dead&&(['spear','strike','storm','loop','lens','fall','gust','beam','runner'].includes(h.type)||h.type==='gate'&&near.some(s=>Math.abs(h.x-h.speed*s-player.x)<150))))return false;
    const row=clamp(player.y+rand(-24,24),96,H-96),from=row<H/2?rand(H-150,H-90):rand(90,150);
    const h={type:'lens',label:wildLabels.lens,x:0,y:0,r:LENS_R,row,from,speed:0,warn:1.4,active:LENS_TIME,life:LENS_TIME+2,phase:0,color:'#ffe08a'};Object.assign(h,lensAt(h,0));stageHazards.push(h);return true
  }
  function updateLens(h,dt){
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0)sfx.impact();return}
    h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
    Object.assign(h,lensAt(h,1-h.active/LENS_TIME));
    if(!settings.reducedMotion&&Math.random()<dt*46)addParticle({x:h.x+rand(-14,18),y:h.y+rand(-14,14),vx:rand(10,90),vy:rand(-60,40),life:rand(.25,.6),c:Math.random()<.5?'#fff0b8':'#ff8a2a',s:rand(1,2.4)});
    for(const e of enemies)if(!e.dead&&e.burned!==h&&Math.hypot(e.x-h.x,e.y-h.y)<h.r+e.r*.7){e.burned=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e)}
    for(const shot of enemyShots)if(!shot.dead&&!shot.pressureLance&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r){shot.dead=true}
    for(const d of stageHazards)if(d.type==='debris'&&!d.dead&&Math.hypot(d.x-h.x,d.y-h.y)<h.r+d.r*.6){d.hp=0;d.dead=true}
    if(Math.hypot(player.x-h.x,player.y-h.y)<h.r*.86+player.r*.5)strikeStageHazard(h)
  }
  const MAST_LONG=312,MAST_FALL=1.1;
  const mastAngle=h=>h.side*(h.warn>0?.03+.05*clamp(1-h.warn/1.4,0,1):.08+(Math.PI/2-.08)*Math.pow(clamp((MAST_FALL+.55-h.active)/MAST_FALL,0,1),1.9));
  function updateMast(h,dt){
    h.x-=h.speed*dt;
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0)sfx.impact();if(!settings.reducedMotion&&Math.random()<dt*18)addParticle({x:h.x+rand(-14,14),y:H-rand(4,30),vx:rand(-30,30),vy:rand(-90,-30),life:rand(.3,.6),c:Math.random()<.5?'#ffd9a0':'#cfe9f2',s:rand(1,2.2)});return}
    const was=mastAngle(h);h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
    const angle=mastAngle(h),sin=Math.sin(angle),cos=Math.cos(angle),near=(x,y)=>{const u=clamp((x-h.x)*sin+(H-y)*cos,0,MAST_LONG);return Math.hypot(x-h.x-sin*u,y-H+cos*u)};
    if(Math.abs(was)<1.55&&Math.abs(angle)>=1.55){if(!settings.reducedMotion){shake=Math.max(shake,5);for(let i=0;i<16;i++)addParticle({x:h.x+h.side*rand(20,MAST_LONG),y:H-rand(4,16),vx:rand(-60,60),vy:rand(-110,-20),life:rand(.4,.9),c:i%2?'#dfeef4':'#7f98a8',s:rand(1.4,3.2)})}sfx.impact()}
    if(Math.abs(angle)<1.5){
      for(const e of enemies)if(!e.dead&&e.masted!==h&&near(e.x,e.y)<9+e.r*.7){e.masted=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-4);if(e.hp<=0)defeatEnemy(e)}
      if(near(player.x,player.y)<9+player.r*.55)strikeStageHazard(h)
    }
  }
  // Beacon Zero, Mission 10. The Conductor leads the swarm like an orchestra.
  // `out` is how dark it is, `hush` is how long Mara is holding the ships still.
  const conductor={due:0,knock:false,kind:'',out:0,hush:0,row:-1,level:0,wires:false,open:0,wave:-1,waveX:0,waveY:0,taught:{},track:[]};
  const CUE_ROWS=[95,H/2,H-95],CUE_HALF=84,CUE_SHOW=.56,CUE_BEAT=.84,CUE_HOT=.36,CUE_NOTES=[587,440,294];
  function trackedShip(age){const at=t-age;for(let i=conductor.track.length-1;i>=0;i--)if(conductor.track[i].t<=at)return conductor.track[i].y;return conductor.track[0]?.y??player.y}
  function updateConductor(dt){
    if(!stageZone()?.conducted||!player){conductor.out=conductor.hush=conductor.level=conductor.open=0;conductor.row=-1;conductor.wave=-1;conductor.wires=false;conductor.track.length=0;return}
    if(t<1&&stagePostEliteClock<0)conductor.taught={};
    conductor.track.push({t,y:player.y});while(conductor.track.length>2&&conductor.track[1].t<t-1.4)conductor.track.shift();
    const dark=stageHazards.find(h=>h.type==='blackout'&&!h.dead),goal=dark?blackoutLevel(dark):0;
    conductor.out+=clamp(goal-conductor.out,-dt*2.4,dt*(dark&&dark.warn>0?14:3.4));
    if(!stageHazards.some(h=>h.type==='cue'&&!h.dead))conductor.level=Math.max(0,conductor.level-dt*3);
    conductor.hush=Math.max(0,conductor.hush-dt);
    // The taps wait for a volley or a blackout to end, but they always come.
    if(conductor.knock&&(boss||miniBoss||stageApexIntro>=0||addTaps()))conductor.knock=false;
    if(conductor.wires)conductor.wires=enemies.some(e=>e.wire&&!e.dead);
    const hold=victoryDelay?.hold;
    conductor.open=clamp(conductor.open+(hold?dt/1.4:-dt),0,1);if(hold)applyMusicVolume();
    if(hold?.sent){conductor.wave+=dt;}else conductor.wave=-1
  }
  // A cue needs the field to itself, so it waits for room instead of being skipped.
  function updateConductorCall(dt){
    if(conductor.due<=0)return;conductor.due-=dt;
    if(miniBoss||boss||stageApexIntro>=0||!currentFieldBeat().hazards){conductor.due=0;return}
    stageHazardClock=Math.max(stageHazardClock,.9);const late=stagePostEliteClock>=0||t>28;
    if(conductor.kind==='cue'?addCue(late):addBlackout(late))conductor.due=0
  }
  const fieldClear=()=>!stageHazards.some(h=>!h.dead&&!(h.type==='debris'&&h.x<W*.3));
  // Three rows, called out in order, then fired in that order. The numbers stay up until each row is done.
  function addCue(late){
    if(!fieldClear())return false;
    const first=!conductor.taught.cue,count=late&&!first?4:3,order=[],now=CUE_ROWS.reduce((best,y,i)=>Math.abs(y-player.y)<Math.abs(CUE_ROWS[best]-player.y)?i:best,0);
    // It always starts with the row the ship is in, so standing still is never the answer.
    while(order.length<count){
      const row=order.length?Math.floor(rand(0,3)):now;
      if(row===order.at(-1)||order.length===count-1&&new Set([...order,row]).size<3)continue;
      order.push(row)
    }
    conductor.taught.cue=true;
    const show=.45+count*CUE_SHOW+(first?.55:.3);
    stageHazards.push({type:'cue',label:wildLabels.cue,x:W/2,y:H/2,r:20,speed:0,order,show,warn:show,life:show+count*CUE_BEAT+.7,phase:0,called:-1,fired:-1,seed:Math.floor(rand(0,900)),color:'#ff8fdc'});
    spawn=Math.max(spawn,.6);
    if(first)setStageCue('THE CONDUCTOR RAISES A HAND','THE ROWS WILL FIRE IN THE ORDER SHE CALLS THEM.',3.6);
    return true
  }
  const cueAt=(h,i)=>h.show+i*CUE_BEAT;
  function updateCue(h,dt){
    h.warn=Math.max(0,h.warn-dt);if(h.warn>.6)spawn=Math.max(spawn,.35);
    const called=Math.min(h.order.length-1,Math.floor((h.phase-.45)/CUE_SHOW));
    if(called>h.called){h.called=called;const note=CUE_NOTES[h.order[called]];sfx.voice(note,note,.3,'triangle',.05);sfx.voice(note*2,note*2,.2,'sine',.018)}
    conductor.row=-1;
    for(let i=0;i<h.order.length;i++){
      const age=h.phase-cueAt(h,i);
      if(age>=-.42&&age<CUE_HOT){conductor.row=h.order[i];conductor.level=age<0?.35+.5*(1+age/.42):1}
      if(age<0||age>=CUE_HOT)continue;
      if(h.fired<i){h.fired=i;h.hit=false;const note=CUE_NOTES[h.order[i]];sfx.harmonicBurst(note,note*.5,.24,.05);sfx.noise(.16,.03,2100,'bandpass');if(!settings.reducedMotion)shake=Math.max(shake,2.4)}
      if(age<.05)continue;
      const y=CUE_ROWS[h.order[i]];
      if(Math.abs(player.y-y)<CUE_HALF-6)strikeStageHazard(h);
      // It does not care who else is in the row.
      for(const e of enemies)if(!e.dead&&e.cued!==h&&Math.abs(e.y-y)<CUE_HALF-8&&e.x<W-40){e.cued=h;e.hitFlash=.14;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e)}
    }
    if(h.phase>=cueAt(h,h.order.length-1)+CUE_HOT+.3)h.dead=true
  }
  function drawCue(h){
    const plain=settings.clearCombat,still=settings.reducedMotion,count=h.order.length,arrive=smoothStep(h.phase/.3),leave=1-smoothStep((h.phase-cueAt(h,count-1)-CUE_HOT)/.3);
    ctx.save();ctx.textAlign='center';ctx.lineCap='round';ctx.lineJoin='round';
    // The rows, with the numbers they will fire in.
    CUE_ROWS.forEach((y,row)=>{
      const mine=h.order.map((r,i)=>r===row?i:-1).filter(i=>i>=0&&i<=h.called),left=mine.filter(i=>h.phase<cueAt(h,i)+CUE_HOT);if(!left.length)return;
      const next=left[0],age=h.phase-cueAt(h,next),soon=clamp(1+age/.5,0,1),hot=age>=0,top=y-CUE_HALF,called=h.phase-.45-next*CUE_SHOW,fresh=h.phase<h.show?clamp(1-called/.5,0,1):0;
      ctx.globalAlpha=arrive*leave*(hot?.2:.1+.16*soon+.18*fresh);ctx.fillStyle=soon>.05||hot?'#ff9a4a':'#ff8fdc';ctx.fillRect(0,top,W,CUE_HALF*2);
      ctx.globalAlpha=arrive*leave*(.42+.5*Math.max(soon,fresh));ctx.strokeStyle='#1a0616';ctx.lineWidth=5;const edge=()=>{ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(0,y+side*CUE_HALF);ctx.lineTo(W,y+side*CUE_HALF)}ctx.stroke()};edge();
      ctx.strokeStyle=soon>.05?'#ffc27a':'#ffb8ea';ctx.lineWidth=2;ctx.setLineDash(hot?[]:[14,12]);edge();ctx.setLineDash([]);
      if(hot)return;
      left.forEach((i,k)=>{
        const x=W*.5+(k-(left.length-1)/2)*84,ready=i===next?soon:0,size=30+10*Math.max(ready,i===h.called?fresh:0);
        ctx.globalAlpha=arrive*leave;ctx.font=`800 ${size}px Oxanium, sans-serif`;ctx.lineWidth=7;ctx.strokeStyle='#1a0616';ctx.strokeText(String(i+1),x,y+size*.36);ctx.fillStyle=ready>.05?'#ffe0b0':'#ffe6f7';ctx.fillText(String(i+1),x,y+size*.36)
      })
    });
    // The volley: every ship in that row at once.
    for(let i=0;i<count;i++){
      const age=h.phase-cueAt(h,i);if(age<0||age>CUE_HOT+.12)continue;
      const y=CUE_ROWS[h.order[i]],front=W+60-(W+200)*smoothStep(age/.12),fade=1-smoothStep((age-.2)/(CUE_HOT-.08));
      const glow=ctx.createLinearGradient(0,y-CUE_HALF,0,y+CUE_HALF);for(const [at,a] of [[0,'10'],[.5,'90'],[1,'10']])glow.addColorStop(at,'#ff5fc4'+a);
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(plain||still?.4:.8)*fade;ctx.fillStyle=glow;ctx.fillRect(Math.max(0,front),y-CUE_HALF,W,CUE_HALF*2);ctx.globalCompositeOperation='source-over';
      for(let k=0;k<9;k++){const row=y+(k-4)*18+((k*37+h.seed)%7-3),from=Math.max(0,front+((k*53+h.seed)%90));if(from>W)continue;for(const [wide,color,a] of [[7,'#ff4fbd',.45],[2.4,'#fff3fb',1]]){ctx.globalAlpha=a*fade;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(from,row);ctx.lineTo(W+10,row);ctx.stroke()}}
    }
    // Her baton. It draws the same path twice: once to say it, once to mean it.
    const beats=h.phase<h.show?(h.phase-.45)/CUE_SHOW:(h.phase-h.show)/CUE_BEAT,at=clamp(beats,0,count-1),n=Math.floor(at),part=smoothStep((at-n-.5)/.5),rowY=i=>CUE_ROWS[h.order[clamp(i,0,count-1)]],by=rowY(n)+(rowY(n+1)-rowY(n))*part,bow=still?0:46*Math.sin(part*Math.PI),bx=W-64-bow,strike=still?0:Math.max(0,1-Math.abs(at-n)*3.2);
    ctx.globalAlpha=arrive*leave;
    for(const [wide,color] of [[9,'#1a0616'],[4,'#ff8fdc'],[1.6,'#ffffff']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(W+30,by-58+strike*18);ctx.quadraticCurveTo(W-10,by-34,bx,by);ctx.stroke()}
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=arrive*leave*(.35+.5*strike);ctx.strokeStyle='#ffc4ee';ctx.lineWidth=2;ctx.beginPath();ctx.arc(bx,by,12+26*(1-strike),0,Math.PI*2);ctx.stroke();
    ctx.restore()
  }
  // The lights fail. What was hanging there asleep only comes closer where nobody is looking.
  const BLACKOUT_WARN=1.15,BLACKOUT_TIME=5.4;
  function blackoutLevel(h){
    if(h.warn>0){const u=BLACKOUT_WARN-h.warn;return settings.reducedMotion?u/BLACKOUT_WARN*.6:u>.12&&u<.26?.7:u>.52&&u<.74?.85:u>.98?.9:.08}
    return h.active>.5?1:0
  }
  function addBlackout(late){
    if(!fieldClear()||enemies.some(e=>e.dread&&!e.dead))return false;
    const first=!conductor.taught.dark;conductor.taught.dark=true;
    stageHazards.push({type:'blackout',label:wildLabels.blackout,x:W/2,y:H/2,r:20,speed:0,warn:BLACKOUT_WARN,active:BLACKOUT_TIME,count:late?6:4,life:BLACKOUT_WARN+BLACKOUT_TIME+.2,phase:0,seed:Math.floor(rand(0,900)),color:'#b9a6ff'});
    sfx.voice(150,60,.5,'triangle',.05);
    if(first)setStageCue('THE LIGHTS ARE GOING OUT','THEY STOP WHEN YOUR HEADLIGHTS ARE ON THEM.',3.8);
    return true
  }
  function updateBlackout(h,dt){
    if(h.active>2.6)spawn=Math.max(spawn,.5);
    if(h.warn>0){
      h.warn=Math.max(0,h.warn-dt);
      if(h.warn===0){
        sfx.voice(90,42,.7,'sine',.07);
        const rows=[0,1,2,3,4,5].map(i=>78+i*77);for(let i=5;i>0;i--){const j=Math.floor(rand(0,i+1));[rows[i],rows[j]]=[rows[j],rows[i]]}
        for(let i=0;i<h.count;i++)zoneEnemy('wing',W+30+(i%3)*46+Math.floor(i/3)*150,rows[i],{speed:0,dread:{pace:0,seen:0}})
      }
      return
    }
    h.active-=dt;
    if(h.active<=0){h.dead=true;for(const e of enemies)if(e.dread){e.dread.over=true}}
  }
  function updateDread(e,dt){
    const d=e.dread,beam=headlightBeam(),seen=!d.over&&beam&&e.x<W-6?biomes.lit(beam,e.x,e.y):0;
    // Lit, it holds perfectly still. In the dark it comes straight on.
    d.seen=clamp(d.seen+(seen>.4?dt*9:-dt*5),0,1);
    d.pace+=((d.over?150:d.seen>.35?0:205*sectorThreat().movementScale)-d.pace)*Math.min(1,dt*(d.seen>.35?16:5));
    e.x-=d.pace*dt;
    if(!d.over&&e.x>player.x+70)e.y=clamp(e.y+clamp(player.y-e.y,-1,1)*66*Math.min(1,d.pace/205)*dt,52,H-52)
  }
  // Two taps from inside. For as long as she can manage it, nothing in the sky moves.
  const TAPS_HOLD=2.7;
  function addTaps(){
    if(stageHazards.some(h=>!h.dead&&['taps','cue','blackout'].includes(h.type)))return false;
    stageHazards.push({type:'taps',x:W*.72,y:H*.42,r:0,speed:0,warn:0,active:3.4,life:3.6,phase:0,taps:0,seed:1,color:'#ffc27a'});return true
  }
  function updateTaps(h,dt){
    for(const [i,at] of [[0,.05],[1,.5]])if(h.taps<=i&&h.phase>=at){h.taps=i+1;sfx.voice(196,120,.1,'sine',.11);sfx.voice(392,300,.05,'triangle',.05);sfx.noise(.04,.05,900,'lowpass')}
    if(h.taps===2&&!h.held){h.held=true;conductor.hush=TAPS_HOLD;spawn=Math.max(spawn,TAPS_HOLD);stageHazardClock=Math.max(stageHazardClock,TAPS_HOLD+1);if(!conductor.taught.taps){conductor.taught.taps=true;setStageCue('TWO TAPS, FROM INSIDE','SOMEBODY IS HOLDING THEM STILL.',3.4)}}
    if(h.phase>=3.4)h.dead=true
  }
  function drawTaps(h){
    const still=settings.reducedMotion;ctx.save();ctx.globalCompositeOperation='lighter';
    for(const at of [.05,.5])for(let k=0;k<2;k++){
      const u=(h.phase-at-k*.12)/1.15;if(u<=0||u>=1)continue;
      const r=still?150+k*40:30+780*Math.pow(u,.8);ctx.globalAlpha=(1-u)*(settings.clearCombat?.35:.7)*(k?.5:1);ctx.strokeStyle=k?'#ff9a4a':'#ffe2b4';ctx.lineWidth=k?9:3.4;ctx.beginPath();ctx.arc(h.x,h.y,r,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  // Held things keep their place and their timers. They can still be shot, and still be flown into.
  const heldStill=o=>conductor.hush>0&&o.x<W+10;
  function drawWires(){
    ctx.save();ctx.lineCap='round';
    for(const e of enemies){
      if(!e.wire||e.dead||e.x>W+40)continue;
      const sway=settings.reducedMotion?0:3*Math.sin(t*2.1+e.x*.02);
      for(const [wide,color,a] of [[3.4,'#1a0616',.6],[1.2,'#ffb8ea',.9]]){ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(e.x+side*3,-6);ctx.quadraticCurveTo(e.x+side*5+sway,e.y*.5,e.x+side*8,e.y-e.r*.6)}ctx.stroke()}
    }
    ctx.restore()
  }
  // One curved length of the beacon's ring, snapped at both ends.
  function drawArcPiece(h){
    const r=h.r,still=settings.reducedMotion,spark=still?.6:.5+.5*Math.sin(h.phase*9+h.seed);
    ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.rot);ctx.translate(0,r*1.25);ctx.lineCap='butt';
    const arc=(radius,wide,color,from=-2.35,to=-.79)=>{ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.arc(0,0,radius,from,to);ctx.stroke()};
    arc(r*1.5,r*.98,'#0a0616',-2.4,-.74);arc(r*1.5,r*.8,'#39305c');arc(r*1.8,3,'#e2d6ff');arc(r*1.17,2.4,'#7565a8');arc(r*1.5,r*.2,'#17112e');
    ctx.fillStyle='#8f7fc4';for(let i=0;i<6;i++){const a=-2.24+i*.268;ctx.save();ctx.rotate(a);ctx.fillRect(r*1.22,-1.6,r*.56,3.2);ctx.restore()}
    ctx.globalAlpha=.55+.45*spark;for(const a of [-2.35,-.79]){ctx.save();ctx.rotate(a);ctx.fillStyle='#ffd0f2';ctx.fillRect(r*1.32,-2.2,r*.34,4.4);ctx.restore()}
    ctx.restore()
  }
  // The last moment waits for the player. Nothing on the field moves and nothing hurries them.
  const SIGNAL_CALM=1.7;let signalButton=null;
  function holdForSignal(delay){
    const seconds=SIGNAL_CALM+delay;
    victoryDelay.time=seconds;if(victoryDelay.collapse)victoryDelay.collapse.seconds=seconds;
    victoryDelay.signal={x:player.x,y:player.y,duration:delay};
    victoryDelay.hold={waited:0,armed:false,sent:false}
  }
  function updateSignalHold(dt){
    const hold=victoryDelay?.hold;if(!hold||hold.sent)return;
    if(!hold.still){hold.still=true;enemies.length=enemyShots.length=stageHazards.length=0;pickups.length=0}
    if(victoryDelay.time-dt>victoryDelay.signal.duration)return;
    // Whatever was being held down in the fight has to be let go first.
    victoryDelay.time=victoryDelay.signal.duration+dt;hold.waited+=dt;
    if(!hold.armed&&hold.waited>.5&&!keyHeld('fire')&&!mouse.firing&&!padFrame.fire)hold.armed=true;
    showSignalButton()
  }
  function sendSignal(){
    const hold=victoryDelay?.hold;if(state!=='playing'||!hold||!hold.armed||hold.sent)return false;
    hold.sent=true;victoryDelay.signal.x=player.x;victoryDelay.signal.y=player.y;conductor.wave=0;conductor.waveX=player.x;conductor.waveY=player.y;
    showSignalButton();clearInput();sfx.launch();canvas.focus?.({preventScroll:true});return true
  }
  // After some bosses the sky stays quiet until everybody has said what they have to say.
  // The win is already saved. Holding fire ends it early.
  const TALK_HOLD=.7;
  function openTalk(){if(victoryDelay&&!storyLevel&&radioCalls()?.some(call=>call.on==='after'))victoryDelay.talk={age:0,open:false,done:false,held:0,free:false,hush:1}}
  function updateTalk(dt){
    const v=victoryDelay,talk=v?.talk;if(!talk)return;
    if(talk.done){if(talk.hush<1){talk.hush=Math.min(1,talk.hush+dt*1.2);applyMusicVolume()}return}
    if(!talk.open){talk.open=true;enemyShots.length=0;for(const e of enemies)if(!e.dead)particlesAt(e.x,e.y,e.c,10,120);enemies.length=0;stageHazards=stageHazards.filter(h=>h.type==='dish')}
    talk.age+=dt;player.inv=Math.max(player.inv,.4);
    const fire=keyHeld('fire')||mouse.firing||padFrame.fire;if(!fire)talk.free=true;
    talk.held=talk.free&&fire&&talk.age>.6?talk.held+dt:0;
    const calls=radioCalls().filter(call=>call.on==='after'),said=calls.every(call=>radio.sent.has(call.voice))&&!radio.current&&!radio.queue.length;
    const falling=!!stageZone()?.clock&&!radio.spoken.has('M.89'),want=falling?.14:.6;
    if(Math.abs(want-talk.hush)>.004){talk.hush+=clamp(want-talk.hush,-dt*.7,dt*.5);applyMusicVolume()}
    if(talk.held>=TALK_HOLD||said||talk.age>90){talk.done=true;return}
    if(v.time-dt<.6){v.time=.6+dt;if(v.collapse)v.collapse.seconds+=dt}
  }
  function drawTalkSkip(){
    const talk=victoryDelay?.talk;if(!talk?.open||talk.done||talk.age<2.2)return;
    const x=W-206,y=H-50,k=clamp(talk.held/TALK_HOLD,0,1);
    ctx.save();ctx.globalAlpha=clamp((talk.age-2.2)*2,0,1)*(k?1:.72);ctx.fillStyle='#02050dc4';ctx.fillRect(x,y-13,182,22);
    ctx.fillStyle=currentStage().accent;ctx.fillRect(x,y+7,182*k,2);
    ctx.fillStyle='#dcefff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 10px Oxanium, sans-serif';ctx.letterSpacing='1px';ctx.fillText('HOLD FIRE TO CONTINUE',x+91,y-2);ctx.restore()
  }
  function showSignalButton(){
    const hold=victoryDelay?.hold,on=state==='playing'&&!!hold&&hold.armed&&!hold.sent;
    if(!on&&!signalButton)return;
    if(!signalButton){
      signalButton=document.createElement('button');signalButton.type='button';signalButton.id='send-signal';signalButton.textContent='SEND THE SIGNAL';
      signalButton.onclick=()=>sendSignal();($('#hud').parentNode||document.body).appendChild(signalButton)
    }
    if(signalButton.hidden===!on&&signalButton.placed)return;
    signalButton.placed=true;signalButton.hidden=!on;if(on)signalButton.focus?.({preventScroll:true})
  }
  // The relay heard this ship go by. It plays the last moments back, guns and all.
  const ECHO_TIME=6.4,ECHO_LAG=1.5;
  function addEcho(late){
    if(stageHazards.some(h=>!h.dead&&['strike','beam','gust','fall','spear'].includes(h.type)))return false;
    stageHazards.push({type:'echo',label:wildLabels.echo,x:W+46,y:player.y,home:W-112,r:23,speed:0,warn:1.35,active:ECHO_TIME,fire:.35,every:late?.46:.55,hp:late?12:9,life:9,phase:0,jolt:0,color:'#d3a6ff'});
    if(!relay.heard){relay.heard=true;setStageCue('THAT IS YOU','THE DISHES ARE PLAYING BACK THE WAY YOU FLEW.',3.6)}
    return true
  }
  function updateEcho(h,dt){
    h.x+=(h.home-h.x)*Math.min(1,dt*3.2);h.y+=(trackedRow(ECHO_LAG)-h.y)*Math.min(1,dt*9);h.jolt=Math.max(0,h.jolt-dt);
    if(miniBoss||boss||stageApexIntro>=0||!currentFieldBeat().hazards){h.warn=0;h.active=Math.min(h.active,.45)}
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);return}
    h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
    for(const shot of shots){if(h.hp<=0)break;if(shot.dead||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;h.hp-=shot.d;h.jolt=.14;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,'#ead2ff',3,80)}
    if(h.hp<=0){h.dead=h.burst=true;score+=150;particlesAt(h.x,h.y,'#e2c4ff',26,210);sfx.enemyBreak();return}
    h.fire-=dt;if(h.fire>0||h.active<.5||player.x>h.x-200)return;
    h.fire=h.every;enemyShots.push({x:h.x-34,y:h.y,vx:-235*sectorThreat().projectileScale,vy:0,r:5,damage:hostileDamage(),echo:true});sfx.enemyShot()
  }
  // People hang in the flight lane too. Nothing can hurt them, but gunfire wakes them.
  function addSleepers(beat){
    const group={count:beat.count,woken:0,left:beat.count};
    for(let i=0;i<beat.count;i++)stageHazards.push({type:'sleeper',group,x:W+60+i*210,y:H*beat.rows[i%beat.rows.length],r:34,speed:124,life:20,phase:i*1.9,way:i%2?-1:1,grown:i%3===2?.78:1,stir:0,woken:false,color:'#ffd27a'});
    setStageCue('PEOPLE IN THE PODS','HOLD YOUR FIRE NEAR THEM. LET THEM SLEEP.',3.4)
  }
  function updateSleeper(h,dt){
    h.x-=h.speed*dt;h.stir=Math.max(0,h.stir-dt);h.sway=settings.reducedMotion?0:Math.sin(h.phase*.9)*7;const x=h.x+h.sway;
    const inside=b=>Math.hypot((b.x-x)/(26+(b.r||3)),(b.y-h.y)/(42+(b.r||3)))<1;
    // Homing missiles steer past them; nobody can hold those back.
    for(const shot of shots)if(!shot.dead&&!shot.homingPlayer&&inside(shot)){shot.dead=true;particlesAt(shot.x,shot.y,'#ffe3a0',4,70);if(!h.stir)sfx.impact();h.stir=1.1;if(!h.woken){h.woken=true;h.group.woken++}}
    for(const shot of enemyShots)if(!shot.dead&&!(shot.warn>0)&&inside(shot)){shot.dead=true;particlesAt(shot.x,shot.y,'#ffe3a0',3,60)}
    if(h.x<-70){
      h.dead=h.burst=true;
      if(--h.group.left===0&&!h.group.woken){const bonus=h.group.paid=150*h.group.count;score+=bonus;setStageCue('ALL STILL ASLEEP','+'+bonus+'  NOBODY WOKE.',2.6)}
    }
  }
  function spearGrowth(h){
    if(h.warn>0)return 0;
    const age=1.5-h.active;return clamp(age/.2,0,1)*clamp(h.active/.38,0,1)
  }
  function updateWildHazard(h,dt){
    h.x-=h.speed*dt;
    if(h.type==='alarm'){
      if(h.wait<=0)return;h.wait-=dt;if(h.wait>0)return;
      for(let i=0;i<h.count;i++)stageHazards.push({type:'cell',label:'CELLS',x:W+32+i*58,y:86+((i*3+1)%h.count)/(h.count-1||1)*(H-172),r:16,speed:104,vy:0,hp:1,life:13,phase:i*1.3,seed:i,color:'#fff3dc'});
      return
    }
    if(h.type==='cell'){
      // They only lean toward the ship. Once they are past it, they are gone.
      const want=h.x>player.x+24?clamp((player.y+((h.seed*2)%5-2)*44-h.y)*1.5,-66,66):0;h.vy+=(want-h.vy)*Math.min(1,dt*2.2);h.y=clamp(h.y+h.vy*dt,56,H-30);
      for(const shot of shots){if(shot.dead||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;h.hp-=Math.max(1,shot.d);if(shot.pierce>0)shot.pierce--;else shot.dead=true;break}
      if(h.hp>0&&player.pod.owned&&hit(player.pod,h))h.hp=0;
      if(h.hp<=0){h.dead=h.burst=true;score+=20;particlesAt(h.x,h.y,h.color,10,130);return}
      if(Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r*.8){h.hp=0;strikeStageHazard(h);h.dead=true}
      return
    }
    if(h.type==='claw'){
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0){sfx.impact();if(!settings.reducedMotion)shake=Math.max(shake,3)}return}
      h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
      const tip=clawTip(h);
      for(const e of enemies)if(!e.dead&&e.clawed!==h&&e.x<W+20&&e.x+e.r*.4>tip&&Math.abs(e.y-h.y)<clawHalf(h,e.x)+e.r*.6){e.clawed=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e)}
      for(const d of stageHazards)if(d.type==='debris'&&!d.dead&&d.x+d.r*.4>tip&&d.x<W+10&&Math.abs(d.y-h.y)<clawHalf(h,d.x)+d.r*.6)d.hp=0,d.dead=true;
      if(player.x+player.r*.6>tip&&Math.abs(player.y-h.y)<clawHalf(h,player.x)+player.r*.55)strikeStageHazard(h);
      return
    }
    if(h.type==='tide'){
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(!settings.reducedMotion&&Math.random()<dt*22)addParticle({x:rand(20,W-20),y:H-rand(8,20),vx:rand(-6,6),vy:rand(-90,-40),life:rand(.3,.7),c:h.color,s:rand(1,2.4)});return}
      h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
      const top=tideTop(h);
      for(const e of enemies)if(!e.dead&&!e.lurk&&e.x<W&&e.x>0&&e.y>top+e.r*.3){e.hitFlash=.08;e.hp=Math.max(0,e.hp-4*dt);if(e.hp<=0)defeatEnemy(e)}
      if(player.y+player.r*.55>top+4)strikeStageHazard(h);
      return
    }
    if(h.type==='saw'){
      h.spin+=dt*(settings.reducedMotion?3:16);
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);placeSaw(h);return}
      h.active-=dt;placeSaw(h);if(h.active<=0){h.dead=h.burst=true;return}
      for(const shot of shots){if(shot.dead||Math.hypot(shot.x-h.bx,shot.y-h.by)>h.r+shot.r)continue;h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,'#ffe3a0',3,90)}
      if(h.hp<=0){h.dead=h.burst=true;score+=40;particlesAt(h.bx,h.by,h.color,16,190);return}
      if(Math.hypot(player.x-h.bx,player.y-h.by)<player.r+h.r*.86)strikeStageHazard(h);
      return
    }
    if(h.type==='strike'){
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.warn===0){if(!settings.reducedMotion&&h.variant!=='tower')shake=Math.max(shake,3);sfx.impact();for(const e of enemies)if(!e.dead&&Math.abs(e.x-h.x)<h.width/2+e.r){e.hitFlash=.12;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e)}}return}
      h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
      if(h.active>.1&&Math.abs(player.x-h.x)<h.width*.5+player.r*.5)strikeStageHazard(h);
      return
    }
    if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(h.type==='fall'&&!settings.reducedMotion&&Math.random()<dt*16)addParticle({x:h.x+rand(-h.r*.7,h.r*.7),y:rand(12,26),vx:rand(-6,2),vy:rand(60,150),life:rand(.4,.8),c:h.variant==='rock'?'#a89a88':h.color,s:rand(1,2.2)});return}
    if(h.type==='gust'){
      h.active-=dt;if(h.active<=0){h.dead=h.burst=true;return}
      if(h.flow){
        const pull=h.push*breathForce(h);player.x=clamp(player.x+pull*dt,35,W-90);
        for(const e of enemies)if(e.type==='wing'&&!e.serpent&&!e.shoal&&!e.lurk&&!e.combatRole)e.x+=pull*.4*dt;
        for(const d of stageHazards)if(d.type==='debris'||d.type==='cell')d.x+=pull*.5*dt;
        return
      }
      const force=h.push*clamp((2.1-h.active)/.35,0,1)*clamp(h.active/.4,0,1);
      player.y=clamp(player.y+force*dt,45,H-45);
      for(const e of enemies)if(e.type==='wing'&&!e.serpent&&!e.shoal&&!e.lurk&&!e.combatRole)e.y=clamp(e.y+force*.5*dt,52,H-52);
      return
    }
    if(h.type==='spear'){
      h.active-=dt;h.grow=spearGrowth(h);if(h.active<=0){h.dead=h.burst=true;return}
      const reach=h.reach*h.grow,along=h.top?player.y:H-player.y,rest=reach-along;
      if(rest>-player.r*.5&&reach>30){
        const half=h.width*.5*clamp((rest+5)/(h.width*1.1),0,1),middle=h.x+h.lean*clamp(along/h.reach,0,1);
        if(Math.abs(player.x-middle)<half+player.r*.62)strikeStageHazard(h)
      }
      return
    }
    if(h.type==='runner'){
      h.x-=h.run*dt;
      if(!settings.reducedMotion&&Math.random()<dt*34)addParticle({x:h.x+rand(8,26),y:h.y+rand(-4,16),vx:rand(20,90),vy:rand(20,110),life:rand(.25,.6),c:Math.random()<.5?'#ffd06a':'#ff7a22',s:rand(1,2.4)});
      for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r){shot.dead=true;particlesAt(shot.x,shot.y,'#ffd9a0',3,80)}
      for(const e of enemies)if(!e.dead&&e.x<W+10&&Math.hypot(e.x-h.x,e.y-h.y)<e.r+h.r*.8){e.hitFlash=.12;e.hp=Math.max(0,e.hp-3*dt*60);if(e.hp<=0)defeatEnemy(e)}
      if(Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r*.88)strikeStageHazard(h);
      if(h.x<-70)h.dead=h.burst=true;
      return
    }
    // Loose rock obeys gravity, not sides: it hurts whatever is under it.
    // Under water it only sinks.
    if(h.variant==='key')h.x+=Math.cos(h.phase*2.7)*44*dt;
    h.vy=h.water?Math.min(h.variant==='key'?150:196,h.vy+260*dt):Math.min(560,h.vy+(h.variant==='crystal'||h.variant==='icicle'?760:600)*dt);h.y+=h.vy*dt;h.rot+=h.vr*dt;
    for(const shot of shots){if(h.hp<=0)break;if(shot.dead||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,h.color,4,85)}
    if(h.hp>0&&player.pod.owned&&hit(player.pod,h))h.hp=0;
    if(h.hp>0)for(const e of enemies){
      if(e.dead||e.x>W+10||Math.hypot(e.x-h.x,e.y-h.y)>e.r+h.r*.8)continue;
      e.hitFlash=.12;e.hp=Math.max(0,e.hp-3);if(e.hp<=0)defeatEnemy(e);h.hp=0;break
    }
    if(h.hp>0&&Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r*.85){h.hp=0;strikeStageHazard(h)}
    if(h.hp<=0)h.dead=true;
    else if(h.y>H-22){
      h.dead=h.burst=true;particlesAt(h.x,H-20,h.variant==='rock'?'#8f8578':h.color,8,120);
      if(!settings.reducedMotion)shake=Math.max(shake,1.6)
    }
  }
  function stageLineDistance(px,py,h){const dx=Math.cos(h.angle),dy=Math.sin(h.angle);return Math.abs((px-h.x)*dy-(py-h.y)*dx)}
  const breathForce=h=>h.warn>0?0:Math.sin((BREATH_TIME-h.active)/BREATH_TIME*Math.PI*(h.flow==='pull'?1:2))*(h.flow==='pull'?.62:1);
  function strikeStageHazard(h){if(h.hit||player.inv>0||state!=='playing')return;h.hit=true;damage(1,{kind:'hazard',hazardType:h.type,variant:h.variant,mine:!!h.mine});particlesAt(player.x,player.y,h.color,13,170);shake=Math.max(shake,8)}
  function bellBuoyArmed(h){return h.phase+1e-9>=bellArmTime&&h.phase+1e-9<bellArmTime+bellArmedTime}
  const bellBuoyTips=[[-15,-10],[15,-10],[0,14]];
  function bellPulseRadius(age){
    const travel=clamp((age-bellPulseStart)/bellPulseTime,0,1);
    return 18+(bellPulseReach-18)*travel
  }
  function hitBellBuoy(h){
    if(h.dead||h.life<=0)return;
    for(const shot of shots){
      if(shot.dead||!sweptHit(shot,h))continue;
      h.hp-=shot.d;
      if(shot.pierce>0)shot.pierce--;else shot.dead=true;
      particlesAt(h.x,h.y,h.color,4,85);
      if(h.hp<=0)break
    }
    if(h.hp<=0||(player.pod.owned&&hit(player.pod,h))){
      h.dead=h.burst=true;score+=15;particlesAt(h.x,h.y,h.color,10,120);sfx.impact();return
    }
  }
  function resolveBellBuoyContact(h,dt){
    if(h.dead||!bellBuoyArmed(h))return;
    const previous=h.phase-dt;
    if(previous<bellPulseStart&&h.phase>=bellPulseStart)sfx.bellBuoyPulse();
    if(player.inv>0)return;
    const distance=Math.hypot(player.x-h.x,player.y-h.y);
    if(distance<player.r+9||bellBuoyTips.some(([dx,dy])=>sweptLineHit(h.x,h.y,h.x+dx,h.y+dy,2,player))){
      h.dead=h.burst=true;strikeStageHazard(h);return
    }
    if(h.pulseHit||h.phase<bellPulseStart||previous>=bellPulseStart+bellPulseTime)return;
    const margin=player.r+2;
    if(distance+margin>=bellPulseRadius(previous)&&distance-margin<=bellPulseRadius(h.phase)){
      h.pulseHit=true;strikeStageHazard(h)
    }
  }
  // ---- Kite Station -------------------------------------------------------
  // Home, the radio room, the shelter, then the watch over Mara's cable.
  // The five panes of the greenhouse are the level's own hull.
  const TRACE_NEED=106,PANE_X=i=>kitePack.GLASS.x+(i+.5)*kitePack.GLASS.step,PANE_Y=450;
  // Two coordinated defenses. Keep actors in the normal target list so the
  // pod, beam, homing weapons and swept shots all see the same hulls.
  const pairSheet=loadBossAsset('assets/bosses/story-pairs-v311.webp',true);
  function startPairLab(id){
    startStoryLab(false,id==='kite'?kitePack.TIME.watch+2:tetherPack.TIME.seat,id);
    const s=storyLevel;
    if(id==='kite'){s.phase='watch';s.trace=.84}else tetherStep('free2');
    startPair(s);s.duel.lab=true
  }
  function startPair(s){
    const glass=s.stage.story==='kite';
    pairSheet.preload();
    for(const e of enemies)if(!e.dead)diagnostics.finishTarget?.(e,'escaped');
    enemies.length=0;enemyShots.length=0;stageHazards=[];stageCue=null;
    if(glass){s.pulls=[];s.risk.fill(0)}else{s.open=false;s.waves=[]}
    function spawnMember(role,title,slot,hp,r,c){
      return zoneEnemy(role==='main'?'turret':'drone',W+120,H/2,{
        pairRole:role,title,slot,hp,max:hp,maxHp:hp,r,c,speed:0,pose:0,open:false,hitFlash:0
      })
    }
    s.duel={glass,left:36,time:0,phase:1,rest:2.1,stun:0,lock:null,round:0,
      main:spawnMember('main',glass?'GLASSWING':'LODESTAR',glass?0:2,glass?205:230,72,glass?'#7defff':'#ff885d'),
      mini:spawnMember('mini',glass?'SPOOL':'COIL',glass?1:3,glass?40:46,36,glass?'#ffcf71':'#ff92d8')}
  }
  function pairMultiplier(e){
    const d=storyLevel?.duel;
    if(!d||e===d.mini)return 1;
    if(d.stun>0)return 2;
    const shield=d.glass&&!d.mini.dead;
    return (shield?.25:1)*(e.open?1.65:1)
  }
  function breakPairMember(e){
    const d=storyLevel?.duel;
    diagnostics.finishTarget?.(e,'killed');e.dead=true;kills++;
    const mini=e.pairRole==='mini';
    score+=mini?500:1500;addDose(mini?12:22);
    particlesAt(e.x,e.y,e.c,mini?24:48,230,true);sfx.impact();
    if(!d)return;
    enemyShots.length=0;d.lock=null;
    if(mini){
      d.stun=2.4;d.rest=1.25;d.main.open=true;d.main.pose=12;
      particlesAt(d.main.x,d.main.y,e.c,16,130,true)
    }
  }
  function finishPair(s){
    const d=s.duel;
    for(const e of [d.main,d.mini])if(!e.dead){diagnostics.finishTarget?.(e,'escaped');e.dead=true}
    enemies=enemies.filter(e=>!e.pairRole);enemyShots.length=0;
    s.duelDone=true;s.duel=null;
    if(d.glass)s.trace=1;
    if(d.lab){
      storyLevel=null;
      openBossLab(d.main.title+(d.main.hp<=0?' DEFEATED':d.left<=0?' DRIVEN OFF':' TEST ENDED'))
    }
  }
  function pairHint(d){
    if(d.stun>0)return 'LINK BROKEN · EXPOSED ×2';
    if(!d.mini.dead)return d.mini.title+' '+Math.ceil(d.mini.hp)+' HP · '+(d.glass?'BREAK SHIELD':'STOP THE PULL');
    return d.main.open?'CORE EXPOSED · FIRE':d.lock?'DODGE THE MARKED LANES':'DEFEAT OR SURVIVE'
  }
  function updatePair(s,dt){
    const d=s.duel,{main:m,mini:b,glass}=d;
    if(m.hp<=0&&!m.dead)defeatEnemy(m);
    if(b.hp<=0&&!b.dead)defeatEnemy(b);
    d.time+=dt;d.left=Math.max(0,36-d.time);
    if(m.dead||d.left<=0){finishPair(s);return}
    if(glass)s.trace=.84+.16*d.time/36;
    const age=d.time,entry=1-smoothStep(Math.min(1,age/1.25));
    d.phase=m.hp<=m.maxHp*.5||age>=20?2:1;
    const fast=d.phase===2;
    // The shooter braces during a lock. Its volley uses precisely the rays
    // shown in the sight, even when the player doubles back.
    if(!d.lock){
      d.travel=(d.travel||0)+dt*(d.stun>0?.2:1);
      const a=d.travel;
      m.x=W*.805+Math.sin(a*.84)*29+340*entry;
      m.y=H*.5+Math.sin(a*(glass?.76:.92))*119;
      b.x=W*.575+Math.cos(a*1.28)*44+520*entry;
      b.y=H*.5+Math.sin(a*1.15+Math.PI)*155
    }
    b.pose=(age*13)%24;
    if(d.stun>0){d.stun=Math.max(0,d.stun-dt);return}
    if(!d.lock){
      d.rest-=dt;
      m.open=d.round>0&&d.rest>.58;
      m.pose=d.round===0?0:12+12*clamp(1-d.rest/1.05,0,1);
      if(d.rest>0)return;
      const x=player.x,y=player.y,aim=Math.atan2(y-m.y,x-m.x);
      const lanes=glass?(fast?[-3,-2,-1,0,1,2,3]:[-2,-1,0,1,2]):(fast?[-2,-1,0,1,2]:[-1,0,1]);
      d.lock={x,y,age:0,delay:glass?1.05:1.25,angles:lanes.map(i=>aim+i*(glass?.165:.205))};
      d.round++
    }
    const l=d.lock;l.age+=dt;
    const u=clamp(l.age/l.delay,0,1);
    m.pose=12*u;m.open=u>=.8;
    if(!glass&&!b.dead&&u>.22){
      // A finite lateral force, never an input lock or a teleport.
      player.y+=clamp((l.y-player.y)*2,-74,74)*dt
    }
    if(u>=1){
      for(const a of l.angles)fireFrom(m.x,m.y,a,glass?255:305,6,{pairShot:true});
      d.lock=null;d.rest=fast?1.42:1.92
    }
  }
  function drawPair(d){
    const {main:m,mini:b,lock:l}=d,calm=settings.reducedMotion;
    ctx.save();
    const line=(x,y,X,Y,c,w)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
    };
    if(!b.dead&&!m.dead){
      const tx=d.glass?m.x:player.x,ty=d.glass?m.y:player.y;
      if(d.glass||l){
        line(b.x,b.y,tx,ty,b.c+'35',7);
        ctx.save();ctx.setLineDash([12,9]);ctx.lineDashOffset=calm?0:-d.time*54;
        line(b.x,b.y,tx,ty,b.c,2);ctx.restore()
      }
      if(d.glass){
        ctx.beginPath();ctx.arc(m.x,m.y,112,Math.PI*.61,Math.PI*1.39);
        ctx.strokeStyle='#46ddff40';ctx.lineWidth=9;ctx.stroke();
        ctx.strokeStyle='#c3fbff';ctx.lineWidth=1.6;ctx.stroke()
      }
    }
    if(l){
      ctx.save();ctx.setLineDash([9,8]);
      for(const a of l.angles)line(m.x,m.y,m.x+1120*Math.cos(a),m.y+1120*Math.sin(a),'#ffb58bcc',1.6);
      ctx.restore();
      if(!d.glass&&!b.dead){
        const dir=Math.sign(l.y-player.y);
        if(Math.abs(l.y-player.y)>18)for(const dx of [-7,7])line(player.x+dx,player.y+dir*19,player.x,player.y+dir*26,b.c,2)
      }
    }
    for(const e of [m,b]){
      if(e.dead)continue;
      const size=e===m?222:108;
      ctx.save();ctx.translate(e.x,e.y);
      if(!calm)ctx.rotate(.065*Math.cos(d.travel||0)*(e===m?1:-1));
      if(pairSheet.ready){
        const pose=calm?(e.open?12:0):e.pose,n=Math.floor(pose);
        const paint=i=>ctx.drawImage(pairSheet,i%8*192+2,(e.slot*3+Math.floor(i/8))*192+2,188,188,-size/2,-size/2,size,size);
        paint(n%24);
        if(pose>n){ctx.globalAlpha=pose-n;paint((n+1)%24);ctx.globalAlpha=1}
      }else{
        ctx.fillStyle='#122437';ctx.strokeStyle=e.c;ctx.lineWidth=3;ctx.beginPath();
        for(let i=0;i<6;i++)ctx.lineTo(Math.cos(i*Math.PI/3)*e.r,Math.sin(i*Math.PI/3)*e.r);
        ctx.closePath();ctx.fill();ctx.stroke()
      }
      if(e.open||e.hitFlash>0||!pairSheet.ready){
        const r=size*(e.open?.126:.075),g=ctx.createRadialGradient(0,0,0,0,0,r);
        g.addColorStop(0,'#ffffff');g.addColorStop(.45,e.c+'aa');g.addColorStop(1,e.c+'00');
        ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2)
      }
      if(e===b){
        ctx.fillStyle='#05101b';ctx.fillRect(-31,48,62,5);
        ctx.fillStyle=b.c;ctx.fillRect(-30,49,60*b.hp/b.maxHp,3)
      }
      ctx.restore()
    }
    ctx.restore()
  }
  function newStoryLevel(clock=0,id='kite'){
    if(id==='kite'||id==='tether')pairSheet.preload();
    if(id==='tether')return tetherArt?newTether(clock):null;
    if(id==='vigil')return vigilArt?newVigil(clock):null;
    if(id==='embassy')return embassyArt?newEmbassy(clock):null;
    if(id==='exodus')return exodusArt?newExodus(clock):null;
    if(!kiteArt)return null;
    return{stage:kitePack.stage,pack:kitePack,art:kiteArt,now:clock,began:clock,zone:clock>=kitePack.TIME.garden?3:0,phase:'visit',trace:0,panes:[0,0,0,0,0],risk:[0,0,0,0,0],pulls:[],
      pans:{home:0,radio:0,shelter:0},lamp:clock?0:1,look:{lamp:[1759,247],speaker:[942,147]},speaker:0,words:'',dawn:0,climb:0,rush:0,tilt:0,surge:-1,whip:0,hush:.45,
      marks:new Set(),found:new Set(),seen:{},wait:2.6,act:0,bag:[],end:0,beats:0,saved:clock>0,strain:0,taught:false}
  }
  function storyHazardsOpen(){const s=storyLevel;if(s?.duel)return false;if(s&&s.stage.story!=='kite')return s.open;return!!s&&(s.zone===0?t>5.4&&t<kitePack.TIME.radio-4.5:s.phase==='watch'&&t>kitePack.TIME.watch+9&&s.trace<.97)}
  function storyMoment(call){const s=storyLevel;return call.t!==undefined?call.t>=s.began&&t>=call.t&&t<call.t+6:s.marks.has(call.on)}
  function skipStoryPart(){
    if(storyLevel.duel){finishPair(storyLevel);return}
    if(storyLevel.stage.story==='tether'){skipTetherPart();return}
    if(storyLevel.stage.story==='vigil'){skipVigilPart();return}
    if(storyLevel.stage.story==='embassy'){skipEmbassyPart();return}
    if(storyLevel.stage.story==='exodus'){skipExodusPart();return}
    const s=storyLevel,T=kitePack.TIME,next=[T.radio,T.shelter,T.garden].find(at=>t<at);
    if(next!==undefined){t=s.now=next;endRadio();for(const call of kitePack.calls)if(call.t<next)radio.sent.add(call.voice);return}
    if(s.phase!=='traced')s.trace=1;else s.end=Math.max(s.end,10.9)
  }
  function updateStoryLevel(dt){
    if(storyLevel.stage.story==='tether'){updateTether(dt);return}
    if(storyLevel.stage.story==='vigil'){updateVigil(dt);return}
    if(storyLevel.stage.story==='embassy'){updateEmbassy(dt);return}
    if(storyLevel.stage.story==='exodus'){updateExodus(dt);return}
    const s=storyLevel,T=kitePack.TIME,sound=kitePack.sounds,ease=(from,to)=>smoothStep((t-from)/(to-from));
    s.now=t;s.zone=t<T.radio?0:t<T.shelter?1:t<T.garden?2:3;
    s.pans.home=clamp(t/(T.radio+3),0,1);s.pans.radio=.08+.8*ease(T.radio-1,T.shelter+2);s.pans.shelter=clamp((t-T.shelter)/(T.garden-T.shelter-1.5),0,1);
    // Her lamp is the only light in Kite Station. It goes out as Kira comes near.
    if(s.lamp>0&&t>T.lampOut){const age=t-T.lampOut;if(s.lamp===1)sound.lampOut(sfx);s.lamp=age>.9?0:settings.reducedMotion?clamp(1-age/.9,.01,.99):(age>.12&&age<.24||age>.42&&age<.5?.12:age>.6?.35*(1-(age-.6)/.3)+.001:.8)}
    // The old speaker: the same ten seconds of people, for ever.
    const said=t-(T.shelter+2),talking=t>T.shelter+2&&s.phase!=='traced';s.speaker=clamp(s.speaker+(talking?dt:-dt*9),0,1);
    if(talking){kitePack.speaker(sfx,Math.max(0,said-dt),said,s.zone===2?1:.4);const loop=said%10;s.words=loop>6.1&&loop<8?said>10?'[ THE SAME CHILD LAUGHS ]':'[ A CHILD LAUGHS ]':'[ PEOPLE TALKING ]'}
    if(s.zone===2)updateShelterFinds(dt);
    s.whip=Math.max(0,s.whip-dt*1.4);
    if(s.zone===3){
      if(!s.saved){s.saved=true;saveRunCheckpoint('mission')}
      if(s.phase==='visit'&&t>=T.watch)s.phase='watch';
      if(s.phase==='watch')updateWatch(dt);else if(s.phase==='traced')updateTraced(dt);
      if(storyLevel!==s||state!=='playing')return
    }
    const hush=s.zone===0?.5:s.zone<3?.16:s.phase==='traced'?s.end>5?.4:0:s.phase==='watch'?1:.3;
    if(Math.abs(hush-s.hush)>.004){s.hush+=clamp(hush-s.hush,-dt*.8,dt*.5);applyMusicVolume()}
  }
  // What the headlights rest on for a moment explains itself.
  function updateShelterFinds(dt){
    const s=storyLevel,beam=headlightBeam();if(!beam||!biomes||stageCue?.time>0)return;
    const pan=kiteArt.panOf(biomeView(),'shelter'),top=kiteArt.place(biomeView()).y;
    for(const find of kitePack.finds){
      if(s.found.has(find.id))continue;const x=find.x-pan,y=find.y+top;if(x<70||x>900)continue;
      s.seen[find.id]=biomes.lit(beam,x,y)>.3?(s.seen[find.id]||0)+dt:0;
      if(s.seen[find.id]>.28){s.found.add(find.id);setStageCue(find.name,find.note,3.4);return}
    }
  }
  const wholePanes=()=>storyLevel.panes.map((v,i)=>v?-1:i).filter(i=>i>=0);
  function threatenedPane(front=false){
    const s=storyLevel,taken=new Set(enemies.filter(e=>!e.dead&&e.kite&&e.kite.mode!=='leave').map(e=>e.kite.pane)),whole=wholePanes(),free=whole.filter(i=>!taken.has(i)),pool=free.length?free:whole;
    // A diver picks glass the ship can still get in front of.
    const fair=front?pool.filter(i=>PANE_X(i)>player.x+70):pool,from=fair.length?fair:pool;
    return from.length?from[Math.floor(rand(0,from.length))]:0
  }
  function kiteShip(type,x,y,kite,extra={}){return zoneEnemy(type,x,y,{speed:0,cool:99,kite,...extra})}
  function addPullers(count){
    const rows=[86,150,214,262].sort(()=>Math.random()-.5);
    for(let i=0;i<count;i++){const side=i%2?-1:1,high=Math.random()<.4;kiteShip('drone',high?540+side*rand(120,260):W+30+i*36,high?-34-i*24:rows[i]+rand(-60,40),{kind:'puller',mode:'come',side,y:rows[i],hold:0,ring:rand(5.4,6.4),pane:threatenedPane(),wait:i*.7})}
  }
  function addDivers(count){for(let i=0;i<count;i++){const pane=threatenedPane(true);kiteShip('wing',clamp(PANE_X(pane)+rand(60,250),200,W-50),-30,{kind:'diver',mode:'enter',pane,age:-i*.9,high:rand(64,120)})}}
  function sendWatch(kind){
    if(kind.startsWith('pull'))addPullers(+kind[4]||1);
    else if(kind.startsWith('dive'))addDivers(+kind[4]||1);
    else if(kind==='climber'){const e=kiteShip('turret',540,-34,{kind:'climber',mode:'climb',pane:threatenedPane()});e.hp=e.maxHp=e.hp*2.4}
    else if(kind==='line')spawnZoneBeat({kind:'procession',count:6,y:rand(.3,.46),flip:Math.random()<.5});
    else if(kind==='ring'){const y=rand(170,250);for(let i=0;i<5;i++)zoneEnemy(i%2?'drone':'wing',W+110,y,{speed:0,cool:i%2?1.4+i*.5:99,kite:{kind:'wheel',mode:'wheel',pane:-1,cx:W+110,cy:y,turn:i/5*Math.PI*2}})}
    else if(kind==='last'){addPullers(3);sendWatch('climber')}
  }
  function updateWatch(dt){
    const s=storyLevel;
    if(!s.duelDone&&!s.duel&&s.trace>=.84&&s.trace<1)startPair(s);
    if(s.duel){updatePair(s,dt);if(s.duel||state!=='playing')return}
    s.dawn=clamp(s.trace*1.05,0,1);
    const holding=enemies.filter(e=>!e.dead&&e.kite&&(e.kite.mode==='grip'||e.kite.kind==='climber'&&e.y>20));
    s.pulls=holding.map(e=>({y:clamp(e.y,20,292),side:e.kite.side||(e.phase%2<1?1:-1)*.3,power:e.kite.kind==='climber'?.3:clamp(e.kite.hold/1.1,0,1)}));
    s.risk=s.risk.map((v,i)=>{const near=Math.max(0,...enemies.filter(e=>!e.dead&&e.kite?.pane===i).map(e=>e.kite.risk||0));return near>v?near:Math.max(near,v-dt*2)});
    s.trace=clamp(s.trace+dt*(holding.length?.4:1)/TRACE_NEED,0,1);
    if(holding.length){s.strain-=dt;if(s.strain<=0){s.strain=.62;kitePack.sounds.strain(sfx,Math.max(...s.pulls.map(p=>p.power)))}}
    if(s.trace>=1){
      s.phase='traced';s.end=0;s.pulls=[];s.risk=[0,0,0,0,0];enemyShots.length=0;stageHazards=[];stageCue=null;kitePack.sounds.snap(sfx);
      for(const e of enemies)if(!e.dead)e.kite={...(e.kite||{pane:-1}),kind:'fled',mode:'leave',risk:0};
      return
    }
    s.wait-=dt;const busy=enemies.filter(e=>!e.dead&&e.kite&&e.kite.mode!=='leave').length;
    while(s.act<kitePack.acts.length-1&&s.trace>=kitePack.acts[s.act].until){s.act++;s.bag=[]}
    const act=kitePack.acts[s.act];
    if(s.wait<=0&&busy<4+(s.act>2?1:0)){
      if(!s.bag.length){s.bag=[...act.bag];if(s.act)s.bag.sort(()=>Math.random()-.5)}
      sendWatch(s.bag.shift());s.wait=rand(...act.rest);
      if(!s.taught){s.taught=true;setStageCue('THEY WANT HER CABLE','SHOOT THE SHIPS THAT PULL ON IT.',3.8)}
    }
  }
  function breakPane(i){
    const s=storyLevel;if(!s||i<0||s.panes[i]||s.phase!=='watch')return;
    s.panes[i]=t;s.risk[i]=0;s.whip=1;s.marks.add('pane');kitePack.sounds.pane(sfx);shake=Math.max(shake,9);
    for(const [dx,dy] of [[-26,-18],[4,10],[28,-6]])particlesAt(PANE_X(i)+dx,PANE_Y+dy,'#d8efff',9,170);
    if(s.panes.every(Boolean)){player.hp=0;noteCombatLoss({kind:'glass'});over()}
  }
  function kiteShipLost(e){if(e.kite.mode==='grip'){storyLevel&&(storyLevel.whip=Math.max(storyLevel.whip,.5));kitePack.sounds.snap(sfx)}}
  function updateKiteShip(e,dt){
    const k=e.kite,s=storyLevel;if(!s){e.dead=true;return}
    if(k.mode==='leave'){k.away=(k.away||0)+dt;e.y-=(120+420*k.away)*dt;e.x+=(k.side||1)*70*dt;if(e.y<-50)e.x=-100;return}
    if(k.kind==='puller'){
      const x=kiteArt.cableX(s,k.y,settings.reducedMotion)+k.side*34,dx=x-e.x,dy=k.y-e.y,far=Math.hypot(dx,dy);
      if(k.mode==='come'){
        if(k.wait>0){k.wait-=dt;return}
        const step=Math.min(far,clamp(far*2.1,70,235)*dt);if(far>0){e.x+=dx/far*step;e.y+=dy/far*step}
        if(far<5){k.mode='grip';kitePack.sounds.grip(sfx)}
      }else{
        k.hold+=dt;k.risk=clamp(k.hold/k.ring,0,1);e.x+=(x+k.side*10*clamp(k.hold/1.1,0,1)-e.x)*Math.min(1,dt*9);e.y=k.y+(settings.reducedMotion?0:Math.sin(e.phase*9)*1.6*k.risk);
        if(k.hold>=k.ring){breakPane(k.pane);k.mode='leave';k.risk=0}
      }
    }else if(k.kind==='diver'){
      k.age+=dt;if(k.age<0)return;const tx=PANE_X(k.pane);
      if(k.mode==='enter'){e.y+=(k.high-e.y)*Math.min(1,dt*4);k.risk=.12;if(k.age>1.7){k.mode='dive';k.from=[e.x,e.y];k.age=0}}
      else{const u=k.age/1.75,v=u*u*.55+u*.45;e.x=k.from[0]+(tx-k.from[0])*v;e.y=k.from[1]+(PANE_Y-k.from[1])*v;k.risk=.12+.6*u;if(u>=1){e.dead=true;particlesAt(e.x,e.y,e.c,12,170,true);sfx.enemyBreak(false);if(s.panes[k.pane])k.pane=-1;breakPane(k.pane)}}
    }else if(k.kind==='climber'){
      e.y+=33*dt;e.x=kiteArt.cableX(s,clamp(e.y,0,300),settings.reducedMotion)+3;k.risk=clamp(e.y/284,0,1);
      if(e.y>=284){breakPane(k.pane);k.mode='leave';k.risk=0}
    }else if(k.kind==='wheel'){
      k.cx-=74*dt;k.turn+=dt*1.15;e.x=k.cx+Math.cos(k.turn)*78;e.y=k.cy+Math.sin(k.turn)*78;updateOrdinaryEnemyFire(e,dt);if(k.cx<-90)e.x=-100
    }
  }
  // The last ship is gone. One heartbeat comes down the line, and Kira follows it up.
  function updateTraced(dt){
    const s=storyLevel;player.inv=Math.max(player.inv,.5);s.trace=1;s.dawn=1;
    if(enemies.some(e=>!e.dead&&e.x>-60)&&!s.end)return;
    const before=s.end;s.end+=dt;const at=time=>before<time&&s.end>=time;
    if(before===0)kitePack.sounds.click(sfx);
    if(at(1.5))s.marks.add('traced');
    for(const time of [1.7,3.5,5.3,7.1,8.9])if(at(time)){kitePack.sounds.beat(sfx);s.beats=time}
    s.surge=s.beats?(s.end-s.beats)/1.5:-1;if(s.surge>1)s.surge=-1;
    if(s.end>5.6){
      const u=clamp((s.end-5.6)/5,0,1);{const was=s.climb;s.climb=H*3.6*u*u*(.5+.5*u);s.rush=(s.climb-was)/Math.max(.001,dt);s.tilt=1.22*smoothStep((s.end-5.8)/1.4)}
      const pull=Math.min(1,dt*2.6);player.x+=(kiteArt.cableX(s,260,true)-46-player.x)*pull;player.y+=(H*.56-player.y)*pull
    }
    if(s.end>=11)finishStoryLevel()
  }
  function finishStoryLevel(){
    const whole=wholePanes().length;storyLevel=null;applyMusicVolume();clearInput();
    if(bossLab){openBossLab(`KITE STATION COMPLETE / ${whole} OF 5 PANES KEPT`);return}
    giftPart('kite');
    if(storyLevelDone('kite'))return;
    enemies.length=enemyShots.length=shots.length=0;pickups.length=0;
    // The film plays, and then she follows the cable up.
    storyLevel=newStoryLevel(0,'tether');
    wave=10;t=0;spawn=1;miniBossSpawned=false;beginStage();player.hp=Math.min(player.maxHp,player.hp+whole);playLevelMusic();saveRunCheckpoint('mission');
    theater?.startBefore(wave,()=>canvas.focus?.({preventScroll:true}))
  }
  // While she climbs, the ship points up the cable.
  function onClimb(paint){
    if(!storyLevel?.tilt){paint();return}
    ctx.save();ctx.translate(player.x,player.y);ctx.rotate(-storyLevel.tilt);ctx.translate(-player.x,-player.y);paint();ctx.restore()
  }
  function drawStoryPanel(){if(storyLevel?.duel)return;if(storyLevel?.art===kiteArt&&storyLevel?.zone===3&&storyLevel.phase!=='visit'&&!storyLevel.climb)kiteArt.panel(ctx,storyLevel,settings.reducedMotion)}
  // What each ship is about to do: hooks on the cable, a closing ring, or a marked pane.
  function drawKiteShips(){
    const s=storyLevel,still=settings.reducedMotion;ctx.save();ctx.lineCap='round';
    for(const e of enemies){
      const k=e.kite;if(!k||e.dead||k.mode==='leave')continue;
      if(k.kind==='puller'&&k.mode==='grip'){
        for(const dy of [-9,9]){const x=kiteArt.cableX(s,k.y+dy,still);for(const [wide,color] of [[4,'#07040c'],[1.8,'#ff9ab0']]){ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(e.x-k.side*8,e.y+dy*.4);ctx.lineTo(x,k.y+dy);ctx.stroke()}}
      }
      if(k.kind==='puller'&&k.mode==='grip'||k.kind==='climber'&&e.y>0){
        const r=k.kind==='climber'?29:23,hot=k.risk>.7,on=still||!hot||Math.sin(t*16)>-.3;
        ctx.lineWidth=5;ctx.strokeStyle='#07040caa';ctx.beginPath();ctx.arc(e.x,e.y,r,0,Math.PI*2);ctx.stroke();
        ctx.lineWidth=3;ctx.globalAlpha=on?1:.35;ctx.strokeStyle=hot?'#ff4f6e':'#ffc98a';ctx.beginPath();ctx.arc(e.x,e.y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*k.risk);ctx.stroke();ctx.globalAlpha=1
      }
      if(k.kind==='diver'&&k.age>0&&!s.panes[k.pane]){
        const x=PANE_X(k.pane),y=PANE_Y,close=k.mode==='dive'?1-k.age/1.75:1,half=30+26*close;
        ctx.globalAlpha=.75;ctx.strokeStyle='#07040c';ctx.lineWidth=4;ctx.setLineDash([7,9]);ctx.beginPath();ctx.moveTo(e.x,e.y+12);ctx.lineTo(x,y);ctx.stroke();ctx.strokeStyle='#ff9ab0';ctx.lineWidth=1.6;ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
        for(const [wide,color] of [[5,'#07040c'],[2.4,'#ff6f8e']]){ctx.lineWidth=wide;ctx.strokeStyle=color;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ctx.beginPath();ctx.moveTo(x+a*half,y+b*(half-13));ctx.lineTo(x+a*half,y+b*half);ctx.lineTo(x+a*(half-13),y+b*half);ctx.stroke()}}
      }
    }
    ctx.restore()
  }
  // ---- Tether Line --------------------------------------------------------
  // Above Kite, the crowd, then the empty seat. Nobody shoots, so every danger is the place
  // itself, and the one thing that can take the ship is a voice. Two knocks give it back.
  function newTether(clock=0){
    const late=clock>=tetherPack.TIME.seat;
    return{stage:tetherPack.stage,pack:tetherPack,art:tetherArt,now:clock,began:clock,zone:late?2:0,phase:'climb',step:late?'offer':'climb',age:0,travel:clock,open:false,pace:[2.3,4],
      hold:null,holds:0,misses:0,rest:0,back:0,grip:0,lean:0,tilt:0,turn:0,muted:0,firing:false,taps:[],waves:[],trail:[],marks:new Set(),hush:.6,saved:late}
  }
  const tetherSaid=on=>{const all=tetherPack.calls.filter(call=>call.on===on);return all.every(call=>radio.sent.has(call.voice))&&radio.current?.on!==on&&!radio.queue.some(call=>call.on===on)};
  function tetherStep(step){const s=storyLevel;s.step=step;s.age=0;s.open=step==='free1'||step==='free2';if(s.open)wildHazards.clock=1.2}
  function skipTetherPart(){
    const s=storyLevel,T=tetherPack.TIME,next=[T.crowd,T.seat].find(at=>t<at);
    if(next!==undefined){s.travel+=next-t;t=s.now=next;endRadio();radio.queue.length=0;for(const call of tetherPack.calls)if(call.t<next)radio.sent.add(call.voice);stageHazards=[];return}
    const order=['offer','lean','free1','quiet1','hold1','free2','quiet2','hold2','answer','turn'],at=order.indexOf(s.step);
    endRadio();radio.queue.length=0;stageHazards=[];if(s.hold){releaseShip(true);return}
    if(at===order.length-1)s.age=99;else tetherStep(order[at+1])
  }
  function tapRipple(x,y,color,power,r=210,wide=3){storyLevel.taps.push({x,y,color,power,r,wide,at:t,long:1.1})}
  function holdShip(){
    const s=storyLevel;stageHazards=[];s.waves=[];player.charge=0;sfx.stopCharge();stopBeamWeapon();
    s.hold={age:0,ring:tetherPack.HOLD.ring[s.step==='hold1'?0:1],count:0,last:-9,faint:0,hum:0};s.firing=true;stageCue=null;tetherPack.sounds.groan(sfx,1.2)
  }
  // She answered, or the ring closed and it took a piece of the hull instead.
  function releaseShip(answered){
    const s=storyLevel;s.hold=null;s.grip=0;s.back=.9;s.muted=.45;s.firing=true;s.holds++;
    if(answered){
      player.inv=Math.max(player.inv,1.6);tetherPack.sounds.free(sfx);particlesAt(player.x,player.y,'#8ff4ff',26,230);
      tetherStep(s.step==='hold1'?'free2':'answer')
    }else{
      s.misses++;s.rest=3.6;player.inv=0;tetherPack.sounds.seat(sfx);damage(1,{kind:'seat'});if(state!=='playing')return;
      setStageCue('THREE TAPS MEAN: YOU AWAKE?','TAP '+inputLabel('fire').toUpperCase()+' TWICE TO ANSWER HER.',3.4)
    }
  }
  function updateHeldShip(dt){
    const s=storyLevel,k=s.hold,seat=tetherArt.seatAt(s),sound=tetherPack.sounds;k.age+=dt;s.grip=clamp(k.age/1.1,0,1);
    // Three taps, very faint, from somebody underneath the machine.
    for(const [i,at] of [[0,.55],[1,.9],[2,1.25]])if(k.faint<=i&&k.age>=at){k.faint=i+1;sound.faint(sfx);tapRipple(seat.x,seat.y+58,'#ffd9a0',.8,250,3)}
    k.hum-=dt;if(k.hum<=0){k.hum=.46;sound.pull(sfx,clamp(k.age/k.ring,0,1))}
    const dx=seat.front-player.x,dy=seat.y-player.y,far=Math.hypot(dx,dy),speed=(26+74*clamp(k.age/k.ring,0,1))*s.grip;
    if(far>4){const go=Math.min(far,speed*dt);player.x+=dx/far*go;player.y+=dy/far*go}
    s.tilt=settings.reducedMotion?0:clamp(-Math.atan2(dy,Math.max(60,dx)),-.6,.6)*s.grip+.05*Math.sin(k.age*7)*s.grip;
    // Only fresh presses are knocks. Holding the button down is not an answer.
    const down=keyHeld('fire')||mouse.firing||padFrame.fire,fresh=down&&!s.firing;s.firing=down;
    if(k.count&&k.age-k.last>tetherPack.HOLD.knock)k.count=0;
    if(fresh&&k.age>=tetherPack.HOLD.ready){k.count++;k.last=k.age;sound.knock(sfx);tapRipple(player.x,player.y,'#9cf6ff',1,330,4);if(k.count>=2){releaseShip(true);return}}
    if(k.age>=k.ring)releaseShip(false)
  }
  function updateTether(dt){
    const s=storyLevel,T=tetherPack.TIME;s.now=t;s.age+=dt;s.zone=t<T.crowd?0:t<T.seat?1:2;s.phase=s.step;
    s.travel+=dt*(s.zone<2?1:s.step==='turn'||s.step==='answer'?.12:s.hold?.55:.34);s.muted=Math.max(0,s.muted-dt);s.taps=s.taps.filter(tap=>t-tap.at<tap.long);
    if(s.step==='climb'){s.open=t>5.4&&t<T.crowd-4.5||t>T.crowd+12&&t<T.seat-5;if(s.zone===2)tetherStep('offer')}
    if(s.zone===2&&!s.saved){s.saved=true;saveRunCheckpoint('mission')}
    const age=s.age,mark=on=>s.marks.add(on),heard=(on,least,most)=>age>most||age>least&&tetherSaid(on);
    if(s.step==='offer'){if(age>2.8)mark('offer');if(heard('offer',3.4,13))tetherStep('lean')}
    else if(s.step==='lean'){
      // The first time it is only a lean, and it lets go by itself.
      if(!s.leaned){s.leaned=true;stageHazards=[];tetherPack.sounds.groan(sfx,.8)}
      s.lean=smoothStep(age/.6)*(1-smoothStep((age-1.7)/.7));s.grip=.5*s.lean;const seat=tetherArt.seatAt(s);
      player.x+=46*s.lean*dt;player.y+=clamp(seat.y-player.y,-1,1)*52*s.lean*dt;s.tilt=settings.reducedMotion?0:.34*s.lean*(seat.y<player.y?1:-1);
      if(age>.7)mark('lean');if(heard('lean',3.2,8)){s.lean=s.grip=s.tilt=0;tetherStep('free1')}
    }
    else if(s.step==='free1'){s.open=age<12.4;if(age>16.5)tetherStep('quiet1')}
    else if(s.step==='free2'){
      s.open=false;
      if(!s.duel&&!s.duelDone&&age>=1)startPair(s);
      if(s.duel)updatePair(s,dt);
      if(state!=='playing')return;
      if(s.duelDone)tetherStep('quiet2')
    }
    else if(s.step==='quiet1'){if(age>3)mark('welcome');if(heard('welcome',3.6,11))tetherStep('hold1')}
    else if(s.step==='quiet2'){if(age>3)mark('sit');if(heard('sit',3.6,13))tetherStep('hold2')}
    else if(s.step==='hold1'||s.step==='hold2'){
      if(s.hold)updateHeldShip(dt);
      else{s.rest-=dt;if(s.rest<=0)holdShip()}
      if(storyLevel!==s||state!=='playing')return
    }
    else if(s.step==='answer'){player.inv=Math.max(player.inv,.5);if(age>1.5)mark('answer');if(radio.current?.voice==='K.109'&&radio.current.age>1.5||heard('answer',4,24))tetherStep('turn')}
    else if(s.step==='turn'){
      player.inv=Math.max(player.inv,.5);if(!s.turned){s.turned=true;tetherPack.sounds.turning(sfx)}
      s.turn=clamp(age/2.3,0,1);if(age>5.6){finishTether();return}
    }
    if(s.back>0&&!s.hold){s.back=Math.max(0,s.back-dt);player.x=clamp(player.x-(player.x>190?430:0)*s.back*dt,35,W-90);s.tilt*=1-Math.min(1,dt*7);if(s.back===0)s.tilt=0}
    s.waves=stageHazards.filter(h=>h.type==='whip'&&!h.dead&&h.warn<=0).map(h=>({x:h.x,amp:h.amp}));
    tetherArt.tick(s,dt,player.x,player.y);
    const hush=s.hold?.1:s.step==='turn'?0:s.step==='answer'?.12:s.step.startsWith('quiet')||s.step==='lean'?.22:s.step.startsWith('free')?.75:s.zone===1&&!s.open?.25:s.zone===2?.3:.6;
    if(Math.abs(hush-s.hush)>.004){s.hush+=clamp(hush-s.hush,-dt*.8,dt*.5);applyMusicVolume()}
  }
  function finishTether(){
    const misses=storyLevel.misses;storyLevel=null;applyMusicVolume();clearInput();
    if(bossLab){openBossLab(misses?'TETHER LINE COMPLETE / THE SEAT TOOK '+misses:'TETHER LINE COMPLETE / SHE NEVER SAT DOWN');return}
    if(storyLevelDone('tether'))return;
    enemies.length=enemyShots.length=shots.length=0;pickups.length=0;
    wave=10;t=0;spawn=1;miniBossSpawned=false;beginStage();playLevelMusic();saveRunCheckpoint('mission')
  }
  // What the way up can do by itself. Each one shows where it will be before it can hurt.
  function addTetherHazard(kind,label){
    const s=storyLevel;if(!s||s.art!==tetherArt||stageHazards.some(h=>!h.dead&&['whip','static','reach','gust','ring'].includes(h.type)&&!(h.type==='static'&&(h.x<420||kind==='cableice'))))return false;
    const h=tetherPack.heartAt(t),debris=stageHazards.filter(o=>!o.dead&&o.type==='debris').length;
    if(kind==='satellites'){
      if(debris>1)return false;let y=clamp(player.y+rand(-40,40),110,H-110);
      for(let i=0;i<3;i++){stageHazards.push({type:'debris',variant:'satellite',label,x:W+70+i*165,y,r:24,speed:rand(98,116),vy:rand(-7,7),rot:rand(-.5,.5),vr:(i%2?1:-1)*rand(.25,.6),hp:5,life:16,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#9fc4ea'});y+=(y<H/2?1:-1)*rand(150,215);y=clamp(y,86,H-86)}
      return true
    }
    if(kind==='cableice'){
      // It breaks off the cable ahead of her and spreads out from there.
      if(debris>3)return false;const from=clamp(tetherPack.cableY(s,W-30),90,H-90);
      for(let i=0;i<6;i++)stageHazards.push({type:'debris',variant:'cableice',label,x:W+24+i*62+rand(-10,10),y:from+rand(-12,12),r:rand(9,13),speed:rand(150,172),vy:(i%2?1:-1)*rand(16,64),rot:rand(0,6.28),vr:rand(-2,2),hp:1.2,life:12,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#bfe6ff'});
      return true
    }
    if(debris>2)return false;
    if(kind==='whip'){const way=player.y>tetherPack.cableY(s,player.x)?1:-1,side=Math.random()<.65?way:-way;stageHazards.push({type:'whip',label,x:h.x-10,y:h.y,amp:side*rand(104,132),r:0,speed:340,warn:1.35,full:1.35,life:9,phase:0,color:'#ffb4dc'});tetherPack.sounds.pull(sfx,.6);return true}
    if(kind==='static'){const top=Math.random()<.5,y1=top?rand(62,120):rand(196,238),y2=y1+rand(182,232);stageHazards.push({type:'static',label,x:W+60,y:(y1+y2)/2,y1,y2,r:0,speed:122,arming:0,live:false,warn:0,life:12,phase:rand(0,.6),color:'#c3a8ff'});return true}
    if(kind==='reach'){for(let i=0;i<(s.step==='free2'?3:2);i++)stageHazards.push({type:'reach',label,x:h.x,y:h.y,ox:h.x-20,oy:h.y+10,ex:0,ey:0,r:0,speed:0,delay:.05+i*.8,warn:1.15,full:1.15,active:.46,full2:.46,life:6,phase:0,color:'#ff9ac8'});return true}
    if(kind==='heartring'){
      let row=clamp(player.y+(player.y<H/2?1:-1)*rand(60,120),112,H-112);
      for(let i=0;i<2;i++){const dx=player.x-h.x,dy=row-h.y,far=Math.hypot(dx,dy)||1;stageHazards.push({type:'ring',heart:true,label,x:W/2,y:H/2,ox:h.x,oy:h.y,ux:dx/far,uy:dy/far,row,gap:166,radius:34,speed:0,warn:1.4+i*.85,first:i===0,active:9,life:9,phase:0,color:'#ff9ad0'});row=clamp(row+.7*(row>H/2?-1:1)*58,112,H-112)}
      return true
    }
    return false
  }
  function updateTetherHazard(h,dt){
    const s=storyLevel;if(!s||s.art!==tetherArt){h.dead=true;return}
    if(h.type==='whip'){
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(!h.warn)tetherPack.sounds.whip(sfx);return}
      h.x-=h.speed*dt;const at=player.x,flat=tetherPack.cableY({now:t},at),edge=flat+h.amp*Math.exp(-Math.pow((at-h.x)/64,2)),low=Math.min(flat,edge),high=Math.max(flat,edge);
      if(high-low>26&&player.y>low-player.r*.5&&player.y<high+player.r*.5)strikeStageHazard(h);if(h.x<-150)h.dead=true
    }else if(h.type==='static'){
      h.x-=h.speed*dt;const u=h.phase%3,seen=h.x<W-20,was=h.live;h.arming=u>1.15&&u<2.05?(u-1.15)/.9:0;h.live=u>=2.05&&seen;h.warn=h.arming&&seen?.4:0;if(h.live&&!was)tetherPack.sounds.crackle(sfx);
      if(h.live&&Math.abs(player.x-h.x)<player.r*.5+10&&player.y>h.y1-6&&player.y<h.y2+6)strikeStageHazard(h);if(h.x<-70)h.dead=true
    }else{
      if(h.delay>0){h.delay-=dt;if(h.delay>0)return;const dx=player.x-h.ox,dy=player.y-h.oy,far=Math.hypot(dx,dy)||1,long=far+260;h.ex=h.ox+dx/far*long;h.ey=h.oy+dy/far*long;return}
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(!h.warn)tetherPack.sounds.lash(sfx);return}
      h.active-=dt;if(h.active<=0){h.dead=true;return}
      const dx=h.ex-h.ox,dy=h.ey-h.oy,n=dx*dx+dy*dy,u=clamp(((player.x-h.ox)*dx+(player.y-h.oy)*dy)/n,0,1);if(h.active>.1&&Math.hypot(player.x-h.ox-dx*u,player.y-h.oy-dy*u)<9+player.r*.5)strikeStageHazard(h)
    }
  }
  // ---- Long Vigil ---------------------------------------------------------
  // The hidden station, two long rooms with six pages of notes, and the wall behind Blight.
  // The rooms move with the story: they stop at every page until it has been read.
  const VIGIL_END=vigilPack?vigilPack.WIDE-W:0,VOICE_LONG=5.2,VOICE_REST=6.5;
  function newVigil(clock=0){
    const T=vigilPack.TIME,zone=clock>=T.room?3:clock>=T.garden?2:0,s={stage:vigilPack.stage,pack:vigilPack,art:vigilArt,now:clock,began:clock,zone,phase:'',step:zone===3?'arrive':'fly',age:0,pan:zone===3?140:0,speed:0,fade:zone?1:0,open:false,pace:[2.6,4.4],
      lamps:zone===2?vigilArt.lampsOf(3):zone===3?[{at:605,page:-1,since:-1,level:0}]:[],speakers:[],voice:null,voices:0,page:null,read:[0,0,3,6][zone],waves:zone===2?vigilWaves('garden'):[],stalks:[],rails:[],marks:new Set(),hush:zone?.3:.6,stir:0,wither:0,saved:zone>1};
    if(zone===2)s.speakers=vigilSpeakers();return s
  }
  const vigilWaves=id=>vigilPack.waves[id].map(wave=>({at:wave.at,kind:wave.bag[Math.floor(rand(0,wave.bag.length))]}));
  const vigilSpeakers=()=>vigilPack.SPEAKERS.map((at,i)=>({at,y:i?176:168,rest:0,live:false}));
  const vigilHeard=on=>{const all=vigilPack.calls.filter(call=>call.on===on);return all.every(call=>radio.sent.has(call.voice))&&radio.current?.on!==on&&!radio.queue.some(call=>call.on===on)};
  // Her sister's voice. Every ship that hears it turns around.
  const entranced=e=>!!e.vigil&&!!storyLevel?.voice&&e.x<W+16;
  function vigilObjective(){
    const s=storyLevel;if(s.zone===0)return'FIND THE WAY IN';if(s.zone===3)return s.step==='after'?s.lamps[0].level>.5?'THE WAY OUT IS OPEN':'IT IS OVER':'THE LAST ROOM';
    return s.page?.mode==='wait'?'READ THE PAGE':'PAGES READ  '+s.read+' / 6'
  }
  function enterVigil(zone){
    const s=storyLevel,T=vigilPack.TIME;s.zone=zone;s.age=0;s.speed=0;s.fade=1;s.page=null;s.voice=null;s.open=false;s.stalks=[];s.rails=[];s.pan=zone===3?140:0;t=s.now=[0,T.ward,T.garden,T.room][zone];
    stageHazards=[];enemies.length=enemyShots.length=0;stageCue=null;
    s.lamps=zone===3?[{at:605,page:-1,since:-1,level:0}]:vigilArt.lampsOf(zone===2?3:0);s.waves=zone===3?[]:vigilWaves(zone===2?'garden':'ward');s.speakers=zone===2?vigilSpeakers():[];s.read=[0,0,3,6][zone];
    if(zone===3)s.step='arrive';if(zone>1)saveRunCheckpoint('mission')
  }
  function skipVigilPart(){
    const s=storyLevel;endRadio();radio.queue.length=0;stageHazards=[];
    if(s.zone===0){enterVigil(1);return}
    if(s.zone===3){if(s.step==='arrive')s.age=9;else s.exit=true;return}
    enemies.length=enemyShots.length=0;if(s.page){s.page.mode='read';s.page.age=99;return}
    const next=s.lamps.find(l=>l.page>=0&&!l.done);s.pan=next?next.at-vigilPack.READ_X:VIGIL_END;s.speed=0;s.waves=s.waves.filter(w=>w.at>s.pan);if(!next){for(const on of ['words','funeral']){s.marks.add(on);for(const call of vigilPack.calls)if(call.on===on)radio.sent.add(call.voice)}s.age=99;s.done=9}
    for(const l of s.lamps)if(l.at-s.pan<560&&l.since<0)l.since=2
  }
  function updateVigil(dt){
    const s=storyLevel,T=vigilPack.TIME;s.now=t;s.age+=dt;
    if(s.zone===0){
      s.open=t>7.5&&t<T.ward-6;s.fade=clamp((t-T.ward+2.3)/2,0,1);
      if(!s.greeted&&t>5){s.greeted=true;addVigilHazard('watch',vigilPack.stage.zones[0].labels.watch);setStageCue('OLD GUARD BUOYS','STAY OUT OF THEIR LIGHT.',3.6)}
      if(t>=T.ward)enterVigil(1)
    }else if(s.zone<3)updateVigilWalk(dt);
    else updateVigilLast(dt);
    if(storyLevel!==s||state!=='playing')return;
    if(s.zone&&!s.leaving)s.fade=Math.max(0,s.fade-dt/1.3);
    updateVigilVoice(dt);
    s.stalks=enemies.filter(e=>!e.dead&&e.vigil?.kind==='stalk').map(e=>({x:e.x,y:e.y,rx:e.vigil.px-s.pan,ry:e.vigil.top?-14:H+14,sway:e.vigil.age}));
    s.rails=enemies.filter(e=>!e.dead&&e.vigil?.kind==='rail').map(e=>({x:e.x,y:e.y,aim:e.vigil.aim>0&&!s.voice?1-e.vigil.aim/.62:0}));
    const hush=s.voice?.12:s.page?.22:s.zone===3?boss||s.step==='fight'?1:s.step==='after'?.2:.12:s.zone===0?.6:s.lamps.some(l=>l.page>=0&&!l.done)?.7:.25;
    if(Math.abs(hush-s.hush)>.004){s.hush+=clamp(hush-s.hush,-dt*.9,dt*.6);applyMusicVolume()}
  }
  function updateVigilWalk(dt){
    const s=storyLevel,next=s.lamps.find(l=>l.page>=0&&!l.done),stop=next?next.at-vigilPack.READ_X:VIGIL_END,left=stop-s.pan;
    const goal=s.page?0:Math.min(52,left*1.7+3);s.speed+=clamp(goal-s.speed,-110*dt,46*dt);s.pan=Math.min(stop,s.pan+Math.max(0,s.speed)*dt);
    // One lamp after another, as she comes near.
    for(const l of s.lamps){
      const x=l.at-s.pan;if(l.since<0&&(x<player.x+(l.page>=0?400:290)||x<vigilPack.READ_X+130)&&x<W-20){l.since=0;vigilPack.sounds.lamp(sfx,l.page>=0)}
      if(l.since>=0){l.since+=dt;l.level=vigilArt.flicker(l.since,settings.reducedMotion)}
    }
    s.open=!s.page&&left>250&&s.pan>40&&!!next;
    while(s.waves.length&&s.pan>=s.waves[0].at){const wave=s.waves.shift();if(left>150)sendVigil(wave.kind)}
    // Between the authored attacks, an empty corridor can send a small native
    // Vigil formation. Pages, voice moments and room exits stay protected.
    const patrol=s.open&&!s.voice&&s.speed>20&&left>340&&
      (!s.waves.length||s.waves[0].at-s.pan>180)&&fieldPatrolClear();
    s.patrolWait=patrol?(s.patrolWait??3)-dt:3;
    if(s.patrolWait<=0){sendVigil(s.zone===1?'vee':'pack');s.patrolWait=3}
    if(left<120||s.page||!next)for(const e of enemies)if(!e.dead){e.cool=Math.max(e.cool,3);if(e.vigil&&e.vigil.kind!=='gone'){e.vigil={kind:'gone',age:0,vx:-60}}}
    if(next&&left<=.6&&!s.page){s.page={lamp:next,i:next.page,mode:'wait',age:0,show:0}}
    if(s.page)updateVigilPage(dt);
    if(!next&&!s.page){
      // The last stretch of a room is quiet. Somebody has to say something first.
      s.done=(s.done||0)+dt;const line=s.zone===1?'words':'funeral';if(s.done>.9)s.marks.add(line);
      if(s.pan>=VIGIL_END-1&&(vigilHeard(line)&&s.done>2||s.done>16)){s.leaving=(s.leaving||0)+dt;s.fade=clamp(s.leaving/1.2,0,1);if(s.leaving>1.3){s.leaving=0;s.done=0;enterVigil(s.zone+1)}}
    }
  }
  function updateVigilPage(dt){
    const s=storyLevel,p=s.page,x=p.lamp.at-s.pan,near=Math.abs(player.x-x)<88&&player.y>150&&player.y<440,page=vigilPack.pages[p.i];p.age+=dt;
    if(p.mode==='wait'){
      if(p.age>1.4&&!s.taught){s.taught=true;setStageCue('A PAGE OF NOTES','FLY INTO THE LIGHT TO READ IT.',4)}
      if(near&&p.age>.45||p.age>10){p.mode='read';p.age=0;s.read=Math.max(s.read,p.i+1);stageCue=null;enemyShots.length=0;for(const h of stageHazards)if(h.type==='bulkhead')h.back=true;else h.dead=true;vigilPack.sounds.paper(sfx)}
      return
    }
    player.inv=Math.max(player.inv,.2);
    if(p.mode==='read'){
      p.show=Math.min(1,p.show+dt/(settings.reducedMotion?.01:.42));
      const need=2.2+page.text.length*.056;if(p.age>need&&(!near||p.age>need+4)||p.age>1.5&&player.x>x+225){p.mode='away';p.age=0;vigilPack.sounds.paper(sfx)}
    }else{
      p.show=Math.max(0,p.show-dt/(settings.reducedMotion?.01:.3));if(p.show===0){
        p.lamp.done=true;s.page=null;wildHazards.clock=Math.max(wildHazards.clock,.8);
        // Now she knows what the speakers are for.
        if(p.i===4){for(const sp of s.speakers)sp.live=true;setStageCue('AN OLD SPEAKER','SHOOT IT. IT PLAYS YOUR VOICE.',5)}
      }
    }
  }
  function updateVigilVoice(dt){
    const s=storyLevel;
    for(const sp of s.speakers){
      sp.rest=Math.max(0,sp.rest-dt);const x=sp.at-s.pan;if(!sp.live||sp.rest>0||s.voice||x<30||x>W-14)continue;
      for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-x,shot.y-sp.y)<34+shot.r){
        shot.dead=true;s.voices++;s.voice={age:0,long:VOICE_LONG,from:sp,x,y:sp.y};sp.rest=VOICE_LONG+VOICE_REST;vigilPack.sounds.voice(sfx);vigilPack.sounds.turn(sfx);if(stageCue?.kicker==='AN OLD SPEAKER')stageCue=null;break
      }
    }
    const v=s.voice;if(v){v.age+=dt;v.x=v.from.at-s.pan;if(v.age>=v.long||v.x<-60){s.voice=null;vigilPack.sounds.turn(sfx)}}
    for(const e of enemies){
      if(!e.vigil||e.dead)continue;const far=v?Math.hypot(e.x-v.x,e.y-v.y):0,on=v&&e.x<W+16&&v.age>far/950;
      e.about=clamp((e.about||0)+(on?dt:-dt)*(settings.reducedMotion?99:3.4),0,1);
      // They drift toward it, and stop a little way off, like people at a door.
      if(on&&e.vigil.kind!=='stalk'&&far>130){const go=Math.min(30,far-130)*dt*1.5;e.x+=(v.x-e.x)/far*go;e.y+=(v.y+40-e.y)/far*go}
    }
  }
  function vigilShip(type,x,y,vigil,extra={}){return zoneEnemy(type,x,y,{speed:0,cool:99,about:0,vigil:{age:0,...vigil},...extra})}
  function sendVigil(kind){
    const s=storyLevel,crowdOut=enemies.filter(e=>!e.dead&&e.x>-20).length;if(crowdOut>7)return;
    if(kind==='line'){spawnZoneBeat({kind:'procession',count:6,y:rand(.38,.62),flip:Math.random()<.5});return}
    if(kind.startsWith('rail')){for(let i=0;i<(+kind[4]||1);i++){const e=vigilShip('drone',W+36+i*120,78,{kind:'rail',drops:0,wait:.7+i*.8,aim:0,side:i?70:-20});e.hp=e.maxHp=e.hp*1.5}return}
    if(kind==='vee'){const row=rand(.36,.64)*H;for(let i=0;i<5;i++){const k=i-2;vigilShip('wing',W+40+Math.abs(k)*46,row+k*44,{kind:'glide',row:row+k*44,vx:-138,sway:16,off:0},{cool:Math.abs(k)===1?1.2+.5*i:99})}return}
    if(kind==='pack'){for(let i=0;i<4;i++){const row=H*(.2+.2*i)+rand(-22,22);vigilShip(i%2?'drone':'wing',W+40+i*74,row,{kind:'glide',row,vx:-104,sway:34,off:i*1.7},{cool:1+i*.55})}return}
    if(kind.startsWith('stalk')){const n=+kind[5]||2,first=rand(0,1)<.5;for(let i=0;i<n;i++){const top=(i%2===0)===first;const e=vigilShip('drone',0,0,{kind:'stalk',top,px:s.pan+rand(560,640)+i*150,reach:rand(150,205),wait:1.5+i*.7,grow:-i*.35,off:rand(0,6)});e.hp=e.maxHp=e.hp*1.35;e.x=e.vigil.px-s.pan;e.y=top?-30:H+30}return}
    if(kind==='crowd'){for(let i=0;i<9;i++){const ring=i%3,row=Math.floor(i/3);vigilShip(i%4===1?'drone':'wing',W+50+ring*50+row*36,H*(.2+.3*row)+ring*14,{kind:'crowd',slot:[640+ring*92+(row===1?-46:0),104+row*128+ring*24],off:i*.9,stay:12.5,leave:i*.32},{cool:2.1+i*.42})}}
  }
  function updateVigilShip(e,dt){
    const k=e.vigil,s=storyLevel;if(!s||s.art!==vigilArt){e.dead=true;return}k.age+=dt;
    if(k.kind==='gone'){k.vx-=430*dt;e.x+=k.vx*dt;if(e.x<-40)e.x=-100;return}
    if(k.kind==='rail'){
      // It rides the ceiling rail, stops above her and lets three shots fall.
      if(k.drops>=3){e.x-=210*dt;if(e.x<-40)e.x=-100;return}
      k.wait-=dt;
      if(k.aim>0){k.aim-=dt;if(k.aim<=0){k.aim=0;k.drops++;k.wait=rand(.9,1.3);vigilPack.sounds.rail(sfx);for(const [lean,speed] of [[0,330],[-.2,285],[.2,285]])fireFrom(e.x,e.y+16,Math.PI/2+lean,speed)}return}
      const goal=clamp(player.x+k.side,70,W-60),dx=goal-e.x;e.x+=clamp(dx*2.6,-215,215)*dt;if(k.wait<=0&&Math.abs(dx)<34&&e.x<W-20)k.aim=.62
    }else if(k.kind==='glide'){
      e.x+=k.vx*dt;const goal=clamp(k.row+Math.sin(k.age*1.7+k.off)*k.sway,52,H-52);e.y+=clamp((goal-e.y)*4,-110,110)*dt;updateOrdinaryEnemyFire(e,dt);if(e.x<-40)e.x=-100
    }else if(k.kind==='stalk'){
      k.grow+=dt/1.1;const up=smoothStep(k.grow),x=k.px-s.pan,reach=k.reach*up;e.x=x+Math.sin(k.age*1.15+k.off)*24*up;e.y=k.top?-30+(reach+30)*1:H+30-(reach+30);if(k.grow<0)e.y=k.top?-40:H+40;
      if(up>=1){k.wait-=dt;if(k.wait<=0&&e.x>player.x-30&&e.x<W-30){k.wait=rand(2.3,3);const a=Math.atan2(player.y-e.y,player.x-e.x);for(const lean of [-.2,0,.2])fireFrom(e.x,e.y,a+lean,178);e.recoil=.14;sfx.enemyShot(false)}}
      if(e.x<-40)e.x=-100
    }else if(k.kind==='crowd'){
      if(k.age<k.stay){const gx=k.slot[0]+Math.sin(k.age*.8+k.off)*13,gy=k.slot[1]+Math.cos(k.age*1.05+k.off)*15,dx=gx-e.x,dy=gy-e.y,far=Math.hypot(dx,dy)||1,go=Math.min(far,clamp(far*2.4,20,260)*dt);e.x+=dx/far*go;e.y+=dy/far*go;if(k.age>1.4)updateOrdinaryEnemyFire(e,dt)}
      else if(k.age>k.stay+k.leave){k.vx=Math.max(-330,(k.vx||0)-420*dt);e.x+=k.vx*dt;if(e.x<-40)e.x=-100}
    }
  }
  function updateVigilLast(dt){
    const s=storyLevel,sound=vigilPack.sounds,lamp=s.lamps[0],calm=settings.reducedMotion;
    if(s.step==='arrive'){
      if(s.age>1.6&&!s.stirred){s.stirred=true;sound.stir(sfx)}
      s.stir=clamp((s.age-1.6)/1.6,0,1);if(s.age>3.9){s.step='fight';s.age=0;makeEpicBoss(1);boss.hp=boss.max=Math.round(boss.max*.7);s.hush=1;applyMusicVolume()}
    }else if(s.step==='fight')s.stir=Math.max(0,s.stir-dt);
    else if(s.step==='after'){
      player.inv=Math.max(player.inv,.5);if(!s.withering){s.withering=true;sound.wither(sfx);playLevelMusic()}
      s.wither=clamp(s.age/3.2,0,1);
      if(s.age>3.7&&lamp.since<0){lamp.since=0;sound.lamp(sfx,true)}if(lamp.since>=0){lamp.since+=dt;lamp.level=vigilArt.flicker(lamp.since,calm)}
      if(s.age>5.6)s.marks.add('chair');if(s.age>9&&!s.told&&vigilHeard('chair')){s.told=true;setStageCue('THE WAY OUT IS OPEN','FLY RIGHT WHEN YOU ARE READY.',5)}
      s.pan+=(clamp(140+140*smoothStep((player.x-420)/380),0,280)-s.pan)*Math.min(1,dt*1.6);
      if(s.age>6&&player.x>W-150&&!s.exit||s.age>8&&vigilHeard('chair')&&s.age-(s.quiet??=s.age)>7)s.exit=true;
      if(s.exit){s.out=(s.out||0)+dt;player.x+=(W-40-player.x)*Math.min(1,dt*1.8);player.y+=(290-player.y)*Math.min(1,dt*1.6);s.fade=smoothStep((s.out-.4)/1.3);s.leaving=1;if(s.out>1.9)finishVigil()}
    }
  }
  function vigilBossDown(b){
    const s=storyLevel;player.lootSurge=0;
    if(!bossLab){if(runStats)runStats.epicBosses++;score+=6000+wave*400;awardPart(b,'boss');saveProfile('PROGRESS AUTOSAVED')}
    epicHeavies=[];player.hp=Math.min(player.maxHp,player.hp+3);
    victoryDelay=defeatMoment(b,1.7,()=>{victoryDelay=null;if(storyLevel!==s)return;s.step='after';s.age=0})
  }
  function finishVigil(){
    const s=storyLevel,voices=s.voices;storyLevel=null;applyMusicVolume();clearInput();
    if(bossLab){openBossLab('LONG VIGIL COMPLETE / SIX PAGES READ / HER VOICE PLAYED '+voices+(voices===1?' TIME':' TIMES'));return}
    if(storyLevelDone('vigil'))return;
    enemies.length=enemyShots.length=shots.length=0;pickups.length=0;
    storyLevel=embassyArt?newStoryLevel(0,'embassy'):null;
    wave=8;t=0;spawn=1;miniBossSpawned=false;beginStage();playLevelMusic();saveRunCheckpoint('mission');
    if(!storyLevel)theater?.startBefore(wave,()=>canvas.focus?.({preventScroll:true}))
  }
  // The lab still guards itself, cleans itself and shuts itself. Every danger is announced first.
  function addVigilHazard(kind,label){
    const s=storyLevel;if(!s||s.art!==vigilArt)return false;const live=stageHazards.filter(h=>!h.dead),some=type=>live.some(h=>h.type===type);
    if(kind==='watch'){
      if(some('watch'))return false;const high=Math.random()<.5;
      for(let i=0;i<2;i++){const upper=(i===0)===high;stageHazards.push({type:'watch',label,x:W+40+i*250,y:upper?rand(110,160):H-rand(130,180),r:21,speed:84,hp:7,aim:Math.PI,turn:upper?-.55:.55,long:345,half:.19,seen:0,lock:null,flash:0,rest:.6,life:22,phase:rand(0,3),color:'#bfe4ff'})}return true
    }
    if(kind==='floes'){
      if(live.filter(h=>h.type==='debris').length>2)return false;let y=clamp(player.y+rand(-50,50),90,H-90);
      for(let i=0;i<5;i++){stageHazards.push({type:'debris',variant:'floe',label,x:W+40+i*92,y,r:rand(15,25),speed:rand(112,138),vy:rand(-16,16),rot:rand(0,6),vr:rand(-.9,.9),hp:2.4,life:14,phase:rand(0,7),seed:Math.floor(rand(0,900)),color:'#cfeaff'});y+=(y<H/2?1:-1)*rand(110,190);y=clamp(y,70,H-70)}return true
    }
    if(some('bulkhead')||some('clean'))return false;
    if(kind==='bulkhead'){
      let gapY=rand(150,H-160);if(Math.abs(gapY-player.y)<80)gapY=player.y<H/2?rand(330,H-160):rand(150,220);
      stageHazards.push({type:'bulkhead',label,x:W+50,y:gapY,gapY,gap:158,wide:46,topEdge:34,lowEdge:H-34,shut:0,closing:false,r:20,speed:146,life:14,phase:0,color:'#ff7a5a'});return true
    }
    if(kind==='clean'){const half=player.y>H/2?1:0;stageHazards.push({type:'clean',label,x:W/2,y:half?H*.75:H*.25,half,round:0,warn:1.7,full:1.7,active:0,long:1.15,r:10,speed:0,life:12,phase:0,color:'#d9b0ff'});vigilPack.sounds.tubes(sfx);return true}
    if(kind==='pods'){if(some('pod'))return false;let y=clamp(player.y+rand(-30,30),110,H-110);for(let i=0;i<3;i++){stageHazards.push({type:'pod',label,x:W+40+i*165,y,r:17,hp:2,speed:98,fuse:-1,full:.85,life:14,phase:rand(0,7),color:'#a6ff5a'});y+=(y<H/2?1:-1)*rand(120,190);y=clamp(y,100,H-100)}return true}
    return false
  }
  function updateVigilHazard(h,dt){
    const s=storyLevel,sound=vigilPack.sounds;if(!s||s.art!==vigilArt){h.dead=true;return}
    if(h.type==='watch'){
      h.x-=h.speed*dt;h.flash=Math.max(0,h.flash-dt);h.rest=Math.max(0,h.rest-dt);
      for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r){h.hp-=shot.d;h.flash=.1;if(shot.pierce>0)shot.pierce--;else shot.dead=true;if(h.hp<=0){h.dead=true;particlesAt(h.x,h.y,'#ffcf9a',18,170);debrisAt(h.x,h.y,'#8b9896',7,.8);sfx.enemyBreak(false);return}}
      if(h.lock){h.lock.time-=dt;if(h.lock.time<=0){h.lock.shots++;h.lock.time=.1;fireFrom(h.x+Math.cos(h.lock.angle)*20,h.y+Math.sin(h.lock.angle)*20,h.lock.angle,430,5);sfx.enemyShot(false);if(h.lock.shots>=3){h.lock=null;h.seen=0;h.rest=1.5}}return}
      h.aim=Math.PI+h.turn*.5+Math.sin(h.phase*.95)*.78;
      const dx=player.x-h.x,dy=player.y-h.y,far=Math.hypot(dx,dy),off=Math.abs(Math.atan2(Math.sin(Math.atan2(dy,dx)-h.aim),Math.cos(Math.atan2(dy,dx)-h.aim))),caught=h.x<W&&h.rest<=0&&far<h.long&&off<h.half+.04;
      const was=h.seen;h.seen=clamp(h.seen+(caught?dt/.62:-dt/.9),0,1);if(was<.05&&h.seen>=.05)sound.seen(sfx);
      if(h.seen>=1)h.lock={angle:Math.atan2(dy,dx),time:.6,shots:0};
      if(far<h.r+player.r*.7){h.dead=true;strikeStageHazard(h)}if(h.x<-60)h.dead=true
    }else if(h.type==='bulkhead'){
      if(h.back){h.shut=Math.max(0,h.shut-dt*2);const u=h.shut*h.shut;h.topEdge=(h.gapY-h.gap/2)*u;h.lowEdge=H-(H-h.gapY-h.gap/2)*u;if(!h.shut)h.dead=true;return}
      h.x-=h.speed*dt;if(!h.closing&&h.x<player.x+330){h.closing=true;sound.motor(sfx)}
      if(h.closing&&h.shut<1){h.shut=Math.min(1,h.shut+dt/1.05);if(h.shut===1){sound.door(sfx);if(!settings.reducedMotion)shake=Math.max(shake,4)}}
      const u=h.shut*h.shut;h.topEdge=34+(h.gapY-h.gap/2-34)*u;h.lowEdge=H-34-(H-34-h.gapY-h.gap/2)*u;
      if(Math.abs(player.x-h.x)<h.wide/2+player.r*.55&&(player.y-player.r*.5<h.topEdge||player.y+player.r*.5>h.lowEdge))strikeStageHazard(h);if(h.x<-60)h.dead=true
    }else if(h.type==='clean'){
      if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(!h.warn){h.active=h.long;sound.burn(sfx)}return}
      h.active-=dt;const top=h.half?H/2+8:-50,low=h.half?H+50:H/2-8;
      if(h.active>.08){for(const e of enemies)if(!e.dead&&e.x<W&&e.y>top&&e.y<low){e.hitFlash=.08;e.hp=Math.max(0,e.hp-3*dt);if(e.hp<=0)defeatEnemy(e)}if(player.y>top&&player.y<low)strikeStageHazard(h)}
      if(h.active<=0){if(h.round++>0){h.dead=true;return}h.half=1-h.half;h.y=h.half?H*.75:H*.25;h.warn=h.full=1.5;sound.tubes(sfx)}
    }else{
      h.x-=h.speed*dt;h.y+=Math.sin(h.phase*1.6)*10*dt;
      for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r+2){h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;if(h.hp<=0){h.dead=true;particlesAt(h.x,h.y,'#c8ff8a',14,120);sound.pop(sfx);return}}
      if(h.fuse<0&&Math.hypot(player.x-h.x,player.y-h.y)<172)h.fuse=h.full;
      if(h.fuse>=0){h.fuse=Math.max(0,h.fuse-dt);if(h.fuse===0){h.dead=true;sound.pop(sfx);particlesAt(h.x,h.y,'#ff9ab0',16,130);const from=Math.atan2(player.y-h.y,player.x-h.x)+Math.PI/8;for(let i=0;i<8;i++)fireFrom(h.x,h.y,from+i*Math.PI/4,122,5)}}
      if(!h.dead&&Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.6){h.dead=true;strikeStageHazard(h)}if(h.x<-40)h.dead=true
    }
  }
  // ---- Silent Embassy -----------------------------------------------------
  // The fleet has no orders. A dead ship does nothing at all until somebody shoots it.
  // Then it answers once, out of habit, and never again.
  const HUSK_LANES=[104,212,322,430],HUSK_WARN=.75;
  const embassyIn=()=>!!embassyArt&&storyLevel?.art===embassyArt;
  function newEmbassy(clock=0){
    const T=embassyPack.TIME,zone=clock>=T.court?2:clock>=T.strings?1:0;
    return{stage:embassyPack.stage,pack:embassyPack,art:embassyArt,now:clock,began:clock,zone,phase:'',step:zone===2?'arrive':'fly',age:0,fade:zone?1:0,dark:0,open:false,pace:[3.4,5.4],husks:[],strings:[],next:zone?1.2:3.2,row:0,bag:[],order:null,orders:zone,answers:0,notes:0,
      gesture:null,turns:-1,wreck:null,seat:null,beam:0,marks:new Set(),hush:.35,saved:clock>0}
  }
  const embassyHeard=on=>{const all=embassyPack.calls.filter(call=>call.on===on);return all.every(call=>radio.sent.has(call.voice))&&radio.current?.on!==on&&!radio.queue.some(call=>call.on===on)};
  function embassyObjective(){const s=storyLevel;if(s.zone<2)return s.order?s.zone?'STAY BETWEEN THE STRINGS':'STAY BETWEEN THE ROWS':'FIND WHO GAVE THE ORDERS';return s.step==='after'?'IT IS OPEN':'THE EMPTY COURT'}
  function enterEmbassy(zone){
    const s=storyLevel,T=embassyPack.TIME;s.zone=zone;s.age=0;s.fade=1;s.open=false;s.husks=[];s.strings=[];s.order=null;s.next=1.2;s.bag=[];s.orders=zone;t=s.now=[0,T.strings,T.court][zone];
    stageHazards=[];enemies.length=enemyShots.length=0;stageCue=null;if(zone===2)s.step='arrive';saveRunCheckpoint('mission')
  }
  function skipEmbassyPart(){
    const s=storyLevel;endRadio();radio.queue.length=0;stageHazards=[];for(const call of embassyPack.calls)if(call.on==='quiet')radio.sent.add(call.voice);
    if(s.zone<2){enterEmbassy(s.zone+1);return}
    if(s.step==='arrive'){s.age=Math.max(s.age,6);s.marks.add('chair');for(const call of embassyPack.calls)if(call.on==='chair')radio.sent.add(call.voice)}else s.exit=true
  }
  function addHusk(kind,x,y,extra={}){
    const big=kind>2,size=big?rand(178,214):[66,62,70][kind],hp=(big?30:2.6)*sectorThreat().healthScale;
    const h={kind,big,x,y,size,r:big?size*.27:16,rot:0,vr:0,vx:0,vy:0,hp,lit:0,flash:0,about:0,turn:0,state:'dead',fuse:0,full:HUSK_WARN,aim:Math.PI,fan:[0],color:'#ff8fc4',type:'husk',...extra};storyLevel.husks.push(h);return h
  }
  // How far a point is from a hull. Below one is inside it.
  function huskGap(h,x,y,pad=0){
    if(!h.big)return Math.hypot(x-h.x,y-h.y)/(h.r+pad);
    const c=Math.cos(h.rot),s=Math.sin(h.rot),dx=x-h.x,dy=y-h.y;return Math.hypot((dx*c+dy*s)/(h.size*.42+pad),(dy*c-dx*s)/(h.size*.27+pad))
  }
  function wakeHusk(h,orders=false){
    if(h.state!=='dead')return;const s=storyLevel;h.state=orders?'ordered':'woken';h.fuse=h.full=orders?.62:h.big&&!h.hangs?.95:HUSK_WARN;
    if(orders){h.aim=Math.PI+h.rot;h.fan=[0]}
    else{h.aim=Math.atan2(player.y-h.y,player.x-h.x);h.fan=h.hangs?[-.22,0,.22]:h.big?[-.36,-.18,0,.18,.36]:[0];h.turn=!h.hangs&&player.x>h.x+30?1:0}
    if(!orders||s.now-(s.lastWake||0)>.12){s.lastWake=s.now;embassyPack.sounds.wake(sfx,h.big)}
  }
  function fireHusk(h){
    const s=storyLevel;h.state='spent';s.answers++;const x=h.x+Math.cos(h.aim)*h.size*.3,y=h.y+Math.sin(h.aim)*h.size*.3;
    for(const lean of h.fan)fireFrom(x,y,h.aim+lean,h.big?205:h.fan.length>1?212:248,5,{husk:h});if(s.now-(s.lastAnswer||0)>.08){s.lastAnswer=s.now;embassyPack.sounds.answer(sfx,h.big)}embassyPack.sounds.sleep(sfx,h.big)
  }
  function breakHusk(h){h.dead=true;particlesAt(h.x,h.y,'#9fb6cc',h.big?30:12,150);debrisAt(h.x,h.y,'#5d6c7c',h.big?16:6,h.big?1.3:.8);embassyPack.sounds.broken(sfx)}
  function updateHusks(dt){
    const s=storyLevel,calm=settings.reducedMotion;
    for(const h of s.husks){
      h.x+=(h.vx-(h.speed??74))*dt;h.y+=h.vy*dt;h.rot+=h.vr*dt;h.flash=Math.max(0,h.flash-dt);h.about=clamp(h.about+(h.turn?dt:-dt)*(calm?99:3.2),0,1);
      if(h.falls){h.vy+=h.falls*330*dt;if(h.y>H+120||h.y<-120)h.dead=true;
        for(const e of enemies)if(!e.dead&&e.crushed!==h&&Math.hypot(e.x-h.x,e.y-h.y)<e.r+h.r+6){e.crushed=h;e.hitFlash=.12;e.hp=Math.max(0,e.hp-8);if(e.hp<=0)defeatEnemy(e)}}
      if(h.fuse>0){h.fuse=Math.max(0,h.fuse-dt);h.lit=clamp(1-h.fuse/h.full,.12,1);if(!h.fuse)fireHusk(h)}else if(h.state!=='dead')h.lit=Math.max(0,h.lit-dt*.95);
      for(const shot of shots){if(shot.dead||h.dead||h.x>W+h.size*.3||huskGap(h,shot.x,shot.y,shot.r)>1)continue;
        h.hp-=shot.d;h.flash=.09;if(shot.pierce>0&&!h.big)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,'#a9bed2',3,70);wakeHusk(h);if(h.hp<=0){if(h.big)h.hp=0;else breakHusk(h)}}
      // A big hull stops everything that is fired at it. That makes it the only cover out here.
      if(h.big)for(const shot of enemyShots)if(!shot.dead&&shot.husk!==h&&huskGap(h,shot.x,shot.y)<.94){shot.dead=true;particlesAt(shot.x,shot.y,'#ff9ac0',3,60)}
      if(!h.dead&&player.inv<=0&&huskGap(h,player.x,player.y,player.r*.55)<1){h.hit=false;strikeStageHazard(h);if(state!=='playing')return;h.vy+=Math.sign(h.y-player.y||1)*(h.big?14:60);h.vr+=h.big?.12:1.1;wakeHusk(h)}
      if(h.x<-h.size*.7)h.dead=true
    }
    s.husks=s.husks.filter(h=>!h.dead)
  }
  function updateStrings(dt){
    const s=storyLevel,sound=embassyPack.sounds;
    for(const q of s.strings){
      const was=q.x;q.x-=92*dt;q.shake=Math.max(0,q.shake-dt*.8);
      const h=q.ship;if(h&&!h.dead){h.x=q.x+(settings.reducedMotion?0:Math.sin(q.shake*46)*4*q.shake);if(q.side==='top')q.y1=h.y-h.size*.34;else q.y0=h.y+h.size*.34}else if(h){q.kind='silent';q.ship=null}
      const side=Math.sign(player.x-q.x)||1;if(q.beside===undefined)q.beside=side;
      if(side!==q.beside){q.beside=side;if(player.y>q.y0-4&&player.y<q.y1+4){q.shake=1;if(q.kind==='loaded'){sound.twang(sfx);wakeHusk(h)}else{s.notes++;sound.pluck(sfx,q.note)}}}
      if(q.kind==='loaded')for(const shot of shots){
        if(shot.dead||(shot.px??shot.x)>q.x&&shot.x>q.x||shot.x<Math.min(q.x,was)-shot.r||(shot.px??shot.x)<q.x&&shot.x<q.x-shot.r||shot.y<q.y0||shot.y>q.y1)continue;
        shot.dead=true;q.hp--;q.shake=Math.max(q.shake,.7);particlesAt(q.x,shot.y,'#e8b8dc',4,80);
        if(q.hp<=0){sound.snap(sfx);h.falls=q.side==='top'?1:-1;h.vr=(h.x%2>1?1:-1)*.9;h.speed=64;q.dead=true;break}
      }
      if(q.x<-20)q.dead=true
    }
    s.strings=s.strings.filter(q=>!q.dead)
  }
  function hangHusk(side,x,y,kind){
    const s=storyLevel,ship=addHusk(kind,x,y,{hangs:true,rot:side==='top'?-Math.PI/2:Math.PI/2,size:84,r:22,hp:6*sectorThreat().healthScale});
    s.strings.push({kind:'loaded',side,x,y0:side==='top'?-10:y+28,y1:side==='top'?y-28:H+10,note:0,shake:0,hp:3,seed:rand(0,9),ship})
  }
  function habitShip(type,x,y,habit){const e=zoneEnemy(type,x,y,{speed:0,cool:99,telegraphFire:true,fireAnim:0,fireReleased:false,habit:{age:0,...habit}});return e}
  // Some never stopped. They still fly their last patrol and fire on the beat, at nobody.
  function updateHabit(e,dt){
    const k=e.habit;if(!embassyIn()){e.dead=true;return}k.age+=dt;
    if(k.kind==='march')e.x-=98*dt;
    else{k.cx-=70*dt;const a=k.turn+k.age*1.15*(settings.reducedMotion?.7:1);e.x=k.cx+Math.cos(a)*k.wide;e.y=k.cy+Math.sin(a)*k.high}
    const beat=(k.age+k.beat)%k.every,tell=.5;
    if(beat>=k.every-tell){e.fireAnim=(beat-k.every+tell)/tell*.42;e.fireReleased=false;k.ready=true}
    else if(k.ready){k.ready=false;e.fireAnim=0;e.fireReleased=true;if(e.x<W-10&&e.x>60){fireFrom(e.x-14,e.y,Math.PI,212);e.recoil=.14;if(storyLevel.now-(storyLevel.lastBeat||0)>.05){storyLevel.lastBeat=storyLevel.now;sfx.enemyShot(false)}}}
    if(e.x<-50&&(k.kind==='march'||k.cx<-120))e.x=-100
  }
  // The last order anybody gave. It is still travelling through the fleet, and everything it touches fires once.
  function startOrder(){const s=storyLevel;s.order={x:W+70,warn:2,full:2};s.orders++;setStageCue('THE LAST ORDER',s.zone?'STAY BETWEEN THE STRINGS.':'STAY BETWEEN THE ROWS.',3.6);embassyPack.sounds.order(sfx)}
  function updateOrder(dt){
    const s=storyLevel,o=s.order;if(!o)return;if(o.warn>0){o.warn=Math.max(0,o.warn-dt);if(!o.warn)embassyPack.sounds.front(sfx);return}
    o.x-=315*dt;for(const h of s.husks)if(h.state==='dead'&&!h.falls&&h.x>o.x&&h.x<W+20)wakeHusk(h,true);if(o.x<-260)s.order=null
  }
  function sendFleet(){
    const s=storyLevel,n=s.row++;
    if(s.now<13){
      // The first ones drift loose, so she can learn what they do.
      const y=clamp([300,150,390,250,420,130][n%6]+rand(-18,18),90,H-90);
      if(n===2){addHusk(6,W+130,H*.66,{vr:-.03,rot:.12});s.next=s.now+2.6;return}
      addHusk(n%3,W+50,y,{rot:rand(-.6,.6),vr:rand(-.16,.16)});s.next=s.now+1.35;return
    }
    if(n%5===0){const low=Math.random()<.5,at=low?1:0,y=(HUSK_LANES[at*2]+HUSK_LANES[at*2+1])/2;addHusk([3,5,7,8,9][Math.floor(rand(0,5))],W+130,y,{rot:rand(-.03,.03)});for(const lane of low?[0,1]:[2,3])addHusk(lane%3,W+130,HUSK_LANES[lane],{rot:rand(-.03,.03)});s.next=s.now+2.9;return}
    let tilted=false;HUSK_LANES.forEach((lane,i)=>{if(Math.random()<.16)return;const loose=!tilted&&Math.random()<.13;if(loose)tilted=true;addHusk(i%3,W+50+rand(-6,6),lane+(loose?rand(-14,14):rand(-3,3)),{rot:loose?(i<2?-1:1)*rand(.18,.34):rand(-.02,.02)})});s.next=s.now+2.05
  }
  function sendStrings(){
    const s=storyLevel;if(!s.bag.length){s.bag=['gate','march','harp','top','loop','bottom'];for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(rand(0,i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]]}if(!s.row)s.bag.unshift('harp','top')}
    const kind=s.bag.shift();s.row++;s.next=s.now+2.5;
    if(kind==='harp'){for(let i=0;i<5;i++)s.strings.push({kind:'silent',side:'top',x:W+30+i*44,y0:-10,y1:H+10,note:(s.tune=(s.tune||0)+1)-1,shake:0,hp:9,seed:i*1.7,ship:null});return}
    if(kind==='top'){hangHusk('top',W+60,rand(210,300),3+Math.floor(rand(0,2))*2);return}
    if(kind==='bottom'){hangHusk('bottom',W+60,rand(250,340),7+Math.floor(rand(0,3)));return}
    if(kind==='gate'){const mid=rand(190,350);hangHusk('top',W+60,mid-118,3);hangHusk('bottom',W+60,mid+118,8);s.next=s.now+3;return}
    if(kind==='march'){const row=clamp(player.y+rand(-90,90),90,H-90);for(let i=0;i<5;i++)habitShip('wing',W+40+i*62,row,{kind:'march',beat:0,every:2.1});s.next=s.now+3;return}
    const cy=rand(170,H-170);for(let i=0;i<4;i++)habitShip('drone',W+160,cy,{kind:'loop',cx:W+150,cy,wide:104,high:84,turn:i*Math.PI/2,beat:i*.7,every:2.8});s.next=s.now+3.2
  }
  function updateEmbassy(dt){
    const s=storyLevel,T=embassyPack.TIME;s.now=t;s.age+=dt;
    if(s.zone<2){
      const end=s.zone?T.court:T.strings,left=end-t;if(t>(s.zone?T.strings+2:4.4)&&!s.zone)s.marks.add('quiet');
      if(t>=(s.zone?T.strings:0)+s.next-(s.zone?0:0)&&left>9&&!s.order?.hold){if(s.zone){const base=s.now;s.now=t-T.strings;sendStrings();s.now=base}else sendFleet()}
      if(!s.greeted&&s.husks.some(h=>h.x<W-60)){s.greeted=true;setStageCue('DEAD SHIPS','THEY ONLY SHOOT BACK.',4.2)}
      if(!s.warned&&s.strings.some(q=>q.kind==='loaded'&&q.x<W-40)){s.warned=true;setStageCue('PINK STRINGS','TOUCH ONE AND THE SHIP ON IT WAKES UP.',4.6)}
      if(!s.order&&(s.zone===0?s.orders===0&&t>21||s.orders===1&&t>32.5:s.orders===1&&t>T.strings+33))startOrder();
      const next=s.zone?s.orders===1?T.strings+33:1e9:s.orders===0?21:s.orders===1?32.5:1e9;s.open=left>8&&!s.order&&t>(s.zone?T.strings+5:9)&&t<next-3.5;
      updateOrder(dt);updateHusks(dt);if(state!=='playing')return;updateStrings(dt);
      s.fade=left<1.7?clamp(1-(left-.25)/1.4,0,1):Math.max(0,s.fade-dt/1.3);
      if(left<=0){enterEmbassy(s.zone+1);return}
    }else updateCourt(dt);
    if(storyLevel!==s||state!=='playing')return;
    const hush=s.zone<2?s.order?.2:.42:s.step==='arrive'?.08:s.step==='fight'?1:.1;
    if(Math.abs(hush-s.hush)>.004){s.hush+=clamp(hush-s.hush,-dt*.9,dt*.6);applyMusicVolume()}
  }
  function updateCourt(dt){
    const s=storyLevel,sound=embassyPack.sounds;
    if(s.gesture){s.gesture.age+=dt;if(s.gesture.age>=s.gesture.long)s.gesture=null}
    if(s.step==='arrive'){
      s.fade=Math.max(0,s.fade-dt/1.6);player.inv=Math.max(player.inv,.3);if(s.age>.4&&!s.loaded){s.loaded=true;preloadBossAssets(9)}
      if(s.age>1.7&&!s.turned){s.turned=true;sound.turn(sfx);if(!settings.reducedMotion)shake=Math.max(shake,5)}
      if(s.age>4.1)s.marks.add('chair');
      if(s.age>5.4&&(embassyHeard('chair')||s.age>19)){
        s.step='fight';s.age=0;s.fade=0;makeEpicBoss(0);boss.hp=boss.max=Math.round(boss.max*.7);boss.x=embassyPack.HOME[0];boss.y=embassyPack.HOME[1];boss.intro=1.5;s.turns=boss.attackCycle;s.hush=1;applyMusicVolume()
      }
    }else if(s.step==='fight'){
      if(!boss)return;if(s.age>1.4)s.marks.add('named');if(boss.hp<=boss.max*.5&&(embassyHeard('named')||s.age>40))s.marks.add('half');
      // She still conducts. The light goes out over all of them, and nothing comes back.
      if(boss.attackCycle!==s.turns){s.turns=boss.attackCycle;if(!s.gesture||s.gesture.age>.8){s.gesture={age:0,long:2};sound.gesture(sfx)}}
    }else{
      player.inv=Math.max(player.inv,.5);s.beam=clamp((s.age-1.6)/1.4,0,1);
      const blink=Math.floor(s.now/1.5);if(blink!==s.blinked&&s.age>2){s.blinked=blink;sound.blink(sfx)}
      // Her light finds the chair. What they say to each other is the film Keep Recording.
      if(s.age>6)s.exit=true;
      if(s.exit){s.out=(s.out||0)+dt;s.dark=smoothStep((s.out-.3)/1.5);if(s.out>2.1)finishEmbassy()}
    }
  }
  function embassyBossDown(b){
    const s=storyLevel;player.lootSurge=0;const x=b.x,y=b.y;
    if(!bossLab){if(runStats)runStats.epicBosses++;score+=6000+wave*400;awardPart(b,'boss');saveProfile('PROGRESS AUTOSAVED')}
    epicHeavies=[];player.hp=Math.min(player.maxHp,player.hp+3);embassyPack.sounds.fall(sfx);
    victoryDelay=defeatMoment(b,1.1,()=>{victoryDelay=null;if(storyLevel!==s)return;s.step='after';s.age=0;s.gesture=null;s.wreck={x,y};endRadio();radio.queue.length=0;playLevelMusic()})
  }
  function finishEmbassy(){
    const s=storyLevel,answers=s.answers;storyLevel=null;applyMusicVolume();clearInput();
    // The film is the end of this level, so Dev Lab shows it too.
    if(bossLab){openBossLab('SILENT EMBASSY COMPLETE / DEAD SHIPS THAT ANSWERED '+answers);theater?.startBefore(8,()=>focusMenuControl());return}
    if(storyLevelDone('embassy'))return;
    enemies.length=enemyShots.length=shots.length=0;pickups.length=0;
    wave=8;t=0;spawn=1;miniBossSpawned=false;beginStage();playLevelMusic();saveRunCheckpoint('mission');
    theater?.startBefore(wave,()=>canvas.focus?.({preventScroll:true}))
  }
  function addEmbassyHazard(kind,label){
    const s=storyLevel;if(!embassyIn())return false;const live=stageHazards.filter(h=>!h.dead),some=type=>live.some(h=>h.type===type);
    if(kind==='derelict'){if(some('derelict'))return false;const high=player.y>H/2,size=196;stageHazards.push({type:'derelict',label,kind:[3,5,8,9][Math.floor(rand(0,4))],x:W+130,y:high?64:H-64,size,big:true,r:size*.27,rot:rand(-.4,.4),vr:(high?1:-1)*rand(.22,.34),speed:122,vy:(high?1:-1)*rand(26,40),life:16,phase:rand(0,6),color:'#ffb060'});return true}
    if(kind==='reactor'){if(some('reactor'))return false;stageHazards.push({type:'reactor',label,x:W+40,y:clamp(player.y+rand(-90,90),120,H-120),r:19,reach:122,hp:8*sectorThreat().healthScale,fuse:5.4,full:5.4,burst:0,flash:0,speed:rand(100,122),life:12,phase:0,color:'#8fe8ff'});return true}
    if(kind==='guard'){if(some('guardmine'))return false;const mid=clamp(player.y+rand(-70,70),160,H-160),bend=rand(0,6);for(let i=0;i<7;i++)for(const side of [-1,1])stageHazards.push({type:'guardmine',label,x:W+40+i*72,y:mid+Math.sin(i*.55+bend)*34+side*78,r:11,reach:52,hp:1.6,fuse:-1,full:.7,speed:104,life:15,phase:0,seed:i*.7+side,color:'#ff8fa8'});return true}
    if(kind==='swing'){if(some('swing'))return false;const wide=rand(.6,.76);stageHazards.push({type:'swing',label,x:W+210,y:H/2,long:rand(262,300),wide,tip:[W+210,200],off:rand(0,6),r:15,speed:124,life:18,phase:0,color:'#ff8fc4'});return true}
    if(kind==='spark'){if(some('spark'))return false;const x=clamp(player.x+rand(120,230),260,W-300);[0,1,2].forEach(i=>stageHazards.push({type:'spark',label,x:x+i*150,y:H/2,side:(i+(player.y>H/2?1:0))%2?-1:1,long:H*.62,wide:31,warn:1.25+i*.5,full:1.25+i*.5,active:0,r:10,speed:56,life:9,phase:rand(0,3),color:'#ffd27a'}));return true}
    return false
  }
  function updateEmbassyHazard(h,dt){
    const s=storyLevel,sound=embassyPack.sounds;if(!embassyIn()){h.dead=true;return}
    if(h.type==='derelict'){
      h.x-=h.speed*dt;h.y+=h.vy*dt;h.rot+=h.vr*dt;
      for(const o of s.husks)if(!o.big&&!o.shoved&&Math.hypot(o.x-h.x,o.y-h.y)<h.size*.36+o.r){o.shoved=true;const a=Math.atan2(o.y-h.y,o.x-h.x);o.vx+=Math.cos(a)*70-30;o.vy+=Math.sin(a)*90;o.vr+=rand(-1.6,1.6);sfx.impact()}
      for(const shot of shots)if(!shot.dead&&huskGap(h,shot.x,shot.y,shot.r)<1){shot.dead=true;particlesAt(shot.x,shot.y,'#a9bed2',3,70)}
      for(const shot of enemyShots)if(!shot.dead&&huskGap(h,shot.x,shot.y)<.94)shot.dead=true;
      if(huskGap(h,player.x,player.y,player.r*.5)<1)strikeStageHazard(h);if(h.x<-160)h.dead=true
    }else if(h.type==='reactor'){
      h.x-=h.speed*dt;h.flash=Math.max(0,h.flash-dt);
      if(h.burst>0){h.burst-=dt;if(h.burst>.2&&Math.hypot(player.x-h.x,player.y-h.y)<h.reach+player.r*.3)strikeStageHazard(h);if(h.burst<=0)h.dead=true;return}
      h.fuse-=dt;const u=1-h.fuse/h.full,tick=Math.floor(h.phase*(1.4+u*6));if(tick!==h.tick&&h.x<W){h.tick=tick;sound.hum(sfx,u>.7)}
      for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r+3){h.hp-=shot.d;h.flash=.08;if(shot.pierce>0)shot.pierce--;else shot.dead=true}
      // Shooting it only makes it go sooner. It still shows how far it will reach.
      if(h.hp<=0&&h.fuse>.85)h.fuse=.85;
      if(h.fuse<=0||h.x<-20){h.burst=.42;sound.burst(sfx);if(!settings.reducedMotion)shake=Math.max(shake,6);particlesAt(h.x,h.y,'#a8f0ff',26,230);
        for(const e of enemies)if(!e.dead&&Math.hypot(e.x-h.x,e.y-h.y)<h.reach){e.hitFlash=.12;e.hp=Math.max(0,e.hp-6);if(e.hp<=0)defeatEnemy(e)}
        for(const o of s.husks)if(Math.hypot(o.x-h.x,o.y-h.y)<h.reach+o.r)wakeHusk(o)}
    }else if(h.type==='guardmine'){
      h.x-=h.speed*dt;for(const shot of shots)if(!shot.dead&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r+2){h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;if(h.hp<=0){h.dead=true;particlesAt(h.x,h.y,'#ffb0c0',8,110);sound.pop(sfx);return}}
      const far=Math.hypot(player.x-h.x,player.y-h.y);if(h.fuse<0&&far<66)h.fuse=h.full;
      if(h.fuse>=0){h.fuse=Math.max(0,h.fuse-dt);if(!h.fuse){h.dead=true;sound.pop(sfx);particlesAt(h.x,h.y,'#ff9ab0',14,160);if(far<h.reach+player.r*.3)strikeStageHazard(h);return}}
      if(far<h.r+player.r*.55){h.dead=true;strikeStageHazard(h)}if(h.x<-30)h.dead=true
    }else if(h.type==='swing'){
      h.x-=h.speed*dt;const a=Math.sin(h.phase*1.35+h.off)*h.wide;h.tip=[h.x+Math.sin(a)*h.long,-20+Math.cos(a)*h.long];
      const [ex,ey]=h.tip,mx=(h.x+ex)/2-(ex-h.x)*.16,my=(ey-20)/2+18;let near=1e9;for(let i=3;i<=12;i++){const u=i/12,v=1-u;near=Math.min(near,Math.hypot(player.x-(v*v*h.x+2*v*u*mx+u*u*ex),player.y-(v*v*-20+2*v*u*my+u*u*ey)))}
      if(near<14+player.r*.5)strikeStageHazard(h);if(h.x<-330)h.dead=true
    }else{
      h.x-=h.speed*dt;if(h.warn>0){h.warn=Math.max(0,h.warn-dt);if(!h.warn){h.active=.75;sound.spit(sfx)}return}
      h.active-=dt;if(h.active<=0){h.dead=true;return}
      const inside=h.side>0?player.y<h.long+player.r*.3:player.y>H-h.long-player.r*.3;if(h.active>.08&&inside&&Math.abs(player.x-h.x)<h.wide+player.r*.3)strikeStageHazard(h)
    }
  }
  // ---- Exodus Lane --------------------------------------------------------
  // The first level. Everybody else is leaving. She can lose her own hull here, but nobody else's:
  // a ship she does not help still gets away, and a pod she drops can be picked up again.
  const EXODUS_PODS=12,RING=132;
  const exodusIn=()=>!!exodusArt&&storyLevel?.art===exodusArt;
  function newExodus(clock=0){
    const T=exodusPack.TIME,zone=clock>=T.last?2:clock>=T.ferry?1:0,last=zone===2;
    return{stage:exodusPack.stage,pack:exodusPack,art:exodusArt,now:clock,began:clock,zone,phase:'',step:last?'quiet':'fly',age:0,fade:zone?1:0,dark:0,open:false,act:0,flip:Math.random()<.5?-1:1,
      ships:[],wall:null,pods:[],buses:[],notes:[],buoys:last?[[210,4.9],[400,4.1],[590,3.2],[790,2.3]].map(([x,out],i)=>({x,y:i%2?122:432,out,on:1,fail:false})):[],mercy:last?{x:176,y:296,light:1,tilt:0}:null,
      reach:null,next:3.4,bow:-1,ring:RING,thanked:0,home:0,carried:0,hand:0,marks:new Set(),hush:.35}
  }
  const exodusHeard=on=>{const all=exodusPack.calls.filter(call=>call.on===on);return all.every(call=>radio.sent.has(call.voice))&&radio.current?.on!==on&&!radio.queue.some(call=>call.on===on)};
  function exodusObjective(){const s=storyLevel;return s.zone===0?s.thanked?'SHIPS SAVED '+s.thanked:'HELP THEM GET AWAY':s.zone===1?`PODS HOME ${s.home} / ${EXODUS_PODS}`:s.step==='after'?s.free?'FLY RIGHT WHEN YOU ARE READY':'MERCY FOUR IS SAFE':'STAY WITH MERCY FOUR'}
  function enterExodus(zone){
    const old=storyLevel,T=exodusPack.TIME;t=[0,T.ferry,T.last][zone];endRadio();radio.queue.length=0;for(const call of exodusPack.calls)if(call.on==='start')radio.sent.add(call.voice);
    const s=storyLevel=newExodus(t);for(const key of ['thanked','home','carried','hush'])s[key]=old[key];player.hp=player.maxHp; // it is the first level, so every place starts with a whole hull
    stageHazards=[];enemies.length=enemyShots.length=0;stageCue=null;saveRunCheckpoint('mission')
  }
  function skipExodusPart(){
    const s=storyLevel;if(s.zone<2){enterExodus(s.zone+1);return}
    if(s.step==='quiet'){s.age=Math.max(s.age,20);endRadio();radio.queue.length=0;for(const call of exodusPack.calls)if(call.on==='behind')radio.sent.add(call.voice)}else s.exit=true
  }
  const exodusRow=row=>H*(.5+(row-.5)*storyLevel.flip);
  // Something of the swarm has its claws in somebody's ship. It goes wherever the ship goes.
  function addRider(host,dx,dy,i,type='drone'){
    const e=zoneEnemy(type,host.x+dx,host.y+dy,{speed:0,cool:99,telegraphFire:true,fireAnim:0,fireReleased:false,rider:{host,dx,dy,wait:2.4+i*.8+rand(0,.6),bite:rand(.2,.9)}});e.hp=e.maxHp=type==='wing'?1.6:2.4;return e
  }
  function updateRider(e,dt){
    const k=e.rider;if(!exodusIn()||k.host.gone){e.dead=true;return}
    e.x=k.host.x+k.dx;e.y=k.host.y+k.dy+(settings.reducedMotion?0:Math.sin(e.phase*9)*1.5);if(e.x<-40){e.x=-100;return}if(e.x>W+20)return;
    k.bite-=dt;if(k.bite<=0){k.bite=rand(.5,1.2);particlesAt(e.x+rand(-8,8),e.y+(k.under?-13:13),'#ffc070',3,75);if(storyLevel.now-(storyLevel.lastBite||0)>.4){storyLevel.lastBite=storyLevel.now;exodusPack.sounds.bite(sfx)}}
    k.wait-=dt;const tell=.55;if(k.wait>0&&k.wait<tell){e.fireAnim=(1-k.wait/tell)*.42;e.fireReleased=false}
    if(k.wait<=0){k.wait=rand(3,3.9);e.fireAnim=0;e.fireReleased=true;if(e.x<W-20&&e.x>player.x+90){fireFrom(e.x-12,e.y,Math.atan2(player.y-e.y,player.x-e.x),152);e.recoil=.14;sfx.enemyShot(false)}}
  }
  function riderGone(e){
    const host=e.rider.host,s=storyLevel;if(!exodusIn()||host.gone||--host.left>0)return;
    host.thanks=0;s.thanked++;score+=host.giant?1000:250;exodusPack.sounds.thanks(sfx,host.giant);
    // The first crew that gets away leaves her something for the road.
    if(s.thanked===1)pickups.push({x:clamp(e.x,player.x+90,W-60),y:e.y,r:8,type:'shield',spin:0})
  }
  function sendShip(kind,row,count,speed){
    const s=storyLevel,d=exodusPack.SHIPS[kind],q={kind,x:W+d.w/2+24,y:exodusRow(row),speed,seed:rand(0,9),total:count,left:count};s.ships.push(q);
    d.seats.slice(0,count).forEach(([dx,dy],i)=>{const under=dy>0;addRider(q,dx*d.w,dy*d.h+(under?11:-11),i,i%3===2?'wing':'drone').rider.under=under})
  }
  function sendWall(){
    const s=storyLevel,g=s.wall={giant:true,x:W+40,y:0,speed:150,left:6,total:6,near:0};exodusPack.sounds.horn(sfx,true);
    [[1,1],[3,0],[5,1],[7,0],[8,1],[10,0]].forEach(([i,line],n)=>{const [x,y]=exodusPack.PANE(i,line);addRider(g,x+8,exodusPack.WALL.y+y,n,n%2?'wing':'drone')});
    setStageCue('THEY ARE AT THE WINDOWS','SHOOT THEM OFF THE GLASS.',4)
  }
  const sendWings=(count,row,extra={})=>{for(let i=0;i<count;i++)zoneEnemy('wing',W+36+i*54,exodusRow(row),{speed:122,phase:i*.7,...extra})};
  const sendDrones=(count,row)=>{for(let i=0;i<count;i++)zoneEnemy('drone',W+36+i*70,exodusRow(row+(i%2?.2:0)),{speed:84,cool:1.8+i*.8})};
  const exodusActs=[[
    [2.2,()=>storyLevel.marks.add('start')],[5.6,()=>sendShip('bus',.36,1,92)],[6.6,()=>setStageCue('THEY ARE ON THE SHIPS','SHOOT THEM OFF.',4)],
    [10.4,()=>sendWings(3,.66)],[12.6,()=>sendShip('ferry',.34,2,82)],[17.6,()=>spawnZoneBeat({kind:'procession',count:5,y:storyLevel.flip>0?.68:.32,flip:storyLevel.flip<0})],
    [20.4,()=>sendShip('hauler',.62,2,96)],[25,()=>sendWall()],[31.5,()=>sendWings(2,.2)],[35,()=>sendWings(2,.86)]
  ],[
    [2.2,()=>addPod(2)],[3.6,()=>setStageCue('LIFEPODS','FLY CLOSE AND THEY FOLLOW YOU.',4.2)],[5.5,()=>sendWings(3,.3)],[7.6,()=>sendBus()],[9,()=>addPod(2)],[13,()=>sendDrones(2,.4)],
    [15,()=>addPod(2)],[18,()=>spawnZoneBeat({kind:'procession',count:5,y:storyLevel.flip>0?.34:.66,flip:storyLevel.flip>0})],[20.5,()=>sendBus()],[23,()=>addPod(2)],[26.5,()=>spawnZoneBeat({kind:'shoal',count:5,y:.5})],
    [29.5,()=>addPod(2)],[33.5,()=>sendBus()],[35.5,()=>addPod(2)],[37,()=>sendDrones(2,.3)],[43,()=>sendBus(true)]
  ],[]];
  function addPod(count){
    const s=storyLevel,[x,y]=s.gap||[560,250];for(let i=0;i<count;i++)s.pods.push({x:x+rand(-14,14),y:y+rand(-14,14),vx:rand(-150,-60),vy:(i%2?1:-1)*s.flip*rand(50,120),state:'drift',seed:rand(0,9),go:0,wait:.7});
    particlesAt(x,y,'#ffb45a',16,150);exodusPack.sounds.clank(sfx)
  }
  function sendBus(sweep=false){const s=storyLevel,high=(s.lastHigh=!s.lastHigh);s.buses.push({x:W+100,y:high?104:H-104,high,vx:-250,stay:sweep?5.5:8.5,count:0,seed:rand(0,9),sweep,goal:sweep?W*.5:W*rand(.52,.66)});exodusPack.sounds.horn(sfx,false)}
  function dropPods(){
    const s=storyLevel,held=s.pods.filter(p=>p.state==='held');if(!held.length)return;
    for(const p of held){const a=rand(0,Math.PI*2);p.state='drift';p.vx=Math.cos(a)*110+30;p.vy=Math.sin(a)*110;p.wait=.9}
    exodusPack.sounds.slip(sfx);if(!s.slipped){s.slipped=true;setStageCue('THEY LET GO','PICK THEM UP AGAIN.',3.4)}
  }
  function updatePods(dt){
    const s=storyLevel,sound=exodusPack.sounds;let ahead={x:player.x-16,y:player.y},gap=36;
    for(const p of s.pods){
      if(p.state==='drift'){
        p.wait=Math.max(0,p.wait-dt);const slow=Math.exp(-dt*1.1);p.vx=p.vx*slow-9*dt;p.vy*=slow;
        if(p.x<80)p.vx+=70*dt;if(p.x>W-150)p.vx-=90*dt;if(p.y<74)p.vy+=80*dt;if(p.y>H-74)p.vy-=80*dt;
        p.x=clamp(p.x+p.vx*dt,40,W-30);p.y=clamp(p.y+p.vy*dt,44,H-44);
        if(!p.wait&&Math.hypot(p.x-player.x,p.y-player.y)<player.r+30){p.state='held';sound.follow(sfx);if(!s.towed){s.towed=true;setStageCue('THEY FOLLOW YOU','LEAD THEM TO A SHUTTLE.',4)}}
      }
      if(p.state==='held'){
        p.x-=46*dt;const dx=ahead.x-p.x,dy=ahead.y-p.y,far=Math.hypot(dx,dy);if(far>gap){const k=(far-gap)/far*Math.min(1,dt*15);p.x+=dx*k;p.y+=dy*k}
        ahead=p;gap=30
      }
      if(p.state==='board'){
        p.go=Math.min(1,p.go+dt/.5);const u=smoothStep(p.go);p.x=p.fromX+(p.bus.x-12-p.fromX)*u;p.y=p.fromY+(p.bus.y+(p.bus.high?24:-24)-p.fromY)*u;
        if(p.go>=1){p.state='home';p.bus.count++;s.home++;sound.home(sfx,s.home-1);if(!p.swept){s.carried++;score+=150}s.notes.push({text:s.home===EXODUS_PODS?'EVERYBODY IS ABOARD':s.home+' HOME',x:p.bus.x,y:p.bus.y+(p.bus.high?66:-54),age:0})}
      }
    }
    const board=(p,q,swept)=>{p.state='board';p.go=0;p.bus=q;p.fromX=p.x;p.fromY=p.y;p.swept=swept};
    s.hand=Math.max(0,s.hand-dt);
    for(const q of s.buses){
      if(q.thanks!==undefined)q.thanks+=dt;
      if(q.stay>0){
        q.vx+=((q.x>q.goal?-Math.min(250,(q.x-q.goal)*2.2+14):-14)-q.vx)*Math.min(1,dt*3);
        if(q.x<q.goal+90){
          q.stay-=dt;const near=Math.hypot(player.x-q.x,player.y-q.y)<RING+player.r,held=s.pods.filter(p=>p.state==='held');
          if(!s.hand){const p=near&&held.length?held[held.length-1]:q.sweep?s.pods.find(o=>o.state==='drift'||o.state==='held'):null;if(p){board(p,q,!near);s.hand=.17;if(near)q.stay=Math.max(q.stay,1)}}
        }
        if(q.stay<=0&&s.pods.some(p=>p.state==='board'&&p.bus===q))q.stay=.1;
        if(q.stay<=0&&q.count){q.thanks=0;sound.thanks(sfx,false);if(!s.gift&&s.carried){s.gift=true;pickups.push({x:clamp(q.x+30,player.x+90,W-60),y:q.y+(q.high?70:-70),r:8,type:'shield',spin:0})}}
      }else q.vx-=190*dt;
      q.x+=q.vx*dt
    }
    s.buses=s.buses.filter(q=>q.x>-240);for(const f of s.notes)f.age+=dt;s.notes=s.notes.filter(f=>f.age<1.3)
  }
  function updateLaneShips(dt){
    const s=storyLevel;
    for(const q of s.wall?[...s.ships,s.wall]:s.ships){
      if(q.thanks!==undefined){q.thanks+=dt;if(!q.giant)q.speed+=34*dt}q.x-=q.speed*dt;const w=q.giant?exodusPack.WALL.w:exodusPack.SHIPS[q.kind].w/2;if(q.x<-w-140)q.gone=true;
      if(q.giant)q.near=clamp(Math.min((W-q.x)/420,(q.x+w)/260),0,1)
    }
    s.ships=s.ships.filter(q=>!q.gone);if(s.wall?.gone)s.wall=null
  }
  function updateExodus(dt){
    const s=storyLevel,T=exodusPack.TIME;s.now=t;s.age+=dt;const guard=player.hp+player.shield;if(guard<(s.guard??guard))dropPods();s.guard=guard;
    if(s.zone<2){
      const end=s.zone?T.last:T.ferry,at=t-(s.zone?T.ferry:0),left=end-t,acts=exodusActs[s.zone];
      while(s.act<acts.length&&at>=acts[s.act][0])acts[s.act++][1]();
      s.open=at>(s.zone?10:8.5)&&left>8&&!(s.wall&&s.wall.near>.2&&s.wall.left>3);
      updateLaneShips(dt);updatePods(dt);
      s.fade=left<1.5?clamp(1-(left-.2)/1.2,0,1):Math.max(0,s.fade-dt/1.2);if(left<=0){enterExodus(s.zone+1);return}
    }else updateBackOfLine(dt);
    if(storyLevel!==s||state!=='playing')return;
    const hush=s.zone===0?.6:s.zone===1?.5:s.step==='quiet'?.06:s.step==='fight'?1:s.step==='flee'?.3:.32;
    if(Math.abs(hush-s.hush)>.004){s.hush+=clamp(hush-s.hush,-dt*.9,dt*.6);applyMusicVolume()}
  }
  // The last place. One slow ship, a row of lamps going out, and Redlash.
  function updateBackOfLine(dt){
    const s=storyLevel,m=s.mercy,sound=exodusPack.sounds,calm=settings.reducedMotion;
    s.fade=Math.max(0,s.fade-dt/1.5);if(m.thanks!==undefined)m.thanks+=dt;for(const f of s.notes)f.age+=dt;s.notes=s.notes.filter(f=>f.age<1.3);
    const held=s.reach?.mode==='hold';m.light+=clamp((held?calm?.14:.1+.08*Math.abs(Math.sin(t*19)):1)-m.light,-dt*4,dt*2.4);
    if(!m.away){const goal=held?330:176;m.x+=clamp((goal-m.x)*.5,-22,16)*dt;m.y+=(296+(calm?0:Math.sin(t*.6)*9)-m.y)*Math.min(1,dt*2);m.tilt+=((held?-.05:0)-m.tilt)*Math.min(1,dt*3)}
    if(s.step==='quiet'){
      if(!s.loaded){s.loaded=true;preloadBossAssets(0)}
      if(s.age>1.5)s.marks.add('behind');if(s.age>2&&!s.close){s.close=true;sound.near(sfx)}
      s.buoys.forEach((b,i)=>{b.fail=s.age>b.out-.7;if(b.on&&s.age>b.out){b.on=0;sound.lampOut(sfx,3-i)}});
      if(s.age>6.4&&(exodusHeard('behind')||s.age>16)){
        s.step='fight';s.age=0;stageHazards.length=0;makeNormalBoss();boss.hp=boss.max=Math.round(boss.max*.6);boss.intro=2;s.turns=boss.attackCycle
      }
    }else if(s.step==='fight'){
      if(!boss)return;if(boss.attackCycle!==s.turns){s.turns=boss.attackCycle;boss.cool*=1.35}
      updateReach(dt)
    }else if(s.step==='after'){
      player.inv=Math.max(player.inv,.5);if(s.age>1.1&&!s.blinked){s.blinked=true;m.thanks=0;sound.thanks(sfx,true)}
      if(s.age>3.4)s.marks.add('safe');
      if(!s.free&&s.age>5&&(exodusHeard('safe')||s.age>22)){s.free=s.age;m.away=true;m.vx=0;m.thanks=0;sound.horn(sfx,true);setStageCue('THEY ARE ON THEIR WAY HOME','FLY RIGHT WHEN YOU ARE READY.',9)}
      if(m.away){m.vx-=46*dt;m.x+=m.vx*dt}
      if(s.free&&s.age>s.free+.8&&(player.x>W-130||s.age>s.free+14))s.exit=true;
    }
    if(s.exit){s.out=(s.out||0)+dt;player.inv=Math.max(player.inv,.5);s.dark=smoothStep(s.out/1.4);if(s.out>1.7)finishExodus()}
  }
  function placeReach(r){const m=storyLevel.mercy;r.x0=boss.x-40;r.y0=boss.y+4;r.x1=m.x+74;r.y1=m.y;r.cx=(r.x0+r.x1)/2-20;r.cy=(r.y0+r.y1)/2+r.bend}
  function startReach(){
    const s=storyLevel;s.bow*=-1;const r=s.reach={type:'arm',color:'#ff6d86',mode:'aim',warn:1.2,full:1.2,u:0,hp:6,max:6,flash:0,bend:s.bow*rand(170,215)};placeReach(r);exodusPack.sounds.reach(sfx);
    if(!s.told){s.told=true;s.shout={age:0}}
  }
  function updateReach(dt){
    const s=storyLevel,sound=exodusPack.sounds,m=s.mercy;let r=s.reach;if(s.shout)s.shout.age+=dt;
    if(!r){if(boss.intro>0)return;s.next-=dt;if(s.next<=0)startReach();return}
    placeReach(r);r.flash=Math.max(0,r.flash-dt);r.hit=false;
    if(r.mode==='aim'){r.warn-=dt;if(r.warn<=0){r.mode='go';sound.rush(sfx)}return}
    if(r.mode==='go'){
      r.u=Math.min(1,r.u+dt/.62);const [x,y]=exodusArt.armAt(r,r.u);if(Math.hypot(player.x-x,player.y-y)<player.r*.6+15)strikeStageHazard(r);if(state!=='playing')return;
      if(r.u>=1){r.mode='hold';sound.grip(sfx);shake=Math.max(shake,5);r.strain=.4}
    }else{r.strain-=dt;if(r.strain<=0){r.strain=rand(.6,1);sound.strain(sfx);particlesAt(r.x1,r.y1,'#ffc070',4,80)}}
    for(const shot of shots){
      if(shot.dead)continue;for(let i=1;i<=26;i++){const [x,y]=exodusArt.armAt(r,i/26*r.u);if(Math.hypot(shot.x-x,shot.y-y)>shot.r+13)continue;
        r.hp-=shot.d;r.flash=.07;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(x,y,'#ff8aa0',4,95);sfx.impact();break}
      if(r.hp<=0)break
    }
    if(r.hp<=0){
      for(let i=4;i<=26;i+=3){const [x,y]=exodusArt.armAt(r,i/26*r.u);particlesAt(x,y,'#c02a55',5,120)}const [x,y]=exodusArt.armAt(r,r.u*.6);debrisAt(x,y,'#7a1636',9,.9);
      s.notes.push({text:'IT LET GO',x:clamp(m.x+40,90,W-90),y:m.y-64,age:0});if(r.mode==='hold')sound.lampsOn(sfx);sound.snap(sfx);shake=Math.max(shake,7);score+=120;
      boss.hp-=boss.max*.06;boss.hitFlash=.14;s.reach=null;s.next=rand(4.6,6.4)
    }
  }
  // Hurt, and not used to it. It will be waiting at the end of Mission 1.
  function redlashFlees(b){
    const s=storyLevel;b.leaving=0;b.laser=null;b.weakOpen=false;b.weakTelegraph=0;b.phaseTransition=0;enemyShots.length=0;s.reach=null;s.step='flee';s.age=0;diagnostics.finishTarget?.(b,'phase-clear');
    shake=18;debrisAt(b.x,b.y,b.def.c2,14,1.2);particlesAt(b.x,b.y,'#ff8aa0',30,240,true);exodusPack.sounds.scream(sfx);beginBossMusicFade();score+=1500
  }
  function updateRedlashFlight(b,dt){
    const s=storyLevel;if(!exodusIn()){boss=null;return}
    b.clock+=dt;b.leaving+=dt;b.hitFlash=b.leaving<.5?.06:0;b.bloodstarRecoil=Math.max(0,(b.bloodstarRecoil||0)-dt*5.5);const u=Math.max(0,b.leaving-.55);
    b.x+=(b.leaving<.55?26:60+520*u)*dt;b.y+=(H*.3-b.y)*Math.min(1,dt*.9);if(!settings.reducedMotion&&b.leaving<.55)b.y+=Math.sin(b.leaving*70)*1.6;
    b.trail=(b.trail||0)-dt;if(b.trail<=0){b.trail=.07;particlesAt(b.x-50+rand(-20,30),b.y+rand(-36,36),'#8a2348',3,60)}
    if(b.x>W+190){boss=null;s.step='after';s.age=0;playLevelMusic()}
  }
  function finishExodus(){
    const s=storyLevel;storyLevel=null;applyMusicVolume();clearInput();
    if(bossLab){openBossLab(`EXODUS LANE COMPLETE / SHIPS SAVED ${s.thanked} / PODS YOU BROUGHT HOME ${s.carried} OF ${EXODUS_PODS}`);return}
    giftPart('exodus');
    if(storyLevelDone('exodus'))return;
    enemies.length=enemyShots.length=shots.length=0;pickups.length=0;player.hp=player.maxHp;
    wave=1;t=0;spawn=1;miniBossSpawned=false;beginStage();playLevelMusic();saveRunCheckpoint('mission')
  }
  function addExodusHazard(kind,label){
    if(!exodusIn())return false;const s=storyLevel,live=stageHazards.filter(h=>!h.dead),some=(...types)=>live.some(h=>types.includes(h.type));
    if(kind==='dart'){if(some('dart','wash'))return false;stageHazards.push({type:'dart',label,x:W+110,y:clamp(player.y+rand(-12,12),70,H-70),r:19,warn:1.35,full:1.35,speed:640,life:7,phase:0,seed:rand(0,9),color:'#ffc46a'});exodusPack.sounds.honk(sfx);return true}
    if(kind==='box'){
      if(some('box','fuel'))return false;const gap=clamp(player.y+rand(-90,90),160,H-160);
      for(let i=0;i<6;i++){const y=gap+(i%2?1:-1)*s.flip*rand(104,176);if(y<34||y>H-34)continue;stageHazards.push({type:'box',label,kind:Math.floor(rand(0,3)),x:W+50+i*76,y,r:20,rot:rand(-.6,.6),vr:rand(-.9,.9),vy:rand(-5,5),speed:rand(98,112),hp:2.4,flash:0,life:15,phase:0,color:'#d09a5a'})}
      exodusPack.sounds.clank(sfx);return true
    }
    if(kind==='wash'){if(some('wash','dart'))return false;const kind=Math.random()<.5?'tanker':'hauler';stageHazards.push({type:'wash',label,kind,x:W+190,y:clamp(player.y+rand(-50,50),110,H-110),w:250,long:430,half:82,warn:1.2,full:1.2,speed:235,life:13,phase:0,color:'#a9bcff'});exodusPack.sounds.wash(sfx);return true}
    if(kind==='fuel'){
      if(some('fuel','box','drum'))return false;const mid=clamp(player.y+rand(-60,60),150,H-150),bend=rand(0,6),drops=Array.from({length:14},(_,i)=>({dx:i*40,y:mid+Math.sin(i*.48+bend)*84,burn:1,lit:0}));
      stageHazards.push({type:'fuel',label,x:W+24,y:mid,r:20,drops,warn:1.5,full:1.5,armed:false,speed:118,life:20,phase:0,color:'#ff9a4a'});return true
    }
    if(kind==='drum'){
      if(some('drum','fuel'))return false;const y=clamp(player.y+rand(-70,70),120,H-120),other=y<H/2?y+rand(150,190):y-rand(150,190);
      [y,other].forEach((row,i)=>stageHazards.push({type:'drum',label,x:W+40+i*150,y:row,r:17,reach:98,hp:2,fuse:-1,full:.75,burst:0,flash:0,rot:rand(0,6),vr:rand(-1.6,1.6),speed:92,life:16,phase:0,color:'#ffb060'}));return true
    }
    return false
  }
  function updateExodusHazard(h,dt){
    const sound=exodusPack.sounds;if(!exodusIn()){h.dead=true;return}
    if(h.type==='dart'){
      if(h.warn>0){h.warn-=dt;if(h.warn<=0)sound.rush(sfx);return}h.x-=h.speed*dt;
      if(Math.abs(player.x-h.x)<74+player.r*.4&&Math.abs(player.y-h.y)<21+player.r*.5)strikeStageHazard(h);
      for(const e of enemies)if(!e.dead&&!e.rider&&Math.abs(e.x-h.x)<74&&Math.abs(e.y-h.y)<24){e.hp=0;e.hitFlash=.12}
      if(h.x<-420)h.dead=true
    }else if(h.type==='box'){
      h.x-=h.speed*dt;h.y+=h.vy*dt;h.rot+=h.vr*dt;h.flash=Math.max(0,h.flash-dt);
      for(const shot of shots)if(!shot.dead&&h.hp>0&&h.x<W+20&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r+2){h.hp-=shot.d;h.flash=.07;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,h.color,4,85);sfx.impact()}
      if(h.hp>0&&Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.6){h.hp=0;strikeStageHazard(h)}
      if(h.hp<=0){h.dead=true;debrisAt(h.x,h.y,h.color,8,.9);particlesAt(h.x,h.y,'#ffd9a0',10,130);sound.clank(sfx)}if(h.x<-50)h.dead=true
    }else if(h.type==='wash'){
      if(h.warn>0){h.warn-=dt;return}h.x-=h.speed*dt;const tail=h.x+h.w/2,dy=player.y-h.y;
      // Nobody is hurt by it. It only pushes, and sometimes that is enough.
      if(Math.abs(player.x-h.x)<h.w/2+8&&Math.abs(dy)<42)player.y=clamp(player.y+(Math.sign(dy)||1)*300*dt,30,H-30);
      const v=(player.x-tail)/h.long;if(v>0&&v<1&&Math.abs(dy)<h.half*(.55+.6*v)){const push=(1-v*.7)*dt;player.x=clamp(player.x+250*push,30,W-40);player.y=clamp(player.y+(Math.sign(dy)||1)*46*push,30,H-30);if(!h.felt){h.felt=true;sfx.noise(.6,.03,700,'bandpass')}}
      if(tail+h.long<0)h.dead=true
    }else if(h.type==='fuel'){
      h.x-=h.speed*dt;const last=h.drops.length-1;
      if(!h.armed&&h.x<W*.44){h.armed=true;sound.fizz(sfx)}
      if(h.armed&&h.warn>0){h.warn-=dt;if(h.warn<=0){h.fire=0;sound.flame(sfx)}}
      if(h.fire!==undefined){h.fire+=dt;h.drops.forEach((o,i)=>{if(h.fire>(last-i)*.085){o.lit=1;o.burn=Math.max(0,o.burn-dt/.6)}if(o.lit&&o.burn>.12&&Math.hypot(player.x-h.x-o.dx,player.y-o.y)<22+player.r*.5)strikeStageHazard(h);
        if(o.lit&&o.burn>.12)for(const e of enemies)if(!e.dead&&Math.hypot(e.x-h.x-o.dx,e.y-o.y)<24+e.r*.5){e.hp-=6*dt;e.hitFlash=.06}});if(h.drops.every(o=>o.burn<=0))h.dead=true}
    }else if(h.type==='drum'){
      h.x-=h.speed*dt;h.rot+=h.vr*dt;h.flash=Math.max(0,h.flash-dt);
      if(h.burst>0){h.burst-=dt;if(h.burst>.18&&Math.hypot(player.x-h.x,player.y-h.y)<h.reach+player.r*.3)strikeStageHazard(h);if(h.burst<=0)h.dead=true;return}
      for(const shot of shots)if(!shot.dead&&h.fuse<0&&h.x<W+10&&Math.hypot(shot.x-h.x,shot.y-h.y)<h.r+shot.r+4){h.hp-=shot.d;h.flash=.08;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,h.color,4,85)}
      if(h.fuse<0&&(h.hp<=0||Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.7)){h.fuse=h.full;sound.beep(sfx)}
      if(h.fuse>=0){h.fuse-=dt;if(h.fuse<=0){h.burst=.4;sound.burst(sfx);if(!settings.reducedMotion)shake=Math.max(shake,7);particlesAt(h.x,h.y,'#ffb060',24,240);
        for(const e of enemies)if(!e.dead&&Math.hypot(e.x-h.x,e.y-h.y)<h.reach+e.r*.5){e.hitFlash=.12;e.hp=Math.max(0,e.hp-6)}
        for(const o of stageHazards)if(o!==h&&!o.dead&&o.type==='drum'&&o.fuse<0&&Math.hypot(o.x-h.x,o.y-h.y)<h.reach+o.r)o.fuse=.3}}
      if(h.x<-40)h.dead=true
    }
  }
  // Two posts of the old relay shield. What is left of it climbs between them and goes out.
  const LADDER_REST=1,LADDER_ARM=.95,LADDER_CLIMB=1.5;
  function addLadder(label){
    if(stageHazards.some(h=>!h.dead&&['ladder','gust','mast'].includes(h.type)))return false;
    const half=rand(62,80);stageHazards.push({type:'ladder',label,x:W+half+24,y:H*.62,half,top:rand(165,250),speed:84,arc:null,arming:0,warn:0,life:18,phase:rand(0,.5),color:'#8fe4ff'});return true
  }
  function updateLadder(h,dt){
    h.x-=h.speed*dt;const u=h.phase%(LADDER_REST+LADDER_ARM+LADDER_CLIMB),rise=(u-LADDER_REST-LADDER_ARM)/LADDER_CLIMB,seen=h.x-h.half<W-30;
    h.arming=u>LADDER_REST&&rise<0?(u-LADDER_REST)/LADDER_ARM:0;h.warn=h.arming&&seen?.4:0;const was=h.arc;h.arc=rise<0?null:H-46-(H-46-h.top)*rise;
    if(was===null&&h.arc!==null&&seen){sfx.noise(.5,.022,2400,'bandpass');sfx.filteredVoice(120,340,1.1,'sawtooth',.016,1500,0,.1)}
    if(h.arc!==null){const v=(player.x-h.x+h.half)/(h.half*2);if(v>-.06&&v<1.06&&Math.abs(player.y-h.arc+16*Math.sin(clamp(v,0,1)*Math.PI))<player.r*.6+9)strikeStageHazard(h)}
    if(h.x<-h.half-30)h.dead=true
  }
  function updateStageHazards(dt){
    stageIntro=Math.max(0,stageIntro-dt);stageFlash=Math.max(0,stageFlash-dt);if(stageCue)stageCue.time=Math.max(0,stageCue.time-dt);if(bossLab&&!bossLabLevel)return;const stage=currentStage(),scriptedLevelOne=stage.id===1&&wave===1,post=stagePostEliteClock>=0,fieldClock=post?stagePostEliteClock:t,approachEnd=post?(scriptedLevelOne?LEVEL_ONE_POST_TIME:STAGE_POST_ELITE_TIME)-3:(scriptedLevelOne?LEVEL_ONE_ELITE_TIME:STAGE_ELITE_TIME)-4,approach=!storyLevel&&!boss&&!miniBoss&&!victoryDelay&&stageApexIntro<0&&fieldClock>(post?2:5)&&fieldClock<approachEnd;
    if(approach&&(stageZone()?.hazard||stage.hazard)==='current')player.y=clamp(player.y+(Math.sin(t*.76)*26+Math.sin(t*1.91)*9)*dt,45,H-45);
    if(approach&&!scriptedLevelOne){if(currentFieldBeat().hazards){stageHazardClock-=dt;if(stageHazardClock<=0&&!wildHazardActive()&&!authoredCounterattackActive()&&!bellTenderDebutActive()){spawnStageHazard();stageHazardClock=Math.max(3.15,6.25-stage.id*.11-((post?STAGE_ELITE_TIME+fieldClock:fieldClock)>28?.85:0)+rand(-.45,.55))}updateEchoCall(dt);updateStormCall(dt);updateHerdCall(dt);updateConductorCall(dt);if(relay.due<=0&&sunlight.due<=0&&kiteClock.due<=0&&conductor.due<=0&&!conductor.knock)updateWildHazards(dt)}else stageHazardClock=Math.max(stageHazardClock,1.2)}
    if(approach&&stage.id===1&&fieldSpecialistsEnabled())updateWildHazards(dt);
    if(storyLevel&&storyHazardsOpen())updateWildHazards(dt);
    let trailing=false;
    for(const h of stageHazards){h.life-=dt;h.phase+=dt;h.hit=false;if(h.type==='debris'){
      h.x-=h.speed*dt;h.y+=h.vy*dt+Math.sin(h.phase*2.4)*12*dt;h.rot+=h.vr*dt;if(h.y<h.r||h.y>H-h.r)h.vy*=-1;
      for(const shot of shots){if(h.hp<=0)break;if(shot.dead||Math.hypot(shot.x-h.x,shot.y-h.y)>h.r+shot.r)continue;h.hp-=shot.d;if(shot.pierce>0)shot.pierce--;else shot.dead=true;particlesAt(shot.x,shot.y,h.color,4,85)}
      if(h.hp>0&&player.pod.owned&&Math.hypot(player.pod.x-h.x,player.pod.y-h.y)<player.pod.r+h.r){h.hp=0;particlesAt(h.x,h.y,'#4ef5ff',6,110)}
      if(h.hp>0&&Math.hypot(player.x-h.x,player.y-h.y)<player.r+h.r){h.hp=0;strikeStageHazard(h);if(state!=='playing')return}
      if(h.hp<=0)h.dead=true
    }
      else if(['fall','spear','gust','runner','saw','strike','claw','tide','alarm','cell'].includes(h.type))updateWildHazard(h,dt);
      else if(h.type==='whip'||h.type==='static'||h.type==='reach')updateTetherHazard(h,dt);
      else if(['watch','bulkhead','clean','pod'].includes(h.type))updateVigilHazard(h,dt);
      else if(['derelict','reactor','guardmine','swing','spark'].includes(h.type))updateEmbassyHazard(h,dt);
      else if(['dart','box','wash','fuel','drum'].includes(h.type))updateExodusHazard(h,dt);
      else if(h.type==='egg')updateEgg(h,dt);
      else if(h.type==='dish')updateDish(h,dt);
      else if(h.type==='ring')updateRing(h,dt);
      else if(h.type==='ray')updateRay(h,dt);
      else if(h.type==='storm')updateStorm(h,dt);
      else if(h.type==='cue')updateCue(h,dt);
      else if(h.type==='blackout')updateBlackout(h,dt);
      else if(h.type==='taps')updateTaps(h,dt);
      else if(h.type==='loop')updateLoop(h,dt);
      else if(h.type==='lens')updateLens(h,dt);
      else if(h.type==='mast')updateMast(h,dt);
      else if(h.type==='ladder')updateLadder(h,dt);
      else if(h.type==='echo')updateEcho(h,dt);
      else if(h.type==='sleeper')updateSleeper(h,dt);
      else if(h.type==='hand')updateHand(h,dt);
      else if(h.type==='infall')updateInfall(h,dt);
      else if(h.type==='moon')updateMoon(h,dt);
      else if(h.type==='gear')updateGear(h,dt);
      else if(h.type==='horizon')updateHorizon(h,dt);
      else if(h.type==='herd')updateHerd(h,dt);
      else if(h.type==='pocket')updatePocket(h,dt);
      else if(h.type==='walker'){
        // It drags a saw behind it, so its passing is not quite the end of it.
        const before=h.x;h.x-=h.speed*dt;if(before>480&&h.x<=480)trailing=true
      }
      else if(h.type==='bell-buoy'){h.r=bellBuoyArmed(h)?16:11}
      else if(h.type==='gate'){h.x-=h.speed*dt;h.warn-=dt;updateGateOpening(h);if(h.warn<=0&&Math.abs(player.x-h.x)<h.width*.55+player.r&&Math.abs(player.y-h.gapY)>h.gap*.5-player.r)strikeStageHazard(h)}
      else if(h.type==='beam'){h.x-=h.speed*dt;if(h.warn>0)h.warn-=dt;else{h.active-=dt;if(h.active>0&&stageLineDistance(player.x,player.y,h)<13+player.r*.35)strikeStageHazard(h);else if(h.active<=0)h.dead=true}}
      else if(h.type==='well'){h.x-=h.speed*dt;const dx=h.x-player.x,dy=h.y-player.y,d=Math.hypot(dx,dy)||1,pull=clamp(1-d/GRAVITY_PULL_RANGE,0,1);player.x=clamp(player.x+dx/d*pull*78*dt,35,W-90);player.y=clamp(player.y+dy/d*pull*78*dt,45,H-45);for(const shot of enemyShots){const qx=h.x-shot.x,qy=h.y-shot.y,qd=Math.hypot(qx,qy)||1,q=clamp(1-qd/230,0,1);shot.vx+=qx/qd*q*95*dt;shot.vy+=qy/qd*q*95*dt}if(d<h.r+player.r)strikeStageHazard(h)}
      if(state!=='playing')return;if(h.dead&&!h.burst){h.burst=true;particlesAt(h.x,h.y,h.color,12,150);score+=15}}
    stageHazards=stageHazards.filter(h=>!h.dead&&h.life>0&&h.x>-160);
    if(trailing&&approach)addWildHazard('saws');
    slowTime(dt)
  }
  const enemyFlightProfiles={
    drift:{rate:1.25,weave:24,lane:46,travel:1.15,hold:.7},
    rail:{rate:.95,weave:16,lane:38,travel:.95,hold:.85},
    swim:{rate:.72,weave:32,lane:62,travel:1.4,hold:.6},
    mirror:{rate:1.4,weave:23,lane:48,travel:1.05,hold:.55},
    seed:{rate:.6,weave:18,lane:36,travel:1.35,hold:.9},
    pulse:{rate:1.05,weave:29,lane:55,travel:1.2,hold:.65},
    ghost:{rate:.48,weave:34,lane:65,travel:1.5,hold:.8},
    solar:{rate:1.65,weave:21,lane:48,travel:.95,hold:.55},
    orbit:{rate:.85,weave:31,lane:60,travel:1.3,hold:.7},
    apex:{rate:1.2,weave:28,lane:58,travel:1.05,hold:.6}
  };
  function updateEnemyStageMotion(e,dt){
    if(dt<=0)return;
    const style=e.stageStyle||currentStage().enemyStyle,profile=enemyFlightProfiles[style]||enemyFlightProfiles.drift,movementScale=e.threat?.movementScale||1;
    if(!e.stageMotion)e.stageMotion={originY:e.y,phase:e.phase-dt,clock:0,leg:0,mode:'hold',time:0,fromY:e.y,toY:e.y,duration:0};
    const motion=e.stageMotion,aiming=(e.fireAnim||0)>0&&!e.fireReleased,tempo=aiming?.28:1;
    motion.clock+=dt*tempo*movementScale;
    if(e.type==='drone'){
      if(motion.mode==='hold'){
        motion.time+=dt;
        if(motion.time>=profile.hold/movementScale&&!aiming){
          const offset=[-.85,.9,.25,-.4,0][((motion.leg+Math.floor(motion.phase))%5+5)%5];
          motion.mode='travel';motion.time=0;motion.fromY=e.y;motion.toY=clamp(motion.originY+offset*profile.lane,64,H-64);
          motion.duration=(profile.travel+Math.abs(motion.toY-e.y)/260)/movementScale;motion.leg++
        }
      }else{
        motion.time=Math.min(motion.duration,motion.time+dt*tempo);
        const u=clamp(motion.time/motion.duration,0,1),ease=u*u*u*(10+u*(-15+u*6));
        e.y=motion.fromY+(motion.toY-motion.fromY)*ease;
        if(u>=1){motion.mode='hold';motion.time=0}
      }
      // Give an aiming drone a steadier firing platform without stopping its advance.
      if(aiming)e.x+=(e.speed||0)*dt*.18
    }else{
      const amplitude=e.type==='turret'?Math.min(17,profile.weave*.7):profile.weave,phase=motion.phase+motion.clock*(e.type==='turret'?1.6:profile.rate);
      const target=clamp(motion.originY+(Math.sin(phase)-Math.sin(motion.phase))*amplitude,52,H-52);
      e.y+=(target-e.y)*(1-Math.exp(-dt*(e.type==='turret'?4:6)))
    }
    if(style==='rail')e.x-=Math.max(0,Math.sin(motion.phase+motion.clock*1.8))*18*dt*tempo
  }
  function addParticle(p){const limit=settings.clearCombat?300:settings.reducedMotion?450:700;if(particles.length>limit)particles.splice(0,particles.length-limit);if(p.smoke&&particles.length>=limit*.65)return;if(particles.length>=limit){const oldSmoke=particles.findIndex(item=>item.smoke);particles.splice(oldSmoke<0?0:oldSmoke,1)}particles.push(p)}
  function particlesAt(x,y,c,n=9,v=130,sparks=false){
    const count=Math.ceil(n*(settings.clearCombat?.55:settings.reducedMotion?.7:1));
    for(let i=0;i<count;i++){
      const a=rand(0,Math.PI*2),q=rand(30,v);
      const p={x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q,life:rand(.2,.7),c,s:rand(1,4)};
      if(sparks){p.spark=true;p.max=p.life;p.s*=.56}
      addParticle(p)
    }
  }
  const forceColors={red:'#ff416f',blue:'#55b8ff',yellow:'#ffd84f'};
  const forceRoles={red:'FOCUSED FIRE',blue:'WIDE RICOCHET',yellow:'GUIDED RAYS'};
  function systemToast(message,color='#4ef5ff',duration=2.8){lootToastTimer=duration;const toast=$('#loot-toast');toast.className='loot-toast show';toast.style.color=color;toast.textContent=message}
  function addDose(amount,{scale=true}={}){if(!player)return;const before=player.dose;player.dose=clamp(player.dose+amount*(scale?player.doseGain:1),0,100);if(before===0&&player.dose>0)requestOnboarding('delta');if(before<100&&player.dose>=100){systemToast(deltaLocked()?'DELTA FULL // STANDBY':`DELTA CHARGE 100% // READY [${inputLabel('delta')}]`,'#fff07a');requestOnboarding('delta')}}
  const MAX_CAMPAIGN_SHIELDS=4;
  function clampPlayerShields(){if(player)player.shield=Math.max(0,Math.min(bossLab?99:MAX_CAMPAIGN_SHIELDS,Math.floor(player.shield||0)))}
  function grantShield(amount=1){
    if(!player)return 0;clampPlayerShields();const before=player.shield;
    player.shield=Math.min(bossLab?99:MAX_CAMPAIGN_SHIELDS,before+Math.max(0,Math.floor(amount)));
    if(player.shield>before)player.shieldWake=.65;return player.shield-before
  }
  function collectShieldPickup(){
    const gained=grantShield();
    if(gained){if(player.shieldDose)addDose(player.shieldDose);systemToast(`AEGIS SHIELD +1${player.shieldDose?` // +${player.shieldDose}% DOSE`:''}`,'#ffd166')}
    else{const surplus=streamlined()?player.surplusDose:2;addDose(surplus);systemToast(`SHIELD BANK FULL // +${surplus} DOSE`,'#ffd166')}
  }
  function bitPositions(){if(!player?.bits)return[];const phase=t*2.2,offsets=player.bits===1?[-1]:[-1,1];return offsets.map((side,index)=>({x:player.x-2+Math.cos(phase+index*Math.PI)*3,y:player.y+side*31+Math.sin(phase+index*Math.PI)*4,r:7}))}
  // A Jaw on the hunt only bites. Every other pod also hurts what it touches, like the plain one.
  function podRams(){return player.podDamage>0&&podKit()?.rams!==false}
  function podDirection(){return player.pod.mode==='docked'&&player.pod.dockSide==='rear'?-1:1}
  const FORCE_EMISSION_INTERVAL=.24,FORCE_SHOT_LIFETIME=3;
  function combatProgressionCaps(sector=wave){
    if(bossLab||runMode==='rush')return{force:3,missile:2,bits:2};
    const mission=Math.max(1,Math.floor(sector));return{force:mission===1?1:mission<4?2:3,missile:mission<3?1:2,bits:mission<3?1:2}
  }
  function enforceCombatProgression(){
    const caps=combatProgressionCaps();if(!player)return caps;
    player.laserLevel=clamp(Math.floor(player.laserLevel||0),0,caps.force);player.missileLevel=clamp(Math.floor(player.missileLevel||0),0,caps.missile);player.bits=clamp(Math.floor(player.bits||0),0,caps.bits);clampPlayerShields();
    return caps
  }
  function chargeOutput(charge=0){const amount=clamp(charge,0,1);return 1+7*amount*amount}
  function updateForceFireCadence(dt){
    player.forceFireTimer=Math.max(0,(player.forceFireTimer||0)-dt);
    if(victoryDelay){player.forcePendingCharge=0;return}
    if(player.forcePendingCharge>0&&player.forceFireTimer<=1e-9){const charge=player.forcePendingCharge;player.forcePendingCharge=0;fireForceLaser(charge,1,'queued')}
  }
  function fireForceLaser(charge=0,power=1,source='manual'){
    if(victoryDelay||!player.pod?.owned||!player.laserColor||!player.laserLevel)return false;
    enforceCombatProgression();charge=clamp(charge,0,1);
    if((player.forceFireTimer||0)>1e-9){if(charge>0)player.forcePendingCharge=Math.max(player.forcePendingCharge||0,charge);return false}
    const firstShot=shots.length,p=player.pod,level=player.laserLevel,dir=podDirection(),startX=p.x+dir*20,color=forceColors[player.laserColor],forcePower=player.podDamage*(dir<0?player.rearForce:1)*chargeOutput(charge);
    if(player.laserColor==='red'){
      shots.push({x:startX,y:p.y,vx:dir*(690+level*35),vy:0,r:3+level,d:forcePower*player.redForce*[0,.45,.72,1.05][level],charge:false,pod:true,forceKind:'red',forceColor:color,pierce:level===3?1:0});
      for(const bit of bitPositions())shots.push({x:bit.x+dir*10,y:bit.y,vx:dir*650,vy:0,r:2.6,d:forcePower*[0,.07,.095,.12][level],charge:false,bit:true,forceColor:color})
    }else if(player.laserColor==='blue'){
      // Split the existing volley budget across wide lanes. Even level one
      // can bank before leaving the arena; its center lane stays uncovered.
      const lanes=level===1?[-.42,.42]:level===2?[-.46,.46]:[-.5,0,.5];for(const angle of lanes)shots.push({x:startX,y:p.y,vx:dir*610*player.blueVelocity*Math.cos(angle),vy:610*player.blueVelocity*Math.sin(angle),r:3.4,d:forcePower*player.blueForce*[0,.17,.30,.29][level],charge:false,pod:true,forceKind:'blue',forceColor:color,surfaceBounce:level===3?2:1})
    }else{
      const lanes=level===1?[0]:level===2?[-8,8]:[-13,0,13];for(const off of lanes)shots.push({x:startX,y:p.y+off,vx:dir*(465+level*22),vy:off*1.8,r:3.8,d:forcePower*player.yellowForce*[0,.26,.23,.22][level],charge:false,pod:true,forceKind:'yellow',forceColor:color,homingPlayer:(1.55+level*.35)*player.yellowGuidance,waveRay:true})
    }
    if(dir<0)for(let i=firstShot;i<shots.length;i++)if(!shots[i].bit)shots[i].rearForce=true;
    player.forceFireTimer=FORCE_EMISSION_INTERVAL;
    if(trainingSession?.id==='first-flight'&&source!=='auto')trainingNote('forceShot',{color:player.laserColor});
    if(source!=='manual')diagnosticFire(firstShot);if(source!=='manual'&&runStats&&!bossLab){const count=shots.length-firstShot;runStats.shotsFired+=count;if(charge>0)runStats.chargedShots+=count}
    return true
  }
  function fireMissiles(){if(victoryDelay||!player.missileLevel||player.missileTimer>0)return;enforceCombatProgression();const count=player.missileLevel,offsets=count===1?[18]:[-18,18];for(const off of offsets)shots.push({x:player.x+8,y:player.y+off,vx:360,vy:off<0?-55:55,r:4.2,d:.75*player.damage*player.missileDamage,missile:true,homingPlayer:2.75*player.missileGuidance,pierce:0});player.missileTimer=count===2?.70:.85}
  function fire(charge=0){
    if(beamWeaponEquipped())return;
    if(victoryDelay||state!=='playing')return;
    const power=chargeOutput(charge)*player.damage*(charge?player.chargeDamage*(player.shield>0?1+(player.shieldedChargeBonus||0):1):1),count=player.gun,speed=charge?490:620,startCount=shots.length,variant=player.weaponVariant;for(let i=0;i<count;i++){const off=(i-(count-1)/2)*9,critical=Math.random()<player.critChance;shots.push({x:player.x+35,y:player.y+off,vx:speed,vy:0,r:(charge?7+charge*8:3)*(variant==='siege'&&charge?1.1:1),d:power*(critical?2:1),charge,critical,pierce:variant==='null'&&charge?1:0})}
    if(variant==='arc'&&!charge)shots.push({x:player.x+31,y:player.y-5,vx:590,vy:-58,r:3,d:power*.22,charge:false,critical:false},{x:player.x+31,y:player.y+5,vx:590,vy:58,r:3,d:power*.22,charge:false,critical:false});
    gunKit()?.shape(startCount,charge,power,count);
    trainingNote('shot',{charge,color:player.laserColor,variant,gun:gunKit()?.kind});
    fireForceLaser(charge,power);fireMissiles();if(runStats&&!bossLab){const fired=shots.length-startCount;runStats.shotsFired+=fired;if(charge)runStats.chargedShots+=fired}diagnosticFire(startCount);sfx.shot(charge)
  }
  function releaseCharge(){
    if(beamWeaponEquipped()){player.charge=0;stopBeamWeapon();return}
    if(!player||state!=='playing'||victoryDelay||storyLevel?.hold||storyLevel?.muted>0){if(player)player.charge=0;sfx.stopCharge();return}
    const charge=player.charge>=.24?player.charge:0;sfx.stopCharge();player.charge=0;
    if(!charge&&trainingSession?.cue?.id==='hangar'){trainingNote('dock');return}
    if(!charge&&player.fire>0)return;
    fire(charge);player.fire=player.rate
  }
  function togglePod(){
    const p=player?.pod;if(!p?.owned||state!=='playing')return;
    const shipPod=podKit();if(p.mode==='docked'&&shipPod&&!shipPod.ready){shipPod.refuse();systemToast(`${podCard().name} // STILL RESTING`,'#7fd4ff',1.2);return}
    if(p.mode==='docked'){p.returnSide=p.dockSide;p.mode='deployed';sfx.podDetach()}
    else if(p.mode==='deployed'){p.mode='returning';p.latchPending=true;sfx.podRecall()}
    else return;
    if(trainingSession?.id==='first-flight')trainingNote('podHandled');
  }
  // During the story's timed rear guardian test, FLIP is one action even when
  // the pod is deployed. It recalls directly to the required rear mount.
  function storyRearGuardianActive(){return boss?.ritual?.result===null&&epicHeavies.some(h=>h.active&&!h.dead&&h.rearForceVulnerability>1)}
  function togglePodMount(){const p=player?.pod;if(!p?.owned||state!=='playing')return;const quick=storyRearGuardianActive(),next=quick&&p.mode==='deployed'?'rear':p.dockSide==='front'?'rear':'front';p.dockSide=next;p.returnSide=next;if(p.mode==='docked'||quick&&p.mode==='deployed'){p.mode='returning';p.latchPending=true}systemToast(`FORCE POD // ${next.toUpperCase()} MOUNT`,'#4ef5ff');sfx.podRecall()}
  function deltaLocked(target=boss||miniBoss){
    return !!victoryDelay||stageApexIntro>=0||!!target&&!bossDamageAllowed(target)
  }
  function activateDelta(){
    const target=boss||miniBoss;
    if(!player||state!=='playing'||player.dose<100||deltaLocked(target))return;
    diagnostics.event?.('delta',{});trainingNote('delta');deltaEffectOrigins.set(player,{x:player.x,y:player.y});player.deltaFlash=1.2;enemyShots.length=0;shake=28;for(const e of enemies){if(e.dead)continue;if(e.pairRole){damageFieldHull(e,e.maxHp*.22,'delta');continue}const previousHp=e.hp;e.hp=0;diagnosticHit(e,previousHp,previousHp,'delta');particlesAt(e.x,e.y,'#fff07a',20,260)}if(target){for(const node of activeWeakNodes(target)){if(node.destroyed)continue;damageWeakNode(target,node,Math.max(5,node.max*.22),'core','delta')}}player.dose=0;diagnostics.captureBuild?.('delta-used');particlesAt(player.x,player.y,'#ffffff',90,430);systemToast(trainingSession?.id==='first-flight'?'DELTA DISCHARGED · KILLS AND FORCE BLOCKS RECHARGE DOSE':'DELTA WEAPON // SIGNAL ERASURE','#fff07a');sfx.delta()}
  const tacticalRetrofits=[
    {key:'forceTrim',category:'VANGUARD',name:'FORCE HARMONIZER',desc:'Force laser and contact output +6%.',note:'LOADOUT ADAPTATION · NO LASER LEVEL GRANTED',max:1,eligible:p=>p.pod.owned,apply:()=>player.podDamage*=1.06},
    {key:'missileTelemetry',category:'VANGUARD',name:'WARHEAD SYNCHRONIZER',desc:'Missile output +6% and guidance +8%.',note:'REQUIRES COLLECTED MISSILES · LEVEL REMAINS DROP-DRIVEN',max:1,eligible:p=>p.missileLevel>0,apply:()=>{player.missileDamage*=1.06;player.missileGuidance*=1.08}},
    {key:'precisionRelay',category:'VANGUARD',name:'PRECISION RELAY',desc:'Breaking a boss weak point generates 6% DOSE.',note:'REWARDS ACCURACY · NO PASSIVE DAMAGE MULTIPLIER',max:1,eligible:()=>true,apply:()=>player.weakBreakDose+=6},
    {key:'arsenalMaintenance',category:'VANGUARD',name:'CALIBRATED SIGHTS',desc:'Weak-point output improves by 3%. Up to three ranks.',note:'FALLBACK · RESTRAINED DIRECT OUTPUT',max:3,fallback:true,eligible:()=>true,apply:()=>player.weakDamage*=1.03},
    {key:'bitReclaimer',category:'AEGIS',name:'BIT ENERGY RECLAIMER',desc:'Every hostile shot blocked by a Bit adds 0.5% DOSE.',note:'DEFENSE SYNERGY · REQUIRES COLLECTED BITS',max:1,eligible:p=>p.bits>0,apply:()=>player.bitDose+=.5},
    {key:'doseLoop',category:'AEGIS',name:'DOSE RECIRCULATOR',desc:'All DOSE generation improves by 6%.',note:'RESOURCE FLOW · DELTA DAMAGE UNCHANGED',max:1,eligible:()=>true,apply:()=>player.doseGain*=1.06},
    {key:'fieldPatch',category:'AEGIS',name:'FIELD PATCH',desc:'Repair one hull, or gain a shield (four maximum). At full reserves, gain 8% DOSE.',note:'IMMEDIATE RECOVERY · NO MAXIMUM-HULL INCREASE',max:99,eligible:()=>true,apply:()=>{if(player.hp<player.maxHp)player.hp++;else if(!grantShield())addDose(8)}},
    {key:'aegisReserve',category:'AEGIS',name:'AEGIS RESERVE',desc:'Gain one shield charge, up to four.',note:'ONE-LAYER BUFFER · DOES NOT IMPROVE HULL',max:1,eligible:p=>p.shield<MAX_CAMPAIGN_SHIELDS,apply:()=>grantShield()},
    {key:'salvagePulse',category:'VECTOR',name:'SALVAGE PULSE',desc:'Asterprint magnet range expands and loot Surge becomes 4% stronger.',note:'LOOT SYNERGY · MAKES FIELD ASTERPRINTS SAFER TO CLAIM',max:1,eligible:()=>true,apply:()=>{player.gearMagnet+=180;player.lootSurgePower+=.04}},
    {key:'podVector',category:'VECTOR',name:'POD VECTOR SERVOS',desc:'Force deployment and recall become 12% more responsive.',note:'HANDLING UPGRADE · DAMAGE UNCHANGED',max:1,eligible:p=>p.pod.owned,apply:()=>player.podMove*=1.12},
    {key:'chargeBaffle',category:'VECTOR',name:'CHARGE BAFFLE',desc:'Wave-cannon charge time improves by 6%.',note:'TEMPO GAIN · SHOT POWER UNCHANGED',max:1,eligible:()=>true,apply:()=>player.chargeSpeed*=1.06},
    {key:'controlMaintenance',category:'VECTOR',name:'VECTOR TRIM',desc:'Flight response improves by 4%. Up to three ranks.',note:'FALLBACK · COLLISION PROFILE UNCHANGED',max:3,fallback:true,eligible:()=>true,apply:()=>player.speed*=1.04}
  ];
  const skillPaths=[
    {name:'VANGUARD',tag:'ARSENAL DOCTRINE',nodes:[
      {id:'v1',name:'TARGETING CORE',desc:'Weak-point output +4%. Unlocks Vanguard branches.',apply:()=>player.weakDamage*=1.04},
      {id:'v2',name:'FIGHTER LINK',desc:'Fighter-shot output +4%.',apply:()=>player.damage*=1.04},
      {id:'v3',name:'FORCE LINK',desc:'Force laser and contact output +5%.',apply:()=>player.podDamage*=1.05},
      {id:'v4',name:'PAYLOAD LINK',desc:'Missile output +5% and guidance +6%.',apply:()=>{player.missileDamage*=1.05;player.missileGuidance*=1.06}},
      {id:'v5',name:'SPECTRUM LENS',desc:'Red, Blue, and Yellow Force output +5%.',apply:()=>{player.redForce*=1.05;player.blueForce*=1.05;player.yellowForce*=1.05}},
      {id:'v6',name:'HUNTER SIGNAL',desc:'CAPSTONE — every destroyed weak point generates 12% DOSE.',apply:()=>player.weakBreakDose+=12}
    ]},
    {name:'AEGIS',tag:'DEFENSE DOCTRINE',nodes:[
      {id:'a1',name:'WARD CORE',desc:'Gain one shield, up to four. Unlocks Aegis branches.',apply:()=>grantShield()},
      {id:'a2',name:'FORCE BARRIER',desc:'Force interception radius +1.',apply:()=>player.pod.r+=1},
      {id:'a3',name:'BIT RECLAMATION',desc:'Bit blocks generate 0.4% DOSE.',apply:()=>player.bitDose+=.4},
      {id:'a4',name:'ABSORPTION LOOP',desc:'All DOSE generation +5%.',apply:()=>player.doseGain*=1.05},
      {id:'a5',name:'FIELD NANITES',desc:'Repair one hull after each main boss.',apply:()=>player.repairOnApex=1},
      {id:'a6',name:'CITADEL SIGNAL',desc:'CAPSTONE — survive one lethal hull hit per stage at one hull.',apply:()=>{player.secondChance=true;player.secondChanceReady=true}}
    ]},
    {name:'VECTOR',tag:'CONTROL DOCTRINE',nodes:[
      {id:'p1',name:'MOTION CORE',desc:'Flight response +4%. Unlocks Vector branches.',apply:()=>player.speed*=1.04},
      {id:'p2',name:'POD SERVOS',desc:'Force deployment and recall +10%.',apply:()=>player.podMove*=1.1},
      {id:'p3',name:'CHARGE GOVERNOR',desc:'Wave-cannon charge speed +5%.',apply:()=>player.chargeSpeed*=1.05},
      {id:'p4',name:'REAR-MOUNT RELAY',desc:'Rear-mounted Force output +8%.',apply:()=>player.rearForce*=1.08},
      {id:'p5',name:'GUIDANCE WEAVE',desc:'Missile tracking response +10%.',apply:()=>player.missileGuidance*=1.1},
      {id:'p6',name:'EVENT HORIZON',desc:'CAPSTONE — breaking a weak point triggers a four-second flight and charge Surge.',apply:()=>player.weakOverdrive=4}
    ]}
  ];
  const bloodstarNodePixels=[
    [
      [[130,258],[130,343],[283,173],[408,169],[453,245],[453,382],[405,457],[283,453]],
      [[112,276],[112,335],[275,178],[377,200],[436,266],[435,365],[375,428],[273,408]],
      [[135,268],[135,325],[285,152],[380,168],[446,213],[446,355],[382,406],[285,410]],
      [[98,249],[98,323],[242,143],[368,145],[414,219],[416,354],[366,430],[242,425]]
    ],
    [
      [[118,302],[118,360],[284,157],[402,176],[464,305],[468,398],[400,483],[272,518]],
      [[92,306],[92,367],[259,178],[359,193],[453,340],[446,387],[365,480],[233,506]],
      [[126,260],[126,325],[287,160],[410,142],[476,294],[469,344],[404,415],[286,424]],
      [[91,249],[91,324],[248,113],[361,135],[429,257],[441,343],[360,428],[242,472]]
    ]
  ];
  const bloodstarTentacleAngles=[
    [[-1.38,-.72,-.17,.29,.68,1.07],[-.72,-.60,.15,.76,.75,.95],[-.86,-.81,-.45,1.09,.75,1.11],[-1.01,-.74,-.21,.19,.62,1.10]],
    [[-1.02,-.78,-.34,.38,.66,.96],[-1.05,-.80,-1.30,1.05,1.16,1.22],[-1.03,.06,-.78,1.03,.97,2.77],[-1.13,-.69,-.29,.24,.68,1.12]]
  ];
  const twinMawNodePixels=[
    [
      [[277,162],[277,429],[549,292]],
      [[220,162],[221,429],[504,294]]
    ],
    [
      [[177,162],[181,381],[288,169],[293,374]],
      [[97,170],[101,370],[217,170],[219,370]]
    ]
  ];
  const helixNodePixels=[
    [
      [[342,146],[342,456],[241,304]],
      [[286,146],[286,456],[185,304]]
    ],
    [
      [[250,80],[285,392],[165,242],[400,241]],
      [[198,80],[233,392],[113,242],[348,241]]
    ]
  ];
  const riftNodePixels=[
    [
      [[380,78],[362,433],[368,273]],
      [[350,98],[352,416],[325,276]],
      [[387,54],[365,414],[368,256]],
      [[349,48],[351,414],[327,254]]
    ],
    [
      [[401,108],[399,430],[604,270],[355,277]],
      [[383,132],[377,415],[572,270],[335,282]],
      [[390,62],[365,442],[660,272],[327,255]],
      [[375,76],[382,439],[626,276],[319,258]]
    ]
  ];
  const riftFrameRegistration=[[[0,0],[43,-3],[0,17],[41,19]],[[0,0],[20,-5],[28,22],[36,19]]];
  const riftOuterArcPixels=[
    [[[431,69],[514,102]],[[580,180],[598,258]],[[568,389],[469,441]]],
    [[[427,90],[496,112]],[[548,177],[576,246]],[[492,392],[409,424]]],
    [[[432,67],[508,105]],[[578,179],[598,253]],[[570,389],[462,440]]],
    [[[430,68],[510,105]],[[579,180],[600,254]],[[570,388],[467,439]]]
  ];
  const blendFrameData=(a,b)=>typeof a==='number'?(a+b)/2:a.map((value,index)=>blendFrameData(value,b[index]));
  const interleaveFrameData=frames=>frames.flatMap((frame,index)=>[frame,blendFrameData(frame,frames[(index+1)%frames.length])]);
  const riftAnimatedNodePixels=[interleaveFrameData(riftNodePixels[0]),riftNodePixels[1]];
  const riftAnimatedRegistration=[interleaveFrameData(riftFrameRegistration[0]),riftFrameRegistration[1]];
  const riftSmoothedOuterArcs=[
    [[[472,38],[492,69]],[[634,191],[618,231]],[[582,398],[510,445]]],
    [[[470,43],[485,71]],[[624,181],[621,220]],[[580,390],[504,428]]],
    [[[429,65],[450,96]],[[570,209],[556,238]],[[519,391],[456,429]]],
    [[[448,69],[465,100]],[[579,219],[570,239]],[[520,393],[463,438]]],
    [[[480,36],[498,67]],[[625,179],[611,216]],[[574,376],[510,423]]],
    [[[470,36],[493,66]],[[619,177],[609,206]],[[568,368],[511,417]]],
    [[[439,35],[458,67]],[[586,179],[575,216]],[[537,376],[470,424]]],
    [[[444,44],[463,70]],[[583,187],[578,219]],[[529,372],[479,414]]]
  ];
  const ironBloomNodePixels=[
    interleaveFrameData([
      [[187.8,215.6],[127.8,257.8],[177.5,435.8]],
      [[184.7,207.6],[186.5,313.1],[182.1,429]],
      [[177.5,196.9],[107.4,254],[171.8,438.3]],
      [[182.8,220],[127.1,261.5],[183.8,416.2]]
    ]),
    interleaveFrameData([
      [[170.9,191.1],[123.4,243.3],[167.2,455.4],[300.2,317.7]],
      [[197.6,141.8],[121.8,233.3],[205.5,475.6],[303.9,317]],
      [[218.7,162.9],[92.3,220.1],[164.7,456.2],[296.6,321.8]],
      [[156.1,191.1],[121.9,244.8],[179.3,427.2],[298.7,315.2]]
    ])
  ];
  const voidLeviathanNodePixels=[
    [
      [[215.9,196.4],[179.8,265],[309.8,209.3]],[[214.3,188.9],[184.4,269.8],[308.1,202]],
      [[204.5,195.8],[193.6,272],[297.3,208.6]],[[201.1,204.3],[193.9,229.4],[288.2,223.3]],
      [[207.6,206.9],[201.9,230.4],[288.6,227.9]],[[221.5,193.3],[189.4,260.6],[292.6,218.5]],
      [[206.6,205.9],[186.2,245.3],[301,216.2]],[[218.7,198.1],[185.9,262.6],[306.2,203.4]],
      [[205,199.7],[175.3,263.6],[290,210.2]],[[221.6,203],[198.1,267.1],[315.9,205.4]],
      [[216.6,188.2],[182.7,242.6],[308.7,196.5]],[[204.8,197.8],[199.5,245],[321,200.6]],
      [[218.5,195],[178.7,259.5],[309.7,212.3]],[[226.7,190.5],[193.5,250.3],[321.9,197.4]],
      [[211.4,201.4],[182.7,274],[307.1,211.3]],[[227.7,185.7],[189.9,249.2],[321.6,203.6]]
    ],
    [
      [[220.5,209.8],[179.9,274],[365.9,246],[403.4,246.8]],[[222,197.8],[183.4,262.6],[361.5,244.4],[417.1,249.9]],
      [[222.6,193.8],[179.4,258.3],[364.2,245.3],[433,252.5]],[[230.8,199.7],[181.9,263.4],[362.2,260.9],[456,260.3]],
      [[226,212],[187.7,274.1],[365.6,259.6],[459.4,265.6]],[[229,201.5],[184.1,269.3],[361.3,258.7],[453.5,258.8]],
      [[239.6,203.3],[179.3,268.5],[366,259.8],[430.5,256.3]],[[230.9,205.5],[186,267.3],[366.9,254],[412.6,250.7]],
      [[240.7,223.2],[193.6,280.4],[363.8,253.6],[395.4,247.3]],[[224.7,205.8],[178,262.6],[365.6,240.3],[399.7,247]],
      [[241,222.9],[180.8,288.5],[370.1,249.3],[398.3,248.2]],[[223.7,198.2],[180.4,262.2],[364.7,235.6],[397.9,249.4]],
      [[227.1,208.3],[184.5,269.8],[369.3,242.3],[403.1,250.6]],[[236.8,196.7],[184.3,261.4],[367.7,237.8],[404.8,259.2]],
      [[230.4,192.7],[184.7,255.1],[367.2,232.6],[401,246.8]],[[225.8,196.5],[183.1,256.7],[364.7,235.1],[401.9,237.9]]
    ]
  ];
  const voidLeviathanAnchorPixels=[[214,197],[228,205]];
  const voidLeviathanGranularCellSize=1254/4;
  const voidLeviathanGranularNodeBases=[
    [[127,120],[108,155],[183,130],[105,260],[197,267]],
    [[136,103],[110,137],[196,126],[104,220],[142,253],[218,248]]
  ];
  const voidLeviathanGranularNodeMotion=[
    [[1.1,.8,0],[1.35,2.15,.35],[1.15,.9,.95],[3.2,4.8,.4],[3.5,5.2,1.35]],
    [[1.1,.8,0],[1.4,2.2,.35],[1.2,1,.9],[3.3,4.8,.2],[4.1,5.5,1.05],[3.8,5.2,1.8]]
  ];
  const voidLeviathanTentacleWeakAngles=[[-.62,-.72],[-.58,-.66,-.82]];
  const voidLeviathanGranularFrameShift=[
    [[0,0],[-18,0],[-22,0],[-26,0],[-6,-16],[-24,-16],[-26,-16],[-34,-16],[-8,-30],[-18,-34],[-26,-32],[-38,-30],[-6,-62],[-14,-58],[-26,-60],[-36,-62]],
    [[0,0],[-24,0],[-26,-2],[-42,-2],[-6,-18],[-28,-16],[-30,-18],[-44,-18],[-10,-32],[-32,-32],[-36,-32],[-46,-34],[-14,-50],[-30,-50],[-36,-50],[-46,-50]]
  ];
  const prismWardenCellWidth=384,prismWardenCellHeight=256,prismWardenContentScale=.86,prismWardenRenderWidth=312;
  const prismWardenFrameShift=[[-4.5,3.8],[.3,3.2],[4,1.7],[3.9,1.8],[-4.2,1.8],[0,-2.1],[3.7,-3],[1.4,-2.7],[-2.3,-2],[-.6,-3.3],[2.1,-6.4],[.8,-3.2],[-3.8,1.7],[0,1.2],[-.1,-.1],[-.3,0]];
  const prismWardenNodePixels=[
    [[188,129.5],[279.3,75.5],[273.1,199.3],[319.3,136.8]],[[183.2,130.1],[272.8,73.8],[268.8,198.7],[312.5,136.3]],
    [[179.5,131.6],[268.6,74.6],[266.5,197.7],[310.5,136.3]],[[179.6,131.5],[268.7,74.1],[267.2,197.3],[311.4,138.2]],
    [[187.7,131.5],[278.4,74.7],[277.2,201.2],[323,141.1]],[[183.5,135.4],[280.8,78.7],[277.9,204.9],[321.5,142.6]],
    [[179.8,136.3],[277.4,78.3],[279.9,203.4],[316.2,144.7]],[[182.1,136],[274.9,79.8],[275.5,200],[316.1,144]],
    [[185.8,135.3],[281.5,77.3],[278,205.7],[326.5,142]],[[184.1,136.6],[276.8,80.5],[276.6,199.5],[320.2,145.3]],
    [[181.4,139.7],[279.1,77],[279.5,203.3],[317.9,147.4]],[[182.7,136.5],[270.5,79.8],[274,199.7],[317.8,148.4]],
    [[187.3,131.6],[278.4,77.8],[273.9,199.4],[319.1,138.5]],[[183.5,132.1],[271.9,76.1],[267.5,198.4],[312.2,138.4]],
    [[183.6,133.4],[272.4,78.9],[272.9,197.3],[315.8,143]],[[183.8,133.3],[270.7,78],[270.2,198.3],[312.7,142.3]]
  ];
  const gravebellCellSize=320,gravebellRenderSize=300;
  const gravebellNodePixels=[
    [
      [[139.1,101.8],[154.5,173.4],[222.2,154]],[[140.1,102.7],[159.4,174.7],[224.1,158.1]],[[140.1,104.8],[155.3,173.9],[224.2,159.8]],[[134.6,105.8],[149.8,171.9],[220.4,163.4]],
      [[135.3,106.4],[154.2,177],[221.5,167.2]],[[136,107],[158.4,180],[222.4,170.1]],[[138,108.2],[160.4,180.4],[222.4,172.3]],[[134.8,110.5],[154.9,178],[222.4,173.4]],
      [[136.1,111],[153.4,179.2],[222.4,174.2]],[[138,112],[154.9,181.2],[223.1,174.9]],[[138.2,113],[153.8,181.6],[223.5,175.3]],[[132.7,113.9],[148.3,180.2],[218,177]],
      [[130.7,112.5],[148,175.9],[222.2,172]],[[128.3,110.6],[151.2,170.8],[227.4,166.5]],[[125.3,108.6],[151.4,166.4],[230.8,162.9]],[[125.1,103.1],[145.9,161.5],[225.3,165.6]]
    ],
    [
      [[141.8,119.3],[171.2,181.6],[98.5,201.5],[261.6,209.6]],[[139.5,120.8],[165.7,181.4],[95.1,200.7],[256.1,204.1]],[[136.6,120.7],[161.3,180.8],[91.5,198.7],[250.6,205.5]],[[136.8,122.7],[159.1,181.3],[89.2,197.8],[245.1,204.4]],
      [[140.9,121.9],[164.6,179.4],[94.7,195.7],[249.1,204.7]],[[141.7,122.5],[166.7,180.5],[92.2,193.3],[250.8,199.2]],[[142.2,121.5],[169.2,180.1],[95.3,192.7],[253.9,194.4]],[[139.6,120.9],[163.7,179.3],[89.9,195.4],[248.4,198.4]],
      [[142.8,120.8],[169.2,179.6],[93.8,192.1],[252.5,197.6]],[[140.2,120.1],[163.7,180.1],[95.1,193.4],[247,198.1]],[[140,119.4],[165.7,179.2],[92.3,191.3],[250.6,197.5]],[[137,118.4],[160.2,176.5],[87.7,191.1],[245.1,198.2]],
      [[142.5,120.2],[162.3,171],[87.7,191.1],[239.6,201.1]],[[148,121.8],[160.8,165.5],[93.2,185.6],[234.1,201.1]],[[150.6,126.4],[158.6,160],[97.7,186.6],[228.6,201.6]],[[150.2,131.3],[156,154.5],[99.8,187.7],[223.9,200.7]]
    ]
  ];
  const gravebellWeakRadii=[[[11,9],[15,22],[13,13]],[[11,9],[26,22],[12,12],[12,12]]];
  const solarHydraCellSize=320,solarHydraRenderSize=300;
  const solarHydraNodePixels=[
    [
      [[127.8,119.1],[111.8,169.4],[106,223.1],[186.2,173.3]],[[121.7,125.4],[108.8,166.6],[100,216.7],[177.7,175.2]],[[126.2,126.9],[110.3,165.8],[104.7,220.7],[179.5,174.6]],[[114,122.6],[105,164.4],[92.2,217.9],[170.5,177.4]],
      [[124.3,115.5],[105.9,166.3],[107.2,222.8],[186.3,167.3]],[[122.8,121.2],[106.6,160.5],[99.7,222.9],[178.6,169.8]],[[121,123],[107.2,159.6],[101.3,222.7],[178.8,170.3]],[[106.6,116.7],[97,159.9],[84.9,222.1],[163.3,171]],
      [[122.3,121.8],[107.2,161.9],[101.8,222.3],[180.5,170.8]],[[118.6,124.4],[106,161.5],[97,222.4],[176.2,171.8]],[[116.2,125],[106.1,160.9],[95.1,221.9],[174.1,172.4]],[[104.5,119.2],[94.9,160.7],[82.1,220],[162.1,171.3]],
      [[123,98.5],[105.6,161.8],[107.4,203.3],[182.3,148]],[[117.4,103.8],[101.6,161],[97.6,203.8],[173.1,149.2]],[[118.2,98.9],[104.3,161.7],[99.6,203.5],[174.9,150]],[[113.5,103.6],[94.1,157.8],[84,205.4],[158.9,150.9]]
    ],
    [
      [[127.4,118.5],[106.5,161.6],[104.5,228.8],[183.4,166.8]],[[116,116.1],[106.8,166.4],[104.6,215.9],[168.9,168.6]],[[122.6,120.7],[100.2,163.5],[97.2,221],[176,169.4]],[[121,120.1],[97.7,168],[89.8,215.2],[168.4,170.2]],
      [[121.4,117.8],[105.5,162.7],[104,220.3],[178.4,168.5]],[[108.7,117.2],[101,165.7],[99.9,215.3],[168.5,169.4]],[[111.7,118.4],[99.1,169.5],[94.4,218.4],[169.5,169.1]],[[112.6,118.7],[97.6,167.1],[94.9,217.9],[163.9,169.4]],
      [[110.8,120.1],[96,161.6],[96.7,221.4],[174.9,168.1]],[[107.5,119.4],[97.2,164],[91.9,216.8],[168.9,168.7]],[[109.7,119.6],[94.6,162.2],[93.1,218],[170.5,168.2]],[[111.2,121.2],[96,163.5],[94.6,217.5],[162.6,170.3]],
      [[113.6,97.3],[97.2,164.9],[95.1,200.8],[174.5,154.5]],[[114.3,102.3],[98.6,162.3],[88.6,203.7],[167.7,155.2]],[[118.2,107.4],[102.5,166.7],[97.3,206.4],[173.1,157.2]],[[111.3,101.6],[94.2,163.7],[84.6,205.9],[168.2,156.3]]
    ]
  ];
  const solarHydraWeakRadii=[[[19,13],[22,13],[21,13]],[[19,13],[22,13],[21,13],[25,25]]];
  const omegaHeartCellSize=320,omegaHeartRenderSize=308;
  const omegaHeartNodePixels=[
    [
      [[122.5,175.2],[171.9,125.3],[139.5,212.2]],[[117,175.6],[166.4,125.8],[134,212.6]],[[111.5,177.7],[160.9,124.4],[128.5,214.7]],[[106,179],[155.4,124.6],[123,216]],
      [[111.5,173.5],[160.2,120.5],[128.5,210.5]],[[107.5,168],[154.7,117.6],[124.5,205]],[[107,164.5],[154.4,114.7],[124,201.5]],[[102,164.8],[148.9,112.9],[119,201.8]],
      [[107.5,162.9],[154.4,113.3],[124.5,199.9]],[[105.1,163.6],[151,112.3],[122.1,200.6]],[[106.2,164.2],[152.7,111.9],[123.2,201.2]],[[101.2,164.9],[148,110.9],[118.2,201.9]],
      [[106.7,159.4],[150.2,107],[123.7,196.4]],[[104.7,153.9],[151.5,101.5],[121.7,190.9]],[[106.1,148.4],[153.7,97.4],[123.1,185.4]],[[100.6,146.5],[148.2,95.4],[117.6,183.5]]
    ],
    [
      [[114.4,166.8],[161.1,117.5],[167.2,209.9],[226,109.1],[212.3,224.7]],[[109.2,166.8],[164.8,121.5],[167,207.4],[221.9,108],[209.9,219.5]],[[106.8,167.2],[162.9,124.2],[164.4,204.6],[220.7,107],[207.7,215.5]],[[103.3,167.3],[159.3,126.8],[161.2,202.5],[220.4,104.2],[204.3,213.7]],
      [[108.1,167],[164.8,129.3],[165.9,201.6],[220.6,106],[198.8,210.1]],[[105.1,167.3],[162.3,131.2],[163.3,200.5],[219.4,104],[193.7,210.9]],[[104.1,167.8],[161.5,131.4],[163.8,199.9],[218.3,104.3],[188.9,211.6]],[[101.1,167.5],[159.8,132],[161.9,199],[217.5,102.3],[183.8,211.5]],
      [[106.6,167.7],[163.8,131.4],[166.3,199.7],[216.9,105.9],[185.7,210.7]],[[104.4,168.1],[162.5,132.2],[165.5,199],[216.3,107.1],[183.4,210.9]],[[103.2,168.5],[162,132.2],[164.8,198.7],[213.6,108.9],[181.7,211]],[[99.8,168.4],[160.2,133.5],[163.4,197.5],[210.2,113],[179.1,210.9]],
      [[105.3,162.9],[165.5,132.6],[166.9,198.3],[206.7,114.2],[182.9,206.5]],[[103.8,162.1],[164.9,132.3],[163.3,197.6],[203.7,115.7],[181.2,204.4]],[[104.1,162],[165.5,131.7],[163.7,196.8],[200.3,116.4],[182.1,203.6]],[[100.2,161.9],[164.2,131.5],[160.6,195.8],[199.2,118.1],[179.3,203.1]]
    ]
  ];
  const omegaHeartWeakRadii=[[[25,24],[22,15],[18,14]],[[25,24],[23,16],[23,16],[13,12],[13,12]]];
  // A mission selects a boss. Art, attacks and breakable parts keep their original type IDs.
  const {bossRotation,catalogue:encounters}=window.StarfighterEncounterTactics;
  function bossTypeForWave(level=wave){return bossRotation[(level-1)%bossRotation.length]}
  const bossTypes=[
    {hp:360,c1:'#6d1748',c2:'#b62468',arms1:8,arms2:8,sides:10,move:0,weak1:[[-66,-20],[-66,11],[-11,-50],[34,-52],[50,-25],[50,25],[33,51],[-11,50]],weak2:[[-70,-4],[-70,17],[-11,-56],[32,-49],[54,-3],[55,30],[31,61],[-15,73]]},
    {hp:330,c1:'#734022',c2:'#d85c2d',arms1:4,arms2:8,sides:6,move:1,weak1:[[-61,-22],[-61,22],[-46,0]],weak2:[[-64,-38],[-64,38],[-54,-12],[-54,12]]},
    {hp:390,c1:'#42307a',c2:'#875bdb',arms1:10,arms2:12,sides:12,move:2,weak1:[[-60,-30],[-60,30],[-52,0]],weak2:[[-65,-18],[-65,18],[-54,-48],[-54,48]]},
    {hp:345,c1:'#155c69',c2:'#18a7a6',arms1:5,arms2:7,sides:5,move:3,weak1:[[-61,0],[-51,-36],[-51,36]],weak2:[[-66,-30],[-66,30],[-48,-52],[-48,52]]},
    {hp:470,c1:'#665c24',c2:'#c89e2b',arms1:12,arms2:16,sides:12,move:4,weak1:[[-57,-42],[-64,0],[-57,42]],weak2:[[-66,-20],[-66,20],[-52,-50],[-52,50]]},
    {hp:410,c1:'#194d3a',c2:'#22a35d',arms1:3,arms2:5,sides:7,move:5,weak1:[[-65,-25],[-65,25],[-52,0],[-24,46],[20,48]],weak2:[[-68,-30],[-68,30],[-52,0],[-32,43],[4,52],[38,49]]},
    {hp:385,c1:'#284d77',c2:'#3c9fe0',arms1:6,arms2:9,sides:3,move:6,weak1:[[-62,0],[-51,-43],[-51,43]],weak2:[[-67,-25],[-67,25],[-49,-53],[-49,53]]},
    {hp:440,c1:'#4f405d',c2:'#9172a8',arms1:4,arms2:6,sides:8,move:7,weak1:[[-64,-30],[-64,30],[-50,0]],weak2:[[-68,-15],[-68,15],[-55,-48],[-55,48]]},
    {hp:425,c1:'#7a321d',c2:'#f0792b',arms1:7,arms2:9,sides:9,move:8,weak1:[[-62,-35],[-66,0],[-62,35]],weak2:[[-69,-28],[-69,28],[-54,-55],[-54,55]]},
    {hp:500,c1:'#6d1230',c2:'#ff245f',arms1:10,arms2:14,sides:10,move:9,weak1:[[-64,-32],[-68,0],[-64,32]],weak2:[[-70,-35],[-70,0],[-70,35],[-54,-58],[-54,58]]}
  ];
  const epicBossTypes=[
    {hp:920,c1:'#a72dff',c2:'#ff31b6',visual:'omega',weak:[[[-38,12],[10,-35],[-18,51]],[[-44,-8],[-34,34],[17,-42],[27,44]],[[-48,-38],[-49,0],[-45,39],[8,-53],[23,53]],[[-53,-46],[-56,-15],[-54,20],[-45,50],[8,-58],[34,0],[16,58]]]},
    {hp:880,c1:'#2ce36a',c2:'#c8ff3e',visual:'solar',weak:[[[-48,-39],[-57,0],[-46,40]],[[-58,-28],[-62,17],[-22,-54],[5,50]],[[-63,-43],[-67,-5],[-58,36],[-15,-58],[24,52]],[[-68,-47],[-71,-16],[-69,18],[-60,48],[-18,-62],[19,-55],[32,44]]]}
  ];
  for(const row of encounters){
    const def=row.kind==='mini'?miniBossDefs[row.type]:row.epicId!==undefined?epicBossTypes[row.epicId]:bossTypes[row.type];
    def.name=row.name
  }
  function tacticalRetrofitChoices(){const choices=[];for(const category of['VANGUARD','AEGIS','VECTOR']){const available=tacticalRetrofits.filter(u=>u.category===category&&u.eligible(player)&&(player.retrofits[u.key]||0)<u.max),primary=available.filter(u=>!u.fallback),candidates=(primary.length?primary:available).sort(()=>Math.random()-.5);if(candidates[0])choices.push(candidates[0])}return choices}
  function renderRetrofitBrief(){
    const kit=['fighter cannon'];if(player.pod.owned)kit.push(`${player.laserColor?player.laserColor+' ':''}Force (level ${player.laserLevel})`);if(player.missileLevel>0)kit.push(`${player.missileLevel} missile launcher${player.missileLevel===1?'':'s'}`);if(player.bits>0)kit.push(`${player.bits} defense Bit${player.bits===1?'':'s'}`);
    $('#upgrade-brief').textContent=`Your kit: ${kit.join(', ')}. Hull ${player.hp}/${player.maxHp}; ${player.shield} shield${player.shield===1?'':'s'}. Field Modules apply to this run.`
  }
  function retrofitContext(u){
      if(u.key==='fieldPatch')return player.hp<player.maxHp?'Right now: repair 1 hull.':player.shield<(bossLab?99:MAX_CAMPAIGN_SHIELDS)?'Right now: gain 1 shield.':'Right now: gain 8% DOSE.';
      if(u.key==='aegisReserve')return player.shield>0?`You have ${player.shield} shield${player.shield===1?'':'s'}.`:'Your shield is currently empty.';
      if(u.key==='forceTrim'&&player.pod.owned)return `${player.laserColor?player.laserColor[0].toUpperCase()+player.laserColor.slice(1)+' ':''}Force is equipped.`;
      if(u.key==='missileTelemetry'&&player.missileLevel>0)return `${player.missileLevel} missile launcher${player.missileLevel===1?' is':'s are'} equipped.`;
      if(u.key==='bitReclaimer'&&player.bits>0)return `${player.bits} defense Bit${player.bits===1?' is':'s are'} equipped.`;
      if(u.key==='podVector'&&player.pod.owned)return player.pod.mode==='docked'?`Your Force is mounted at the ${player.pod.dockSide}.`:player.pod.mode==='returning'?'Your Force is being recalled.':'Your Force is deployed.';
      if(u.key==='precisionRelay'&&player.weakBreakDose>0)return 'Adds to your existing core-break DOSE bonus.';
      if(u.key==='doseLoop')return `Your Delta meter is ${Math.round(player.dose)}% full.`;
      if(u.key==='chargeBaffle'&&player.chargeSpeed>0)return `Base full charge: ${(1.25/player.chargeSpeed).toFixed(2)} seconds.`;
      if(u.key==='salvagePulse'&&player.lootSurgeDuration>4)return `Your equipment Surge lasts ${player.lootSurgeDuration} seconds.`;
      return ''
    }
  function rewardBackdrop(screen,stage){
    screen.style.setProperty('--reward-art','url("'+stage.art+'")');
    screen.scrollTop=0;
  }
  function renderRunService(){
    const epoch=runEpoch,mission=wave,pilot=profile;
    const stage=currentStage();
    rewardBackdrop($('#upgrade'),stage);
    $('#upgrade-kicker').textContent='ELITE CLEARED   /   '+stage.name;
    $('#upgrade-title').textContent='FIELD RECOVERY';
    const container=$('#upgrade-cards');
    container.scrollTop=0;
    const {allFull}=window.StarfighterRunRewardsUI.renderService({
      container,player,onChoose:choice=>chooseRunService(choice,epoch,mission,pilot),
      onSkip:()=>chooseRunService('skip',epoch,mission,pilot)
    });
    $('#upgrade-brief').textContent=allFull?'Resume the mission when you’re ready to face the Apex.':'Choose one free service to resume the mission. Your next target is the Apex.';
  }
  function chooseRunService(choice,epoch=runEpoch,mission=wave,pilot=profile){
    if(!streamlined()||state!=='upgrade'||epoch!==runEpoch||mission!==wave||pilot!==profile||runProgression.pending!=='service'||runProgression.pendingWave!==wave)return;
    if(!['repair','shield','dose','skip'].includes(choice)||choice==='repair'&&player.hp>=player.maxHp||choice==='shield'&&player.shield>=4||choice==='dose'&&player.dose>=100)return;
    diagnostics.event?.('reward',{type:'recovery',reason:choice});runProgression=runRewards.finishService(runProgression,wave);if(choice==='repair')player.hp++;else if(choice==='shield')grantShield();else if(choice==='dose')addDose(12,{scale:false});
    diagnostics.captureBuild?.('recovery');acknowledgeOnboarding('module');player.inv=Math.max(player.inv,1);score+=choice==='skip'?0:100;resumeRun();if(state==='playing')saveRunCheckpoint('postElite');sfx.upgrade();
  }
  function renderRunPerks(){
    const epoch=runEpoch,mission=wave,pilot=profile,offering=runProgression.pending==='perk',final=!!pendingUpgrade&&runSegment==='doctrine'&&!offering;
    const stage=offering?nextStage():currentStage();
    rewardBackdrop($('#skill-tree'),stage);
    $('#skill-paths').scrollTop=0;
    const route=runMode==='rush'?'NEXT APEX   /   '+bossTypes[bossTypeForWave(wave+1)].name:
      'NEXT   /   '+missionNumber(stage)+'   '+stage.name+'   /   '+stage.hazardLabel;
    $('#tree-kicker').textContent=offering?route:final?'FINAL BUILD   /   '+stage.name:'RUN BUILD   /   '+stage.name;
    $('#tree-title').textContent=offering?'CHOOSE ONE RUN PERK':final?'MISSION COMPLETE':'YOUR ACTIVE PERKS';
    $('#skill-points').textContent=final?'Recovered gear stays in your Garage.':offering?
      (runProgression.perks.length===3?'Select a perk to compare replacements. You can back out before the swap.':'Select a perk to add it and depart. Perks last for this run.'):'Perks last for this run. Three can be active at once.';
    $('#tree-continue').textContent=offering?'DEPART WITH CURRENT BUILD':final?'FINISH RUN':pendingUpgrade?'DEPART FOR NEXT MISSION':'RETURN TO FLIGHT';
    const title=$('#tree-title').textContent,tip=$('#skill-points').textContent;
    window.StarfighterRunRewardsUI.renderPerks({
      container:$('#skill-paths'),progress:runProgression,player,inspect:!offering,final,
      onCompare:name=>{
        $('#tree-title').textContent=name?'CHOOSE A PERK TO REPLACE':title;
        $('#skill-points').textContent=name?'Pick a perk to give up for '+name+'. Back returns to the offers.':tip;
      },
      onChoose:(id,replaced)=>chooseRunPerk(id,replaced,epoch,mission,pilot)
    });
  }
  function chooseRunPerk(id,replaced,epoch=runEpoch,mission=wave,pilot=profile){
    if(!streamlined()||state!=='skilltree'||epoch!==runEpoch||mission!==wave||pilot!==profile||runProgression.pending!=='perk'||runProgression.pendingWave!==wave)return;
    try{runProgression=runRewards.choosePerk(runProgression,wave,id,replaced)}catch{return}applyRunPerks();diagnostics.event?.('reward',{type:'perk',reason:id});diagnostics.captureBuild?.('perk-choice');acknowledgeOnboarding('doctrine');score+=150;resumeRun();sfx.skill();
  }
  function presentTacticalRetrofit(after=()=>{},restoring=false){
    if(streamlined()){
      enemyShots.length=0;shots.length=0;mouse.firing=false;sfx.stopCharge();player.charge=0;pendingUpgrade=after;state='upgrade';runProgression=runRewards.offerService(runProgression,wave);renderRunService();show('upgrade');saveRunCheckpoint('module');sfx.upgrade();requestOnboarding('module');return;
    }
    $('#upgrade-cards').classList.remove('run-service-cards');
    enemyShots.length=0;shots.length=0;mouse.firing=false;sfx.stopCharge();player.charge=0;if(player.repairOnVictory&&!restoring)player.hp=Math.min(player.maxHp,player.hp+player.repairOnVictory);upgradeOpensTree=false;pendingUpgrade=after;state='upgrade';$('#upgrade-kicker').textContent=bossLab?'ELITE CORE SECURED // TEST WORKBENCH':'ELITE ASTERPRINT SECURED // FIELD ATTUNEMENT';$('#upgrade-title').textContent='CHOOSE ONE FIELD MODULE';renderRetrofitBrief();
    const pool=tacticalRetrofitChoices(),box=$('#upgrade-cards'),roles={VANGUARD:'OFFENSE',AEGIS:'DEFENSE',VECTOR:'HANDLING'},append=(parent,tag,className,text)=>{const node=document.createElement(tag);node.className=className;node.textContent=text;parent.appendChild(node);return node};
    box.classList.add('retrofit-cards');box.replaceChildren();
    for(const u of pool){
      const wrapper=document.createElement('article'),b=document.createElement('button');wrapper.className='retrofit-choice';b.type='button';b.className=`card retrofit-card retrofit-${u.category.toLowerCase()}`;b.dataset.module=u.key;
      append(b,'small','choice-category',`${roles[u.category]} · ${u.category}`);append(b,'b','choice-name',u.name);append(b,'span','choice-effect',u.desc);append(b,'span','choice-context',retrofitContext(u));
      if(u.fallback&&u.max>1)append(b,'small','choice-rank',`Rank ${(player.retrofits[u.key]||0)+1} of ${u.max}`);
      append(b,'em','choice-duration',['fieldPatch','aegisReserve'].includes(u.key)?'APPLIED ONCE · THIS RUN':'LASTS FOR THIS RUN');append(b,'span','choice-action','CHOOSE MODULE →');b.onclick=()=>chooseTacticalRetrofit(u);wrapper.appendChild(b);
      if(u.note){const details=document.createElement('details');details.className='choice-details';append(details,'summary','','Module details');append(details,'p','',u.note);wrapper.appendChild(details)}
      box.appendChild(wrapper)
    }
    show('upgrade');saveRunCheckpoint('module');sfx.upgrade();requestOnboarding('module')
  }
  function chooseTacticalRetrofit(u){if(streamlined()||state!=='upgrade')return;acknowledgeOnboarding('module');player.retrofits[u.key]=(player.retrofits[u.key]||0)+1;u.apply();diagnostics.captureBuild?.('reward');score+=100;player.inv=Math.max(player.inv,1);systemToast(`${u.name} // INSTALLED FOR THIS RUN`,'#4ef5ff');resumeRun();if(state==='playing')saveRunCheckpoint('postElite');sfx.upgrade()}
  function presentBossDoctrine(source,after=()=>{},award=true){if(streamlined()){enemyShots.length=0;shots.length=0;mouse.firing=false;sfx.stopCharge();player.charge=0;if(award){player.rank=Math.min(11,player.rank+1);const recovery=runRewards.consumeApexRepair(runProgression,wave);runProgression=recovery.state;if(recovery.repair)player.hp=Math.min(player.maxHp,player.hp+1)}if(runMode!=='replay'&&wave<10)runProgression=runRewards.offerPerks(runProgression,wave,`${profile.name}:${wave}:${Date.now()}`);pendingUpgrade=after;state='skilltree';renderRunPerks();show('skill-tree');saveRunCheckpoint('doctrine',{source});sfx.upgrade();if(!openRoundGarage())requestOnboarding('doctrine');return}enemyShots.length=0;shots.length=0;mouse.firing=false;sfx.stopCharge();player.charge=0;if(award){player.rank++;if(player.skillsSpent+player.skillPoints<player.skillCap)player.skillPoints++}upgradeOpensTree=false;pendingUpgrade=after;state='skilltree';$('#tree-kicker').textContent=source;$('#tree-title').textContent=`RANK ${player.rank} // COMMIT ONE DOCTRINE NODE`;renderSkillTree();show('skill-tree');saveRunCheckpoint('doctrine',{source});sfx.upgrade();if(!openRoundGarage())requestOnboarding('doctrine')}
  function openSkillTree(){if(!player||!['playing','upgrade'].includes(state)||streamlined()&&state==='upgrade')return;if(state==='playing'){pendingUpgrade=null;$('#tree-kicker').textContent='PILOT NEURAL MATRIX // RUN DOCTRINE';$('#tree-title').textContent='INSPECT SKILL PATHS'}state='skilltree';renderSkillTree();show('skill-tree')}
  function renderSkillTree(){
    if(streamlined()){renderRunPerks();return}$('#skill-paths').classList.remove('run-perk-screen');$('#tree-continue').textContent=pendingUpgrade?(runMode==='replay'||wave>=10?'FINISH RUN':'DEPART FOR NEXT MISSION'):'RETURN TO FLIGHT';
    const box=$('#skill-paths'),roles={VANGUARD:'Offense',AEGIS:'Defense',VECTOR:'Handling'},append=(parent,tag,className,text)=>{const node=document.createElement(tag);node.className=className;node.textContent=text;parent.appendChild(node);return node};box.replaceChildren();
    $('#skill-points').textContent=`${player.skillPoints} Doctrine point${player.skillPoints===1?'':'s'} available · ${player.skillsSpent}/${player.skillCap} chosen · This run only`;
    const context=id=>{
      if(['v3','v5','a2','p2','p4'].includes(id)&&!player.pod.owned)return 'Takes effect after you collect a Force crystal.';
      if(['v4','p5'].includes(id)&&player.missileLevel<1)return 'Takes effect after a missile pickup.';
      if(id==='a3'&&player.bits<1)return 'Takes effect after a defense Bit pickup.';
      if(id==='a1'&&player.shield>=(bossLab?99:MAX_CAMPAIGN_SHIELDS))return 'Your shields are full; this still unlocks the Defense branches.';
      return ''
    };
    for(const path of skillPaths){
      const column=document.createElement('section'),pathOwned=path.nodes.filter(node=>player.skills[node.id]).length;column.className=`tree-path tree-${path.name.toLowerCase()}`;const heading=append(column,'h3','',roles[path.name]);append(heading,'span','tree-path-name',path.name);
      path.nodes.forEach((node,i)=>{
        const owned=!!player.skills[node.id],ready=i===0||(i<path.nodes.length-1&&player.skills[path.nodes[0].id])||(i===path.nodes.length-1&&pathOwned>=path.nodes.length-1),button=document.createElement('button'),tier=i===0?'CORE':i===path.nodes.length-1?'CAPSTONE':'BRANCH';
        const reason=owned?'LEARNED':!ready?(i===path.nodes.length-1?`Learn ${path.nodes.length-1-pathOwned} more in this path`:`Learn ${path.nodes[0].name} first`):player.skillsSpent>=player.skillCap?'RUN LIMIT REACHED':player.skillPoints<1?'NO POINTS AVAILABLE':'AVAILABLE · 1 POINT';
        button.type='button';button.className=`skill-node${owned?' owned':''}`;button.disabled=owned||!ready||player.skillPoints<1||player.skillsSpent>=player.skillCap;button.dataset.node=node.id;button.dataset.tier=tier.toLowerCase();button.dataset.state=owned?'owned':button.disabled?'locked':'available';button.title=reason;
        const meta=append(button,'span','skill-node-meta','');append(meta,'span','skill-tier',tier);append(meta,'span','skill-state',reason);append(button,'b','',node.name);append(button,'span','skill-effect',node.desc);const current=!owned&&context(node.id);if(current)append(button,'small','skill-context',current);
        button.onclick=()=>learnSkill(node);column.appendChild(button)
      });box.appendChild(column)
    }
  }
  function learnSkill(node){if(streamlined())return;if(player.skillPoints<1||player.skillsSpent>=player.skillCap||player.skills[node.id])return;acknowledgeOnboarding('doctrine');player.skillPoints--;player.skillsSpent++;player.skills[node.id]=true;node.apply();diagnostics.captureBuild?.('reward');score+=150;renderSkillTree();hud();if(runSegment==='doctrine')saveRunCheckpoint('doctrine');sfx.skill()}
  function resumeRun(){state='playing';show('');const resume=pendingUpgrade;pendingUpgrade=null;upgradeOpensTree=false;if(resume)resume();if(state==='playing')resumeMusic();hud()}
  function backFromPerks(){
    const cancel=streamlined()&&runProgression.pending==='perk'&&$('#skill-paths').querySelector('[data-cancel-replacement]');
    if(cancel){cancel.click();return}
    closeSkillTree()
  }
  function closeSkillTree(){if(state!=='skilltree')return;if(streamlined()&&runProgression.pending==='perk'){runProgression=runRewards.skipPerk(runProgression,wave);acknowledgeOnboarding('doctrine')}resumeRun()}
  // Sector pressure rises through authored approaches rather than damage spikes.
  // Keep one-hit damage and readable tells; later sectors mix tighter formations.
  function sectorThreat(sector=wave){
    const level=clamp(Math.floor(Number(sector)||1),1,10),progress=(level-1)/9,ramp=progress*progress*(3-2*progress),index=level-1;
    const pressure=[1,1.12,1.22,1.30,1.38,1.44,1.49,1.53,1.57,1.60],fire=[1.05,.94,.88,.82,.77,.74,.71,.68,.66,.64],projectile=[.98,1.04,1.09,1.14,1.18,1.20,1.215,1.225,1.235,1.24];
    return{sector:level,progress,pressure:pressure[index],speedScale:1+ramp*.26,movementScale:1+ramp*.12,fireScale:fire[index],projectileScale:projectile[index],healthScale:1+ramp*.9,formationChance:.3+ramp*.25,turretChance:.14+ramp*.1,formationSpacing:52-ramp*10}
  }
  function hostileDamage(){return 1}
  function spawnEnemy(allowJackal=false,beat=null){
    const firstEnemy=enemies.length;
    const stage=currentStage(),stageStyle=stage.enemyStyle,threat=sectorThreat(),y=rand(100,H-100),roll=Math.random(),hpScale=threat.healthScale,speedScale=threat.speedScale,coolScale=threat.fireScale,contactDamage=hostileDamage();
    if(roll<threat.turretChance&&t>18)enemies.push({x:W+30,y,r:17,hp:5*hpScale,maxHp:5*hpScale,speed:70*speedScale,type:'turret',stageStyle,threat,phase:rand(0,6),cool:rand(.7,1.6)*coolScale,coolScale,contactDamage,c:stage.accent2});
    else if(roll<threat.turretChance+threat.formationChance){
      const formationKind=threat.sector<3?'arc':threat.sector<5?'stagger':'cross';
      for(let i=0;i<4;i++){
        const offset=stage.formation?stage.formation[i]*(stagePostEliteClock>=0?-1:1):Math.sin(i*1.4)*44;
        const leader=threat.sector>=2&&i===0;
        enemies.push({x:W+30+i*threat.formationSpacing,y:clamp(y+offset,65,H-65),r:leader?14:10,hp:(leader?2:1)*hpScale,maxHp:(leader?2:1)*hpScale,speed:135*speedScale,type:leader?'drone':'wing',stageStyle,threat,formationKind,formationIndex:i,formationCount:4,phase:i*.6,cool:leader?rand(1.4,2.1)*coolScale:99,coolScale,contactDamage,c:leader?stage.accent2:stage.accent})
      }
    }else enemies.push({x:W+30,y,r:14,hp:2*hpScale,maxHp:2*hpScale,speed:105*speedScale,type:'drone',stageStyle,threat,phase:rand(0,6),cool:rand(1.15,2.2)*coolScale,coolScale,contactDamage,c:stage.accent2});
    if(allowJackal){
      const slot=enemies.slice(firstEnemy).find(e=>e.type==='wing'||(e.type==='drone'&&e.formationIndex===undefined));
      if(slot){
        Object.assign(slot,makeWakeJackal(false,slot.x,slot.y));wakeJackalWait=null;
        if(wave===2&&stagePostEliteClock>=0&&stageEncounterCursor===1)stageEncounterCursor++
      }
    }
    const first=enemies[firstEnemy];
    if(first.type==='turret'&&roll<threat.turretChance*.5&&fieldRoleSlotAvailable(beat,5,'iris-scarab')){
      Object.assign(first,makeIrisScarab(false,first.x,first.y))
    }else if(first.type==='drone'&&!first.combatRole){
      // A carrier can peel off the back of a formation. Keep its leader and any Jackal in place.
      const formation=first.formationIndex===0;
      const slot=formation?enemies.length-1:firstEnemy;
      const candidate=enemies[slot];
      const station=!formation&&fieldRoleSlotAvailable(beat,7,'splice-moth')?chooseMothStation(first):null;
      if(station&&(station.wounded||roll>(1+threat.turretChance+threat.formationChance)/2)){
        enemies[slot]=makeSpliceMoth(false,first.x,station.x,station.y)
      }else if(t>=nextBellTenderAt&&(!formation||roll<threat.turretChance+threat.formationChance*.5)&&
        fieldRoleSlotAvailable(beat,3,'bell-tender')&&!stageHazards.some(h=>h.type==='bell-buoy'&&!h.dead)){
        enemies[slot]=makeBellTender(false,candidate.x,candidate.y)
      }
    }
    assignEnemyRoles(firstEnemy)
  }
  const enemyRoleHints=new Set();
  const counterattackArrival=.4, jackalHookWarning=.45, wakeJackalWarning=.5, jackalBurstInterval=.2;
  const wakeJackalRearX=42, wakeJackalGap=96, jackalTurnTime=.5;
  const wakeJackalArt=loadBossAsset('assets/enemies/wake-jackal.png',true);
  let wakeJackalWait=null;
  let nextBellTenderAt=0;
  const bellTenderArrival=5.5, bellTenderSpacing=4, bellClawTime=.6, bellMountY=19, bellArmTime=.4, bellArmedTime=3, bellFoldTime=.4;
  const bellPulseStart=bellArmTime+.5, bellPulseTime=.5, bellPulseReach=128;
  const bellTenderArt=loadBossAsset('assets/enemies/bell-tender.png',true),bellBuoyArt=loadBossAsset('assets/enemies/bell-tender-buoy.png',true);
  const irisScarabArt=loadBossAsset('assets/enemies/iris-scarab.png',true);
  const scarabBraceTime=.7,scarabShotDelay=.5,scarabBurstDelay=.4,scarabLockTime=.1;
  const scarabRecovery=1.6-scarabShotDelay-scarabBurstDelay;
  const spliceMothArt=loadBossAsset('assets/enemies/splice-moth.png',true);
  const mothFlight=1.25,mothLane=58,mothReach=180,mothWindup=1.1,mothRecovery=.5;
  function fieldSpecialistsEnabled(){
    return (!runActive||runMode!=='rush')&&(!bossLab||bossLabLevel)&&!trainingSession&&!window.STARFIGHTER_TRAINING_SANDBOX
  }
  function authoredCounterattackMission(){
    return (wave===2||wave===4||wave===5||wave===7)&&fieldSpecialistsEnabled()
  }
  function authoredCounterattackActive(){
    return stagePostEliteClock>=0&&stagePostEliteClock<10&&authoredCounterattackMission()&&enemies.some(e=>e.roleState?.authored&&!e.dead&&e.hp>0)
  }
  function makeWakeJackal(authored,x=W+32,y=player.y){
    const passY=Math.abs(y-player.y)>=48?y:player.y+(player.y<H/2?64:-64);
    const hp=authored&&wave===2?2:wave>=7?4:3;
    return {type:'wing',combatRole:'wake-jackal',roleState:{mode:'pass',time:0,authored,paired:authored&&wave===4,
      facing:-1,brakeX:clamp(player.x+340,W*.62,W-42)},
      x,y:clamp(passY,32,H-32),r:13,hp,maxHp:hp,speed:0,phase:0,c:'#ff59ab'}
  }
  function repeatJackalReady(dt,beat){
    if(wave<2||!fieldSpecialistsEnabled()||stageIntro>0||(beat.kind!=='pressure'&&beat.kind!=='test'))return false;
    if(wave===2&&(stagePostEliteClock<0||stageEncounterCursor===0))return false;
    const specialists=enemies.filter(e=>e.combatRole&&!e.dead&&e.hp>0);
    if(specialists.some(e=>e.combatRole==='wake-jackal'))return false;
    if(wakeJackalWait===null)wakeJackalWait=rand(5.5,8.5);
    wakeJackalWait=Math.max(0,wakeJackalWait-dt);
    return wakeJackalWait===0&&specialists.length<(wave<4?1:2)
  }
  function otherFieldRoleCap(){
    // A due Jackal needs a wing or drone. Let the next free slot survive an intervening turret batch.
    return (wave<4?1:2)-(wakeJackalWait===0?1:0)
  }
  function bellTenderDebutActive(){
    return wave===3&&stagePostEliteClock<0&&(enemies.some(e=>e.combatRole==='bell-tender'&&e.roleState.authored&&e.roleState.mode!=='exit'&&!e.dead&&e.hp>0)||
      stageHazards.some(h=>h.type==='bell-buoy'&&h.authored&&!h.dead))
  }
  function makeBellTender(authored,x=W+32,y=player.y-78){
    nextBellTenderAt=t+bellTenderSpacing;
    const hp=wave>=7?5:4;
    return {type:'drone',combatRole:'bell-tender',roleState:{mode:'approach',time:0,authored},
      x,y:clamp(y,54,H-108),r:15,hp,maxHp:hp,speed:0,phase:0,c:'#ff967b'}
  }
  function updateBellTender(e,dt){
    const role=e.roleState;
    if(role.mode==='approach'){
      const holdX=Math.min(W-40,player.x+158);
      e.x+=clamp(holdX-e.x,-330*dt,180*dt);
      const hoverY=clamp(player.y-78,54,H-108);
      e.y+=clamp(hoverY-e.y,-230*dt,230*dt);
      if(e.x===holdX&&enemyRoleCanTell(e)){
        role.anchorX=clamp(player.x+90,e.x-110,e.x-28);
        role.anchorY=clamp(player.y,e.y+46,e.y+104);
        role.mode='windup';role.time=0
      }
    }else if(role.mode==='windup'){
      role.time+=dt;
      e.x=Math.max(role.anchorX+22,e.x-32*dt)
    }else{
      e.x-=275*dt;e.y=Math.max(48,e.y-155*dt)
    }
  }
  function releaseBellBuoy(e){
    const role=e.roleState;
    stageHazards.push({type:'bell-buoy',x:role.anchorX,y:role.anchorY,r:11,hp:1,phase:0,
      life:bellArmTime+bellArmedTime+bellFoldTime,color:'#ff977e',authored:role.authored});
    role.mode='exit'
  }
  function fieldRoleSlotAvailable(beat,firstMission,role){
    if(!beat||(beat.kind!=='pressure'&&beat.kind!=='test')||wave<firstMission||stageIntro>0||!fieldSpecialistsEnabled())return false;
    if(wave===firstMission){
      if(role==='bell-tender'){
        if(stagePostEliteClock<0&&stageEncounterCursor===0)return false
      }else if(stagePostEliteClock<0||stageEncounterCursor===0)return false
    }
    const active=enemies.filter(e=>e.combatRole&&e.hp>0&&!e.dead);
    return active.length<otherFieldRoleCap()&&!active.some(e=>e.combatRole===role)
  }
  function makeIrisScarab(authored,x=W+32,y=player.y){
    let row=clamp(y,70,H-70);
    if(x-player.x<220&&Math.abs(row-player.y)<64)row=player.y+(player.y<H/2?72:-72);
    const hp=wave>=7?8:7;
    return {type:'turret',combatRole:'iris-scarab',x,y:row,r:19,hp,maxHp:hp,speed:0,phase:0,c:'#c89973',
      roleState:{mode:'approach',time:0,authored,holdX:clamp(player.x+310,W*.52,W-74),exitSide:row<H/2?-1:1}}
  }
  function scarabPetalsOpen(e){
    return e.roleState.mode==='windup'||e.roleState.mode==='burst'||e.roleState.mode==='recover'
  }
  function updateIrisScarab(e,dt){
    const role=e.roleState;
    if((role.mode==='approach'||role.mode==='braced')&&e.x-player.x>=220){
      e.y+=clamp(player.y-e.y,-165*dt,165*dt)
    }
    switch(role.mode){
      case 'approach':
        e.x=Math.max(role.holdX,e.x-280*dt);
        if(e.x===role.holdX)role.mode='braced';
        break;
      case 'braced':
        role.time+=dt;
        if(role.time>=scarabBraceTime-1e-9&&enemyRoleCanTell(e)){role.mode='windup';role.time=0}
        else if(role.time>=scarabBraceTime+1.5)role.mode='exit';
        break;
      case 'windup':
        role.time+=dt;
        break;
      case 'burst':
        role.time+=dt;
        // Sample the dodge once. The muzzle then shows the fixed return shot for 0.3s.
        if(role.time>=scarabLockTime-1e-9&&role.followAngle===undefined){
          role.followAngle=e.x-player.x>=220?Math.atan2(player.y-e.y,player.x-(e.x-22)):null
        }
        break;
      case 'recover':
        role.time+=dt;
        if(role.time>=scarabRecovery-1e-9)role.mode='exit';
        break;
      case 'exit':
        e.x-=215*dt;e.y=clamp(e.y+role.exitSide*85*dt,48,H-48);
        break
    }
  }
  function fireIrisScarab(e){
    const role=e.roleState,first=role.mode==='windup';
    if(first||role.followAngle!=null){
      e.kickTime=.18;
      fireFrom(e.x-22,e.y,first?Math.PI:role.followAngle,first?720:760,4,{scarabShot:true});
      sfx.enemyShot(false)
    }
    role.mode=first?'burst':'recover';role.time=0
  }
  function mothCanRepair(ally){
    return !ally.dead&&ally.hp>0&&ally.maxHp>0&&!ally.rangeTarget&&ally.combatRole!=='splice-moth'&&
      (ally.type==='drone'||ally.type==='wing'||ally.type==='turret')
  }
  function chooseMothStation(slot){
    // Aim ahead of the pack once, at spawn. Ships can still enter or leave before release.
    const pack=[];
    for(const ally of enemies){
      if(ally===slot||!mothCanRepair(ally)||ally.x>W-24)continue;
      const x=ally.x-(ally.speed||0)*(mothFlight+mothWindup);
      if(x>0)pack.push({x,y:ally.y,wounded:ally.hp<ally.maxHp})
    }
    let best=null;
    for(const ship of pack){
      const x=clamp(ship.x+36,W*.32,W*.72),y=clamp(ship.y+(ship.y>=H/2?-mothLane:mothLane),110,H-110);
      let wounded=0,count=0;
      for(const p of pack){
        if(Math.hypot(x-p.x,y-p.y)>mothReach)continue;
        count++;if(p.wounded)wounded++
      }
      if(count&&(!best||wounded>best.wounded||(wounded===best.wounded&&count>best.count)))best={x,y,wounded,count}
    }
    return best
  }
  function makeSpliceMoth(authored,x,stopX,stopY){
    const side=stopY>=H/2?1:-1,y=stopY+side*mothLane;
    return {type:'drone',combatRole:'splice-moth',x,y,r:16,hp:5,maxHp:5,speed:0,phase:0,c:'#c0a9dd',
      roleState:{mode:'approach',time:0,authored,startX:x,startY:y,stopX,stopY,side}}
  }
  function spawnSpliceMothGroup(){
    const side=player.y>=H/2?-1:1;
    const center=clamp(player.y+side*(W-player.x<220?145:mothLane),135,H-135);
    // The first encounter demonstrates both sides of the same pulse.
    for(const sign of [-1,1]){
      enemies.push({type:'drone',x:W+(sign<0?30:76),y:center+sign*mothLane,r:14,hp:2,maxHp:4,
        speed:152,phase:sign<0?0:1,cool:sign<0?2.65:3.4,c:currentStage().accent2})
    }
    enemies.push(makeSpliceMoth(true,W+52,W*.68,center))
  }
  function endMothPass(e){
    e.roleState.mode='exit'
  }
  function updateSpliceMoth(e,dt){
    const role=e.roleState;
    if(role.mode==='exit'){
      e.x-=220*dt;e.y=clamp(e.y+role.side*55*dt,48,H-48);return
    }
    role.time+=dt;
    if(role.mode==='approach'){
      const u=clamp(role.time/mothFlight,0,1),ease=u+u*u*(1-u);
      e.x=role.startX+(role.stopX-role.startX)*ease;
      e.y=role.startY+(role.stopY-role.startY)*ease;
      if(e.x<=W-32&&!enemyRoleHints.has('splice-moth')){
        enemyRoleHints.add('splice-moth');
        systemToast('STITCHWING // HIT WHEN IT STOPS TO CANCEL THE HEAL','#abffdf',mothFlight-role.time+mothWindup)
      }
      if(role.time<mothFlight-1e-9)return;
      if(!enemyRoleCanTell(e)){endMothPass(e);return}
      e.x=role.stopX;e.y=role.stopY;role.mode='windup';role.time=0;
    }else if(role.mode==='recover'&&role.time>=mothRecovery-1e-9)endMothPass(e)
  }
  function resolveMothRepair(e){
    const role=e.roleState;
    if(e.dead||e.hp<=0||role.mode!=='windup'||role.time<mothWindup-1e-9)return;
    // Resolve after all movement and damage, including an interrupt on the release frame.
    for(const ally of enemies){
      if(!mothCanRepair(ally)||ally.hp>=ally.maxHp||Math.hypot(e.x-ally.x,e.y-ally.y)>mothReach)continue;
      ally.hp=Math.min(ally.maxHp,ally.hp+2);ally.repairFlash=mothRecovery
    }
    role.mode='recover';role.time=0;
    sfx.stitchwingRepair()
  }
  function damageFieldHull(e,amount,source){
    if(e.pairRole)amount*=pairMultiplier(e);
    const before=e.hp,armored=e.combatRole==='iris-scarab'&&!scarabPetalsOpen(e);
    e.hp=Math.max(0,before-amount*(armored ? .25 : 1));
    const dealt=before-e.hp;
    if(dealt>0&&e.combatRole==='splice-moth'&&e.roleState.mode==='windup')endMothPass(e);
    diagnosticHit(e,before,amount,source,armored?'armor':'body');
    if(runStats&&!bossLab)runStats.damageDealt+=dealt;
    return dealt
  }
  function fieldImpactColor(e,color){
    if(e.combatRole!=='iris-scarab')return color;
    return scarabPetalsOpen(e)?'#ff9c73':'#c1c6b7'
  }
  function spawnJackalEscort(row){
    const hp=sectorThreat().healthScale;
    const wing={type:'wing',wakeEscort:{holdX:clamp(player.x+330,W*.68,W-32),time:0,fired:false},
      x:W+32,y:row,r:10,hp,maxHp:hp,speed:0,phase:0,c:currentStage().accent};
    enemies.push(wing);return wing
  }
  // Authored moments inside a place. They follow the mission clock, so pause,
  // the Garage and a checkpoint all resume on the right one.
  function updateZoneBeats(dt){
    const clock=stagePostEliteClock>=0?stagePostEliteClock:t;
    if(!fieldSpecialistsEnabled())return;
    for(const beat of stageZone()?.beats||[])if(beat.at<=clock&&beat.at>clock-dt){
      spawnZoneBeat(beat);if(beat.hold)spawn=Math.max(spawn,beat.hold)
    }
  }
  function zoneEnemy(type,x,y,extra={}){
    const threat=sectorThreat(),stats={wing:[10,1,135],drone:[14,2,105],turret:[17,2,85.5]}[type],hp=stats[1]*threat.healthScale;
    const e={x,y,r:stats[0],hp,maxHp:hp,speed:stats[2]*threat.speedScale,type,stageStyle:currentStage().enemyStyle,threat,phase:0,cool:99,coolScale:threat.fireScale,contactDamage:hostileDamage(),c:type==='wing'?currentStage().accent:currentStage().accent2,...extra};
    enemies.push(e);return e
  }
  function spawnZoneBeat(beat){
    const count=beat.count||1,flip=beat.flip?-1:1;
    if(beat.kind==='procession'){
      // One glowing line. Each ship flies the exact curve of the ship ahead.
      for(let i=0;i<count;i++)zoneEnemy(i?'wing':'drone',W+34+i*41,H*beat.y,{speed:128*sectorThreat().movementScale,cool:i?99:1.5,serpent:{y:H*beat.y,reach:(beat.rise||112)*flip,wave:beat.span||W*.62}})
    }else if(beat.kind==='lurkers'){
      // Asleep on the rock. Light or company wakes them.
      for(let i=0;i<count;i++){
        const top=beat.sides==='top'||beat.sides==='both'&&i%2===0;
        zoneEnemy('turret',W+36+i*118,top?56:H-56,{speed:85.5,lurk:{mode:'sleep',time:0,top,turn:top?-Math.PI/2:Math.PI/2}})
      }
    }else if(beat.kind==='harvester'){addHarvester()
    }else if(beat.kind==='sleepers'){addSleepers(beat)
    }else if(beat.kind==='eggs'){addEggs(beat)
    }else if(beat.kind==='dishes'){addDishes(beat)
    }else if(beat.kind==='echo'){relay.due=7
    }else if(beat.kind==='rays'){sunlight.rays=beat;sunlight.wait=6
    }else if(beat.kind==='storm'){sunlight.kind='storm';sunlight.due=7
    }else if(beat.kind==='toll'){sunlight.kind='toll';sunlight.due=7
    }else if(beat.kind==='herd'){kiteClock.due=8;kiteClock.pair=!!beat.pair
    }else if(beat.kind==='cue'){conductor.kind='cue';conductor.due=8
    }else if(beat.kind==='blackout'){conductor.kind='blackout';conductor.due=8
    }else if(beat.kind==='taps'){conductor.knock=true
    }else if(beat.kind==='strings'){
      // Hung on wires, from a hand nobody sees. They do what the ship does, the other way round.
      for(let i=0;i<count;i++)zoneEnemy(i%2?'wing':'drone',W+36+i*66,H-player.y,{speed:84*sectorThreat().movementScale,cool:i%2?99:1.7+i*.5,wire:{lag:.12+i*.13,y:H-player.y}});
      conductor.wires=true
    }else if(beat.kind==='pocket'){addPocket(beat)
    }else if(beat.kind==='acid'){if(addWildHazard('acid'))stageHazardClock=Math.max(stageHazardClock,2.4)
    }else if(beat.kind==='alarm'){addAlarm(count)
    }else if(beat.kind==='couriers'){
      // They carry finished glass out in front. The first hit only breaks the pane.
      for(let i=0;i<count;i++){
        const e=zoneEnemy('wing',W+44+i*74,clamp(H*beat.y+(i%2?38:-38),84,H-84),{speed:112*sectorThreat().movementScale,phase:i*1.3});
        e.hp=e.maxHp=e.hp*2;e.courier={pane:true,y:e.y}
      }
    }else if(beat.kind==='shoal'){
      // They swim like fish: one turning ring that opens around whatever comes near.
      const y=H*beat.y,speed=112*sectorThreat().movementScale;
      for(let i=0;i<count;i++){const turn=i/count*Math.PI*2;zoneEnemy('wing',W+70+Math.cos(turn)*44,y+Math.sin(turn)*70,{speed,shoal:{x:W+70,y,speed,turn,reach:70}})}
    }else if(beat.kind==='choir'){
      for(let i=0;i<count;i++)for(const side of [-1,1])
        zoneEnemy(i===1?'drone':'wing',W+34+i*62,H/2+side*(flip>0?58+i*58:174-i*58),{cool:i===1?1.6:99,choir:{y:H/2+side*(flip>0?58+i*58:174-i*58)}})
    }
  }
  const LURKER_STIR=.62;
  function updateLurker(e,dt){
    const lurk=e.lurk;
    if(lurk.mode==='sleep'){
      const near=Math.hypot(e.x-player.x,e.y-player.y)<235,beam=headlightBeam();
      if(e.x<W-24&&(near||e.hp<e.maxHp||beam&&biomes.lit(beam,e.x,e.y)>.24)){lurk.mode='stir';lurk.time=0}
      else if(e.x<player.x-40)lurk.mode='passed'
    }else if(lurk.mode==='stir'){
      lurk.time+=dt;e.cool=Math.max(0,.38*(1-lurk.time/LURKER_STIR));
      if(lurk.time>=LURKER_STIR){lurk.mode='dive';lurk.time=0;lurk.fromY=e.y;lurk.toY=clamp(player.y,64,H-64);e.cool=99}
    }else if(lurk.mode==='dive'){
      // It commits to one row, then keeps going.
      lurk.time+=dt;const u=clamp(lurk.time/.75,0,1),ease=u*u*(3-2*u);
      e.y=lurk.fromY+(lurk.toY-lurk.fromY)*ease;e.speed=85.5+175*ease;lurk.turn=(lurk.top?-1:1)*Math.PI/2*(1-ease)
    }
  }
  // Low-pressure patrols fill genuinely empty flight corridors, never stack
  // another formation on top of an active encounter or a major environmental attack.
  function fieldPatrolClear(){
    return !enemies.some(e=>!e.dead&&e.hp>0&&e.x+(e.r||0)>0&&e.vigil?.kind!=='gone')&&
      !enemyShots.some(b=>!b.dead&&b.x>=0&&b.x<=W&&b.y>=0&&b.y<=H)&&
      !wildHazardActive()&&!stageHazards.some(h=>!h.dead&&h.x>player.x-120&&['gate','beam','well','bulkhead','clean','pod','watch','bell-buoy'].includes(h.type))
  }
  function updateFieldPatrol(dt,remaining){
    if(!fieldSpecialistsEnabled()||remaining<1.35||!fieldPatrolClear()){
      spawn=Math.max(spawn,.4);return
    }
    spawn-=dt;if(spawn>0)return;
    // Vary the entry side with the stage lane, leaving the opposite half open.
    const row=clamp(H*(player.y<H/2?.37:.63),90,H-90),side=row<H/2?1:-1;
    zoneEnemy('drone',W+14,row,{speed:138*sectorThreat().speedScale,cool:1.6});
    zoneEnemy('wing',W+54,row+side*48,{speed:138*sectorThreat().speedScale,cool:99});
    spawn=2.4
  }
  function updateFieldSpawns(dt){
    const beat=currentFieldBeat();
    if(beat.kind==='patrol'){updateFieldPatrol(dt,beat.end-(stagePostEliteClock>=0?stagePostEliteClock:t));return}
    if(beat.enemyScale<=0){spawn=Math.max(spawn,.4);return}
    if(beat.id==='counterattack'&&authoredCounterattackMission()){
      if(stageEncounterCursor===0){
        if(stagePostEliteClock>=counterattackArrival){
          stageEncounterCursor++;
          if(wave===7)spawnSpliceMothGroup();else enemies.push(wave===5?makeIrisScarab(true):makeWakeJackal(true));
          wakeJackalWait=null;spawn=.45
        }
        return
      }
      if(authoredCounterattackActive())return
    }
    if(wave===3&&stagePostEliteClock<0&&beat.id==='pressure'&&fieldSpecialistsEnabled()){
      if(stageEncounterCursor===0){
        if(t>=bellTenderArrival){stageEncounterCursor++;enemies.push(makeBellTender(true));spawn=.45}
        return
      }
      if(bellTenderDebutActive())return
    }
    // Let the last formation enter fully before the regroup or boss approach.
    const remaining=beat.end-(stagePostEliteClock>=0?stagePostEliteClock:t);
    if((beat.kind==='pressure'||beat.kind==='test')&&remaining<1.2){spawn=Math.max(spawn,.4);return}
    const allowJackal=repeatJackalReady(dt,beat);
    spawn-=dt;if(spawn>0)return;
    spawnEnemy(allowJackal,beat);
    const fieldClock=stagePostEliteClock>=0?STAGE_ELITE_TIME+stagePostEliteClock:t;
    spawn=Math.max(.32,(1.35-fieldClock*.006)/sectorThreat().pressure)*beat.enemyScale
  }
  function beginJackalTurn(e,fromRear){
    const role=e.roleState;
    role.mode='turn';role.time=0;role.fromX=e.x;role.fromY=e.y;role.fromRear=fromRear;
    role.toX=fromRear?wakeJackalRearX:clamp(player.x+205,210,W-40);
    if(role.paired&&!role.escort)role.escort=spawnJackalEscort(player.y)
  }
  function updateWakeJackal(e,dt){
    const role=e.roleState;
    role.time+=dt;
    switch(role.mode){
      case 'pass':
        e.x=Math.max(role.brakeX,e.x-410*dt);
        if(e.x===role.brakeX){
          if(enemyRoleCanTell(e)){
            role.attack='hooks';role.targetX=player.x;role.targetY=player.y;
            role.mode='windup';role.time=0
          }else role.mode='sweep'
        }
        break;
      case 'sweep':
        e.x=Math.max(98,e.x-530*dt);
        if(e.x===98)beginJackalTurn(e,player.x-wakeJackalRearX>=wakeJackalGap);
        break;
      case 'turn':{
        const p=Math.min(1,role.time/jackalTurnTime),q=1-p;
        const nextX=q*q*role.fromX+2*q*p*26+p*p*role.toX;
        role.facing=nextX<e.x?-1:1;e.x=nextX;
        // At the wall, stay in the flyby lane until the hull has swung out in front.
        const bank=role.fromRear?p:clamp((p-.52)/.48,0,1);
        e.y=role.fromY+(player.y-role.fromY)*bank*bank*(3-2*bank);
        if(role.escort)role.escort.y=player.y;
        if(p===1){
          role.facing=role.fromRear?1:-1;role.mode='lineup';role.time=0
        }
        break
      }
      case 'lineup':
        if(role.fromRear&&player.x-e.x<wakeJackalGap){beginJackalTurn(e,false);break}
        if(enemyRoleCanTell(e)){
          e.y=player.y;if(role.escort)role.escort.y=e.y;
          role.attack='burst';role.mode='windup';role.time=0
        }else if(role.time>=1.25){role.mode='exit';role.time=0}
        break;
      case 'windup':
      case 'burst':
        // Resolve the release after the pilot's cannon, pod and beam this frame.
        break;
      case 'recover':
        if(role.time>=.46&&(!role.escort||role.escort.dead||role.escort.wakeEscort.fired)){
          role.mode='exit';role.time=0
        }
        break;
      case 'exit':
        role.facing=-1;e.x-=325*dt;
        e.y+=clamp(role.fromY-e.y,-180*dt,180*dt);
        break
    }
  }
  function releaseJackalAttack(e){
    const role=e.roleState,hooks=role.attack==='hooks',second=role.mode==='burst';
    const delay=second?jackalBurstInterval:hooks?jackalHookWarning:wakeJackalWarning;
    if(role.time<delay-1e-9)return;
    const dir=role.facing,muzzle=e.x+dir*(hooks?5:23);
    if((player.x-e.x)*dir>=wakeJackalGap){
      e.kickTime=.18;
      if(hooks){
        for(const side of [-1,1])fireFrom(muzzle,e.y+side*14,Math.PI,450,4,{
          jackalShot:'hook',side,startX:muzzle,startY:e.y,targetY:role.targetY,span:Math.max(64,muzzle-role.targetX),vy:0
        })
      }else fireFrom(muzzle,e.y,dir>0?0:Math.PI,390,4,{jackalShot:'spike',vy:0});
      sfx.enemyShot(false)
    }
    role.mode=hooks?'sweep':second?'recover':'burst';role.time=0
  }
  function updateJackalEscort(e,dt){
    const escort=e.wakeEscort;
    if(escort.time>=1.35){e.x-=260*dt;return}
    e.x=Math.max(escort.holdX,e.x-380*dt);
    if(e.x>escort.holdX)return;
    escort.time+=dt;
    if(!escort.fired&&escort.time>=.8){
      fireFrom(e.x-19,e.y,Math.PI,330,4);sfx.enemyShot(false);escort.fired=true
    }
  }
  function assignEnemyRoles(firstIndex){
    // Replace existing slots only. Formation leaders retain their support
    // drops, and admission consumes no additional gameplay random numbers.
    if(wave<2||currentStage().id===1||trainingSession||window.STARFIGHTER_TRAINING_SANDBOX||runMode==='rush'||bossLab&&!bossLabLevel||boss||miniBoss||stageApexIntro>=0||victoryDelay||stageIntro>0)return;
    if(!['pressure','test'].includes(currentFieldBeat().kind))return;
    // Cinder has one specialist slot. Reserve its first random return before
    // another sentry can occupy that slot for the rest of the mission.
    if(wave===2&&stagePostEliteClock>=0&&stageEncounterCursor===1)return;
    const active=enemies.filter(e=>e.combatRole&&!e.dead&&e.hp>0&&e.x>-40),roles=new Set(active.map(e=>e.combatRole)),cap=otherFieldRoleCap();
    let count=active.length;
    for(let i=firstIndex;i<enemies.length&&count<cap;i++){
      const e=enemies[i];if(e.combatRole||e.role||e.dead||e.hp<=0)continue;
      const role=e.type==='turret'?'sentry':wave>=3&&e.type==='wing'&&e.formationIndex===3?'interceptor':null;
      if(!role||roles.has(role))continue;
      e.combatRole=role;e.roleState={mode:'approach',time:0};roles.add(role);count++
    }
  }
  function enemyRoleCanTell(e){
    if(state!=='playing'||!enemies.includes(e)||e.dead||e.hp<=0||e.intro>0||e.phaseTransition>0||e.hidden||e.ritual||stageIntro>0||boss||miniBoss||stageApexIntro>=0||victoryDelay||trainingSession)return false;
    // The repair field is safe to cross and can run alongside an attack warning.
    if(e.combatRole==='splice-moth')return e.x>=32&&e.x<=W-32;
    if(e.combatRole==='wake-jackal'){
      if(e.x<32||e.x>W-32||(player.x-e.x)*e.roleState.facing<wakeJackalGap)return false
    }else if(e.combatRole==='bell-tender'){
      if(e.x<32||e.x>W-32)return false
    }else if(e.x>W-70||e.x-player.x<220)return false;
    // Let the deployed buoy finish its single pressure wave before another specialist winds up.
    if(stageHazards.some(h=>h.type==='bell-buoy'&&!h.dead&&h.phase<bellPulseStart+bellPulseTime))return false;
    return !enemies.some(other=>other!==e&&other.combatRole&&other.combatRole!=='splice-moth'&&other.hp>0&&!other.dead&&['windup','commit','burst'].includes(other.roleState?.mode))&&!enemyShots.some(shot=>!shot.dead&&shot.warn>0)
  }
  function updateOrdinaryEnemyFire(e,dt){e.cool-=dt;if(e.telegraphFire){if(e.fireAnim>0){e.fireAnim+=dt;if(!e.fireReleased&&e.fireAnim>=.42){enemyFire(e,e.role==='lancer'?(e.shotCycle++%2?.08:-.08):0);e.fireReleased=true;e.recoil=.14;particlesAt(e.x-13,e.y,'#ffb36b',5,75)}if(e.fireAnim>=.76)e.fireAnim=0}else if(e.cool<=0&&e.x<W-100){e.fireAnim=.001;e.fireReleased=false;e.cool=e.role==='lancer'?1.7:rand(1.65,2.35)}}else if(e.type==='drone'){if(e.fireAnim>0){e.fireAnim+=dt;if(!e.fireReleased&&e.fireAnim>=.3){enemyFire(e);e.fireReleased=true}if(e.fireAnim>=.68)e.fireAnim=0}else if(e.cool<=0&&e.x<W-100){e.fireAnim=.001;e.fireReleased=false;e.cool=(e.role==='command'?2.05:rand(1.4,2.7))*(e.coolScale||1)}}else if(e.cool<=0&&e.x<W-100){enemyFire(e);e.cool=rand(1.4,2.7)*(e.coolScale||1)}}
  function updateEnemyRole(e,dt){
    if(e.pairRole)return true;
    if(e.kite){updateKiteShip(e,dt);return true}
    if(e.vigil){updateVigilShip(e,dt);return true}
    if(e.habit){updateHabit(e,dt);return true}
    if(e.rider){updateRider(e,dt);return true}
    if(e.combatRole==='splice-moth'){updateSpliceMoth(e,dt);return true}
    if(e.combatRole==='iris-scarab'){updateIrisScarab(e,dt);return true}
    if(e.combatRole==='bell-tender'){updateBellTender(e,dt);return true}
    if(e.combatRole==='wake-jackal'){updateWakeJackal(e,dt);return true}
    if(e.wakeEscort){updateJackalEscort(e,dt);return true}
    if(e.lurk){updateLurker(e,dt);return true}
    if(e.serpent){e.y=clamp(e.serpent.y+Math.sin((W-e.x)/e.serpent.wave*Math.PI*2)*e.serpent.reach,58,H-58);updateOrdinaryEnemyFire(e,dt);return true}
    if(e.shoal){
      const s=e.shoal;s.x-=s.speed*dt;
      // It parts as it nears the ship: each one keeps to its own side, so the middle is clear.
      const near=clamp(1-(s.x-player.x-150)/250,0,1),open=near*near*(3-2*near);
      if(!near)s.turn+=1.7*dt;else if(!s.side)s.side=Math.sin(s.turn)<0?-1:1;
      const ring=Math.sin(s.turn)*s.reach,parted=(s.side||1)*(64+84*Math.abs(Math.sin(s.turn)));
      e.x=s.x+Math.cos(s.turn)*s.reach*.62*(1+.5*open);e.y=clamp(s.y+ring+(parted-ring)*open,52,H-52);updateOrdinaryEnemyFire(e,dt);return true
    }
    if(e.hatch){
      // Out of the egg and across to a free row, then it flies like any other.
      const h=e.hatch;h.time+=dt;e.y=h.from+(h.to-h.from)*smoothStep(h.time/1.1);if(h.time>=1.1){e.hatch=null;e.stageMotion=null}return true
    }
    if(e.wire){
      const want=clamp(H-trackedShip(e.wire.lag),62,H-62);e.wire.y+=clamp(want-e.wire.y,-430*dt,430*dt);e.y=e.wire.y;updateOrdinaryEnemyFire(e,dt);return true
    }
    if(e.dread){updateDread(e,dt);return true}
    if(e.choir){e.y=e.choir.y;updateOrdinaryEnemyFire(e,dt);return true}
    if(e.courier){
      e.y=e.courier.y+Math.sin(t*1.7+e.phase)*8;
      if(e.courier.pane&&e.hp<e.maxHp){e.courier.pane=false;particlesAt(e.x-19,e.y,'#aef0e6',16,150)}
      return true
    }
    if(e.combatRole!=='sentry'&&e.combatRole!=='interceptor')return false;
    if(!(dt>0)||state!=='playing'||e.dead||e.hp<=0)return true;
    const role=e.roleState||(e.roleState={mode:'approach',time:0});
    if(e.combatRole==='sentry'){
      updateEnemyStageMotion(e,dt);e.cool-=dt;
      if(role.mode==='windup'){
        role.time=Math.min(.65,role.time+dt);e.fireAnim=role.time;
        if(role.time>=.65-1e-9){role.mode='recover';role.time=0;e.fireReleased=true;e.recoil=.14}
      }else if(role.mode==='recover'){
        role.time=Math.min(.24,role.time+dt);if(role.time>=.24-1e-9){role.mode='approach';role.time=0;e.fireAnim=0}
      }else if(e.cool<=0&&enemyRoleCanTell(e)){
        const firstShot=enemyShots.length;
        if(queuePressureLance(e)){
          enemyShots[firstShot].localEmitter=true;enemyShots[firstShot].sentry=true;
          role.mode='windup';role.time=0;e.fireAnim=.001;e.fireReleased=false;
          e.cool=Math.max(1.8,rand(1.4,2.7)*(e.coolScale||1))
        }
      }
      return true
    }
    if(role.mode==='approach'){
      updateEnemyStageMotion(e,dt);
      if(e.x-player.x<=380&&enemyRoleCanTell(e)){
        role.mode='windup';role.time=0;role.fromY=e.y;role.toY=clamp(e.y+clamp(player.y-e.y,-96,96),64,H-64);
        if(!enemyRoleHints.has('interceptor')){enemyRoleHints.add('interceptor');systemToast('CROSSCUT // COMMITS TO ONE LANE · MOVE CLEAR','#ff8fa8')}
      }
      return true
    }
    let remaining=dt;
    while(remaining>1e-9&&(role.mode==='windup'||role.mode==='commit')){
      const duration=role.mode==='windup'?.55:.8,step=Math.min(remaining,duration-role.time);
      role.time+=step;remaining-=step;
      if(role.mode==='commit'){const u=clamp(role.time/.8,0,1),ease=u*u*u*(10+u*(-15+u*6));e.y=role.fromY+(role.toY-role.fromY)*ease}
      else e.y=role.fromY;
      if(role.time>=duration-1e-9){role.mode=role.mode==='windup'?'commit':'exit';role.time=0}
    }
    if(role.mode==='exit')e.y=role.toY;
    return true
  }
  function enemyRoleBank(e){return fieldHeading(e)+(e.lurk?.turn||0)}
  const LEVEL_ONE_ELITE_TIME=48,LEVEL_ONE_POST_TIME=36,STAGE_ELITE_TIME=48,STAGE_POST_ELITE_TIME=36;
  const levelOneTimeline=[
    {at:.35,kind:'cue',kicker:'MERIDIAN ENTRY',text:'ACQUIRE THE FORCE // BREAK FORMATION'},
    {at:1.2,kind:'sine',y:190,count:5},{at:4.1,kind:'sine',y:525,count:5,flip:true},
    {at:7.4,kind:'pincer',count:6},{at:10.8,kind:'guard',y:205},
    {at:14,kind:'cross',y:360,count:7},
    {at:15.4,kind:'wreck',pattern:'center'},
    {at:15.5,kind:'cue',kicker:'WRECKFIELD',text:'DEBRIS IS DESTRUCTIBLE // FORCE CAN RAM'},
    {at:17,kind:'escort',y:360,count:6},{at:20.5,kind:'pincer',count:8},
    {at:24,kind:'guard',y:515},{at:27.5,kind:'sine',y:500,count:7,flip:true},
    {at:29,kind:'wreck',pattern:'high'},
    {at:31,kind:'escort',y:310,count:8},{at:34.5,kind:'cross',y:360,count:8},
    {at:36.4,kind:'cue',kicker:miniBossDefs[0].name+' ESCORT',text:'COMMAND DRONES ARE SCREENING THE CORE'},
    {at:38,kind:'pincer',count:8},{at:42,kind:'escort',y:320,count:7},
    {at:44,kind:'cue',kicker:'HEAVY SIGNAL',text:miniBossDefs[0].name+' INBOUND'}
  ];
  const levelOnePostMiniTimeline=[
    {at:.2,kind:'cue',kicker:'COUNTERATTACK',text:'SECONDARY SWARM DETECTED'},
    {at:1,kind:'sine',y:350,count:6},{at:4.5,kind:'pincer',count:6},
    {at:8,kind:'guard',y:210},{at:11.5,kind:'cross',y:360,count:8},
    {at:15,kind:'escort',y:360,count:8},
    {at:16.1,kind:'cue',kicker:bossTypes[0].name+' VANGUARD',text:'TARGET COMMAND DRONES // HOLD THE LANE'},
    {at:18.5,kind:'pincer',count:8},{at:22,kind:'sine',y:180,count:8},
    {at:25.5,kind:'guard',y:480},{at:29,kind:'cross',y:330,count:8},
    {at:31.8,kind:'escort',y:420,count:7},
    {at:32.5,kind:'cue',kicker:'APEX CORRIDOR',text:'CLEAR THE LANE // MASS LOCK IMMINENT'}
  ];
  function spawnLevelOneUnit(type,x,y,role,phase=0){
    const stage=currentStage(),stats=type==='turret'?{r:17,hp:5,speed:68,cool:.9}:type==='drone'?{r:14,hp:2.5,speed:102,cool:1.45}:{r:10,hp:1,speed:138,cool:role==='lancer'?1.25:99};
    enemies.push({x,y,type,role,stageStyle:'drift',phase,r:stats.r,hp:stats.hp,maxHp:stats.hp,speed:stats.speed,cool:stats.cool,coolScale:1,contactDamage:1,c:type==='wing'?stage.accent:stage.accent2,originY:y,formationX:x,shotCycle:0,telegraphFire:type==='turret'||role==='lancer'})
  }
  function setStageCue(kicker,text,duration=3.2){stageCue={kicker,text,time:duration,max:duration}}
  function spawnMeridianWreckBeat(pattern='center'){
    const stage=currentStage(),lanes=pattern==='high'?[330,445,575,640]:pattern==='low'?[80,145,265,385]:pattern==='split'?[82,158,560,638]:[92,205,515,628];
    lanes.forEach((y,index)=>stageHazards.push({type:'debris',mine:false,x:W+90+index*78,y:y*H/720,r:index%2?20:25,speed:132+index*7,vy:(index%2?1:-1)*8,rot:index*.72,vr:(index%2?1:-1)*(1.2+index*.25),hp:index%2?3:4,life:13,phase:index*.8,color:index%2?stage.accent:stage.accent2,scripted:true}))
  }
  function spawnLevelOneBeat(beat){
    const count=beat.count||1,scaleY=H/720;
    if(beat.kind==='cue')setStageCue(beat.kicker,beat.text);
    else if(beat.kind==='wreck')spawnMeridianWreckBeat(beat.pattern);
    else if(beat.kind==='sine')for(let i=0;i<count;i++){const side=beat.flip?-1:1;spawnLevelOneUnit('wing',W+35+i*44,(beat.y+side*Math.sin(i*.9)*72)*scaleY,'sine',i*.55)}
    else if(beat.kind==='pincer')for(let i=0;i<count/2;i++){spawnLevelOneUnit('wing',W+35+i*48,(105+i*34)*scaleY,'pincerTop',i*.4);spawnLevelOneUnit('wing',W+59+i*48,H-(105+i*34)*scaleY,'pincerBottom',i*.4)}
    else if(beat.kind==='guard'){spawnLevelOneUnit('turret',W+45,beat.y*scaleY,'anchor');spawnLevelOneUnit('wing',W+92,(beat.y-58)*scaleY,'lancer',.5);spawnLevelOneUnit('wing',W+132,(beat.y+58)*scaleY,'lancer',1.1)}
    else if(beat.kind==='cross')for(let i=0;i<count;i++)spawnLevelOneUnit(i===Math.floor(count/2)?'drone':'wing',W+35+i*42,(beat.y+(i-count/2)*34)*scaleY,i===Math.floor(count/2)?'command':'cross',i*.42);
    else for(let i=0;i<count;i++)spawnLevelOneUnit(i%3===2?'drone':'wing',W+40+i*45,(beat.y+Math.sin(i*1.25)*92)*scaleY,i%3===2?'command':'escort',i*.5)
  }
  function updateLevelOneTimeline(){const post=stagePostEliteClock>=0,timeline=post?levelOnePostMiniTimeline:levelOneTimeline,clock=post?stagePostEliteClock:t;while(stageEncounterCursor<timeline.length&&timeline[stageEncounterCursor].at<=clock)spawnLevelOneBeat(timeline[stageEncounterCursor++])}
  function beginApexArrival(){
    if(!signalPortraits){
      signalPortraits=new Image();signalPortraits.src='assets/bosses/field-guide-portraits.png'
    }
    diagnosticAbandon();stageApexIntro=4.2;stageCue=null;enemies.length=0;enemyShots.length=0;shots.length=0;stageHazards.length=0;player.inv=Math.max(player.inv,4.2);shake=9;stageFlash=.7;beginBossMusicFade();if(!bossLab&&runActive&&runMode!=='rush'&&stagePostEliteClock>=STAGE_POST_ELITE_TIME)saveRunCheckpoint('postElite')}
  function makeWeakNodes(points,totalHp){const hp=totalHp/points.length;return points.map(([dx,dy])=>({dx,dy,hp,max:hp,destroyed:false}))}
  function bossBuildHealthScale(){const laneScale=1+Math.max(0,player.gun-1)*.28,rateScale=.16/Math.max(.08,player.rate),fighterPower=player.damage*laneScale*rateScale*(1+player.critChance)*player.weakDamage,podPower=player.podDamage*player.weakDamage,buildPower=fighterPower*.78+podPower*.22;return 1+Math.min(.45,Math.max(0,buildPower-1)*.4)}
  function makeMiniBoss(){diagnosticAbandon();const threat=sectorThreat(),type=(wave-1)%miniBossDefs.length,def=miniBossDefs[type];miniBossSpriteFor(type).preload();const cycle=Math.floor((wave-1)/miniBossDefs.length),baseHp=type===0&&wave===1?120:110+wave*12,hp=Math.round(baseHp*Math.pow(1.12,cycle)),weakNodes=makeWeakNodes(def.weak,hp);weakNodes.forEach((node,index)=>node.miniIndex=index);miniBoss={kind:'mini',type,def,threat,x:W+110,y:H/2,anchorY:H/2,targetY:H/2,r:def.r,hp,max:hp,cool:1.15*threat.fireScale,clock:0,animOffset:rand(0,16),attackCycle:0,recoil:0,moveTimer:1.8,visualAngle:0,intro:type===0?2.6:1.5,introMax:type===0?2.6:1.5,weakOpen:false,weakTimer:type===0?.72:.85,weakTelegraph:0,weakNodes};miniBossSpawned=true;stageCue=null;stageHazards.length=0;enemies.length=0;enemyShots.length=0;player.inv=Math.max(player.inv,miniBoss.intro);shake=10;sfx.bossIntro(false)}
  // Rows retain the same hull perspective. The columns change cannon/hull
  // perspective, so cycling all sixteen as idle made the machinery chatter.
  // A returning row cycle articulates the fins without a perspective reset.
  const miniBossIdleRows=[0,1,2,3,2,1];
  // Keep the reactor axis fixed as the authored armor and fins articulate.
  // Atlas cell centers are not anatomical roots; several sheets drift between rows.
  const miniBossRootCenters=miniBossCoreTracks.map(frames=>frames.reduce((root,points)=>[root[0]+points[1][0]/frames.length,root[1]+points[1][1]/frames.length],[0,0]));
  function miniBossFrame(e){
    const step=Math.floor(e.clock*e.def.rate*.5+(e.animOffset||0));
    return miniBossIdleRows[((step%miniBossIdleRows.length)+miniBossIdleRows.length)%miniBossIdleRows.length]*4
  }
  // Presentation only: the next idle row fades in at the end of each pose.
  function miniBossBlend(e){
    const position=e.clock*e.def.rate*.5+(e.animOffset||0),step=Math.floor(position),n=miniBossIdleRows.length,frame=miniBossIdleRows[((step%n)+n)%n]*4,next=miniBossIdleRows[(((step+1)%n)+n)%n]*4;
    return frame===next?{frame,next,mix:0}:{frame,next,mix:poseBlendMix(position-step,1/(e.def.rate*.5))}
  }
  function miniBossFrameRegistrationAt(e,frame){
    const point=miniBossCoreTracks[e.type]?.[frame]?.[1],root=miniBossRootCenters[e.type];
    return point&&root?{dx:root[0]-point[0],dy:root[1]-point[1]}:{dx:0,dy:0}
  }
  function miniBossFrameRegistration(e){
    const point=miniBossCoreTracks[e.type]?.[miniBossFrame(e)]?.[1],root=miniBossRootCenters[e.type];
    return point&&root?{dx:root[0]-point[0],dy:root[1]-point[1]}:{dx:0,dy:0}
  }
  function miniBossAttackIntent(e){
    const progress=e.intro>0?0:clamp(1-Math.max(0,e.cool)/.24,0,1);
    return progress*progress*(3-2*progress)
  }
  function miniBossRecoilOffset(e){
    const age=e.clock-(e.lastShotClock??-10),phase=age/.055;
    // Carry the anticipation offset through the trigger before the kick rises.
    return age<0||age>.55?0:5.2*phase*Math.exp(1-phase)-1.8*Math.exp(-phase)
  }
  function miniBossNodeOffset(e,node){
    const index=node.miniIndex??0,frame=miniBossFrame(e),point=miniBossCoreTracks[e.type]?.[frame]?.[index];
    return point?{dx:point[0],dy:point[1]}:{dx:node.dx,dy:node.dy}
  }
  const miniBossRouteProfiles=[
    {lanes:[.32,.68,.43,.59,.5],x:[-18,12,-6,18,0],pace:1,hold:0},
    {lanes:[.35,.65,.4,.6,.5],x:[-10,10,-14,12,0],pace:.96,hold:.1},
    {lanes:[.29,.68,.43,.61,.5],x:[-24,15,-12,20,0],pace:1.12,hold:.05},
    {lanes:[.38,.62,.5,.32,.68],x:[16,-18,8,-12,0],pace:.94,hold:.08},
    {lanes:[.43,.57,.5,.38,.62],x:[-9,8,-5,10,0],pace:1.1,hold:.18},
    {lanes:[.36,.64,.42,.58,.5],x:[-22,15,-16,18,0],pace:1.06,hold:.08},
    {lanes:[.32,.55,.68,.45,.5],x:[-12,12,-18,10,0],pace:1.02,hold:.12},
    {lanes:[.3,.66,.4,.6,.5],x:[14,-18,10,-12,0],pace:.96,hold:.02},
    {lanes:[.3,.7,.5,.38,.62],x:[-22,20,-12,16,0],pace:1.06,hold:.08},
    {lanes:[.38,.62,.46,.54,.5],x:[-12,10,-8,12,0],pace:1.08,hold:.16}
  ];
  function updateMiniBossMovement(e,dt){
    if(e.muzzleFlares)e.muzzleFlares=e.muzzleFlares.filter(f=>(f.time-=dt)>0);
    if(dt<=0)return;
    e.clock+=dt;e.recoil=Math.max(0,e.recoil-dt*4.5);e.coreAperture=(e.coreAperture||0)+((e.weakOpen?1:0)-(e.coreAperture||0))*(1-Math.exp(-dt*18));
    if(!e.flight){
      const entering=e.intro>0;
      e.flight={phase:entering?'entry':'hold',time:0,duration:entering?(e.introMax||e.intro):0,fromX:e.x,fromY:e.y,toX:W-164,toY:H*.5,leg:0,rest:.85+e.type*.035,vx:0,vy:0}
    }
    const flight=e.flight,route=miniBossRouteProfiles[e.type]||miniBossRouteProfiles[0],movementScale=e.threat?.movementScale||1,oldX=e.x,oldY=e.y,age=e.clock-(e.lastShotClock??-10),intent=miniBossAttackIntent(e),firing=age>=0&&age<.5?Math.exp(-age/.2):0;
    let remaining=dt;
    // Carry the unused frame time through lane boundaries instead of slowly
    // changing the route cadence on displays with different refresh rates.
    for(let transition=0;remaining>1e-9&&transition<4;transition++){
      if(flight.phase==='hold'){
        const wait=Math.max(0,flight.rest-flight.time),step=Math.min(remaining,wait);
        flight.time+=step;remaining-=step;
        if(flight.time+1e-9<flight.rest||e.cool<=.24||firing>=.35){flight.time+=remaining;break}
        const lane=route.lanes[flight.leg%route.lanes.length],weight=clamp((e.def.flex-3.2)/2,0,1);
        flight.phase='travel';flight.time=0;flight.fromX=e.x;flight.fromY=e.y;
        flight.toX=W-164+route.x[flight.leg%route.x.length]*(.65+weight*.35);
        flight.toY=clamp(H*lane*.82+player.y*.18,112,H-112);
        flight.duration=(1.3+(1-weight)*.26+Math.abs(flight.toY-e.y)/360)*route.pace/movementScale;flight.leg++
      }else{
        // Decelerate through the aim/fire beat; continue the route after recoil.
        const throttle=flight.phase==='entry'?1:1-Math.max(intent,firing)*.7,step=Math.min(remaining,Math.max(0,flight.duration-flight.time)/throttle);
        flight.time=Math.min(flight.duration,flight.time+step*throttle);remaining-=step;
        const u=clamp(flight.time/flight.duration,0,1),ease=u*u*u*(10+u*(-15+u*6));
        e.x=flight.fromX+(flight.toX-flight.fromX)*ease;e.y=flight.fromY+(flight.toY-flight.fromY)*ease;
        if(u>=1-1e-9){flight.phase='hold';flight.time=0;flight.rest=(.85+(1-clamp((e.def.flex-3.2)/2,0,1))*.45+route.hold)/movementScale}else break
      }
    }
    flight.vx=(e.x-oldX)/dt;flight.vy=(e.y-oldY)/dt;
    const bank=settings.reducedMotion?0:clamp(-flight.vy*.00072,-.065,.065);
    e.visualAngle=(e.visualAngle||0)+(bank-(e.visualAngle||0))*(1-Math.exp(-dt*7))
  }
  const miniBossMuzzleOffsets=[[-58,8],[-66,8],[-64,3],[-59,8],[-65,8],[-35,6],[-59,8],[-33,5],[-48,16],[-62,5]];
  function miniBossMuzzle(e,side=0){
    if(side&&e.weakNodes?.[side<0?0:2]?.destroyed)side=0;
    const frames=miniBossCoreTracks[e.type],root=frames[miniBossFrame(e)][1],reference=frames[0][1],local=side?miniBossNodeOffset(e,{miniIndex:side<0?0:2}):{dx:miniBossMuzzleOffsets[e.type][0]+root[0]-reference[0],dy:miniBossMuzzleOffsets[e.type][1]+root[1]-reference[1]},pose=enemyRenderPose(e),motion=bossSpriteMotion(e),dx=local.dx*pose.scaleX*motion.x,dy=local.dy*pose.scaleY*motion.y,cos=Math.cos(pose.angle),sin=Math.sin(pose.angle);
    return{x:pose.x+dx*cos-dy*sin,y:pose.y+dx*sin+dy*cos,dx:local.dx,dy:local.dy}
  }
  function miniBossAttack(e){
    e.recoil=1;e.muzzleFlares=[];
    const aimed=(count,spread,speed,offsetY=0)=>{const side=Math.sign(offsetY),part=side<0?'upper':side>0?'lower':undefined;if(part&&encounterWeaponContext?.parts.some(p=>p.id===part&&p.destroyed))return;const port=miniBossMuzzle(e,side);e.muzzleFlares.push({side,dx:port.dx,dy:port.dy,time:.1});withEncounterPort(part,()=>fireFan({x:port.x+12,y:port.y},count,spread,speed))},homing=(count)=>{const port=miniBossMuzzle(e);e.muzzleFlares.push({side:0,dx:port.dx,dy:port.dy,time:.1});fireHoming({x:port.x+15,y:port.y},count)};
    e.attackCycle++;switch(e.type){
      case 0:if(e.attackCycle%3===1)aimed(5,.13,205);else if(e.attackCycle%3===2){aimed(3,.2,185,-30);aimed(3,.2,185,30)}else fireRing(e,8,155,e.attackCycle*.31);e.cool=e.attackCycle%3===0?1.4:1.08;break;
      case 1:aimed(3,.14,205,-26);aimed(3,.14,205,26);e.cool=1.22;break;
      case 2:homing(2);e.cool=1.5;break;
      case 3:fireRing(e,8,165,e.attackCycle*.23);if(e.attackCycle%2===0)aimed(3,.15,220);e.cool=1.2;break;
      case 4:fireRing(e,10,175,e.attackCycle*.19);e.cool=1.08;break;
      case 5:aimed(4,.12,220,-24);aimed(4,.12,220,24);e.cool=.96;break;
      case 6:homing(1);aimed(3,.18,205);e.cool=1.28;break;
      case 7:aimed(7,.105,230);e.cool=1.08;break;
      case 8:fireRing(e,8,e.attackCycle%2?155:215,e.attackCycle*.27);e.cool=.94;break;
      default:if(e.attackCycle%3===0)homing(2);else if(e.attackCycle%3===1)aimed(7,.1,235);else fireRing(e,10,185,e.attackCycle*.2);e.cool=.9;break
    }e.lastShotClock=e.clock;e.recoil=1;finishEncounterAttack(e)
  }
  const emitMiniBossAttack=miniBossAttack;
  miniBossAttack=function(e){return withEncounterWeapons(e,()=>emitMiniBossAttack(e))};
  function makeEpicBoss(epicId,replacedType){
    const threat=sectorThreat(),def=epicBossTypes[epicId],cycleScale=Math.pow(1.2,Math.floor((wave-1)/10)),buildScale=bossLab?1:bossBuildHealthScale(),hp=Math.round(def.hp*cycleScale*buildScale),weakNodesByPhase=def.weak.map(points=>makeWeakNodes(points,hp*.25).map((node,index)=>({...node,epicIndex:index})));prefetchStageAssets(false);preloadBossAssets(epicId===0?9:8);
    boss={kind:'boss',type:10+epicId,epic:true,epicId,replacedType,def,threat,x:W+150,y:H/2,r:82,hp,max:hp,baseHp:def.hp,cycleScale,buildScale,phase:1,cool:1.45*threat.fireScale,clock:0,intro:3,phaseFlash:0,attackAngle:0,attackCycle:0,moveTimer:1,targetY:H/2,weakOpen:false,weakTimer:1,weakNodesByPhase,ritual:null,hidden:false,toxinProtected:true,toxinTick:.7,epicBuffs:0,laser:null};
    stageHazards.length=0;enemies.length=0;enemyShots.length=0;shots.length=0;epicHeavies=[];playEpicBossMusic();shake=22
  }
  // Mission 2 holds the first full boss a new pilot meets. It has less health there, and a retry starts with a whole ship. Boss Rush and the Dev Lab keep the full fight.
  const FIRST_BOSS_HEALTH=.85,firstBossMission=()=>wave===1&&!storyLevel&&!bossLab&&runMode!=='rush';
  function makeBoss(){const threat=sectorThreat(),type=bossTypeForWave(),def=bossTypes[type],cycle=Math.floor((wave-1)/bossTypes.length),cycleScale=Math.pow(1.2,cycle),buildScale=bossLab?1:bossBuildHealthScale(),hp=Math.round(def.hp*cycleScale*buildScale*(firstBossMission()?FIRST_BOSS_HEALTH:1)),weakNodes1=makeWeakNodes(def.weak1,hp*.5),weakNodes2=makeWeakNodes(def.weak2,hp*.5);prefetchStageAssets(false);preloadBossAssets(type);if(type===0){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>{node.bloodstarIndex=index;node.tentacleIndex=index>=2?index-2:-1})}else if(type===1){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.twinMawIndex=index)}else if(type===2){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.helixIndex=index)}else if(type===3){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.riftIndex=index)}else if(type===4){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.ironBloomIndex=index)}else if(type===5){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.voidLeviathanIndex=index)}else if(type===6){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.prismWardenIndex=index)}else if(type===7){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.gravebellIndex=index)}else if(type===8){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.solarHydraIndex=index)}else if(type===9){for(const nodes of[weakNodes1,weakNodes2])nodes.forEach((node,index)=>node.omegaHeartIndex=index)}boss={kind:'boss',type,def,threat,x:W+120,y:H/2,r:74,hp,max:hp,baseHp:def.hp,cycleScale,buildScale,phase:1,cool:1.5*threat.fireScale,clock:0,intro:2.4,phaseFlash:0,attackAngle:0,attackCycle:0,moveTimer:1,targetY:H/2,chargeWindow:0,voidAnimTimer:rand(3.4,5.6),voidAnimWindow:0,voidAnimDuration:2.8,mawRecoil:0,mawDamageKick:0,mawDamageSide:0,helixRecoil:0,helixDamageKick:0,helixDamageSide:0,riftRecoil:0,riftDamageKick:0,riftDamageSlot:0,riftWarp:0,riftWarpDir:1,ironRecoil:0,ironCycle:0,ironDamageKick:0,ironDamageSlot:0,prismRecoil:0,gravebellRecoil:0,solarHydraRecoil:0,omegaHeartRecoil:0,laser:null,weakOpen:false,weakTimer:1.1,weakNodes1,weakNodes2};enemies.length=0;enemyShots.length=0;shots.length=0;playBossMusic(wave);shake=14}
  const makeNormalBoss=makeBoss;
  makeBoss=function(){stageHazards.length=0;if(!bossLab&&runEpicEncounter&&!runEpicEncounter.used&&runEpicEncounter.wave===wave){runEpicEncounter.used=true;return makeEpicBoss(runEpicEncounter.id,bossTypeForWave())}return makeNormalBoss()}
  let encounterWeaponContext=null;
  function encounterWeaponState(e){
    const nodes=activeWeakNodes(e),definition=window.StarfighterEncounterTactics.describe({...e,nodeCount:nodes.length});
    const parts=window.StarfighterEncounterTactics.status(definition,nodes).map(part=>{
      const points=part.indices.filter(index=>nodes[index]).map(index=>worldWeakNodeAtPose(e,nodes[index])),count=points.length||1;
      const x=points.reduce((sum,p)=>sum+p.x,0)/count-e.x,y=points.reduce((sum,p)=>sum+p.y,0)/count-e.y;
      return{...part,x,y,angle:Math.atan2(y,x)}
    });return{...definition,parts,enemy:e,port:undefined}
  }
  function withEncounterWeapons(e,fire){const previous=encounterWeaponContext;encounterWeaponContext=encounterWeaponState(e);try{return fire()}finally{encounterWeaponContext=previous}}
  function withEncounterPort(part,fire){if(!encounterWeaponContext)return fire();const previous=encounterWeaponContext.port;encounterWeaponContext.port=part;try{return fire()}finally{encounterWeaponContext.port=previous}}
  function encounterAllowsShot(family,index,count,options={}){
    const context=encounterWeaponContext;if(!context||!context.parts.length)return true;
    let parts=context.parts,part;
    if(context.port!==undefined)return !parts.some(p=>p.id===context.port&&p.destroyed);
    const enemy=context.enemy;
    if(family==='fan'&&enemy.kind==='boss'&&!enemy.epic){
      const explicit=enemy.type===1&&options.offsetY?context.fanPorts[options.offsetY<0?'upper':'lower']:enemy.type===8&&enemy.phase===1?context.fanPorts[options.offsetY<0?'upper':options.offsetY>0?'lower':'middle']:null;
      if(explicit)return !parts.some(p=>p.id===explicit&&p.destroyed)
    }
    // Omit authored packets; never recompute a spread using a smaller count.
    // Central/core packets remain a threat after supporting weapons are lost.
    if(family==='ring'){
      if(index===0)return true;
      const distance=p=>Math.abs(Math.atan2(Math.sin(options.angle-p.angle),Math.cos(options.angle-p.angle)));
      part=parts.reduce((best,p)=>distance(p)<distance(best)?p:best,parts[0])
    }else if(family==='homing'){
      if(index===0)return true;part=parts[(index-1+(enemy.attackCycle||0))%parts.length]
    }else{
      if(family==='rain'&&context.rainParts)parts=parts.filter(p=>context.rainParts.includes(p.id));
      if(!parts.length)return true;
      const horizontal=family==='rain',axis=horizontal?'x':'y';parts=[...parts].sort((a,b)=>a[axis]-b[axis]);
      if(index===Math.floor(count/2))return true;
      const position=family==='wall'?options.y/H:count<=1?.5:index/(count-1);
      part=parts[Math.min(parts.length-1,Math.floor(clamp(position,0,1)*parts.length))]
    }
    return !part?.destroyed
  }
  function encounterTactic(e){return trainingSession?'BREAK EMBEDDED CORES // ARMOR TAKES 25%':window.StarfighterEncounterTactics.describe(e)?.tactic.toUpperCase()||'BREAK EMBEDDED CORES // ARMOR TAKES 25%'}
  function encounterBeamDisabled(e){const weapons=encounterWeaponState(e);return !!weapons.beamPart&&weapons.parts.some(part=>part.id===weapons.beamPart&&part.destroyed)}
  function noteEncounterWeaponBreak(e,before){
    if(trainingSession)return;
    const after=encounterWeaponState(e),lost=after.parts.filter(part=>part.destroyed&&!before.parts.some(old=>old.id===part.id&&old.destroyed));
    if(lost.length)e.tacticalNotice={text:`${lost.map(part=>part.label).join(' + ').toUpperCase()} DISABLED`,until:e.clock+2.5,phase:e.phase||1};
    if(after.beamPart&&after.parts.some(part=>part.id===after.beamPart&&part.destroyed))e.laser=null
  }
  function queuePressureLance(e,side=0,offsetY=0){
    const threat=e.threat||sectorThreat();if(threat.sector<2||e.intro>0||e.phaseTransition>0||e.hidden||e.ritual||e.dead||e.hp<=0)return false;
    const port=e.kind==='mini'?miniBossMuzzle(e,side):{x:e.x-10,y:e.y+offsetY},targetX=player.x,targetY=player.y,speed=Math.min(275,235+threat.sector*4),angle=Math.atan2(targetY-port.y,targetX-port.x);
    enemyShots.push({x:port.x,y:port.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:4.5,damage:hostileDamage(),speed,piercing:true,pressureLance:true,warn:.65,warnMax:.65,targetX,targetY,owner:e,portSide:side,portOffsetY:offsetY});
    if(!player.amberFireSeen){player.amberFireSeen=true;systemToast(e.combatRole==='sentry'?'NEEDLE // AMBER FIRE PIERCES FORCE · DODGE':'AMBER FIRE PIERCES FORCE // MOVE TO EVADE','#ffd166')}return true
  }
  function finishEncounterAttack(e){
    const threat=e.threat||sectorThreat(),floor=e.kind==='mini'?.55:.24;e.cool=Math.max(floor,e.cool*Math.min(1,threat.fireScale));
    if(e.refractionLance)e.cool+=REFRACTION_WARN+REFRACTION_FIRE_TIME;
    if(e.kind==='boss'&&!e.epic&&(e.type===3||e.type===4))e.attackAnimationCycle=Object.freeze({phase:e.phase,period:e.cool,clock:e.clock});
    if(e.attackCycle%3===0&&!e.refractionLance)queuePressureLance(e)
  }
  function enemyFire(e,spread=0){e.kickTime=.18;const threat=e.threat||sectorThreat(),a=Math.atan2(player.y-e.y,player.x-e.x)+spread,speed=190*threat.projectileScale;enemyShots.push({x:e.x-10,y:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:5,damage:hostileDamage()});e.pressureCycle=(e.pressureCycle||0)+1;if((e.type==='drone'||e.type==='turret')&&e.pressureCycle%3===0)queuePressureLance(e);sfx.enemyShot(e.kind==='boss'||e.kind==='mini')}
  function enemyFireAngle(e,a,speed=190,r=5){enemyShots.push({x:e.x-10,y:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r,damage:hostileDamage()})}
  function fireFrom(x,y,a,speed=190,r=5,extra={}){enemyShots.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r,damage:hostileDamage(),...extra})}
  function fireFan(e,count,spread=.12,speed=195,offsetY=0){const y=e.y+offsetY,base=Math.atan2(player.y-y,player.x-e.x);for(let i=0;i<count;i++)if(encounterAllowsShot('fan',i,count,{offsetY}))fireFrom(e.x-12,y,base+(i-(count-1)/2)*spread,speed);sfx.enemyShot(true)}
  function fireRing(e,count=10,speed=175,offset=0){for(let i=0;i<count;i++){const angle=offset+i*Math.PI*2/count;if(encounterAllowsShot('ring',i,count,{angle}))fireFrom(e.x,e.y,angle,speed)}sfx.enemyShot(true)}
  function fireWall(gapY,speed=190){
    const threat=(boss||miniBoss)?.threat||sectorThreat(),owner=boss||miniBoss,offset=Math.min(130,105+Math.max(0,threat.sector-2)*5),side=(owner?.attackCycle||0)%2?1:-1;
    let target=gapY+side*offset;if(target<105||target>H-105)target=gapY-side*offset;const safeGap=clamp(target,105,H-105),gapHalf=70;
    let slot=0;const count=Math.ceil((H-45)/42);for(let y=45;y<H;y+=42,slot++)if(Math.abs(y-safeGap)>gapHalf&&encounterAllowsShot('wall',slot,count,{y}))fireFrom(W+12,y,Math.PI,speed,6,{warn:.8,warnMax:.8,wall:true,piercing:true,gapY:safeGap,gapHalf});sfx.enemyShot(true)
  }
  function updateHostileShot(b,dt){
    b.px=b.x;b.py=b.y;if(b.dead)return;
    if(b.warn>0){
      const owner=b.owner;
      if(owner){
        const active=owner.kind==='mini'?miniBoss===owner:owner.kind==='boss'?boss===owner:enemies.includes(owner);
        if(!active||owner.dead||owner.hp<=0||owner.phaseTransition>0||owner.hidden||owner.ritual){b.dead=true;return}
        const port=owner.kind==='mini'?miniBossMuzzle(owner,b.portSide||0):{x:owner.x-10,y:owner.y+(b.portOffsetY||0)};
        b.x=port.x;b.y=port.y;b.px=b.x;b.py=b.y;
      }
      const remaining=b.warn;b.warn=Math.max(0,remaining-dt);
      if(b.warn>0)return;
      dt=Math.max(0,dt-remaining);
      if(b.pressureLance){const angle=Math.atan2(b.targetY-b.y,b.targetX-b.x);b.vx=Math.cos(angle)*b.speed;b.vy=Math.sin(angle)*b.speed}
      if(b.sentry)sfx.enemyShot(false);
      b.owner=null;
    }
    if(b.homing){const speed=Math.hypot(b.vx,b.vy),current=Math.atan2(b.vy,b.vx),target=Math.atan2(player.y-b.y,player.x-b.x),turn=Math.atan2(Math.sin(target-current),Math.cos(target-current)),a=current+clamp(turn,-b.homing*dt,b.homing*dt);b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed}
    b.x+=b.vx*dt;
    if(b.jackalShot==='hook'){
      const distance=b.startX-b.x,p=clamp(distance/b.span,0,1),blend=p*p*(3-2*p);
      const arc=14*(1-p)+38*Math.sin(Math.PI*p)-Math.min(38,Math.max(0,distance-b.span)*.45);
      b.y=clamp(b.startY+(b.targetY-b.startY)*blend+b.side*arc,6,H-6);
      if(dt>0)b.vy=(b.y-b.py)/dt
    }else b.y+=b.vy*dt
  }
  function fireRain(speed=205){let slot=0;const count=Math.ceil((W-30-260)/82);for(let x=260;x<W-30;x+=82,slot++){const px=x+rand(-20,20),angle=Math.PI/2+rand(-.08,.08);if(encounterAllowsShot('rain',slot,count))fireFrom(px,-12,angle,speed,6)}sfx.enemyShot(true)}
  // Deathknell teaches the drop between pursuit volleys, then alternates a
  // curtain, a sweep from each side and a two-beat, interleaved downpour.
  const gravebellRainPatterns=[
    {lanes:11,speed:225,period:1.8,delay:()=>0},
    {lanes:9,speed:245,period:2,delay:i=>i*.06},
    {lanes:13,speed:235,period:2,delay:i=>(i%2)*.36},
    {lanes:9,speed:245,period:2,delay:(i,n)=>(n-1-i)*.06}
  ];
  const gravebellFirstRain={lanes:7,speed:205,period:2.1,delay:()=>0};
  function fireGravebell(b){
    b.gravebellRecoil=1;tollBell(.11);
    if(b.phase===1&&b.attackCycle%3!==2){fireHoming(b,3);b.cool=1.5;return}
    const pattern=b.phase===1?gravebellFirstRain:gravebellRainPatterns[(b.attackCycle-1)%gravebellRainPatterns.length];
    const count=pattern.lanes,step=W/count,aim=clamp(Math.floor(player.x/step),0,count-1);
    const shift=player.x-(aim+.5)*step,lead=b.phase===1?.9:.76;
    // Lock one lane to the pilot at the tell. Ease its neighbours over so
    // even a lock at a lane boundary leaves room for a full-sized fighter.
    for(let i=0;i<count;i++){
      // The first form has only the right weight. Never re-space lost lanes.
      if((b.phase===2||i>Math.floor(count/2))&&!encounterAllowsShot('rain',i,count))continue;
      const x=i===aim?player.x:(i+.5)*step+(Math.abs(i-aim)===1?shift/3:0);
      fireFrom(x,-12,Math.PI/2,pattern.speed,6,{graveRain:true,vx:0,warn:lead+pattern.delay(i,count),warnMax:lead});
    }
    b.cool=pattern.period;sfx.enemyShot(true)
  }
  function fireHoming(e,count=3){const base=Math.atan2(player.y-e.y,player.x-e.x);for(let i=0;i<count;i++)if(encounterAllowsShot('homing',i,count))fireFrom(e.x-15,e.y,base+(i-(count-1)/2)*.2,125,8,{homing:1.25});sfx.enemyShot(true)}
  function beginEpicRitual(b){
    diagnostics.finishTarget?.(b,'phase-clear');
    const sides=b.phase===1?['front']:b.phase===2?['rear']:['front','rear'];
    // Story poison interruptions must be achievable with a low-level Force
    // even when the fighter's stronger gun has increased the boss's build scale.
    const storyGuardians=!!storyLevel&&(b.epicId===1&&storyLevel.art===vigilArt||b.epicId===0&&storyLevel.art===embassyArt);
    const duration=(storyGuardians?[9,15,22]:[9,10,16])[b.phase-1],canUseRearForce=player.pod.owned&&player.laserLevel>0;
    if(b.phase>1)player.x=Math.max(player.x,200);
    const paired=sides.length===2;
    const laneY=paired?player.y:clamp(player.y,80,H-80);
    epicHeavies=sides.map((side,index)=>{
      const rear=side==='rear',storyRear=!!(storyGuardians&&rear&&canUseRearForce);
      const hp=storyRear?Math.round((paired?32:28)*clamp(player.podDamage,1,1.15)):Math.round((rear?(b.phase===2?55:65):70+b.phase*28)*b.buildScale*(storyLevel?.7:1));
      // A level-one blue spread has no center ray. Keep both of its rays inside
      // the rear guardian's hit circle when the pilot lines up on the same row.
      const x=rear?Math.max(100,player.x-(storyRear?118:paired?125:220)):Math.min(W-42,player.x+260);
      return{x,y:laneY,r:31,hp,max:hp,side,rearForceOnly:rear&&canUseRearForce,rearForceVulnerability:storyRear?3.5:1,active:true,dead:false,clock:0,cool:.7+index*.24,color:b.epicId?'#78ff56':'#e45cff'};
    });
    b.ritual={phase:b.phase,timer:duration,max:duration,remaining:sides.length,finishing:0,result:null};b.hidden=true;b.weakOpen=false;b.x=W+220;enemyShots.length=0;shots.length=0;shake=20;sfx.phase()
  }
  function epicRitualObjective(b){
    const ritual=b.ritual;
    if(ritual.result!==null)return ritual.result?'RITUAL BROKEN':'RITUAL FAILED';
    const remaining=epicHeavies.filter(heavy=>heavy.active&&!heavy.dead);
    const vulnerableRear=remaining.find(heavy=>heavy.rearForceVulnerability>1);
    if(vulnerableRear){
      const ready=podDirection()<0,paired=remaining.length>1;
      if(ready)return paired?'FIRE ON BOTH // REAR FORCE BONUS':'REAR FORCE BONUS // ALIGN AND FIRE';
      if(player.pod.mode==='returning'&&player.pod.returnSide==='rear')return'REAR POD DOCKING // LINE UP YOUR SHOT';
      if(player.pod.mode==='deployed')return`FLIP POD [${inputLabel('mount')}] // RECALL TO REAR`;
      return`FLIP POD [${inputLabel('mount')}] // ${paired?'FIRE ON BOTH':'DESTROY REAR GUARDIAN'}`;
    }
    if(remaining.length>1)return remaining.some(heavy=>heavy.rearForceOnly)?`SWITCH MOUNT [${inputLabel('mount')}] // FIRE AT BOTH GUARDIANS`:'DESTROY BOTH GUARDIANS // FRONT + REAR';
    const guardian=remaining[0];
    if(guardian?.side==='rear')return guardian.rearForceOnly?`REAR GUARDIAN // SWITCH FORCE MOUNT [${inputLabel('mount')}]`:'REAR GUARDIAN // FLY LEFT TO LINE UP A SHOT';
    return'DESTROY THE FRONT GUARDIAN';
  }
  function defeatEpicGuardian(b,heavy){
    if(heavy.dead)return;
    diagnostics.finishTarget?.(heavy,'killed');heavy.dead=true;
    particlesAt(heavy.x,heavy.y,'#ffffff',36,260);debrisAt(heavy.x,heavy.y,heavy.color,20,1.25);
    b.ritual.remaining=epicHeavies.filter(target=>target.active&&!target.dead).length;
    if(!b.ritual.remaining)finishEpicRitual(b,true);
  }
  function finishEpicRitual(b,success){
    const ritual=b.ritual;if(!ritual||ritual.result!==null)return;ritual.result=success;ritual.finishing=.9;
    if(success){b.epicBuffs++;player.dose=100;grantShield();player.lootSurge=Math.max(player.lootSurge,8);if(runStats&&!bossLab){runStats.ritualsWon++;runStats.buffsEarned++}const toast=$('#loot-toast');toast.className='loot-toast show rarity-rare';toast.textContent='RITUAL BROKEN // DELTA PRIMED + WARD + SURGE';lootToastTimer=3;sfx.powerup()}
    else{if(runStats&&!bossLab)runStats.ritualsFailed++;const toast=$('#loot-toast');toast.className='loot-toast show rarity-superrare';toast.textContent=storyLevel?'RITUAL FAILED // THE AIR TURNS TO POISON':'RITUAL FAILED // ATMOSPHERE LETHAL';lootToastTimer=3;sfx.hurt()}
    for(const heavy of epicHeavies)if(!heavy.dead){diagnostics.finishTarget?.(heavy,'abandoned');heavy.dead=true;particlesAt(heavy.x,heavy.y,heavy.color,18,190)}
  }
  function resumeEpicPhase(b){
    const success=b.ritual?.result===true;b.phase++;b.ritual=null;b.hidden=false;b.x=W+150;b.y=H/2;b.intro=1.45;b.phaseFlash=2.2;b.weakOpen=false;b.weakTimer=.75;b.cool=.9;b.attackAngle=0;b.attackCycle=0;b.toxinProtected=success;b.toxinHits=0;b.toxinTick=storyLevel?2.6:.68;epicHeavies=[];enemyShots.length=0;shots.length=0;player.inv=Math.max(player.inv,1.4);shake=24;sfx.phase()
  }
  function updateEpicRitual(b,dt){
    const ritual=b.ritual;if(!ritual)return;for(const heavy of epicHeavies){heavy.clock+=dt;heavy.hitFlash=Math.max(0,(heavy.hitFlash||0)-dt);if(!heavy.active||heavy.dead)continue;diagnosticTrack(heavy);heavy.cool-=dt;if(heavy.cool<=0){fireFan(heavy,3,.18,185+ritual.phase*16);heavy.cool=Math.max(.48,1.15-ritual.phase*.13)*(storyLevel?1.6:1)}
      for(const shot of shots){if(shot.dead||heavy.rearForceOnly&&!shot.rearForce||!sweptHit(shot,heavy))continue;const amount=shot.d*(shot.rearForce?(heavy.rearForceVulnerability||1):1),dealt=Math.min(heavy.hp,amount),before=heavy.hp;heavy.hp-=dealt;heavy.hitFlash=.1;diagnosticHit(heavy,before,amount,diagnosticSource(shot));if(runStats&&!bossLab)runStats.damageDealt+=dealt;if(shot.pierce>0){shot.pierce--;shot.x=heavy.x+(shot.vx<0?-1:1)*(heavy.r+shot.r+2);shot.px=shot.x}else shot.dead=true;particlesAt(shot.x,shot.y,heavy.color,5,95)}
      if(player.pod.owned&&podRams()&&(!heavy.rearForceOnly||podDirection()<0)&&hit(player.pod,heavy)){const dealt=Math.min(heavy.hp,22*player.podDamage*dt),before=heavy.hp;heavy.hp-=dealt;diagnosticHit(heavy,before,22*player.podDamage*dt,'force-contact');if(runStats&&!bossLab)runStats.damageDealt+=dealt;addDose(dealt*.035)}
      if(heavy.hp<=0)defeatEpicGuardian(b,heavy);
    }
    if(ritual.result===null){ritual.timer-=dt;if(ritual.timer<=0)finishEpicRitual(b,false)}else{ritual.finishing-=dt;if(ritual.finishing<=0)resumeEpicPhase(b)}
  }
  function epicBossAttack(b){
    const p=b.phase,pattern=b.attackCycle++%5,speed=190+p*18;
    if(b.epicId===0){if(pattern===0)fireRing(b,8+p*2,speed,b.attackAngle);else if(pattern===1)fireFan(b,5+p*2,.1,speed+25);else if(pattern===2)fireHoming(b,1+p);else if(pattern===3)fireWall(player.y,speed);else{fireRing(b,6+p,speed-35,b.attackAngle);fireFan(b,3+p,.14,speed+35)}}
    else{if(pattern===0)fireRain(speed);else if(pattern===1)fireFan(b,4+p*2,.11,speed+20);else if(pattern===2){fireRing(b,7+p*2,speed-20,b.attackAngle);fireRing(b,5+p,speed+45,b.attackAngle+.2)}else if(pattern===3)fireHoming(b,1+p);else fireWall(player.y,speed+15)}
    b.attackAngle+=.21+p*.045;b.cool=Math.max(.32,1.12-(p-1)*.2)*(storyLevel?1.45:1)
  }
  const emitEpicBossAttack=epicBossAttack;
  epicBossAttack=function(e){return withEncounterWeapons(e,()=>emitEpicBossAttack(e))};
  function updateEpicToxin(b,dt){
    if(b.phase<2||b.toxinProtected||b.ritual)return;b.toxinTick-=dt;if(b.toxinTick>0)return;const mild=!!storyLevel;if(mild&&b.toxinHits>=2){b.toxinProtected=true;return}b.toxinHits=(b.toxinHits||0)+1;b.toxinTick=mild?4.2:.62;const loss=Math.min(player.hp,mild?1:Math.max(1,Math.ceil(player.maxHp*.42)));player.hp=Math.max(0,player.hp-loss);diagnostics.event?.('player-damage',{amount:loss,source:'toxin'});player.inv=0;if(runStats&&!bossLab)runStats.damageTaken+=loss;shake=18;particlesAt(player.x,player.y,b.epicId?'#72ff4d':'#e45cff',24,220);sfx.hurt();noteCombatLoss({kind:'toxin'});hud();if(player.hp<=0&&!hullKit()?.save())over()
  }
  function updateEpicBossFight(b,dt){
    b.clock+=dt;b.hitFlash=Math.max(0,(b.hitFlash||0)-dt);b.phaseFlash=Math.max(0,(b.phaseFlash||0)-dt);if(b.ritual){updateEpicRitual(b,dt);return}
    updateEpicBossMovement(b,dt);
    if(b.intro>0){b.intro-=dt;b.weakOpen=false;armoredHits(b,b.def.c1,dt);return}updateEpicToxin(b,dt);if(state!=='playing')return;
    const threshold=b.max*(1-b.phase*.25);
    b.cool-=dt;updateWeakPoint(b,dt);if(b.cool<=0)epicBossAttack(b);armoredHits(b,b.phase===1?b.def.c1:b.def.c2,dt);if(b.hp>threshold+.001&&hit(b,player))damage(Math.min(3,1+Math.floor(b.phase/2)),{kind:'contact',boss:true});if(state!=='playing')return;
    if(b.hp<=threshold+.001){if(b.phase<4)beginEpicRitual(b);else handleBossDefeat(b)}
  }
  function bossMotionTempo(b){return b.intro>0?1:(b.queuedAttack||b.cool<.3) ? .42 : 1}
  function bossPathPhase(b,key,rate,dt){
    const response=b.intro>0?1:b.threat?.movementScale||1;
    if(!Number.isFinite(b[key]))b[key]=Math.max(0,b.clock-dt)*rate;
    b[key]+=dt*rate*bossMotionTempo(b)*response;return b[key]
  }
  function followBossPath(b,targetX,targetY,rateX,rateY,dt,maxSpeed=380){
    if(dt<=0)return;
    const oldX=b.x,oldY=b.y,response=b.intro>0?1:b.threat?.movementScale||1,limit=maxSpeed*dt;
    const dx=(targetX-b.x)*(1-Math.exp(-rateX*response*dt)),dy=(clamp(targetY,82,H-82)-b.y)*(1-Math.exp(-rateY*response*dt)),distance=Math.hypot(dx,dy),scale=distance>limit?limit/distance:1;
    b.x+=dx*scale;b.y+=dy*scale;b.motionVX=(b.x-oldX)/dt;b.motionVY=(b.y-oldY)/dt;
    const bankLimit=b.epic ? .004 : ([.026,.025,.025,.025,.012,.006,.008,.004,.006,.003][b.type]||.012),bank=settings.reducedMotion?0:clamp(-b.motionVY*.00012,-bankLimit,bankLimit);
    b.visualAngle=(b.visualAngle||0)+(bank-(b.visualAngle||0))*(1-Math.exp(-dt*7))
  }
  function updateEpicBossMovement(b,dt){
    const phaseX=bossPathPhase(b,'motionPhaseX',.46,dt),phaseY=bossPathPhase(b,'motionPhaseY',.45+b.phase*.08,dt);
    followBossPath(b,W-166+Math.sin(phaseX)*18,H/2+Math.sin(phaseY)*(92+b.phase*11),1.05,1.5,dt)
  }
  function updateBossMovement(b,dt){
    if(dt<=0||b.refractionLance)return;
    const p=b.phase,homeX=W-(p===1?138:158),phase=(key,rate)=>bossPathPhase(b,key,rate,dt);
    let targetX=homeX,targetY=H/2,rateX=1.2,rateY=2.2,maxSpeed=380;
    // Accumulated phases retain continuity when an encounter changes tempo.
    // Each hull keeps its authored pendulum, orbit, relocation or lunge path.
    switch(b.type){
      // The first apex steadies during exposure so a charged shot has time to
      // reach its native cores. Keep attack, animation and opening clocks live.
      case 0:targetY+=Math.sin(phase('motionPhaseY',(p===1?.72:1.18)*(b.weakOpen?.5:1)))*(p===1?142:168);rateX=.78;rateY=p===1?2.2:2.75;break;
      case 1:targetX+=Math.cos(phase('motionPhaseX',1.1))*42;targetY+=Math.sin(phase('motionPhaseY',p===1?.95:1.45))*175;rateX=1.2;rateY=2.4;break;
      case 2:{const rate=p===1?.8:1.3;targetX+=Math.cos(phase('motionPhaseX',rate))*55;targetY+=Math.sin(phase('motionPhaseY',rate))*155;rateX=1.3;rateY=2.35;break}
      case 3:b.moveTimer-=dt;if(b.moveTimer<=1e-9){b.targetY=rand(85,H-85);b.moveTimer+=p===1?2.35:1.35;particlesAt(b.x,b.y,'#4ef5ff',24,150)}targetY=b.targetY;rateX=1.8;rateY=p===1?3.4:6;maxSpeed=420;break;
      case 4:targetX+=Math.sin(phase('motionPhaseX',.8))*24;targetY+=Math.sin(phase('motionPhaseY',p===1?.5:.82))*55;rateX=1;rateY=1.65;break;
      case 5:{
        b.moveTimer-=dt;if(b.moveTimer<=1e-9){b.chargeWindow=Math.max(0,1.35+Math.min(0,b.moveTimer));b.moveTimer+=p===1?4.2:2.8}
        else if(b.chargeWindow>0)b.chargeWindow=Math.max(0,b.chargeWindow-dt);
        if(b.voidAnimWindow>0)b.voidAnimWindow=Math.max(0,b.voidAnimWindow-dt);else{b.voidAnimTimer-=dt;if(b.voidAnimTimer<=0){b.voidAnimDuration=rand(2.65,3.15);b.voidAnimWindow=b.voidAnimDuration;b.voidAnimTimer=rand(5.8,8.6)}}
        const progress=b.chargeWindow>0?1-clamp(b.chargeWindow/1.35,0,1):1,lungeEase=b.chargeWindow>0?Math.sin(progress*Math.PI)**2:0;
        targetX=homeX+(W*.56-homeX)*lungeEase;targetY=clamp(player.y,120,H-190);rateX=b.chargeWindow>0?3.6:1.4;rateY=p===1?.75:1.35;maxSpeed=420;break
      }
      case 6:targetX+=-28+Math.cos(phase('motionPhaseX',p===1?.46:.62))*16;targetY+=Math.sin(phase('motionPhaseY',p===1?.48:.7))*(p===1?138:158);rateX=1.15;rateY=1.7;break;
      case 7:targetX+=-18+Math.sin(phase('motionPhaseX',p===1?.31:.39))*12;targetY+=Math.sin(phase('motionPhaseY',p===1?.34:.46))*(p===1?96:108);rateX=.9;rateY=1.4;break;
      case 8:targetX+=-24+Math.sin(phase('motionPhaseX',p===1?.4:.5))*18;targetY+=Math.sin(phase('motionPhaseY',p===1?.46:.64))*(p===1?118:142);rateX=.95;rateY=1.6;break;
      case 9:targetX+=-30+Math.sin(phase('motionPhaseX',p===1?.32:.4))*12;targetY+=Math.sin(phase('motionPhaseY',p===1?.36:.48))*(p===1?92:108);rateX=.82;rateY=1.3;break;
      default:targetY+=Math.sin(phase('motionPhaseY',1))*155
    }
    followBossPath(b,targetX,targetY,rateX,rateY,dt,maxSpeed)
  }
  function fireRiftAttack(b){
    const phaseOne=b.phase===1;
    if(b.attackCycle%(phaseOne?4:3)===2){
      // Hold the emitter and its aim for the whole tell and shot.
      const x=b.x-56,y=b.y;
      const angle=Math.atan2(y-player.y,Math.max(1,x-player.x));
      b.refractionLance={x,y,angle,age:0,hit:false,phase:b.phase,color:stageDefs[3].accent};
      b.cool=phaseOne?.95:.75;
    }else if(phaseOne){fireFan(b,7,.105,235);b.cool=1.3}
    else{fireWall(player.y,210);b.cool=1.25}
  }
  function updateRiftLance(b,dt){
    const beam=b.refractionLance;
    if(!beam)return;
    beam.age+=dt;
    if(beam.phase!==b.phase||b.intro>0||b.phaseTransition>0||b.hp<=(b.phase===1?b.max*.5:0)||beam.age>=REFRACTION_WARN+REFRACTION_FIRE_TIME){
      b.refractionLance=null;return
    }
    if(beam.age<REFRACTION_WARN)return;
    if(beam.age-dt<REFRACTION_WARN)sfx.laser();
    if(beam.hit||player.inv>0)return;
    const along=(player.x-beam.x)*Math.cos(beam.angle)+(player.y-beam.y)*Math.sin(beam.angle);
    if(along<=0&&stageLineDistance(player.x,player.y,beam)<13+player.r*.35){
      beam.hit=true;damage(1,{kind:'beam',refraction:true})
    }
  }
  function bossAttack(b){const p=b.phase;b.attackCycle++;switch(b.type){case 0:if(p===1){fireFan(b,5,.14,205);b.cool=.9}else{fireRing(b,12,185,b.attackAngle);b.attackAngle+=.24;b.cool=.62}break;case 1:b.mawRecoil=1;fireFan(b,p===1?3:5,p===1?.16:.11,p===1?195:225,-38);fireFan(b,p===1?3:5,p===1?.16:.11,p===1?195:225,38);b.cool=p===1?1.15:.72;break;case 2:if(p===1){fireRing(b,8,165,b.attackAngle);b.attackAngle+=.35;b.cool=.95}else{for(let i=0;i<4;i++){const angle=b.attackAngle+i*Math.PI/2;if(encounterAllowsShot('ring',i,4,{angle}))fireFrom(b.x,b.y,angle,215);}sfx.enemyShot(true);b.attackAngle+=.28;b.cool=.24}break;case 3:fireRiftAttack(b);break;case 4:b.ironRecoil=1;b.ironCycle=0;fireRing(b,p===1?12:16,p===1?155:185,b.attackAngle);if(p===2)fireRing(b,8,245,b.attackAngle+Math.PI/8);b.attackAngle+=.2;b.cool=p===1?1.05:.86;break;case 5:if(p===1){fireHoming(b,2);b.cool=1.35}else{fireFan(b,7,.12,265);b.cool=.58}break;case 6:b.prismRecoil=1;if(p===1){fireFan(b,7,.1,215);b.cool=1}else{fireRing(b,8,165,b.attackAngle);fireRing(b,8,235,b.attackAngle+Math.PI/8);b.attackAngle+=.3;b.cool=.92}break;case 7:fireGravebell(b);break;case 8:b.solarHydraRecoil=1;if(p===1){fireFan(b,3,.14,210,-48);fireFan(b,3,.14,210,0);fireFan(b,3,.14,210,48);b.cool=1.25}else{if(!b.laser&&!encounterBeamDisabled(b)){b.laser={y:b.y,t:1.65}}fireFan(b,5,.13,225);b.cool=1.7}break;default:{const pattern=b.attackCycle%5;if(pattern===0)fireWall(player.y,220);else if(pattern===1)fireRing(b,p===1?10:16,200,b.attackAngle);else if(pattern===2)fireHoming(b,p===1?2:4);else if(pattern===3)fireFan(b,p===1?7:11,.1,245);else fireRain(225);b.attackAngle+=.27;b.cool=p===1?1.05:.7;break}}}
  const standardBossAttack=bossAttack;
  bossAttack=function(b){
    if(b.type!==0){standardBossAttack(b);finishEncounterAttack(b);return}
    if(!b.queuedAttack){const phase=b.phase,pattern=++b.attackCycle%(phase===1?3:4);b.queuedAttack={phase,pattern};b.attackCue=phase===1?.5:.4;b.cool=b.attackCue;return}
    const {phase:p,pattern}=b.queuedAttack;b.queuedAttack=null;b.attackCue=0;b.bloodstarRecoil=1;particlesAt(b.x-48,b.y,'#ff4d81',8,95);
    if(p===1){
      if(pattern===0){fireRing(b,8,158,b.attackAngle);b.attackAngle+=.29;b.cool=1.2}
      else if(pattern===1){fireFan(b,3,.2,225);b.cool=.72}
      else{fireFan(b,5,.12,195);b.cool=1.05}
    }else{
      if(pattern===0){fireFan(b,7,.1,235);b.cool=.95}
      else{fireRing(b,10,178,b.attackAngle);b.attackAngle+=.31;b.cool=.66}
    }finishEncounterAttack(b)
  };
  const emitBossAttack=bossAttack;
  bossAttack=function(e){return withEncounterWeapons(e,()=>emitBossAttack(e))};
  function activeWeakNodes(e){return e.kind==='boss'?(e.epic?e.weakNodesByPhase[e.phase-1]:(e.phase===1?e.weakNodes1:e.weakNodes2)):e.weakNodes}
  function bossSpriteMotion(e){if(e.kind!=='boss'){const breathe=Math.sin(e.clock*.72+e.type*.4),recoil=settings.reducedMotion?0:Math.max(0,miniBossRecoilOffset(e))/5.2;return{x:1+breathe*.004-recoil*.0035,y:1-breathe*.003+recoil*.002}}if(e.epic){const breathe=Math.sin(e.clock*(.72+e.phase*.04));return{x:1+breathe*.0055,y:1-breathe*.0035}}const speed=e.phase===2?1.35:1,p=e.clock*speed;switch(e.type){case 0:return{x:1+Math.sin(p*1.25)*.01,y:1-Math.sin(p*1.25)*.007};case 1:return{x:1+Math.sin(p*1.3)*.008,y:1+Math.cos(p*1.3)*.009};case 2:return{x:1+Math.sin(p*1.65)*.025,y:1+Math.cos(p*1.65)*.03};case 3:return{x:1+Math.sin(p*2.2)*.04,y:1+Math.sin(p*2.2+1.2)*.035};case 4:{const bloom=(1+Math.sin(p*.9))*.5;return{x:1+bloom*.045,y:1+bloom*.045}}case 5:{const breathe=Math.sin(p*.82)*.004;return{x:1+breathe,y:1+breathe}}case 6:{const breathe=Math.sin(p*.68)*.0035;return{x:1+breathe,y:1-breathe*.6}}case 7:{const breathe=Math.sin(p*.46)*.0025;return{x:1+breathe,y:1-breathe*.45}}case 8:{const breathe=Math.sin(p*.54)*.003;return{x:1+breathe,y:1-breathe*.5}}case 9:{const breathe=Math.sin(p*.42)*.0025;return{x:1+breathe,y:1-breathe*.4}}default:return{x:1,y:1}}}
  function bossVisualAngle(e){return settings.reducedMotion?0:e.visualAngle||0}
  // Pose blending (v228, presentation only). Animated bosses step between
  // authored poses. The incoming pose is faded in over the last part of each
  // pose so the silhouette settles instead of popping. Animation clocks, weak
  // point sockets, collision and attack timing keep using the unblended pose.
  // The blend lasts at most about 45 ms (under three frames at 60 Hz), so a fast pose change softens instead of leaving a long double image.
  const POSE_BLEND_GHOST_SECONDS=.045;
  // Weak-point glide (v228 follow-up, owner-approved December 20): a weak point (its hit position and its
  // glow together) moves smoothly from one pose's spot to the next over the same short window the body
  // blend uses, instead of jumping the whole gap in one step. It is the one place this pass touches hit
  // positions. Set it to false to get the v227 positions back exactly.
  let WEAK_POINT_GLIDE=true;
  function poseBlendMix(fraction,seconds=.1){if(ctx===nativeFractureContext||nativeSpritePartCapture||state==='art')return 0;const span=clamp(POSE_BLEND_GHOST_SECONDS/seconds,0,.4);if(!(span>0))return 0;const raw=clamp((fraction-(1-span))/span,0,1);return raw*raw*(3-2*raw)}
  // Phase hand-over (v228, presentation only): the old phase's body is captured
  // once, then fades out over the new phase's body instead of swapping in one frame.
  const PHASE_GHOST_SECONDS=.4;
  // Razorgill's phase 1 body is much smaller than its phase 2 body and would sit visibly inside it, so its hand-over is shorter and fainter.
  function phaseGhostProfile(b){return b.type===3?{seconds:.2,peak:.5}:{seconds:PHASE_GHOST_SECONDS,peak:1}}
  let phaseGhostCanvas=null;
  function capturePhaseGhost(b){
    b.phaseGhost=null;
    if(b.kind!=='boss'||b.epic||b.hidden||trainingSession||state==='art')return;
    try{
      if(!phaseGhostCanvas){phaseGhostCanvas=document.createElement('canvas');phaseGhostCanvas.width=phaseGhostCanvas.height=nativeFractureBuffer.width}
      if(!captureNativeFractureBody(b,()=>drawNativeFracturedBody(b,()=>paintNativeBossBody(b,0))))return;
      const g=phaseGhostCanvas.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,phaseGhostCanvas.width,phaseGhostCanvas.height);g.drawImage(nativeFractureBuffer,0,0);
      b.phaseGhost={clock:b.clock,...phaseGhostProfile(b)}
    }catch(error){b.phaseGhost=null}
  }
  function phaseGhostAlpha(b){
    if(!b.phaseGhost||!phaseGhostCanvas)return 0;
    const age=b.clock-b.phaseGhost.clock;
    const seconds=b.phaseGhost.seconds||PHASE_GHOST_SECONDS;
    return age<0||age>=seconds?0:(b.phaseGhost.peak??1)*Math.pow(1-age/seconds,1.6)
  }
  function drawPhaseGhost(b){
    const alpha=phaseGhostAlpha(b);if(!alpha)return;
    ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(phaseGhostCanvas,-nativeFractureExtent,-nativeFractureExtent,nativeFractureExtent*2,nativeFractureExtent*2);ctx.restore()
  }
  // The outgoing pose stays solid until the incoming one is half in, then fades.
  function poseBlendFade(mix){return clamp(2*(1-mix),0,1)}
  let nativeSpritePartCapture=null,nativeSpriteLayerMode=null,nativeSpriteUnavailable=false;
  // A tablet samples one weak spot's colors in a picture. Another that needs it at the same moment keeps its last ones for one picture more.
  const lastPalettes=new WeakMap();let paletteTime=-1;
  function socketPalette(asset,rect,options){
    const owner=boss||miniBoss;if(options.surface||!touchAPI?.light||!owner||options.seed===undefined||nativeSpritePartCapture)return nativeMaterialPalette(asset,rect,options);
    let last=lastPalettes.get(owner);if(!last)lastPalettes.set(owner,last=new Map());
    if(!nativePaletteCache.has(nativePaletteKey(asset,rect,options))){const before=last.get(options.seed);if(paletteTime===t&&before?.sealed.width>1)return before;paletteTime=t}
    const palette=nativeMaterialPalette(asset,rect,options);last.set(options.seed,palette);return palette
  }
  // A tablet shows a part as gone once the shape without it is ready, a few pictures after the hit. Only the look waits: hits, damage and rewards do not.
  const shownBreaks=new WeakMap();
  function readyBreaks(e){
    const module=window.StarfighterDestruction;if(!module?.prepare)return;
    const phase=e.phase||1,broken=missingGroups(e);let view=shownBreaks.get(e),goal=broken;
    if(!view||view.phase!==phase)shownBreaks.set(e,view={phase,groups:broken,sheets:new Set(),sent:new WeakSet(),late:0});
    const due=[...broken].some(id=>!view.groups.has(id));
    if(!due){
      // Nothing is waiting, so prepare for the part that is closest to breaking.
      const left=new Map();for(const node of activeWeakNodes(e)){const id=nativeFractureBaseProfile(e,node)?.groupId;if(id===undefined||broken.has(id))continue;const sum=left.get(id)||[0,0];sum[0]+=Math.max(0,node.hp);sum[1]+=node.max;left.set(id,sum)}
      const next=[...left].map(([id,[hp,max]])=>[id,hp/max]).sort((a,b)=>a[1]-b[1])[0];if(next?.[1]<.75)goal=new Set([...broken,next[0]])
    }
    view.late=due?view.late+1:0;
    const style=nativeSpriteStyle(e),shapes=e.kind==='boss'&&!e.epic&&(e.type===1||e.type===2)?[false,true]:[false],end=performance.now()+4;
    for(const sheet of view.sheets)for(const coreOnly of shapes)for(;;){
      const step=module.prepare(sheet,goal,{style,coreOnly});if(step==='ready')break;
      if(view.late>45)break;                                          // Something will not load: go on as a computer does.
      if(step==='wait'||performance.now()>end)return
    }
    // Hand the new pictures to the graphics chip one at a time, under the boss where nobody sees it.
    const groups=[...new Set(activeWeakNodes(e).map(node=>nativeFractureBaseProfile(e,node)?.groupId))].filter(id=>id!==undefined&&!goal.has(id));
    if(goal.size)for(const sheet of view.sheets){
      const looks=shapes.length>1?[module.surface(sheet,goal,{style,coreOnly:true}),...groups.map(id=>module.surface(sheet,goal,{onlyPart:id}))]:[module.surface(sheet,goal,{style})];
      for(const look of looks)if(look&&look!==sheet&&!view.sent.has(look)&&view.late<=45){view.sent.add(look);showOnce(e,look);return}
    }
    if(due)view.groups=broken
  }
  function showOnce(e,look){
    const mini=e.kind==='mini',width=look.naturalWidth||look.width,height=look.naturalHeight||look.height,scale=mini?e.def.w/(width/4):nativeBossRenderSize(e)/(width/2);
    ctx.save();ctx.globalAlpha=.01;ctx.imageSmoothingEnabled=!mini;ctx.imageSmoothingQuality='high';ctx.drawImage(look,width/4-8,height/4-8,16,16,e.x,e.y,16*scale,16*scale);ctx.restore()
  }
  function nativeSpriteBrokenGroups(e){
    const broken=missingGroups(e),view=touchAPI?.light&&shownBreaks.get(e);
    return view&&view.phase===(e.phase||1)?new Set([...broken].filter(id=>view.groups.has(id))):broken
  }
  function missingGroups(e){
    const groups=new Map();for(const node of activeWeakNodes(e)){const profile=nativeFractureBaseProfile(e,node);if(!profile)continue;const members=groups.get(profile.groupId)||[];members.push(node);groups.set(profile.groupId,members)}
    return new Set([...groups].filter(([,nodes])=>nodes.every(node=>node.destroyed)).map(([id])=>id))
  }
  function nativeSpriteStyle(e){return e.kind==='mini'?e.type:e.epic?(e.epicId===0?15:13):({1:10,2:11,3:12,4:13,5:2,6:14,7:6,8:13,9:15}[e.type]??0)}
  function nativeSpriteMode(mode,paint){const previous=nativeSpriteLayerMode;nativeSpriteLayerMode=mode;try{return paint()}finally{nativeSpriteLayerMode=previous}}
  function withModularSpritePaint(e,paint){
    const target=ctx,original=target.drawImage,module=window.StarfighterDestruction,broken=nativeSpriteBrokenGroups(e);
    // Keep this encounter's loaded layers resident while its animation swaps
    // poses. Speculative next-stage loads must not resurrect an intact limb.
    if(!nativeSpritePartCapture)module?.begin?.(e);
    target.drawImage=function(asset,...args){
      if(args.length===8&&!asset?.destructionComposite){
        if(module?.has(asset)){
          if(touchAPI?.light&&!nativeSpritePartCapture)shownBreaks.get(e)?.sheets.add(asset);
          const surface=module.surface(asset,broken,{...nativeSpriteLayerMode,onlyPart:nativeSpritePartCapture||nativeSpriteLayerMode?.onlyPart,style:nativeSpriteStyle(e)});
          if(surface){const xScale=(surface.naturalWidth||surface.width)/(asset.naturalWidth||asset.width),yScale=(surface.naturalHeight||surface.height)/(asset.naturalHeight||asset.height);return original.call(target,surface,args[0]*xScale,args[1]*yScale,args[2]*xScale,args[3]*yScale,...args.slice(4))}
          nativeSpriteUnavailable=true;if(nativeSpritePartCapture)return;
        }else if(nativeSpritePartCapture&&asset?.sourcePath?.startsWith('assets/')){nativeSpriteUnavailable=true;return}
      }
      return original.call(target,asset,...args)
    };
    try{return paint()}finally{target.drawImage=original}
  }
  function nativeSocketRemoved(e,node){const profile=nativeFractureBaseProfile(e,node);return !!profile&&nativeSpriteBrokenGroups(e).has(profile.groupId)}
  const nativeFractureBuffer=document.createElement('canvas'),nativeFractureContext=nativeFractureBuffer.getContext('2d',{willReadFrequently:true}),nativeFractureExtent=256,nativeFractureDensity=touchAPI?.light?1.5:2;   // A tablet's picture is drawn at 1.25.
  if(touchAPI?.light)Object.defineProperty(nativeFractureContext,'imageSmoothingQuality',{get:()=>'low',set(){}});
  nativeFractureBuffer.width=nativeFractureBuffer.height=nativeFractureExtent*2*nativeFractureDensity;
  const nativePartBuffer=document.createElement('canvas'),nativePartContext=nativePartBuffer.getContext('2d',{willReadFrequently:true});
  nativePartBuffer.width=nativePartBuffer.height=nativeFractureBuffer.width;
  function outerNativeAppendage(e,index,joint,axis,halfWidth,groupId,name,flare=.14){
    const motion=bossSpriteMotion(e),length=Math.hypot(...axis)||1,dx=axis[0]/length,dy=axis[1]/length,nx=-dy,ny=dx,reach=420,farWidth=halfWidth+reach*flare;
    const point=(along,across)=>[(joint[0]+dx*along+nx*across)*motion.x,(joint[1]+dy*along+ny*across)*motion.y];
    const cutlineVertices=[point(0,-halfWidth),point(-1.2,0),point(0,halfWidth)],vertices=[...cutlineVertices,point(reach,farWidth),point(reach,-farWidth)];
    const x=joint[0]*motion.x,y=joint[1]*motion.y,minX=Math.min(...vertices.map(p=>p[0])),maxX=Math.max(...vertices.map(p=>p[0])),minY=Math.min(...vertices.map(p=>p[1])),maxY=Math.max(...vertices.map(p=>p[1]));
    return{x,y,w:maxX-minX,h:maxY-minY,index,groupId,name,axis:[dx,dy],vertices,cutlineVertices}
  }
  function nativeFractureBaseProfile(e,node,frameOverride){
    if(e.kind==='mini')return miniBossFractureProfile(e,node,frameOverride);
    if(!e.epic&&e.type===0)return null;
    const nodes=activeWeakNodes(e),index=Math.max(0,nodes.indexOf(node)),type=e.epic?(e.epicId===0?9:8):e.type,offset=localWeakNode(e,node),part=(joint,axis,width,id,name,flare)=>outerNativeAppendage(e,index,joint,axis,width,id,name,flare);
    let profile=null;
    // Sever exterior anatomy at a joint. Internal reactors remain solid,
    // scorched housings; they never become a closed hole in the body.
    if(type===1){
      const side=twinMawNodeSide(e,node);if(!side)return null;
      const pivot=twinMawJawPivot(e,side),pose=twinMawJawPose(e,side),scale=224/627,px=(pivot.x-313.5)*scale,py=(pivot.y-313.5)*scale,angle=pose.angle,cos=Math.cos(angle),sin=Math.sin(angle),raw=[-14,e.phase===1?(side>0?-27:24):(side>0?-29:20)],rx=raw[0]-px,ry=raw[1]-py;
      const joint=[px+rx*cos-ry*sin+pose.dx*scale,py+rx*sin+ry*cos+pose.dy*scale],axis=[-.82*cos-(-side*.57)*sin,-.82*sin+(-side*.57)*cos];
      profile=part(joint,axis,20,side>0?'upper-jaw':'lower-jaw',side>0?'upper jaw':'lower jaw',.3)
    }else if(type===2){
      if(index===2)return null;
      const core=localWeakNode(e,nodes[2]||nodes[0]),joint=[core.dx+(offset.dx-core.dx)*.48,core.dy+(offset.dy-core.dy)*.48];
      profile=part(joint,[offset.dx-joint[0],offset.dy-joint[1]],index===3?12:17,`shell-${index}`,index===3?'rear crown blade':index?'lower crown shell':'upper crown shell',.18)
    }else if(type===3){
      const slot=riftNodeSlot(e,node);if(!slot)return null;
      const joint=slot===2?[offset.dx-24,offset.dy]:[offset.dx*.65,offset.dy*.62];
      profile=part(joint,slot===2?[1,.06]:[offset.dx-joint[0],offset.dy-joint[1]],slot===2?19:22,`rift-blade-${slot}`,slot===2?'rear crescent blade':slot>0?'upper crescent blade':'lower crescent blade',.12)
    }else if(type===4){
      if(index>=3)return null;
      const joint=index===1?[offset.dx+15,offset.dy]:[offset.dx+24,offset.dy*.58];
      profile=part(joint,index===1?[-1,-.08]:[-.65,index===0?-.76:.76],index===1?12:16,`bloom-jaw-${index}`,index===1?'forward beak':index===0?'upper mandible petal':'lower mandible petal',.13)
    }else if(type===5){
      if(index<3)return null;
      const joint=[offset.dx*.82+4,offset.dy*.82],axis=[offset.dx-joint[0],offset.dy-joint[1]];
      profile=part(joint,axis,13,`void-tail-${index}`,`ventral tail ${index-2}`,.1)
    }else if(type===6){
      if(index===0)return null;
      const joint=[offset.dx*.61,offset.dy*.58];profile=part(joint,[offset.dx-joint[0],offset.dy-joint[1]],index===3?13:16,`prism-fin-${index}`,index===1?'upper crystal fin':index===2?'lower crystal fin':'rear crystal fin',.15)
    }else if(type===7){
      if(index===1)return null;
      const joint=index===0?[offset.dx*.82,offset.dy*.82]:[offset.dx*.56,offset.dy*.28-12],axis=index===0?[offset.dx-joint[0],offset.dy-joint[1]]:[offset.dx-joint[0],Math.max(28,offset.dy-joint[1])];
      profile=part(joint,axis,index===0?12:14,`grave-appendage-${index}`,index===0?'crown horn':offset.dx<0?'left chain and weight':'right chain and weight',.1)
    }else if(type===8){
      if(index===3)return null;
      const joints=[[15,-23],[18,7],[5,33]],base=index<3?joints[index]:null,joint=base?[base[0]+(offset.dx-base[0])*.35,base[1]+(offset.dy-base[1])*.35]:[30+(offset.dx-30)*.55,offset.dy*.55],axis=[offset.dx-joint[0],offset.dy-joint[1]];
      profile=part(joint,axis,index<3?11:10,`hydra-branch-${index}`,index<3?['upper head and neck','middle head and neck','lower head and neck'][index]:'rear solar spine',.09)
    }else if(type===9){
      if(index===0)return null;
      const joint=index===1?[offset.dx*.75,offset.dy*.55]:index===2?[offset.dx+4,offset.dy-18]:[offset.dx*.62,offset.dy*.52];
      profile=part(joint,index===2?[.12,1]:[offset.dx-joint[0],offset.dy-joint[1]],index<3?13:12,`omega-tendril-${index}`,index===1?'upper crown tendril':index===2?'lower crown tendril':'rear talon tendril',.11)
    }
    if(profile){
      const centerIndex=type===2?2:type===3?(e.phase===1?2:3):type===5?2:type===7?1:type===8?3:0,center=type===1?{dx:42,dy:0}:type===4?(nodes[3]?localWeakNode(e,nodes[3]):{dx:-5,dy:2}):nodes[centerIndex]?localWeakNode(e,nodes[centerIndex]):{dx:28,dy:0},motion=bossSpriteMotion(e);
      profile.protectedHousing={x:center.dx*motion.x,y:center.dy*motion.y,rx:17,ry:17}
      const housing=profile.protectedHousing,[ax,ay]=profile.axis,signed=(housing.x-profile.x)*ax+(housing.y-profile.y)*ay,clearance=21;
      if(signed>-clearance){
        const distance=signed+clearance,dx=ax*distance,dy=ay*distance;profile.x+=dx;profile.y+=dy;
        profile.vertices=profile.vertices.map(([x,y])=>[x+dx,y+dy]);profile.cutlineVertices=profile.cutlineVertices.map(([x,y])=>[x+dx,y+dy])
      }
    }
    return profile
  }
  function clipNativePartRegion(vertices,nx,ny,limit){
    const result=[];for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length],da=a[0]*nx+a[1]*ny-limit,db=b[0]*nx+b[1]*ny-limit,insideA=da<=1e-7,insideB=db<=1e-7;
      if(insideA)result.push(a);
      if(insideA!==insideB){const mix=da/(da-db);result.push([a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix])}
    }return result
  }
  function nativeFractureProfile(e,node,frameOverride){
    const profile=nativeFractureBaseProfile(e,node,frameOverride);if(!profile)return null;
    const motion=bossSpriteMotion(e),axis=profile.axis,length=Math.hypot(axis[0]/motion.x,axis[1]/motion.y),nx=axis[0]/motion.x/length,ny=axis[1]/motion.y/length;
    // Remove the complete outboard silhouette, including tips outside the old
    // narrow cone. Partition by stable assembly anchors so adjacent live limbs
    // retain their art. Broken groups continue owning the same region.
    const groups=new Map(),nodes=activeWeakNodes(e);
    for(let index=0;index<nodes.length;index++){
      const member=nodes[index],candidate=nativeFractureBaseProfile(e,member,frameOverride),key=candidate?.groupId??`housing-${index}`;
      const offset=e.kind==='mini'?(Number.isInteger(frameOverride)?miniBossCoreTracks[e.type][((frameOverride%16)+16)%16][member.miniIndex??index]:null):null;
      const point=offset?{dx:offset[0],dy:offset[1]}:e.kind==='mini'?miniBossNodeOffset(e,member):localWeakNode(e,member),group=groups.get(key)||{x:0,y:0,count:0,housing:!candidate};
      group.x+=point.dx*motion.x;group.y+=point.dy*motion.y;group.count++;groups.set(key,group)
    }
    for(const group of groups.values()){group.x/=group.count;group.y/=group.count}
    const owner=groups.get(profile.groupId);let limit=profile.x*nx+profile.y*ny-.65;
    for(const group of groups.values())if(group.housing)limit=Math.max(limit,group.x*nx+group.y*ny+6);
    const housing=profile.protectedHousing;if(housing)limit=Math.max(limit,housing.x*nx+housing.y*ny+Math.hypot(housing.rx*nx,housing.ry*ny)+2);
    let vertices=clipNativePartRegion([[-512,-512],[512,-512],[512,512],[-512,512]],-nx,-ny,-limit);
    const partitions=[];
    for(const [key,other]of groups){
      if(key===profile.groupId||other.housing)continue;
      const px=other.x-owner.x,py=other.y-owner.y,bound=(other.x*other.x+other.y*other.y-owner.x*owner.x-owner.y*owner.y)/2+Math.hypot(px,py)*.8;
      if(Math.hypot(px,py)<1e-5)continue;
      vertices=clipNativePartRegion(vertices,px,py,bound);partitions.push({nx:px,ny:py,limit:bound})
    }
    // Only the physical sever line gets a charred edge. Ownership boundaries
    // never receive an outline through the space left by a missing appendage.
    let jointLine=vertices.filter(([x,y])=>Math.abs(x*nx+y*ny-limit)<1e-5);const tx=-ny,ty=nx;
    if(jointLine.length<2&&vertices.length){
      // A neighboring assembly can own the original root. Start this part's
      // sever at its own first material region instead of outlining that seam.
      limit=Math.min(...vertices.map(([x,y])=>x*nx+y*ny))+.5;
      vertices=clipNativePartRegion(vertices,-nx,-ny,-limit);
      jointLine=vertices.filter(([x,y])=>Math.abs(x*nx+y*ny-limit)<1e-5)
    }
    jointLine.sort((a,b)=>(a[0]-b[0])*tx+(a[1]-b[1])*ty);
    if(jointLine.length>=2)profile.cutlineVertices=[jointLine[0],jointLine[jointLine.length-1]];
    else profile.cutlineVertices=[];
    const rootShift=limit-profile.x*nx-profile.y*ny;profile.vertices=vertices;profile.x+=nx*rootShift;profile.y+=ny*rootShift;profile.partitions=partitions;
    return profile
  }
  function nativeFractureVertices(profile){if(!profile)return[];if(profile.vertices)return profile.vertices;const cos=Math.cos(profile.angle||0),sin=Math.sin(profile.angle||0);return profile.points.map(([x,y])=>[profile.x+(x*cos-y*sin)*(profile.scaleX||1),profile.y+(x*sin+y*cos)*(profile.scaleY||1)])}
  function nativeFractureGroupReady(e,profile,frameOverride){return !!profile&&activeWeakNodes(e).filter(node=>nativeFractureBaseProfile(e,node,frameOverride)?.groupId===profile.groupId).every(node=>node.destroyed)}
  function nativePreparedJointLocal(e,groupId){
    let asset,frame,x,y;
    const sample=(source,index)=>{const sheet=window.STARFIGHTER_DESTRUCTION_MANIFEST?.sources[source?.sourcePath],joint=sheet?.parts.find(part=>part.id===groupId)?.capFrames[index];return joint?{sheet,joint}:null};
    if(e.kind==='mini'){
      asset=miniBossSpriteFor(e.type);frame=miniBossFrame(e);const data=sample(asset,frame);if(!data)return null;
      x=(data.joint.x/data.sheet.cellW-.5)*e.def.w;y=(data.joint.y/data.sheet.cellH-.5)*e.def.h;
    }else if(e.epic||e.type>=5){
      const pose=lateBossMaterialFrame(e),data=sample(pose.source,pose.frame);if(!data)return null;
      const px=data.joint.x/data.sheet.cellW*pose.cellW,py=data.joint.y/data.sheet.cellH*pose.cellH;
      x=((px-pose.cellW/2)*pose.factorX+pose.shift[0])*pose.scale-pose.recoil;y=((py-pose.cellH/2)*pose.factorY+pose.shift[1])*pose.scale;
    }else{
      const type=e.type,phase=e.phase-1;
      frame=type===1?twinMawFrame(e)+phase*2:type===2?helixFrame(e)+phase*2:type===3?riftFrame(e):ironBloomFrame(e);
      asset=type===1?bossSprites[1]:type===2?bossSprites[2]:type===3?(phase===0&&frame%2?riftPhase1InbetweenSprite:riftPhaseSprites[phase]):frame%2?ironBloomInbetweenSprites[phase]:ironBloomPhaseSprites[phase];
      const tile=type===3?(phase===0?Math.floor(frame/2):frame):type===4?Math.floor(frame/2):frame,data=sample(asset,tile);if(!data)return null;
      const scale=(type===4?262:224)/627,align=type===1?twinMawFrameOffsets[phase][twinMawFrame(e)]:[0,0],shift=type===2?helixFrameShift(e):align[0],registration=type===3?riftAnimatedRegistration[phase][frame]:[0,0];
      x=(data.joint.x-data.sheet.cellW/2+shift+registration[0])*scale;y=(data.joint.y-data.sheet.cellH/2+registration[1]+align[1])*scale;
      if(type===1||type===2){
        const pose=type===1?twinMawCorePose(e):helixCorePose(e),core=type===1?{x:412.5,y:313.5}:helixCorePixel(e),px=(core.x+shift-313.5)*scale,py=(core.y-313.5)*scale,dx=(x-px)*pose.scale,dy=(y-py)/pose.scale;
        x=px+dx*Math.cos(pose.angle)-dy*Math.sin(pose.angle)+pose.dx*scale;y=py+dx*Math.sin(pose.angle)+dy*Math.cos(pose.angle);
      }
    }
    const motion=bossSpriteMotion(e);return{x:x*motion.x,y:y*motion.y};
  }
  function nativeSeveredSmokeAnchor(e,node){
    if(e.kind==='boss'&&!e.epic&&e.type===0&&node.tentacleIndex>=0&&node.detached)return bloodstarStump(e,node);
    const profile=nativeFractureBaseProfile(e,node);if(!nativeFractureGroupReady(e,profile))return null;
    const joint=nativePreparedJointLocal(e,profile.groupId),point=joint?[joint.x,joint.y]:[profile.x,profile.y],pose=enemyRenderPose(e),x=point[0]*pose.scaleX,y=point[1]*pose.scaleY,cos=Math.cos(pose.angle),sin=Math.sin(pose.angle);
    return{x:pose.x+x*cos-y*sin,y:pose.y+x*sin+y*cos,groupId:profile.groupId}
  }
  function traceNativeFracture(context,profile){context.beginPath();nativeFractureVertices(profile).forEach(([x,y],index)=>index?context.lineTo(x,y):context.moveTo(x,y));context.closePath()}
  function nativeBossRenderSize(e){return e.epic?292:e.type===4?262:e.type===5?232:e.type===6?prismWardenRenderWidth:e.type===7?gravebellRenderSize:e.type===8?solarHydraRenderSize:e.type===9?omegaHeartRenderSize:224}
  function paintNativeBossBody(e,hit=0){
    const size=nativeBossRenderSize(e);
    return e.epic?drawEpicBossSprite(e,size,hit):e.type===0?drawBloodstarSprite(e,size,hit):e.type===1?drawTwinMawSprite(e,size,hit):e.type===2?drawHelixCrownSprite(e,size,hit):e.type===3?drawRiftWraithSprite(e,size,hit):e.type===4?drawIronBloomSprite(e,size,hit):e.type===5?drawVoidLeviathanSprite(e,size,hit):e.type===6?drawPrismWardenSprite(e,size,hit):e.type===7?drawGravebellSprite(e,size,hit):e.type===8?drawSolarHydraSprite(e,size,hit):e.type===9?drawOmegaHeartSprite(e,size,hit):false
  }
  function paintNativeFractureBody(e,frameOverride){return e.kind==='mini'?paintMiniBossNativeBody(e,frameOverride):paintNativeBossBody(e)}
  function captureNativeFractureBody(e,paint,frameOverride){
    const destination=ctx;ctx=nativeFractureContext;
    ctx.save();
    try{
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,nativeFractureBuffer.width,nativeFractureBuffer.height);
      ctx.setTransform(nativeFractureDensity,0,0,nativeFractureDensity,nativeFractureExtent*nativeFractureDensity,nativeFractureExtent*nativeFractureDensity);
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';ctx.shadowBlur=0;
      return (paint?paint():paintNativeFractureBody(e,frameOverride))!==false
    }finally{ctx.restore();ctx=destination}
  }
  const nativeIslandWorkspace={size:0};
  function pruneNativePartIslands(before,after,width,height,anchors=[]){
    const count=width*height,workspace=nativeIslandWorkspace;
    if(workspace.size<count){
      workspace.size=count;workspace.original=new Uint32Array(count);workspace.remaining=new Uint32Array(count);
      workspace.originalParents=new Uint32Array(count+1);workspace.parents=new Uint32Array(count+1);workspace.sizes=new Uint32Array(count+1);workspace.origins=new Uint32Array(count+1);
      workspace.largest=new Uint32Array(count+1);workspace.anchored=new Uint8Array(count+1);workspace.retained=new Uint8Array(count+1)
    }
    if((workspace.rowWidth||0)<width){
      workspace.rowWidth=width;workspace.startsA=new Uint32Array(width+1);workspace.endsA=new Uint32Array(width+1);workspace.idsA=new Uint32Array(width+1);
      workspace.startsB=new Uint32Array(width+1);workspace.endsB=new Uint32Array(width+1);workspace.idsB=new Uint32Array(width+1)
    }
    const original=workspace.original,remaining=workspace.remaining,originalParents=workspace.originalParents,parents=workspace.parents,sizes=workspace.sizes,origins=workspace.origins;
    original.fill(0,0,count);remaining.fill(0,0,count);
    const root=(parents,id)=>{while(parents[id]!==id){parents[id]=parents[parents[id]];id=parents[id]}return id};
    // Label horizontal runs, joining only overlapping runs in the prior row.
    // Expanding each overlap by one pixel keeps the same eight-connectivity as
    // the source art, without a queue and eight neighbor tests per solid pixel.
    const label=(pixels,labels,parents,measure)=>{
      let previousStarts=workspace.startsA,previousEnds=workspace.endsA,previousIds=workspace.idsA,starts=workspace.startsB,ends=workspace.endsB,ids=workspace.idsB,previousCount=0,idCount=0;
      parents[0]=0;
      for(let row=0;row<count;row+=width){
        let x=0,runs=0,previous=0;
        while(x<width){
          while(x<width&&pixels[row+x]<=4)x++;
          if(x===width)break;
          const start=x;while(x<width&&pixels[row+x]>4)x++;const end=x;
          while(previous<previousCount&&previousEnds[previous]<start)previous++;
          let id=0;
          for(let at=previous;at<previousCount&&previousStarts[at]<=end;at++){
            const other=root(parents,previousIds[at]);
            if(!id)id=other;
            else if(id!==other){
              const smaller=Math.min(id,other),larger=Math.max(id,other);parents[larger]=smaller;
              if(measure)sizes[smaller]+=sizes[larger];id=smaller
            }
          }
          if(!id){id=++idCount;parents[id]=id;if(measure){sizes[id]=0;origins[id]=originalParents[original[row+start]]}}
          if(measure)sizes[id]+=end-start;
          labels.fill(id,row+start,row+end);starts[runs]=start;ends[runs]=end;ids[runs++]=id
        }
        [previousStarts,starts]=[starts,previousStarts];[previousEnds,ends]=[ends,previousEnds];[previousIds,ids]=[ids,previousIds];previousCount=runs
      }
      for(let id=1;id<=idCount;id++)parents[id]=root(parents,id);
      return idCount
    };
    const originalId=label(before,original,originalParents,false),remainingId=label(after,remaining,parents,true),largest=workspace.largest,anchored=workspace.anchored,retained=workspace.retained;
    largest.fill(0,0,originalId+1);anchored.fill(0,0,originalId+1);retained.fill(0,0,remainingId+1);
    for(let id=1;id<=remainingId;id++)if(parents[id]===id){const origin=origins[id];if(!largest[origin]||sizes[id]>sizes[largest[origin]])largest[origin]=id}
    // Keep every live target and solid reactor, even if the native sprite has
    // a separate articulated assembly. Never discard surviving combat anatomy.
    for(const anchor of anchors){let best=0,distance=Infinity;const ax=Math.round(anchor.x),ay=Math.round(anchor.y);
      for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){const x=ax+dx,y=ay+dy,d=dx*dx+dy*dy;if(x<0||x>=width||y<0||y>=height||d>=distance)continue;const id=parents[remaining[y*width+x]];if(id){best=id;distance=d}}
      if(best){retained[best]=1;anchored[origins[best]]=1}
    }
    for(let origin=0;origin<=originalId;origin++)retained[largest[origin]]=1;
    let removed=0;
    for(let p=0;p<count;p++)if(remaining[p]&&!retained[parents[remaining[p]]]){after[p]=0;removed++}
    return removed
  }
  function nativeFractureRasterBounds(e){
    const width=e.kind==='mini'?e.def.w:nativeBossRenderSize(e),height=e.kind==='mini'?e.def.h:width,multiplier=e.kind==='mini'?.55:.6;
    const halfW=Math.min(250,width*multiplier+8),halfH=Math.min(250,height*multiplier+8),left=Math.floor((nativeFractureExtent-halfW)*nativeFractureDensity),top=Math.floor((nativeFractureExtent-halfH)*nativeFractureDensity);
    return{x:left,y:top,w:Math.ceil(halfW*2*nativeFractureDensity),h:Math.ceil(halfH*2*nativeFractureDensity)}
  }
  function cleanNativeFractureSurface(e,original,bounds,frameOverride){
    const remaining=nativeFractureContext.getImageData(bounds.x,bounds.y,bounds.w,bounds.h),count=bounds.w*bounds.h,before=new Uint8Array(count),after=new Uint8Array(count);let changed=false;
    for(let p=0;p<count;p++){before[p]=original.data[p*4+3];after[p]=remaining.data[p*4+3];if(before[p]!==after[p])changed=true}
    if(!changed)return;
    const motion=bossSpriteMotion(e),anchors=[],point=(x,y)=>({x:(x+nativeFractureExtent)*nativeFractureDensity-bounds.x,y:(y+nativeFractureExtent)*nativeFractureDensity-bounds.y});
    for(const node of activeWeakNodes(e)){
      const profile=nativeFractureBaseProfile(e,node,frameOverride);
      if(!node.destroyed||!profile){const p=e.kind==='mini'?miniBossNodeOffset(e,node):localWeakNode(e,node);anchors.push(point(p.dx*motion.x,p.dy*motion.y))}
      if(profile?.protectedHousing)anchors.push(point(profile.protectedHousing.x,profile.protectedHousing.y))
    }
    if(!pruneNativePartIslands(before,after,bounds.w,bounds.h,anchors))return;
    for(let p=0;p<count;p++)if(remaining.data[p*4+3]>0&&!after[p]){remaining.data[p*4]=remaining.data[p*4+1]=remaining.data[p*4+2]=remaining.data[p*4+3]=0}
    nativeFractureContext.putImageData(remaining,bounds.x,bounds.y)
  }
  function maskNativeFractures(e,exclude=null,frameOverride){
    const context=nativeFractureContext,groups=new Set(),excluded=exclude?nativeFractureProfile(e,exclude,frameOverride)?.groupId:null;context.save();context.globalAlpha=1;context.filter='none';context.shadowBlur=0;context.fillStyle='#000';
    let original=null;const bounds=nativeFractureRasterBounds(e);
    context.setTransform(nativeFractureDensity,0,0,nativeFractureDensity,nativeFractureExtent*nativeFractureDensity,nativeFractureExtent*nativeFractureDensity);
    for(const node of activeWeakNodes(e)){
      if(!node.destroyed)continue;
      const profile=nativeFractureProfile(e,node,frameOverride);if(!profile||profile.groupId===excluded||groups.has(profile.groupId)||!nativeFractureGroupReady(e,profile,frameOverride))continue;
      if(!original)original=context.getImageData(bounds.x,bounds.y,bounds.w,bounds.h);
      groups.add(profile.groupId);traceNativeFracture(context,profile);context.globalCompositeOperation='destination-out';context.fill();
      // Char only the surviving root; outlining the entire region would draw
      // a floating polygon through the empty space where the limb used to be.
      const line=profile.cutlineVertices;context.beginPath();line.forEach(([x,y],index)=>index?context.lineTo(x,y):context.moveTo(x,y));
      context.globalCompositeOperation='source-atop';context.strokeStyle='#080b10';context.lineWidth=3;context.stroke();
      context.strokeStyle='#704032b8';context.lineWidth=.65;context.stroke()
    }
    context.restore();if(original)cleanNativeFractureSurface(e,original,bounds,frameOverride)
  }
  function drawNativeFracturedBody(e,paint,frameOverride){
    // Bloodstar retains its authored tentacle removal masks and fragment art.
    if(e.kind==='boss'&&!e.epic&&e.type===0)return paint?paint():paintNativeFractureBody(e,frameOverride);
    flushNativeSpriteParts(e);
    return withModularSpritePaint(e,()=>paint?paint():paintNativeFractureBody(e,frameOverride))
  }
  function captureNativePartRaster(paint){
    const context=nativeFractureContext,drawImage=context.drawImage,writes=new Map();
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,safe=true,rendered;
    const colorFilter=/^(?:none|(?:(?:brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia)\([^)]*\)\s*)+)$/;
    // Track the actual prepared layer after its native pose transforms. A full
    // readback remains the fallback for paint that can extend outside images.
    context.drawImage=function(asset,...args){
      if(safe){
        try{
          if(!colorFilter.test(context.filter||'none')||context.shadowBlur>0||(Number(context.shadowOffsetX)||0)!==0||(Number(context.shadowOffsetY)||0)!==0)safe=false;
          const rect=args.length===8?args.slice(4):args.length===4?args:args.length===2?[...args,asset.naturalWidth||asset.width,asset.naturalHeight||asset.height]:null;
          const transform=context.getTransform();
          if(!rect||![...rect,transform.a,transform.b,transform.c,transform.d,transform.e,transform.f].every(Number.isFinite))safe=false;
          if(safe&&rect[2]&&rect[3]){
            const [x,y,w,h]=rect;
            for(const [px,py]of[[x,y],[x+w,y],[x,y+h],[x+w,y+h]]){
              const tx=transform.a*px+transform.c*py+transform.e,ty=transform.b*px+transform.d*py+transform.f;
              minX=Math.min(minX,tx);minY=Math.min(minY,ty);maxX=Math.max(maxX,tx);maxY=Math.max(maxY,ty)
            }
          }
        }catch{safe=false}
      }
      return drawImage.call(context,asset,...args)
    };
    for(const name of['fill','stroke','fillRect','strokeRect','fillText','strokeText','putImageData']){
      const original=context[name];if(typeof original!=='function')continue;writes.set(name,original);
      context[name]=function(...args){safe=false;return original.apply(context,args)}
    }
    try{rendered=paint()}finally{context.drawImage=drawImage;for(const [name,original]of writes)context[name]=original}
    const width=nativeFractureBuffer.width,height=nativeFractureBuffer.height;
    if(!safe||!Number.isFinite(minX))return{rendered,bounds:{x:0,y:0,w:width,h:height}};
    // Include a sampling guard for transformed, smoothed sprite edges. The
    // fragment's original alpha threshold and final two-pixel padding stay put.
    const x=Math.max(0,Math.floor(minX-4)),y=Math.max(0,Math.floor(minY-4)),right=Math.min(width,Math.ceil(maxX+4)),bottom=Math.min(height,Math.ceil(maxY+4));
    return{rendered,bounds:right>x&&bottom>y?{x,y,w:right-x,h:bottom-y}:{x:0,y:0,w:width,h:height}}
  }
  function emitNativeSpritePart(owner,e,index,profile,pose){
    const previous=nativeSpritePartCapture,flash=e.hitFlash;let rendered=false,bounds;
    nativeSpritePartCapture=profile.groupId;nativeSpriteUnavailable=false;e.hitFlash=0;
    try{({rendered,bounds}=captureNativePartRaster(()=>captureNativeFractureBody(e,()=>withModularSpritePaint(e,()=>paintNativeFractureBody(e)))))}finally{nativeSpritePartCapture=previous;e.hitFlash=flash}
    if(!rendered||nativeSpriteUnavailable)return false;
    const context=nativeFractureContext,N=nativeFractureBuffer.width,pixels=context.getImageData(bounds.x,bounds.y,bounds.w,bounds.h).data;let minX=N,minY=N,maxX=-1,maxY=-1;
    // Reuse the bounded crop scan to measure the actual distribution of hull material.
    let mass=0,momentX=0,momentY=0;
    for(let y=0;y<bounds.h;y++)for(let x=0;x<bounds.w;x++){
      const alpha=pixels[(y*bounds.w+x)*4+3];if(alpha<=24)continue;
      const px=bounds.x+x,py=bounds.y+y;mass+=alpha;momentX+=alpha*(px+.5);momentY+=alpha*(py+.5);
      minX=Math.min(minX,px);minY=Math.min(minY,py);maxX=Math.max(maxX,px);maxY=Math.max(maxY,py)
    }
    if(maxX<minX)return false;
    minX=Math.max(0,minX-2);minY=Math.max(0,minY-2);maxX=Math.min(N-1,maxX+2);maxY=Math.min(N-1,maxY+2);
    const width=maxX-minX+1,height=maxY-minY+1,chunk=document.createElement('canvas');chunk.width=width;chunk.height=height;
    chunk.getContext('2d').drawImage(nativeFractureBuffer,minX,minY,width,height,0,0,width,height);
    const localBounds={x:minX/nativeFractureDensity-nativeFractureExtent,y:minY/nativeFractureDensity-nativeFractureExtent,w:width/nativeFractureDensity,h:height/nativeFractureDensity},localCenter={x:localBounds.x+localBounds.w/2,y:localBounds.y+localBounds.h/2},lx=localCenter.x*pose.scaleX,ly=localCenter.y*pose.scaleY,cos=Math.cos(pose.angle),sin=Math.sin(pose.angle);
    const joint=nativePreparedJointLocal(e,profile.groupId)||profile;
    const mx=momentX/mass/nativeFractureDensity-nativeFractureExtent,my=momentY/mass/nativeFractureDensity-nativeFractureExtent;
    const axis=profile.axis||[1,0];
    owner.nativeSeveredGroups=owner.nativeSeveredGroups||{};owner.nativeSeveredGroups[`${e.phase||1}/${profile.groupId}`]=true;
    const ownerNodes=owner.kind==='mini'?owner.weakNodes:owner.epic?owner.weakNodesByPhase[e.phase-1]:e.phase===1?owner.weakNodes1:owner.weakNodes2;
    ownerNodes.forEach((member,i)=>{if(nativeFractureBaseProfile(e,activeWeakNodes(e)[i])?.groupId===profile.groupId)member.nativeDetached=true});
    releaseAssembly(e,{
      nativeChunk:{canvas:chunk,w:localBounds.w*pose.scaleX,h:localBounds.h*pose.scaleY,localBounds,localCenter,joint:{x:joint.x,y:joint.y},groupId:profile.groupId,nodeIndex:index,type:e.type,phase:e.phase||1,kind:e.kind,spritePart:true},
      x:pose.x+lx*cos-ly*sin,y:pose.y+lx*sin+ly*cos,rot:pose.angle,
      pivotX:(mx-localCenter.x)*pose.scaleX,pivotY:(my-localCenter.y)*pose.scaleY,
      seamX:(joint.x-mx)*pose.scaleX,seamY:(joint.y-my)*pose.scaleY
    },axis[0],axis[1],mass/(255*nativeFractureDensity**2));
    return true
  }
  function flushNativeSpriteParts(e){
    if(artInspection||!e.pendingNativeSpriteParts?.size)return;
    for(const[key,request]of e.pendingNativeSpriteParts){
      const here=request.later&&request.phase===(e.phase||1);if(here&&!nativeSpriteBrokenGroups(e).has(request.profile.groupId))continue;
      if(e.nativeSeveredGroups?.[key]||emitNativeSpritePart(e,here?e:request.snapshot,request.index,request.profile,here?enemyRenderPose(e):request.pose)){e.pendingNativeSpriteParts.delete(key);paletteTime=t}
    }
  }
  function detachNativePart(e,node){
    if(e.kind==='boss'&&!e.epic&&e.type===0)return false;
    if(node.nativeDetached)return true;
    const profile=nativeFractureBaseProfile(e,node);if(!profile){node.nativeDetached=true;return true}
    if(!missingGroups(e).has(profile.groupId))return true;
    const phase=e.phase||1,key=`${phase}/${profile.groupId}`;if(e.nativeSeveredGroups?.[key]||e.pendingNativeSpriteParts?.has(key))return true;
    const index=activeWeakNodes(e).indexOf(node),pose=enemyRenderPose(e),later=!nativeSpriteBrokenGroups(e).has(profile.groupId);
    if(later||!emitNativeSpritePart(e,e,index,profile,pose)){
      // Keep the killing frame, bone pose and world transform while its exact
      // part texture loads. Never substitute a cut-out torso or generic plate.
      const snapshot={...e};for(const field of['weakNodes','weakNodes1','weakNodes2'])if(e[field])snapshot[field]=e[field].map(n=>({...n}));
      if(e.weakNodesByPhase)snapshot.weakNodesByPhase=e.weakNodesByPhase.map(nodes=>nodes.map(n=>({...n})));
      e.pendingNativeSpriteParts=e.pendingNativeSpriteParts||new Map();e.pendingNativeSpriteParts.set(key,{snapshot,index,profile,pose,phase,later})
    }
    return later?'later':true
  }
  function bloodstarAnimationState(e){const rate=e.phase===2?3.15:2.45,position=(e.clock*rate)%4,frame=Math.floor(position),next=(frame+1)%4,raw=clamp((position-frame-.8)/.2,0,1);return{frame,next,mix:raw*raw*(3-2*raw)}}
  function bloodstarNodeOffset(e,node){const animation=bloodstarAnimationState(e),frames=bloodstarNodePixels[e.phase-1],index=node.bloodstarIndex??0,current=frames[animation.frame][index],next=frames[animation.next][index],x=current[0]+(next[0]-current[0])*animation.mix,y=current[1]+(next[1]-current[1])*animation.mix,scale=224/627;return{dx:(x-313.5)*scale,dy:(y-313.5)*scale}}
  // The two Splitjaw sheet poses sit 53 (phase 1) and 76 (phase 2) sheet pixels apart: the body, jaws and
  // weak points all jumped that far every time the pose flipped. v228 registers both poses about their
  // midpoint, so the drawn body, the socket glow and the hit position move together and no longer jump.
  // This moves the weak points by half the old jump (9 and 13.6 px) on purpose; sizes and timing are unchanged.
  const twinMawFrameOffsets=[[[-26.5,0],[26.5,0]],[[-38,0],[38,0]]];
  function twinMawFrame(e){return Math.floor(e.clock*(e.phase===2?6.5:5))%2}
  function twinMawBlend(e){const rate=e.phase===2?6.5:5,position=e.clock*rate,frame=Math.floor(position)%2;return{frame,next:1-frame,mix:poseBlendMix(position-Math.floor(position),1/rate)}}
  function twinMawNodeSide(e,node){const index=node.twinMawIndex??0;if(e.phase===1&&index===2)return 0;return index%2===0?1:-1}
  function twinMawJawPivot(e,side,frame=twinMawFrame(e)){if(e.phase===1)return{x:frame?335:390,y:side>0?300:327};return{x:frame?300:360,y:side>0?270:342}}
  function twinMawJawPose(e,side){
    if(!side)return{angle:0,dx:0,dy:0};
    const nodes=activeWeakNodes(e).filter(node=>twinMawNodeSide(e,node)===side),damage=nodes.length?nodes.reduce((sum,node)=>sum+1-node.hp/node.max,0)/nodes.length:0,phase2=e.phase===2,speed=phase2?3.15:2.35;
    const cycle=(1+Math.sin(e.clock*speed-.45))/2,smooth=cycle*cycle*(3-2*cycle),recoil=e.mawRecoil||0,kick=(e.mawDamageSide===side?e.mawDamageKick||0:0),exposed=e.weakOpen?1:0;
    const opening=(phase2?.032:.022)+smooth*(phase2?.078:.058)+exposed*(phase2?.072:.052)+recoil*.052;
    const chatter=Math.sin(e.clock*(phase2?12.5:8.7)+side*.8)*(phase2?.008:.0045),loose=Math.sin(e.clock*(6.8+side*.55))*damage*.032+Math.sin(e.clock*18)*kick*.012;
    return{angle:side*(opening+chatter+loose),dx:smooth*(phase2?5:3)+exposed*4+recoil*10+kick*3,dy:-side*(smooth*(phase2?4:2.5)+exposed*5+recoil*4)}
  }
  function twinMawRearPose(e,side=0){const phase2=e.phase===2,recoil=e.mawRecoil||0,kick=(e.mawDamageSide===0||e.mawDamageSide===side?e.mawDamageKick||0:0),cycle=Math.sin(e.clock*(phase2?3.8:2.8)),flutter=Math.sin(e.clock*(phase2?7.4:5.2)+side*.9);return{dx:cycle*(phase2?4:2.5)+recoil*8+kick*4,dy:flutter*(phase2?1.8:1)+side*kick*2.5,angle:side*(cycle*(phase2?.018:.011)+flutter*.006+recoil*.014+kick*.012)}}
  function twinMawCorePose(e){const phase2=e.phase===2,beat=Math.sin(e.clock*(phase2?5.8:4.2)),recoil=e.mawRecoil||0;return{dx:beat*(phase2?3:1.8)+recoil*7,scale:1+Math.max(0,beat)*(phase2?.038:.022)+recoil*.035,angle:Math.sin(e.clock*(phase2?4.4:3.1))*(phase2?.018:.01)}}
  function twinMawModularCoreActive(e){const nodes=activeWeakNodes(e);return !!window.StarfighterDestruction?.ready(bossSprites[1])&&[1,-1].some(side=>{const jaw=nodes.filter(n=>twinMawNodeSide(e,n)===side);return jaw.length&&jaw.every(n=>n.destroyed)})}
  function twinMawNodeOffset(e,node){const frame=twinMawFrame(e),align=twinMawFrameOffsets[e.phase-1][frame],point=twinMawNodePixels[e.phase-1][frame][node.twinMawIndex??0],scale=224/627,side=twinMawNodeSide(e,node);let x=(point[0]+align[0]-313.5)*scale,y=(point[1]+align[1]-313.5)*scale;if(side){const pivot=twinMawJawPivot(e,side),pose=twinMawJawPose(e,side),px=(pivot.x+align[0]-313.5)*scale,py=(pivot.y+align[1]-313.5)*scale,cos=Math.cos(pose.angle),sin=Math.sin(pose.angle),dx=x-px,dy=y-py;x=px+dx*cos-dy*sin+pose.dx*scale;y=py+dx*sin+dy*cos+pose.dy*scale}else if(twinMawModularCoreActive(e)){const pose=twinMawCorePose(e),px=(412.5+align[0]-313.5)*scale,dx=(x-px)*pose.scale,dy=y/pose.scale;x=px+dx*Math.cos(pose.angle)-dy*Math.sin(pose.angle)+pose.dx*scale;y=dx*Math.sin(pose.angle)+dy*Math.cos(pose.angle)}else{const rearSide=point[1]<313.5?1:-1,rear=twinMawRearPose(e,rearSide),px=(455+align[0]-313.5)*scale,py=((rearSide>0?278:349)+align[1]-313.5)*scale,cos=Math.cos(rear.angle),sin=Math.sin(rear.angle),dx=x-px,dy=y-py;x=px+dx*cos-dy*sin+rear.dx*scale;y=py+dx*sin+dy*cos+rear.dy*scale}return{dx:x,dy:y}}
  function helixFrame(e){return Math.floor(e.clock*(e.phase===2?6.2:4.6))%2}
  function helixBlend(e){const rate=e.phase===2?6.2:4.6,position=e.clock*rate,frame=Math.floor(position)%2;return{frame,next:1-frame,mix:poseBlendMix(position-Math.floor(position),1/rate)}}
  function helixFrameShift(e,frame=helixFrame(e)){return frame?(e.phase===1?56:52):0}
  function helixCorePixel(e,frame=helixFrame(e)){const shift=frame?(e.phase===1?56:52):0;return{x:(e.phase===1?241:165)-shift,y:e.phase===1?304:242}}
  function helixNodeSide(node){const index=node.helixIndex??0;return index===0?1:index===1?-1:0}
  function helixShellPose(e,side){const phase2=e.phase===2,cycle=Math.sin(e.clock*(phase2?3.9:2.65)+side*.42),flutter=Math.sin(e.clock*(phase2?9.5:6.4)+side),recoil=e.helixRecoil||0,kick=e.helixDamageSide===side?e.helixDamageKick||0:0,exposed=e.weakOpen?1:0;return{angle:side*(cycle*(phase2?.052:.035)+flutter*(phase2?.01:.006)+exposed*.025+recoil*.022+kick*.018),dx:cycle*(phase2?4:2.5)+recoil*6+kick*4,dy:-side*(Math.abs(cycle)*(phase2?7:4)+exposed*5+recoil*2.5)}}
  function helixCorePose(e){const phase2=e.phase===2,beat=Math.sin(e.clock*(phase2?6.1:4.4)),recoil=e.helixRecoil||0,kick=e.helixDamageSide===0?e.helixDamageKick||0:0;return{beat,angle:Math.sin(e.clock*(phase2?5.2:3.5))*(phase2?.022:.012),dx:beat*(phase2?3:1.8)+recoil*7+kick*4,scale:1+Math.max(0,beat)*(phase2?.055:.035)+recoil*.04+kick*.025}}
  function helixNodeOffset(e,node){const frame=helixFrame(e),point=helixNodePixels[e.phase-1][frame][node.helixIndex??0],frameShift=helixFrameShift(e,frame),scale=224/627,side=helixNodeSide(node),core=helixCorePixel(e,frame);let x=(point[0]+frameShift-313.5)*scale,y=(point[1]-313.5)*scale,px=(core.x+frameShift-313.5)*scale,py=(core.y-313.5)*scale;if(side){const pose=helixShellPose(e,side),cos=Math.cos(pose.angle),sin=Math.sin(pose.angle),dx=x-px,dy=y-py;x=px+dx*cos-dy*sin+pose.dx*scale;y=py+dx*sin+dy*cos+pose.dy*scale}else{const pose=helixCorePose(e),dx=(x-px)*pose.scale,dy=(y-py)/pose.scale;x=px+dx*Math.cos(pose.angle)-dy*Math.sin(pose.angle)+pose.dx*scale;y=py+dx*Math.sin(pose.angle)+dy*Math.cos(pose.angle)}return{dx:x,dy:y}}
  function riftAttackIntent(e){const windup=e.phase===2?.44:.38,raw=e.intro>0?0:clamp((windup-Math.max(0,e.cool))/windup,0,1),anticipation=raw*raw*(3-2*raw),track=player?clamp((player.y-e.y)/220,-1,1):0;return{anticipation,release:e.riftRecoil||0,track}}
  function bossAttackAnimationPeriod(e,baseline){
    const cycle=e.attackAnimationCycle,inspecting=state==='art'&&artInspection?.target===e;
    return !inspecting&&cycle?.phase===e.phase&&Number.isFinite(cycle.period)&&cycle.period>0&&Number.isFinite(cycle.clock)&&Number.isFinite(e.clock)&&e.clock>=cycle.clock?cycle.period:baseline
  }
  function riftAnimationState(e){
    if(e.intro>0)return{frame:0,next:0,mix:0,fraction:0,seconds:.2};
    const period=bossAttackAnimationPeriod(e,e.phase===2?1.25:1.3),sinceFire=clamp(period-e.cool,0,period),sequence=e.phase===1?[4,5,6,7,0,1,2,3]:[2,3,0,1],position=sinceFire/period*sequence.length,step=Math.min(sequence.length-1,Math.floor(position)),raw=position-step,mix=raw*raw*(3-2*raw);
    return{frame:sequence[step],next:sequence[(step+1)%sequence.length],mix,fraction:raw,seconds:period/sequence.length}
  }
  function riftFrame(e){return riftAnimationState(e).frame}
  function riftNodeSlot(e,node){const index=node.riftIndex??0;if(e.phase===1)return index===0?1:index===1?-1:0;return index===0?1:index===1?-1:index===2?2:0}
  function riftNodeOffset(e,node){const rift=riftAnimationState(e),frame=rift.frame,phase=e.phase-1,index=node.riftIndex??0,point=riftAnimatedNodePixels[phase][frame][index],registration=riftAnimatedRegistration[phase][frame],scale=224/627;let dx=(point[0]+registration[0]-384)*scale,dy=(point[1]+registration[1]-256)*scale;if(WEAK_POINT_GLIDE){const mix=poseBlendMix(rift.fraction,rift.seconds);if(mix>0){const nextPoint=riftAnimatedNodePixels[phase][rift.next][index],nextRegistration=riftAnimatedRegistration[phase][rift.next];dx+=((nextPoint[0]+nextRegistration[0]-384)*scale-dx)*mix;dy+=((nextPoint[1]+nextRegistration[1]-256)*scale-dy)*mix}}return{dx,dy}}
  function ironBloomAttackIntent(e){const windup=e.phase===2?.3:.36,raw=e.intro>0?0:clamp((windup-Math.max(0,e.cool))/windup,0,1);return raw*raw*(3-2*raw)}
  function ironBloomFrame(e){if(e.intro>0)return Math.floor(e.clock*1.5)%2;if(!e.attackCycle)return 0;const period=bossAttackAnimationPeriod(e,e.phase===2?.86:1.05),sequence=[4,5,6,7,0,1,2,3],position=clamp((e.ironCycle||0)/period,0,.999)*sequence.length;return sequence[Math.floor(position)]}
  function ironBloomBlend(e){
    if(e.intro>0){const position=e.clock*1.5,frame=Math.floor(position)%2;return{frame,next:1-frame,mix:poseBlendMix(position-Math.floor(position),1/1.5)}}
    if(!e.attackCycle)return{frame:0,next:0,mix:0};
    const period=bossAttackAnimationPeriod(e,e.phase===2?.86:1.05),sequence=[4,5,6,7,0,1,2,3],position=clamp((e.ironCycle||0)/period,0,.999)*sequence.length,step=Math.floor(position);
    return{frame:sequence[step],next:sequence[(step+1)%sequence.length],mix:poseBlendMix(position-step,period/sequence.length)}
  }
  function ironBloomNodeOffset(e,node){const frame=ironBloomFrame(e),phase=e.phase-1,index=node.ironBloomIndex??0,point=ironBloomNodePixels[phase][frame][index],scale=262/627;let dx=(point[0]-313.5)*scale,dy=(point[1]-313.5)*scale;if(WEAK_POINT_GLIDE){const blend=ironBloomBlend(e);if(blend.mix>0&&blend.frame===frame){const next=ironBloomNodePixels[phase][blend.next][index];dx+=((next[0]-313.5)*scale-dx)*blend.mix;dy+=((next[1]-313.5)*scale-dy)*blend.mix}}return{dx,dy}}
  function voidLeviathanAnimationState(e){const charging=e.chargeWindow>0,idle=e.voidAnimWindow>0;if(!charging&&!idle)return{...boss32AnimationFromPosition(0),active:false};const progress=charging?1-clamp(e.chargeWindow/1.35,0,1):1-clamp(e.voidAnimWindow/Math.max(.1,e.voidAnimDuration),0,1),flow=progress-Math.sin(progress*Math.PI*2)*.055;return{...boss32AnimationFromPosition(Math.min(31.999,flow*32)),active:true}}
  function voidLeviathanFrame(e){const animation=voidLeviathanAnimationState(e);return animation.mix<.5?animation.frame:animation.next}
  function voidLeviathanNodePixelAtFrame(phase,index,frame){const base=voidLeviathanGranularNodeBases[phase][index]||voidLeviathanGranularNodeBases[phase][0],motion=voidLeviathanGranularNodeMotion[phase][index]||voidLeviathanGranularNodeMotion[phase][0],shift=voidLeviathanGranularFrameShift[phase][frame]||voidLeviathanGranularFrameShift[phase][0],angle=frame/16*Math.PI*2+motion[2];return{x:base[0]+shift[0]+(Math.sin(angle)-Math.sin(motion[2]))*motion[0],y:base[1]+shift[1]+(Math.cos(angle)-Math.cos(motion[2]))*motion[1]}}
  function voidLeviathanNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  function voidLeviathanSpriteCell(phase,frame,between=false){return{asset:between?bossInbetween32Asset(5,phase):voidLeviathanGranularSprites[phase],pose:frame,cols:4,rows:4}}
  function prismWardenAnimationState(e){return boss32AnimationState(e,e.phase===2?4.05:3.5)}
  function prismWardenNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  function gravebellAnimationState(e){return boss32AnimationState(e,e.phase===2?4:3.6)}
  function gravebellFrameShift(phase,frame){const anchor=gravebellNodePixels[phase][0][1],current=gravebellNodePixels[phase][frame][1];return[anchor[0]-current[0],anchor[1]-current[1]]}
  function gravebellNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  function solarHydraAnimationState(e){return boss32AnimationState(e,e.phase===2?4.1:3.65)}
  function solarHydraFrameShift(phase,frame){const anchor=solarHydraNodePixels[phase][0][3],current=solarHydraNodePixels[phase][frame][3];return[anchor[0]-current[0],anchor[1]-current[1]]}
  function solarHydraNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  function omegaHeartAnimationState(e){return boss32AnimationState(e,e.phase===2?3.9:3.55)}
  function omegaHeartFrameShift(phase,frame){const anchor=omegaHeartNodePixels[phase][0][0],current=omegaHeartNodePixels[phase][frame][0];return[anchor[0]-current[0],anchor[1]-current[1]]}
  function omegaHeartNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  // Smooth drawn position (v228, presentation only). Logic runs on a fixed 120 Hz
  // step, so a display that is not exactly 60 or 120 Hz would show the boss
  // repeating or skipping positions. While drawing, a boss or elite is placed
  // between its previous and current simulation position. Hit tests, weak
  // points, attacks and debris continue to use the exact simulation position.
  let renderBlend=1,renderInterpolating=false;
  function interpolatedPlacement(e){
    if(!renderInterpolating)return{dx:0,dy:0};
    let dx=0,dy=0;
    if(renderBlend<1&&Number.isFinite(e.prevX)&&Number.isFinite(e.prevY)){
      const px=e.prevX-e.x,py=e.prevY-e.y;
      // A step this large is a deliberate relocation (arrival, ritual), never smoothed.
      if(Math.hypot(px,py)<=12){dx=px*(1-renderBlend);dy=py*(1-renderBlend)}
    }
    return{dx:dx+(e.easeX||0),dy:dy+(e.easeY||0)}
  }
  // Razorgill's hops and Undertow's lunge reach full speed in a single step. The drawn body follows the
  // simulation position with a limited acceleration (about 0.06 s to full speed) and catches up quickly,
  // so the move starts smoothly. Only the drawn position is eased: the simulation position, hit tests
  // and weak points are untouched. The drawn body trails by at most about 13 px, only during a hop.
  const VISUAL_EASE_ACCEL=7000,VISUAL_EASE_CATCH_UP=9;
  function updateVisualEase(b,dt){
    if((b.type!==3&&b.type!==5)||b.epic||!(dt>0))return;
    const settled=!Number.isFinite(b.prevX)||b.intro>0||b.hidden||Math.hypot(b.x-b.prevX,b.y-b.prevY)>12;
    if(settled||!Number.isFinite(b.easeWX)){b.easeX=b.easeY=0;b.easeWX=(b.x-b.prevX)/dt||0;b.easeWY=(b.y-b.prevY)/dt||0;return}
    const step=VISUAL_EASE_ACCEL*dt,vx=(b.x-b.prevX)/dt,vy=(b.y-b.prevY)/dt;
    const drawnX=b.prevX+b.easeX,drawnY=b.prevY+b.easeY;
    const tx=vx+VISUAL_EASE_CATCH_UP*(b.x-drawnX),ty=vy+VISUAL_EASE_CATCH_UP*(b.y-drawnY);
    b.easeWX+=clamp(tx-b.easeWX,-step,step);b.easeWY+=clamp(ty-b.easeWY,-step,step);
    b.easeX=drawnX+b.easeWX*dt-b.x;b.easeY=drawnY+b.easeWY*dt-b.y
  }
  // Body, armor sockets, collision and debris share one stable render pose.
  // A hit should read as weight and surface damage, not rubber deformation.
  function enemyRenderPose(e){
    const hit=clamp(e.hitFlash||0,0,.2),mini=e.kind==='mini',motion=settings.reducedMotion?0:hit,angle=bossVisualAngle(e),scaleX=1+motion*.12,scaleY=1-motion*.07;
    const place=interpolatedPlacement(e);let x=e.x+place.dx+(mini?motion*4:Math.sin(t*165)*motion*14),y=e.y+place.dy;
    if(mini){
      const registration=miniBossFrameRegistration(e),breathe=bossSpriteMotion(e),intent=settings.reducedMotion?0:miniBossAttackIntent(e),recoil=settings.reducedMotion?0:miniBossRecoilOffset(e),dx=registration.dx*scaleX*breathe.x+recoil-intent*1.8,dy=registration.dy*scaleY*breathe.y;
      x+=dx*Math.cos(angle)-dy*Math.sin(angle);y+=dx*Math.sin(angle)+dy*Math.cos(angle)
    }
    return{x,y,angle,scaleX,scaleY}
  }
  function applyEnemyPose(e,includeMotion=false){
    const pose=enemyRenderPose(e),motion=includeMotion?bossSpriteMotion(e):{x:1,y:1};
    ctx.translate(pose.x,pose.y);ctx.rotate(pose.angle);ctx.scale(pose.scaleX*motion.x,pose.scaleY*motion.y)
  }
  function localWeakNode(e,node){
    if(e.kind==='mini')return miniBossNodeOffset(e,node);
    if(e.epic)return epicNodeOffset(e,node);
    const offsets=[bloodstarNodeOffset,twinMawNodeOffset,helixNodeOffset,riftNodeOffset,ironBloomNodeOffset,voidLeviathanNodeOffset,prismWardenNodeOffset,gravebellNodeOffset,solarHydraNodeOffset,omegaHeartNodeOffset];
    return offsets[e.type]?.(e,node)||node
  }
  // The weak point at its current pose's spot, without the glide. Enemy weapon logic (which shots are left out once a weapon part is destroyed) reads this, so attacks stay exactly as in v227.
  function worldWeakNodeAtPose(e,node){const glide=WEAK_POINT_GLIDE;WEAK_POINT_GLIDE=false;try{return worldWeakNode(e,node)}finally{WEAK_POINT_GLIDE=glide}}
  function worldWeakNode(e,node){
    const motion=bossSpriteMotion(e),pose=enemyRenderPose(e),offset=localWeakNode(e,node),dx=offset.dx*motion.x*pose.scaleX,dy=offset.dy*motion.y*pose.scaleY,cos=Math.cos(pose.angle),sin=Math.sin(pose.angle),index=node.voidLeviathanIndex??node.prismWardenIndex??node.gravebellIndex??node.solarHydraIndex??node.omegaHeartIndex??0;
    const r=e.kind==='mini'?(e.type===0?14:11):e.epic?12:e.type===0?17:e.type===5?(index===2?15:index>=3?10:8):e.type===6?(index===0?16:13):e.type===7?(e.phase===2&&index===1?20:12):e.type===8?(e.phase===2&&index===3?19:13):e.type===9?(index===0?18:index>=3?11:14):12;
    return{x:pose.x+dx*cos-dy*sin,y:pose.y+dx*sin+dy*cos,r}
  }
  // Centers of the twelve Bloodstar fragment sheets, weighted by visible alpha
  // in each of their four 224-unit poses. No GPU readback on a tentacle hit.
  const bloodstarCenters=[
    [
      [[-5.3,-64.3],[-4.6,-55.9],[-3.4,-66.3],[-19.3,-73.0]],
      [[44.3,-58.4],[35.7,-45.7],[31.7,-56.6],[29.6,-67.1]],
      [[62.3,-22.7],[50.3,-10.9],[52.2,-28.6],[48.3,-33.6]],
      [[61.6,27.1],[48.9,15.4],[54.1,5.6],[48.9,12.3]],
      [[42.1,55.5],[35.0,45.3],[34.9,37.5],[29.8,46.6]],
      [[-4.5,59.5],[-4.1,52.0],[-3.0,48.3],[-19.1,52.8]]
    ],
    [
      [[-2.6,-66.1],[-11.7,-59.8],[5.9,-70.6],[-14.8,-82.3]],
      [[42.7,-55.2],[27.7,-47.6],[50.7,-51.5],[29.0,-68.1]],
      [[60.1,-6.5],[47.8,1.9],[57.1,-8.5],[48.9,-24.5]],
      [[65.3,36.0],[53.2,38.3],[61.8,19.9],[55.2,15.5]],
      [[40.3,67.3],[19.0,67.2],[28.3,45.1],[27.9,48.1]],
      [[-6.8,79.2],[-22.8,75.3],[-13.3,47.2],[-16.4,63.9]]
    ]
  ];
  // Mean position of intact hull pixels bordering each v4 cut mask, in the
  // same coordinate system as the sprite. The armor socket itself falls away.
  const bloodstarSeams=[
    [
      [[-5.9,-47.5],[-6.5,-43.9],[-3.9,-51.4],[-11.3,-55.0]],
      [[26.4,-38.2],[23.2,-28.4],[21.5,-44.0],[11.9,-47.4]],
      [[38.7,-13.2],[32.7,-5.7],[39.2,-22.1],[25.7,-23.7]],
      [[36.7,14.6],[31.6,10.7],[39.0,5.4],[26.3,4.1]],
      [[23.3,34.2],[20.5,29.6],[29.5,22.3],[16.3,24.2]],
      [[-2.5,42.2],[-6.4,38.4],[-2.0,36.3],[-10.1,35.7]]
    ],
    [
      [[-4.0,-42.7],[-11.9,-38.3],[-1.3,-50.3],[-17.3,-58.9]],
      [[24.4,-26.7],[13.8,-26.8],[26.5,-40.7],[10.1,-46.8]],
      [[35.9,0.1],[26.6,0.1],[38.9,-17.0],[24.3,-20.9]],
      [[33.5,25.6],[22.8,29.7],[37.4,7.2],[24.6,6.1]],
      [[21.9,41.8],[12.4,44.1],[26.9,24.6],[15.4,22.1]],
      [[-6.9,56.8],[-16.4,57.5],[-9.0,36.7],[-19.3,41.6]]
    ]
  ];
  function bloodstarStump(e,node){
    const {frame,next,mix}=bloodstarAnimationState(e),seams=bloodstarSeams[e.phase-1][node.tentacleIndex];
    const pose=enemyRenderPose(e),motion=bossSpriteMotion(e),c=Math.cos(pose.angle),s=Math.sin(pose.angle);
    const dx=(seams[frame][0]*(1-mix)+seams[next][0]*mix)*motion.x*pose.scaleX;
    const dy=(seams[frame][1]*(1-mix)+seams[next][1]*mix)*motion.y*pose.scaleY;
    return {x:pose.x+dx*c-dy*s,y:pose.y+dx*s+dy*c,groupId:'tentacle-'+node.tentacleIndex}
  }
  function fragmentCarry(e){
    const vx=e.motionVX??e.flight?.vx??0,vy=e.motionVY??e.flight?.vy??0;
    const limit=Math.min(1,185/(Math.hypot(vx,vy)||1));
    return {x:vx*limit,y:vy*limit}
  }
  // Keep the original cut frame registered. Only the rotation pivot changes.
  function releaseAssembly(e,f,axisX,axisY,area){
    const carry=fragmentCarry(e),mass=clamp(Math.sqrt(area)/63,.24,1.42);
    const c=Math.cos(f.rot),s=Math.sin(f.rot),length=Math.hypot(axisX,axisY)||1;
    const nx=(axisX*c-axisY*s)/length,ny=(axisX*s+axisY*c)/length;
    const push=rand(115,151)/(1+mass*.53),side=Math.sign(ny||nx)||1;
    const torque=f.seamX*axisY-f.seamY*axisX;
    const direction=Math.abs(torque)>4?Math.sign(torque):side;
    f.cx=f.pivotX*c-f.pivotY*s;f.cy=f.pivotX*s+f.pivotY*c;
    f.vx=carry.x+nx*push-15;f.vy=carry.y+ny*push;
    f.vr=direction*rand(1.55,2.65)/(1+mass*.84);
    f.fall=62+mass*36;f.roll=rand(1.5,2.7)/(1+mass*.48);
    f.life=f.max=e.kind==='mini'?1.6:2.05;f.smoke=0;
    bossFragments.push(f);
    const seam=fragmentSeam(f);
    ruptureSparks(seam.x,seam.y,nx,ny,carry,1);
  }
  function fragmentWidth(f){
    if(settings.reducedMotion)return 1;
    const roll=(f.max-f.life)*f.roll;
    return .39+.61*Math.abs(Math.cos(roll))
  }
  function fragmentSeam(f){
    const dx=f.seamX*fragmentWidth(f),dy=f.seamY,c=Math.cos(f.rot),s=Math.sin(f.rot);
    return {x:f.x+f.cx+dx*c-dy*s,y:f.y+f.cy+dx*s+dy*c}
  }
  function advanceFragment(f,dt){
    const moving=!settings.reducedMotion,assembly=f.fall>0;
    const ax=assembly?-36:-18,ay=f.fall||42;
    const step=moving?dt:dt*.25;
    f.x+=(f.vx+.5*ax*step)*step;f.y+=(f.vy+.5*ay*step)*step;
    f.vx+=ax*step;f.vy+=ay*step;
    if(moving){
      const drag=assembly?.64:.25,decay=Math.exp(-drag*dt);
      f.rot+=f.vr*(1-decay)/drag;f.vr*=decay
    }
    f.life-=dt;f.smoke-=dt;
    if(assembly&&f.smoke<=0&&f.life>0&&moving&&f.max-f.life<.82){
      const p=fragmentSeam(f),age=f.max-f.life;
      addParticle({smoke:true,exhaust:true,x:p.x,y:p.y,vx:f.vx*.23-20,vy:f.vy*.23-12,life:.46,max:.46,s:6-age*3,turn:f.rot});
      f.smoke=(settings.clearCombat?.12:.04)+age*.055
    }
  }
  // Reuse the particle budget. Short, tapered sparks travel along the tear,
  // then coast and cool. Cosmetic sampling is independent of the gameplay RNG.
  function ruptureSparks(x,y,nx,ny,carry,scale){
    const count=settings.reducedMotion?3:settings.clearCombat?6:Math.ceil(13*scale);
    const angle=Math.atan2(ny,nx);
    for(let i=0;i<count;i++){
      const q=(.5+i*.618034)%1,a=angle+(i%4===0?Math.PI:0)+(q-.5)*2.75;
      const speed=(62+((i*73+17)%187))*scale*(settings.reducedMotion?.26:1),life=.15+((i*13)%17)*.018;
      addParticle({spark:true,x,y,vx:Math.cos(a)*speed+carry.x*.55,vy:Math.sin(a)*speed+carry.y*.55,life,max:life,s:i%3===0?1.7:.88})
    }
  }
  function drawRuptureSpark(p){
    const q=p.life/p.max,stretch=settings.reducedMotion?.008:.053;
    ctx.strokeStyle=q>.73?'#fffae2':q>.42?'#ffca77':'#ed6435';ctx.lineWidth=p.s*q+.3;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*stretch,p.y-p.vy*stretch);ctx.stroke()
  }
  const hotSeam=document.createElement('canvas');
  hotSeam.width=hotSeam.height=80;
  {
    const c=hotSeam.getContext('2d'),glow=c.createRadialGradient(40,40,0,40,40,40);
    glow.addColorStop(0,'#fffce8');glow.addColorStop(.09,'#ffdd91');glow.addColorStop(.24,'#ff7a26c4');
    glow.addColorStop(.52,'#ed341550');glow.addColorStop(1,'#ad1c0400');c.fillStyle=glow;c.fillRect(0,0,80,80)
  }
  function drawBreakHeat(x,y,age,size){
    if(age<0||age>=.68)return;
    const heat=1-age/.68,r=size*(.45+.55*heat);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=heat*heat*(settings.clearCombat||settings.reducedMotion?.48:1);
    ctx.drawImage(hotSeam,x-r,y-r,2*r,2*r);ctx.restore()
  }
  function drawBrokenJoints(e){
    if(!e||e.hidden||artInspection)return;
    for(const node of activeWeakNodes(e)){
      if(!node.destroyed||!(node.hitTime>=0))continue;
      const age=e.clock-node.hitTime;if(age<0||age>=.68)continue;
      const root=nativeSeveredSmokeAnchor(e,node);
      if(root)drawBreakHeat(root.x,root.y,age,e.kind==='mini'?17:24)
    }
  }
  function detachBloodstarTentacle(e,node){
    if(e.kind!=='boss'||e.epic||e.type!==0||!(node.tentacleIndex>=0)||node.detached)return false;
    const animation=bloodstarAnimationState(e),frame=animation.mix>.5?animation.next:animation.frame;
    const phase=e.phase-1,index=node.tentacleIndex,pose=enemyRenderPose(e),motion=bossSpriteMotion(e);
    const [mx,my]=bloodstarCenters[phase][index][frame],sx=pose.scaleX*motion.x,sy=pose.scaleY*motion.y;
    const angle=bloodstarTentacleAngles[phase][frame][index];
    const [jx,jy]=bloodstarSeams[phase][index][frame];
    node.detached=true;
    releaseAssembly(e,{asset:bloodstarTentacleFragments[phase][index],frame,x:pose.x,y:pose.y,rot:pose.angle,
      pivotX:mx*sx,pivotY:my*sy,seamX:(jx-mx)*sx,seamY:(jy-my)*sy,
      width:224*sx,height:224*sy},Math.cos(angle),Math.sin(angle),1050);
    sfx.tentacleBreak();return true
  }
  function shedTwinMawShards(e,node,world,count){const side=Math.sign(world.y-e.y)||1;for(let i=0;i<count;i++)bossFragments.push({procedural:'twinMawShard',x:world.x+rand(-6,6),y:world.y+rand(-4,4),w:rand(5,10),h:rand(3,6),color:e.phase===1?'#ff8126':'#ffb13b',rot:rand(-1,1),vx:rand(-145,-65),vy:side*rand(35,105)+rand(-38,38),vr:rand(-8,8),life:rand(1.25,2),max:2,smoke:0});particlesAt(world.x,world.y,'#ff9b31',10,130);sfx.enemyBreak(false)}

  function shedHelixShards(e,world,count){const side=Math.sign(world.y-e.y)||rand(-1,1);for(let i=0;i<count;i++)bossFragments.push({procedural:'helixShard',x:world.x+rand(-6,6),y:world.y+rand(-5,5),w:rand(4,9),h:rand(3,7),color:e.phase===1?'#8d67ff':'#c66cff',rot:rand(-2,2),vx:rand(-155,-65),vy:side*rand(32,110)+rand(-45,45),vr:rand(-10,10),life:rand(1.3,2.1),max:2.1,smoke:0});particlesAt(world.x,world.y,'#b78cff',12,145);sfx.enemyBreak(false)}

  function shedRiftShards(e,world,count){const side=Math.sign(world.y-e.y)||rand(-1,1);for(let i=0;i<count;i++)bossFragments.push({procedural:'riftShard',x:world.x+rand(-7,7),y:world.y+rand(-5,5),w:rand(4,10),h:rand(3,7),color:e.phase===1?'#3bf2e4':'#73fff4',rot:rand(-2,2),vx:rand(-170,-70),vy:side*rand(38,120)+rand(-50,50),vr:rand(-11,11),life:rand(1.25,2.15),max:2.15,smoke:0});particlesAt(world.x,world.y,'#5cfff1',13,155);sfx.enemyBreak(false)}

  function shedIronBloomShards(e,world,count){const side=Math.sign(world.y-e.y)||rand(-1,1);for(let i=0;i<count;i++)bossFragments.push({procedural:'ironBloomShard',x:world.x+rand(-7,7),y:world.y+rand(-5,5),w:rand(5,11),h:rand(3,7),color:e.phase===1?'#e99a21':'#ffbc35',rot:rand(-2,2),vx:rand(-175,-75),vy:side*rand(35,120)+rand(-48,48),vr:rand(-10,10),life:rand(1.3,2.15),max:2.15,smoke:0});particlesAt(world.x,world.y,'#ffb22f',13,155);sfx.enemyBreak(false)}

  function weakExposureDuration(e){return e.kind==='mini'?(e.type===0?3.2:2.35):e.phase===1?3.2:2.8}
  const emptyCoreExposure=Object.freeze({stress:0,telegraph:0,open:false,remaining:0,state:'sealed'});
  function precisionExposureAllowed(e){
    if(!e||artInspection||e!==boss&&e!==miniBoss)return false;
    if(trainingSession||window.STARFIGHTER_TRAINING_SANDBOX)return trainingSession?.id==='first-flight'&&trainingSession.cue?.id==='cores'&&e===miniBoss;
    return (!e.precisionExposure||e.kind==='boss'&&e.type===4&&!e.epic)&&(bossLab||runActive&&['story','rush','replay'].includes(runMode));
  }
  function precisionTargetNodes(e){
    if(!precisionExposureAllowed(e)||!bossDamageAllowed(e)||e.weakOpen||localCoreWindow(e))return[];
    const nodes=activeWeakNodes(e);
    const candidates=e.precisionExposure?nodes.slice(1,2):nodes;
    return candidates.filter(node=>!node.destroyed&&node.hp>0&&coreExposure.view(e,node).state!=='cooldown');
  }
  function precisionSeamHit(e,shot,nodes=precisionTargetNodes(e)){
    if(!bossDamageAllowed(e)||!precisionExposureAllowed(e)||shot.bit||shot.delta||shot.contact||shot.forceContact||shot.source==='delta'||shot.source==='force-contact')return null;
    const candidates=nodes.filter(node=>!node.destroyed&&node.hp>0&&!nodeIsExposed(e,node));
    const sx=shot.px??shot.x,sy=shot.py??shot.y,dx=shot.x-sx,dy=shot.y-sy,length=Math.hypot(dx,dy);
    const direct=candidates.filter(node=>sweptHit(shot,worldWeakNode(e,node))).sort((a,b)=>Math.hypot(worldWeakNode(e,a).x-sx,worldWeakNode(e,a).y-sy)-Math.hypot(worldWeakNode(e,b).x-sx,worldWeakNode(e,b).y-sy));
    if(direct.length)return direct[0];
    // Embedded weak spots can sit inside the approximate body collider.
    // Resolve an aligned forward armor impact at the surface, rather than
    // requiring a packet to travel through armor before reaching its emitter.
    if(!sweptHit(shot,e)||shot.surfaceTurn||!(length>0)||!(dx>0)||!(shot.vx>0)||sx>=e.x)return null;
    const ux=dx/length,uy=dy/length;let selected=null,nearest=Infinity;
    for(const node of candidates){const w=worldWeakNode(e,node),ox=w.x-sx,oy=w.y-sy,along=ox*ux+oy*uy,radius=w.r+shot.r,perp2=ox*ox+oy*oy-along*along;if(along<0||perp2>radius*radius)continue;const entry=along-Math.sqrt(Math.max(0,radius*radius-perp2));if(entry>=0&&entry<nearest){nearest=entry;selected=node}}
    return selected;
  }
  const coreExposure=window.StarfighterCoreExposure?.create({roster:true,singleWindow:true,enabled:precisionExposureAllowed})||{update(){return{opened:0}},registerHit(){return{accepted:false}},view(){return emptyCoreExposure},isExposed(){return false}};
  function nodeIsExposed(e,node){return !node.destroyed&&node.hp>0&&(!!e.weakOpen||coreExposure.isExposed(e,node))}
  function nodeMaterialCue(e,node,index=0){
    const local=coreExposure.view(e,node),exposed=nodeIsExposed(e,node),opening=e.weakTelegraph>0||local.state==='opening';
    return{energy:exposed?.86+weakPointPulse(e,index)*.14:opening?.4+local.telegraph*.18:0,highlight:exposed,sealed:!exposed&&!opening,pressure:exposed||opening?0:local.stress};
  }
  function bossCoreInstruction(e){
    if(!bossDamageAllowed(e))return e.ritual?epicRitualObjective(e):e.phaseTransition>0?'PHASE SHIFT // ARMORED':'SIGNATURE PROTECTED';
    const local=localCoreWindow(e);
    if(local?.open)return'WEAK SPOT EXPOSED // FIRE AT THE BRIGHT CORE';
    if(local?.state==='opening')return'WEAK SPOT OPENING';
    if(e.weakOpen)return'WEAKPOINTS EXPOSED';
    if(e.weakTelegraph>0)return'CORES OPENING // PREPARE FIRE';
    if(precisionTargetNodes(e).length)return'REPEAT HITS ON THE SAME WEAK SPOT TO OPEN IT EARLY';
    return'ARMOR // 25% DAMAGE / AIM FOR CORES';
  }
  function localCoreWindow(e){
    if(!precisionExposureAllowed(e))return null;
    for(const node of activeWeakNodes(e)){const view=coreExposure.view(e,node);if(view.open||view.state==='opening')return view}
    return null;
  }
  function updateWeakPoint(e,dt){
    const nodes=activeWeakNodes(e);if(nodes.every(n=>n.destroyed)){e.weakOpen=false;e.weakTelegraph=0;return}
    const change=coreExposure.update(e,nodes,dt);if(change.opened){diagnostics.mark('precision-breach');diagnostics.event?.('precision-open',{part:nodes.findIndex(node=>coreExposure.isExposed(e,node)),target:{kind:e.epic?'epic':e.kind,type:e.type,phase:e.phase||1}});sfx.weakOpen()}
    const authored=e.kind==='mini'||(e.type===0&&e.kind==='boss'&&!e.epic);
    if(authored){
      if(e.weakOpen){e.weakTimer-=dt;if(e.weakTimer<=0){e.weakOpen=false;e.weakTimer=e.kind==='mini'?.78:e.phase===1?1.05:.78}}
      else if(e.weakTelegraph>0){e.weakTelegraph=Math.max(0,e.weakTelegraph-dt);if(e.weakTelegraph<=0){e.weakOpen=true;e.weakTimer=weakExposureDuration(e);sfx.weakOpen()}}
      else{e.weakTimer-=dt;if(e.weakTimer<=0)e.weakTelegraph=e.kind==='mini'?.52:e.phase===1?.55:.42}
      return
    }
    e.weakTimer-=dt;if(e.weakTimer<=0){e.weakOpen=!e.weakOpen;if(e.weakOpen){e.weakTimer=rand(1.35,2.15);sfx.weakOpen()}else e.weakTimer=rand(.65,1.05)}
  }
  const encounterDamageFeedback=new WeakMap();
  function encounterTrailHp(e){
    const hp=clamp(e.hp,0,e.max),feedback=encounterDamageFeedback.get(e),clock=Number.isFinite(e.clock)?e.clock:t;
    if(settings.reducedMotion||artInspection||!feedback||feedback.phase!==e.phase||feedback.max!==e.max||clock<feedback.clock||Math.abs(feedback.hp-hp)>.0001)return hp;
    return clamp(hp+(feedback.trail-hp)*Math.exp(-9*(clock-feedback.clock)),hp,e.max)
  }
  function noteEncounterDamage(e,previousHp){
    if(artInspection||!(previousHp>e.hp))return;
    const clock=Number.isFinite(e.clock)?e.clock:t,feedback=encounterDamageFeedback.get(e),valid=feedback&&feedback.phase===e.phase&&feedback.max===e.max&&clock>=feedback.clock&&Math.abs(feedback.hp-previousHp)<.0001;
    const trail=valid?previousHp+(feedback.trail-previousHp)*Math.exp(-9*(clock-feedback.clock)):previousHp;
    const next=feedback||{};Object.assign(next,{hp:e.hp,trail:clamp(trail,e.hp,e.max),clock,max:e.max,phase:e.phase});encounterDamageFeedback.set(e,next)
  }
  function damageWeakNode(e,node,amount,feedback='core',source='other'){
    if(node.destroyed)return;const previousHp=e.hp,weaponsBefore=node.hp-amount<=.001?encounterWeaponState(e):null,impact=source==='beam'?.25:1;node.hitTime=e.clock;e.hitFlash=Math.max(e.hitFlash||0,source==='beam'?.04:.11);const dealt=Math.min(node.hp,amount);node.hp-=dealt;e.hp=Math.max(0,e.hp-dealt);const ratio=node.hp/node.max;
    if(feedback!=='armor')diagnosticHit(e,previousHp,amount,source,'core');
    if(runStats&&!bossLab)runStats.damageDealt+=dealt;addDose(dealt*.015);if(dealt>0&&node.hp>.001&&feedback!=='armor')sfx.coreHit();
    if(e.kind==='boss'&&e.type===1){e.mawDamageKick=Math.max(e.mawDamageKick||0,impact);e.mawDamageSide=twinMawNodeSide(e,node);if(node.hp>.001){const stage=ratio<.25?2:ratio<.55?1:0;if(stage>(node.damageStage||0)){node.damageStage=stage;const w=worldWeakNode(e,node);shedTwinMawShards(e,node,w,stage===2?5:3);shake=Math.max(shake,stage===2?7:4)}}}
    if(e.kind==='boss'&&e.type===2){e.helixDamageKick=Math.max(e.helixDamageKick||0,impact);e.helixDamageSide=helixNodeSide(node);if(node.hp>.001){const stage=ratio<.25?2:ratio<.55?1:0;if(stage>(node.damageStage||0)){node.damageStage=stage;const w=worldWeakNode(e,node);shedHelixShards(e,w,stage===2?6:3);shake=Math.max(shake,stage===2?8:5)}}}
    if(e.kind==='boss'&&e.type===3){e.riftDamageKick=Math.max(e.riftDamageKick||0,impact);e.riftDamageSlot=riftNodeSlot(e,node);if(node.hp>.001){const stage=ratio<.25?2:ratio<.55?1:0;if(stage>(node.damageStage||0)){node.damageStage=stage;const w=worldWeakNode(e,node);shedRiftShards(e,w,stage===2?7:4);shake=Math.max(shake,stage===2?9:5)}}}
    if(e.kind==='boss'&&e.type===4){e.ironDamageKick=Math.max(e.ironDamageKick||0,impact);e.ironDamageSlot=node.ironBloomIndex??0;if(node.hp>.001){const stage=ratio<.25?2:ratio<.55?1:0;if(stage>(node.damageStage||0)){node.damageStage=stage;const w=worldWeakNode(e,node);shedIronBloomShards(e,w,stage===2?7:4);shake=Math.max(shake,stage===2?9:5)}}}
    if(!node.damageShown&&ratio<.5&&node.hp>.001){node.damageShown=true;const w=worldWeakNode(e,node);particlesAt(w.x,w.y,'#ff7849',10,105);debrisAt(w.x,w.y,'#7d2637',4,.55)}
    if(node.hp<=.001){
      node.hp=0;node.destroyed=true;diagnostics.mark('part-break');
      if(runStats&&!bossLab)runStats.weakspotsDestroyed++;
      if(player.weakBreakDose)addDose(player.weakBreakDose);
      if(player.weakOverdrive){if(streamlined())player.lootSurgeStrength=Math.max(player.lootSurge>0?player.lootSurgeStrength||.06:0,.06);player.lootSurge=Math.max(player.lootSurge,player.weakOverdrive)}
      const w=worldWeakNode(e,node);
      if(!detachBloodstarTentacle(e,node)){
        const cut=detachNativePart(e,node),external=cut&&(cut==='later'||node.nativeDetached)&&nativeFractureBaseProfile(e,node);
        if(!external)ruptureSparks(w.x,w.y,-1,0,fragmentCarry(e),.62);
        if(external&&e.kind==='boss')sfx.tentacleBreak();else sfx.weakBreak()
      }
      if(weaponsBefore)noteEncounterWeaponBreak(e,weaponsBefore);
      shake=Math.max(shake,settings.clearCombat?2.5:5);
      if(activeWeakNodes(e).every(n=>n.destroyed))e.hp=e.kind==='boss'?(e.epic?e.max*(1-e.phase*.25):(e.phase===1?e.max*.5:0)):0
    }
    noteEncounterDamage(e,previousHp)
  }
  function damageSmokeIntensity(hp,max){return clamp((.8-hp/Math.max(.001,max))/.8,0,1)}
  const damageSmokeSprites=[false,true].map(dark=>{
    const sprite=document.createElement('canvas');sprite.width=sprite.height=64;const paint=sprite.getContext('2d');
    for(const[x,y,r]of[[26,23,23],[40,35,22],[21,43,18]]){
      const cloud=paint.createRadialGradient(x,y,1,x,y,r),rgb=dark?'91,100,111':'151,159,168';
      cloud.addColorStop(0,`rgba(${rgb},.72)`);cloud.addColorStop(.4,`rgba(${rgb},.48)`);cloud.addColorStop(.78,`rgba(${rgb},.14)`);cloud.addColorStop(1,`rgba(${rgb},0)`);
      paint.fillStyle=cloud;paint.fillRect(x-r,y-r,r*2,r*2)
    }
    return sprite
  });
  function drawDamageSmoke(particle){
    const age=1-clamp(particle.life/particle.max,0,1),size=particle.s*(1.4+age*2.8);
    ctx.save();ctx.translate(particle.x,particle.y);ctx.rotate((particle.turn||0)+age*.22);ctx.drawImage(damageSmokeSprites[particle.heavy?1:0],-size/2,-size/2,size,size);ctx.restore()
  }
  function updateParticles(dt){
    const drag=particles.length?Math.pow(.97,dt*60):1;
    for(const particle of particles){particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;particle.vx*=drag;particle.vy*=drag;particle.life-=dt}
    particles=particles.filter(particle=>particle.life>0)
  }
  function emitDamageSmoke(owner,point,intensity,dt,small=false){
    if(intensity<=0||dt<=0){if(intensity<=0)owner.damageSmokeClock=0;return}
    owner.damageSmokeClock=(owner.damageSmokeClock||0)+dt*(2+intensity*(small?12:22));
    const count=Math.min(4,Math.floor(owner.damageSmokeClock+1e-9));owner.damageSmokeClock-=count;
    for(let index=0;index<count;index++){
      const life=.6+intensity*.85+rand(0,.16),size=(small?1.8:2.3)+intensity*(small?3.2:4.5);
      addParticle({smoke:true,damageSmoke:true,heavy:intensity>.65,turn:rand(-1,1),x:point.x+rand(-2,2),y:point.y+rand(-2,2),vx:rand(-20,5),vy:rand(-25,-9)-intensity*9,life,max:life,c:intensity>.65?'#59616c':'#8b939c',s:size*rand(.8,1.15)});
      if(intensity>.7&&index===0)addParticle({x:point.x,y:point.y,vx:rand(-14,20),vy:rand(-24,5),life:.24,max:.24,c:'#e7ac70',s:small?1:1.5})
    }
  }
  function emitRegularEnemyDamageSmoke(e,dt){
    if(e.dead||e.hp<=0)return;
    emitDamageSmoke(e,{x:e.x+e.r*.45,y:e.y+e.r*.12},damageSmokeIntensity(e.hp,e.maxHp||e.hp),dt,true)
  }
  function emitWeakSmoke(e,dt){
    const stumps=new Set();
    for(const node of activeWeakNodes(e)){
      const stump=node.destroyed?nativeSeveredSmokeAnchor(e,node):null;
      if(stump){const key=stump.groupId||`${stump.x.toFixed(2)}/${stump.y.toFixed(2)}`;if(stumps.has(key))continue;stumps.add(key)}
      const intensity=node.destroyed?.9:damageSmokeIntensity(node.hp,node.max),point=stump||worldWeakNode(e,node);
      emitDamageSmoke(node,point,intensity,dt)
    }
  }
  const weakPointFrames=new WeakMap();
  function snapshotWeakPointFrame(e,dt){
    if(!e)return;
    weakPointFrames.delete(e);
    if(state!=='playing'||!(dt>0&&dt<=.05)||!Number.isFinite(e.clock)||!bossDamageAllowed(e))return;
    if(!e.weakOpen&&!localCoreWindow(e)?.open)return;
    const nodes=activeWeakNodes(e),points=new Map();
    for(const node of nodes)if(nodeIsExposed(e,node))points.set(node,worldWeakNode(e,node));
    if(!points.size)return;
    weakPointFrames.set(e,{phase:e.phase,nodes,clock:e.clock,dt,points});
  }
  function sweptWeakPointHit(shot,e,node,dt){
    const current=worldWeakNode(e,node);
    if(sweptHit(shot,current))return true;
    const frame=weakPointFrames.get(e);
    if(state!=='playing'||!(dt>0)||node.destroyed||!bossDamageAllowed(e)||!nodeIsExposed(e,node)||e!==boss&&e!==miniBoss||!frame||frame.phase!==e.phase||frame.nodes!==activeWeakNodes(e)||Math.abs(frame.dt-dt)>1e-8||Math.abs(e.clock-frame.clock-dt)>1e-8)return false;
    const previous=frame.points.get(node);if(!previous)return false;
    // Sweep relative motion within this one exposed simulation step. Core
    // radii and the native pose used for drawing remain unchanged.
    const relative={px:(shot.px??shot.x)-previous.x,py:(shot.py??shot.y)-previous.y,x:shot.x-current.x,y:shot.y-current.y,r:shot.r};
    if(shot.surfaceTurn){const turn=shot.surfaceTurn,f=turn.fraction;relative.surfaceTurn={x:turn.x-previous.x-(current.x-previous.x)*f,y:turn.y-previous.y-(current.y-previous.y)*f}}
    return sweptHit(relative,{x:0,y:0,r:Math.min(previous.r,current.r)});
  }
  function bossDamageAllowed(e){return !(e.intro>0||e.phaseTransition>0||e.hidden||e.ritual)}
  function damageBossArmor(e,shot){
    if(!bossDamageAllowed(e)){diagnosticHit(e,e.hp,shot.d,diagnosticSource(shot),'protected');return false}
    // Armor chips the same phase health pool as the cores. It can finish an
    // encounter without forcing the pilot behind a surviving rear appendage.
    const nodes=activeWeakNodes(e).filter(node=>!node.destroyed).sort((a,b)=>Math.abs(worldWeakNode(e,a).y-shot.y)-Math.abs(worldWeakNode(e,b).y-shot.y));
    const previousHp=e.hp;let remaining=shot.d*.25,dealt=0;
    for(const node of nodes){const amount=Math.min(node.hp,remaining);if(amount<=0)break;damageWeakNode(e,node,amount,'armor',diagnosticSource(shot));remaining-=amount;dealt+=amount}if(dealt>0)sfx.armorHit();
    diagnosticHit(e,previousHp,shot.d,diagnosticSource(shot),'armor');return dealt>0
  }
  function armoredHits(e,color,dt){
    const nodes=activeWeakNodes(e),canDamage=bossDamageAllowed(e);emitWeakSmoke(e,dt);
    for(const b of shots){
      if(b.dead)continue;
      const node=canDamage?nodes.find(n=>nodeIsExposed(e,n)&&sweptWeakPointHit(b,e,n,dt)):null;
      if(node){b.dead=true;damageWeakNode(e,node,b.d*player.weakDamage,'core',diagnosticSource(b));trainingNote('weakHit');const w=worldWeakNode(e,node);particlesAt(w.x,w.y,'#ffffff',5,100);shake=Math.max(shake,b.charge?6:2);continue}
      // Repeated hits on the same weak spot can prime its local opening.
      // It retains armor chip damage and consumes this packet even if the
      // authored limb protrudes outside the approximate body circle.
      if(canDamage&&precisionExposureAllowed(e)){
        const seam=precisionSeamHit(e,b);
        if(seam){const result=coreExposure.registerHit(e,seam,b);if(result.primed){diagnostics.mark('precision-prime');diagnostics.event?.('precision-prime',{source:diagnosticSource(b),part:nodes.indexOf(seam),target:{kind:e.epic?'epic':e.kind,type:e.type,phase:e.phase||1}})}b.dead=true;damageBossArmor(e,b);continue}
      }
      if(!sweptHit(b,e))continue;
      const openChannel=canDamage&&nodes.some(n=>{if(!nodeIsExposed(e,n))return false;const w=worldWeakNode(e,n),shotStartX=b.px??b.x;return Math.min(shotStartX,b.x)<w.x+w.r+6&&Math.abs(b.y-w.y)<b.r+w.r+4});
      if(openChannel)continue;
      b.dead=true;const chipped=damageBossArmor(e,b);if(chipped)trainingNote('armorHit');particlesAt(b.x,b.y,chipped?'#e3b96d':'#8b9aa8',chipped?3:2,chipped?68:52)
    }
    if(canDamage&&player.pod.owned&&podRams()){const node=nodes.find(n=>nodeIsExposed(e,n)&&hit(player.pod,worldWeakNode(e,n)));if(node)damageWeakNode(e,node,16*player.podDamage*player.weakDamage*dt,'core','force-contact')}
    weakPointFrames.delete(e);
  }
  function handleBossDefeat(b){
    b.refractionLance=null;
    diagnostics.finishTarget?.(b,'killed');
    const defeatedName=b.def.name,nextWave=wave+1,nextLabIndex=bossLabIndex+1;clearInput();
    breakRemainingHull(b);debrisAt(b.x,b.y,b.def.c2,20,1.52);sfx.enemyBreak(true);boss=null;enemyShots.length=0;shots.length=0;
    if(storyLevel?.art===vigilArt&&vigilArt){vigilBossDown(b);return}
    if(storyLevel?.art===embassyArt&&embassyArt){embassyBossDown(b);return}
    if(bossLab){
      if(bossLabLevel){victoryDelay=defeatMoment(b,1.15,()=>openBossLab(`${currentStage().name} FULL RUN VERIFIED — SELECT ANOTHER TEST`));if(wave===stageDefs.length)holdForSignal(2.1);else openTalk();return}
      const total=bossLabEpic?epicBossTypes.length:bossTypes.length;
      victoryDelay=defeatMoment(b,1.15,()=>{if(bossLabRunAll&&nextLabIndex<total)(bossLabEpic?launchEpicBossLabBoss:launchBossLabBoss)(nextLabIndex);else openBossLab(bossLabRunAll?`ALL ${total} ${bossLabEpic?'EPIC ':''}BOSSES VERIFIED — SELECT ANOTHER TEST`:`${defeatedName} VERIFIED — SELECT ANOTHER BOSS`)});
      return
    }
    clearRunCheckpoint();if(runMode!=='rush')profile.progress.missionsCleared[wave-1]=true;
    if(b.epic){
      if(runStats)runStats.epicBosses++;profile.progress.epicBossesDefeated[b.epicId]++;score+=12000+wave*700;
      awardPart(b,'secret');saveProfile('EPIC VICTORY AUTOSAVED');
      queueRunDoctrine(`${defeatedName} ANNIHILATED // EPIC DOCTRINE`,nextWave,2.1,b);return
    }
    if(runStats)runStats.normalBosses++;profile.progress.normalBossesDefeated[b.type]=true;if(!profile.progress.epicUnlocked&&profile.progress.normalBossesDefeated.every(Boolean))profile.progress.epicUnlocked=true;saveProfile('PROGRESS AUTOSAVED');
    score+=3500+wave*250;awardPart(b,'boss');queueRunDoctrine(`${defeatedName} DESTROYED // DOCTRINE POINT AWARDED`,nextWave,1.65,b)
  }
  function updateBossFight(b,dt){
    if(b.leaving!==undefined){updateRedlashFlight(b,dt);return}
    if(b.epic){updateEpicBossFight(b,dt);return}
    b.clock+=dt;if(b.phaseGhost&&b.clock-b.phaseGhost.clock>=(b.phaseGhost.seconds||PHASE_GHOST_SECONDS))b.phaseGhost=null;b.hitFlash=Math.max(0,(b.hitFlash||0)-dt);b.phaseFlash=Math.max(0,b.phaseFlash-dt);b.mawRecoil=Math.max(0,(b.mawRecoil||0)-dt*3.8);b.mawDamageKick=Math.max(0,(b.mawDamageKick||0)-dt*7);b.helixRecoil=Math.max(0,(b.helixRecoil||0)-dt*4.4);b.helixDamageKick=Math.max(0,(b.helixDamageKick||0)-dt*7.5);b.riftRecoil=Math.max(0,(b.riftRecoil||0)-dt*4.8);b.riftDamageKick=Math.max(0,(b.riftDamageKick||0)-dt*8);b.riftWarp=Math.max(0,(b.riftWarp||0)-dt*3.6);b.ironRecoil=Math.max(0,(b.ironRecoil||0)-dt*(b.phase===2?4.6:4));b.ironCycle=(b.ironCycle||0)+dt;b.ironDamageKick=Math.max(0,(b.ironDamageKick||0)-dt*7.5);b.prismRecoil=Math.max(0,(b.prismRecoil||0)-dt*4.2);b.gravebellRecoil=Math.max(0,(b.gravebellRecoil||0)-dt*3.4);b.solarHydraRecoil=Math.max(0,(b.solarHydraRecoil||0)-dt*3.8);b.omegaHeartRecoil=Math.max(0,(b.omegaHeartRecoil||0)-dt*3.2);const priorMoveTimer=b.moveTimer;updateBossMovement(b,dt);updateVisualEase(b,dt);if(b.type===3&&b.moveTimer>priorMoveTimer){b.riftWarp=1;b.riftWarpDir=Math.sign(b.targetY-b.y)||1}
    b.attackCue=Math.max(0,(b.attackCue||0)-dt);b.bloodstarRecoil=Math.max(0,(b.bloodstarRecoil||0)-dt*5.5);
    if(b.refractionLance){updateRiftLance(b,dt);if(state!=='playing')return}
    if(b.laser&&encounterBeamDisabled(b))b.laser=null;
    if(b.laser){
      const warning=b.laser.t>=.72;
      b.laser.t-=dt;
      if(b.laser.t<.72){
        if(warning)sfx.laser();
        if(Math.abs(player.y-b.laser.y)<18&&player.x<b.x)damage(1,{kind:'beam'});
      }
      if(b.laser.t<=0)b.laser=null;
    }
    if(state!=='playing')return;
    if((b.phaseTransition||0)>0){b.phaseTransition=Math.max(0,b.phaseTransition-dt);b.weakOpen=false;b.weakTelegraph=0;armoredHits(b,b.def.c2,dt);return}
    if(b.intro>0){b.intro-=dt;b.weakOpen=false;armoredHits(b,b.def.c1,dt);return}
    b.cool-=dt;updateWeakPoint(b,dt);if(b.cool<=0){if(b.type===2)b.helixRecoil=1;if(b.type===3)b.riftRecoil=1;if(b.type===9)b.omegaHeartRecoil=1;bossAttack(b)}armoredHits(b,b.phase===1?b.def.c1:b.def.c2,dt);if(b.hp>(b.phase===1?b.max*.5:0)&&hit(b,player))damage(1,{kind:'contact',boss:true});if(state!=='playing')return;
    if(exodusIn()&&b.hp<=b.max*.5){redlashFlees(b);return}
    if(b.phase===1&&b.hp<=b.max*.5){diagnostics.finishTarget?.(b,'phase-clear');capturePhaseGhost(b);b.phase=2;b.weakOpen=false;b.weakTelegraph=0;b.weakTimer=1;b.cool=1.3;b.phaseTransition=b.type===0?1.55:0;b.phaseFlash=2.2;b.attackAngle=0;b.attackCycle=0;b.queuedAttack=null;b.refractionLance=null;b.attackCue=0;b.mawRecoil=b.type===1?1.4:0;b.helixRecoil=b.type===2?1.5:0;b.riftRecoil=b.type===3?1.6:0;b.riftWarp=b.type===3?1:0;b.riftWarpDir=b.type===3?-1:b.riftWarpDir;b.ironRecoil=b.type===4?1.6:0;b.ironCycle=0;b.prismRecoil=b.type===6?1.6:0;b.gravebellRecoil=b.type===7?1.8:0;b.solarHydraRecoil=b.type===8?1.8:0;b.omegaHeartRecoil=b.type===9?2:0;b.laser=null;enemyShots.length=0;shake=24;ruptureSparks(b.x,b.y,-1,0,fragmentCarry(b),1.5);debrisAt(b.x,b.y,b.def.c2,11,1.15);sfx.phase()}
    if(b.hp<=0)handleBossDefeat(b)
  }
  function damage(amount=1,source,projectile){
    if(state!=='playing'||player.hp<=0||player.inv>0)return;
    if(trainingSession&&player.shield<=0){player.inv=.4;return}
    const shipHull=hullKit();if(shipHull?.absorb())return;
    if(player.evade&&Math.random()<player.evade){diagnostics.event?.('evade',{});if(runStats&&!bossLab)runStats.evades++;player.inv=.35;particlesAt(player.x,player.y,'#4ef5ff',12,170);sfx.evade();return}
    const beforeHp=player.hp,shielded=player.shield>0;let color='#ffd166',count=8,kick=3;
    if(player.shield>0){diagnostics.event?.('shield-hit',{amount:1,source:source?.kind||'unknown'});if(runStats&&!bossLab)runStats.shieldsLost++;player.shield--;trainingNote('shieldHit');player.shieldHit=.28;player.inv=.5;color='#78edff';count=8;kick=4;sfx.shield()}
    else{
      if(player.ablativeReady){diagnostics.event?.('guard',{source:'ablative'});player.ablativeReady=false;amount=Math.max(0,amount-1)}
      if(amount<=0){player.inv=.7;sfx.shield()}
      else if(player.hp-amount<=0&&shipHull?.save()){/* The Second Heart took it. */}
      else if(player.hp-amount<=0&&player.secondChanceReady){diagnostics.event?.('guard',{source:'second-chance'});player.secondChanceReady=false;player.hp=1;player.inv=1.8;systemToast(streamlined()?'SECOND CHANCE // LETHAL HIT DENIED':'CITADEL SIGNAL // LETHAL HIT DENIED','#ffd166');sfx.shield()}
      else{player.hp=Math.max(0,player.hp-amount);player.inv=1.2;sfx.hurt()}
    }
    if(player.hp>0)shipHull?.struck(shielded);
    const hullLost=beforeHp-player.hp;
    if(hullLost>0){diagnostics.event?.('player-damage',{amount:hullLost,source:source?.kind||'unknown'});noteCombatLoss(source);if(runStats&&!bossLab)runStats.damageTaken+=hullLost;player.hullHit=.28;color='#ff3d81';count=18;kick=12}
    if(player.hp>0){
      const vx=projectile?.vx,vy=projectile?.vy;
      const angle=Number.isFinite(vx)&&Number.isFinite(vy)&&(vx||vy)?Math.atan2(-vy,-vx):null;
      impactCue={owner:player,at:t,span:player.inv,angle,shielded,tint:shielded?'#81f3ff':hullLost?'#ff8b71':'#ffdf96'};
    }
    shake=Math.max(shake,kick);particlesAt(player.x,player.y,color,count,hullLost>0?190:110);if(player.hp<=0){if(trainingSession){player.hp=player.maxHp;systemToast('PRACTICE HULL RESTORED','#4ef5ff')}else if(shipHull&&weaponStudy?.target==='range:1'){player.hp=player.maxHp;player.inv=1.8;shipHull.refill();systemToast('HULL GONE // HERE IS A NEW ONE','#ffc26b')}else over(projectile)}hud()
  }

  function over(projectile){
    if(state==='gameover')return;
    recorder?.finish(projectile);
    diagnostics.event?.('run-end',{reason:'death'});diagnostics.captureBuild?.('death');diagnosticAbandon();captureRetryPoint();state='gameover';mouse.firing=false;sfx.gameover();pauseMusic();$('#loot-toast').classList.remove('show');if(!bossLab){runActive=false;runOutcome='lost';clearRunCheckpoint();best=Math.max(best,score|0);finalizeRunProfile()}
    $('#final-score').textContent=(score|0).toString().padStart(6,'0');
    const contact=boss||miniBoss;
    $('#final-stats').textContent=[contact?.def.name,flightTime(bossLab?t:runElapsed)+' FLIGHT',kills+' DESTROYED',bossLab?'DEV LAB':runFinds.length+(runFinds.length===1?' PART FOUND':' PARTS FOUND')].filter(Boolean).join('  /  ');
    $('#hud').classList.add('hidden');renderCombatLoss();show('gameover');renderRunMenu()}
  function firstSupportDrop(e){
    // Existing formation leaders carry a missing first support weapon. Saved
    // kit state supplies the guard; upgrades retain their ordinary random roll.
    const carrier=e.type==='drone'&&e.formationIndex===0&&e.formationCount===4;
    if(bossLab||!['story','replay'].includes(runMode)||wave<2||!carrier)return null;
    if(player.missileLevel<1)return'missile';
    return wave>=3&&player.bits<1?'bit':null;
  }
  function drop(e){
    // Exodus Lane keeps its hands empty, so the first crystal is still found in Mission 1. A replay may drop them.
    if(trainingSession||weaponStudyActive()||exodusIn()&&runMode!=='replay')return;const caps=enforceCombatProgression(),colors=['red','blue','yellow'],combatPickupActive=pickups.some(p=>!p.dead&&p.type!=='gear');
    if(!player.pod.owned||!player.laserColor){if(!combatPickupActive)pickups.push({x:e.x,y:e.y,r:11,type:'crystal',color:colors[Math.floor(Math.random()*colors.length)],spin:0})}
    else if(!combatPickupActive){
      const firstSupport=firstSupportDrop(e);
      if(firstSupport)pickups.push({x:e.x,y:e.y,r:10,type:firstSupport,spin:0});
      else{
      const roll=Math.random(),canUpgrade=player.laserLevel<caps.force,crystalChance=canUpgrade?.025:.004,missileChance=player.missileLevel<caps.missile?.01:.0015,bitChance=player.bits<caps.bits?.008:.0015;
      if(roll<crystalChance){const keepColor=canUpgrade&&Math.random()<.9,color=keepColor?player.laserColor:colors[Math.floor(Math.random()*colors.length)];pickups.push({x:e.x,y:e.y,r:11,type:'crystal',color,spin:0})}
      else if(roll<crystalChance+missileChance)pickups.push({x:e.x,y:e.y,r:10,type:'missile',spin:0});
      else if(roll<crystalChance+missileChance+bitChance)pickups.push({x:e.x,y:e.y,r:10,type:'bit',spin:0});
      else if(roll<crystalChance+missileChance+bitChance+.012)pickups.push({x:e.x,y:e.y,r:8,type:'shield',spin:0})
      }
    }
    if(!bossLab&&garageParts.dropsOf(levelHere()).length&&Math.random()<.006)pickups.push({x:e.x,y:e.y,r:10,type:'gear',gear:garageParts.roll(levelHere(),'field'),spin:0})
  }
  // Keep field kills on the existing particle and scrap budgets. The two
  // largest pieces share one sprite frame without any canvas readback.
  function fieldWreckPose(e){
    // Preserve the live moving pose all the way through the hull split.
    const id=clipIndex(e),art=id<3?flightSheet:specialistSheet;
    if(art.ready&&art.naturalWidth===1536){
      const w=[54,64,62,64,64,72,66][id],h=[44,52,58,64,64,72,66][id];
      return {image:art,cell:flightPose(e,id),w,h}
    }
    const mode=e.roleState?.mode;
    switch(e.combatRole){
      case 'wake-jackal':return {image:wakeJackalArt,size:64,frame:mode==='windup'||mode==='burst'?1:0,mirror:e.roleState.facing>0};
      case 'bell-tender':return {image:bellTenderArt,size:64,frame:mode==='approach'?0:1};
      case 'iris-scarab':return {image:irisScarabArt,size:72,frame:scarabPetalsOpen(e)?1:0};
      case 'splice-moth':return {image:spliceMothArt,size:66,frame:mode==='windup'?1:0};
      default:{
        const turret=e.type==='turret',wing=e.type==='wing';
        const frame=wing?Math.floor((t+(e.animOffset??e.phase??0))*3.4)%2:Number(e.fireAnim>.22);
        return {image:spriteAtlas,col:(e.type==='drone'?2:0)+frame,row:turret?3:2,
          w:turret?62:wing?54:64,h:turret?58:wing?44:52}
      }
    }
  }
  function defeatEnemy(e){
    if(e.dead)return;
    if(e.pairRole){breakPairMember(e);return}
    diagnostics.finishTarget?.(e,'killed');e.dead=true;kills++;if(e.kite)kiteShipLost(e);if(e.rider)riderGone(e);
    addDose(e.type==='turret'?7:4);score+=e.type==='turret'?100:40;drop(e);
    particlesAt(e.x,e.y,e.c,14,180,true);if(e.courier?.pane)particlesAt(e.x-19,e.y,'#aef0e6',16,150);
    const first=debris.length;
    debrisAt(e.x,e.y,e.c,e.type==='turret'?13:8,e.type==='turret'?1.1:.75);
    if(!settings.clearCombat&&!settings.reducedMotion&&debris.length>=first+2){
      const pose=fieldWreckPose(e);
      if(pose.image?.naturalWidth)for(let j=0;j<2;j++){
        const d=debris[first+j],side=j?1:-1;
        d.pose=pose;d.side=side;d.x=e.x;d.y=e.y;d.rot=enemyRoleBank(e);
        d.vr=side*(1.3+Math.abs(d.vr)*.17);d.vx=-(e.speed||85)*.61+side*23;
        d.vy=side*(48+Math.abs(d.vy)*.15) // Keep debris life and smoke timing independent of sprite availability.
      }
    }
    shake=Math.max(shake,4);sfx.enemyBreak(false)
  }
  function drawFieldFragment(d){
    const p=d.pose,k=d.side,w=p.size||p.w,h=p.size||p.h;
    ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.rot);
    if(p.mirror)ctx.scale(-1,1);
    ctx.globalAlpha=clamp(d.life/d.max,0,1)**2.05;
    ctx.beginPath();ctx.moveTo(-w,-6);ctx.lineTo(-6,3);ctx.lineTo(4,-2);ctx.lineTo(w,7);
    ctx.lineTo(w,k*h);ctx.lineTo(-w,k*h);ctx.closePath();ctx.clip();
    if(p.cell!==undefined)drawFlightCell(ctx,p.image,p.cell,-w/2,-h/2,w,h);
    else if(p.size)sheetCell(p.image,p.frame,0,2,1,0,0,w,h);
    else atlasCell(p.col,p.row,0,0,w,h);
    ctx.restore()
  }
  function collectCombatPickup(p){diagnostics.event?.('pickup',{type:p.type,source:p.color});trainingNote('pickup',{type:p.type,color:p.color});
    const caps=enforceCombatProgression(),surplus=label=>{const dose=streamlined()?player.surplusDose:2;addDose(dose);systemToast(`${label} // MISSION LIMIT · +${dose} DOSE`,'#bdeeff')};
    if(p.type==='crystal'){
      const first=!player.pod.owned,capped=player.laserLevel>=caps.force;player.pod.owned=true;player.pod.mode='returning';player.pod.dockSide='front';player.pod.returnSide='front';player.laserColor=p.color;player.laserLevel=Math.min(caps.force,player.laserLevel+1);
      if(capped)surplus(`${p.color.toUpperCase()} FORCE COLOR · LEVEL ${player.laserLevel} · ${forceRoles[p.color]}`);
      else systemToast(`${first?'FORCE EQUIPPED // ':''}${p.color.toUpperCase()} LV ${player.laserLevel} · ${forceRoles[p.color]}`,forceColors[p.color])
    }else if(p.type==='missile'){
      if(player.missileLevel>=caps.missile)surplus(`HOMING MISSILES · LEVEL ${player.missileLevel}`);
      else{player.missileLevel++;systemToast(`HOMING MISSILES // LEVEL ${player.missileLevel}`,'#ff9b4f')}
    }else if(p.type==='bit'){
      if(player.bits>=caps.bits)surplus(`DEFENSE BITS · ${player.bits} / ${caps.bits}`);
      else{player.bits++;systemToast(`DEFENSE BIT // ${player.bits} / ${caps.bits}`,'#d9f8ff')}
    }else if(p.type==='shield')collectShieldPickup();
    else if(p.type==='power'){if(player.gun>=5)surplus('FIGHTER CANNONS · MAXIMUM');else player.gun++}
    if(['missile','bit','shield'].includes(p.type))requestOnboarding(p.type);diagnostics.captureBuild?.('combat-pickup');score+=100;sfx.powerup()
  }
  function playerHomingTargets(){
    const targets=[...enemies.filter(e=>!e.dead),miniBoss];
    if(boss?.epic&&boss.ritual){
      // The hidden ritual owner cannot be damaged. Track its live
      // guardians until the ritual resolves, then wait for the boss to return.
      if(boss.ritual.result===null)targets.push(...epicHeavies.filter(h=>h.active&&!h.dead&&h.hp>0));
    }else targets.push(boss);
    return targets.filter(Boolean)
  }
  function movePlayerShot(b,dt,targets=null){
    if(b.dead)return;b.px=b.x;b.py=b.y;if(b.surfaceTurn)b.surfaceTurn=null;
    // A bounded flight prevents guided Force rays from stockpiling in orbit.
    // Fighter rounds, Bits and missiles retain their existing lifetimes.
    if(b.pod){b.forceLife=(b.forceLife??FORCE_SHOT_LIFETIME)-dt;if(b.forceLife<=1e-9){b.dead=true;return}}
    if(b.homingPlayer){const candidates=targets||playerHomingTargets(),target=candidates.filter(e=>!e.rearForceOnly||b.rearForce).reduce((best,e)=>!best||Math.hypot(e.x-b.x,e.y-b.y)<Math.hypot(best.x-b.x,best.y-b.y)?e:best,null);if(target){const speed=Math.hypot(b.vx,b.vy),current=Math.atan2(b.vy,b.vx),desired=Math.atan2(target.y-b.y,target.x-b.x),turn=Math.atan2(Math.sin(desired-current),Math.cos(desired-current)),a=current+clamp(turn,-b.homingPlayer*dt,b.homingPlayer*dt);b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed}}
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.surfaceBounce&&((b.y<42&&b.vy<0)||(b.y>H-42&&b.vy>0))){
      const edge=b.vy<0?42:H-42,fraction=clamp((edge-b.py)/(b.vy*dt),0,1);
      b.surfaceTurn={x:b.px+b.vx*dt*fraction,y:edge,fraction};
      b.y=2*edge-b.y;b.vy*=-1;b.surfaceBounce--;
      particlesAt(b.surfaceTurn.x,edge,b.forceColor||'#55b8ff',4,70)
    }
  }
  function update(dt){
    if(boss){boss.prevX=boss.x;boss.prevY=boss.y}if(miniBoss){miniBoss.prevX=miniBoss.x;miniBoss.prevY=miniBoss.y}
    for(const e of enemies){e.prevX=e.x;e.prevY=e.y}
    if(diagnostics.active){
      const encounter=boss?`${boss.epic?'epic':'boss'}:${boss.type}:${boss.phase}`:miniBoss?`mini:${miniBoss.type}`:`field:${wave}`;
      if(encounter!==diagnosticEncounter){diagnosticEncounter=encounter;diagnostics.captureBuild?.('encounter')}
      diagnostics.step?.(dt);
      if(boss&&!boss.ritual&&boss.x-boss.r<W)diagnosticTrack(boss);if(miniBoss&&miniBoss.x-miniBoss.r<W)diagnosticTrack(miniBoss);
      for(const enemy of enemies)if(!enemy.dead&&enemy.x-enemy.r<W&&enemy.x+enemy.r>0)diagnosticTrack(enemy);
    }
    snapshotWeakPointFrame(boss||miniBoss,dt);
    updateWeaponRange(dt);
    if(trainingSession)updateTrainingScene(dt);enforceCombatProgression();updateForceFireCadence(dt);
    t+=dt;updateBiome(dt);updateRadio(dt);updateBossAudio(dt);if(!bossLab)runElapsed+=dt;scroll+=90*dt;score+=dt*5;shake*=Math.pow(.03,dt);player.inv-=dt;player.fire-=dt;player.lootSurge=Math.max(0,player.lootSurge-dt);player.missileTimer=Math.max(0,player.missileTimer-dt);player.deltaFlash=Math.max(0,player.deltaFlash-dt);player.shieldWake=Math.max(0,(player.shieldWake||0)-dt);player.shieldHit=Math.max(0,(player.shieldHit||0)-dt);player.hullHit=Math.max(0,(player.hullHit||0)-dt);if(lootToastTimer>0){lootToastTimer-=dt;if(lootToastTimer<=0)$('#loot-toast').classList.remove('show')}if(victoryDelay){updateSignalHold(dt);updateTalk(dt);victoryDelay.time-=dt;if(victoryDelay.time<=0){const {run,hold}=victoryDelay;victoryDelay=null;if(hold){showSignalButton();applyMusicVolume()}run();return}}
    player.focus=keyHeld('precision')||padFrame.precision;const surge=player.lootSurge>0?1+(streamlined()?player.lootSurgeStrength||.06:player.lootSurgePower):1,flightSpeed=player.speed*surge*(player.focus?.45:1)*(1-.7*(storyLevel?.grip||0));let dx=Number(keyHeld('right'))-Number(keyHeld('left')),dy=Number(keyHeld('down'))-Number(keyHeld('up'));if(!dx&&!dy){dx=padFrame.moveX;dy=padFrame.moveY}if(mouse.move&&mouse.inside&&!dx&&!dy){const mx=mouse.x-player.x,my=mouse.y-player.y,md=Math.hypot(mx,my);if(md>3){dx=mx/md;dy=my/md;const step=Math.min(flightSpeed*dt,md);player.x+=dx*step;player.y+=dy*step;dx=dy=0}}if(dx||dy){const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}}player.x=clamp(player.x+dx*flightSpeed*dt,35,W-90);player.y=clamp(player.y+dy*flightSpeed*dt,45,H-45);
    sampleFighterWake(dt);
    const pod=player.pod;pod.phase+=dt;player.podAutoTimer-=dt;const shipPod=podKit(),podDock=shipPod?.dock||1,dockX=player.x+(pod.dockSide==='rear'?-45:50)*podDock,podMove=player.podMove;if(pod.mode==='docked'){pod.x=dockX;pod.y=player.y}else if(pod.mode==='deployed'&&shipPod?.move(dt)){/* This pod flew itself. */}else if(pod.mode==='deployed'){const tx=clamp(player.x+205,150,W-155),ty=clamp(player.y+Math.sin(pod.phase*2.25)*21,45,H-45);pod.x+=(tx-pod.x)*dt*3*podMove;pod.y+=(ty-pod.y)*dt*3*podMove;if(player.podAuto&&player.podAutoTimer<=0&&fireForceLaser(0,1,'auto'))player.podAutoTimer=FORCE_EMISSION_INTERVAL}else{
      const returnX=player.x+(pod.returnSide==='rear'?-45:50)*podDock,recall=storyRearGuardianActive()&&pod.returnSide==='rear'?Math.min(1,dt*15*podMove):dt*6.2*podMove;pod.x+=(returnX-pod.x)*recall;pod.y+=(player.y-pod.y)*recall;
      if(Math.hypot(pod.x-returnX,pod.y-player.y)<7){
        pod.dockSide=pod.returnSide;pod.mode='docked';
        // Docking time depends on distance and upgrades. A crystal pickup also sets returning.
        if(pod.latchPending){pod.latchPending=false;sfx.podAttach()}
      }
    }
    withBeamShots(()=>updateStageHazards(dt),!!storyLevel);if(state!=='playing')return;const chargeHeld=!victoryDelay&&!storyLevel?.hold&&(keyHeld('fire')||mouse.firing||padFrame.fire);if(victoryDelay){player.charge=0;sfx.stopCharge()}if(chargeHeld&&!beamWeaponEquipped()){
      const before=player.charge,speed=chargeSpeedNow()*surge;
      if(before<=0)sfx.startCharge(speed);
      player.charge=clamp(before+dt*speed/1.25,0,1);sfx.updateCharge(player.charge,speed);
      if(before<.24&&player.charge>=.24)sfx.chargeReady()
    }
    if(beamWeaponEquipped()){player.charge=0;sfx.stopCharge();if(chargeHeld){fireForceLaser(0,1,'beam');fireMissiles()}}
    if(stageApexIntro>=0&&!boss&&!miniBoss){stageApexIntro=Math.max(0,stageApexIntro-dt);if(stageApexIntro===0){stageApexIntro=-1;makeBoss()}}
    if(storyLevel){withBeamShots(()=>updateStoryLevel(dt));if(state!=='playing'||!storyLevel)return}
    else if((!bossLab||bossLabLevel)&&!(runActive&&runMode==='rush')&&!boss&&!miniBoss&&!victoryDelay&&stageApexIntro<0){
      const levelOne=currentStage().id===1&&wave===1;
      if(miniBossSpawned&&stagePostEliteClock<0){
        // Start the mirrored route on the same obstacle as a recovery checkpoint.
        stagePostEliteClock=0;stageEvent=0;stageEncounterCursor=0;stageHazardClock=3.5;spawn=.4
      }
      if(stagePostEliteClock>=0)stagePostEliteClock+=dt;
      if(levelOne){updateLevelOneTimeline();updateZoneBeats(dt)}
      else{updateZoneBeats(dt);updateFieldSpawns(dt)}
      if(t>(levelOne?LEVEL_ONE_ELITE_TIME:STAGE_ELITE_TIME)&&!miniBossSpawned)makeMiniBoss();
      else if(stagePostEliteClock>=(levelOne?LEVEL_ONE_POST_TIME:STAGE_POST_ELITE_TIME))beginApexArrival()
    }
    let homingTargets=null;
    shots.forEach(b=>{if(b.homingPlayer&&!homingTargets)homingTargets=playerHomingTargets();movePlayerShot(b,dt,homingTargets)});const pinkDt=dt*(hullKit()?.pinkSpeed||1);enemyShots.forEach(b=>{if(!heldStill(b))updateHostileShot(b,pinkDt)});
    for(const h of stageHazards)if(h.type==='bell-buoy')hitBellBuoy(h);
    const guns=gunKit();let chargingJackal=null,tenderReadyToDrop=null,scarabReadyToFire=null,repairingMoth=null;
    for(const e of enemies){if(e.dead)continue;if(e.hp<=0){defeatEnemy(e);continue}e.hitFlash=Math.max(0,(e.hitFlash||0)-dt);const gripped=!!guns?.before(e),held=gripped||heldStill(e)||entranced(e);if(!held){e.x-=e.speed*dt;e.phase+=dt}if(!held&&!updateEnemyRole(e,dt)){if(currentStage().id===1&&wave===1&&e.role){const age=Math.max(0,(e.formationX-e.x)/Math.max(1,e.speed));if(e.role==='sine'||e.role==='escort')e.y=e.originY+Math.sin(age*2.35+e.phase*.28)*28;else if(e.role==='pincerTop')e.y=e.originY+age*25;else if(e.role==='pincerBottom')e.y=e.originY-age*25;else if(e.role==='cross')e.y=e.originY+Math.sin(age*1.8+e.phase)*18;else if(e.role==='command')e.y=e.originY+Math.sin(age*1.35)*46;e.y=clamp(e.y,50,H-50)}else updateEnemyStageMotion(e,dt);updateOrdinaryEnemyFire(e,dt)}guns?.after(e,dt);stepFieldPose(e,dt,held);if(e.combatRole==='wake-jackal'&&e.x<=-29)continue;
      if(e.repairFlash>0)e.repairFlash=Math.max(0,e.repairFlash-dt);
      if(pod.owned&&podRams()&&hit(e,pod)){
        const dealt=damageFieldHull(e,28*player.podDamage*dt,'force-contact');
        e.hitFlash=Math.max(e.hitFlash,.07);if(!heldStill(e))e.x+=45*dt;particlesAt(pod.x,pod.y,fieldImpactColor(e,'#4ef5ff'),1,45);addDose(dealt*.035)
      }
      if(e.pairRole){
        if(e.hp>0&&hit(e,player)){damage(e.contactDamage||1,{kind:'contact'});if(state!=='playing')return}
      }else if(e.hp>0&&!e.rangeTarget&&!(e.combatRole==='wake-jackal'&&e.roleState.mode==='exit')&&hit(e,player)){diagnostics.finishTarget?.(e,'contact');e.hp=0;damage(e.contactDamage||1,{kind:'contact'});if(state!=='playing')return}
      for(const b of shots)if(e.hp>0&&!b.dead&&sweptHit(b,e)){
        damageFieldHull(e,b.d,diagnosticSource(b));e.hitFlash=Math.max(e.hitFlash,.12);
        particlesAt(b.x,b.y,fieldImpactColor(e,b.forceColor||e.c),3,70);sfx.impact();
        if(b.pierce>0){b.pierce--;b.x=e.x+(b.vx<0?-1:1)*(e.r+b.r+2);b.px=b.x}else b.dead=true
      }
      if(e.hp<=0)defeatEnemy(e);else{
        if(e.combatRole==='wake-jackal'&&(e.roleState.mode==='windup'||e.roleState.mode==='burst'))chargingJackal=e;
        if(e.combatRole==='bell-tender'&&e.roleState.mode==='windup'&&e.roleState.time>=bellClawTime-1e-9)tenderReadyToDrop=e;
        if(e.combatRole==='iris-scarab'){
          const {mode,time}=e.roleState;
          if((mode==='windup'&&time>=scarabShotDelay-1e-9)||(mode==='burst'&&time>=scarabBurstDelay-1e-9))scarabReadyToFire=e
        }
        if(e.combatRole==='splice-moth'&&e.roleState.mode==='windup')repairingMoth=e;
        emitRegularEnemyDamageSmoke(e,dt)
      }
    }
    if(miniBoss){miniBoss.hitFlash=Math.max(0,(miniBoss.hitFlash||0)-dt);updateMiniBossMovement(miniBoss,dt);if(miniBoss.intro>0){miniBoss.intro=Math.max(0,miniBoss.intro-dt);miniBoss.weakOpen=false;miniBoss.weakTelegraph=0;armoredHits(miniBoss,miniBoss.def.color,dt)}else{miniBoss.cool-=dt;updateWeakPoint(miniBoss,dt);if(miniBoss.cool<=0)miniBossAttack(miniBoss);armoredHits(miniBoss,miniBoss.def.color,dt)}if(miniBoss.hp<=0){const defeated=miniBoss,rangeTarget=trainingSession?.id==='first-flight';diagnostics.finishTarget?.(miniBoss,'killed');if(rangeTarget)trainingNote('rangeTargetCleared');else clearInput();score+=700;kills++;if(runStats&&!bossLab)runStats.miniBosses++;if(!bossLab)awardPart(miniBoss,'elite');breakRemainingHull(miniBoss);debrisAt(miniBoss.x,miniBoss.y,'#ffd166',13,1.25);miniBoss=null;enemyShots.length=0;shake=12;sfx.enemyBreak(true);
      if(!rangeTarget){shots.length=0;victoryDelay=defeatMoment(defeated,1.25,()=>bossLabMini?openBossLab('ELITE INTERCEPT CLEARED / SELECT ANOTHER STUDY'):presentTacticalRetrofit(clearEncounterEffects))}
    }}
    if(victoryDelay&&miniBossSpawned&&!miniBoss&&!boss&&runSegment==='mission')saveRunCheckpoint('module',{recoveryApplied:false});
    if(boss)updateBossFight(boss,dt);if(state!=='playing')return;updateBeamWeapon(dt,chargeHeld);gunKit()?.update(dt);shipPod?.update(dt);hullKit()?.update(dt);
    for(const h of stageHazards)if(h.type==='bell-buoy'){
      resolveBellBuoyContact(h,dt);if(state!=='playing')return
    }
    if(tenderReadyToDrop&&!tenderReadyToDrop.dead&&tenderReadyToDrop.hp>0)releaseBellBuoy(tenderReadyToDrop);
    if(chargingJackal&&!chargingJackal.dead&&chargingJackal.hp>0)releaseJackalAttack(chargingJackal);
    if(scarabReadyToFire&&!scarabReadyToFire.dead&&scarabReadyToFire.hp>0)fireIrisScarab(scarabReadyToFire);
    if(repairingMoth)resolveMothRepair(repairingMoth);
    for(const b of enemyShots)if(!b.dead&&!(b.warn>0)){const bit=!b.piercing&&bitPositions().find(bit=>sweptHit(b,bit));if(bit){b.dead=true;diagnostics.event?.('bit-block',{});trainingNote('bitBlock');if(player.bitDose)addDose(player.bitDose);particlesAt(bit.x,bit.y,'#d9f8ff',5,80);sfx.podBlock()}else if(!b.piercing&&pod.owned&&sweptHit(b,pod)){b.dead=true;shipPod?.blocked(b);diagnostics.event?.('force-block',{});trainingNote('podBlock');addDose(2.5+player.podBlockDose);particlesAt(b.x,b.y,forceColors[player.laserColor]||'#4ef5ff',7,95);sfx.podBlock()}else if(sweptHit(b,player)){b.dead=true;damage(b.damage||1,{kind:'projectile',piercing:!!b.piercing,pressureLance:!!b.pressureLance,wall:!!b.wall,homing:!!b.homing,echo:!!b.echo},b);if(state!=='playing')return}}
    for(const p of pickups){
      p.spin+=dt;
      if(p.flightAssistAfter&&p.spin>p.flightAssistAfter){
        const dx=player.x-p.x,dy=player.y-p.y,d=Math.hypot(dx,dy);
        const pull=Math.min(1,400*dt/Math.max(1,d));p.x+=dx*pull;p.y+=dy*pull;
      }else p.x-=(p.flightAssistAfter?35:80)*dt;
      if(p.type==='gear'&&!p.flightAssistAfter){const dx=player.x-p.x,dy=player.y-p.y,d=Math.hypot(dx,dy);if(d<player.gearMagnet&&d>1){const pull=(1-d/player.gearMagnet)*520+95;p.x+=dx/d*pull*dt;p.y+=dy/d*pull*dt}}if(hit(p,player)){p.dead=true;if(p.type==='gear')collectPart(p.gear);else collectCombatPickup(p)}}
    updateParticles(dt);const debrisDrag=debris.length?Math.pow(.7,dt):1;debris.forEach(d=>{const travel=settings.reducedMotion?dt*.32:dt;d.x+=d.vx*travel;d.y+=d.vy*travel;d.rot+=d.vr*travel;d.vx*=debrisDrag;d.vy*=debrisDrag;d.life-=dt;d.smoke-=dt;if(d.smoke<=0&&d.life>0){const life=rand(.45,.95);addParticle({smoke:true,exhaust:true,turn:d.rot,x:d.x,y:d.y,vx:-25+d.vx*.08,vy:rand(-24,12)+d.vy*.08,life,max:life,c:Math.random()<.55?'#727987':'#383f4a',s:rand(3,7)});d.smoke=rand(.035,.09)}});
    for(const f of bossFragments)advanceFragment(f,dt);
    bossFragments=bossFragments.filter(f=>f.life>0&&(!settings.reducedMotion||f.max-f.life<.48)&&f.x>-180&&f.x<W+180&&f.y>-180&&f.y<H+180);
    shots=shots.filter(b=>!b.dead&&b.x>-50&&b.x<W+50&&b.y>-50&&b.y<H+50);enemyShots=enemyShots.filter(b=>!b.dead&&b.x>-20&&b.x<W+30&&b.y>-20&&b.y<H+20);if(diagnostics.active)for(const enemy of enemies)if(!enemy.dead&&enemy.x<=-40)diagnostics.finishTarget?.(enemy,'escaped');enemies=enemies.filter(e=>!e.dead&&e.x>-40);pickups=pickups.filter(p=>!p.dead&&p.x>-20);debris=debris.filter(d=>d.life>0&&d.x>-80&&d.x<W+80&&d.y>-80&&d.y<H+80);hud();if(trainingSession)trainingTick(dt)
  }
  function poly(x,y,r,n,rot=0){ctx.beginPath();for(let i=0;i<n;i++){let a=rot+i*Math.PI*2/n;ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}ctx.closePath()}
  function loadBossAsset(src,hasAlpha=false,followBoss=false){
    // Display-only layers may be compact. Removal masks must keep the native
    // grid so opaque ownership is applied before the final filtered draw.
    const compact=src.includes('/weakpoint-atlases/bloodstar-')&&!src.endsWith('-remove-mask-v4.png'),cleanMini=src.startsWith('assets/minibosses/'),prepared=compact||cleanMini,asset=prepared?document.createElement('canvas'):new Image();let ready=false,started=false;
    asset.hasAlpha=hasAlpha;asset.followBoss=followBoss;asset.sourcePath=src;
    if(prepared){asset.width=asset.height=1;asset.naturalWidth=asset.naturalHeight=0}if(cleanMini)asset.destructionAlphaMask=true;
    asset.preload=()=>{
      if(started)return asset;started=true;
      window.StarfighterDestruction?.preload(src);
      const source=prepared?new Image():asset;
      source.onload=()=>{
        try{
          if(compact){asset.width=448;asset.height=Math.round(source.naturalHeight*448/source.naturalWidth);const raster=asset.getContext('2d');raster.imageSmoothingEnabled=true;raster.imageSmoothingQuality='high';raster.drawImage(source,0,0,asset.width,asset.height);asset.naturalWidth=asset.width;asset.naturalHeight=asset.height}
          else if(cleanMini){
            asset.naturalWidth=asset.width=source.naturalWidth;asset.naturalHeight=asset.height=source.naturalHeight;
            const raster=asset.getContext('2d',{willReadFrequently:true});
            raster.imageSmoothingEnabled=false;raster.drawImage(source,0,0);
            // The decoded hull can already fly even if optional pixel cleanup fails.
            ready=true;
            const pixels=raster.getImageData(0,0,asset.width,asset.height);
            asset.frameCleanup=window.StarfighterDestruction.cleanMiniAtlas(pixels.data,asset.width,asset.height);
            if(asset.frameCleanup.frames.every(frame=>frame.primaryPixels>0))raster.putImageData(pixels,0,0);
          }
          ready=true;
        }catch(error){console.warn('Boss sprite preparation failed:',src,error)}
        // Drop source callbacks so temporary full-size decoded images can be
        // reclaimed after compact layers have been copied to their canvases.
        source.onload=source.onerror=null;
      };
      source.onerror=()=>{source.onload=source.onerror=null;console.warn('Boss sprite failed to load:',src)};
      source.src=src.startsWith('assets/enemies/')?src+'?v=202':src;return asset
    };
    Object.defineProperty(asset,'ready',{get(){if(!started)asset.preload();return ready},set(value){ready=!!value}});
    return asset
  }
  function preloadAssets(...assets){for(const asset of assets){if(Array.isArray(asset))preloadAssets(...asset);else asset?.preload?.()}}
  function preloadBossAssets(type){
    switch(type){
      case 0:preloadAssets(bloodstarPhaseSprites,bloodstarTentacleMasks,bloodstarTentacleFragments);break;
      case 1:case 2:preloadAssets(bossSprites[type]);break;
      case 3:preloadAssets(riftPhaseSprites,riftPhase1InbetweenSprite);break;
      case 4:preloadAssets(ironBloomPhaseSprites,ironBloomInbetweenSprites);break;
      case 5:preloadAssets(voidLeviathanGranularSprites);break;
      case 6:preloadAssets(prismWardenGranularSprites);break;
      case 7:preloadAssets(gravebellGranularSprites);break;
      case 8:preloadAssets(solarHydraGranularSprites);break;
      case 9:preloadAssets(omegaHeartGranularSprites);break;
      default:preloadAssets(bossSprites[type],bossWeakpointSprites[type]);break
    }
    if(bossInbetween32Files[type])for(let phase=0;phase<2;phase++)bossInbetween32Asset(type,phase)
  }
  const radioPortraits=new Map();
  function loadRadioPortrait(art){
    const frame=window.StarfighterStory?.frames[art];
    if(!frame||radioPortraits.has(art))return;
    const image=new Image();image.src=frame.src;radioPortraits.set(art,image)
  }
  // Recorded calls in flight. They only listen to the fight. A call never changes a timer,
  // a spawn or the boss, so every encounter plays exactly as it does in silence.
  // Only the calm after a boss waits for them, and that can be skipped.
  const RADIO_LEVEL=.95,RADIO_PATIENCE=3,RADIO_HULL={worn:.82,half:.5,third:.35,dying:.12};
  function radioCalls(){if(storyLevel&&!trainingSession)return storyLevel.pack.calls;return(bossLab?bossLabLevel:runMode==='story')&&!trainingSession&&window.StarfighterStory?.radio?.[wave]||null}
  // How long the ship has been in the place it is in now.
  function placeTime(){const i=stageZoneIndex();return i===0?t:i===1?t-(currentStage().turn||ZONE_TURN):Math.max(0,stagePostEliteClock)}
  function radioMoment(call){
    const on=call.on;
    if(on==='start')return stageIntro>0&&t<2&&!miniBossSpawned;
    if(on==='arrival')return stageApexIntro>=0||!!boss;
    if(on==='after')return victoryDelay?.talk?.age>.9;
    if(on in RADIO_HULL)return !!boss&&boss.hp<=boss.max*RADIO_HULL[on];
    // Everything else is said on the way, and never over somebody who is still talking.
    if(miniBoss||boss||victoryDelay||stageApexIntro>=0||radio.current&&radio.current.on!==on||radio.queue.some(other=>other.on!==on))return false;
    if(on==='lit')return relay.lit>0&&radio.spoken.has(call.next);
    if(on==='pushed')return kiteClock.herds>0&&radio.spoken.has(call.next);
    return stageZone()?.id===on&&placeTime()>=call.after&&placeTime()<call.after+10
  }
  function setRadioDuck(amount){
    if(amount===radio.duck)return;
    radio.duck=amount;sfx.duckForSpeech(amount);applyMusicVolume()
  }
  // Pause, films and lost focus stop the voice. The call picks up where it left off.
  function holdRadio(){
    if(radio.current?.playing){radio.current.playing.stop();radio.current.playing=null}
    setRadioDuck(0)
  }
  function endRadio(){
    radio.current?.playing?.stop(.12);
    radio.current=null;radio.gap=.3
  }
  const radioJoins=call=>call.rest!==undefined&&radio.queue[0]?.on===call.on;
  function resetRadio(){holdRadio();radio.current=null;radio.queue.length=0;radio.sent.clear();radio.spoken.clear();radio.gap=0;radio.asked=radio.late=false}
  // Lines that are written but not recorded yet are only read on screen.
  function prepareRadio(all,context){const calls=all.filter(call=>!call.text);if(!calls.length)return;window.StarfighterScore?.voice.prepare(context,calls.map(call=>call.voice)).catch(()=>{})}
  function updateRadio(dt){
    const calls=radioCalls();
    if(!calls){if(radio.current)resetRadio();return}
    if(!radio.asked){radio.asked=true;for(const call of calls)loadRadioPortrait(call.art);prepareRadio(calls,sfx.init())}
    const talk=victoryDelay?.talk;
    if(victoryDelay&&(!talk||!talk.open||talk.done)){if(radio.current)endRadio();radio.queue.length=0;setRadioDuck(0);return}
    for(const call of calls){
      if(radio.sent.has(call.voice)||!(storyLevel?storyMoment(call):radioMoment(call)))continue;
      radio.sent.add(call.voice);
      if(call.breaksIn&&radio.current)endRadio();
      // A call still waiting from an earlier moment is out of date by now.
      radio.queue=radio.queue.filter(waiting=>waiting.on===call.on);radio.queue.push(call)
    }
    radio.gap=Math.max(0,radio.gap-dt);
    if(!radio.current&&!radio.gap&&radio.queue.length)radio.current={...radio.queue.shift(),age:0,wait:0,length:0,asked:false,playing:null,joined:radio.joins};
    radio.joins=false;
    const call=radio.current;if(!call){if(radio.duck)setRadioDuck(Math.max(0,radio.duck-dt*4));return}
    const voice=window.StarfighterScore?.voice,context=sfx.init();
    if(!call.length){
      if(context&&voice&&!voice.buffer(context,call.voice)&&!call.asked){call.asked=true;prepareRadio(calls,context)}
      // Once one voice did not come in time, the lines after it do not each wait as long again.
      const pending=!!context&&voice?.pending(context,call.voice);
      if(pending&&call.wait<(radio.late?.3:RADIO_PATIENCE)){call.wait+=dt;return}
      radio.late=pending;
      call.length=voice?.buffer(context,call.voice)?.duration||Math.max(2.4,call.line.length*.065)
    }
    // The sound card keeps the true time. A slow frame must not make a resumed call repeat itself.
    call.age=Math.max(call.age+dt,call.playing?.position?.()||0);
    const speaking=call.age<call.length;
    if(speaking&&!call.playing&&context)call.playing=voice?.play(context,sfx.master,call.voice,{into:call.age>.1?call.age:0,gain:RADIO_LEVEL})||null;
    if(!speaking)radio.spoken.add(call.voice);
    const joins=radioJoins(call);
    setRadioDuck(clamp(radio.duck+(speaking&&call.playing||joins&&call.rest<1&&radio.duck>.9?dt*6:-dt*4),0,1));
    if(call.age>=call.length+(call.rest??.5)){endRadio();if(joins){radio.gap=0;radio.joins=true}}
  }
  function prefetchStageAssets(encounter=true){
    flightSheet.preload();
    if(wave>=2&&fieldSpecialistsEnabled())specialistSheet.preload();
    if(runMode==='story'&&!bossLab&&!trainingSession)loadRadioPortrait(currentStage().speaker);
    if(storyLevel){storyLevel.art.prepare();biomes?.prepare(storyLevel.stage);for(const call of storyLevel.pack.calls)loadRadioPortrait(call.art);if(storyLevel.art===kiteArt)tetherArt?.prepare();return}
    const index=(Math.max(1,wave)-1)%stageDefs.length;preloadAssets(stageArt[index]);biomes?.prepare(stageDefs[index]);if(!encounter)return;
    if(wave>=2&&fieldSpecialistsEnabled())wakeJackalArt.preload();
    if(wave>=3&&fieldSpecialistsEnabled())preloadAssets(bellTenderArt,bellBuoyArt);
    if(wave>=5&&fieldSpecialistsEnabled())irisScarabArt.preload();
    if(wave>=7&&fieldSpecialistsEnabled())spliceMothArt.preload();
    preloadAssets(miniBossSpriteFor(index));
    const epic=runEpicEncounter&&!runEpicEncounter.used&&runEpicEncounter.wave===wave;
    preloadBossAssets(epic?(runEpicEncounter.id===0?9:8):bossTypeForWave())
  }
  function miniBossSpriteFor(type){const index=(type+miniBossDefs.length)%miniBossDefs.length,def=miniBossDefs[index];if(!miniBossSprites[index]){const sprite=loadBossAsset('assets/minibosses/'+def.file,true);sprite.followMini=true;miniBossSprites[index]=sprite}return miniBossSprites[index]}
  function bossInbetween32Asset(type,phase){
    // These generated intermediates lose or relocate their authored organs.
    // Keep coherent native poses and continuous movement instead of gray ports.
    if([5,7,8,9].includes(type))return null;
    const key=`${type}-${phase}`,file=bossInbetween32Files[type]?.[phase],dimensions=bossInbetween32Dimensions[type];if(!file||!dimensions)return null;return bossInbetween32Sprites[key]||(bossInbetween32Sprites[key]=loadBossInbetweenAsset(`assets/bosses/${file}`,dimensions[0],dimensions[1]))
  }
  function loadBossInbetweenAsset(src,targetWidth,targetHeight){
    const surface=document.createElement('canvas'),image=new Image();surface.ready=false;surface.hasAlpha=true;surface.destructionAlphaMask=true;surface.sourcePath=src;
    window.StarfighterDestruction?.preload(src);
    image.onload=()=>{surface.width=targetWidth;surface.height=targetHeight;const raster=surface.getContext('2d',{willReadFrequently:true});raster.clearRect(0,0,targetWidth,targetHeight);raster.drawImage(image,0,0,targetWidth,targetHeight);
      try{const pixels=raster.getImageData(0,0,targetWidth,targetHeight),data=pixels.data,total=targetWidth*targetHeight,background=new Uint8Array(total),queue=new Int32Array(total);let head=0,tail=0;
        const add=p=>{if(p<0||p>=total||background[p])return;const i=p*4,max=Math.max(data[i],data[i+1],data[i+2]);if(data[i+3]<24||max<24){background[p]=1;queue[tail++]=p}};
        for(let x=0;x<targetWidth;x++){add(x);add((targetHeight-1)*targetWidth+x)}for(let y=1;y<targetHeight-1;y++){add(y*targetWidth);add(y*targetWidth+targetWidth-1)}
        while(head<tail){const p=queue[head++],x=p%targetWidth;add(p-targetWidth);add(p+targetWidth);if(x>0)add(p-1);if(x<targetWidth-1)add(p+1)}
        for(let p=0,i=0;p<total;p++,i+=4)data[i+3]=background[p]||data[i+3]<24?0:255;raster.putImageData(pixels,0,0);surface.ready=true
      }catch(error){surface.ready=false;console.warn('Boss in-between alpha conversion failed:',src,error)}
    };image.onerror=()=>console.warn('Boss in-between sprite failed to load:',src);image.src=src;return surface
  }
  function boss32AnimationFromPosition(position){const raw=position,state=((Math.floor(position)%32)+32)%32,pose=state/2,nodeFrame=Math.floor(pose)%16,nextState=(state+1)%32;return{frame:nodeFrame,next:(nodeFrame+1)%16,mix:pose-nodeFrame,drawFrame:Math.floor(state/2),drawBetween:state%2===1,drawNextFrame:Math.floor(nextState/2),drawNextBetween:nextState%2===1,drawMix:0,position:raw}}
  function boss32AnimationState(e,rate){return boss32AnimationFromPosition((e.clock*rate*3)%32)}
  function boss32Body(type,phase,animation,baseAsset){const inbetween=bossInbetween32Asset(type,phase);if(!inbetween?.ready)return{asset:baseAsset,frame:animation.frame,nextAsset:baseAsset,nextFrame:animation.frame,mix:0};const asset=animation.drawBetween?inbetween:baseAsset;return{asset,frame:animation.drawFrame,nextAsset:asset,nextFrame:animation.drawFrame,mix:0}}
  function sheetCell(asset,col,row,cols,rows,x,y,w,h,alpha=1,filter='none',smooth=false){const sourceWidth=asset?.naturalWidth||asset?.width,sourceHeight=asset?.naturalHeight||asset?.height;if(!asset?.ready||!sourceWidth)return false;const sw=sourceWidth/cols,sh=sourceHeight/rows;let drawW=w,drawH=h;if(asset.followMini&&miniBoss){const motion=bossSpriteMotion(miniBoss);drawW*=motion.x;drawH*=motion.y}else if(boss&&(asset===bossSprites[boss.type]||asset.followBoss)){const motion=bossSpriteMotion(boss);drawW*=motion.x;drawH*=motion.y}ctx.save();if(asset.followMini&&miniBoss?.type===8){ctx.beginPath();ctx.rect(x-drawW/2,y-drawH/2+drawH*18/256,drawW,drawH*238/256);ctx.clip()}ctx.globalAlpha*=alpha;ctx.globalCompositeOperation=asset.hasAlpha?'source-over':'screen';ctx.filter=filter;ctx.imageSmoothingEnabled=smooth;if(smooth)ctx.imageSmoothingQuality='high';ctx.drawImage(asset,col*sw,row*sh,sw,sh,x-drawW/2,y-drawH/2,drawW,drawH);ctx.restore();return true}
  function sheetCellCrop(asset,col,row,cols,rows,x,y,w,h,cropX=.16,cropY=.44,alpha=1,filter='none'){
    if(!asset?.ready||!asset.naturalWidth)return false;
    const cellW=asset.naturalWidth/cols,cellH=asset.naturalHeight/rows,sw=cellW*cropX,sh=cellH*cropY,sx=col*cellW+(cellW-sw)/2,sy=row*cellH+(cellH-sh)/2;
    ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='screen';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(asset,sx,sy,sw,sh,x-w/2,y-h/2,w,h);ctx.restore();return true
  }
  function wrapX(x,speed,span=W+300){x=(x-scroll*speed)%span;if(x<-160)x+=span;return x}
  function atlasCell(col,row,x,y,w,h,alpha=1,filter='none',target=ctx){if(!spriteAtlas.complete||!spriteAtlas.naturalWidth)return false;const sw=spriteAtlas.naturalWidth/4,sh=spriteAtlas.naturalHeight/4;target.save();target.globalAlpha*=alpha;target.filter=filter;target.imageSmoothingEnabled=true;target.imageSmoothingQuality='medium';target.drawImage(spriteAtlas,col*sw,row*sh,sw,sh,x-w/2,y-h/2,w,h);target.restore();return true}
  function debrisAt(x,y,color,count=8,scale=1){const limit=settings.clearCombat?40:settings.reducedMotion?60:100,amount=Math.min(Math.ceil(count*(settings.clearCombat?.5:settings.reducedMotion?.7:1)),Math.max(0,limit-debris.length));for(let i=0;i<amount;i++){const a=rand(0,Math.PI*2),speed=rand(65,210)*scale,life=rand(.7,1.5);debris.push({x:x+rand(-5,5)*scale,y:y+rand(-5,5)*scale,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,rot:rand(0,7),vr:rand(-9,9),life,max:life,size:rand(3,8)*scale,color,shape:Math.floor(rand(3,7)),smoke:rand(0,.06)})}}
  function drawLegacyDepthBackground(){
    ctx.fillStyle='#02040c';ctx.fillRect(0,0,W,H);let sky=ctx.createLinearGradient(0,0,W,H);sky.addColorStop(0,'#07172d');sky.addColorStop(.48,'#100d30');sky.addColorStop(1,'#26091f');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.globalCompositeOperation='screen';let nebula=ctx.createRadialGradient(W*.63,H*.46,5,W*.63,H*.46,W*.57);nebula.addColorStop(0,'#6b2f8b66');nebula.addColorStop(.28,'#293f8a42');nebula.addColorStop(.62,'#0d6a8b20');nebula.addColorStop(1,'#00000000');ctx.fillStyle=nebula;ctx.fillRect(0,0,W,H);let haze=ctx.createRadialGradient(W*.2,H*.58,0,W*.2,H*.58,W*.35);haze.addColorStop(0,'#0eddf01d');haze.addColorStop(1,'#0000');ctx.fillStyle=haze;ctx.fillRect(0,0,W,H);ctx.restore();
    ctx.save();ctx.globalAlpha=.22;ctx.globalCompositeOperation='screen';for(let i=0;i<5;i++){const x=570+i*48;ctx.fillStyle=i%2?'#795cff10':'#4ef5ff0c';ctx.beginPath();ctx.moveTo(x-20,0);ctx.lineTo(x+170,H);ctx.lineTo(x+255,H);ctx.lineTo(x+15,0);ctx.closePath();ctx.fill()}ctx.restore();
    for(const s of stars){let x=(s.x-scroll*s.z*.33)%W;if(x<0)x+=W;const size=.6+s.z*2.1;ctx.globalAlpha=.18+s.z*.68;ctx.fillStyle=s.warm?'#ffd6a0':'#d8f7ff';ctx.fillRect(Math.round(x),Math.round(s.y),Math.max(1,Math.round(size)),Math.max(1,Math.round(size*.62)))}ctx.globalAlpha=1;
    const planetX=wrapX(680,.035,W+980),planetY=H*.33;ctx.save();let corona=ctx.createRadialGradient(planetX,planetY,54,planetX,planetY,105);corona.addColorStop(0,'#df65ff99');corona.addColorStop(.18,'#724fff48');corona.addColorStop(.58,'#253d8a19');corona.addColorStop(1,'#0000');ctx.fillStyle=corona;ctx.fillRect(planetX-120,planetY-120,240,240);ctx.fillStyle='#080817';ctx.beginPath();ctx.arc(planetX,planetY,57,0,7);ctx.fill();ctx.strokeStyle='#f39cff';ctx.globalAlpha=.65;ctx.lineWidth=2;ctx.beginPath();ctx.arc(planetX,planetY,59,0,7);ctx.stroke();ctx.restore();
    const ringX=wrapX(640,.11,W+1050);ctx.save();ctx.translate(ringX,H*.5);ctx.rotate(-.34);ctx.strokeStyle='#262448aa';ctx.lineWidth=24;ctx.beginPath();ctx.arc(0,0,185,.25,2.35);ctx.stroke();ctx.beginPath();ctx.arc(0,0,185,3.05,5.85);ctx.stroke();ctx.strokeStyle='#74518b55';ctx.lineWidth=4;for(let i=0;i<14;i++){const a=i*.44+.12;if(i===5||i===10)continue;ctx.beginPath();ctx.arc(0,0,169+i%3*9,a,a+.24);ctx.stroke()}ctx.strokeStyle='#080a18aa';ctx.lineWidth=10;for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*144,Math.sin(a)*144);ctx.lineTo(Math.cos(a)*207,Math.sin(a)*207);ctx.stroke()}ctx.restore();
    for(const rock of depthRocks){const x=wrapX(rock.x,rock.z*.62,W+320),scale=.55+rock.z;ctx.save();ctx.translate(x,rock.y);ctx.rotate(rock.rot+scroll*rock.z*.00035);ctx.globalAlpha=.22+rock.z*.48;ctx.fillStyle=rock.z>.42?'#17172b':'#171d36';ctx.strokeStyle=rock.z>.42?'#58376155':'#334d6a44';ctx.lineWidth=2;poly(0,0,rock.r*scale,rock.shape,rock.rot);ctx.fill();ctx.stroke();ctx.fillStyle='#070b16aa';ctx.beginPath();ctx.arc(-rock.r*.22,-rock.r*.15,rock.r*.18,0,7);ctx.fill();ctx.restore()}
    let lane=ctx.createLinearGradient(0,H*.18,0,H*.82);lane.addColorStop(0,'#0008');lane.addColorStop(.23,'#0000');lane.addColorStop(.76,'#0000');lane.addColorStop(1,'#0009');ctx.fillStyle=lane;ctx.fillRect(0,0,W,H);
  }
  function drawDepthBackground(){
    const stage=currentStage(),art=stageArt[(Math.max(1,wave)-1)%stageArt.length];
    // Places paint their own rock, so they never wait for the mission's picture.
    if(biomes&&stage.zones){
      biomes.far(biomeView());
      if(stageFlash>0&&!settings.reducedMotion){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=stageFlash*.22;ctx.fillStyle=stage.accent;ctx.fillRect(0,0,W,H);ctx.restore()}
      return
    }
    if(!art?.ready||!art.naturalWidth){drawLegacyDepthBackground();return}
    const sky=ctx.createLinearGradient(0,0,W,H);sky.addColorStop(0,stage.sky[0]);sky.addColorStop(.52,stage.sky[1]);sky.addColorStop(1,stage.sky[2]);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    const nw=art.naturalWidth,nh=art.naturalHeight,aspect=W/H;let sh=nh,sw=sh*aspect;if(sw>nw){sw=nw;sh=sw/aspect}const pan=settings.reducedMotion?.5:(Math.sin(scroll*.00016*stage.scroll)+1)*.5,sx=(nw-sw)*pan,sy=clamp((nh-sh)*(.48+(settings.reducedMotion?0:Math.sin(scroll*.00008)*.08)),0,nh-sh);ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=.9;ctx.drawImage(art,sx,sy,sw,sh,0,0,W,H);ctx.restore();
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.16;const wash=ctx.createLinearGradient(0,0,W,H);wash.addColorStop(0,stage.accent+'00');wash.addColorStop(.5,stage.accent+'55');wash.addColorStop(1,stage.accent2+'22');ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);ctx.restore();
    const lane=ctx.createLinearGradient(0,0,0,H);lane.addColorStop(0,'#000000a8');lane.addColorStop(.18,'#00000024');lane.addColorStop(.46,'#00000000');lane.addColorStop(.82,'#00000028');lane.addColorStop(1,'#000000b8');ctx.fillStyle=lane;ctx.fillRect(0,0,W,H);drawStageAtmosphere(stage);if(stageFlash>0&&!settings.reducedMotion){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=stageFlash*.22;ctx.fillStyle=stage.accent;ctx.fillRect(0,0,W,H);ctx.restore()}
  }
  function drawStageAtmosphere(stage){
    if(settings.reducedMotion||settings.clearCombat)return;
    ctx.save();const kind=stage.hazard;for(let i=0;i<34;i++){let x=(i*137-scroll*(.12+(i%5)*.032)*stage.scroll)%(W+90);if(x<0)x+=W+90;const y=(i*83+Math.sin(t*(.35+i%3*.12)+i)*38+H)%H,depth=.2+(i%7)/9;ctx.globalAlpha=.08+depth*.2;ctx.strokeStyle=i%2?stage.accent:stage.accent2;ctx.fillStyle=ctx.strokeStyle;if(kind==='current'){ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,1.5+(i%4),0,Math.PI*2);ctx.stroke()}else if(kind==='piston'||kind==='flare'){ctx.lineWidth=.7+i%3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-12-depth*18,y+8+depth*7);ctx.stroke()}else{ctx.fillRect(Math.round(x),Math.round(y),1+i%3,1)}}ctx.restore()
  }
  function drawStageMidground(){
    if(biomes&&currentStage().zones){biomes.middle(biomeView());return}
    if(settings.reducedMotion||settings.clearCombat)return;
    const stage=currentStage(),id=stage.id;ctx.save();ctx.globalAlpha=.052;ctx.strokeStyle=stage.accent;ctx.fillStyle=stage.silhouette;ctx.lineWidth=1;for(let i=0;i<7;i++){const x=wrapX(90+i*185,.12+(i%3)*.025,W+380),y=105+(i%4)*112,scale=.72+(i%3)*.22;ctx.save();ctx.translate(x,y);if(id===1){ctx.rotate(i*.31+t*.025);ctx.lineWidth=7;ctx.beginPath();ctx.arc(0,0,42*scale,.2,2.55);ctx.stroke();ctx.fillRect(-48,-4,27,8)}else if(id===2){ctx.fillRect(-22,-75,44,150);ctx.strokeRect(-17,-65,34,130);for(let q=-2;q<3;q++)ctx.fillRect(-28,q*23,56,5)}else if(id===3){ctx.beginPath();ctx.ellipse(0,0,32*scale,76*scale,.3,0,Math.PI*2);ctx.stroke();for(let q=-2;q<3;q++){ctx.beginPath();ctx.arc(q*13,0,22+q%2*8,3.4,6);ctx.stroke()}}else if(id===4){ctx.rotate(t*.04+i);poly(0,0,54*scale,3,Math.PI/2);ctx.fill();ctx.stroke()}else if(id===5){for(let q=0;q<7;q++){ctx.rotate(Math.PI*2/7);ctx.beginPath();ctx.ellipse(30*scale,0,31*scale,11*scale,0,0,Math.PI*2);ctx.fill();ctx.stroke()}ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.stroke()}else if(id===6){ctx.lineWidth=10;ctx.beginPath();ctx.arc(0,0,70*scale,.4,2.75);ctx.stroke();for(let q=0;q<5;q++){ctx.rotate(.5);ctx.fillRect(20,-4,52,8)}}else if(id===7){ctx.rotate(-.25);ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,52,3.35,6.05);ctx.stroke();ctx.fillRect(-4,0,8,72)}else if(id===8){ctx.rotate(i*.5);ctx.lineWidth=13;ctx.beginPath();ctx.arc(0,0,58*scale,.25,2.8);ctx.stroke();ctx.lineWidth=2;for(let q=0;q<8;q++){ctx.rotate(Math.PI/4);ctx.fillRect(48,-1,34,2)}}else if(id===9){ctx.rotate(t*.035*(i%2?1:-1));ctx.lineWidth=3+i%3*3;ctx.beginPath();ctx.arc(0,0,34+i%3*14,0,7);ctx.stroke()}else{ctx.fillRect(-13,-82,26,164);ctx.strokeRect(-19,-88,38,176);ctx.beginPath();ctx.moveTo(0,-82);ctx.lineTo(0,82);ctx.stroke()}ctx.restore()}ctx.restore()
  }
  function drawRefractionLine(beam,warning,fromMuzzle=false){
    ctx.save();ctx.translate(beam.x,beam.y);ctx.rotate(beam.angle);
    if(!fromMuzzle){
      ctx.beginPath();ctx.moveTo(-1350,0);ctx.lineTo(1350,0);ctx.strokeStyle='#030b19bc';ctx.lineWidth=warning?5:29;ctx.stroke();
      if(warning){
        ctx.lineWidth=1;ctx.strokeStyle=beam.color+'8a';
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(-1350,side*13);ctx.lineTo(1350,side*13);ctx.stroke()
        }
      }
    }
    ctx.strokeStyle=warning?beam.color:'#ffffff';ctx.shadowColor=beam.color;
    ctx.shadowBlur=warning?8:30;ctx.lineWidth=warning?2:22;
    ctx.globalAlpha=warning?(settings.reducedMotion?.82:.72+Math.sin(t*12)*.12):.86;
    ctx.setLineDash(warning?[14,12]:[]);
    ctx.beginPath();ctx.moveTo(-1350,0);ctx.lineTo(fromMuzzle?0:1350,0);ctx.stroke();
    if(!warning){ctx.strokeStyle=beam.color;ctx.lineWidth=7;ctx.stroke()}
    ctx.restore()
  }
  function drawBellBuoy(x,y,armed,alpha=1){
    if(sheetCell(bellBuoyArt,armed?1:0,0,2,1,x,y,64,64,alpha))return;
    ctx.save();ctx.translate(x,y);ctx.globalAlpha*=alpha;ctx.fillStyle='#514c50';ctx.strokeStyle='#e4b69b';ctx.lineWidth=2;
    if(armed)for(const [dx,dy] of bellBuoyTips){
      ctx.beginPath();ctx.moveTo(-dy*.28,dx*.28);ctx.lineTo(dx,dy);ctx.lineTo(dy*.28,-dx*.28);ctx.fill();ctx.stroke()
    }
    ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()
  }
  function drawDeployedBellBuoy(h){
    const armed=bellBuoyArmed(h),charging=armed&&h.phase<bellPulseStart;
    if(armed&&h.phase<bellPulseStart+bellPulseTime){
      ctx.save();ctx.translate(h.x,h.y);ctx.beginPath();
      if(charging){
        for(let i=0;i<4;i++){
          const angle=i*Math.PI/2;
          ctx.moveTo(Math.cos(angle-.09)*bellPulseReach,Math.sin(angle-.09)*bellPulseReach);
          ctx.arc(0,0,bellPulseReach,angle-.09,angle+.09)
        }
      }else ctx.arc(0,0,bellPulseRadius(h.phase),0,Math.PI*2);
      ctx.strokeStyle='#291b26';ctx.lineWidth=charging?4:6;ctx.stroke();
      ctx.strokeStyle=charging?'#ffbc86':'#ff967b';ctx.lineWidth=charging?2:3;ctx.stroke();
      ctx.restore()
    }
    drawBellBuoy(h.x,h.y,armed,clamp(h.life/bellFoldTime,0,1));
    if(charging){
      const lit=1+Math.floor(3*(h.phase-bellArmTime+1e-9)/(bellPulseStart-bellArmTime));
      ctx.save();ctx.fillStyle='#30222c';ctx.fillRect(h.x-8,h.y-4,16,6);
      for(let i=0;i<3;i++){
        ctx.fillStyle=i<lit?'#fff0b5':'#70544d';ctx.fillRect(h.x-7+5*i,h.y-3,4,3)
      }
      ctx.restore()
    }
  }
  function drawGravityWell(h){
    const r=h.r,turn=settings.reducedMotion?0:h.phase;
    if(h.x>W+r){
      // The well is already drifting in. Mark its height before the rim crosses the edge.
      const remaining=clamp((h.x-W-r)/(GRAVITY_ENTRY_OFFSET-r),0,1);
      ctx.translate(W-6,h.y);
      ctx.fillStyle='#08071bea';ctx.fillRect(-119,-14,119,28);
      ctx.textAlign='right';ctx.textBaseline='middle';ctx.font='bold 12px monospace';
      ctx.fillStyle='#fff3bc';ctx.fillText('GRAVITY WELL',-7,0);
      ctx.fillStyle='#ff9154';ctx.fillRect(-119*remaining,12,119*remaining,2);
      ctx.strokeStyle='#ffb16c';ctx.lineWidth=2.5;ctx.beginPath();
      ctx.moveTo(-103,-7);ctx.lineTo(-111,0);ctx.lineTo(-103,7);ctx.stroke();
      return
    }
    ctx.translate(h.x,h.y);
    // Show the pull boundary before it reaches the fighter. The solid orange
    // rim is still the contact hazard. No reliance on a pulse or color alone.
    ctx.save();
    const sector=Math.atan2(player.y-h.y,player.x-h.x),reach=GRAVITY_PULL_RANGE;
    ctx.rotate(sector);ctx.lineWidth=1.5;ctx.strokeStyle='#89e8ff98';
    ctx.beginPath();ctx.arc(0,0,reach,-.34,.34);ctx.stroke();
    if(Math.hypot(player.x-h.x,player.y-h.y)<reach)for(const a of [-.31,0,.31]){
      ctx.save();ctx.rotate(a);ctx.beginPath();
      ctx.moveTo(reach+4,-4);ctx.lineTo(reach-3,0);ctx.lineTo(reach+4,4);
      ctx.lineWidth=4;ctx.strokeStyle='#050d21';ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle='#a7faff';ctx.stroke();ctx.restore()
    }
    ctx.restore();
    const glow=ctx.createRadialGradient(0,0,r,0,0,r*2.7);
    glow.addColorStop(0,'#ff814adc');glow.addColorStop(.26,'#ec466c68');
    glow.addColorStop(.64,'#8e49e933');glow.addColorStop(1,'#5029bf00');
    ctx.fillStyle=glow;ctx.fillRect(-3*r,-3*r,6*r,6*r);
    // A single inclined disk behind the horizon keeps the collision edge circular.
    ctx.save();ctx.rotate(-.24);
    ctx.beginPath();ctx.ellipse(0,0,r*2.12,r*.32,0,0,Math.PI*2);
    ctx.lineWidth=6;ctx.strokeStyle='#190927';ctx.stroke();
    ctx.lineWidth=3.5;ctx.strokeStyle='#ff7746';ctx.stroke();
    ctx.lineWidth=1.5;ctx.strokeStyle='#ffedb0';ctx.stroke();
    if(!settings.clearCombat){
      for(let i=0;i<8;i++){
        const a=turn*(i%2?1.45:1)+i*2.4;
        ctx.beginPath();ctx.ellipse(0,0,r*(1.6+i*.11),r*(.18+i*.04),0,a,a+.9);
        ctx.strokeStyle=i%2?'#ffe29fc0':'#ff7f6fb0';ctx.stroke()
      }
    }
    ctx.restore();
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
    ctx.fillStyle='#03010b';ctx.fill();ctx.lineWidth=8;ctx.strokeStyle='#290c22';ctx.stroke();
    ctx.lineWidth=5;ctx.strokeStyle='#ff672f';ctx.stroke();
    ctx.lineWidth=2.5;ctx.strokeStyle='#fff8c8';ctx.stroke();
    // Show the direction of the actual pull in the space between the ship and rim.
    const distance=Math.hypot(player.x-h.x,player.y-h.y);
    if(distance<GRAVITY_PULL_RANGE&&distance>r+player.r+34){
      ctx.rotate(Math.atan2(player.y-h.y,player.x-h.x));
      const travel=Math.min(110,distance-r-player.r-26);
      for(let i=0;i<2;i++){
        const f=settings.reducedMotion?.25+i*.5:(turn*1.2+i*.5)%1;
        const x=r+10+travel*(1-f);
        ctx.beginPath();ctx.moveTo(x+5,-5);ctx.lineTo(x,0);ctx.lineTo(x+5,5);
        ctx.lineWidth=5;ctx.strokeStyle='#10091d';ctx.stroke();
        ctx.lineWidth=2.5;ctx.strokeStyle='#a4faff';ctx.stroke()
      }
    }
  }
  function drawSalvage(h){
    const r=h.r;
    ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.rot);
    const steel=ctx.createLinearGradient(0,-r,0,r);
    steel.addColorStop(0,'#afc3d2');steel.addColorStop(.28,'#566079');steel.addColorStop(.56,'#293144');steel.addColorStop(1,'#0c1120');
    ctx.lineJoin='round';ctx.lineWidth=2;ctx.strokeStyle='#080c16';ctx.fillStyle=steel;
    if(h.mine){
      for(let i=0;i<8;i++){
        ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(-r*.2,-r*.5);ctx.lineTo(0,-r);ctx.lineTo(r*.2,-r*.5);
        ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=h.color;ctx.fillRect(-1,-r*.95,2,r*.22);ctx.fillStyle=steel
      }
      ctx.beginPath();ctx.arc(0,0,r*.68,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(0,0,r*.51,0,Math.PI*2);ctx.fillStyle='#081120';ctx.fill();ctx.strokeStyle=h.color;ctx.lineWidth=1.4;ctx.stroke();
      const pulse=settings.reducedMotion?.33:.33+.06*Math.cos(5*h.phase);
      ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:9;ctx.fillStyle=h.color;
      ctx.beginPath();ctx.arc(0,0,r*pulse,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-1,-1,r*.13,0,Math.PI*2);ctx.fill()
    }else{
      // Broken plating, dark undercut, lit facets and a torn service stripe.
      const corners=6+Math.floor(r)%3;
      ctx.beginPath();
      for(let i=0;i<corners;i++){
        const a=i*2*Math.PI/corners,len=r*(.91+.09*Math.sin(i*17+r));
        ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len)
      }
      ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle=h.color;ctx.lineWidth=1.3;ctx.stroke();ctx.clip();
      ctx.fillStyle='#0b1421';ctx.fillRect(-r,-r*.24,r*2,r*.5);ctx.fillRect(.22*r,-r,.12*r,2*r);
      ctx.fillStyle='#899caf';ctx.fillRect(-r,r*.26,1.15*r,1);
      ctx.fillStyle=h.color;for(let j=-2;j<=0;j++)ctx.fillRect(j*r*.27,-r*.12,r*.13,r*.22);
      ctx.fillStyle='#e3c08d';ctx.fillRect(r*.39,-r*.72,r*.12,r*.56);
      ctx.strokeStyle='#131b28';ctx.beginPath();ctx.moveTo(-r*.75,r);ctx.lineTo(0,r*.5);ctx.lineTo(-r*.16,r*.23);ctx.stroke()
    }
    ctx.restore()
  }
  function drawGateArm(h,length){
    const r=h.width*.55,color=h.color,variant=h.variant,phase=settings.reducedMotion?0:h.phase;
    const gradient=ctx.createLinearGradient(-r,0,r,0);
    const solar=variant==='flare',organic=variant==='organic',vine=variant==='vine';
    const tint=solar?'#fd822e':organic?'#724049':vine?'#537354':variant==='emp'?'#527ca0':'#72667a';
    gradient.addColorStop(0,'#111420');gradient.addColorStop(.09,tint);gradient.addColorStop(.19,'#242334');
    gradient.addColorStop(.43,tint);gradient.addColorStop(.66,'#1c1f30');gradient.addColorStop(.92,'#090d18');gradient.addColorStop(1,tint);
    ctx.fillStyle=gradient;ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.lineJoin='round';
    if(organic||vine){
      if(organic){
        ctx.fillStyle=gradient;ctx.fillRect(-r*.82,8,1.64*r,length);
        for(let y=5;y<length+30;y+=26){
          for(const side of [-1,1]){
            ctx.save();ctx.translate(0,y);ctx.scale(side,1);
            ctx.fillStyle=gradient;ctx.strokeStyle='#a46563';ctx.lineWidth=1.3;
            ctx.beginPath();ctx.moveTo(0,4);ctx.quadraticCurveTo(r*.52,15,r*.94,3);
            ctx.quadraticCurveTo(r*1.08,27,0,32);ctx.closePath();ctx.fill();ctx.stroke();
            ctx.strokeStyle='#490d18';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(3,17);ctx.lineTo(r*.76,12);ctx.stroke();
            ctx.strokeStyle='#d7695a';ctx.lineWidth=1;ctx.stroke();ctx.restore()
          }
        }
        ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(0,13);
        for(let y=13;y<length+16;y+=7)ctx.lineTo(Math.sin(y*.081+phase)*4,y);
        ctx.stroke();
        ctx.fillStyle='#300c1e';ctx.beginPath();ctx.ellipse(0,21,r,19,0,0,Math.PI*2);ctx.fill();
        for(let i=-2;i<=2;i++){
          const x=i*r*.37;ctx.fillStyle=i%2?'#c99472':'#ffddad';
          ctx.beginPath();ctx.moveTo(x-5,16);ctx.quadraticCurveTo(x-5,6,x,i%2?4:0);
          ctx.quadraticCurveTo(x+3,7,x+5,15);ctx.closePath();ctx.fill()
        }
        ctx.strokeStyle='#ef7864';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,16,r*.9,9,0,0,Math.PI);ctx.stroke();
        ctx.fillStyle='#bafe96';ctx.beginPath();ctx.ellipse(0,30,4,3,0,0,Math.PI*2);ctx.fill()
      }else{
        ctx.fillStyle=gradient;ctx.fillRect(-r*.4,5,r*.8,length);
        for(let i=0,y=5;y<length+38;i++,y+=19){
          const side=i%2?1:-1;
          ctx.save();ctx.translate(0,y);ctx.scale(side,1);
          ctx.strokeStyle='#cd9145';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(1,36);
          ctx.bezierCurveTo(4,12,r*.87,18,r,0);ctx.quadraticCurveTo(r,29,1,36);ctx.closePath();
          ctx.fillStyle=gradient;ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(2,31);ctx.lineTo(r*.6,18);
          ctx.strokeStyle='#ffe7a6';ctx.stroke();ctx.restore()
        }
        for(const side of [-1,1]){
          ctx.strokeStyle=side>0?'#4fd798':'#d4af65';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,18);
          for(let y=18;y<length+12;y+=5)ctx.lineTo(side*Math.sin(y*.08+phase*.45)*5,y);
          ctx.stroke()
        }
        ctx.fillStyle=gradient;ctx.strokeStyle=color;ctx.beginPath();ctx.ellipse(0,16,17,15,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.arc(0,16,7,0,Math.PI*2);ctx.fillStyle='#193a30';ctx.fill();ctx.stroke();
        ctx.fillStyle='#fff8b8';ctx.fillRect(-2,11,4,10)
      }
    }else if(variant==='cavern'){
      const rock=biomes?.pillar(currentStage(),stageZone()),dark=biomes?.darkness(biomeView(),h.x)||0;
      if(rock){
        const seen=biomes.lit(headlightBeam(),h.x,h.gapY)*.8;
        ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(rock.stone,-54,-3,108,450);
        ctx.globalAlpha*=.86*dark*(1-seen);ctx.drawImage(rock.shadow,-54,-3,108,450);ctx.restore()
      }else ctx.fillRect(-r,0,2*r,length);
      // Living crystal at the tip shows the true edge with the lamps off.
      for(let i=-2;i<=2;i++){
        const x=i*r*.42,tall=11+7*Math.abs(Math.sin(i*2.7+h.lane)),lean=i*2.5;
        ctx.fillStyle=i%2?color:'#eaffff';ctx.shadowColor=color;ctx.shadowBlur=settings.clearCombat?0:10;
        ctx.beginPath();ctx.moveTo(x-4,tall+4);ctx.lineTo(x+lean*.2-1.5,1);ctx.lineTo(x+4,tall+3);ctx.closePath();ctx.fill()
      }
      ctx.shadowBlur=0
    }else if(solar){
      const core=ctx.createLinearGradient(-r,0,r,0);
      for(const [at,c] of [[0,'#ff5615'],[.13,'#ffcf4a'],[.19,'#fffad2'],[.26,'#ff9026'],[.49,'#761b12'],[.73,'#b22e10'],[1,'#ff6919']])core.addColorStop(at,c);
      ctx.shadowBlur=settings.clearCombat?0:15;ctx.shadowColor='#f65f12';
      ctx.fillStyle=core;ctx.fillRect(-r,0,r*2,length);ctx.shadowBlur=0;
      ctx.strokeStyle='#ffb553af';ctx.lineWidth=1.3;
      for(let y=12;y<length;y+=47){
        const off=Math.sin(phase*2+y)*7;
        ctx.beginPath();ctx.moveTo(-r+2,y);ctx.bezierCurveTo(-r-12,y+8,-r-15+off,y+20,-r,y+36);ctx.stroke()
      }
      for(let i=0;i<5;i++){
        ctx.strokeStyle=i%2?'#ffdd8090':'#fff9b18f';ctx.lineWidth=1.3+i%3;ctx.beginPath();
        for(let y=0;y<length+8;y+=6)ctx.lineTo((i-2)*r*.37+5*Math.sin(y*.063+phase*3+i)+1.8*Math.sin(y*.17-i),y);
        ctx.stroke()
      }
    }else{
      const relay=variant==='emp',collapse=variant==='collapse';
      ctx.fillRect(-r,0,2*r,length);
      ctx.fillStyle='#080e1c';ctx.fillRect(-r*.53,7,r*1.06,length);
      for(let y=14;y<length+38;y+=36){
        ctx.fillStyle=gradient;ctx.fillRect(-r*.91,y,1.82*r,30);ctx.fillStyle='#070d17';ctx.fillRect(-r*.56,y+4,r*1.12,20);
        if(relay||collapse){
          ctx.fillStyle=color;ctx.fillRect(-r*.47,y+9,r*.94,2);ctx.fillStyle=collapse?'#ff489d':'#7557cc';ctx.fillRect(-r*.3,y+15,r*.6,4);
          ctx.fillStyle='#cbebfb';ctx.fillRect(-r*.87,y,2,27)
        }else{
          ctx.fillStyle='#efae43';ctx.beginPath();ctx.moveTo(-r*.5,y+20);ctx.lineTo(0,y+6);ctx.lineTo(r*.5,y+20);
          ctx.lineTo(r*.5,y+25);ctx.lineTo(0,y+12);ctx.lineTo(-r*.5,y+25);ctx.closePath();ctx.fill()
        }
        ctx.fillStyle='#c4d4de';ctx.fillRect(r*.72,y+3,2,2);ctx.fillRect(-r*.78,y+3,2,2)
      }
      if(relay||collapse){
        ctx.strokeStyle=collapse?'#ff71bd':'#8bfaff';ctx.lineWidth=2;ctx.beginPath();
        for(let y=0;y<length+6;y+=6)ctx.lineTo(-r*.73+Math.sin(Math.floor(phase*9)+y*27)*4,y);
        ctx.stroke()
      }
      ctx.fillStyle=gradient;ctx.fillRect(-r,0,2*r,13);ctx.fillStyle='#060d1a';ctx.fillRect(-r,11,2*r,3);
      if(collapse){
        for(let y=23;y<length;y+=75){
          ctx.fillStyle='#101229';ctx.strokeStyle='#ea8ad1';ctx.beginPath();ctx.moveTo(0,y-19);ctx.lineTo(r,y);
          ctx.lineTo(0,y+19);ctx.lineTo(-r,y);ctx.closePath();ctx.fill();ctx.stroke();
          ctx.fillStyle='#ff629c';ctx.beginPath();ctx.ellipse(0,y,7,11,0,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='#fff';ctx.fillRect(-2,y-7,4,14)
        }
      }
    }
    // The lip exactly matches the collision boundary. Teeth stay on the solid side.
    ctx.strokeStyle='#070b16';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(r,0);ctx.stroke();
    ctx.lineWidth=2.2;ctx.strokeStyle=color;ctx.stroke();
    if(variant!=='cavern'){ctx.lineWidth=1.6;ctx.strokeStyle=solar?'#fff8bb':color;ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(-r,length);ctx.stroke()}
    ctx.fillStyle='#f5ffff';ctx.fillRect(-r,0,7,2);ctx.fillRect(r-7,0,7,2)
  }
  function drawPassage(h){
    const top=h.gapY-h.gap/2,bottom=h.gapY+h.gap/2;
    if(h.variant==='leg')drawHarvesterLeg(h,false);
    else if(h.x-h.width*.55<W){
      ctx.save();ctx.globalAlpha=h.warn>0?.68:1;
      ctx.save();ctx.translate(h.x,top);ctx.scale(1,-1);drawGateArm(h,top);ctx.restore();
      ctx.translate(h.x,bottom);drawGateArm(h,H-bottom);ctx.restore()
    }
    if(h.x>player.x-h.width){
      const x=Math.min(W-16,h.x);
      ctx.save();ctx.lineJoin='round';
      for(const side of [-1,1]){
        const y=h.gapY+side*(h.gap/2-10);
        ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x,y-side*5);ctx.lineTo(x+8,y);
        ctx.lineWidth=4.5;ctx.strokeStyle='#061523';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#83ffde';ctx.stroke()
      }
      ctx.restore()
    }
  }
  function drawFallingRock(h){
    const ice=h.variant==='icicle',crystal=h.variant==='crystal'||ice,pulse=settings.reducedMotion?.75:.6+.4*Math.sin(h.phase*13);
    ctx.save();
    if(h.warn>0){
      // The column it will use, brightest where it hangs.
      const near=clamp(1-h.warn/.95,0,1),shade=ctx.createLinearGradient(0,0,0,H);
      shade.addColorStop(0,h.color);shade.addColorStop(1,h.color+'00');
      // Bright places need a dark slot behind the glow or the paint swallows it.
      const lit=1-(biomes?.darkness(biomeView(),h.x)||0);
      if(lit>.4){ctx.globalAlpha=.5*lit;ctx.fillStyle='#04031a';ctx.fillRect(h.x-h.r-3,0,h.r*2+6,H)}
      ctx.globalAlpha=(.12+.2*near+.2*lit)*pulse;ctx.fillStyle=shade;ctx.fillRect(h.x-h.r,0,h.r*2,H);
      ctx.globalAlpha=.55+.45*near*pulse;ctx.strokeStyle=lit>.4?'#ffffff':h.color;ctx.lineWidth=2.4;
      for(let i=0;i<3;i++){const y=44+i*11;ctx.beginPath();ctx.moveTo(h.x-7,y);ctx.lineTo(h.x,y+6);ctx.lineTo(h.x+7,y);ctx.stroke()}
      if(!settings.reducedMotion)ctx.translate(Math.sin(h.phase*61)*1.5*near,0)
    }
    ctx.globalAlpha=1;ctx.translate(h.x,h.y);
    if(crystal){
      const long=h.r*2.5,w=h.r*.74;
      if(h.warn<=0&&!settings.reducedMotion){
        const trail=ctx.createLinearGradient(0,-long*3.4,0,0);trail.addColorStop(0,'#ffe3ff00');trail.addColorStop(1,'#ffe3ffb8');
        ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(-w*.6,0);ctx.lineTo(0,-long*3.4);ctx.lineTo(w*.6,0);ctx.closePath();ctx.fill()
      }
      ctx.strokeStyle='#0b0424';ctx.lineWidth=6;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(0,long*.62);ctx.lineTo(-w,-long*.1);ctx.lineTo(-w*.5,-long*.5);ctx.lineTo(w*.6,-long*.46);ctx.lineTo(w,-long*.05);ctx.closePath();ctx.stroke();
      ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:14;
      ctx.fillStyle=ice?'#3f7fa8':'#5a35a8';ctx.beginPath();ctx.moveTo(0,long*.62);ctx.lineTo(-w,-long*.1);ctx.lineTo(-w*.5,-long*.5);ctx.lineTo(w*.6,-long*.46);ctx.lineTo(w,-long*.05);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle=h.color;ctx.beginPath();ctx.moveTo(0,long*.62);ctx.lineTo(-w,-long*.1);ctx.lineTo(-w*.5,-long*.5);ctx.lineTo(-w*.1,-long*.12);ctx.closePath();ctx.fill();
      ctx.fillStyle=ice?'#ffffff':'#f4e6ff';ctx.beginPath();ctx.moveTo(0,long*.62);ctx.lineTo(-w*.1,-long*.12);ctx.lineTo(w*.22,-long*.16);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,long*.62);ctx.lineTo(-w,-long*.1);ctx.lineTo(-w*.5,-long*.5);ctx.lineTo(w*.6,-long*.46);ctx.lineTo(w,-long*.05);ctx.closePath();ctx.stroke()
    }else if(h.variant==='plate')drawHullPlate(h);
    else if(h.variant==='key')drawSeedKey(h);
    else if(h.variant==='pane'){ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:10;drawPane(0,0,h.r*.7,h.r*1.5,h.rot,true)}
    else if(h.variant==='cinder')drawSlag(h);
    else{
      const stone=biomes?.boulder?.(currentStage(),stageZone(),h.art);ctx.rotate(h.rot);
      if(stone){const s=h.r*2.5;ctx.imageSmoothingEnabled=false;ctx.drawImage(stone,-s/2,-s/2,s,s)}
      else{ctx.fillStyle='#6d625c';ctx.beginPath();ctx.arc(0,0,h.r,0,Math.PI*2);ctx.fill()}
    }
    ctx.restore()
  }
  // A seed with one long wing, spinning as it comes down.
  function drawSeedKey(h){
    const turn=settings.reducedMotion||h.warn>0?.8:Math.cos(h.phase*13),r=h.r;ctx.rotate(settings.reducedMotion?.2:.3*Math.sin(h.phase*2.7));
    ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(0,2);ctx.quadraticCurveTo(r*.5*turn,-r*1.5,r*2.1*turn,-r*1.25);ctx.quadraticCurveTo(r*2*turn,-r*.1,0,r*.42);ctx.closePath();
    ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:9;ctx.fillStyle='#c79a3e';ctx.strokeStyle='#1b1206';ctx.lineWidth=4;ctx.stroke();ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#fff0bc';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(r*.7*turn,-r*.9,r*1.8*turn,-r*1.02);ctx.stroke();
    ctx.fillStyle='#7a4a1a';ctx.strokeStyle='#1b1206';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,r*.42,r*.62,r*.72,0,0,Math.PI*2);ctx.stroke();ctx.fill();ctx.strokeStyle='#ffe08a';ctx.lineWidth=1.4;ctx.stroke();ctx.fillStyle='#fff3cc';ctx.fillRect(-r*.3,r*.05,r*.2,r*.44)
  }
  // Half-cooled slag: a black crust over something still burning.
  function drawSlag(h){
    const r=h.r,shape=[[-.95,-.3],[-.5,-.86],[.2,-.96],[.86,-.52],[1,.18],[.6,.8],[-.1,.98],[-.8,.62]];
    if(h.warn<=0&&!settings.reducedMotion){
      const trail=ctx.createLinearGradient(0,-r*4,0,0);trail.addColorStop(0,'#ff5a1a00');trail.addColorStop(1,'#ffb648bb');
      ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(-r*.8,0);ctx.lineTo(0,-r*4);ctx.lineTo(r*.8,0);ctx.closePath();ctx.fill()
    }
    ctx.rotate(h.rot);ctx.lineJoin='round';const path=k=>{ctx.beginPath();for(const [x,y] of shape)ctx.lineTo(x*r*k,y*r*k);ctx.closePath()};
    ctx.shadowColor='#ff6a1e';ctx.shadowBlur=settings.clearCombat?0:16;ctx.fillStyle='#ff8420';path(1.04);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='#2a0e0b';for(const [x,y,k] of [[-.42,-.34,.42],[.36,-.42,.4],[.46,.32,.38],[-.3,.42,.4]]){ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+x*3;ctx.lineTo((x+Math.cos(a)*k*(i%2?1:.82))*r,(y+Math.sin(a)*k*(i%2?.86:1))*r)}ctx.closePath();ctx.fill()}
    ctx.strokeStyle='#ffe08a';ctx.lineWidth=1.8;path(1);ctx.stroke()
  }
  // An iron bucket of molten glass on a one-way rail.
  function drawRunaway(h){
    const top=h.y-h.r-9,near=clamp(1-h.warn/1.3,0,1),pulse=settings.reducedMotion?.8:.6+.4*Math.sin(h.phase*13);
    ctx.save();
    if(h.warn>0){
      ctx.globalAlpha=.42;ctx.fillStyle='#0a0305';ctx.fillRect(0,h.y-h.r-3,W,h.r*2+6);
      const band=ctx.createLinearGradient(0,0,W,0);band.addColorStop(0,h.color+'00');band.addColorStop(1,h.color);ctx.globalAlpha=(.16+.26*near)*pulse;ctx.fillStyle=band;ctx.fillRect(0,h.y-h.r,W,h.r*2);
      ctx.globalAlpha=.6+.4*near*pulse;ctx.strokeStyle='#fff2cc';ctx.lineWidth=2;ctx.setLineDash([12,9]);ctx.lineDashOffset=settings.reducedMotion?0:-h.phase*90;
      ctx.beginPath();ctx.moveTo(0,h.y-h.r);ctx.lineTo(W,h.y-h.r);ctx.moveTo(0,h.y+h.r);ctx.lineTo(W,h.y+h.r);ctx.stroke();ctx.setLineDash([]);
      ctx.lineWidth=3;ctx.lineJoin='round';for(let i=0;i<3;i++){const x=W-26-i*17;ctx.beginPath();ctx.moveTo(x,h.y-9);ctx.lineTo(x-9,h.y);ctx.lineTo(x,h.y+9);ctx.stroke()}
    }else{
      ctx.globalAlpha=.8;ctx.fillStyle='#12090a';ctx.fillRect(0,top-3,W,6);ctx.fillStyle='#d98a4a';ctx.fillRect(0,top-3,W,1.6);ctx.globalAlpha=1;ctx.translate(h.x,h.y);
      const r=h.r,wash=ctx.createLinearGradient(0,0,r*5,0);wash.addColorStop(0,'#ffb648aa');wash.addColorStop(1,'#ff5a1a00');ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(0,-r*.75);ctx.lineTo(r*5,-r*.3);ctx.lineTo(0,r*.3);ctx.closePath();ctx.fill();
      ctx.fillStyle='#0d0708';ctx.fillRect(-r*.7,-r-16,r*1.4,9);ctx.fillStyle='#8d6a55';for(const x of [-.45,.45]){ctx.beginPath();ctx.arc(x*r,-r-11,5,0,Math.PI*2);ctx.fill()}
      ctx.strokeStyle='#6a4f42';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-r*.86,-r*.5);ctx.lineTo(-r*.4,-r-8);ctx.moveTo(r*.86,-r*.5);ctx.lineTo(r*.4,-r-8);ctx.stroke();
      const pot=()=>{ctx.beginPath();ctx.moveTo(-r*1.02,-r*.62);ctx.lineTo(r*1.02,-r*.62);ctx.lineTo(r*.78,r*.7);ctx.quadraticCurveTo(0,r*1.18,-r*.78,r*.7);ctx.closePath()};
      const iron=ctx.createLinearGradient(-r,0,r,0);iron.addColorStop(0,'#c9824a');iron.addColorStop(.25,'#6b4436');iron.addColorStop(.7,'#30201d');iron.addColorStop(1,'#150c0c');
      ctx.strokeStyle='#070304';ctx.lineWidth=5;ctx.lineJoin='round';pot();ctx.stroke();ctx.fillStyle=iron;pot();ctx.fill();
      ctx.fillStyle='#170d0d';ctx.fillRect(-r*.98,-r*.2,r*1.94,3);ctx.fillRect(-r*.86,r*.34,r*1.72,3);
      ctx.shadowColor='#ff8420';ctx.shadowBlur=settings.clearCombat?0:18;ctx.fillStyle='#ff8420';ctx.beginPath();ctx.ellipse(0,-r*.62,r*1.02,r*.3,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fff0b8';ctx.beginPath();ctx.ellipse(-r*.1,-r*.64,r*.7,r*.17,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#ffd9a0';ctx.lineWidth=1.6;pot();ctx.stroke()
    }
    ctx.restore()
  }
  // Torn armor with its paint still on. The bright edge is where it broke away.
  function drawHullPlate(h){
    const r=h.r,shape=[[-1.25,-.52],[-.5,-.78],[.34,-.6],[1.2,-.7],[1.02,.1],[1.28,.56],[.3,.74],[-.44,.5],[-1.12,.68],[-.94,.06]];
    if(h.water&&h.warn<=0&&!settings.reducedMotion){
      ctx.save();ctx.strokeStyle='#d8fbff';ctx.lineWidth=1.4;
      for(let i=0;i<9;i++){const u=(h.phase*.9+i/9)%1;ctx.globalAlpha=.75*(1-u);ctx.beginPath();ctx.arc(Math.sin(i*2.3+h.phase*3)*r*(.5+u*.5),-r*(.5+u*3.6),1.6+(i%3)*1.2,0,Math.PI*2);ctx.stroke()}ctx.restore()
    }else if(h.warn<=0&&!settings.reducedMotion){
      ctx.save();const trail=ctx.createLinearGradient(0,-r*3.6,0,0);trail.addColorStop(0,'#ff9a4a00');trail.addColorStop(1,'#ffb86999');
      ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(-r*.8,0);ctx.lineTo(0,-r*3.6);ctx.lineTo(r*.8,0);ctx.closePath();ctx.fill();ctx.restore()
    }
    ctx.rotate(h.rot);const path=()=>{ctx.beginPath();for(const [x,y] of shape)ctx.lineTo(x*r,y*r);ctx.closePath()};
    ctx.lineJoin='round';ctx.strokeStyle='#04060f';ctx.lineWidth=5;path();ctx.stroke();
    const steel=ctx.createLinearGradient(0,-r*.8,0,r*.8);steel.addColorStop(0,'#c3d2e8');steel.addColorStop(.3,'#6d7d9c');steel.addColorStop(.62,'#39455f');steel.addColorStop(1,'#1a2136');
    ctx.fillStyle=steel;path();ctx.fill();ctx.save();path();ctx.clip();
    ctx.fillStyle='#141b2e';ctx.fillRect(-r*.42,-r,1.6,r*2);ctx.fillRect(r*.5,-r,1.6,r*2);ctx.fillRect(-r*1.3,-r*.06,r*2.6,1.4);
    ctx.fillStyle='#e2e9f6';ctx.fillRect(-r*.3,-r*.34,r*.66,r*.16);ctx.fillStyle='#d9563c';ctx.fillRect(-r*1.3,r*.2,r*2.6,r*.16);
    ctx.fillStyle='#0c1222';for(const x of [-.98,-.6,.16,.8])ctx.fillRect(x*r,-r*.46,2,2);ctx.restore();
    ctx.strokeStyle=h.color;ctx.lineWidth=1.7;path();ctx.stroke()
  }
  // Burning fuel, loose current and living root all use the spear's exact reach.
  function drawWallReach(h){
    const long=h.reach*h.grow,w=h.width/2,quick=settings.reducedMotion?0:Math.floor(h.phase*18),noise=(i,k)=>{const n=Math.sin((i+1)*12.9898+(quick+h.seed)*k*4.1414)*43758.5453;return n-Math.floor(n)};
    if(long<4)return;
    const at=u=>h.lean*h.grow*u,glow=settings.clearCombat?0:16;ctx.lineJoin=ctx.lineCap='round';
    if(h.variant==='flare'){
      const tongue=(scale,reach,colors)=>{
        const g=ctx.createLinearGradient(0,0,0,long*reach);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-w*.55*scale,0);
        for(let i=1;i<=7;i++){const u=i/8;ctx.lineTo(at(u*reach)-w*scale*(.55+.5*Math.sin(u*2.6))*(1-u*.55)-(noise(i,1)-.5)*7*scale,long*reach*u)}
        ctx.lineTo(at(reach),long*reach);
        for(let i=7;i>0;i--){const u=i/8;ctx.lineTo(at(u*reach)+w*scale*(.55+.5*Math.sin(u*2.6))*(1-u*.55)+(noise(i,2)-.5)*7*scale,long*reach*u)}
        ctx.lineTo(w*.55*scale,0);ctx.closePath();ctx.fill()
      };
      ctx.shadowColor='#ff6a1e';ctx.shadowBlur=glow;tongue(1.05,1,['#ff7a22','#ff5a1a','#d92f12']);ctx.shadowBlur=0;tongue(.72,.86,['#ffd06a','#ff9a30','#ff6a1c']);tongue(.36,.62,['#ffffff','#fff0b8','#ffca5c']);
      ctx.fillStyle='#1b2136';ctx.fillRect(-w*.8,-2,w*1.6,12);ctx.fillStyle='#8f9dbd';ctx.fillRect(-w*.8,8,w*1.6,2.4)
    }else if(h.variant==='pour'||h.variant==='geyser'){
      // Molten glass: it falls as a rope and rises as a fountain, in the same lane.
      const up=h.variant==='geyser',wob=(u,k)=>settings.reducedMotion?0:Math.sin(u*9-h.phase*(up?-9:11)+k+h.seed)*2.4;
      const rope=(scale,reach,color)=>{
        ctx.fillStyle=color;ctx.beginPath();const thick=u=>w*scale*(up?1-.4*u:.92-.2*u+.12*Math.sin(u*Math.PI));
        for(let i=0;i<=12;i++){const u=i/12;ctx.lineTo(at(u*reach)-thick(u)-wob(u,0),(long-w*.6)*reach*u)}
        const end=(long-w*.6)*reach,x=at(reach),wide=thick(1);ctx.quadraticCurveTo(x-wide,end+w*.8*reach,x,end+w*.6*reach);ctx.quadraticCurveTo(x+wide,end+w*.8*reach,x+wide,end);
        for(let i=12;i>=0;i--){const u=i/12;ctx.lineTo(at(u*reach)+thick(u)+wob(u,2),(long-w*.6)*reach*u)}ctx.closePath();ctx.fill()
      };
      ctx.shadowColor='#ff6a1e';ctx.shadowBlur=glow;rope(1.02,1,'#d93a0c');ctx.shadowBlur=0;rope(.84,.99,'#ff7a1c');rope(.56,.95,'#ffb93c');rope(.24,.88,'#fff3c0');
      if(!settings.reducedMotion){ctx.fillStyle='#ffd06a';for(let i=0;i<(up?7:4);i++){const u=(h.phase*(.9+(i*.37)%.5)+i*.29)%1,side=i%2?1:-1;ctx.beginPath();ctx.arc(at(1)+side*(8+u*20),up?long-10-34*Math.sin(u*Math.PI)*(1-u*.4):long-6+u*8,2.6-u*1.4,0,Math.PI*2);ctx.fill()}}
      if(!up){ctx.fillStyle='#120809';ctx.fillRect(-w*1.15,-2,w*2.3,15);ctx.fillStyle='#b9713e';ctx.fillRect(-w*1.15,11,w*2.3,2.4)}
    }else if(h.variant==='smoker'){
      // Scalding water, black with minerals. The hot heart shows the lane it burns.
      const age=settings.reducedMotion?0:h.phase*1.9,puffs=14,puff=(scale,color,alpha,turn)=>{
        ctx.fillStyle=color;
        for(let i=0;i<puffs;i++){
          const u=(i/puffs+age/puffs)%1,size=w*scale*(.5+.7*Math.sin(Math.min(1,u*1.1)*Math.PI*.72)),side=Math.sin(i*2.4+turn+age*.5)*w*.24;
          ctx.globalAlpha=alpha*(1-u*u*.5);ctx.beginPath();ctx.arc(at(u)+side,Math.min(long-size*.5,long*u),size,0,Math.PI*2);ctx.fill()
        }
      };
      ctx.shadowColor='#ff8a3a';ctx.shadowBlur=glow;puff(1.04,'#9a6a4e',.5,0);ctx.shadowBlur=0;puff(.92,'#121019',.96,.4);puff(.56,'#322830',.85,1.7);
      ctx.globalAlpha=1;const heart=ctx.createLinearGradient(0,0,0,long*.46);heart.addColorStop(0,'#fff0c4');heart.addColorStop(.35,'#ff9e3c');heart.addColorStop(1,'#ff5a1a00');ctx.fillStyle=heart;ctx.beginPath();ctx.moveTo(-w*.5,0);ctx.lineTo(at(.46),long*.48);ctx.lineTo(w*.5,0);ctx.closePath();ctx.fill();
      ctx.globalAlpha=.85;ctx.strokeStyle='#ffc48a';ctx.lineWidth=1.8;ctx.beginPath();for(let i=0;i<=10;i++){const u=i/10;ctx.lineTo(at(u)-w*(.72+.24*Math.sin(u*2.7))-noise(i,3)*2,long*u*.97)}for(let i=10;i>=0;i--){const u=i/10;ctx.lineTo(at(u)+w*(.72+.24*Math.sin(u*2.7))+noise(i,4)*2,long*u*.97)}ctx.stroke();ctx.globalAlpha=1
    }else if(h.variant==='steam'){
      // Puffs roll outward and thin at the tip, exactly as wide as the jet that burns.
      const age=settings.reducedMotion?0:h.phase*2.1,puffs=13,puff=(k,scale,color,alpha)=>{
        ctx.fillStyle=color;
        for(let i=0;i<puffs;i++){
          const u=(i/puffs+age/puffs)%1,size=w*scale*(.42+.78*Math.sin(Math.min(1,u*1.12)*Math.PI*.7))*(1-u*u*.4),side=Math.sin(i*2.4+k*1.7+age*.6)*w*.26*(1-u*.4);
          ctx.globalAlpha=alpha*(1-u*u*.62);ctx.beginPath();ctx.arc(at(u)+side,Math.min(long-size*.5,long*u),size,0,Math.PI*2);ctx.fill()
        }
      };
      ctx.shadowColor='#bfe9f2';ctx.shadowBlur=glow*.5;puff(0,1.02,'#7fa3b2',.62);ctx.shadowBlur=0;puff(1,.82,'#c3dce4',.6);puff(2,.5,'#ffffff',.72);
      ctx.globalAlpha=.9;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(-w*.28,8);ctx.lineTo(at(.5),long*.52);ctx.lineTo(w*.28,8);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
      ctx.fillStyle='#120b0c';ctx.fillRect(-w*.72,-2,w*1.44,13);ctx.fillStyle='#c98a56';ctx.fillRect(-w*.72,9,w*1.44,2.4);ctx.fillStyle='#ffffff';ctx.fillRect(-w*.3,11,w*.6,3)
    }else if(h.variant==='weight'){
      // A bell chain let go, with its own blade on the end.
      const tip=long-24;ctx.strokeStyle='#07050f';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(at(1),tip-10);ctx.stroke();
      for(let i=0,y=4;y<tip-14;i++,y+=15){const x=at(y/long);ctx.strokeStyle=i%2?'#8f84c2':'#c9bff0';ctx.lineWidth=2.8;ctx.beginPath();ctx.ellipse(x,y+7,i%2?2.6:5.4,8.4,0,0,Math.PI*2);ctx.stroke()}
      ctx.translate(at(1),tip);const blade=()=>{ctx.beginPath();ctx.arc(0,-4,w*1.02,.06*Math.PI,.94*Math.PI);ctx.quadraticCurveTo(0,w*.78,w*1.02,2);ctx.closePath()};
      ctx.shadowColor=h.color;ctx.shadowBlur=glow;ctx.strokeStyle='#07050f';ctx.lineWidth=5;blade();ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#6d62a6';ctx.fill();ctx.strokeStyle='#efe9ff';ctx.lineWidth=2;blade();ctx.stroke();
      ctx.fillStyle='#07050f';ctx.beginPath();ctx.arc(0,-2,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b48cff';ctx.beginPath();ctx.arc(0,-2,6.4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(-1.6,-3.6,2,0,Math.PI*2);ctx.fill()
    }else if(h.variant==='briar'){
      // Forged canes with thorns down both sides, twisting up around each other.
      const cane=(k,color,wide)=>{ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(let i=0;i<=14;i++){const u=i/14;ctx.lineTo(at(u)+Math.sin(u*8+k*2.1+h.seed)*w*.42*(1-u),long*u)}ctx.stroke()};
      ctx.shadowColor='#ffb648';ctx.shadowBlur=glow*.7;for(let k=0;k<3;k++)cane(k,'#120d08',10);ctx.shadowBlur=0;
      for(let i=1;i<13;i++){const u=i/13,side=i%2?1:-1,x=at(u)+Math.sin(u*8+(i%3)*2.1+h.seed)*w*.42*(1-u),y=long*u,out=w*(1.02-u*.5);ctx.fillStyle=i%2?'#e8c274':'#b98a42';ctx.strokeStyle='#120d08';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(at(u)+side*out,y+9);ctx.lineTo(x,y+6);ctx.closePath();ctx.stroke();ctx.fill()}
      for(let k=0;k<3;k++){cane(k,['#6d5a34','#8a744a','#a88f58'][k],6);cane(k,'#fff0bc',1.2)}
      ctx.fillStyle='#fff3cc';ctx.strokeStyle='#120d08';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(at(1),long);ctx.lineTo(at(.92)-6,long*.92);ctx.lineTo(at(.92)+6,long*.92);ctx.closePath();ctx.stroke();ctx.fill()
    }else if(h.variant==='cable'){
      const hang=long*.4;ctx.strokeStyle='#05070f';ctx.lineWidth=9;const cord=()=>{ctx.beginPath();ctx.moveTo(0,-4);ctx.quadraticCurveTo(-at(.6)+7*Math.sin(h.phase*7),hang*.55,at(.4),hang);ctx.stroke()};
      cord();ctx.strokeStyle='#5b6a88';ctx.lineWidth=5;cord();ctx.strokeStyle='#ffb35a';ctx.lineWidth=1.4;cord();
      for(let bolt=0;bolt<3;bolt++){
        ctx.beginPath();ctx.moveTo(at(.4),hang);for(let i=1;i<9;i++){const u=i/9;ctx.lineTo(at(.4+.6*u)+(noise(i+bolt*11,3)-.5)*h.width*.82*(1-u*.35),hang+(long-hang)*u)}ctx.lineTo(at(1),long);
        ctx.shadowColor=h.color;ctx.shadowBlur=bolt?0:glow;ctx.strokeStyle=bolt?'#7fdcff':'#2f8fe0';ctx.lineWidth=bolt?1.8:6;ctx.globalAlpha=bolt?.9:.75;ctx.stroke();if(bolt===2){ctx.strokeStyle='#ffffff';ctx.lineWidth=1.2;ctx.globalAlpha=1;ctx.stroke()}
      }
      ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(at(.4),hang,4.5,0,Math.PI*2);ctx.arc(at(1),long,3.4,0,Math.PI*2);ctx.fill()
    }else{
      const body=(scale,color)=>{
        ctx.fillStyle=color;ctx.beginPath();const wave=u=>Math.sin(u*7+h.seed+(settings.reducedMotion?0:h.phase*4))*5*u;
        for(let i=0;i<=10;i++){const u=i/10;ctx.lineTo(at(u)+wave(u)-w*scale*Math.pow(1-u,.62),long*u)}for(let i=10;i>=0;i--){const u=i/10;ctx.lineTo(at(u)+wave(u)+w*scale*Math.pow(1-u,.62),long*u)}ctx.closePath();ctx.fill()
      };
      const feeler=h.variant==='feeler',skin=feeler?['#d8ffe0','#10261c','#3d7a5a','#8fe0a4','#f2ffe6']:['#ff6a44','#4a0c1c','#8f1526','#ff5236','#ffd9a8'];
      ctx.shadowColor=h.color;ctx.shadowBlur=glow;body(1.02,skin[0]);ctx.shadowBlur=0;body(.88,skin[1]);body(.6,skin[2]);body(.26,skin[3]);body(.1,skin[4]);
      if(feeler){ctx.fillStyle='#f2ffe6';ctx.strokeStyle='#10261c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(at(1)+Math.sin(7+h.seed+(settings.reducedMotion?0:h.phase*4))*5,long-5,6.5,0,Math.PI*2);ctx.stroke();ctx.fill()}
      ctx.fillStyle=feeler?'#d4ffd0':'#ffb08a';for(let i=1;i<6;i++){const u=i/6.5,side=i%2?1:-1,x=at(u)+side*w*.8*Math.pow(1-u,.62),y=long*u;ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+side*8,y+5);ctx.lineTo(x-side*3,y+6);ctx.closePath();ctx.fill()}
    }
  }
  function drawCrystalSpear(h){
    const base=h.top?0:H,way=h.top?1:-1,pulse=settings.reducedMotion?.8:.6+.4*Math.sin(h.phase*12);
    ctx.save();ctx.translate(h.x,base);ctx.scale(1,way);
    if(h.warn>0){
      const near=clamp(1-h.warn/1.15,0,1),glow=ctx.createLinearGradient(0,0,0,h.reach);
      glow.addColorStop(0,h.color);glow.addColorStop(1,h.color+'00');
      const cone=()=>{ctx.beginPath();ctx.moveTo(-h.width/2,0);ctx.lineTo(h.lean,h.reach);ctx.lineTo(h.width/2,0);ctx.closePath()},lit=1-(biomes?.darkness(biomeView(),h.x)||0);
      if(lit>.4){ctx.globalAlpha=.55*lit;ctx.fillStyle='#04031a';cone();ctx.fill()}
      ctx.globalAlpha=(.16+.24*near+.18*lit)*pulse;ctx.fillStyle=glow;ctx.beginPath();ctx.moveTo(-h.width/2,0);ctx.lineTo(h.lean,h.reach);ctx.lineTo(h.width/2,0);ctx.closePath();ctx.fill();
      ctx.globalAlpha=.6+.4*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(-h.width/2,0);ctx.lineTo(h.lean,h.reach);ctx.lineTo(h.width/2,0);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(-9,18);ctx.lineTo(-3,30+9*near);ctx.lineTo(2,18);ctx.lineTo(7,26+6*near);ctx.lineTo(11,16);ctx.closePath();ctx.fill()
    }else if(h.variant!=='crystal')drawWallReach(h);
    else{
      const long=h.reach*h.grow,w=h.width/2,tip=h.lean*h.grow,neck=Math.max(0,long-h.width*1.1),at=y=>tip*(long?y/long:0);
      const face=(a,b,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(a,0);ctx.lineTo(b,0);ctx.lineTo(b*.94+at(neck),neck);ctx.lineTo(tip,long);ctx.lineTo(a*.94+at(neck),neck);ctx.closePath();ctx.fill()};
      ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:14;face(-w,w,'#532a9c');ctx.shadowBlur=0;
      face(-w,-w*.28,h.color);face(-w*.28,w*.34,'#a463ea');face(-w*.28,-w*.12,'#f8ebff');
      ctx.strokeStyle='#fdf3ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-w,0);ctx.lineTo(-w*.94+at(neck),neck);ctx.lineTo(tip,long);ctx.lineTo(w*.94+at(neck),neck);ctx.lineTo(w,0);ctx.stroke()
    }
    ctx.restore()
  }
  // Air from a side tunnel. It only moves the ship, so it is drawn as streaks, not edges.
  // A bell that opens and closes, with a pale rim so it reads as solid in dark water.
  function drawStinger(h){
    const beat=settings.reducedMotion?0:Math.sin(h.phase*3.1),r=h.r,wide=r*(1.02+.12*beat),tall=r*(1.02-.16*beat),swing=k=>settings.reducedMotion?0:Math.sin(h.phase*2.2+k)*5;
    ctx.save();ctx.translate(h.x,h.y);ctx.lineCap='round';ctx.lineJoin='round';
    ctx.strokeStyle='#050b1c';ctx.lineWidth=5;const arms=()=>{for(let i=-2;i<=2;i++){const x=i*r*.36;ctx.beginPath();ctx.moveTo(x,r*.2);ctx.quadraticCurveTo(x+swing(i),r*1.1,x*1.15-swing(i+1.4),r*(2.1-Math.abs(i)*.22));ctx.stroke()}};
    ctx.globalAlpha=.6;arms();ctx.globalAlpha=1;ctx.strokeStyle='#8fb2ff';ctx.lineWidth=1.8;arms();
    const bell=()=>{ctx.beginPath();ctx.moveTo(-wide,r*.24);ctx.bezierCurveTo(-wide*1.02,-tall*1.12,wide*1.02,-tall*1.12,wide,r*.24);ctx.quadraticCurveTo(wide*.66,r*.52,wide*.34,r*.24);ctx.quadraticCurveTo(0,r*.54,-wide*.34,r*.24);ctx.quadraticCurveTo(-wide*.66,r*.52,-wide,r*.24);ctx.closePath()};
    ctx.strokeStyle='#050b1c';ctx.lineWidth=5.5;bell();ctx.stroke();
    const body=ctx.createRadialGradient(-r*.2,-r*.3,r*.1,0,0,r*1.2);body.addColorStop(0,'#f4f8ff');body.addColorStop(.3,'#a9c8ff');body.addColorStop(1,'#3a49b8');
    ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:16;ctx.fillStyle=body;bell();ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle='#eaf3ff';ctx.lineWidth=1.8;bell();ctx.stroke();ctx.globalAlpha=.7;ctx.strokeStyle='#5a6fe0';ctx.lineWidth=1.4;for(const k of [-.5,0,.5]){ctx.beginPath();ctx.moveTo(k*wide*.5,-tall*.62);ctx.quadraticCurveTo(k*wide*1.1,-tall*.2,k*wide*1.2,r*.18);ctx.stroke()}
    ctx.restore()
  }
  function drawDraft(h){
    const way=Math.sign(h.push),power=h.warn>0?.35:clamp((2.1-h.active)/.35,0,1)*clamp(h.active/.4,0,1);
    ctx.save();ctx.strokeStyle=h.color;ctx.lineCap='round';
    const count=settings.clearCombat?16:38;
    for(let i=0;i<count;i++){
      const lane=((i*157.3+h.seed)%W+W)%W,speed=250+(i*53)%190,run=H+160,y=((i*91+h.seed*3+(settings.reducedMotion?0:h.phase*speed))%run+run)%run-80,length=44+(i*17)%58;
      ctx.globalAlpha=(.26+.34*((i*29)%10)/10)*power;ctx.lineWidth=1.1+(i%3)*.6;
      const top=way>0?y:H-y;ctx.beginPath();if(h.water&&i%3){ctx.arc(lane-5*Math.sin(y*.03+i),top,1.6+(i%5)*.9,0,Math.PI*2);ctx.stroke();continue}ctx.moveTo(lane,top);ctx.quadraticCurveTo(lane-5,top+way*length*.5,lane-11,top+way*length);ctx.stroke()
    }
    ctx.globalAlpha=h.warn>0?.95:.6*power;ctx.lineWidth=2.4;ctx.strokeStyle='#e9fbff';
    for(let i=0;i<3;i++){const y=player.y+way*(36+i*10);ctx.beginPath();ctx.moveTo(player.x-9,y);ctx.lineTo(player.x,y+way*7);ctx.lineTo(player.x+9,y);ctx.stroke()}
    ctx.restore()
  }
  function drawHarvesterLeg(h,far){
    if(h.x<-60||h.x>W+60)return;
    const look=biomes?.machine?.(currentStage(),stageZone()),leg=far?look?.farLeg:look?.leg,foot=h.foot;
    ctx.save();
    if(!far){const near=clamp((foot-150)/(H-162),0,1);ctx.fillStyle='#020608';ctx.globalAlpha=.24+.4*near;ctx.beginPath();ctx.ellipse(h.x,H-9,28+22*near,7,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
    if(leg?.ready){ctx.imageSmoothingEnabled=false;ctx.drawImage(leg.canvas,h.x-look.legW/2,foot-look.legH,look.legW,look.legH)}
    else{ctx.fillStyle=far?'#17262a':'#566669';ctx.fillRect(h.x-20,-4,40,foot-40);ctx.fillRect(h.x-34,foot-46,68,46)}
    ctx.restore()
  }
  function drawHarvester(h){
    const look=biomes?.machine?.(currentStage(),stageZone()),left=h.x-h.w,bob=settings.reducedMotion?0:3*Math.sin(h.phase*4.2);if(left>W)return;
    [330,546,762].forEach((at,i)=>{const step=settings.reducedMotion?.4:.5+.5*Math.sin(h.phase*2.1+i*2.1);drawHarvesterLeg({x:left+at,foot:H-26-150*step},true)});
    if(!look?.body?.ready)return;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(look.body.canvas,left,-9+bob,look.w,look.h);ctx.restore()
  }
  function drawClaw(h){
    ctx.save();ctx.lineJoin='round';
    if(h.warn>0){
      const near=clamp(1-h.warn/1.4,0,1),pulse=settings.reducedMotion?.8:.62+.38*Math.sin(h.phase*(9+near*12)),half=50;
      const band=ctx.createLinearGradient(0,0,W,0);band.addColorStop(0,h.color+'22');band.addColorStop(1,h.color);
      ctx.globalAlpha=.42;ctx.fillStyle='#04030f';ctx.fillRect(0,h.y-half,W,half*2);
      ctx.globalAlpha=(.12+.26*near)*pulse;ctx.fillStyle=band;ctx.fillRect(0,h.y-half,W,half*2);
      ctx.globalAlpha=.55+.45*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.setLineDash([14,10]);ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(0,h.y+side*half);ctx.lineTo(W,h.y+side*half)}ctx.stroke();ctx.setLineDash([]);
      ctx.lineWidth=3;ctx.strokeStyle=h.color;for(let i=0;i<4;i++){const x=W-40-i*34-(settings.reducedMotion?0:near*26);ctx.globalAlpha=(1-i*.2)*(.5+.5*near);ctx.beginPath();ctx.moveTo(x+13,h.y-17);ctx.lineTo(x,h.y);ctx.lineTo(x+13,h.y+17);ctx.stroke()}
    }else{
      const tip=clawTip(h),end=W+90,hook=x=>10*Math.pow(clamp(1-(x-tip)/190,0,1),2),steps=26,edge=(side,scale)=>{for(let k=0;k<=steps;k++){const u=side<0?k/steps:1-k/steps,x=tip+(end-tip)*u*u;ctx.lineTo(x,h.y+hook(x)+side*clawHalf(h,x)*scale*clamp((x-tip)/46,0,1))}};
      ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:18;ctx.fillStyle='#160a24';ctx.strokeStyle='#ffd2ec';ctx.lineWidth=2.4;ctx.beginPath();edge(-1,1);edge(1,1);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0;
      ctx.save();ctx.clip();const lit=ctx.createLinearGradient(0,h.y-46,0,h.y+46);lit.addColorStop(0,'#9a7fc0');lit.addColorStop(.3,'#4b3270');lit.addColorStop(.7,'#22123a');lit.addColorStop(1,'#0c0618');ctx.fillStyle=lit;ctx.fillRect(tip,h.y-60,end-tip,120);
      ctx.strokeStyle='#0a0414';ctx.lineWidth=5;for(let x=tip+120;x<end;x+=74){ctx.beginPath();ctx.moveTo(x,h.y-60);ctx.quadraticCurveTo(x+24,h.y,x,h.y+60);ctx.stroke()}
      ctx.strokeStyle='#ff7cc0';ctx.lineWidth=1.8;for(let x=tip+124;x<end;x+=74){ctx.globalAlpha=.75;ctx.beginPath();ctx.moveTo(x,h.y-60);ctx.quadraticCurveTo(x+24,h.y,x,h.y+60);ctx.stroke()}
      ctx.globalAlpha=.9;ctx.fillStyle='#f4e6ff';ctx.beginPath();ctx.moveTo(tip,h.y+10);ctx.quadraticCurveTo(tip+44,h.y-3,tip+96,h.y-9);ctx.quadraticCurveTo(tip+46,h.y+7,tip,h.y+10);ctx.fill();ctx.restore()
    }
    ctx.restore()
  }
  function drawTide(h){
    const top=tideTop(h),still=settings.reducedMotion,wave=x=>still?0:Math.sin(x*.021+h.phase*2.6+h.seed)*4+Math.sin(x*.053-h.phase*3.7)*2.2;
    ctx.save();
    if(h.warn>0||h.active>TIDE_TIME-.95){
      // Where it will reach, drawn before it moves.
      const near=clamp(1-h.warn/1.4,0,1),pulse=still?.8:.62+.38*Math.sin(h.phase*(8+near*10)),mark=H-h.reach;
      const fog=ctx.createLinearGradient(0,mark,0,H);fog.addColorStop(0,h.color+'14');fog.addColorStop(1,h.color);ctx.globalAlpha=(.16+.22*near)*pulse;ctx.fillStyle=fog;ctx.fillRect(0,mark,W,H-mark);
      ctx.globalAlpha=.6+.4*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([14,10]);ctx.beginPath();ctx.moveTo(0,mark);ctx.lineTo(W,mark);ctx.stroke();ctx.setLineDash([]);
      ctx.strokeStyle=h.color;ctx.lineWidth=3;for(let i=0;i<7;i++){const x=70+i*137;ctx.beginPath();ctx.moveTo(x-12,mark+30);ctx.lineTo(x,mark+17);ctx.lineTo(x+12,mark+30);ctx.stroke()}
    }
    const deep=ctx.createLinearGradient(0,top,0,H);deep.addColorStop(0,'#d9ff6a');deep.addColorStop(.12,'#9ad22e');deep.addColorStop(.5,'#4a7a18');deep.addColorStop(1,'#1c3a10');
    ctx.globalAlpha=.93;ctx.fillStyle=deep;ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat?0:22;ctx.beginPath();ctx.moveTo(-4,H+4);for(let x=-4;x<=W+8;x+=12)ctx.lineTo(x,top+wave(x));ctx.lineTo(W+8,H+4);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
    ctx.globalAlpha=1;ctx.strokeStyle='#f7ffd0';ctx.lineWidth=3;ctx.beginPath();for(let x=-4;x<=W+8;x+=12)ctx.lineTo(x,top+wave(x));ctx.stroke();
    if(H-top>26)for(let i=0;i<(settings.clearCombat?12:30);i++){
      const x=(i*97.3+h.seed)%W,run=H-top-8,y=H-((i*61+(still?0:h.phase*(34+(i*17)%40)))%run),r=1.6+(i*7)%5;
      ctx.globalAlpha=.5;ctx.strokeStyle='#efffb4';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y+4,r,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  function drawEgg(h){
    if(h.x>W+50)return;
    const way=h.top?-1:1,still=settings.reducedMotion,due=h.hatch>=0?clamp(1-h.hatch/1.15,0,1):0,twitch=still?0:(h.jolt>0?Math.sin(h.jolt*70)*2:0)+due*Math.sin(h.phase*38)*2.6,beat=still?.5:.5+.5*Math.sin(h.phase*(2.4+due*9));
    ctx.save();ctx.translate(h.x+twitch,h.y);ctx.scale(1,way);ctx.lineCap='round';
    // Roots of the sac, holding on to the wall.
    ctx.strokeStyle='#2a0c18';ctx.lineWidth=7;const roots=()=>{for(const x of [-22,-9,8,23]){ctx.beginPath();ctx.moveTo(x*.5,14);ctx.quadraticCurveTo(x,24,x*1.5,h.top?74:48);ctx.stroke()}};roots();ctx.strokeStyle='#8a4a52';ctx.lineWidth=3;roots();
    if(!settings.clearCombat){const halo=ctx.createRadialGradient(0,0,8,0,0,62);halo.addColorStop(0,h.color);halo.addColorStop(1,h.color+'00');ctx.globalAlpha=.18+.2*beat+.3*due;ctx.fillStyle=halo;ctx.fillRect(-64,-64,128,128);ctx.globalAlpha=1}
    const skin=ctx.createRadialGradient(-6,-9,3,0,0,30);skin.addColorStop(0,'#f2ffdc');skin.addColorStop(.35,due>0?'#d8ff8a':'#9be27e');skin.addColorStop(1,'#2f6a3c');
    ctx.fillStyle=skin;ctx.strokeStyle='#0c1a10';ctx.lineWidth=4.4;ctx.beginPath();ctx.ellipse(0,0,19+due*2.5,26+due*2,0,0,Math.PI*2);ctx.stroke();ctx.fill();
    ctx.fillStyle='#17301f';ctx.globalAlpha=.82;ctx.beginPath();ctx.moveTo(-11,1);ctx.quadraticCurveTo(-2,-7,9,-10);ctx.lineTo(3,0);ctx.lineTo(9,11);ctx.quadraticCurveTo(-3,8,-11,1);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#eaffc8';ctx.fillRect(-7,-1,3,3);
    ctx.strokeStyle='#eaffd6';ctx.lineWidth=1.7;ctx.beginPath();ctx.ellipse(0,0,19+due*2.5,26+due*2,0,0,Math.PI*2);ctx.stroke();ctx.lineWidth=2.4;ctx.globalAlpha=.8;ctx.beginPath();ctx.ellipse(0,0,13,19,0,Math.PI*1.02,Math.PI*1.38);ctx.stroke();ctx.globalAlpha=1;
    if(due>0||h.hp<3){ctx.strokeStyle='#ffffff';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-3,-26);ctx.lineTo(3,-17+due*3);ctx.lineTo(-4,-9+due*7);if(due>.4)ctx.lineTo(4,2+due*8);ctx.stroke()}
    ctx.restore()
  }
  function drawCell(h){
    const still=settings.reducedMotion,r=h.r;ctx.save();ctx.translate(h.x,h.y);ctx.lineJoin='round';
    const skin=scale=>{ctx.beginPath();for(let i=0;i<=22;i++){const a=i/22*Math.PI*2,d=r*scale*(1+.1*Math.sin(a*3+(still?0:h.phase*3.1)+h.seed)+.07*Math.sin(a*5-(still?0:h.phase*4.3)));ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d)}ctx.closePath()};
    ctx.strokeStyle='#120810';ctx.lineWidth=5.4;skin(1.06);ctx.stroke();
    const body=ctx.createRadialGradient(-r*.3,-r*.35,r*.1,0,0,r*1.15);body.addColorStop(0,'#ffffff');body.addColorStop(.5,'#fbe9cf');body.addColorStop(1,'#c99f86');ctx.shadowColor='#fff1d8';ctx.shadowBlur=settings.clearCombat?0:14;ctx.fillStyle=body;skin(1.06);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='#6b3a58';ctx.beginPath();ctx.arc(-r*.16,r*.06,r*.36,0,Math.PI*2);ctx.arc(r*.26,-r*.18,r*.24,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;skin(1.06);ctx.stroke();ctx.restore()
  }
  // Air going in and out of something. Streaks run along the lane, the way it pulls.
  function drawBreath(h){
    const force=breathForce(h),way=h.flow==='pull'||h.warn>0||h.active>BREATH_TIME/2?1:-1,power=h.warn>0?.4:Math.abs(force),run=W+200;ctx.save();ctx.lineCap='round';ctx.strokeStyle=h.color;
    const travel=settings.reducedMotion?0:h.warn>0?h.phase*160:h.flow==='pull'?160+(BREATH_TIME-h.active)*300:(1-Math.cos((BREATH_TIME-h.active)/BREATH_TIME*Math.PI*2))*330;
    for(let i=0;i<(settings.clearCombat?16:40);i++){
      const y=30+(i*157.3+h.seed)%(H-60),x=((i*91+h.seed*3+travel*(.7+(i*29%10)/14))%run+run)%run-100,long=(50+(i*17)%70)*(.4+.6*power);
      ctx.globalAlpha=(.2+.34*((i*29)%10)/10)*power;ctx.lineWidth=1.1+(i%3)*.7;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+long*.5,y+(y-H/2)*.03,x+long,y+(H/2-y)*.05*way);ctx.stroke()
    }
    ctx.globalAlpha=h.warn>0?.95:.75*power;ctx.lineWidth=2.6;ctx.strokeStyle='#fff6ee';
    for(let i=0;i<3;i++){const x=player.x+way*(40+i*10);ctx.beginPath();ctx.moveTo(x,player.y-9);ctx.lineTo(x+way*7,player.y);ctx.lineTo(x,player.y+9);ctx.stroke()}
    ctx.restore()
  }
  function drawStrike(h){
    ctx.save();
    if(h.variant==='tower'&&h.warn<=0){
      // A tower somewhere below sends everything it has straight up.
      const on=clamp((1.05-h.active)/.1,0,1)*clamp(h.active/.24,0,1),w=h.width/2*on,flow=settings.reducedMotion?0:h.phase*420;
      const beam=ctx.createLinearGradient(h.x-w-14,0,h.x+w+14,0);beam.addColorStop(0,h.color+'00');beam.addColorStop(.22,h.color+'99');beam.addColorStop(.5,'#ffffff');beam.addColorStop(.78,h.color+'99');beam.addColorStop(1,h.color+'00');
      ctx.globalAlpha=.94*on;ctx.fillStyle=beam;ctx.fillRect(h.x-w-14,0,w*2+28,H);ctx.strokeStyle='#5a3a10';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(h.x-w-1,0);ctx.lineTo(h.x-w-1,H);ctx.moveTo(h.x+w+1,0);ctx.lineTo(h.x+w+1,H);ctx.stroke();
      ctx.globalAlpha=.6*on;ctx.fillStyle='#ffb84a';for(let y=H-(flow%54);y>-20;y-=54){ctx.beginPath();ctx.moveTo(h.x-w*.6,y);ctx.lineTo(h.x,y-12);ctx.lineTo(h.x+w*.6,y);ctx.lineTo(h.x+w*.6,y+5);ctx.lineTo(h.x,y-6);ctx.lineTo(h.x-w*.6,y+5);ctx.closePath();ctx.fill()}
      ctx.restore();return
    }
    if(h.warn>0){
      const near=clamp(1-h.warn/1.2,0,1),pulse=settings.reducedMotion?.8:.62+.38*Math.sin(h.phase*(10+near*14)),w=h.width/2;
      ctx.globalAlpha=.34+.2*near;ctx.fillStyle='#03081a';ctx.fillRect(h.x-w-2,0,h.width+4,H);
      ctx.globalAlpha=(.1+.24*near)*pulse;ctx.fillStyle=h.color;ctx.fillRect(h.x-w,0,h.width,H);
      ctx.globalAlpha=.55+.45*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.setLineDash([10,9]);ctx.beginPath();ctx.moveTo(h.x-w,0);ctx.lineTo(h.x-w,H);ctx.moveTo(h.x+w,0);ctx.lineTo(h.x+w,H);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#ffffff';if(h.variant==='tower')for(const y of [74,H-30]){ctx.beginPath();ctx.moveTo(h.x-8,y+4);ctx.lineTo(h.x,y-8);ctx.lineTo(h.x+8,y+4);ctx.closePath();ctx.fill()}else for(const y of [30,H-30]){ctx.beginPath();ctx.moveTo(h.x+3,y-13);ctx.lineTo(h.x-6,y+2);ctx.lineTo(h.x-.5,y+2);ctx.lineTo(h.x-3,y+13);ctx.lineTo(h.x+6,y-3);ctx.lineTo(h.x+.5,y-3);ctx.closePath();ctx.fill()}
    }else{
      const power=clamp(h.active/.34,0,1),noise=(i,k)=>{const n=Math.sin((i+1)*12.9898+(h.seed+k*31)*4.1414)*43758.5453;return n-Math.floor(n)-.5};
      const path=(spread,k)=>{ctx.beginPath();for(let i=0;i<=30;i++)ctx.lineTo(h.x+(i&&i<30?noise(i,k)*spread*(i%3?.55:1):0),i/30*(H-6));ctx.stroke()};
      ctx.lineJoin='round';ctx.globalAlpha=.3*power;ctx.fillStyle=h.color;ctx.fillRect(h.x-h.width/2,0,h.width,H);
      ctx.shadowColor='#7fc4ff';ctx.shadowBlur=settings.clearCombat?0:20;ctx.globalAlpha=power;ctx.strokeStyle='#5fa8ff';ctx.lineWidth=11;path(26,1);ctx.shadowBlur=0;ctx.strokeStyle='#d8f0ff';ctx.lineWidth=5.5;path(26,1);ctx.strokeStyle='#ffffff';ctx.lineWidth=2;path(26,1);ctx.lineWidth=1.3;path(34,2);
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(h.x,H-7,30*power+8,6,0,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  }
  function drawSaw(h){
    const top=-26,ready=h.warn<=0,pulse=settings.reducedMotion?.8:.6+.4*Math.sin(h.phase*11);
    ctx.save();ctx.lineCap='round';
    // Its whole path is marked before it drops, and stays marked while it swings.
    ctx.beginPath();for(let i=0;i<=20;i++){const a=(i/10-1)*h.swing;ctx.lineTo(h.x+Math.sin(a)*h.long,top+Math.cos(a)*h.long)}
    ctx.globalAlpha=ready?.2:.5;ctx.strokeStyle='#120d08';ctx.lineWidth=h.r*2+4;ctx.stroke();ctx.globalAlpha=ready?.13:.2+.14*pulse;ctx.strokeStyle=h.color;ctx.lineWidth=h.r*2;ctx.stroke();
    if(!ready){ctx.globalAlpha=.6+.4*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.setLineDash([9,9]);ctx.stroke();ctx.setLineDash([])}
    ctx.globalAlpha=1;ctx.strokeStyle='#0b0d0c';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(h.x,top);ctx.lineTo(h.bx,h.by);ctx.stroke();ctx.strokeStyle='#8c9a92';ctx.lineWidth=4.4;ctx.stroke();ctx.strokeStyle='#dfe8d8';ctx.lineWidth=1.2;ctx.stroke();
    ctx.translate(h.bx,h.by);ctx.rotate(h.spin*(h.side>0?1:-1));
    const teeth=14;ctx.beginPath();for(let i=0;i<teeth*2;i++){const a=i/(teeth*2)*Math.PI*2+(i%2?.1:0),r=i%2?h.r*.8:h.r*1.12;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath();
    ctx.shadowColor=h.color;ctx.shadowBlur=settings.clearCombat||!ready?0:12;ctx.fillStyle='#aeb9b4';ctx.strokeStyle='#15110a';ctx.lineWidth=2.6;ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#fff3cf';ctx.lineWidth=1.2;ctx.stroke();
    ctx.fillStyle='#5d6a68';ctx.beginPath();ctx.arc(0,0,h.r*.56,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e8edda';for(let i=0;i<3;i++){const a=i*2.094;ctx.beginPath();ctx.arc(Math.cos(a)*h.r*.36,Math.sin(a)*h.r*.36,2.4,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle='#ffb648';ctx.beginPath();ctx.arc(0,0,4.6,0,Math.PI*2);ctx.fill();ctx.restore()
  }
  // Glass, amber light, and somebody curled up inside. Every one glows on the same beat.
  // A relay dish on its mast: frosted steel until somebody wakes it, then a line of light.
  function drawDish(h){
    const x=h.x,y=h.y,R=h.r+4,lit=h.on>0,wake=lit?clamp(h.on/.35,0,1):0,calm=settings.reducedMotion,tilt=.62;if(x<-90||x>W+90)return;
    const fx=x+Math.sin(tilt)*R*.8,fy=y-Math.cos(tilt)*R*.8;
    ctx.save();ctx.lineCap=ctx.lineJoin='round';
    // The mast stands behind the fight, so it is drawn plain and dim.
    ctx.globalAlpha=.85;ctx.strokeStyle='#0a121c';ctx.lineWidth=5;ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(x+side*5,y+14);ctx.lineTo(x+side*9,H+8)}ctx.stroke();
    ctx.strokeStyle=lit?'#6f9fb4':'#526b7c';ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1.2;ctx.beginPath();for(let at=y+26,i=0;at<H;at+=20,i++){const side=i%2?1:-1;ctx.moveTo(x-side*7,at);ctx.lineTo(x+side*7,at+20)}ctx.stroke();ctx.globalAlpha=1;
    if(lit){
      const hum=calm?.8:.8+.2*Math.sin(h.phase*7),wide=13*wake,beam=ctx.createLinearGradient(fx-wide*2,0,fx+wide*2,0);beam.addColorStop(0,'#8ff4ff00');beam.addColorStop(.4,'#8ff4ff');beam.addColorStop(.5,'#ffffff');beam.addColorStop(.6,'#8ff4ff');beam.addColorStop(1,'#8ff4ff00');
      ctx.globalAlpha=(settings.clearCombat?.2:.42)*wake*hum;ctx.fillStyle=beam;ctx.fillRect(fx-wide*2,0,wide*4,fy)
    }
    ctx.save();ctx.translate(x+(h.jolt>0&&!calm?Math.sin(h.jolt*70)*1.6:0),y);ctx.rotate(tilt);
    ctx.fillStyle='#152231';ctx.strokeStyle='#060c14';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,R,R*.52,0,0,Math.PI);ctx.closePath();ctx.stroke();ctx.fill();
    ctx.strokeStyle=lit?'#8fd9ea':'#6d8799';ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(0,0,R,R*.52,0,0,Math.PI);ctx.stroke();
    const face=ctx.createLinearGradient(-R,0,R,0);for(const [at,off,on] of [[0,'#6f8b9c','#ffffff'],[.45,'#3b5163','#b5f6ff'],[1,'#22323f','#3fb6dc']])face.addColorStop(at,lit?on:off);
    ctx.fillStyle=face;ctx.strokeStyle='#060c14';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,R,R*.36,0,0,Math.PI*2);ctx.stroke();ctx.fill();
    ctx.globalAlpha=.55;ctx.strokeStyle=lit?'#1f86aa':'#17232e';ctx.lineWidth=1.1;ctx.beginPath();for(const k of [.36,.7])for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;ctx[i?'lineTo':'moveTo'](Math.cos(a)*R*k,Math.sin(a)*R*.36*k)}for(let i=0;i<10;i++){const a=i/10*Math.PI*2+.2;ctx.moveTo(Math.cos(a)*R*.16,Math.sin(a)*R*.06);ctx.lineTo(Math.cos(a)*R*.97,Math.sin(a)*R*.35)}ctx.stroke();ctx.globalAlpha=1;
    ctx.strokeStyle=lit?'#ffffff':'#c3d6df';ctx.lineWidth=1.9;ctx.beginPath();ctx.ellipse(0,0,R,R*.36,0,0,Math.PI*2);ctx.stroke();
    for(const [wide,color] of [[4.4,'#060c14'],[2,lit?'#e4fdff':'#9db4c1']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(-R*.62,0);ctx.lineTo(0,-R*.8);ctx.lineTo(R*.62,0);ctx.stroke()}
    ctx.restore();
    // The lamp at the feed: a slow amber blink while it waits.
    const blink=lit?1:calm?.8:.35+.65*Math.pow(.5+.5*Math.sin(h.phase*3.4),2),glow=lit?'#dffcff':'#ffb347';
    ctx.shadowColor=glow;ctx.shadowBlur=settings.clearCombat?0:lit?22:12;ctx.fillStyle='#0a0f16';ctx.beginPath();ctx.arc(fx,fy,6.4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=blink;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx,fy,4.6,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.globalAlpha=1;
    if(!lit){
      // Four brackets fill up as it takes the hint.
      const done=1-clamp(h.hp/h.max,0,1);ctx.lineCap='butt';
      for(let i=0;i<5;i++){const from=-Math.PI/2+i/5*Math.PI*2+.13,to=from+Math.PI*2/5-.26,on=done*5>i+.01;ctx.strokeStyle='#0a0f16';ctx.globalAlpha=.7;ctx.lineWidth=5.4;ctx.beginPath();ctx.arc(x,y,R+13,from,to);ctx.stroke();ctx.globalAlpha=on?1:.75;ctx.strokeStyle=on?'#ffffff':'#ffc46a';ctx.lineWidth=on?3.4:2;ctx.beginPath();ctx.arc(x,y,R+13,from,to);ctx.stroke()}
      ctx.globalAlpha=1;
      if(!relay.taught&&x<W-20){ctx.font='700 11px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#060c14';ctx.strokeText('SHOOT TO LIGHT',x,y+R+34);ctx.fillStyle='#ffe3a8';ctx.fillText('SHOOT TO LIGHT',x,y+R+34)}
    }else if(h.on<DISH_WAVE){
      const u=h.on/DISH_WAVE;ctx.globalAlpha=(1-u)*.9;ctx.strokeStyle='#d8fbff';ctx.lineWidth=2+7*(1-u);ctx.beginPath();ctx.arc(x,y,30+(DISH_REACH-30)*u,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  // A pulse with one straight way through it. The corridor is marked before the pulse leaves.
  function drawRing(h){
    const nx=-h.uy,ny=h.ux,half=h.gap/2;ctx.save();ctx.lineCap='round';
    if(h.warn>0){
      const near=clamp(1-h.warn/1.3,0,1),pulse=settings.reducedMotion?.8:.6+.4*Math.sin(h.phase*(9+near*12));
      // What leaves the dish shows at the edge of the field.
      const flare=ctx.createRadialGradient(h.ox,h.oy,20,h.ox,h.oy,210);flare.addColorStop(0,h.color);flare.addColorStop(1,h.color+'00');ctx.globalAlpha=(.25+.6*near)*pulse;ctx.fillStyle=flare;ctx.fillRect(h.heart?h.ox-210:W-130,h.oy-210,h.heart?420:130,420);
      if(h.first){
        const from=96,to=1010;ctx.globalAlpha=.1+.08*near;ctx.fillStyle='#83ffde';ctx.beginPath();ctx.moveTo(h.ox+h.ux*from+nx*half,h.oy+h.uy*from+ny*half);ctx.lineTo(h.ox+h.ux*to+nx*half,h.oy+h.uy*to+ny*half);ctx.lineTo(h.ox+h.ux*to-nx*half,h.oy+h.uy*to-ny*half);ctx.lineTo(h.ox+h.ux*from-nx*half,h.oy+h.uy*from-ny*half);ctx.closePath();ctx.fill();
        for(const side of [-1,1])for(const [wide,color] of [[5,'#061523'],[2.2,'#83ffde']]){ctx.globalAlpha=.55+.4*near;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash([16,13]);ctx.beginPath();ctx.moveTo(h.ox+h.ux*from+nx*half*side,h.oy+h.uy*from+ny*half*side);ctx.lineTo(h.ox+h.ux*to+nx*half*side,h.oy+h.uy*to+ny*half*side);ctx.stroke()}
        ctx.setLineDash([])
      }
      ctx.restore();return
    }
    const way=Math.atan2(h.uy,h.ux),open=Math.asin(clamp(half/h.radius,0,1)),fade=clamp((1180-h.radius)/160,0,1);
    for(const side of [-1,1]){
      const a=way+side*open,b=way+side*1.72;
      for(const [wide,color,alpha] of [[17,'#0a2b52',.62],[11,'#3fb3ff',.8],[4.6,'#f2feff',1]]){ctx.globalAlpha=alpha*fade;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.arc(h.ox,h.oy,h.radius,Math.min(a,b),Math.max(a,b));ctx.stroke()}
      if(!settings.clearCombat){ctx.globalAlpha=.3*fade;ctx.strokeStyle='#8fe9ff';ctx.lineWidth=1.6;for(const k of [16,30]){if(h.radius<k+40)continue;ctx.beginPath();ctx.arc(h.ox,h.oy,h.radius-k,Math.min(a,b),Math.max(a,b));ctx.stroke()}}
      // The two ends of the ring, in the same green as every other way through.
      const ex=h.ox+Math.cos(a)*h.radius,ey=h.oy+Math.sin(a)*h.radius;ctx.globalAlpha=fade;
      ctx.save();ctx.translate(ex,ey);ctx.rotate(way);for(const [wide,color] of [[5.4,'#061523'],[2.6,'#83ffde']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(-9,-side*7);ctx.lineTo(0,0);ctx.lineTo(9,-side*7);ctx.stroke()}ctx.restore()
    }
    ctx.restore()
  }
  function drawMast(h){
    const angle=mastAngle(h),ready=h.warn<=0,near=clamp(1-h.warn/1.4,0,1),pulse=settings.reducedMotion?.8:.6+.4*Math.sin(h.phase*(9+near*12)),down=Math.abs(angle)>1.5;
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    if(!down){
      // Everything under this curve is where it comes down.
      const from=-Math.PI/2,to=h.side>0?0:-Math.PI;ctx.beginPath();ctx.moveTo(h.x,H);ctx.arc(h.x,H,MAST_LONG+10,from,to,h.side<0);ctx.closePath();
      ctx.globalAlpha=ready?.2:.24+.16*near;ctx.fillStyle='#1a0a02';ctx.fill();ctx.globalAlpha=(ready?.1:.08+.12*near)*pulse;ctx.fillStyle='#ffb45a';ctx.fill();
      ctx.globalAlpha=ready?.5:.55+.45*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([11,10]);ctx.beginPath();ctx.arc(h.x,H,MAST_LONG+10,from,to,h.side<0);ctx.stroke();ctx.setLineDash([]);
      if(!ready){ctx.fillStyle='#ffffff';for(const k of [.3,.55,.8]){const a=-Math.PI/2+h.side*Math.PI/2*k,px=h.x+Math.cos(a)*(MAST_LONG-14),py=H+Math.sin(a)*(MAST_LONG-14);ctx.save();ctx.translate(px,py);ctx.rotate(a+h.side*Math.PI/2);ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-5,-6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore()}}
    }
    ctx.translate(h.x+(ready||settings.reducedMotion?0:Math.sin(h.phase*47)*1.6*near),H);ctx.rotate(angle);ctx.globalAlpha=ready?clamp(h.active/.3,0,1):.35+.65*clamp((1.4-h.warn)/.35,0,1);
    const half=u=>13-7*u;
    for(const [wide,color] of [[9,'#0a1119'],[4.2,'#8ba4b2']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(side*half(0),4);ctx.lineTo(side*half(1),-MAST_LONG+22)}ctx.stroke()}
    ctx.strokeStyle='#5f7684';ctx.lineWidth=2.2;ctx.beginPath();for(let i=0;i<13;i++){const a=i/13,b=(i+1)/13,side=i%2?1:-1,at=u=>-u*(MAST_LONG-22);ctx.moveTo(-side*half(a),at(a));ctx.lineTo(side*half(b),at(b));ctx.moveTo(-half(b),at(b));ctx.lineTo(half(b),at(b))}ctx.stroke();
    ctx.strokeStyle='#e8f6fb';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-half(0)-1,4);ctx.lineTo(-half(1)-1,-MAST_LONG+22);ctx.stroke();
    // Its own small dish, still bolted to the tip.
    ctx.save();ctx.translate(0,-MAST_LONG+16);ctx.fillStyle='#3d5363';ctx.strokeStyle='#0a1119';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,22,10,-.3,0,Math.PI*2);ctx.stroke();ctx.fill();ctx.strokeStyle='#d5e8f0';ctx.lineWidth=1.6;ctx.stroke();ctx.fillStyle='#ffb347';ctx.beginPath();ctx.arc(4,-13,3.4,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.restore()
  }
  // Light nobody has to run from: soft at the edges, with dust moving through it.
  function drawRay(h){
    if(h.on<=0)return;const still=settings.reducedMotion,held=Math.abs(player.y-h.y)<h.half?sunlight.lit:0,wide=h.half+16;ctx.save();
    const glow=ctx.createLinearGradient(0,h.y-wide,0,h.y+wide);for(const [at,a] of [[0,'00'],[.24,'8c'],[.5,'d8'],[.76,'8c'],[1,'00']])glow.addColorStop(at,'#ffe08a'+a);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=h.on*((settings.clearCombat?.2:.3)+.12*held);ctx.fillStyle=glow;ctx.fillRect(0,h.y-wide,W,wide*2);ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=h.on*.7;ctx.strokeStyle='#fff3c4';ctx.lineWidth=1.6;ctx.setLineDash([34,22]);ctx.lineDashOffset=still?0:h.phase*150;ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(0,h.y+side*h.half);ctx.lineTo(W,h.y+side*h.half)}ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#fff6d2';for(let i=0;i<(settings.clearCombat?14:34);i++){const run=W+60,x=run-((i*137.5+(still?0:h.phase*(150+(i*53)%170)))%run)-30,y=h.y+(((i*61+h.seed)%100)/50-1)*h.half*.86;ctx.globalAlpha=h.on*(.3+.5*((i*29)%10)/10);ctx.fillRect(x,y,9+(i*7)%16,1.2)}
    if(!sunlight.seen.ray||h.filled===0&&h.phase-h.delay<2.2){ctx.globalAlpha=h.on;ctx.font='700 12px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#1c0f04';ctx.strokeText('FLY IN THE LIGHT',W*.5,h.y+4);ctx.fillStyle='#fff3c4';ctx.fillText('FLY IN THE LIGHT',W*.5,h.y+4)}
    ctx.restore()
  }
  function drawStorm(h){
    const toll=h.variant==='toll',still=settings.reducedMotion,plain=settings.clearCombat,near=clamp(1-h.warn/h.full,0,1),pulse=still?.85:.72+.28*Math.sin(h.phase*(4+near*7)),burning=h.warn<=0,out=burning?smoothStep(h.active/.4):1,half=h.half,arrive=smoothStep(h.phase/.6);
    const rows=h.rows.map(row=>stormRow(h,row)).sort((a,b)=>a-b),front=stormFront(h);
    const open=(from,to)=>{let y=0;for(const row of rows){ctx.fillRect(from,y,to-from,row-half-y);y=row+half}ctx.fillRect(from,y,to-from,H-y)};
    ctx.save();
    if(toll){
      ctx.fillStyle='#080414';ctx.globalAlpha=(.14+.26*near)*arrive*(burning?out:1);open(0,W);
      for(const y of rows){const shine=ctx.createLinearGradient(0,y-half,0,y+half);for(const [at,a] of [[0,'48'],[.5,'e8'],[1,'48']])shine.addColorStop(at,'#ffcf6a'+a);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=arrive*(plain?.34:.54)*(burning?out:.7+.3*pulse);ctx.fillStyle=shine;ctx.fillRect(0,y-half,W,half*2);ctx.globalCompositeOperation='source-over'}
    }else{
      const heat=ctx.createLinearGradient(W,0,0,0);heat.addColorStop(0,'#ffd98a');heat.addColorStop(.5,'#ff8a2a');heat.addColorStop(1,'#a02a08');
      if(!burning){ctx.fillStyle=heat;ctx.globalAlpha=(.05+.23*near*near)*pulse*arrive;open(0,W)}
      ctx.fillStyle='#050b20';for(const y of rows){ctx.globalAlpha=arrive*(burning?.6*out:.42+.14*near);ctx.fillRect(0,y-half,W-34,half*2)}
    }
    if(burning){
      if(toll){
        // The sound itself: a wall of dusk with rings in it.
        const dusk=ctx.createLinearGradient(front-10,0,front+260,0);dusk.addColorStop(0,'#2a1a5a');dusk.addColorStop(1,'#07040f');
        ctx.save();ctx.beginPath();let y=0;for(const row of rows){ctx.rect(0,y,W,row-half-y);y=row+half}ctx.rect(0,y,W,H-y);ctx.clip();
        ctx.fillStyle=dusk;ctx.globalAlpha=.78*out;ctx.beginPath();ctx.arc(W+90,H*.44,Math.max(1,W+130-front),0,Math.PI*2);ctx.fill();
        for(let i=0;i<(plain?3:7);i++){const r=W+130-front-i*46-(still?0:(h.phase*30)%46);if(r<60)continue;ctx.globalAlpha=out*(i?.34-i*.03:.95);ctx.strokeStyle=i?'#8a74e0':'#f1eaff';ctx.lineWidth=i?2:4;ctx.beginPath();ctx.arc(W+90,H*.44,r,Math.PI*.6,Math.PI*1.4);ctx.stroke()}
        ctx.restore()
      }else{
        const flash=ctx.createLinearGradient(W,0,0,0);flash.addColorStop(0,'#fff8dc');flash.addColorStop(.4,'#ffd06a');flash.addColorStop(1,'#ff7a22');ctx.fillStyle=flash;ctx.globalAlpha=(plain||still?.5:.76)*out;open(Math.max(0,front),W);
        ctx.fillStyle='#fffdf0';for(let i=0;i<(plain?10:30);i++){const y=(i*83.7+h.seed)%H;if(rows.some(row=>Math.abs(y-row)<half+3))continue;const run=W+300,x=W+100-((i*211+(still?0:h.phase*(900+(i*71)%500)))%run),long=70+(i*37)%150;if(x+long<front)continue;ctx.globalAlpha=(.24+.4*((i*13)%7)/7)*out;ctx.fillRect(Math.max(x,front),y,long,1.4+i%3)}
      }
    }
    // The edges of the way through, in the same green as every other one.
    for(const y of rows){
      for(const side of [-1,1])for(const [wide,color] of [[5,'#061523'],[2.2,'#83ffde']]){ctx.globalAlpha=arrive*out*(.7+.3*near);ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash([16,13]);ctx.lineDashOffset=still?0:-h.phase*40;ctx.beginPath();ctx.moveTo(0,y+side*half);ctx.lineTo(W-40,y+side*half);ctx.stroke()}
      ctx.setLineDash([]);
      if(!burning){const word=toll?'LIGHT':'SHADOW';ctx.globalAlpha=arrive*pulse;ctx.font='700 13px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#061523';ctx.strokeText(word,W*.5,y+5);ctx.fillStyle='#d4fff2';ctx.fillText(word,W*.5,y+5)}
      if(!toll)drawSunShield(W-30+90*(1-arrive)+(burning?90*(1-out):0),y,half,burning?1:near)
    }
    ctx.restore()
  }
  // A slab of mirror ship, edge on. Its shadow is the only cool place left.
  function drawSunShield(x,y,half,heat){
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=1;ctx.lineJoin='round';const tall=half+9,body=ctx.createLinearGradient(-20,0,22,0);
    for(const [at,c] of [[0,'#0b0f1f'],[.45,'#2a2f4a'],[.8,'#5b4a44'],[1,'#ffcf7a']])body.addColorStop(at,c);
    ctx.fillStyle=body;ctx.strokeStyle='#05070f';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-14,-tall+16);ctx.lineTo(4,-tall);ctx.lineTo(20,-tall+10);ctx.lineTo(24,0);ctx.lineTo(20,tall-10);ctx.lineTo(4,tall);ctx.lineTo(-14,tall-16);ctx.closePath();ctx.stroke();ctx.fill();
    ctx.strokeStyle='#05070f';ctx.lineWidth=2;for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(-14,k*half*.36);ctx.lineTo(21,k*half*.4);ctx.stroke()}
    ctx.fillStyle='#8f9dbd';ctx.fillRect(-14,-tall+18,2,tall*2-36);
    ctx.globalAlpha=.35+.65*heat;ctx.strokeStyle='#fff4cc';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(20,-tall+10);ctx.lineTo(24,0);ctx.lineTo(20,tall-10);ctx.stroke();ctx.restore()
  }
  function drawLoop(h){
    const still=settings.reducedMotion,near=clamp(1-h.warn/LOOP_WARN,0,1),pulse=still?.8:.6+.4*Math.sin(h.phase*(8+near*11)),arc=(k,wave,from=Math.PI,to=Math.PI*2)=>{ctx.beginPath();for(let i=0;i<=40;i++){const a=from+(to-from)*i/40,off=k+(still?0:wave*Math.sin(a*9+h.phase*7+h.seed+k));ctx.lineTo(h.x+Math.cos(a)*(h.rx+off),h.floor+Math.sin(a)*(h.ry+off))}};
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    const foot=(x,power)=>{const glow=ctx.createRadialGradient(x,H,4,x,H,62);glow.addColorStop(0,'#fff0b8');glow.addColorStop(.35,'#ff9a30');glow.addColorStop(1,'#ff5a1a00');ctx.globalAlpha=power;ctx.fillStyle=glow;ctx.fillRect(x-64,H-64,128,66)};
    if(h.warn>0){
      for(const side of [-1,1])foot(h.x+side*h.rx,(.35+.6*near)*pulse);
      ctx.strokeStyle='#1c0702';ctx.globalAlpha=.5;ctx.lineWidth=LOOP_HALF*2+6;arc(0,0);ctx.stroke();
      ctx.strokeStyle=h.color;ctx.globalAlpha=(.12+.26*near)*pulse;ctx.lineWidth=LOOP_HALF*2;arc(0,0);ctx.stroke();
      ctx.strokeStyle='#ffffff';ctx.globalAlpha=.6+.4*near*pulse;ctx.lineWidth=2;ctx.setLineDash([11,10]);arc(0,0);ctx.stroke();ctx.setLineDash([])
    }else{
      // It lights from one foot to the other.
      const age=LOOP_TIME-h.active,run=smoothStep(age/.26),fade=clamp(h.active/.4,0,1),way=h.seed%2,from=way?Math.PI*2-Math.PI*run:Math.PI,to=way?Math.PI*2:Math.PI+Math.PI*run;
      for(const side of [-1,1])foot(h.x+side*h.rx,.9*fade);
      if(!settings.clearCombat){ctx.shadowColor='#ff6a1e';ctx.shadowBlur=20}
      for(const [wide,color,alpha] of [[LOOP_HALF*2+8,'#7a1c06',.6],[LOOP_HALF*2+2,'#ff6a1c',.95],[LOOP_HALF*1.2,'#ffc04a',1],[4,'#fffbe0',1]]){ctx.globalAlpha=alpha*fade;ctx.strokeStyle=color;ctx.lineWidth=wide;arc(0,1.6,from,to);ctx.stroke();ctx.shadowBlur=0}
      ctx.lineWidth=1.6;ctx.strokeStyle='#ffd58a';for(const k of [-13,13,18]){ctx.globalAlpha=.55*fade;arc(k,3.4,from,to);ctx.stroke()}
    }
    ctx.restore()
  }
  function drawLens(h){
    const still=settings.reducedMotion,near=clamp(1-h.warn/1.4,0,1),pulse=still?.8:.6+.4*Math.sin(h.phase*(8+near*11)),from=h.warn>0?0:1-h.active/LENS_TIME,path=()=>{ctx.beginPath();for(let i=0;i<=36;i++){const p=lensAt(h,from+(1-from)*i/36);ctx.lineTo(p.x,p.y)}};
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.globalAlpha=h.warn>0?.34:.2;ctx.strokeStyle='#1c0a02';ctx.lineWidth=h.r*2;path();ctx.stroke();ctx.globalAlpha=(h.warn>0?.1+.22*near:.12)*pulse;ctx.strokeStyle=h.color;path();ctx.stroke();
    ctx.globalAlpha=h.warn>0?.6+.4*near*pulse:.5;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([3,12]);path();ctx.stroke();ctx.setLineDash([]);
    // The cone it comes down in, from a mirror out of sight.
    const top=h.x*.35+W*.6,power=h.warn>0?near*.5:1,cone=ctx.createLinearGradient(0,0,0,h.y);cone.addColorStop(0,'#fff2c000');cone.addColorStop(1,'#fff2c0');ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(settings.clearCombat?.12:.24)*power;ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(top-5,-6);ctx.lineTo(top+5,-6);ctx.lineTo(h.x+h.r*.9,h.y);ctx.lineTo(h.x-h.r*.9,h.y);ctx.closePath();ctx.fill();
    const spot=ctx.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r*2);for(const [at,c] of [[0,'#ffffff'],[.3,'#fff0b0'],[.48,'#ffb03a'],[.56,'#ff6a1c66'],[1,'#ff6a1c00']])spot.addColorStop(at,c);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=h.warn>0?.25+.55*near*pulse:1;ctx.fillStyle=spot;ctx.beginPath();ctx.arc(h.x,h.y,h.r*2,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=h.warn>0?.8:1;for(const [wide,color] of [[5,'#1c0a02'],[2.2,'#fffbe6']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,Math.PI*2);ctx.stroke()}
    ctx.restore()
  }
  // A torn piece of mirror sail, still in its frame. It flashes each time it turns to face the sun.
  function drawFoil(h){
    const r=h.r*1.12,noise=i=>{const n=Math.sin((i+1)*12.9898+h.seed*4.1)*43758.5453;return n-Math.floor(n)},still=settings.reducedMotion,face=still?.7:Math.cos(h.rot*1.3+h.seed),flat=.5+.5*Math.abs(face),bright=Math.max(0,face),bow=r*.24;
    ctx.save();ctx.translate(h.x,h.y);ctx.rotate(.5*Math.sin(h.rot*.8+h.seed)+.3);ctx.scale(flat,1);ctx.lineJoin='round';ctx.lineCap='round';
    // Four corners, one of them ripped away.
    const rip=Math.floor(noise(3)*2),outline=()=>{ctx.beginPath();ctx.moveTo(-r,-r*.86);ctx.quadraticCurveTo(0,-r*.86-bow,r*(rip?1:.3),-r*.9);if(!rip){ctx.lineTo(r*.42,-r*.42);ctx.lineTo(r*.62,-r*.5);ctx.lineTo(r*.96,-r*.1)}ctx.lineTo(r*.92,r*(rip?.12:.84));if(rip){ctx.lineTo(r*.5,r*.26);ctx.lineTo(r*.58,r*.62);ctx.lineTo(r*.2,r*.8)}ctx.quadraticCurveTo(-r*.2,r*.92-bow,-r*.94,r*.9);ctx.lineTo(-r*.78,r*.34);ctx.lineTo(-r*1.02,r*.1);ctx.closePath()};
    ctx.strokeStyle='#160a04';ctx.lineWidth=5.5;outline();ctx.stroke();ctx.fillStyle='#4a2612';ctx.fill();
    ctx.save();outline();ctx.clip();const cell=r*.5,tones=['#8a4f1f','#c98a34','#ffcf70','#fff3c6'];
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){const tone=noise(i*7+j*3+5)*1.9+bright*2.2-.2;if(noise(i*5+j*11+9)<.1)continue;ctx.fillStyle=tones[clamp(Math.floor(tone),0,3)];ctx.fillRect(-r*1.1+i*cell+1.3,-r*1.2+j*cell+1.3,cell-2.6,cell-2.6)}ctx.restore();
    ctx.strokeStyle=bright>.6?'#ffffff':'#ffe6a6';ctx.lineWidth=2;outline();ctx.stroke();
    // A snapped stay, still trailing.
    ctx.strokeStyle='#160a04';ctx.lineWidth=3.6;const line=()=>{ctx.beginPath();ctx.moveTo(r*.9,r*.1);ctx.quadraticCurveTo(r*1.5,r*.1+5*Math.sin(h.phase*3+h.seed),r*1.9,r*.5);ctx.stroke()};line();ctx.strokeStyle='#d8a860';ctx.lineWidth=1.5;line();
    ctx.restore()
  }
  // How full the emitter is, and how clearly Mara still comes through. Both only report.
  function drawSunGauge(){
    const look=stageZone()?.sunlight;if(!look||!player||stageIntro>1||bossLab&&!bossLabLevel)return;
    const still=settings.reducedMotion,awake=sunlight.awake,y=H-19,voice=awake>.45?'#8ff5e6':'#b3a2ff',left=121,mid=left+126;
    ctx.save();ctx.globalAlpha=clamp(1-stageIntro,0,1);ctx.lineJoin='round';
    ctx.fillStyle='#050811c4';ctx.fillRect(left-8,y-11,280,22);ctx.fillStyle=voice;ctx.fillRect(left-8,y-11,2,22);
    ctx.font='700 10px Oxanium, sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText('MARA',left,y+1);
    // Her voice: tall and quick while she is awake, long and flat when she is not.
    ctx.strokeStyle=voice;ctx.lineWidth=1.7;ctx.beginPath();
    for(let i=0;i<=64;i++){const u=i/64,at=still?0:t,talk=.45+.55*Math.sin(u*9-at*2.3)*Math.sin(u*4.1+at*1.3),tall=.8+8*awake*awake;ctx.lineTo(left+34+u*80,y+Math.sin(u*(12+34*awake)-at*(3+13*awake))*tall*talk*Math.sin(u*Math.PI))}ctx.stroke();
    ctx.fillStyle=sunlight.lit>.2?'#fff6cf':'#ffd27a';ctx.fillText('EMITTER',mid,y+1);
    const cells=8,full=sunlight.charge*cells;for(let i=0;i<cells;i++){const on=clamp(full-i,0,1),x=mid+50+i*8;ctx.fillStyle='#3a2a16';ctx.fillRect(x,y-5,6,10);if(on>0){ctx.fillStyle=sunlight.lit>.2?'#fffbe6':'#ffc24a';ctx.fillRect(x,y-5,6*on,10)}}
    ctx.fillStyle='#ffe9b8';ctx.textAlign='right';ctx.fillText(Math.round(sunlight.charge*100)+'%',left+268,y+1);ctx.restore()
  }
  // What time it is where Mara is. The hours go by faster and faster.
  function drawKiteClock(){
    const look=stageZone()?.clock;if(!look||!player||stageIntro>1||bossLab&&!bossLabLevel)return;
    const now=kiteClock.now,hour=Math.floor(now+1e-6),minute=Math.min(59,Math.max(0,Math.floor((now-hour)*60+1e-6))),stopped=now>=28,race=kiteClock.race,left=121,y=H-19,color=stopped?'#ffffff':race>.2?'#ffc76a':'#c9dcff';
    ctx.save();ctx.globalAlpha=clamp(1-stageIntro,0,1);ctx.fillStyle='#050811c4';ctx.fillRect(left-8,y-11,280,22);ctx.fillStyle=color;ctx.fillRect(left-8,y-11,2,22);
    ctx.textBaseline='middle';ctx.textAlign='left';ctx.font='700 10px Oxanium, sans-serif';ctx.fillText('KITE STATION',left,y+1);
    // A small face with two hands, for how fast it goes.
    const cx=left+92,turn=now*Math.PI*2;ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(cx,y,8,0,Math.PI*2);ctx.moveTo(cx,y);ctx.lineTo(cx+Math.sin(turn)*6.4,y-Math.cos(turn)*6.4);ctx.moveTo(cx,y);ctx.lineTo(cx+Math.sin(turn/12)*4,y-Math.cos(turn/12)*4);ctx.stroke();
    ctx.font='700 17px Oxanium, sans-serif';ctx.fillText(hour%24+':'+String(minute).padStart(2,'0'),left+108,y+1);
    for(let i=0;i<7;i++){const on=clamp(now-21-i,0,1),x=left+168+i*14;ctx.fillStyle='#1d2740';ctx.fillRect(x,y-4,11,8);if(on>0){ctx.fillStyle=color;ctx.fillRect(x,y-4,11*on,8)}}
    ctx.restore()
  }
  function drawPocket(h){
    const still=settings.reducedMotion,clear=settings.clearCombat,held=inPocket(h,player);ctx.save();ctx.translate(h.x,h.y);
    const glass=ctx.createRadialGradient(0,0,h.r*.2,0,0,h.r);glass.addColorStop(0,'#fff0c800');glass.addColorStop(.72,'#e8c88a22');glass.addColorStop(1,'#ffdf9a66');ctx.globalAlpha=clear?.5:1;ctx.fillStyle=glass;ctx.beginPath();ctx.arc(0,0,h.r,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;for(const [wide,color] of [[6,'#0a0818aa'],[held?3:2,held?'#ffffff':'#ffe6b0']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.arc(0,0,h.r,0,Math.PI*2);ctx.stroke()}
    // The face of a clock, and hands that hardly move.
    ctx.globalAlpha=.75;ctx.strokeStyle='#ffe6b0';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<60;i++){const a=i/60*Math.PI*2,long=i%5?5:13;ctx.moveTo(Math.cos(a)*(h.r-6),Math.sin(a)*(h.r-6));ctx.lineTo(Math.cos(a)*(h.r-6-long),Math.sin(a)*(h.r-6-long))}ctx.stroke();
    const turn=h.seed+(still?0:h.phase*.16);ctx.globalAlpha=.34;ctx.lineCap='round';for(const [a,long,wide] of [[turn,.74,3],[turn/12+1,.48,5]]){ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(-Math.sin(a)*12,Math.cos(a)*12);ctx.lineTo(Math.sin(a)*h.r*long,-Math.cos(a)*h.r*long);ctx.stroke()}
    ctx.globalAlpha=.9;ctx.font='700 11px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#0a0818';ctx.strokeText('SLOW TIME',0,h.r-30);ctx.fillStyle='#fff0c8';ctx.fillText('SLOW TIME',0,h.r-30);ctx.restore()
  }
  function handShape(long){
    // Counterweight, thin arm, open heart, point.
    ctx.beginPath();ctx.moveTo(-5,30);ctx.lineTo(-4,-long*.62);ctx.quadraticCurveTo(-24,-long*.7,-12,-long*.79);ctx.quadraticCurveTo(-5,-long*.84,0,-long);ctx.quadraticCurveTo(5,-long*.84,12,-long*.79);ctx.quadraticCurveTo(24,-long*.7,4,-long*.62);ctx.lineTo(5,30);ctx.closePath()
  }
  function drawHand(h){
    const near=clamp(1-h.warn/1.5,0,1),ready=h.warn<=0,pulse=settings.reducedMotion?.85:.65+.35*Math.sin(h.phase*(8+near*8)),next=Math.min(HAND_TICKS,ready?h.n+(h.time>HAND_SNAP?1:0):1),here=ready?h.at:handAngle(h,0),goal=handAngle(h,next),leaving=h.n>HAND_TICKS;
    ctx.save();ctx.translate(h.x,h.y);if(h.top)ctx.scale(1,-1);ctx.lineJoin='round';ctx.lineCap='round';
    if(!leaving){
      // The dial it runs on, and the slice it is about to cross.
      const a0=-1.2-Math.PI/2,a1=1.2-Math.PI/2;ctx.globalAlpha=.75;ctx.strokeStyle='#160d04';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,h.long+7,a0,a1);ctx.stroke();ctx.strokeStyle='#ffe6b0';ctx.lineWidth=2;ctx.setLineDash([10,9]);ctx.beginPath();ctx.arc(0,0,h.long+7,a0,a1);ctx.stroke();ctx.setLineDash([]);
      ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<=HAND_TICKS;i++){const a=handAngle(h,i)-Math.PI/2;ctx.moveTo(Math.cos(a)*(h.long+2),Math.sin(a)*(h.long+2));ctx.lineTo(Math.cos(a)*(h.long+18),Math.sin(a)*(h.long+18))}ctx.stroke();
      if(goal!==here){
        ctx.globalAlpha=.36;ctx.fillStyle='#1a0a02';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,h.long,here-Math.PI/2,goal-Math.PI/2,goal<here);ctx.closePath();ctx.fill();ctx.globalAlpha=.24*pulse;ctx.fillStyle='#ff9a3c';ctx.fill();
        ctx.save();ctx.rotate(goal);handShape(h.long);ctx.globalAlpha=.9*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.setLineDash([7,6]);ctx.stroke();ctx.setLineDash([]);ctx.restore()
      }
    }
    ctx.rotate(here);ctx.globalAlpha=ready?1:.4+.5*near;handShape(h.long);ctx.strokeStyle='#120a04';ctx.lineWidth=7;ctx.stroke();
    const brass=ctx.createLinearGradient(-14,0,14,0);brass.addColorStop(0,'#fff2c4');brass.addColorStop(.42,'#e0aa4a');brass.addColorStop(1,'#6a4014');ctx.fillStyle=brass;ctx.fill();ctx.strokeStyle='#fff6dc';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='#1a1024';ctx.beginPath();ctx.ellipse(0,-h.long*.725,6,h.long*.045,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()
  }
  function drawInfall(h){
    const calm=settings.reducedMotion;ctx.save();ctx.lineJoin='round';
    if(h.warn>0){
      const near=clamp(1-h.warn/1.4,0,1),pulse=calm?.85:.62+.38*Math.sin(h.phase*(9+near*10));
      const row=ctx.createLinearGradient(0,0,W*.9,0);row.addColorStop(0,'#04061c');row.addColorStop(1,'#04061c00');ctx.globalAlpha=.62;ctx.fillStyle=row;ctx.fillRect(0,h.y-h.r-3,W*.9,h.r*2+6);
      row.addColorStop(0,h.color);const tint=ctx.createLinearGradient(0,0,W*.8,0);tint.addColorStop(0,h.color);tint.addColorStop(1,h.color+'00');ctx.globalAlpha=(.16+.26*near)*pulse;ctx.fillStyle=tint;ctx.fillRect(0,h.y-h.r,W*.8,h.r*2);
      ctx.globalAlpha=.5+.5*near*pulse;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.setLineDash([12,10]);ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(0,h.y+side*h.r);ctx.lineTo(W*.72,h.y+side*h.r)}ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#ffffff';for(let i=0;i<4;i++){const x=16+i*24+(calm?0:(h.phase*50)%24);ctx.beginPath();ctx.moveTo(x,h.y-9);ctx.lineTo(x+11,h.y);ctx.lineTo(x,h.y+9);ctx.lineTo(x+4,h.y);ctx.closePath();ctx.fill()}
    }else{
      // A torn piece of a ship. The end nearer the hole falls faster, so it is pulled out like thread.
      const r=h.r,long=60+h.run*.1,noise=i=>{const n=Math.sin((i+1)*12.9898+h.seed*4.1)*43758.5453;return n-Math.floor(n)};ctx.translate(h.x,h.y);if(!calm)ctx.rotate(.05*Math.sin(h.phase*5+h.seed));
      const tail=ctx.createLinearGradient(-190,0,-20,0);tail.addColorStop(0,h.color+'00');tail.addColorStop(1,h.color);ctx.globalAlpha=.5;ctx.fillStyle=tail;ctx.beginPath();ctx.moveTo(-20,-r*.7);ctx.lineTo(-190,-3);ctx.lineTo(-190,3);ctx.lineTo(-20,r*.7);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
      const half=x=>x<6?r*(.86+.14*Math.min(1,(x+36)/12)):Math.max(1.2,r*Math.pow(1-(x-6)/long,1.9)),hull=()=>{ctx.beginPath();for(let i=0;i<=6;i++)ctx.lineTo(-36+9*noise(i)*(i%2?1:-.6),-r*.86+i/6*r*1.72);for(let i=0;i<=16;i++){const x=-30+i/16*(36+long);ctx.lineTo(x,half(x)*(i%4===2?.74:1))}for(let i=16;i>=0;i--){const x=-30+i/16*(36+long);ctx.lineTo(x,-half(x)*(i%5===3?.78:1))}ctx.closePath()};
      hull();ctx.strokeStyle='#05060f';ctx.lineWidth=6;ctx.stroke();const metal=ctx.createLinearGradient(0,-r,0,r);metal.addColorStop(0,'#b9c8ea');metal.addColorStop(.24,'#5d6996');metal.addColorStop(.6,'#2b3156');metal.addColorStop(1,'#12142c');ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='#eef6ff';ctx.lineWidth=1.8;ctx.stroke();
      ctx.strokeStyle='#0b0d20';ctx.lineWidth=1.5;ctx.beginPath();for(const x of [-20,-6,9,25]){ctx.moveTo(x,-half(x)*.86);ctx.lineTo(x+3,half(x)*.86)}ctx.moveTo(-32,-r*.2);ctx.lineTo(18,-r*.12);ctx.stroke();
      ctx.fillStyle='#ffc46a';for(let i=0;i<4;i++)if(noise(i+40)>.3)ctx.fillRect(-27+i*9,r*.1,4.5,3.4);
      // Smaller pieces that let go of it.
      ctx.fillStyle='#8fa0cc';for(let i=0;i<4;i++){const x=-52-i*22-12*noise(i+9),y=(noise(i+14)-.5)*r*2.1;ctx.fillRect(x,y,7+5*noise(i),3+2*noise(i+4))}
    }
    ctx.restore()
  }
  function drawMoon(h){
    const w=h.host;
    if(h.first&&!w.dead){ctx.save();for(const [wide,color,dash] of [[5,'#07051aaa',[]],[1.8,'#e6dcff',[9,8]]]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash(dash);ctx.beginPath();ctx.arc(w.x,w.y,MOON_REACH,0,Math.PI*2);ctx.stroke()}ctx.restore()}
    drawFallingRock(h)
  }
  function drawGear(h){
    const teeth=18,r=h.r,calm=settings.reducedMotion;ctx.save();ctx.lineJoin='round';
    if(h.warn>0||h.x>W+r*.6){
      // The part of the lane it will take, before it arrives.
      const high=h.top?h.y+r:H-h.y+r,y=h.top?high:H-high,pulse=calm?.85:.65+.35*Math.sin(h.phase*9),shade=ctx.createLinearGradient(W,0,W*.3,0);shade.addColorStop(0,'#ffb04a');shade.addColorStop(1,'#ffb04a00');
      ctx.globalAlpha=.2*pulse;ctx.fillStyle=shade;ctx.fillRect(W*.3,h.top?0:y,W*.7,high);ctx.globalAlpha=.9*pulse;for(const [wide,color] of [[5,'#160c04'],[2,'#ffffff']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash([13,10]);ctx.beginPath();ctx.moveTo(W*.4,y);ctx.lineTo(W,y);ctx.stroke()}ctx.setLineDash([]);
      ctx.fillStyle='#ffffff';for(let i=0;i<3;i++){const x=W-24-i*24-(calm?0:(h.phase*46)%24),mid=h.top?high*.5+18:H-high*.5;ctx.beginPath();ctx.moveTo(x,mid-9);ctx.lineTo(x-11,mid);ctx.lineTo(x,mid+9);ctx.lineTo(x-4,mid);ctx.closePath();ctx.fill()}
    }
    if(h.x<W+r+20){
      ctx.globalAlpha=1;ctx.translate(h.x,h.y);ctx.rotate(calm?0:h.turn);
      const cog=()=>{ctx.beginPath();for(let i=0;i<teeth;i++){const a=i/teeth*Math.PI*2,step=Math.PI*2/teeth;for(const [k,q] of [[0,.9],[.24,.9],[.32,1],[.68,1],[.76,.9]])ctx.lineTo(Math.cos(a+step*k)*r*q,Math.sin(a+step*k)*r*q)}ctx.closePath()};
      cog();ctx.strokeStyle='#120a04';ctx.lineWidth=8;ctx.stroke();const brass=ctx.createRadialGradient(0,0,r*.2,0,0,r);brass.addColorStop(0,'#3a2410');brass.addColorStop(.7,'#7a4f1c');brass.addColorStop(.9,'#c08a38');brass.addColorStop(1,'#f0c468');ctx.fillStyle=brass;ctx.fill();ctx.strokeStyle='#fff0c0';ctx.lineWidth=2;ctx.stroke();
      // Windows between the spokes.
      ctx.fillStyle='#0c0714';for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.1,b=(i+1)/6*Math.PI*2-.1;ctx.beginPath();ctx.arc(0,0,r*.7,a,b);ctx.arc(0,0,r*.32,b-.08,a+.08,true);ctx.closePath();ctx.fill();ctx.strokeStyle='#e0aa54';ctx.lineWidth=1.6;ctx.stroke()}
      ctx.fillStyle='#ffdf96';for(let i=0;i<12;i++){const a=i/12*Math.PI*2;ctx.beginPath();ctx.arc(Math.cos(a)*r*.8,Math.sin(a)*r*.8,3,0,Math.PI*2);ctx.fill()}
      ctx.fillStyle='#d9a24a';ctx.strokeStyle='#120a04';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r*.17,0,Math.PI*2);ctx.fill();ctx.stroke()
    }
    ctx.restore()
  }
  function drawHorizon(h){
    const calm=settings.reducedMotion,swell=horizonSwell(h),line=k=>{ctx.beginPath();for(let y=-10;y<=H+10;y+=20)ctx.lineTo(horizonAt(h,y,k),y)};ctx.save();ctx.lineJoin='round';
    if(h.warn>0||swell<1&&h.active>HORIZON_TIME-1.35){
      const near=clamp(1-h.warn/h.full,0,1),pulse=calm?.85:.62+.38*Math.sin(h.phase*(7+near*9));
      ctx.globalAlpha=.34*pulse;line(1);ctx.lineTo(W+20,H+10);ctx.lineTo(W+20,-10);ctx.closePath();ctx.fillStyle='#04010a';ctx.fill();ctx.globalAlpha=.14*pulse;ctx.fillStyle='#ff9a3c';ctx.fill();
      ctx.globalAlpha=.95;for(const [wide,color] of [[6,'#0a0410'],[2.4,'#ffffff']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash(wide>3?[]:[14,11]);line(1);ctx.stroke()}ctx.setLineDash([])
    }
    if(swell>0){
      line(swell);ctx.lineTo(W+30,H+10);ctx.lineTo(W+30,-10);ctx.closePath();ctx.globalAlpha=1;ctx.fillStyle='#020105';ctx.fill();
      ctx.globalCompositeOperation='lighter';for(const [wide,color,a] of [[46,'#ff6a1c',.13],[24,'#ff8a2c',.22],[11,'#ffb85a',.5]]){ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=wide;line(swell);ctx.stroke()}ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.strokeStyle='#fff4d6';ctx.lineWidth=3;line(swell);ctx.stroke()
    }
    // Everything loose slides the same way.
    const pull=h.warn>0?.4:swell;ctx.strokeStyle='#ffe0b0';ctx.lineCap='round';for(let i=0;i<(settings.clearCombat?10:26);i++){const run=W+160,x=((i*91+(calm?0:h.phase*(170+(i*37)%160)))%run)-80,y=52+(i*157.3)%(H-90),long=(34+(i*17)%46)*(.5+pull*.6);if(x>horizonAt(h,y,swell))continue;ctx.globalAlpha=(.2+.4*((i*29)%10)/10)*pull;ctx.lineWidth=1.2+(i%3)*.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+long,y+(H/2-y)*.06);ctx.stroke()}
    ctx.globalAlpha=.9*pull;ctx.strokeStyle='#fff6ee';ctx.lineWidth=2.6;for(let i=0;i<3;i++){const x=player.x+40+i*10;ctx.beginPath();ctx.moveTo(x,player.y-9);ctx.lineTo(x+7,player.y);ctx.lineTo(x,player.y+9);ctx.stroke()}
    ctx.restore()
  }
  function drawHerd(h){
    const calm=settings.reducedMotion,near=clamp(1-h.warn/HERD_WARN,0,1),pulse=calm?.85:.6+.4*Math.sin(h.phase*(8+near*8));ctx.save();ctx.lineJoin='round';
    if(h.gap>0&&h.active>HERD_OUT){
      const passed=h.x>player.x+36?.35:1;ctx.globalAlpha=.16*passed;ctx.fillStyle='#8dffcf';ctx.fillRect(0,h.gap-42,h.reach+40,84);ctx.globalAlpha=.95*passed;for(const [wide,color] of [[4.6,'#04140f'],[2,'#8dffcf']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.setLineDash([12,9]);ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(0,h.gap+side*42);ctx.lineTo(h.reach+40,h.gap+side*42)}ctx.stroke()}ctx.setLineDash([]);
      ctx.font='700 11px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#04140f';ctx.strokeText('GAP',34,h.gap+4);ctx.fillStyle='#c9ffe9';ctx.fillText('GAP',34,h.gap+4)
    }
    if(h.warn>0){ctx.globalAlpha=(.55+.45*near)*pulse;for(const ship of h.ships){for(const [wide,color] of [[6,'#140a04'],[2.8,'#ffcf8a']]){ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();for(const x of [12,24]){ctx.moveTo(x,ship.y-9);ctx.lineTo(x+9,ship.y);ctx.lineTo(x,ship.y+9)}ctx.stroke()}}}
    else for(const ship of h.ships){
      if(ship.hp<=0||ship.x<-50||!Number.isFinite(ship.at))continue;
      const wake=ctx.createLinearGradient(ship.x-88,0,ship.x-12,0);wake.addColorStop(0,'#8ac8ff00');wake.addColorStop(1,'#cfeaff');ctx.globalAlpha=.5;ctx.fillStyle=wake;ctx.beginPath();ctx.moveTo(ship.x-12,ship.at-5);ctx.lineTo(ship.x-88,ship.at);ctx.lineTo(ship.x-12,ship.at+5);ctx.closePath();ctx.fill();
      // The air they push ahead of them.
      ctx.globalAlpha=h.active>HERD_OUT?.85:.3;ctx.strokeStyle='#ffe2b0';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(ship.x-6,ship.at,33,-.72,.72);ctx.stroke();
      ctx.globalAlpha=1;ctx.save();ctx.translate(ship.x,ship.at);ctx.scale(-1.12,1.12);drawEnemySprite(ship.look);ctx.restore()
    }
    ctx.restore()
  }
  // The ship as the relay remembers it: the right shape, turned around, and badly stored.
  let echoSheet=null,echoPaint=-1;
  function echoArt(){
    const row=skinIndex();
    if(echoPaint!==row){echoSheet=null;echoPaint=row}
    if(echoSheet||!spriteAtlas.complete||!spriteAtlas.naturalWidth)return echoSheet;
    const c=document.createElement('canvas');c.width=192;c.height=152;const b=c.getContext('2d');if(!b)return null;
    b.translate(96,76);b.scale(-2,2);if(!paintFighter(b,row,0,0,true)&&!atlasCell(0,0,0,0,88,70,1,'none',b))return null;
    b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-atop';b.globalAlpha=.5;b.fillStyle='#c98cff';b.fillRect(0,0,192,152);echoSheet=c;return c
  }
  function drawEcho(h){
    const art=echoArt(),calm=settings.reducedMotion,on=h.warn>0?clamp(1-h.warn/1.35,0,1)*.7:clamp(h.active/.45,0,1),tear=h.warn>0?9:h.jolt>0?8:2.2;ctx.save();
    // A pale thread runs back along the row it is about to use.
    ctx.globalAlpha=.34*on;ctx.strokeStyle='#d3a6ff';ctx.lineWidth=1.4;ctx.setLineDash([4,9]);ctx.beginPath();ctx.moveTo(h.x-44,h.y);ctx.lineTo(h.x-250,h.y);ctx.stroke();ctx.setLineDash([]);
    if(!settings.clearCombat){const halo=ctx.createRadialGradient(h.x,h.y,8,h.x,h.y,66);halo.addColorStop(0,'#1a0838');halo.addColorStop(.55,'#8a45e8aa');halo.addColorStop(1,'#b777ff00');ctx.globalAlpha=.85*on;ctx.fillStyle=halo;ctx.fillRect(h.x-68,h.y-68,136,136)}
    ctx.globalAlpha=on;
    if(art)for(let i=0;i<19;i++){
      const n=Math.sin((i+1)*12.9898+Math.floor(h.phase*11)*4.1414)*43758.5453,slip=calm?0:Math.pow(Math.abs(n-Math.floor(n)-.5)*2,5)*tear*(i%2?1:-1);
      ctx.globalAlpha=on*(i%3===2?.72:1);ctx.drawImage(art,0,i*8,192,8,h.x-58+slip,h.y-46+i*4.8,116,4.8)
    }else{ctx.fillStyle='#d9b4ff';ctx.beginPath();ctx.moveTo(h.x-26,h.y);ctx.lineTo(h.x+16,h.y-15);ctx.lineTo(h.x+8,h.y);ctx.lineTo(h.x+16,h.y+15);ctx.closePath();ctx.fill()}
    ctx.globalAlpha=.8*on;ctx.strokeStyle='#f0dcff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(h.x,h.y,58,-.6,.6);ctx.moveTo(h.x+Math.cos(Math.PI-.6)*58,h.y+Math.sin(Math.PI-.6)*58);ctx.arc(h.x,h.y,58,Math.PI-.6,Math.PI+.6);ctx.stroke();
    if(h.warn>0||h.active>ECHO_TIME-1.6){ctx.font='700 11px Oxanium, sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#0a0618';ctx.strokeText('YOUR ECHO',h.x,h.y+66);ctx.fillStyle='#f0dcff';ctx.fillText('YOUR ECHO',h.x,h.y+66)}
    ctx.restore()
  }
  function drawSleeper(h){
    const x=h.x+(h.sway||0),beat=biomes?.pulse?.(biomeView())||0,stir=h.stir>0&&!settings.reducedMotion?Math.sin(h.stir*34)*2.2*h.stir:0,rx=26,ry=42;if(x>W+60||x<-60)return;
    ctx.save();ctx.lineCap='round';ctx.strokeStyle='#17110b';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(h.x-10,-6);ctx.quadraticCurveTo(h.x+16,h.y*.5,x,h.y-ry-8);ctx.stroke();ctx.strokeStyle='#a88a58';ctx.lineWidth=2.6;ctx.stroke();
    ctx.translate(x+stir,h.y);
    if(!settings.clearCombat){const halo=ctx.createRadialGradient(0,0,14,0,0,74);halo.addColorStop(0,'#ffc05a');halo.addColorStop(1,'#ffc05a00');ctx.globalAlpha=.2+.34*beat;ctx.fillStyle=halo;ctx.fillRect(-76,-76,152,152);ctx.globalAlpha=1}
    const glass=ctx.createRadialGradient(-4,-6,4,0,0,44);glass.addColorStop(0,'#ffe9ae');glass.addColorStop(.55,h.stir>0?'#ffcf74':'#f0a840');glass.addColorStop(1,'#9a5418');
    ctx.fillStyle=glass;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    const who=biomes?.asleep?.();if(who){const size=h.grown||1;ctx.save();ctx.scale((h.way||1)*size,size);ctx.imageSmoothingEnabled=true;ctx.drawImage(who,-25,-44+(1-size)*20+(settings.reducedMotion?0:beat*.8),50,90);ctx.restore()}
    ctx.strokeStyle='#120c07';ctx.lineWidth=4.6;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#fff3cc';ctx.lineWidth=1.8;ctx.stroke();
    ctx.globalAlpha=.8;ctx.strokeStyle='#ffffff';ctx.lineWidth=2.6;ctx.beginPath();ctx.ellipse(0,0,rx*.72,ry*.76,0,Math.PI*.93,Math.PI*1.24);ctx.stroke();ctx.globalAlpha=1;
    for(const way of [-1,1]){
      ctx.save();ctx.scale(1,way);ctx.fillStyle='#4b3b26';ctx.strokeStyle='#d9b878';ctx.lineWidth=1.3;
      for(const [from,tip] of [[-22,-17],[-9,0],[4,17]]){ctx.beginPath();ctx.moveTo(from*.5,-ry-5);ctx.quadraticCurveTo(from*1.15,-ry+6,tip,-ry+19);ctx.quadraticCurveTo(from+20,-ry+5,from*.5+11,-ry-5);ctx.closePath();ctx.fill();ctx.stroke()}
      ctx.restore()
    }
    ctx.restore()
  }
  function drawStageHazards(){
    for(const h of stageHazards)if(h.type==='pocket'&&!h.dead)drawPocket(h);
    for(const h of stageHazards){
      if(h.dead)continue;
      if(h.type==='bell-buoy')drawDeployedBellBuoy(h);
      else if(h.type==='whip'||h.type==='static'||h.type==='reach'||h.variant==='satellite'||h.variant==='cableice'){if(storyLevel?.art===tetherArt&&tetherArt)tetherArt.hazard(ctx,h,storyLevel,player,{calm:settings.reducedMotion,clear:settings.clearCombat})}
      else if(['derelict','reactor','guardmine','swing','spark'].includes(h.type)){if(storyLevel?.art===embassyArt&&embassyArt)embassyArt.hazard(ctx,h,storyLevel,player,{calm:settings.reducedMotion,clear:settings.clearCombat})}
      else if(['dart','box','wash','fuel','drum'].includes(h.type)){if(exodusIn())exodusArt.hazard(ctx,h,storyLevel,player,{calm:settings.reducedMotion,clear:settings.clearCombat})}
      else if(['watch','bulkhead','clean','pod'].includes(h.type)||h.variant==='floe'){if(storyLevel?.art===vigilArt&&vigilArt)vigilArt.hazard(ctx,h,storyLevel,player,{calm:settings.reducedMotion,clear:settings.clearCombat})}
      else if(h.type==='debris'&&h.variant==='jelly')drawStinger(h);
      else if(h.type==='debris'&&h.variant==='foil')drawFoil(h);
      else if(h.type==='ray')drawRay(h);
      else if(h.type==='storm')drawStorm(h);
      else if(h.type==='cue')drawCue(h);
      else if(h.type==='taps')drawTaps(h);
      else if(h.type==='debris'&&h.variant==='arc')drawArcPiece(h);
      else if(h.type==='loop')drawLoop(h);
      else if(h.type==='lens')drawLens(h);
      else if(h.type==='debris')drawSalvage(h);
      else if(h.type==='fall')drawFallingRock(h);
      else if(h.type==='spear')drawCrystalSpear(h);
      else if(h.type==='gust')(h.flow?drawBreath:drawDraft)(h);
      else if(h.type==='runner')drawRunaway(h);
      else if(h.type==='walker')drawHarvester(h);
      else if(h.type==='saw')drawSaw(h);
      else if(h.type==='strike')drawStrike(h);
      else if(h.type==='sleeper')drawSleeper(h);
      else if(h.type==='hand')drawHand(h);
      else if(h.type==='infall')drawInfall(h);
      else if(h.type==='moon')drawMoon(h);
      else if(h.type==='gear')drawGear(h);
      else if(h.type==='horizon')drawHorizon(h);
      else if(h.type==='herd')drawHerd(h);
      else if(h.type==='claw')drawClaw(h);
      else if(h.type==='tide')drawTide(h);
      else if(h.type==='egg')drawEgg(h);
      else if(h.type==='dish')drawDish(h);
      else if(h.type==='ring')drawRing(h);
      else if(h.type==='mast')drawMast(h);
      else if(h.type==='ladder')kiteArt?.ladder(ctx,h,settings.reducedMotion);
      else if(h.type==='cell')drawCell(h);
      else if(h.type==='gate')drawPassage(h);
      else if(h.type==='beam')drawRefractionLine(h,h.warn>0);
      else if(h.type==='well'){ctx.save();drawGravityWell(h);ctx.restore()}
    }
  }
  // Keep the scenery at the edge of the flight lane and scroll whole objects.
  // The index belongs to a world cell so the silhouettes never change on wrap.
  function drawStageForeground(){
    if(biomes&&currentStage().zones&&biomes.near(biomeView()))return;
    const stage=currentStage(),kind=stage.hazard;
    const travel=settings.reducedMotion?0:scroll*stage.scroll;
    ctx.save();
    for(const edge of [0,1]){
      ctx.save();if(edge){ctx.translate(0,H);ctx.scale(1,-1)}
      const offset=travel*(edge?.76:.94),pitch=166,base=Math.floor(offset/pitch);
      const shade=ctx.createLinearGradient(0,0,0,63);
      shade.addColorStop(0,stage.silhouette+'de');shade.addColorStop(1,stage.silhouette+'00');
      ctx.fillStyle=shade;ctx.fillRect(0,0,W,63);
      for(let i=base-1;i<=base+7;i++){
        const id=i+13+edge*5,v=(id*37+stage.id*17)%11,x=i*pitch-offset;
        if(v<3||x<-160||x>W+70)continue;
        const length=54+v*8,height=9+v*2.7;
        ctx.save();ctx.translate(x,0);ctx.globalAlpha=.8;
        ctx.fillStyle=stage.silhouette;ctx.strokeStyle=stage.accent+'34';ctx.lineWidth=1;
        if(kind==='prism'){
          for(let j=0;j<4;j++){
            const dx=j*21,dy=height*(1.44-j*.27);
            ctx.beginPath();ctx.moveTo(dx,-2);ctx.lineTo(dx+7,dy);ctx.lineTo(dx+19,dy*.58);ctx.lineTo(dx+29,-2);ctx.fill();ctx.stroke()
          }
        }else if(kind==='maw'||kind==='vine'||kind==='current'){
          ctx.lineWidth=4;ctx.strokeStyle=stage.silhouette;
          for(let j=0;j<3;j++){
            ctx.beginPath();ctx.moveTo(-15,-4);ctx.bezierCurveTo(22,height+j*6,length-35,-8,length,height*.57-j*6);ctx.stroke()
          }
          ctx.fillStyle=stage.accent+'32';ctx.beginPath();ctx.ellipse(length*.35,height*.58,4,1.4,-.1,0,Math.PI*2);ctx.fill()
        }else if(kind==='gravity'||kind==='flare'){
          ctx.strokeStyle=stage.silhouette;ctx.lineWidth=6;
          ctx.beginPath();ctx.arc(56,-60,64+height*.65,.76,2.18);ctx.stroke();
          ctx.strokeStyle=stage.accent+'38';ctx.lineWidth=1;
          ctx.beginPath();ctx.arc(56,-60,69+height*.65,.76,2.18);ctx.stroke()
        }else{
          ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(8,height*.6);ctx.lineTo(34,height*.6);ctx.lineTo(46,height);
          ctx.lineTo(length-15,height);ctx.lineTo(length,-2);ctx.closePath();ctx.fill();ctx.stroke();
          ctx.fillStyle=stage.accent+'60';ctx.fillRect(48,height-5,7+v,1.4);ctx.fillRect(58+v,height-5,3,1.4);
          ctx.fillStyle=stage.silhouette;ctx.fillRect(11,0,3,height+v);ctx.fillRect(17,0,2,height-3)
        }
        ctx.restore()
      }
      ctx.restore()
    }
    ctx.restore()
  }
  function drawStageTitle(){
    if(bossLab)return;
    const stage=currentStage();
    if(stageIntro>0){
      const age=5.2-stageIntro,alpha=Math.min(1,age*1.8,stageIntro/1.15);
      const dispatch=runMode==='story'&&!trainingSession&&!radioCalls()?.some(call=>call.on==='start')&&stage.dispatch;
      const x=44,y=110,w=475,h=dispatch?147:97,plate=ctx.createLinearGradient(x,0,x+w,0);
      ctx.save();ctx.globalAlpha=alpha*clamp(Math.max((player.y-221)/43,(player.x-491)/52),.24,1);
      plate.addColorStop(0,'#02050de8');plate.addColorStop(.86,'#02050dbf');plate.addColorStop(1,'#02050d00');
      ctx.fillStyle=plate;ctx.fillRect(x-14,y-25,w,h);
      ctx.fillStyle=stage.accent;ctx.fillRect(x-14,y-25,3,h);
      ctx.font='700 10px Oxanium, sans-serif';ctx.letterSpacing='2px';
      ctx.fillText('MISSION '+missionNumber(stage)+' // '+stage.sector,x,y-7);
      ctx.font='700 28px Oxanium, sans-serif';ctx.fillStyle='#ffffff';ctx.shadowBlur=16;ctx.shadowColor=stage.accent;
      ctx.fillText(stage.name,x,y+23);ctx.shadowBlur=0;ctx.font='600 10px Oxanium, sans-serif';
      ctx.letterSpacing='.4px';ctx.fillStyle='#c5d6e4';ctx.fillText(stage.briefing.toUpperCase(),x,y+45,434);
      ctx.letterSpacing='1px';ctx.fillStyle=stage.accent2;ctx.fillText('ENVIRONMENTAL THREAT // '+stage.hazardLabel,x,y+62);
      if(dispatch){
        const face=radioPortraits.get(stage.speaker);
        const [speaker,cx,cy]=stage.speaker==='sen'?['DR. SEN',1005,212]:
          stage.speaker==='mara'?['MARA',595,749]:['KIRA',777,232];
        if(face?.naturalWidth){
          ctx.drawImage(face,cx-175,cy-137,350,274,x,y+73,54,42)
        }
        ctx.fillStyle=stage.accent;ctx.fillRect(x+56,y+73,2,42);
        ctx.font='700 9px Oxanium, sans-serif';ctx.letterSpacing='1.1px';
        ctx.fillText(speaker+'  //  '+(stage.speaker==='visor'?'FLIGHT LOG':'INCOMING'),x+67,y+86);
        ctx.letterSpacing='.1px';ctx.fillStyle='#f0ffff';ctx.font='600 12px Oxanium, sans-serif';
        ctx.fillText(dispatch,x+67,y+105,372)
      }
      ctx.restore()
    }
  }
  // Use the soonest live tell. Delayed waves do not drown out the current one.
  function activeWarning(){
    let next=null;
    for(const h of stageHazards){
      if(h.dead||h.delay>0||!(h.warn>0))continue;
      if(!next||h.warn<next.warn)next=h
    }
    return next
  }
  function drawStageWarning(){
    if(bossLab&&!bossLabLevel)return;
    const stage=currentStage(),warning=activeWarning();
    if(warning){
      const words='CAUTION   /   '+(warning.label||warning.type==='gate'&&stageZone()?.hazardLabel||stage.hazardLabel||'INCOMING');
      const x=W/2,y=H-57,known=warning.full>0&&warning.full>=warning.warn;
      ctx.save();ctx.font='700 11px Oxanium, sans-serif';ctx.textAlign='center';
      const width=clamp(Math.ceil(ctx.measureText(words).width)+30,144,358),left=x-width*.5;
      ctx.globalAlpha=Math.abs(player.x-x)<width*.5+27&&Math.abs(player.y-y)<34?.38:.96;
      ctx.fillStyle='#040914e3';ctx.fillRect(left,y-12,width,24);
      ctx.fillStyle='#ffca78';ctx.fillRect(left,y-12,3,24);
      ctx.fillStyle='#fff4d4';ctx.fillText(words,x,y+3,width-18);
      if(known){
        const portion=clamp(warning.warn/warning.full,0,1);
        ctx.fillStyle='#6c4730';ctx.fillRect(left+3,y+10,width-3,2);
        ctx.fillStyle='#ffb859';ctx.fillRect(left+3,y+10,(width-3)*portion,2)
      }
      ctx.restore()
    }
  }
  // The prototype fires only after the last Story apex falls, including an epic
  // replacement. Reuse the victory delay so the player never has to wait longer.
  function drawLastSignal(){
    const signal=victoryDelay?.signal;
    if(!signal||victoryDelay.hold&&!victoryDelay.hold.sent)return;
    const age=signal.duration-victoryDelay.time;
    const alpha=clamp(Math.min(age*6,victoryDelay.time*3.8),0,1);
    const {x,y}=signal;
    ctx.save();ctx.globalAlpha=alpha;
    if(!settings.reducedMotion){
      ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
      const range=Math.hypot(Math.max(x,W-x),Math.max(y,H-y));
      for(let n=0;n<3;n++){
        const u=clamp((age-.14*n-.15)/1.22,0,1);
        if(!u||u>=1)continue;
        const r=range*u**1.28;
        ctx.globalAlpha=alpha*(1-u)*(settings.clearCombat?.34:.72);
        ctx.lineWidth=2.4-n*.7;ctx.strokeStyle=n===0?'#eaffff':'#42dfed';
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
        ctx.lineWidth=12;ctx.strokeStyle='#3689a954';ctx.stroke()
      }
      ctx.restore()
    }
    ctx.translate(W*.5,99);ctx.fillStyle='#04111ee8';ctx.fillRect(-173,-22,346,44);
    ctx.fillStyle='#87fff4';ctx.textAlign='center';ctx.font='700 13px Oxanium, sans-serif';ctx.letterSpacing='1.4px';
    ctx.fillText('PEREGRINE  //  LAST SIGNAL SENT',0,1);
    ctx.strokeStyle='#8affef';ctx.lineWidth=1.4;ctx.beginPath();
    for(let i=-68;i<=68;i++){
      const peak=settings.reducedMotion?0:Math.sin(age*8)*12;
      ctx.lineTo(i,11+Math.sin(i*.84)*6*Math.exp(-((i-peak)**2)/150))
    }
    ctx.stroke();ctx.restore()
  }
  function bossReadoutColor(e){
    if(e.epic)return e.epicId===0?'#ef87ff':'#a4ff88';
    if(e.kind!=='boss')return '#ffd166';
    const hex=e.def.c2||'#ff6b9f';
    return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*.6+255*.4).toString(16).padStart(2,'0')).join('')
  }
  function setEncounterStripVisible(visible){
    const strip=$('#encounter-strip'),shell=$('#game-shell');
    if(strip.hidden===!visible && !!shell.dataset.encounterStrip===visible)return;
    strip.hidden=!visible;
    if(visible)shell.dataset.encounterStrip='true';
    else delete shell.dataset.encounterStrip;
  }
  function drawBossStatus(){
    const d=storyLevel?.duel;
    const e=(state==='playing'||state==='paused'||state==='art')&&(d?.main||boss||miniBoss);
    setEncounterStripVisible(!!e);
    if(!e)return;
    const strip=hudElement('encounter-strip'),track=hudElement('encounter-track');
    const ritual=e.epic&&e.ritual,name=e.pairRole?e.title:e.def?.name||'ELITE CORE',color=e.pairRole?e.c:bossReadoutColor(e);
    const ratio=clamp(ritual?ritual.timer/ritual.max:e.hp/e.max,0,1);
    const trail=ritual?ratio:clamp(encounterTrailHp(e)/e.max,ratio,1);
    const hpText=Number(Math.max(0,e.hp).toFixed(1))+' / '+Math.ceil(e.max)+' HP';
    const value=d?'P'+d.phase+' · '+Math.ceil(e.hp)+' HP · '+Math.ceil(d.left)+'s':ritual?'PHASE '+e.phase+' CLEARED · '+ritual.timer.toFixed(1)+'s':
      e.kind==='boss'?'PHASE '+e.phase+(e.epic?' / 4':'')+' · '+hpText:hpText;
    const notice=e.tacticalNotice,showNotice=notice&&notice.phase===(e.phase||1)&&e.clock<notice.until;
    let instruction;
    if(d)instruction=pairHint(d);
    else if(ritual)instruction=epicRitualObjective(e);
    else if(e.refractionLance)instruction=e.refractionLance.age<REFRACTION_WARN?'REFRACTION LANCE // LEAVE THE DASHED LINE':'REFRACTION LANCE // FIRING';
    else instruction=showNotice?notice.text:bossCoreInstruction(e);
    hudText('encounter-name',trainingSession?'PRACTICE · '+name:name);
    hudText('encounter-value',value);
    hudText('encounter-instruction',instruction);
    const exposure=ritual?'ritual':!bossDamageAllowed(e)?'guarded':
      /EXPOSED/.test(instruction)?'open':/OPENING/.test(instruction)?'opening':'armor';
    if(strip.dataset.exposure!==exposure)strip.dataset.exposure=exposure;
    if(strip.dataset.color!==color){strip.dataset.color=color;strip.style.setProperty('--signal',color)}
    const phases=d?'2':e.kind==='boss'&&!ritual?(e.epic?'4':'2'):null;
    if(phases){if(strip.dataset.phases!==phases)strip.dataset.phases=phases}else if(strip.dataset.phases)delete strip.dataset.phases;
    const fillWidth=(ratio*100).toFixed(2),trailWidth=(trail*100).toFixed(2)+'%';
    const fill=hudElement('encounter-fill'),lag=hudElement('encounter-trail');
    if(fill.style.width!==fillWidth+'%')fill.style.width=fillWidth+'%';
    if(lag.style.width!==trailWidth)lag.style.width=trailWidth;
    const label=name+(ritual?' ritual time':' health');
    if(track.getAttribute('aria-label')!==label)track.setAttribute('aria-label',label);
    if(track.getAttribute('aria-valuenow')!==fillWidth)track.setAttribute('aria-valuenow',fillWidth);
    if(track.getAttribute('aria-valuetext')!==value)track.setAttribute('aria-valuetext',value);
  }
  // The scanner uses the same portrait order as the field archive. Load it
  // during the safe approach, leaving the campaign's initial preload alone.
  let signalPortraits=null;
  function upcomingApex(){
    const epic=!bossLab&&runEpicEncounter&&!runEpicEncounter.used&&runEpicEncounter.wave===wave;
    return epic?10+runEpicEncounter.id:bossTypeForWave()
  }
  function encounterRow(type,kind='boss'){
    return encounters.find(row=>row.kind===kind&&row.type===type)
  }
  function drawApexIntro(){
    if(stageApexIntro<0||boss)return;
    const type=upcomingApex(),record=encounterRow(type),age=4.2-stageApexIntro;
    const still=settings.reducedMotion,epic=type>=10;
    const color=epic?(type===10?'#eb9aff':'#a6ff76'):bossReadoutColor({kind:'boss',def:bossTypes[type]});
    const alpha=clamp(Math.min(age*4,stageApexIntro*2.8),0,1);
    const cx=693,cy=268,cell=10+type;
    ctx.save();ctx.globalAlpha=alpha;
    const veil=ctx.createLinearGradient(0,0,W,0);
    veil.addColorStop(0,'#010816c9');veil.addColorStop(.34,'#040b1af2');veil.addColorStop(1,'#01071a96');
    ctx.fillStyle=veil;ctx.fillRect(0,0,W,H);
    const glow=ctx.createRadialGradient(cx,cy,10,cx,cy,190);
    glow.addColorStop(0,color+'54');glow.addColorStop(1,color+'00');
    ctx.fillStyle=glow;ctx.fillRect(cx-190,cy-190,380,380);
    ctx.strokeStyle=color+'66';ctx.lineWidth=1;
    for(const r of [104,137,149]){
      ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke()
    }
    ctx.save();ctx.translate(cx,cy);
    if(!still)ctx.rotate(age*.14);
    for(let i=0;i<60;i++){
      ctx.fillStyle=i%5?color+'77':color;
      ctx.fillRect(-.6,-149,1.2,i%5?4:10);
      ctx.rotate(Math.PI/30)
    }
    ctx.restore();
    if(signalPortraits?.naturalWidth){
      ctx.save();ctx.shadowColor='#01050e';ctx.shadowBlur=15;
      ctx.drawImage(signalPortraits,cell%5*192,Math.floor(cell/5)*192,192,192,cx-128,cy-128,256,256);
      ctx.restore()
    }
    if(!still&&!settings.clearCombat){
      const scan=clamp(age/1.65,0,1);
      if(scan<1){
        const y=cy-139+scan*278,w=Math.sqrt(Math.max(0,139**2-(y-cy)**2));
        ctx.fillStyle=color+'44';ctx.fillRect(cx-w,y-5,w*2,6);
        ctx.fillStyle=color;ctx.fillRect(cx-w,y,w*2,1.2)
      }
    }
    const x=95-(still?0:22*(1-clamp(age/.38,0,1))**2);
    ctx.textAlign='left';ctx.fillStyle=color;ctx.letterSpacing='2px';ctx.font='700 12px Oxanium, sans-serif';
    ctx.fillText((epic?'EPIC ANOMALY':'APEX CONTACT')+'    /    '+levelNumber(),x,188);
    ctx.fillRect(x,201,40,2);ctx.fillStyle=color+'55';ctx.fillRect(x+44,201,298,1);
    ctx.font='700 56px Oxanium, sans-serif';ctx.letterSpacing='-.8px';ctx.fillStyle='#f6faff';
    ctx.fillText(record.name,x-2,266,419);
    ctx.fillStyle=color;ctx.font='700 13px Oxanium, sans-serif';ctx.letterSpacing='1.65px';
    ctx.fillText(record.role.toUpperCase(),x,292);ctx.letterSpacing='.2px';
    ctx.font='600 15px "Chakra Petch", sans-serif';ctx.fillStyle='#daeaf4';
    let line='',y=333;
    for(const word of record.tactic.split(' ')){
      if(line&&ctx.measureText(line+' '+word).width>380){ctx.fillText(line,x,y);line='';y+=21}
      line+=(line?' ':'')+word
    }
    ctx.fillText(line,x,y);
    ctx.fillStyle='#040914ed';ctx.fillRect(0,H-99,W,99);
    ctx.fillStyle='#304456';ctx.fillRect(0,H-99,W,2);
    ctx.fillStyle=color;ctx.fillRect(0,H-99,W*(still?1:age/4.2),2);
    ctx.font='600 10px Oxanium, sans-serif';ctx.letterSpacing='1.65px';
    ctx.fillText(currentStage().name+'    /    '+currentStage().sector,95,H-73,540);
    ctx.textAlign='right';ctx.fillText('CONTACT IN   '+Math.ceil(stageApexIntro)+'s',W-95,H-73);
    ctx.restore()
  }
  // The regular approach has already introduced this boss. Keep the live
  // entrance compact so the nose, armor and incoming patterns remain visible.
  function drawBossTransition(b){
    const change=b.phaseFlash>0,entry=b.intro>0;
    if((!entry&&!change)||state==='art'||trainingSession)return;
    const color=bossReadoutColor(b),timer=change?b.phaseFlash:b.intro;
    const alpha=clamp(Math.min(timer*3.8,(change?2.2-timer:b.clock)*5),0,1);
    const record=encounterRow(b.type);
    const y=112;
    ctx.save();ctx.globalAlpha=alpha;ctx.textAlign='left';ctx.shadowBlur=0;
    const shade=ctx.createLinearGradient(35,0,426,0);
    shade.addColorStop(0,'#030b19f2');shade.addColorStop(.74,'#030b19d6');shade.addColorStop(1,'#030b1900');
    ctx.fillStyle=shade;ctx.fillRect(35,y,391,63);
    ctx.fillStyle=color;ctx.fillRect(35,y,3,63);ctx.letterSpacing='1.3px';
    ctx.font='700 10px Oxanium, sans-serif';
    ctx.fillText(change?'PHASE '+b.phase+'   /   PATTERN SHIFT':(b.epic?'EPIC':'APEX')+'   /   '+record.role.toUpperCase(),51,y+19,321);
    ctx.font='700 25px Oxanium, sans-serif';ctx.letterSpacing='.3px';ctx.fillStyle='#f6fbff';
    ctx.fillText(record.name,50,y+49,303);ctx.restore()
  }
  // Keep the shock front on the dead hull. The existing, collision-free
  // fragments stay in front of the glow and carry the actual sprite pieces.
  function defeatMoment(e,seconds,run){
    const {x,y}=enemyRenderPose(e);
    return {time:seconds,run,collapse:{
      x,y,seconds,name:e.def.name,elite:e.kind==='mini',color:bossReadoutColor(e),
      scale:e.kind==='mini'?.63:e.epic?1.12:1
    }}
  }
  function drawCollapse(){
    const burst=victoryDelay?.collapse;
    if(!burst||settings.reducedMotion)return;
    const age=burst.seconds-victoryDelay.time,life=clamp(age/1.16,0,1);
    if(life>=1)return;
    const {x,y,color,scale}=burst;
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    const brightness=settings.clearCombat?.4:1;
    ctx.globalCompositeOperation='lighter';
    // A short central implosion, three smaller ruptures and a fading ember.
    for(const [delay,dx,dy,size] of [[0,0,0,115],[.11,-47,-29,53],[.21,35,42,65],[.31,20,-42,48],[.4,-14,7,90]]){
      const u=(age-delay)/.65;if(u<0||u>=1)continue;
      const r=size*(.26+.88*Math.sqrt(u));
      ctx.globalAlpha=brightness*(1-u)**2;
      const heat=ctx.createRadialGradient(dx,dy,0,dx,dy,r);
      heat.addColorStop(0,'#fffade');heat.addColorStop(.14,'#ffcc81');
      heat.addColorStop(.43,color+'a0');heat.addColorStop(1,color+'00');
      ctx.fillStyle=heat;ctx.fillRect(dx-r,dy-r,r*2,r*2);
      if(delay===0||delay===.4){
        ctx.globalAlpha*=.74;ctx.lineWidth=1.5*(1-u)+.5;ctx.strokeStyle=color;
        ctx.beginPath();ctx.arc(dx,dy,size*(.1+1.63*(1-(1-u)**3)),0,Math.PI*2);ctx.stroke()
      }
    }
    if(!settings.clearCombat){
      ctx.lineCap='round';
      for(let i=0;i<34;i++){
        const u=(age-(i%6)*.041)/(.48+(i%7)*.078);if(u<=0||u>=1)continue;
        const angle=2.4*i+.17,dx=Math.cos(angle),dy=Math.sin(angle);
        const d=14+(65+(i*47)%137)*(1-(1-u)**2),tail=2+16*(1-u)**2;
        const sx=d*dx-26*u,sy=d*dy+22*u*u;
        ctx.globalAlpha=(1-u)**1.5;ctx.lineWidth=i%3?.95:1.8;
        ctx.strokeStyle=i%2?color:'#ffce84';ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx-dx*tail,sy-dy*tail);ctx.stroke()
      }
    }
    ctx.restore()
  }
  function drawClearCall(){
    const burst=victoryDelay?.collapse;
    if(!burst||victoryDelay.signal)return;
    const age=burst.seconds-victoryDelay.time;
    if(age<.12)return;
    const k=clamp((age-.12)*4,0,1),x=51-(settings.reducedMotion?0:15*(1-k)**2);
    const y=player.y<205?H-185:123;
    ctx.save();ctx.globalAlpha=clamp(Math.min(k,victoryDelay.time*4,victoryDelay.talk?(2.6-age)*3:1),0,1);ctx.textAlign='left';
    const bg=ctx.createLinearGradient(x,0,x+420,0);bg.addColorStop(0,'#06121cef');bg.addColorStop(1,'#081c2800');
    ctx.fillStyle=bg;ctx.fillRect(x-15,y-20,420,83);
    ctx.fillStyle='#93f6dd';ctx.fillRect(x-15,y-20,3,83);ctx.font='700 11px Oxanium, sans-serif';ctx.letterSpacing='1.5px';
    ctx.fillText(burst.elite?'ELITE CLEARED':bossLab?'APEX CLEARED':runMode==='rush'?'APEX '+String(wave).padStart(2,'0')+' CLEARED':'MISSION '+levelNumber()+' CLEARED',x,y+3);
    ctx.fillStyle='#efffff';ctx.font='700 32px Oxanium, sans-serif';ctx.letterSpacing='.3px';ctx.fillText(burst.name,x-1,y+45,340);ctx.restore()
  }
  function drawStageCue(){if(stageIntro>0||!stageCue||stageCue.time<=0||stageApexIntro>=0||boss||miniBoss)return;const age=stageCue.max-stageCue.time,alpha=Math.min(1,age*3,stageCue.time*2.2),x=52,y=storyLevel?.zone===3&&storyLevel.art!==vigilArt?radio.current?.length?186:98:H-(radio.current?.length?210:118);ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='#020711d9';ctx.fillRect(x-12,y-22,390,58);ctx.fillStyle=currentStage().accent;ctx.fillRect(x-12,y-22,3,58);ctx.font='700 9px Oxanium, sans-serif';ctx.fillStyle=currentStage().accent;ctx.fillText(stageCue.kicker,x,y-4);ctx.font='700 14px Oxanium, sans-serif';ctx.fillStyle='#edfaff';ctx.fillText(stageCue.text,x,y+20);ctx.restore()}
  function drawEliteIntro(){
    if(!miniBoss?.intro)return;
    const max=miniBoss.introMax||1.5,age=Math.max(0,max-miniBoss.intro),alpha=clamp(Math.min(age*3.5,miniBoss.intro*2.4),0,1),color=miniBoss.def.accent||miniBoss.def.color;
    const x=40-(settings.reducedMotion?0:12*clamp(1-age/.28,0,1)),y=158,width=356,height=82;
    ctx.save();ctx.globalAlpha=alpha;ctx.shadowBlur=0;ctx.textAlign='left';ctx.lineWidth=1;
    const plate=ctx.createLinearGradient(x,0,x+width,0);plate.addColorStop(0,'#04101bf2');plate.addColorStop(1,'#071322df');ctx.fillStyle=plate;ctx.strokeStyle='#51718788';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+width,y);ctx.lineTo(x+width,y+height-12);ctx.lineTo(x+width-12,y+height);ctx.lineTo(x,y+height);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.fillRect(x,y,3,height);ctx.fillRect(x+16,y,82,2);ctx.font='700 9px Oxanium, sans-serif';ctx.fillText('ELITE INTERCEPT // ARMORED SIGNAL',x+16,y+19);
    ctx.fillStyle='#edfaff';ctx.font='700 25px Oxanium, sans-serif';ctx.fillText(miniBoss.def.name,x+16,y+47,width-32);
    ctx.fillStyle='#9eb7c9';ctx.font='600 9px Oxanium, sans-serif';ctx.fillText(encounterTactic(miniBoss),x+16,y+66,width-32);ctx.restore()
  }
  function drawBloodstarAttackCue(b){
    if(!b?.queuedAttack||b.attackCue<=0)return;
    const frame=bloodstarAnimationState(b).frame,phase=b.phase-1,asset=bloodstarPhaseSprites[phase];if(!asset?.ready)return;
    const points=bloodstarNodePixels[phase][frame],x=points[0][0]+170,y=(points[0][1]+points[1][1])/2,scale=224/627,sw=asset.naturalWidth/2,sh=asset.naturalHeight/2,progress=clamp(1-b.attackCue/(b.queuedAttack.phase===1?.5:.4),0,1);
    ctx.save();applyEnemyPose(b,true);drawMaterialSocketSample(asset,{x:frame%2*sw+x-32,y:Math.floor(frame/2)*sh+y-32,w:64,h:64},{x:(x-313.5)*scale,y:(y-313.5)*scale,w:64*scale,h:64*scale},{palette:'bloodstar',heat:progress*2,energy:.25+progress*.75,health:1});ctx.restore()
  }
  function drawCombatBackdrop(){
    ctx.save();
    if(!settings.clearCombat)drawStageForeground();
    // Grade scenery before gameplay. Decorative edge silhouettes must never
    // cover a fighter, projectile, hazard or native opening near the flight limit.
    if(settings.clearCombat){ctx.fillStyle='#01071180';ctx.fillRect(0,0,W,H)}else{
      if(!biomes?.grade?.(biomeView())){ctx.fillStyle='#0206112e';ctx.fillRect(0,0,W,H)}
      const warning=activeWarning();
      if(warning){
        // Set back only the scenery. Never dim incoming fire, the ship or the tell.
        const u=warning.full>0?clamp(1-warning.warn/warning.full,0,1):.5;
        ctx.globalAlpha=settings.reducedMotion?.18:.1+.13*smoothStep(u);
        ctx.fillStyle='#030818';ctx.fillRect(0,0,W,H)
      }
    }
    ctx.restore()
  }
  // Darkness covers scenery only. Every ship, shot and hazard edge is painted above it.
  function drawStageLight(){
    if(!biomes||!currentStage().zones||!player)return;
    const lights=[{x:player.x-4,y:player.y,r:96,power:.85}],add=(x,y,r,power)=>{if(lights.length<96)lights.push({x,y,r,power})};
    if(player.pod?.owned)add(player.pod.x,player.pod.y,62,.6);
    const large=boss&&!boss.hidden?boss:miniBoss;
    if(large)for(const [r,power] of [[330,1],[230,1]])add(large.x,large.y,r,power);
    for(const h of stageHazards){if(h.dead||h.type==='gust')continue;if(h.type==='spear'&&h.variant==='smoker'&&h.warn>0){for(let i=0;i<4;i++)add(h.x+h.lean*i/4,H-h.reach*i/4,58-i*9,.85)}else if(h.type==='spear'){for(let i=0;i<3;i++)add(h.x,h.top?h.reach*h.grow*i/2:H-h.reach*h.grow*i/2,70,.5)}else if(h.type==='gate')add(h.x,h.gapY,h.gap*.95,.5);else if(h.type!=='beam')add(h.x,h.y,(h.r||20)*3,.5)}
    for(const e of enemies)if(!e.dead)add(e.x,e.y,e.lurk?.mode==='stir'?92:50,e.lurk?.mode==='sleep'?.12:.42);
    for(const p of pickups)add(p.x,p.y,56,.7);
    for(const b of shots)if(!b.dead)add(b.x,b.y,24+(b.r||3)*4,.5);
    for(const b of enemyShots)if(!b.dead)add(b.x,b.y,24+(b.r||4)*2,.4);
    let sparks=0;for(const p of particles)if(!p.smoke&&!p.damageSmoke&&!p.exhaust&&sparks<18){sparks++;add(p.x,p.y,26,.3*clamp(p.life/(p.max||.7),0,1))}
    const lance=stageHazards.some(h=>h.type==='beam'&&h.warn<=0&&!h.dead)||boss?.refractionLance?.age>=REFRACTION_WARN;
    biomes.light(biomeView(),{lights,lamps:headlightBeam(),flash:settings.reducedMotion?0:Math.max(stageFlash,player.deltaFlash||0,lance?.55:0)})
  }
  // In the dark a Bestia's own markings carry it. Its hull fades up inside the headlights.
  const nightGlow={wing:'#54ffcf',drone:'#ff62d6',turret:'#ff9238',sentry:'#ff9238',interceptor:'#ff6f93','wake-jackal':'#ff4bab','bell-tender':'#ffc48a','iris-scarab':'#ffb14a','splice-moth':'#b49aff'};
  // The glow color names the ship. Gold around it means it takes real work to bring down:
  // an armored turret or a special hunter, judged before a mission scales everyone up.
  const nightHunters=['wake-jackal','bell-tender','iris-scarab','splice-moth'],TOUGH_HULL=4.5;
  function toughEnemy(e){return nightHunters.includes(e.combatRole)||e.maxHp/(e.threat?.healthScale||1)>=TOUGH_HULL}
  const nightRaster={sprite:null,glow:null,size:120,across:8,down:4,density:0};
  // Every glowing ship shares one sheet per frame: painted together, tinted together,
  // then placed. Changing canvases once per ship was the slowest part of a dark place.
  function drawNightEnemies(list){
    const view=biomeView();let night=[];
    for(const e of list){
      const dark=biomes?.darkness(view,e.x)||0;
      if(dark<.2)drawEnemySprite(e);else if(e.x>-70&&e.x<W+70)night.push({e,dark})
    }
    if(touchAPI?.light&&night.length){
      // Sheets repainted for every picture are too much for a tablet: there each outline is prepared once, then stamped.
      const lamps=headlightBeam(),strength=stageZone()?.glow||1,hunter=({e})=>nightHunters.includes(e.combatRole);
      for(const item of night)if(!hunter(item)){nightStamp={dark:item.dark,lamps,strength};try{drawEnemySprite(item.e)}finally{nightStamp=null}}
      night=night.filter(hunter)
    }
    const {size,across,down}=nightRaster,sheet=across*down;
    for(let from=0;from<night.length;from+=sheet)drawNightSheet(night.slice(from,from+sheet),size,across,down)
  }
  let nightStamp=null;
  const nightStamps=new WeakMap(),NIGHT_EDGE=8;
  function nightStampFor(surface,name,w,h){
    let made=nightStamps.get(surface);if(!made)nightStamps.set(surface,made={});if(made[name])return made[name];
    const hull=name==='hull',scale=hull?1:2,edge=hull?0:NIGHT_EDGE,c=document.createElement('canvas');c.width=(w+edge*2)*scale;c.height=(h+edge*2)*scale;
    const brush=c.getContext('2d');brush.imageSmoothingEnabled=false;
    const put=(from,reach=0,turn=0)=>brush.drawImage(from,(edge+Math.cos(turn)*reach)*scale,(edge+Math.sin(turn)*reach)*scale,w*scale,h*scale);
    const cutout=color=>{const cut=document.createElement('canvas');cut.width=w;cut.height=h;const b=cut.getContext('2d');b.drawImage(surface,0,0,w,h);b.globalCompositeOperation='source-atop';b.fillStyle=color;b.fillRect(0,0,w,h);return cut};
    if(hull){put(surface);brush.globalCompositeOperation='multiply';put(surface);brush.globalCompositeOperation='destination-in';put(surface)}
    else if(name==='tough'){for(const [color,reach,copies] of [['#ffdc52',5.8,12],['#0d0705',3.8,8]]){const cut=cutout(color);for(let i=0;i<copies;i++)put(cut,reach,i/copies*Math.PI*2)}}
    else{const cut=cutout(name);brush.globalCompositeOperation='lighter';for(const [reach,alpha,turn] of [[4.2,.3,0],[1.5,.72,Math.PI/4]]){brush.globalAlpha=alpha;for(let i=0;i<4;i++)put(cut,reach,turn+i*Math.PI/2)}}
    return made[name]=c
  }
  function drawNightStamp(e,surface,w,h,frame=null){
    const {dark,lamps,strength}=nightStamp,mode=e.lurk?.mode,flash=ctx.filter,edge=NIGHT_EDGE,around=name=>ctx.drawImage(nightStampFor(surface,name,w,h),-w/2-edge,-h/2-edge,w+edge*2,h+edge*2);
    const rest=mode==='sleep'||mode==='passed'?.22:mode==='stir'?1+.9*Math.sin(Math.PI*e.lurk.time/LURKER_STIR):1,pulse=rest*(settings.reducedMotion?1:.86+.14*Math.sin(t*3.1+(e.animOffset||0)));
    const seen=clamp(Math.max(biomes.lit(lamps,e.x,e.y),1-dark,(e.hitFlash||0)*8),0,1);
    ctx.save();ctx.filter='none';
    if(toughEnemy(e)){ctx.globalAlpha=clamp(dark*strength*1.7,0,1)*(mode==='sleep'?.25:1);around('tough')}
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(dark*strength*pulse*1.25,0,1);around(nightGlow[e.combatRole]||nightGlow[e.type]||'#7dffd8');
    ctx.globalCompositeOperation='source-over';ctx.filter=flash||'none';
    if(seen<.99){ctx.globalAlpha=1;ctx.drawImage(nightStampFor(surface,'hull',w,h),-w/2,-h/2,w,h)}
    ctx.globalAlpha=seen;if(frame!==null)drawFlightCell(ctx,flightSheet,frame,-w/2,-h/2,w,h);else ctx.drawImage(surface,-w/2,-h/2,w,h);ctx.restore()
  }
  function drawNightSheet(group,size,across,down){
    const density=Math.min(2,canvas.width/W),wide=Math.round(size*across*density),tall=Math.round(size*down*density);
    if(!nightRaster.sprite||nightRaster.density!==density){
      for(const name of ['sprite','glow']){const c=document.createElement('canvas');c.width=wide;c.height=tall;nightRaster[name]=c}
      nightRaster.density=density
    }
    const {sprite,glow}=nightRaster,front=sprite.getContext('2d'),back=glow.getContext('2d'),main=ctx,cell=size*density;
    if(!front||!back){for(const {e} of group)drawEnemySprite(e);return}
    const lamps=headlightBeam(),strength=stageZone()?.glow||1,used=Math.ceil(group.length/across)*cell;
    const reset=brush=>{brush.setTransform(1,0,0,1,0,0);brush.globalAlpha=1;brush.globalCompositeOperation='source-over'};
    reset(front);front.clearRect(0,0,wide,used);
    group.forEach((item,i)=>{
      item.sx=i%across*cell;item.sy=Math.floor(i/across)*cell;const {e}=item;
      front.save();front.beginPath();front.rect(item.sx,item.sy,cell,cell);front.clip();
      front.setTransform(density,0,0,density,item.sx+(size/2-e.x)*density,item.sy+(size/2-e.y)*density);
      ctx=front;try{drawEnemySprite(e)}finally{ctx=main;front.restore()}
    });
    reset(front);
    const tough=group.filter(item=>toughEnemy(item.e));
    if(tough.length)for(const [color,reach,copies] of [['#ffdc52',5.8,12],['#0d0705',3.8,8]]){
      reset(back);back.clearRect(0,0,wide,used);back.drawImage(sprite,0,0,wide,used,0,0,wide,used);
      back.globalCompositeOperation='source-atop';back.fillStyle=color;back.fillRect(0,0,wide,used);
      main.save();
      for(const {e,dark,sx,sy} of tough){
        main.globalAlpha=clamp(dark*strength*1.7,0,1)*(e.lurk?.mode==='sleep'?.25:1);
        for(let i=0;i<copies;i++){const a=i/copies*Math.PI*2;main.drawImage(glow,sx,sy,cell,cell,e.x-size/2+Math.cos(a)*reach,e.y-size/2+Math.sin(a)*reach,size,size)}
      }
      main.restore()
    }
    // A colored cut-out, spread by a few pixels, is the living outline.
    reset(back);back.clearRect(0,0,wide,used);back.drawImage(sprite,0,0,wide,used,0,0,wide,used);
    back.globalCompositeOperation='source-atop';
    for(const {e,sx,sy} of group){back.fillStyle=nightGlow[e.combatRole]||nightGlow[e.type]||'#7dffd8';back.fillRect(sx,sy,cell,cell)}
    main.save();main.globalCompositeOperation='lighter';
    for(const {e,dark,sx,sy} of group){
      const x=e.x-size/2,y=e.y-size/2,rest=e.lurk?.mode==='sleep'||e.lurk?.mode==='passed'?.22:e.lurk?.mode==='stir'?1+.9*Math.sin(Math.PI*e.lurk.time/LURKER_STIR):1,pulse=rest*(settings.reducedMotion?1:.86+.14*Math.sin(t*3.1+(e.animOffset||0)));
      for(const [reach,alpha,turn] of [[4.2,.3,0],[1.5,.72,Math.PI/4]]){
        main.globalAlpha=clamp(alpha*dark*strength*pulse,0,1);
        for(let i=0;i<4;i++){const a=turn+i*Math.PI/2;main.drawImage(glow,sx,sy,cell,cell,x+Math.cos(a)*reach,y+Math.sin(a)*reach,size,size)}
      }
    }
    main.restore();
    // Multiplying the hull by itself sinks the plating and keeps its lit organs.
    reset(back);back.clearRect(0,0,wide,used);back.drawImage(sprite,0,0,wide,used,0,0,wide,used);
    back.globalCompositeOperation='multiply';back.drawImage(sprite,0,0,wide,used,0,0,wide,used);
    back.globalCompositeOperation='destination-in';back.drawImage(sprite,0,0,wide,used,0,0,wide,used);
    main.save();
    for(const {e,dark,sx,sy} of group){
      const x=e.x-size/2,y=e.y-size/2,seen=clamp(Math.max(biomes.lit(lamps,e.x,e.y),1-dark,(e.hitFlash||0)*8),0,1);
      if(seen<.99){main.globalAlpha=1;main.drawImage(glow,sx,sy,cell,cell,x,y,size,size)}
      main.globalAlpha=seen;main.drawImage(sprite,sx,sy,cell,cell,x,y,size,size)
    }
    main.restore()
  }
  function drawRadio(){
    const call=radio.current;
    if(!call?.length||!['playing','paused'].includes(state))return;
    // Above the bottom row, where weapon warnings appear.
    // Over the greenhouse it moves to the top, so it never covers the glass.
    const high=storyLevel?.zone===3&&storyLevel.art!==vigilArt,x=40,y=high?76:H-168,w=486,h=74;
    ctx.save();
    ctx.globalAlpha=clamp(Math.min(call.joined?1:call.age*5,radioJoins(call)?1:(call.length+(call.rest??.5)-call.age)*3),0,1)*
      clamp(Math.max((high?player.y-y-h-24:y-24-player.y)/43,(player.x-x-w-20)/52),.3,1);
    const plate=ctx.createLinearGradient(x,0,x+w,0);
    plate.addColorStop(0,'#02050df0');plate.addColorStop(.86,'#02050dd0');plate.addColorStop(1,'#02050d00');
    ctx.fillStyle=plate;ctx.fillRect(x,y,w,h);
    const accent=call.name.startsWith('THE CONDUCTOR')||call.name.endsWith('TAKEN OVER')?'#ff7ab8':call.name.startsWith('KIRA')?'#8ff4ff':call.name.startsWith('THE FLIGHT')?'#9ff0c8':'#ffc27a';
    ctx.fillStyle=accent;ctx.fillRect(x,y,3,h);
    const face=radioPortraits.get(call.art),[cx,cy]=call.at;
    if(face?.naturalWidth)ctx.drawImage(face,cx-175,cy-137,350,274,x+13,y+9,72,56);
    ctx.textAlign='left';ctx.shadowBlur=0;ctx.font='700 10px Oxanium, sans-serif';ctx.letterSpacing='1.2px';
    ctx.fillText(call.name,x+98,y+20);
    ctx.font='600 14px Oxanium, sans-serif';ctx.letterSpacing='.1px';ctx.fillStyle='#f0ffff';
    // Two lines hold every call. Break after a sentence where both halves fit, or at the last word that does.
    const fits=text=>ctx.measureText(text).width<=372,words=call.line.split(' ');
    let cut=words.length;
    if(!fits(call.line)){
      while(cut>1&&!fits(words.slice(0,cut).join(' ')))cut--;
      for(let at=cut;at>0;at--)if(/[.!?…]$/.test(words[at-1])&&fits(words.slice(at).join(' '))){cut=at;break}
    }
    ctx.fillText(words.slice(0,cut).join(' '),x+98,y+40,372);
    if(cut<words.length)ctx.fillText(words.slice(cut).join(' '),x+98,y+59,372);
    ctx.restore()
  }
  function drawForeground(){drawSunGauge();drawKiteClock();drawStoryPanel();drawBossStatus();drawStageWarning();drawApexIntro();drawRadio();drawTalkSkip();drawLastSignal()}
  const gearDropSprites=Array(5);
  function recolorGearDropMaterial(data,tier){
    const color=rarityData[clamp(Math.floor(tier||0),0,4)].color,target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),peak=Math.max(...target);
    for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2],value=Math.max(r,g,b);if(!data[i+3]||value<70||g-r<25||b-r<30)continue;const amount=clamp((Math.min(g,b)-r-25)/45,0,1);for(let channel=0;channel<3;channel++)data[i+channel]=Math.round(data[i+channel]+(target[channel]/peak*value-data[i+channel])*amount)}
    return data
  }
  function gearDropSprite(tier){
    tier=clamp(Math.floor(tier||0),0,4);if(gearDropSprites[tier])return gearDropSprites[tier];
    if(!spriteAtlas.complete||!spriteAtlas.naturalWidth)return null;
    const sample=document.createElement('canvas');sample.width=sample.height=96;const c=sample.getContext('2d',{willReadFrequently:true}),sw=spriteAtlas.naturalWidth/4,sh=spriteAtlas.naturalHeight/4;
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(spriteAtlas,sw*2,sh*3,sw,sh,0,0,96,96);
    const pixels=c.getImageData(0,0,96,96);
    // Recolor the authored cyan energy, preserving its metal housing and alpha.
    recolorGearDropMaterial(pixels.data,tier);
    c.putImageData(pixels,0,0);gearDropSprites[tier]=sample;return sample
  }
  function paintDefenseBit(c,color='#d9f8ff',clock=0){
    c.save();c.lineJoin='round';c.lineWidth=1;c.shadowBlur=0;
    // Armored vanes and the inset optic use the same silhouette in flight and salvage.
    c.fillStyle='#162b3b';c.strokeStyle='#658b9f';
    for(const side of[-1,1]){c.beginPath();c.moveTo(side*4,-5);c.lineTo(side*9,-7);c.lineTo(side*11,-3);c.lineTo(side*9,5);c.lineTo(side*4,6);c.closePath();c.fill();c.stroke();c.fillStyle='#aec4ce';c.fillRect(side<0?-9:6,-4,2,6);c.fillStyle='#162b3b'}
    c.fillStyle='#293e4d';c.strokeStyle='#b4d0dd';c.beginPath();c.moveTo(-3,-7);c.lineTo(3,-7);c.lineTo(6,-3);c.lineTo(6,3);c.lineTo(3,7);c.lineTo(-3,7);c.lineTo(-6,3);c.lineTo(-6,-3);c.closePath();c.fill();c.stroke();
    c.fillStyle='#08151f';c.beginPath();c.arc(0,0,4.4,0,Math.PI*2);c.fill();c.fillStyle=color;c.shadowColor=color;c.shadowBlur=4;
    c.globalAlpha*=settings.reducedMotion?.9:.82+Math.sin(clock*4)*.12;c.beginPath();c.arc(0,0,2.8,0,Math.PI*2);c.fill();c.shadowBlur=0;c.fillStyle='#f2fcff';c.fillRect(-1.6,-1.7,1.8,1.4);c.restore()
  }
  function paintMissileRack(c){
    c.save();c.lineJoin='round';c.shadowBlur=0;c.lineWidth=1.2;c.fillStyle='#142535';c.strokeStyle='#7294a8';
    c.beginPath();c.moveTo(-13,-8);c.lineTo(-8,-13);c.lineTo(8,-13);c.lineTo(13,-8);c.lineTo(13,11);c.lineTo(-13,11);c.closePath();c.fill();c.stroke();
    c.fillStyle='#3b5261';c.fillRect(-12,-6,24,3);c.fillRect(-12,6,24,3);
    for(const x of[-6,6]){
      c.fillStyle='#091522';c.fillRect(x-4,-10,8,20);c.fillStyle='#a8c2d1';c.fillRect(x-2.5,-5,5,12);c.fillStyle='#e7f3f6';c.fillRect(x-1.5,-5,1.5,10);
      c.fillStyle='#ffad62';c.beginPath();c.moveTo(x,-13);c.lineTo(x+2.5,-6);c.lineTo(x-2.5,-6);c.closePath();c.fill();
      c.fillStyle='#6c8b9d';c.beginPath();c.moveTo(x-2.5,2);c.lineTo(x-4.5,8);c.lineTo(x+4.5,8);c.lineTo(x+2.5,2);c.closePath();c.fill();
      c.fillStyle='#ffd4a0';c.shadowColor='#ff9b4f';c.shadowBlur=3;c.fillRect(x-1,8,2,2);c.shadowBlur=0
    }
    c.restore()
  }
  const fieldPickupArt=new Map();
  function drawPickupSprite(p,target=ctx){
    const icon=p.type==='crystal'?'force-'+p.color:p.type;
    if(['force-red','force-blue','force-yellow','missile','bit','shield'].includes(icon)){
      let sprite=fieldPickupArt.get(icon);
      if(!sprite){sprite=loadBossAsset('assets/field/pickups/'+icon+'.png',true);fieldPickupArt.set(icon,sprite);sprite.preload()}
      if(sprite.ready&&sprite.naturalWidth){
        target.save();target.translate(p.x,p.y);target.imageSmoothingEnabled=true;
        if(!settings.reducedMotion)target.rotate(.07*Math.sin((p.spin||0)*1.5));
        target.drawImage(sprite,-24,-24,48,48);target.restore();return
      }
    }
    const c=target,tier=clamp(Math.floor(p.gear?.tier||0),0,4),spin=p.spin||0,color=p.type==='gear'?gearColor(p.gear):p.type==='crystal'?forceColors[p.color]:p.type==='missile'?'#ff9b4f':p.type==='bit'?'#d9f8ff':'#ffd166';
    c.save();c.translate(p.x,p.y);c.shadowColor=color;c.shadowBlur=12;c.strokeStyle=color;c.fillStyle='#091322';c.lineWidth=1.6;
    if(p.type==='gear'){
      const art=gearDropSprite(tier);
      if(art)c.drawImage(art,-18,-18,36,36);else{c.fillRect(-12,-12,24,24);c.strokeRect(-12,-12,24,24);c.fillStyle=color;c.fillRect(-4,-5,8,10)}
      c.shadowBlur=4;c.fillStyle=color;for(let pip=0;pip<=tier;pip++)c.fillRect((pip-tier/2)*4-1,-21,2,2);
      if(tier===4){c.lineWidth=1.3;for(const side of[-1,1]){c.beginPath();c.moveTo(side*21,-10);c.lineTo(side*24,-6);c.lineTo(side*24,6);c.lineTo(side*21,10);c.stroke()}}
    }else if(p.type==='crystal'){
      c.rotate(spin*1.8);c.beginPath();c.moveTo(0,-15);c.lineTo(10,0);c.lineTo(0,15);c.lineTo(-10,0);c.closePath();c.fill();c.stroke();
      c.globalAlpha*=.45+.12*Math.sin(t*3);c.fillStyle=color;c.fill();c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#e3ffffbb';c.beginPath();c.moveTo(0,-11);c.lineTo(-6,0);c.lineTo(0,4);c.closePath();c.fill()
    }else if(p.type==='shield'){
      c.rotate(Math.sin(spin*1.5)*.06);c.shadowBlur=12;c.lineWidth=1.4;c.fillStyle='#122a38';c.strokeStyle='#e5d998';c.beginPath();c.moveTo(0,-15);c.lineTo(12,-9);c.lineTo(10,5);c.lineTo(0,15);c.lineTo(-10,5);c.lineTo(-12,-9);c.closePath();c.fill();c.stroke();c.shadowBlur=5;c.fillStyle='#8cefff';c.beginPath();c.moveTo(0,-10);c.lineTo(7,-6);c.lineTo(5,3);c.lineTo(0,9);c.lineTo(-5,3);c.lineTo(-7,-6);c.closePath();c.fill();c.shadowBlur=0;c.strokeStyle='#122a38';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-10);c.lineTo(0,9);c.moveTo(-7,-6);c.lineTo(5,3);c.moveTo(7,-6);c.lineTo(-5,3);c.stroke()
    }else if(p.type==='missile'){
      c.rotate(-.3+(settings.reducedMotion?0:Math.sin(spin*1.5)*.06));paintMissileRack(c)
    }else if(p.type==='bit'){
      c.rotate(settings.reducedMotion?0:Math.sin(spin*1.5)*.06);c.scale(1.35,1.35);paintDefenseBit(c,'#d9f8ff',spin)
    }else{
      c.rotate(Math.sin(spin*2)*.08);c.beginPath();c.arc(0,0,13,0,7);c.fill();c.stroke();c.shadowBlur=5;c.fillStyle=color;c.font='700 12px Oxanium, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(p.type==='missile'?'M':p.type==='bit'?'B':'S',0,1)
    }
    c.restore()
  }
  function renderLootGuide(){
    const grid=$('#loot-guide-grid');if(!grid)return;grid.innerHTML='';
    const items=[
      {name:'RED FORCE CRYSTAL',color:forceColors.red,pickup:{type:'crystal',color:'red'},description:'Concentrated straight shots. Stronger direct hits; Level 3 penetrates one extra regular target.'},
      {name:'BLUE FORCE CRYSTAL',color:forceColors.blue,pickup:{type:'crystal',color:'blue'},description:'Wide angled shots bank off the upper and lower arena edges from Level 1. Spread coverage, weaker focused hits.'},
      {name:'YELLOW FORCE CRYSTAL',color:forceColors.yellow,pickup:{type:'crystal',color:'yellow'},description:'Lower-output guided rays follow targets while you reposition. Force 2 unlocks in mission 3; Force 3 in mission 5.'},
      {name:'MISSILE MODULE',color:'#ff9b4f',pickup:{type:'missile'},description:'Adds homing missiles. From mission 3, formation leaders carry your first launcher if missing. A second launcher can drop from mission 4.'},
      {name:'DEFENSE BIT',color:'#d9f8ff',pickup:{type:'bit'},description:'Blocks pink shots above or below the fighter; amber fire pierces it. Formation leaders carry a missing first Bit from mission 4. Red Force adds Bit shots.'},
      {name:'AEGIS WARD',color:'#ffd166',pickup:{type:'shield'},description:'Adds one shield charge, up to four. Each absorbs one hit. Surplus pickups grant 2% DOSE.'},
      ...rarityData.map((rarity,tier)=>({name:rarity.name+' PART',color:rarity.color,pickup:{type:'gear',gear:{tier}},description:[
        'A gun, pod or hull for your Garage. Grey parts do their main job and have no extras.',
        'A green part has one extra.',
        'A blue part has two extras.',
        'A purple part has three extras.',
        'A gold part has all three extras and one special gold one.'
      ][tier]}))
    ];
    for(const item of items){
      const card=document.createElement('article'),preview=document.createElement('canvas'),title=document.createElement('b'),copy=document.createElement('p');card.className='loot-guide-card';card.style.setProperty('--loot-color',item.color);preview.width=320;preview.height=180;preview.setAttribute('aria-label',item.name+' gameplay pickup');
      const c=preview.getContext('2d');c.scale(2,2);c.translate(80,45);c.scale(1.7,1.7);drawPickupSprite({...item.pickup,x:0,y:0,spin:0},c);title.textContent=item.name;copy.textContent=item.description;card.append(preview,title,copy);grid.appendChild(card)
    }
  }
  function openLootGuide(){state='lootguide';$('#hud').classList.add('hidden');show('loot-guide');renderLootGuide()}
  $('#loot-guide-menu-btn')?.addEventListener('click',openLootGuide);$('#loot-guide-back-btn')?.addEventListener('click',goMenu);
  spriteAtlas.addEventListener?.('load',()=>{drawEnemySprite.poseCache=null;if(state==='lootguide')renderLootGuide()});
  // v300.8. Both sheets have sixteen 96px cells per row with a 2px gutter.
  // The simulation drives these clocks. Drawing twice cannot advance a pose.
  const flightSheet=loadBossAsset('assets/enemies/flight-fleet-v308.webp',true);
  const specialistSheet=loadBossAsset('assets/enemies/specialists-fleet-v308.webp',true);
  const flightClips={wing:0,drone:1,turret:2,'wake-jackal':3,'bell-tender':4,'iris-scarab':5,'splice-moth':6};
  const flightHz=[1.32,.95,.76,1.55,.93,.84,1.76];
  const clipIndex=e=>flightClips[e.combatRole]??flightClips[e.type]??0;
  // The drawn hull follows the velocity of its own collision center. A short
  // damped response rounds over lane changes without adding any idle motion.
  function stepFieldHeading(e,id,vx,vy,dt){
    const r=e.roleState,mode=r?.mode;
    const previous=e.heading||0;
    e.previousHeading=previous;
    const fixed=e.rider||e.lurk||e.rangeTarget||e.kite?.mode==='grip'||e.vigil?.kind==='rail'||e.kite?.kind==='climber';
    const yaw=Math.atan2(-vy,Math.max(Math.abs(vx),26));
    let goal=fixed?0:clamp(yaw,-1.12,1.12);
    if(id===2)goal*=.72;
    if(id===4||id===5)goal=mode==='windup'||mode==='burst'||mode==='braced'?0:clamp(goal,-.56,.56);
    // Angle a flanker into the U-turn before the rear burst. Flip by
    // rotating a rigid ship around its center, never collapsing its width.
    if(id===3){
      if(mode==='turn'){
        const p=clamp(r.time/jackalTurnTime,0,1);
        if(e.lastFlightMode!=='turn'){
          e.turnSign=r.fromY<player.y?-1:1;
          e.turnStart=previous
        }
        const target=r.fromRear?e.turnSign*Math.PI:0;
        const u=smoothStep(p);
        goal=e.turnStart+(target-e.turnStart)*u;
        if(!r.fromRear&&Math.abs(e.turnStart)<.1)goal+=e.turnSign*Math.sin(p*Math.PI)*.64;
        e.heading=goal;e.headingRate=0;e.lastFlightMode=mode;return
      }
      if(r.facing>0&&mode!=='exit'){
        goal=(e.turnSign||1)*Math.PI;
        if(mode==='recover')goal*=1-smoothStep((r.time-.12)/.32)
      }
    }
    if(e.about)goal=Math.PI*smoothStep(e.about);
    if(e.kite?.kind==='wheel'||e.kite?.kind==='diver'||e.shoal){
      if(Math.hypot(vx,vy)>15){
        const raw=Math.atan2(-vy,-vx);
        goal=previous+Math.atan2(Math.sin(raw-previous),Math.cos(raw-previous))
      }else goal=previous
    }
    if(e.freeHeading&&!(e.kite?.kind==='wheel'||e.kite?.kind==='diver'||e.shoal)){
      const offset=Math.round(previous/(2*Math.PI))*2*Math.PI;
      e.previousHeading-=offset;
    }
    e.freeHeading=!!(e.kite?.kind==='wheel'||e.kite?.kind==='diver'||e.shoal);
    e.lastFlightMode=mode;
    // Exact critically damped spring for a fixed target over this tick.
    // Ignore discontinuities caused by scripted relocations or spawns.
    if(Math.hypot(vx,vy)>1350)goal=e.previousHeading;
    const rate=id===3?48:id===0?37:id===2?21:29,decay=Math.exp(-rate*dt);
    const gap=e.previousHeading-goal,term=(e.headingRate||0)+rate*gap;
    e.heading=goal+(gap+term*dt)*decay;
    e.headingRate=((e.headingRate||0)-term*rate*dt)*decay;
    if(Math.abs(e.heading)<.0001&&Math.abs(e.headingRate)<.001)e.heading=e.headingRate=0
  }
  function fieldHeading(e){
    if(settings.reducedMotion)return e.combatRole==='wake-jackal'&&e.roleState.facing>0||e.about>=.5?Math.PI:0;
    const angle=e.heading||0;
    if(!renderInterpolating||!Number.isFinite(e.previousHeading))return angle;
    return e.previousHeading+(angle-e.previousHeading)*renderBlend
  }
  function stepFieldPose(e,dt,held){
    if(held||!(dt>0)){e.previousHeading=e.heading;return}
    const id=clipIndex(e),r=e.roleState,mode=r?.mode;
    const vx=Number.isFinite(e.prevX)?(e.x-e.prevX)/dt:0,vy=Number.isFinite(e.prevY)?(e.y-e.prevY)/dt:0;
    const phase=e.flightPhase??(((e.phase||0)*.163+e.x*.0021+e.y*.0031)%1+1)%1;
    const pace=clamp(Math.abs(vx)/240,0,1.6);
    e.flightPhase=(phase+dt*flightHz[id]*(.88+.24*pace))%1;
    stepFieldHeading(e,id,vx,vy,dt);
    if(id>=3){
      const deploy=id===5?scarabPetalsOpen(e):mode==='windup'||mode==='burst';
      const duration=deploy?[.18,.26,.16,.32][id-3]:.23;
      const prior=e.deploy||0;
      e.deploy=clamp(prior+(deploy?dt:-dt)/duration,0,1);
      if(e.deploy!==prior&&(e.deploy===1||e.deploy===0))e.flightPhase=0
    }
    e.kickTime=Math.max(0,(e.kickTime||0)-dt);
    if(e.recoil===.14){e.kickTime=.18;e.recoil=0}
  }
  function flightPhaseOf(e){
    const phase=e.flightPhase??0;
    return settings.reducedMotion||e.lurk?.mode==='sleep'||e.rangeTarget?0:phase
  }
  function flightPose(e,id){
    const phase=flightPhaseOf(e);
    // Rows 6-9 hold true roll views for wings and drones. Use the
    // vertical component of heading so a full circle never snaps at pi.
    if(id<2&&!settings.reducedMotion&&!e.rangeTarget&&!e.lurk){
      const bank=clamp(Math.sin(fieldHeading(e))/.84,-1,1);
      if(Math.abs(bank)>.085)return 96+id*32+Math.round(15.5*(1+bank))
    }
    if(id<3)return id*32+Math.floor(phase*32);
    const base=(id-3)*64,deploy=e.deploy||0;
    if(settings.reducedMotion)return base+(deploy>=.5?48:0);
    if(deploy<=0)return base+Math.floor(phase*32);
    if(deploy>=1)return base+48+Math.floor(phase*16);
    return base+32+Math.round(deploy*15)
  }
  function drawFlightCell(c,art,frame,x,y,w,h){
    c.imageSmoothingEnabled=true;
    c.drawImage(art,frame%16*96+2,Math.floor(frame/16)*96+2,92,92,x,y,w,h)
  }
  function flightKick(e){
    const u=1-clamp((e.kickTime||0)/.18,0,1);
    return u<1?Math.sin(Math.PI*u)*(1-u)*2.1:0
  }
  function drawSpecialistBody(e,size){
    if(!specialistSheet.ready||specialistSheet.naturalWidth!==1536)return false;
    const id=clipIndex(e),placement=interpolatedPlacement(e);
    ctx.save();ctx.translate(e.x+placement.dx,e.y+placement.dy);
    ctx.rotate(fieldHeading(e));
    if(!settings.reducedMotion)ctx.translate(flightKick(e),0);
    if(e.hitFlash>0)ctx.filter='brightness(1.35)';
    drawFlightCell(ctx,specialistSheet,flightPose(e,id),-size/2,-size/2,size,size);
    ctx.restore();return true
  }
  // The light-mode night renderer derives silhouettes from a small, stable
  // bank of stamps. Daytime clips draw straight from the decoded WebP.
  const motionStamps=new Map();
  function drawFlightBody(e,w,h,charge){
    if(!flightSheet.ready||flightSheet.naturalWidth!==1536)return false;
    const id=clipIndex(e),frame=flightPose(e,id);
    if(nightStamp){
      const key=frame-frame%2;
      let stamp=motionStamps.get(key);
      if(!stamp){stamp=document.createElement('canvas');stamp.width=w;stamp.height=h;
        drawFlightCell(stamp.getContext('2d'),flightSheet,key,0,0,w,h);motionStamps.set(key,stamp)}
      drawNightStamp(e,stamp,w,h,frame)
    }else drawFlightCell(ctx,flightSheet,frame,-w/2,-h/2,w,h);
    if(charge>0&&id!==0){
      const turret=id===2;
      ctx.save();ctx.translate(turret?-17:-21,turret?-8:-1);ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=.84*charge;ctx.fillStyle=turret?'#ff3ea5':'#ff9825';ctx.beginPath();ctx.arc(0,0,2+charge*4,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff6e3';ctx.beginPath();ctx.arc(0,0,1+2*charge,0,Math.PI*2);ctx.fill();ctx.restore()
    }
    return true
  }
  function enemyEndpointSurface(type,col,nextCol,row,w,h,mix){
    // A tablet keeps a few in-between poses too: painting them anew for every picture is what slows its graphics chip.
    const light=touchAPI?.light;if(light)mix=Math.round(mix*4)/4;
    if(!['wing','drone','turret'].includes(type)||!light&&((mix!==0&&mix!==1)||type==='wing'&&mix===1)||!spriteAtlas.complete||!spriteAtlas.naturalWidth||!spriteAtlas.naturalHeight)return null;
    let cache=drawEnemySprite.poseCache;
    if(!cache||cache.source!==spriteAtlas.src||cache.width!==spriteAtlas.naturalWidth||cache.height!==spriteAtlas.naturalHeight){
      cache={source:spriteAtlas.src,width:spriteAtlas.naturalWidth,height:spriteAtlas.naturalHeight,frames:new Map()};drawEnemySprite.poseCache=cache
    }
    const key=[type,col,nextCol,row,w,h,mix].join('/');if(cache.frames.has(key))return cache.frames.get(key);
    const surface=document.createElement('canvas');surface.width=w;surface.height=h;const raster=surface.getContext('2d');
    raster.clearRect(0,0,w,h);raster.globalCompositeOperation='source-over';
    if(!atlasCell(col,row,w/2,h/2,w,h,1-mix,'none',raster))return null;
    if(mix>0){raster.globalCompositeOperation='lighter';if(!atlasCell(nextCol,row,w/2,h/2,w,h,mix,'none',raster))return null;raster.globalCompositeOperation='source-over'}
    // Only the six authored endpoint poses are normally retained. Keep a hard
    // bound as well, without quantizing any intervening animation blend.
    cache.frames.set(key,surface);if(cache.frames.size>(light?64:6))cache.frames.delete(cache.frames.keys().next().value);
    return surface
  }
  function drawIrisScarab(e){
    const open=scarabPetalsOpen(e),animated=drawSpecialistBody(e,72);
    ctx.save();ctx.translate(e.x,e.y);
    if(!animated&&!sheetCell(irisScarabArt,open?1:0,0,2,1,0,0,72,72,1,e.hitFlash>0?'brightness(1.4)':'none')){
      ctx.fillStyle='#574354';ctx.fillRect(-21,-4,51,8);
      for(const side of [-1,1]){
        const tip=side*(open?10:1);
        ctx.fillStyle='#657246';ctx.strokeStyle='#b7b39a';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.moveTo(-32,tip);ctx.lineTo(-15,side*(open?17:11));ctx.lineTo(12,side*(open?23:16));
        ctx.lineTo(26,side*8);ctx.lineTo(19,side*(open?6:1));ctx.closePath();ctx.fill();ctx.stroke()
      }
    }
    const {mode,time,followAngle}=e.roleState;
    if(mode==='windup'||(mode==='burst'&&followAngle!=null)){
      const charge=mode==='windup'?time/scarabShotDelay:(time-scarabLockTime)/(scarabBurstDelay-scarabLockTime);
      ctx.translate(-22,0);ctx.rotate(mode==='windup'?Math.PI:followAngle);
      ctx.fillStyle='#260c24';ctx.fillRect(0,-3,24+charge*12,6);
      ctx.fillStyle='#ff669e';ctx.fillRect(0,-1.5,24+charge*12,3);
      ctx.fillStyle='#ffebf5';ctx.beginPath();ctx.arc(0,0,2+charge*3,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  }
  function drawRepairCross(x,y,size){
    ctx.fillStyle='#082326';ctx.fillRect(x-size-2,y-3,2*size+4,6);ctx.fillRect(x-3,y-size-2,6,2*size+4);
    ctx.fillStyle='#83ffce';ctx.fillRect(x-size,y-1.5,2*size,3);ctx.fillRect(x-1.5,y-size,3,2*size)
  }
  function drawMothField(e){
    const role=e.roleState,charging=role.mode==='windup';
    if(!charging&&role.mode!=='recover')return;
    const p=clamp(role.time/(charging?mothWindup:mothRecovery),0,1),turn=Math.PI*2;
    ctx.save();ctx.translate(e.x,e.y);
    if(!charging)ctx.globalAlpha=1-p*p;
    // The boundary stays at the real repair radius while the dishes charge.
    ctx.beginPath();ctx.arc(0,0,mothReach,0,turn);
    if(!settings.clearCombat){
      const glow=ctx.createRadialGradient(0,0,20,0,0,mothReach);
      glow.addColorStop(0,charging?'#bd90ff24':'#70ffca38');glow.addColorStop(.76,'#64fcd50c');
      glow.addColorStop(1,charging?'#b298ff2e':'#79ffd653');ctx.fillStyle=glow;ctx.fill()
    }
    if(charging)ctx.setLineDash([9,6]);
    ctx.strokeStyle='#10112eb0';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle=charging?'#caafff':'#7dffd2';ctx.lineWidth=1.8;ctx.stroke();ctx.setLineDash([]);
    if(charging){
      ctx.beginPath();ctx.arc(0,0,41,0,turn);ctx.strokeStyle='#110c29';ctx.lineWidth=5;ctx.stroke();
      ctx.beginPath();ctx.arc(0,0,41,-Math.PI/2,turn*p-Math.PI/2);ctx.strokeStyle='#e9d8ff';ctx.lineWidth=3;ctx.stroke()
    }else{
      const radius=settings.reducedMotion?mothReach-8:32+(mothReach-32)*(1-(1-p)**3);
      ctx.beginPath();ctx.arc(0,0,radius,0,turn);ctx.lineWidth=9;ctx.strokeStyle='#71ffbd54';ctx.stroke();
      ctx.lineWidth=2.5;ctx.strokeStyle='#dbfff5';ctx.stroke()
    }
    for(let i=0;i<4;i++){
      const a=(i+.5)*Math.PI/2;
      drawRepairCross(Math.cos(a)*mothReach,Math.sin(a)*mothReach,6)
    }
    ctx.restore()
  }
  function drawMothRepair(e){
    const remaining=e.repairFlash/mothRecovery,below=e.y<130;
    const offset=e.r+13+(settings.reducedMotion?0:(1-remaining)*14);
    ctx.save();ctx.translate(e.x,e.y+(below?offset:-offset));
    ctx.globalAlpha=Math.min(1,remaining*3);drawRepairCross(0,below?15:-7,7);
    ctx.fillStyle='#061b24';ctx.fillRect(-16,2,32,6);
    ctx.fillStyle='#83ffce';ctx.fillRect(-15,3,30*e.hp/e.maxHp,4);ctx.restore()
  }
  function drawSpliceMoth(e){
    if(drawSpecialistBody(e,66))return;
    const focused=e.roleState.mode==='windup';
    ctx.save();ctx.translate(e.x,e.y);
    if(!sheetCell(spliceMothArt,focused?1:0,0,2,1,0,0,66,66,1,e.hitFlash>0?'brightness(1.4)':'none')){
      ctx.fillStyle='#746579';ctx.beginPath();ctx.moveTo(-29,0);ctx.lineTo(-9,-4);ctx.lineTo(26,-4);ctx.lineTo(21,5);ctx.lineTo(-15,4);ctx.closePath();ctx.fill();
      for(const side of [-1,1]){
        const rim=side*(focused?10:21);
        ctx.strokeStyle='#aba2ac';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(11,side*3);ctx.lineTo(-7,rim);
        ctx.lineTo(-20,rim);ctx.lineTo(-26,side*(focused?4:15));ctx.stroke();
        ctx.fillStyle='#dcc1ee';ctx.fillRect(-27,side*(focused?4:15)-1,4,2)
      }
    }
    ctx.restore()
  }
  // The same tall curved sheet that hangs on the line. Cool glass is a courier's shield;
  // glass still orange from the furnace is falling and will hurt.
  function drawPane(x,y,w,h,turn=0,warm=false){
    ctx.save();ctx.translate(x,y);ctx.rotate(turn);
    const shape=()=>{ctx.beginPath();ctx.moveTo(-w,-h+w);ctx.bezierCurveTo(-w,-h-w*.2,w,-h-w*.2,w,-h+w);ctx.lineTo(w,h-w);ctx.bezierCurveTo(w,h+w*.2,-w,h+w*.2,-w,h-w);ctx.closePath()};
    const body=ctx.createLinearGradient(-w,-h,w,h);body.addColorStop(0,warm?'#ffd98acc':'#8fe6dccc');body.addColorStop(.5,warm?'#c8602acc':'#2b7780b0');body.addColorStop(1,warm?'#ffb04acc':'#5cc4c0cc');
    ctx.strokeStyle='#04141a';ctx.lineWidth=4.5;shape();ctx.stroke();ctx.fillStyle=body;shape();ctx.fill();
    ctx.strokeStyle='#f2fffb';ctx.lineWidth=1.6;shape();ctx.stroke();
    ctx.globalAlpha=.85;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-w*.5,-h+w*1.1);ctx.lineTo(-w*.5,h*.3);ctx.moveTo(-w*.5,h*.48);ctx.lineTo(-w*.5,h*.62);ctx.stroke();ctx.restore()
  }
  function drawEnemySprite(e){
    if(e.courier?.pane)drawPane(e.x-20,e.y,9,27,.06*Math.sin(t*1.7+e.phase));
    if(e.combatRole==='splice-moth'){drawSpliceMoth(e);return}
    if(e.combatRole==='iris-scarab'){drawIrisScarab(e);return}
    if(e.combatRole==='bell-tender'){
      const role=e.roleState,mode=role.mode;
      if(mode==='approach')drawBellBuoy(e.x,e.y+bellMountY,false);
      if(mode==='windup'){
        const t=clamp(role.time/bellClawTime,0,1),lower=t*t*(3-2*t);
        const x=e.x+(role.anchorX-e.x)*lower,y=e.y+bellMountY+(role.anchorY-e.y-bellMountY)*lower;
        ctx.save();ctx.beginPath();ctx.moveTo(e.x,e.y+9);ctx.lineTo(x,y);
        ctx.strokeStyle='#231c27';ctx.lineWidth=4;ctx.stroke();
        ctx.strokeStyle='#d0b59d';ctx.lineWidth=2;ctx.setLineDash([4,2]);ctx.stroke();ctx.restore();
        drawBellBuoy(x,y,false)
      }
      if(!drawSpecialistBody(e,64)&&!sheetCell(bellTenderArt,mode==='approach'?0:1,0,2,1,e.x,e.y,64,64,1,e.hitFlash>0?'brightness(1.35)':'none')){
        ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle='#b6ab94';ctx.beginPath();ctx.ellipse(0,0,26,16,0,Math.PI,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#98b7aa';ctx.lineWidth=3;
        for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*17,0);ctx.lineTo(side*19,9);ctx.lineTo(side*(mode==='approach'?8:23),17);ctx.stroke()}
        ctx.restore()
      }
      return
    }
    if(e.combatRole==='wake-jackal'){
      const role=e.roleState,mode=role.mode,open=mode==='windup'||mode==='burst';
      const hooks=role.attack==='hooks',charge=Math.min(1,role.time/(hooks?jackalHookWarning:wakeJackalWarning));
      if(open&&hooks){
        ctx.save();ctx.translate(role.targetX,role.targetY);ctx.strokeStyle='#ff90c5';ctx.lineWidth=2;
        const gap=10+(1-charge)*9;
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(side*(gap+4),-5);ctx.lineTo(side*gap,0);ctx.lineTo(side*(gap+4),5);ctx.stroke()
        }
        ctx.restore()
      }
      const animated=drawSpecialistBody(e,64);
      ctx.save();ctx.translate(e.x,e.y);
      if(role.facing>0)ctx.scale(-1,1);
      if(!animated&&mode==='sweep'){
        for(const side of [-1,1]){
          ctx.fillStyle='#ce267b';ctx.fillRect(18,side*4-2,19,4);
          ctx.fillStyle='#ffadd8';ctx.fillRect(18,side*4-1,12,2)
        }
      }
      if(!animated&&!sheetCell(wakeJackalArt,open?1:0,0,2,1,0,0,64,64,1,e.hitFlash>0?'brightness(1.35)':'none')){
        ctx.fillStyle='#8f9bae';ctx.beginPath();ctx.moveTo(-27,0);ctx.lineTo(16,-5);ctx.lineTo(21,0);ctx.lineTo(16,5);ctx.closePath();ctx.fill();
        const tip=open?21:12;
        for(const side of [-1,1]){
          ctx.strokeStyle='#c4c4ca';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-5,side*3);ctx.lineTo(23,side*(tip-6));ctx.lineTo(16,side*tip);ctx.lineTo(1,side*(tip-1));ctx.stroke();
          ctx.fillStyle='#ff3ca6';ctx.fillRect(15,side*(tip-4)-1,7,2)
        }
      }
      if(open){
        if(hooks){for(const side of [-1,1])drawEmitterCharge(0,side*14,charge,'#ff42a5')}
        else{
          drawEmitterCharge(-21,0,mode==='burst'?1:charge,'#ff42a5');
          ctx.fillStyle='#ff9eca';
          for(let i=0;i<3;i++)ctx.fillRect(-33-i*10,-1,5,2)
        }
      }
      ctx.restore();return
    }
    if(e.animOffset===undefined)e.animOffset=e.phase;
    const row=e.type==='turret'?3:2,baseCol=e.type==='drone'?2:0,rate=3.4,w=e.type==='turret'?62:e.type==='wing'?54:64,h=e.type==='turret'?58:e.type==='wing'?44:52,impact=clamp((e.hitFlash||0)/.12,0,1),motion=settings.reducedMotion?0:1,smooth=value=>value*value*(3-2*value);
    let frame=0,next=1,mix=0;
    if(e.type==='turret'){
      const firing=e.fireAnim||0;
      // The second native pose contains the charged muzzle. It belongs to
      // the real firing cycle, rather than an unrelated repeating idle loop.
      if(e.combatRole==='sentry'){const role=e.roleState;mix=smooth(role?.mode==='windup'?clamp(role.time/.65,0,1):role?.mode==='recover'?1-clamp(role.time/.24,0,1):0)}
      else if(e.telegraphFire&&firing>0)mix=smooth(firing<=.42?clamp((firing-.06)/.36,0,1):1-clamp((firing-.49)/.23,0,1));
      else if(!e.telegraphFire&&e.x<W-100&&Number.isFinite(e.cool))mix=smooth(clamp(1-Math.max(0,e.cool)/.38,0,1));
    }else if(e.type==='drone'){
      const firing=e.fireAnim||0,raw=firing<=.3?clamp((firing-.08)/.22,0,1):1-clamp((firing-.3)/.34,0,1);mix=smooth(raw)
    }else{
      const position=((t+e.animOffset)*rate)%2;frame=Math.floor(position);next=(frame+1)%2;mix=smooth(clamp((position-frame-.72)/.28,0,1))
    }
    const col=baseCol+frame,nextCol=baseCol+next;
    const placement=interpolatedPlacement(e);
    ctx.save();ctx.translate(e.x+placement.dx,e.y+placement.dy);
    ctx.rotate(fieldHeading(e)+(e.lurk?.turn||0));
    if(motion)ctx.translate(flightKick(e)+impact*impact*.38,0);
    ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.filter=impact>0?`brightness(${1+impact*(settings.reducedMotion?.2:.32)}) saturate(${1-impact*.07})`:'none';
    // Interpolate native color and coverage once. Drawing a fully opaque old
    // pose under the next pose would leave its fins and cables visible.
    let rendered=drawFlightBody(e,w,h,mix);
    if(!rendered){
      let surface=enemyEndpointSurface(e.type,col,nextCol,row,w,h,mix);rendered=!!surface;
      if(!surface){
        const buffers=drawEnemySprite.frameBuffers||(drawEnemySprite.frameBuffers=new Map());
        if(!buffers.has(e.type)){const scratch=document.createElement('canvas');scratch.width=w;scratch.height=h;buffers.set(e.type,scratch)}
        surface=buffers.get(e.type);const raster=surface.getContext('2d');raster.clearRect(0,0,w,h);raster.globalCompositeOperation='source-over';
        rendered=atlasCell(col,row,w/2,h/2,w,h,1-mix,'none',raster);
        if(rendered&&mix>0){raster.globalCompositeOperation='lighter';atlasCell(nextCol,row,w/2,h/2,w,h,mix,'none',raster);raster.globalCompositeOperation='source-over'}
      }
      if(rendered){ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';if(nightStamp)drawNightStamp(e,surface,w,h);else ctx.drawImage(surface,-w/2,-h/2,w,h)}
      else{ctx.fillStyle=e.c;poly(0,0,e.r,e.type==='wing'?3:e.type==='turret'?8:5,Math.PI);ctx.fill();ctx.fillStyle='#080a19';ctx.beginPath();ctx.arc(0,0,e.r*.42,0,7);ctx.fill()}
    }
    ctx.filter='none';
    drawEnemyRoleAccent(e);
    if(e.telegraphFire&&(e.type!=='turret'||!rendered)&&e.fireAnim>0&&!e.fireReleased){const charge=clamp(e.fireAnim/.42,0,1),pulse=settings.reducedMotion?.65:.55+Math.sin(t*28)*.25;ctx.globalCompositeOperation='screen';ctx.globalAlpha=(.2+charge*.8)*pulse;ctx.fillStyle='#ff9b68';ctx.shadowColor='#ff3d81';ctx.shadowBlur=8+charge*18;ctx.beginPath();ctx.arc(-e.r*.7,0,2+charge*5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=1;ctx.beginPath();ctx.arc(-e.r*.7,0,5+charge*7,0,Math.PI*2);ctx.stroke()}
    ctx.restore()
  }
  function drawEnemyRoleAccent(e){
    if(!e.combatRole)return;
    ctx.save();ctx.globalAlpha=.9;ctx.shadowBlur=0;
    if(e.combatRole==='sentry'){
      ctx.fillStyle='#ffd166';ctx.fillRect(-11,-4,5,1.5);ctx.fillRect(-11,2.5,5,1.5)
    }else if(e.combatRole==='interceptor'){
      const role=e.roleState,charging=role?.mode==='windup',progress=charging?clamp(role.time/.55,0,1):0;
      ctx.fillStyle='#ff789e';ctx.fillRect(10,-5,5,2);ctx.fillRect(10,3,5,2);
      if(charging){ctx.globalCompositeOperation='screen';ctx.globalAlpha=.55+progress*.4;ctx.shadowColor='#ff648d';ctx.shadowBlur=5+progress*8;ctx.beginPath();ctx.moveTo(14,-4);ctx.lineTo(22+progress*9,0);ctx.lineTo(14,4);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fff0f6';ctx.fillRect(11,-3,4,1.5);ctx.fillRect(11,1.5,4,1.5)}
    }
    ctx.restore()
  }
  // Keep a short history in arena coordinates. Movement is sampled on the
  // simulation clock so mouse, keyboard and stick turns leave the same wake.
  const wake={owner:null,points:Array.from({length:24},()=>({x:0,y:0})),end:0,count:0,bank:0,rollRate:0};
  function sampleFighterWake(dt){
    const points=wake.points,prior=points[wake.end];
    if(wake.owner!==player||settings.reducedMotion||settings.clearCombat||player.focus||
       !wake.count||dt>.05||Math.abs(prior.x-player.x)+Math.abs(prior.y-player.y)>28){
      wake.owner=player;wake.count=0;wake.bank=wake.rollRate=0
    }
    if(wake.count){
      const incline=clamp((player.y-prior.y)/Math.max(1,player.speed*dt),-1,1);
      // Ease into a roll without delaying any position or input changes.
      const target=incline*.095,rate=27,gap=wake.bank-target,k=wake.rollRate+rate*gap;
      const decay=Math.exp(-rate*dt);
      wake.bank=target+(gap+k*dt)*decay;
      wake.rollRate=(wake.rollRate-rate*k*dt)*decay
    }
    wake.end=(wake.end+1)%points.length;
    const p=points[wake.end];p.x=player.x;p.y=player.y;
    wake.count=Math.min(wake.count+1,points.length)
  }
  function drawFighterWake(){
    if(wake.owner!==player||wake.count<3||player.focus||settings.reducedMotion||settings.clearCombat)return;
    const jet=liveries[skinIndex()].jet;
    const points=wake.points,tip=points[wake.end];
    if(tip.x!==player.x||tip.y!==player.y)return;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(let j=0;j<2;j++){
      const color=j?jet+'ec':jet;ctx.strokeStyle=color;
      let px=player.x-37,py=player.y;
      for(let i=2;i<wake.count;i+=2){
        const p=points[(wake.end-i+points.length)%points.length],u=i/points.length;
        const x=p.x-37-75*u,y=p.y;
        ctx.lineWidth=(j?2.1:8)*(1-u)+.3;ctx.globalAlpha=(j?.7:.32)*(1-u)**1.6;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();px=x;py=y
      }
    }
    ctx.restore()
  }
  function drawPlayerAndPod(){
    if(!player)return;const p=player.pod,podColor=forceColors[player.laserColor]||'#4ef5ff';
    for(const bit of bitPositions()){ctx.save();ctx.translate(bit.x,bit.y);ctx.rotate(settings.reducedMotion?0:Math.sin(t*2.2)*.035);paintDefenseBit(ctx,player.laserColor==='red'?'#ff6483':'#d9f8ff',t);ctx.restore()}
    if(p.owned){
      if(p.mode==='docked'){ctx.strokeStyle=podColor+'66';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(player.x+(p.dockSide==='rear'?-25:25),player.y);ctx.lineTo(p.x,p.y);ctx.stroke()}
      const shipPod=podKit();if(!shipPod?.drawPod(ctx,gunPicture(shipPod.kind))){
      ctx.save();ctx.translate(p.x,p.y);const pulse=settings.reducedMotion?1:1+Math.sin(p.phase*5)*.025,pose=settings.reducedMotion?0:Math.floor(p.phase*8)%4;ctx.scale(p.r/13*pulse,p.r/13*pulse);ctx.shadowBlur=24;ctx.shadowColor=podColor;ctx.globalCompositeOperation='source-over';
      if(!atlasCell(pose,1,0,0,51,51)){if(!settings.reducedMotion)ctx.rotate(p.phase*2.5);ctx.fillStyle=podColor;for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.fillRect(6,-2,9,4)}ctx.beginPath();ctx.arc(0,0,10,0,7);ctx.fill()}
      ctx.globalCompositeOperation='screen';ctx.globalAlpha=.34;ctx.fillStyle=podColor;ctx.beginPath();ctx.arc(0,0,13,0,7);ctx.fill();ctx.restore()}
    }
    ctx.save();ctx.translate(player.x,player.y);
    const calm=settings.reducedMotion||settings.clearCombat||player.focus;
    const bank=wake.owner===player&&!calm?wake.bank:0;
    ctx.rotate(bank);
    const shipHull=hullKit();shipHull?.drawUnder(ctx);
    ctx.globalAlpha=player.inv>0?(settings.reducedMotion?.9:.84+Math.sin(t*18)*.1):1;
    if(!paintFighter(ctx,skinIndex(),bank/.095,t,calm,p.owned&&p.mode==='docked'&&p.dockSide==='rear')&&
       !atlasCell(calm?0:Math.floor(t*9)%4,0,0,0,88,70)){
      ctx.fillStyle='#ecffff';ctx.beginPath();ctx.moveTo(21,0);ctx.lineTo(-12,-12);ctx.lineTo(-5,0);ctx.lineTo(-12,12);ctx.closePath();ctx.fill()
    }
    ctx.shadowBlur=0;shipHull?.drawOn(ctx);ctx.restore();drawPlayerShield();shipHull?.drawOver(ctx);drawHullPlates()
  }
  // Separate hard-light facets follow the nose, wings and engine housing.
  // Gaps and a translucent surface keep the fighter readable inside its ward.
  const playerShieldFacets=[
    [[49,-1],[36,-14],[15,-22],[24,-10],[42,-1]],
    [[13,-23],[-8,-31],[-27,-29],[-33,-18],[-15,-20],[2,-16]],
    [[-34,-15],[-40,-7],[-40,7],[-34,15],[-30,7],[-30,-7]],
    [[13,23],[-8,31],[-27,29],[-33,18],[-15,20],[2,16]],
    [[49,1],[36,14],[15,22],[24,10],[42,1]]
  ];
  // Each charge lights one symmetric pair, from the nose back toward the engines.
  const shieldChargeEdges=[
    [[46,-2],[36,-12],[27,-16]],
    [[21,-19],[13,-23],[3,-26]],
    [[-3,-28],[-11,-31],[-22,-30]],
    [[-28,-27],[-34,-18],[-38,-13]]
  ];
  // Render-only hit feedback. The thin line under the hull plates follows the
  // existing immunity clock. Spawn and cinematic protection never start it.
  let impactCue=null;
  function drawImpactCue(){
    const hit=impactCue;
    if(!hit||hit.owner!==player||player.hp<=0||player.inv<=0)return;
    const age=t-hit.at;
    if(age<0||age>=hit.span||player.inv>hit.span)return;
    ctx.save();ctx.translate(player.x,player.y);
    const half=16*player.inv/hit.span;
    ctx.fillStyle='#040918e6';ctx.fillRect(-20,21,34,4.5);
    ctx.fillStyle=hit.tint;ctx.fillRect(-3-half,22,2*half,2.5);
    // Only a moving projectile gives us a reliable incoming direction.
    if(hit.angle!==null&&age<.29&&!settings.clearCombat&&!settings.reducedMotion&&!player.focus){
      const q=age/.29,travel=1-(1-q)**3;
      ctx.rotate(hit.angle);
      ctx.translate((hit.shielded?40:30)+travel*16,0);
      ctx.lineJoin='round';ctx.lineCap='round';
      ctx.shadowColor=hit.tint;ctx.shadowBlur=8;
      for(const i of [-1,0,1]){
        ctx.save();ctx.translate(-Math.abs(i)*3,i*(12+travel*5));ctx.rotate(i*(.38+q*.44));
        ctx.beginPath();ctx.moveTo(-2,-5);ctx.lineTo(1,0);ctx.lineTo(-2,5);
        ctx.globalAlpha=(1-q)*.95;ctx.lineWidth=3;ctx.strokeStyle=hit.tint;ctx.stroke();
        ctx.lineWidth=1.2;ctx.strokeStyle='#fff';ctx.stroke();
        ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(6+(i?10:16)*(1-q),0);ctx.strokeStyle=hit.tint;ctx.stroke();ctx.restore();
      }
    }
    ctx.restore()
  }
  function drawHullPlates(){
    if(!player||player.hp<=0)return;
    const max=Math.max(1,player.maxHp),slots=Math.min(max,8),filled=clamp(player.hp/max,0,1)*slots;
    const gap=1.5,width=Math.min(7,(37-(slots-1)*gap)/slots),span=slots*width+(slots-1)*gap;
    const tint=player.hp===1?'#ff7177':player.hp/max<=.5?'#ffc26b':'#f3edde';
    ctx.save();ctx.translate(player.x-3-span/2,player.y+34>H?player.y-33:player.y+29);
    ctx.lineWidth=2;ctx.strokeStyle='#10141d';ctx.lineJoin='round';
    for(let i=0;i<slots;i++){
      const x=i*(width+gap),amount=clamp(filled-i,0,1);
      ctx.beginPath();ctx.rect(x,0,width,4);ctx.stroke();ctx.fillStyle='#424750';ctx.fill();
      if(amount>0){ctx.beginPath();ctx.rect(x,0,Math.max(1,width*amount),4);ctx.fillStyle=tint;ctx.fill()}
    }
    ctx.restore()
  }
  function drawPlayerShield(){
    if(!player)return;
    const impact=clamp((player.shieldHit||0)/.28,0,1),wake=clamp((player.shieldWake||0)/.65,0,1);
    if(player.shield<=0&&impact<=0)return;
    const active=player.shield>0?1:impact,flash=settings.reducedMotion?0:impact,assemble=settings.reducedMotion?0:wake;
    ctx.save();ctx.translate(player.x,player.y);ctx.globalCompositeOperation='screen';ctx.lineJoin='round';
    const glass=ctx.createLinearGradient(-38,-27,49,24);glass.addColorStop(0,'#3e9bba');glass.addColorStop(.5,'#5acde0');glass.addColorStop(1,'#ffda83');
    const edge=ctx.createLinearGradient(-36,0,49,0);edge.addColorStop(0,'#498d9d');edge.addColorStop(.48,'#84cfd3');edge.addColorStop(1,'#ffe4a1');
    for(let index=0;index<playerShieldFacets.length;index++){
      const facet=playerShieldFacets[index],growth=1+assemble*.07,trace=()=>{ctx.beginPath();facet.forEach(([x,y],i)=>{const px=x*growth,py=y*growth;i?ctx.lineTo(px,py):ctx.moveTo(px,py)});ctx.closePath()};
      ctx.save();trace();ctx.fillStyle=glass;ctx.globalAlpha=active*(.055+assemble*.08+flash*.22);ctx.fill();
      ctx.strokeStyle=edge;ctx.lineWidth=.75+flash*.65;ctx.globalAlpha=active*(.3+assemble*.25+flash*.4);ctx.shadowColor='#9ceaff';ctx.shadowBlur=2+flash*6;ctx.stroke();
      ctx.shadowBlur=0;trace();ctx.clip();ctx.globalAlpha=active*(.1+flash*.16);ctx.strokeStyle='#a8eaff';ctx.lineWidth=.45;
      for(let x=-48;x<54;x+=9){ctx.beginPath();ctx.moveTo(x,-33);ctx.lineTo(x+28,33);ctx.stroke()}
      ctx.restore()
    }
    const charges=clamp(player.shield,0,shieldChargeEdges.length);
    ctx.globalCompositeOperation='source-over';ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowBlur=0;
    for(let i=0;i<shieldChargeEdges.length;i++){
      const lit=i<charges,breaking=i===charges&&impact>0;
      if(!lit&&!breaking)continue;
      ctx.beginPath();
      for(const side of [-1,1]){
        shieldChargeEdges[i].forEach(([x,y],j)=>j?ctx.lineTo(x,y*side):ctx.moveTo(x,y*side));
      }
      ctx.globalAlpha=lit?1:impact;ctx.strokeStyle='#0a2639';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle=breaking?'#ffffff':'#77f4ff';ctx.lineWidth=2;ctx.stroke();
    }
    if(player.shield>shieldChargeEdges.length){
      ctx.globalAlpha=1;ctx.fillStyle='#c6fbff';ctx.font='bold 10px sans-serif';
      ctx.fillText('+'+(player.shield-shieldChargeEdges.length),-38,-19)
    }
    // Wing emitters tie the projected facets back to the ship's own armor.
    ctx.globalAlpha=active*(.65+flash*.3);ctx.fillStyle='#c4f7ff';ctx.shadowColor='#5be3ff';ctx.shadowBlur=4;
    for(const side of[-1,1]){ctx.save();ctx.translate(-17,side*20);ctx.rotate(side*.34);ctx.fillRect(-3,-.65,6,1.3);ctx.restore()}
    if(flash>0){ctx.globalAlpha=flash*.65;ctx.strokeStyle='#f1fcff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(31,-13);ctx.lineTo(46,0);ctx.lineTo(31,13);ctx.stroke()}
    ctx.restore()
  }
  function armorPanelPath(width,height){ctx.beginPath();ctx.moveTo(-width*.34,-height*.5);ctx.lineTo(width*.34,-height*.5);ctx.lineTo(width*.5,0);ctx.lineTo(width*.34,height*.5);ctx.lineTo(-width*.34,height*.5);ctx.lineTo(-width*.5,0);ctx.closePath()}
  function drawBloodstarScratchCell(asset,col,row,cols,rows,composite='source-over',alpha=1,filter='none'){if(!asset?.ready||!asset.naturalWidth)return false;const sw=asset.naturalWidth/cols,sh=asset.naturalHeight/rows;bloodstarScratchCtx.save();bloodstarScratchCtx.globalCompositeOperation=composite;bloodstarScratchCtx.globalAlpha=alpha;bloodstarScratchCtx.filter=filter;bloodstarScratchCtx.imageSmoothingEnabled=true;bloodstarScratchCtx.imageSmoothingQuality='high';bloodstarScratchCtx.drawImage(asset,col*sw,row*sh,sw,sh,0,0,bloodstarScratch.width,bloodstarScratch.height);bloodstarScratchCtx.restore();return true}
  function weakPointPulse(e,index=0){return settings.reducedMotion?.5:.5+.5*Math.sin(e.clock*5.2+index*.8)}
  function bloodstarWeakHeat(e,index=0){
    const node=activeWeakNodes(e)[index],local=node?coreExposure.view(e,node):emptyCoreExposure;
    if(e.weakOpen){const duration=weakExposureDuration(e),warm=clamp((duration-e.weakTimer)/.22,0,1);return 1+warm*(.85+weakPointPulse(e,index)*.15)}
    if(local.open){const warm=clamp((1.8-local.remaining)/.22,0,1);return 1+warm*(.85+weakPointPulse(e,index)*.15)}
    return Math.max(e.weakTelegraph>0?clamp(1-e.weakTelegraph/(e.phase===1?.55:.42),0,1):0,local.state==='opening'?local.telegraph:local.stress*.35)
  }
  function drawBloodstarMaterialSockets(e,frame,asset){
    const phase=e.phase-1,points=bloodstarNodePixels[phase][frame],sw=asset.naturalWidth/2,sh=asset.naturalHeight/2,sx=frame%2*sw,sy=Math.floor(frame/2)*sh,scale=bloodstarScratch.width/sw;
    activeWeakNodes(e).forEach((node,index)=>{
      const point=points[index],rx=index<2?15:20,ry=index<2?22:18,cue=nodeMaterialCue(e,node,index);
      drawMaterialSocketSample(asset,{x:sx+point[0]-rx,y:sy+point[1]-ry,w:rx*2,h:ry*2},{x:point[0]*scale,y:point[1]*scale,w:rx*2*scale,h:ry*2*scale},{context:bloodstarScratchCtx,...cue,palette:'bloodstar',heat:bloodstarWeakHeat(e,index),health:node.hp/node.max,destroyed:node.destroyed,seed:index})
    })
  }
  function prefetchEarlyBossMaterialReadbacks(e,asset,nodes,points,type,phase,sx,sy){
    if(nativeSpritePartCapture||e!==boss)return null;
    // Mirrors drawMaterialSocketSample's destruction-surface substitution and rect scaling exactly.
    let source=asset,scaleX=1,scaleY=1;const module=window.StarfighterDestruction;
    if(module?.has(source)){
      const surface=module.surface(source,nativeSpriteBrokenGroups(e),{style:nativeSpriteStyle(e)});if(!surface)return null;
      if(surface!==source){scaleX=(surface.naturalWidth||surface.width)/(source.naturalWidth||source.width);scaleY=(surface.naturalHeight||surface.height)/(source.naturalHeight||source.height);source=surface}
    }
    const options={hue:[0,26,270,185,24][type],hueSpread:type===3?30:40},samples=[];
    for(let index=0;index<nodes.length;index++){
      const node=nodes[index];if(nativeSocketRemoved(e,node))continue;
      const point=points[index];if(!point)continue;
      // Copied expressions from the socket loop in drawEarlyMaterialSockets so every rectangle is bit-identical.
      const core=(type===1&&phase===0&&index===2)||(type===2&&index===2)||(type===3&&riftNodeSlot(e,node)===0),rx=type===0?(index<2?15:20):core?32:type===4?20:23,ry=type===0?(index<2?22:18):core?27:type===1?16:20;
      const materialRx=core?type===2?28:28:type===1?16:type===2?18:type===4?13:rx,materialRy=core?type===2?24:22:type===1?11:type===2?14:type===4?13:ry;
      const rect={x:sx+point[0]-materialRx,y:sy+point[1]-materialRy,w:materialRx*2,h:materialRy*2};
      samples.push({asset:source,rect:{x:rect.x*scaleX,y:rect.y*scaleY,w:rect.w*scaleX,h:rect.h*scaleY},options})
    }
    return prefetchNativeMaterialReadbacks(samples)
  }
  function drawEarlyMaterialSockets(e){
    // Bloodstar's material is painted inside each native frame, before blending.
    if(e.type===0)return;
    const phase=e.phase-1,type=e.type,nodes=activeWeakNodes(e);let asset,pose,points,cols=2,rows=2;
    if(type===0){pose=bloodstarAnimationState(e).frame;asset=bloodstarPhaseSprites[phase];points=bloodstarNodePixels[phase][pose]}
    else if(type===1){pose=twinMawFrame(e)+phase*2;asset=bossSprites[1];points=twinMawNodePixels[phase][pose%2]}
    else if(type===2){pose=helixFrame(e)+phase*2;asset=bossSprites[2];points=helixNodePixels[phase][pose%2]}
    else if(type===3){const frame=riftFrame(e),between=phase===0&&frame%2===1;asset=between?riftPhase1InbetweenSprite:riftPhaseSprites[phase];pose=phase===0?Math.floor(frame/2):frame;points=riftAnimatedNodePixels[phase][frame]}
    else{const frame=ironBloomFrame(e);asset=frame%2?ironBloomInbetweenSprites[phase]:ironBloomPhaseSprites[phase];pose=Math.floor(frame/2);points=ironBloomNodePixels[phase][frame]}
    if(!asset?.ready||!points)return;
    const sw=(asset.naturalWidth||asset.width)/cols,sh=(asset.naturalHeight||asset.height)/rows,sx=(pose%cols)*sw,sy=Math.floor(pose/cols)*sh,scale=(type===4?262:224)/627,motion=bossSpriteMotion(e);
    const previousReadbacks=nativePaletteReadbackScope;
    try{
    nativePaletteReadbackScope=prefetchEarlyBossMaterialReadbacks(e,asset,nodes,points,type,phase,sx,sy);
    ctx.save();ctx.scale(motion.x,motion.y);
    nodes.forEach((node,index)=>{
      if(nativeSocketRemoved(e,node))return;
      const point=points[index];if(!point)return;const offset=localWeakNode(e,node),core=(type===1&&phase===0&&index===2)||(type===2&&index===2)||(type===3&&riftNodeSlot(e,node)===0),rx=type===0?(index<2?15:20):core?32:type===4?20:23,ry=type===0?(index<2?22:18):core?27:type===1?16:20;
      const angle=type===1?(twinMawNodeSide(e,node)?twinMawJawPose(e,twinMawNodeSide(e,node)).angle:twinMawModularCoreActive(e)?twinMawCorePose(e).angle:twinMawRearPose(e,point[1]<313.5?1:-1).angle):type===2?(helixNodeSide(node)?helixShellPose(e,helixNodeSide(node)).angle:helixCorePose(e).angle):0;
      const cue=nodeMaterialCue(e,node,index),localHit=Number.isFinite(node.hitTime)?clamp(1-(e.clock-node.hitTime)/.14,0,1):0;
      ctx.save();ctx.translate(offset.dx,offset.dy);ctx.rotate(angle);
      const materialRx=core?type===2?28:28:type===1?16:type===2?18:type===4?13:rx,materialRy=core?type===2?24:22:type===1?11:type===2?14:type===4?13:ry;
      drawMaterialSocketSample(asset,{x:sx+point[0]-materialRx,y:sy+point[1]-materialRy,w:materialRx*2,h:materialRy*2},{x:0,y:0,w:materialRx*2*scale,h:materialRy*2*scale},{...cue,health:node.hp/node.max,destroyed:node.destroyed,hit:localHit,surface:miniSurfaceState(e,node),miniType:10+type,miniIndex:core?1:index===0?0:2,hue:[0,26,270,185,24][type],hueSpread:type===3?30:40,seed:index+type*3});ctx.restore()
    });ctx.restore()
    }finally{nativePaletteReadbackScope=previousReadbacks}
  }
  // A tablet repaints a boss's moving parts twelve times a second and reuses them in between. It still moves and flashes in every picture.
  const keptParts=new WeakMap();
  function keptPart(owner,name,size,looks){
    if(!touchAPI?.light||nativeSpritePartCapture)return null;
    let parts=keptParts.get(owner);if(!parts)keptParts.set(owner,parts=new Map());let part=parts.get(name);
    if(!part){const c=document.createElement('canvas');parts.set(name,part={canvas:c,brush:c.getContext('2d'),at:-9,looks:null})}
    if(part.canvas.width!==size){part.canvas.width=part.canvas.height=size;part.looks=null}
    part.due=part.looks!==looks||t<part.at||t-part.at>.08;if(part.due){part.at=t;part.looks=looks}
    return part
  }
  function drawBloodstarCompositeFrame(b,frame,size,alpha=1,filter='none'){
    const phase=b.phase-1,asset=bloodstarPhaseSprites[phase];if(!asset?.ready)return false;
    const kept=keptPart(asset,frame,Math.min(627,Math.ceil(size*canvas.width/W*1.15)),activeWeakNodes(b).map(node=>node.destroyed?1:0).join(''));
    if(!kept||kept.due){paintBloodstarBody(b,frame,phase,asset);if(kept){const brush=kept.brush,side=kept.canvas.width;brush.clearRect(0,0,side,side);brush.imageSmoothingQuality='high';brush.drawImage(bloodstarScratch,0,0,side,side)}}
    const motion=bossSpriteMotion(b),drawW=size*motion.x,drawH=size*motion.y;ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=kept?'low':'high';ctx.drawImage(kept?.canvas||bloodstarScratch,-drawW/2,-drawH/2,drawW,drawH);ctx.restore();return true
  }
  function paintBloodstarBody(b,frame,phase,asset){
    bloodstarScratchCtx.clearRect(0,0,bloodstarScratch.width,bloodstarScratch.height);drawBloodstarScratchCell(asset,frame%2,Math.floor(frame/2),2,2);drawBloodstarMaterialSockets(b,frame,asset);
    const nodes=activeWeakNodes(b);for(const node of nodes)if(node.destroyed&&node.tentacleIndex>=0){const mask=bloodstarTentacleMasks[phase][node.tentacleIndex];drawBloodstarScratchCell(mask,frame%2,Math.floor(frame/2),2,2,'destination-out')}
  }
  function drawBloodstarSprite(b,size,hit){
    const {frame,next,mix}=bloodstarAnimationState(b),drawFrame=(index,alpha=1,filter='none')=>drawBloodstarCompositeFrame(b,index,size,alpha,filter),rendered=drawFrame(frame,1-mix);if(rendered&&mix>0)drawFrame(next,mix);if(rendered)drawEarlyMaterialSockets(b);if(rendered&&hit>0){const flash=Math.min(.3,hit*2.5);drawFrame(frame,flash*(1-mix),'brightness(1.75) saturate(.85)');if(mix>0)drawFrame(next,flash*mix,'brightness(1.75) saturate(.85)')}return rendered
  }
  function drawModularArticulatedSprite(b,asset,size,hit,helix=false){
    const module=window.StarfighterDestruction,broken=nativeSpriteBrokenGroups(b);
    if(!nativeSpritePartCapture&&!broken.size)return false;
    if(!module?.has(asset)||!module.ready(asset))return false;
    const cellW=(asset.naturalWidth||asset.width)/2,cellH=(asset.naturalHeight||asset.height)/2,frame=helix?helixFrame(b):twinMawFrame(b),row=b.phase-1,scale=size/cellW,motion=bossSpriteMotion(b),phase2=b.phase===2,shift=helix?helixFrameShift(b,frame):0,core=helix?helixCorePixel(b,frame):null;
    const render=(alpha=1,filter='none',poseFrame=frame)=>{
      const frame=poseFrame,shift=helix?helixFrameShift(b,frame):0,core=helix?helixCorePixel(b,frame):null;
      ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(motion.x,motion.y);if(!helix){const align=twinMawFrameOffsets[b.phase-1][frame];ctx.translate(align[0]*scale,align[1]*scale)}
      const cell=surface=>ctx.drawImage(surface,frame*cellW,row*cellH,cellW,cellH,(shift-cellW/2)*scale,-cellH/2*scale,size,cellH*scale);
      const layer=(id,pose,pivot)=>{
        if(nativeSpritePartCapture?nativeSpritePartCapture!==id:broken.has(id))return;
        const surface=module.surface(asset,broken,{onlyPart:id});if(!surface){nativeSpriteUnavailable=true;return}
        const px=(pivot.x+shift-cellW/2)*scale,py=(pivot.y-cellH/2)*scale;
        ctx.save();ctx.translate(pose.dx*scale,pose.dy*scale);ctx.translate(px,py);ctx.rotate(pose.angle||0);ctx.translate(-px,-py);cell(surface);ctx.restore()
      };
      const coreTransform=paint=>{
        ctx.save();
        if(helix){const pose=helixCorePose(b),px=(core.x+shift-cellW/2)*scale,py=(core.y-cellH/2)*scale;ctx.translate(pose.dx*scale,0);ctx.translate(px,py);ctx.rotate(Math.sin(b.clock*(phase2?5.2:3.5))*(phase2?.022:.012));ctx.scale(pose.scale,1/pose.scale);ctx.translate(-px,-py)}
        else{const pose=twinMawCorePose(b),px=(412.5-cellW/2)*scale;ctx.translate(pose.dx*scale,0);ctx.translate(px,0);ctx.rotate(pose.angle);ctx.scale(pose.scale,1/pose.scale);ctx.translate(-px,0)}
        paint();ctx.restore()
      };
      if(!nativeSpritePartCapture)coreTransform(()=>cell(module.surface(asset,broken,{coreOnly:true,style:nativeSpriteStyle(b)})));
      if(helix){layer('shell-0',helixShellPose(b,1),core);layer('shell-1',helixShellPose(b,-1),core);if(phase2&&(nativeSpritePartCapture==='shell-3'||!nativeSpritePartCapture&&!broken.has('shell-3')))coreTransform(()=>cell(module.surface(asset,broken,{onlyPart:'shell-3'})))}
      else{layer('upper-jaw',twinMawJawPose(b,1),twinMawJawPivot(b,1,frame));layer('lower-jaw',twinMawJawPose(b,-1),twinMawJawPivot(b,-1,frame))}
      ctx.restore()
    };
    const blend=helix?helixBlend(b):twinMawBlend(b);
    render(blend.mix>0?poseBlendFade(blend.mix):1);if(blend.mix>0)render(blend.mix,'none',blend.next);drawEarlyMaterialSockets(b);if(hit>0)render(Math.min(.3,hit*2.5),'brightness(1.75) saturate(.85)');return true
  }
  function drawTwinMawSprite(b,size,hit){
    const asset=bossSprites[1],sourceWidth=asset?.naturalWidth||asset?.width,sourceHeight=asset?.naturalHeight||asset?.height;if(!asset?.ready||!sourceWidth)return false;
    if(drawModularArticulatedSprite(b,asset,size,hit))return true;
    const cellW=sourceWidth/2,cellH=sourceHeight/2,frame=twinMawFrame(b),row=b.phase-1,scale=size/cellW,motion=bossSpriteMotion(b),cellX=frame*cellW,cellY=row*cellH,phase2=b.phase===2;
    const render=(alpha=1,filter='none',poseFrame=frame)=>{
      ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(motion.x,motion.y);const align=twinMawFrameOffsets[b.phase-1][poseFrame];ctx.translate(align[0]*scale,align[1]*scale);
      const crop=(sx,sy,sw,sh)=>ctx.drawImage(asset,poseFrame*cellW+sx,cellY+sy,sw,sh,(sx-cellW/2)*scale,(sy-cellH/2)*scale,sw*scale,sh*scale);
      const rear=(side,sy,sh)=>{const pose=twinMawRearPose(b,side),px=(455-cellW/2)*scale,py=((side>0?278:349)-cellH/2)*scale;ctx.save();ctx.translate(pose.dx*scale,pose.dy*scale);ctx.translate(px,py);ctx.rotate(pose.angle);ctx.translate(-px,-py);crop(420,sy,cellW-420,sh);ctx.restore()};
      const jaw=(side,sy,sh)=>{const pivot=twinMawJawPivot(b,side,poseFrame),pose=twinMawJawPose(b,side),px=(pivot.x-cellW/2)*scale,py=(pivot.y-cellH/2)*scale;ctx.save();ctx.translate(pose.dx*scale,pose.dy*scale);ctx.translate(px,py);ctx.rotate(pose.angle);ctx.translate(-px,-py);crop(0,sy,445,sh);ctx.restore()};
      rear(1,0,cellH/2);rear(-1,cellH/2,cellH/2);jaw(1,0,cellH/2);jaw(-1,cellH/2,cellH/2);
      const tail=twinMawRearPose(b,1),tailX=(552-cellW/2)*scale,tailY=(307-cellH/2)*scale;ctx.save();ctx.translate(tail.dx*scale,tail.dy*scale);ctx.translate(tailX,tailY);ctx.rotate(tail.angle);ctx.translate(-tailX,-tailY);crop(500,240,cellW-500,147);ctx.restore();
      const coreBeat=Math.sin(b.clock*(phase2?5.8:4.2)),recoil=b.mawRecoil||0,coreX=(412.5-cellW/2)*scale,coreShift=(coreBeat*(phase2?3:1.8)+recoil*7)*scale,coreScale=1+Math.max(0,coreBeat)*(phase2?.038:.022)+recoil*.035;
      ctx.save();ctx.translate(coreShift,0);ctx.translate(coreX,0);ctx.rotate(Math.sin(b.clock*(phase2?4.4:3.1))*(phase2?.018:.01));ctx.scale(coreScale,1/coreScale);ctx.translate(-coreX,0);crop(300,220,225,187);ctx.restore();
      ctx.restore()
    };
    const blend=twinMawBlend(b);
    render(blend.mix>0?poseBlendFade(blend.mix):1);if(blend.mix>0)render(blend.mix,'none',blend.next);drawEarlyMaterialSockets(b);if(hit>0)render(Math.min(.3,hit*2.5),'brightness(1.75) saturate(.85)');return true
  }
  function drawHelixCrownSprite(b,size,hit){
    const asset=bossSprites[2],sourceWidth=asset?.naturalWidth||asset?.width,sourceHeight=asset?.naturalHeight||asset?.height;if(!asset?.ready||!sourceWidth)return false;
    if(drawModularArticulatedSprite(b,asset,size,hit,true))return true;
    const cellW=sourceWidth/2,cellH=sourceHeight/2,frame=helixFrame(b),row=b.phase-1,frameShift=helixFrameShift(b,frame),scale=size/cellW,motion=bossSpriteMotion(b),cellX=frame*cellW,cellY=row*cellH,core=helixCorePixel(b,frame),splitY=core.y,phase2=b.phase===2;
    const render=(alpha=1,filter='none',poseFrame=frame)=>{
      const frame=poseFrame,frameShift=helixFrameShift(b,frame),core=helixCorePixel(b,frame),splitY=core.y,cellX=frame*cellW;
      ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(motion.x,motion.y);
      const crop=(sx,sy,sw,sh)=>ctx.drawImage(asset,cellX+sx,cellY+sy,sw,sh,(sx+frameShift-cellW/2)*scale,(sy-cellH/2)*scale,sw*scale,sh*scale),pivotX=(core.x+frameShift-cellW/2)*scale,pivotY=(core.y-cellH/2)*scale;
      const shell=(side,sy,sh)=>{const pose=helixShellPose(b,side);ctx.save();ctx.translate(pose.dx*scale,pose.dy*scale);ctx.translate(pivotX,pivotY);ctx.rotate(pose.angle);ctx.translate(-pivotX,-pivotY);crop(0,sy,cellW,sh);ctx.restore()};
      shell(1,0,splitY);shell(-1,splitY,cellH-splitY);
      const corePose=helixCorePose(b),coreLeft=Math.max(0,core.x-(phase2?95:90)),coreTop=Math.max(0,core.y-(phase2?92:86)),coreWidth=Math.min(cellW-coreLeft,phase2?390:340),coreHeight=Math.min(cellH-coreTop,phase2?184:172);
      ctx.save();ctx.translate(corePose.dx*scale,0);ctx.translate(pivotX,pivotY);ctx.rotate(Math.sin(b.clock*(phase2?5.2:3.5))*(phase2?.022:.012));ctx.scale(corePose.scale,1/corePose.scale);ctx.translate(-pivotX,-pivotY);crop(coreLeft,coreTop,coreWidth,coreHeight);ctx.restore();
      ctx.restore()
    };
    const blend=helixBlend(b);
    render(blend.mix>0?poseBlendFade(blend.mix):1);if(blend.mix>0)render(blend.mix,'none',blend.next);drawEarlyMaterialSockets(b);if(hit>0)render(Math.min(.3,hit*2.5),'brightness(1.75) saturate(.85)');return true
  }
  // Razorgill phase 1: four blades float apart from the core in the art. Faint energy links (drawing only,
  // no new art) make it read as one machine. Offsets are blade centres from the core in sheet pixels, per pose.
  const riftBladeOffsets=[[[-4.8,-217.8],[197.8,-139.2],[238.8,42.9],[19,196.7]],[[14.9,-222.4],[208.3,-146.2],[257.4,29.3],[41.5,189.3]],[[28.9,-206.8],[186.8,-120.5],[219.8,40],[74.5,175.3]],[[14.1,-198.6],[179.4,-109],[208.4,50.3],[22.3,190.2]],[[20.5,-208.7],[195.7,-129.6],[231,40.7],[29.3,192]],[[42.1,-208],[207.8,-132.7],[245.9,31.8],[45.2,192.2]],[[16.7,-208],[197.3,-126.8],[235.6,41.5],[28.4,194.4]],[[1.2,-208.4],[176.7,-133.2],[214.2,33.1],[31.9,181.1]]];
  function drawRiftTethers(b,rift,poseMix,scale,motion){
    if(b.phase!==1||b.hidden||ctx===nativeFractureContext||nativeSpritePartCapture)return;
    const fa=rift.frame,fb=poseMix>0?rift.next:rift.frame,mix=poseMix>0?poseMix:0,nodes=activeWeakNodes(b);
    const corePoint=f=>{const p=riftAnimatedNodePixels[0][f][2],r=riftAnimatedRegistration[0][f];return[(p[0]+r[0]-384)*scale,(p[1]+r[1]-256)*scale]};
    const ca=corePoint(fa),cb=corePoint(fb),core=[ca[0]+(cb[0]-ca[0])*mix,ca[1]+(cb[1]-ca[1])*mix];
    const calm=settings.clearCombat?.55:1,steady=settings.reducedMotion,clock=b.clock;
    ctx.save();ctx.scale(motion.x,motion.y);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.shadowBlur=0;
    for(let i=0;i<4;i++){
      // Only the top and bottom blades can be broken; a lost blade loses its link.
      const node=i===0?nodes.find(n=>n.riftIndex===0):i===3?nodes.find(n=>n.riftIndex===1):null;
      if(node&&(node.destroyed||nativeSocketRemoved(b,node)))continue;
      const oa=riftBladeOffsets[fa][i],ob=riftBladeOffsets[fb][i],ox=(oa[0]+(ob[0]-oa[0])*mix)*scale,oy=(oa[1]+(ob[1]-oa[1])*mix)*scale;
      const ex=core[0]+ox,ey=core[1]+oy,length=Math.hypot(ox,oy)||1,nx=-oy/length,ny=ox/length;
      const sway=steady?0:Math.sin(clock*2.3+i*1.9)*5,cx=(core[0]+ex)/2+nx*sway,cy=(core[1]+ey)/2+ny*sway,pulse=steady?.8:.65+.35*Math.sin(clock*5.2+i*1.3);
      ctx.strokeStyle='#4ef5ff';ctx.beginPath();ctx.moveTo(core[0],core[1]);ctx.quadraticCurveTo(cx,cy,ex,ey);
      ctx.globalAlpha=.22*pulse*calm;ctx.lineWidth=3.6;ctx.stroke();ctx.globalAlpha=.5*pulse*calm;ctx.lineWidth=1.3;ctx.stroke();
      const u=steady?.5:(clock*.55+i*.27)%1,k=1-u,bx=k*k*core[0]+2*k*u*cx+u*u*ex,by=k*k*core[1]+2*k*u*cy+u*u*ey;
      ctx.globalAlpha=.7*calm*Math.sin(Math.PI*u);ctx.fillStyle='#d9ffff';ctx.beginPath();ctx.arc(bx,by,2,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  }
  function drawRiftWraithSprite(b,size,hit){
    const phase=b.phase-1,rift=riftAnimationState(b),frame=rift.frame,phase2=b.phase===2,keyAsset=riftPhaseSprites[phase],betweenAsset=!phase2&&riftPhase1InbetweenSprite.ready?riftPhase1InbetweenSprite:null,sourceWidth=keyAsset?.naturalWidth||keyAsset?.width,sourceHeight=keyAsset?.naturalHeight||keyAsset?.height;if(!keyAsset?.ready||!sourceWidth)return false;
    const cellW=sourceWidth/2,cellH=sourceHeight/2,scale=size/627,drawW=cellW*scale,drawH=cellH*scale,motion=bossSpriteMotion(b);
    const drawFrame=(pose,alpha=1,filter='none')=>{
      const useBetween=!phase2&&pose%2===1&&betweenAsset,asset=useBetween?betweenAsset:keyAsset,sourcePose=phase2?pose:Math.floor(pose/2),registration=riftAnimatedRegistration[phase][pose],col=sourcePose%2,row=Math.floor(sourcePose/2);
      ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(motion.x,motion.y);ctx.drawImage(asset,col*cellW,row*cellH,cellW,cellH,-drawW/2+registration[0]*scale,-drawH/2+registration[1]*scale,drawW,drawH);ctx.restore()
    };
    const poseMix=poseBlendMix(rift.fraction,rift.seconds);drawRiftTethers(b,rift,poseMix,scale,motion);
    drawFrame(frame,poseMix>0?poseBlendFade(poseMix):1);if(poseMix>0)drawFrame(rift.next,poseMix);
    if(hit>0)drawFrame(frame,Math.min(.3,hit*2.5),'brightness(1.75) saturate(.85)');
    drawEarlyMaterialSockets(b);return true
  }
  function drawIronBloomSprite(b,size,hit){
    const frame=ironBloomFrame(b),motion=bossSpriteMotion(b),drawW=size,drawH=size;
    const cellFor=pose=>{const asset=pose%2?ironBloomInbetweenSprites[b.phase-1]:ironBloomPhaseSprites[b.phase-1],sourceWidth=asset?.naturalWidth||asset?.width,sourceHeight=asset?.naturalHeight||asset?.height;if(!asset?.ready||!sourceWidth)return null;const sourcePose=Math.floor(pose/2);return{asset,cellW:sourceWidth/2,cellH:sourceHeight/2,col:sourcePose%2,row:Math.floor(sourcePose/2)}};
    const current=cellFor(frame);if(!current)return false;
    const render=(cell,alpha=1,filter='none')=>{ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='source-over';ctx.filter=filter;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(motion.x,motion.y);ctx.drawImage(cell.asset,cell.col*cell.cellW,cell.row*cell.cellH,cell.cellW,cell.cellH,-drawW/2,-drawH/2,drawW,drawH);ctx.restore()};
    const blend=ironBloomBlend(b),incoming=blend.mix>0?cellFor(blend.next):null;
    render(current,incoming?poseBlendFade(blend.mix):1);if(incoming)render(incoming,blend.mix);
    if(hit>0)render(current,Math.min(.3,hit*2.5),'brightness(1.75) saturate(.85)');
    drawEarlyMaterialSockets(b);return true
  }
  // Measured native energy anchors and source rectangles, including off-grid inbetween poses.
  const lateBossMaterialTracks={"5":[{"key":[[[127.14,119.7],[108.99,154.59],[187.18,126.82],[105.64,255.25],[192.82,267.74]],[[109.24,118.95],[91.69,155.86],[168.47,126.26],[89.4,253.88],[175.54,265.16]],[[106.89,115.7],[88.09,152.15],[151.77,127.39],[86.34,253.77],[171.96,265.83]],[[95.95,124.76],[81.96,161.85],[155.47,126.15],[84.48,254.62],[162.19,258.57]],[[124.6,101.3],[104.61,136.01],[169.83,112.02],[101.52,230.42],[186.61,249.02]],[[100.66,106.18],[85.33,141.36],[157.61,110.5],[87.07,237.99],[165.96,246.79]],[[104.45,98.72],[83.96,131.48],[149.3,110.69],[84.73,236.3],[167.47,248.71]],[[92.29,104.31],[75.47,140.73],[150.74,110.95],[75.77,238.22],[157.15,248.1]],[[124.17,84.64],[102.82,119.35],[168.38,97.47],[102.59,220.86],[184.16,234.74]],[[114.07,82.22],[91.81,116.42],[158.83,95.52],[89.41,217.88],[175.14,234.48]],[[104.03,83.85],[83.95,119.2],[148.56,96.46],[82.34,220.87],[165.22,234.93]],[[91.43,90.9],[74.03,127.85],[135.95,97.98],[65.32,221.34],[152.78,235.74]],[[119.37,56.34],[102.82,93.78],[179.5,64.52],[105.62,198.06],[184.11,203.65]],[[116.24,62.02],[96.99,96.51],[160.79,71.49],[91.45,199.41],[175.08,209.58]],[[101.82,59.82],[83.38,95.53],[146.29,68.86],[79.67,195.37],[162.82,205.69]],[[91.71,59.23],[74.42,94.94],[150.08,65.22],[69.44,193.7],[154.93,205.3]]],"between":[[[122.52,86.12],[106.39,121.45],[185.57,92.59],[89.43,226.96],[179.71,236.19]],[[105.2,82.59],[87.72,124.07],[159.99,92.06],[82.69,225.87],[167.44,235.85]],[[99.86,88.55],[82.59,125.63],[161.21,93.86],[71.89,231.83],[163.49,239.91]],[[99.47,78.42],[82.73,129.46],[160.18,93.6],[76.98,227.45],[157.03,233.04]],[[115.9,70.37],[100.03,105.91],[161.85,80.56],[90.35,212.34],[180.8,225.4]],[[98.14,76.89],[84.86,113.43],[159.17,78.31],[81.6,220.43],[160.48,230.53]],[[100.19,71.48],[81.7,108.71],[160.41,77.58],[79.07,217.83],[159.81,230.11]],[[98.58,61.31],[69.01,93.47],[157.63,77.57],[75.99,197.9],[182.12,206.43]],[[112.21,69.99],[83.17,85.64],[159.06,78.96],[93.68,202.4],[189.65,210.57]],[[103.61,72.43],[75.69,94.06],[149.75,80.68],[72.94,204.65],[177.69,208.17]],[[101.21,57.25],[80.98,109.42],[159.63,76.27],[88.46,180.96],[162.5,198.01]],[[93.08,71.77],[75.16,108.61],[155.06,76.62],[66.98,205.49],[162.58,224.93]],[[110.65,57.85],[94.51,94.03],[172.47,62.94],[81.66,204.97],[170.23,216.54]],[[106.06,58.88],[89.44,96.04],[167.18,66.29],[74.74,208.6],[166.09,219.11]],[[99.67,60.48],[83.27,97.88],[161.48,66.42],[71.71,209.54],[160.58,218.83]],[[99.43,61.63],[80.24,100.01],[159.39,66.01],[75.79,207.23],[162.23,214.22]]],"registration":[[[29.0,16.0,315.0,274.0],[22.5,56.0,305.5,297.0]],[[17.5,14.0,296.5,271.0],[10.0,56.0,296.5,295.0]],[[10.0,17.0,299.0,274.0],[18.0,56.5,291.5,290.5]],[[8.5,17.0,296.5,268.0],[27.5,49.0,299.5,282.0]],[[25.0,1.5,308.0,261.5],[29.5,40.5,300.0,277.0]],[[14.5,0.5,295.5,268.5],[19.0,40.0,288.5,277.0]],[[9.0,-0.5,295.0,267.5],[13.5,40.5,284.5,278.5]],[[7.5,1.5,294.5,261.5],[22.5,33.5,295.0,295.5]],[[20.0,4.0,306.0,264.0],[31.0,26.5,304.5,288.0]],[[14.5,5.0,296.5,261.0],[22.5,26.0,295.0,288.0]],[[9.0,4.0,298.0,264.0],[14.0,25.5,285.0,313.0]],[[3.5,2.0,296.5,266.0],[23.0,13.0,294.0,272.5]],[[20.0,-12.5,310.0,249.5],[34.0,2.0,305.0,235.5]],[[15.5,-10.5,303.5,251.5],[24.0,2.0,295.0,236.5]],[[9.0,-11.5,300.0,252.5],[13.5,0.0,283.0,234.5]],[[7.5,-11.5,296.5,250.5],[27.5,28.0,295.5,267.5]]]},{"key":[[[135.85,102.98],[110.49,136.62],[192.22,126.03],[102.55,215.4],[146.99,255.23],[222.0,252.56]],[[114.58,99.85],[89.91,133.27],[170.68,123.93],[78.96,215.42],[123.08,253.72],[199.88,251.7]],[[115.75,98.12],[90.97,130.88],[177.31,123.96],[76.65,213.91],[119.28,251.53],[195.15,249.78]],[[97.96,98.05],[73.97,129.83],[152.04,122.07],[61.63,213.03],[104.95,251.75],[178.89,250.19]],[[131.41,82.73],[109.03,116.41],[184.94,106.55],[97.85,198.1],[143.21,236.05],[213.55,233.53]],[[112.15,87.25],[88.9,118.74],[167.19,108.87],[77.35,199.13],[122.19,236.73],[196.68,234.96]],[[108.53,82.89],[86.37,115.94],[173.55,107.02],[75.29,198.35],[117.21,235.53],[191.75,234.65]],[[94.26,84.5],[72.19,117.56],[150.95,106.34],[62.3,197.95],[103.06,235.99],[177.1,234.4]],[[129.43,66.41],[105.54,99.31],[184.69,91.37],[96.94,183.48],[136.44,222.05],[209.1,221.17]],[[108.46,67.42],[85.28,99.04],[170.46,92.37],[73.57,183.64],[114.39,222.82],[188.07,221.79]],[[103.42,66.23],[80.07,99.64],[157.33,92.74],[68.26,184.18],[109.1,223.77],[183.56,222.41]],[[93.91,66.15],[71.31,98.71],[156.39,91.12],[60.11,184.0],[99.87,223.66],[172.31,221.41]],[[124.56,50.36],[102.64,84.5],[178.36,75.72],[92.36,170.09],[131.79,208.71],[202.84,205.7]],[[109.43,50.86],[85.98,83.65],[171.53,76.15],[74.92,170.4],[114.98,208.92],[188.41,205.88]],[[102.48,51.09],[77.77,84.27],[157.29,76.02],[66.2,170.18],[108.11,208.34],[185.11,204.65]],[[93.84,50.22],[72.45,83.61],[156.35,75.46],[60.01,169.87],[101.28,208.12],[173.95,204.07]]],"between":[[[123.84,80.2],[98.51,116.24],[184.27,104.67],[89.0,217.34],[126.2,253.48],[206.89,249.36]],[[115.76,80.3],[89.97,115.17],[176.93,103.76],[72.87,209.03],[123.73,253.06],[201.28,248.07]],[[114.45,78.82],[87.97,113.84],[179.53,105.64],[70.3,210.17],[120.05,251.77],[202.93,246.44]],[[112.97,81.08],[85.69,113.57],[172.34,104.33],[71.2,209.42],[119.81,249.75],[203.65,245.52]],[[118.64,72.2],[89.67,107.2],[184.27,99.61],[75.19,202.32],[123.67,243.95],[203.1,240.13]],[[114.39,72.03],[67.03,110.81],[180.62,98.81],[71.72,202.8],[115.12,242.78],[186.34,239.29]],[[112.85,71.94],[86.77,107.04],[173.45,98.54],[71.93,201.44],[115.48,243.35],[199.09,244.26]],[[111.81,71.79],[85.06,103.81],[178.17,94.81],[67.2,186.49],[112.05,225.4],[196.27,222.98]],[[118.86,67.77],[63.35,109.02],[181.14,89.4],[79.55,172.61],[88.18,192.07],[195.44,200.96]],[[113.31,49.86],[60.69,108.98],[182.21,84.43],[86.4,166.4],[85.13,190.39],[197.77,190.55]],[[115.78,47.53],[82.0,80.09],[176.3,87.0],[71.83,177.14],[83.55,191.46],[201.7,190.63]],[[112.52,64.1],[84.83,96.77],[182.24,85.23],[72.01,177.42],[114.53,222.26],[190.93,218.23]],[[114.37,60.53],[88.24,94.78],[175.5,85.98],[71.87,192.71],[119.23,240.36],[202.76,236.68]],[[114.37,60.84],[88.37,95.13],[176.76,86.55],[71.37,194.81],[117.95,239.55],[202.39,235.21]],[[114.54,58.07],[84.68,94.92],[176.71,85.01],[70.75,196.59],[118.01,239.33],[202.82,234.03]],[[112.77,60.51],[85.46,98.61],[180.72,87.84],[67.68,200.94],[117.71,245.11],[204.17,238.26]]],"registration":[[[19.0,6.0,314.0,295.0],[20.5,35.5,308.0,289.0]],[[10.5,7.0,309.5,295.0],[10.0,35.0,302.0,289.0]],[[10.0,7.0,310.0,295.0],[11.5,35.0,292.5,289.0]],[[8.5,8.0,304.5,295.0],[22.5,27.0,297.0,281.0]],[[13.0,-1.5,310.0,288.5],[31.0,20.0,303.0,273.0]],[[9.5,-0.5,306.5,289.5],[18.5,19.5,293.5,273.0]],[[10.0,2.5,308.0,290.5],[10.5,18.5,284.5,273.0]],[[8.5,3.5,305.5,289.5],[21.0,11.0,293.0,293.0]],[[13.0,-2.0,310.0,284.0],[27.5,3.0,298.5,313.0]],[[9.5,-5.0,306.5,279.0],[14.0,3.5,286.5,313.0]],[[9.0,-7.0,309.0,281.0],[8.0,3.5,276.5,313.0]],[[8.5,-7.0,305.5,282.0],[20.0,1.5,281.5,278.5]],[[10.0,-11.5,308.0,282.5],[26.5,0.0,289.0,244.0]],[[8.5,-11.5,307.5,281.5],[13.0,0.0,282.5,244.0]],[[7.0,-11.5,307.0,281.5],[8.0,0.0,272.5,244.0]],[[7.5,-11.5,302.5,286.5],[24.5,18.0,288.5,266.5]]]}],"6":[{"key":[[[190.44,131.77],[270.63,87.61],[265.34,191.66]],[[184.93,132.61],[263.22,86.66],[258.65,191.73]],[[179.83,133.2],[258.31,87.21],[254.39,191.73]],[[179.93,133.23],[255.18,73.76],[254.2,191.13]],[[189.94,133.75],[267.04,81.0],[267.96,194.68]],[[184.77,136.74],[271.5,84.75],[269.27,198.35]],[[180.54,137.98],[263.87,88.65],[268.82,196.26]],[[182.91,137.4],[264.29,89.5],[266.07,193.38]],[[187.27,136.83],[271.09,86.74],[273.23,199.12]],[[185.15,137.37],[265.71,90.52],[266.72,195.17]],[[182.18,140.84],[265.72,88.82],[269.67,197.3]],[[183.73,139.53],[258.09,83.16],[260.79,196.79]],[[189.47,133.88],[267.69,83.42],[265.0,192.32]],[[184.79,134.48],[259.88,82.01],[255.46,192.24]],[[184.92,136.14],[260.0,80.12],[260.33,193.02]],[[184.96,136.25],[257.96,79.24],[258.6,193.95]]],"between":[[[200.73,135.07],[273.93,86.37],[271.23,189.74]],[[181.55,132.71],[252.2,82.13],[252.05,189.59]],[[165.61,133.68],[235.69,82.36],[235.48,188.15]],[[159.73,133.54],[232.9,82.18],[231.14,189.75]],[[190.27,128.09],[264.9,75.69],[265.44,186.43]],[[184.73,130.19],[265.47,80.3],[265.82,186.53]],[[170.65,130.38],[249.97,80.56],[252.69,185.52]],[[164.91,129.8],[242.42,80.14],[242.92,186.19]],[[187.55,128.55],[264.86,79.25],[264.93,185.41]],[[183.2,128.81],[258.7,78.32],[260.79,182.8]],[[172.01,128.4],[250.45,76.39],[252.7,181.92]],[[166.74,128.46],[240.48,78.73],[240.02,184.48]],[[190.86,115.64],[264.32,65.51],[262.92,171.38]],[[182.33,116.54],[254.13,65.05],[251.35,171.34]],[[174.32,117.9],[247.52,67.7],[246.87,172.44]],[[168.03,119.43],[241.25,69.91],[239.17,174.71]]],"registration":[[[68.0,32.0,329.0,234.0],[48.0,22.0,322.0,238.0]],[[47.0,25.0,309.0,235.0],[40.5,22.0,316.0,238.0]],[[32.0,27.0,293.0,235.0],[37.5,22.5,315.0,238.0]],[[27.0,28.0,290.0,235.0],[44.0,25.0,323.0,238.0]],[[55.0,23.0,326.0,229.0],[47.0,29.0,330.0,238.5]],[[46.0,25.0,324.0,230.0],[39.5,29.5,326.0,239.0]],[[31.0,23.0,308.0,230.0],[37.0,28.0,322.5,239.0]],[[27.0,24.0,305.0,230.0],[41.0,29.0,331.0,239.0]],[[49.0,24.0,332.0,227.0],[43.5,28.5,335.5,239.0]],[[46.0,21.0,322.0,227.0],[41.0,29.0,328.5,239.5]],[[34.0,25.0,309.0,227.0],[39.5,34.0,325.0,239.5]],[[29.0,28.0,302.0,227.0],[44.5,35.5,325.5,237.0]],[[54.0,17.0,322.0,213.0],[46.0,33.0,322.0,235.0]],[[46.0,17.0,312.0,216.0],[42.0,34.5,321.0,237.0]],[[34.0,20.0,308.0,218.0],[41.0,36.5,321.0,239.0]],[[30.0,20.0,300.0,219.0],[47.0,29.0,322.0,238.5]]]},{"key":[[[189.26,131.37],[270.05,88.43],[265.48,185.07],[299.13,136.41]],[[184.12,131.92],[260.83,86.42],[261.08,183.96],[290.99,136.3]],[[179.75,132.91],[255.65,87.46],[254.54,184.73],[283.98,135.14]],[[180.0,132.88],[255.92,87.69],[256.17,184.06],[287.91,138.26]],[[189.47,133.61],[266.99,88.24],[266.27,192.51],[301.83,139.99]],[[184.48,136.35],[268.62,85.24],[270.25,197.07],[299.32,142.69]],[[180.52,137.43],[263.91,85.35],[266.75,195.27],[291.18,143.54]],[[183.07,136.99],[263.59,89.69],[264.86,192.62],[288.85,141.82]],[[186.76,135.95],[268.42,84.54],[270.89,197.38],[303.88,141.99]],[[184.64,136.42],[267.25,92.94],[264.88,194.09],[296.51,144.51]],[[182.22,139.7],[264.72,85.1],[268.8,196.77],[296.2,146.78]],[[183.51,138.26],[257.0,81.87],[259.19,194.71],[296.14,146.0]],[[189.06,133.84],[268.77,90.6],[264.39,186.28],[298.43,138.1]],[[184.52,134.13],[260.0,88.68],[256.7,185.1],[290.75,138.75]],[[184.62,135.54],[261.45,92.37],[259.99,187.45],[292.28,140.89]],[[184.63,135.43],[259.34,91.31],[257.81,187.92],[288.04,139.61]]],"between":[[[195.07,136.64],[269.86,88.07],[267.22,191.61],[296.51,139.49]],[[187.24,135.8],[260.76,84.85],[259.01,191.42],[287.1,139.08]],[[180.72,136.8],[252.48,87.83],[252.46,191.22],[280.39,139.83]],[[186.8,135.49],[262.96,86.2],[262.98,191.26],[293.28,140.28]],[[187.06,128.21],[264.52,77.38],[265.57,187.29],[294.76,132.54]],[[187.82,132.9],[269.23,84.14],[268.01,189.25],[297.33,137.83]],[[191.13,134.2],[270.1,84.81],[270.13,188.39],[295.62,138.74]],[[193.79,132.66],[271.95,84.21],[271.53,188.89],[302.17,137.75]],[[188.95,126.42],[267.42,79.12],[266.84,182.49],[298.83,131.42]],[[187.44,126.73],[264.82,78.74],[267.18,179.58],[295.59,131.7]],[[193.94,125.17],[272.04,74.85],[274.41,178.75],[300.85,133.52]],[[202.46,124.77],[274.6,79.38],[275.62,180.22],[307.16,131.94]],[[195.94,112.51],[266.23,64.87],[266.01,167.42],[294.24,115.19]],[[187.88,112.71],[257.82,64.72],[255.62,167.01],[284.82,116.4]],[[198.26,112.37],[268.22,66.63],[267.99,165.99],[297.05,118.21]],[[203.16,113.32],[272.96,67.88],[272.74,166.94],[302.38,118.47]]],"registration":[[[57.0,28.0,329.0,243.0],[48.0,22.0,322.0,238.0]],[[48.0,26.0,319.0,241.0],[40.5,22.0,316.0,238.0]],[[41.0,28.0,312.0,241.0],[37.5,22.5,315.0,238.0]],[[44.0,27.0,326.0,241.0],[44.0,25.0,323.0,238.0]],[[48.0,19.0,328.0,234.0],[47.0,29.0,330.0,238.5]],[[46.0,28.0,330.0,233.0],[39.5,29.5,326.0,239.0]],[[50.0,27.0,329.0,234.0],[37.0,28.0,322.5,239.0]],[[53.0,27.0,336.0,233.0],[41.0,29.0,331.0,239.0]],[[51.0,23.0,334.0,224.0],[43.5,28.5,335.5,239.0]],[[45.0,20.0,332.0,224.0],[41.0,29.0,328.5,239.5]],[[53.0,22.0,334.0,224.0],[39.5,34.0,325.0,239.5]],[[62.0,26.0,341.0,223.0],[44.5,35.5,325.5,237.0]],[[62.0,12.0,325.0,213.0],[46.0,33.0,322.0,235.0]],[[53.0,13.0,317.0,214.0],[42.0,34.5,321.0,237.0]],[[60.0,16.0,330.0,213.0],[41.0,36.5,321.0,239.0]],[[68.0,15.0,334.0,213.0],[47.0,29.0,322.0,238.5]]]}],"7":[{"key":[[[133.74,99.4],[157.35,175.42],[230.48,150.5]],[[139.86,102.34],[159.0,175.0],[222.82,165.42]],[[142.28,106.3],[154.78,174.12],[229.68,156.44]],[[128.08,106.05],[147.15,171.44],[217.14,165.89]],[[132.25,104.95],[155.97,179.55],[216.21,174.12]],[[134.93,106.34],[158.0,181.0],[222.66,174.24]],[[137.0,107.0],[161.87,181.77],[218.0,176.0]],[[133.75,111.53],[152.03,177.62],[222.73,174.38]],[[141.61,113.14],[154.0,180.0],[212.0,177.0]],[[144.14,114.18],[156.0,182.0],[214.0,177.0]],[[142.95,115.11],[153.91,181.9],[232.0,175.0]],[[128.48,114.53],[145.48,178.64],[215.0,178.0]],[[128.3,110.86],[147.75,169.53],[224.38,161.83]],[[129.54,112.19],[152.19,168.45],[228.29,160.98]],[[125.89,108.28],[152.18,164.93],[227.79,159.89]],[[125.91,97.02],[142.58,160.79],[221.34,172.31]]],"between":[[[132.42,105.77],[153.79,178.36],[225.97,155.0]],[[135.59,108.5],[157.18,179.84],[214.18,168.8]],[[144.98,108.88],[161.72,177.32],[238.97,174.09]],[[130.42,107.93],[145.81,175.18],[212.65,162.09]],[[137.89,105.19],[159.86,176.88],[212.83,169.44]],[[137.04,106.29],[160.63,178.01],[213.94,170.93]],[[153.41,109.29],[169.83,178.03],[245.17,174.78]],[[123.47,108.69],[142.9,177.07],[211.69,162.77]],[[130.93,107.71],[155.27,178.8],[233.53,178.76]],[[136.88,111.77],[155.84,181.09],[233.6,179.29]],[[142.75,112.22],[159.88,180.93],[232.37,181.29]],[[126.32,120.35],[143.66,185.8],[216.75,182.61]],[[130.86,109.48],[154.24,166.27],[229.51,158.11]],[[127.0,107.0],[153.89,163.46],[228.94,156.37]],[[136.26,100.13],[160.13,160.1],[247.21,167.48]],[[121.71,92.54],[141.14,158.95],[214.15,156.01]]],"registration":[[[82.0,58.0,282.0,279.0],[91.0,55.0,284.0,276.5]],[[81.0,59.0,283.0,280.0],[89.0,55.0,281.0,276.5]],[[82.0,59.0,281.0,279.0],[78.0,55.0,266.5,276.5]],[[68.0,60.0,261.0,279.0],[72.5,58.5,267.0,280.5]],[[79.0,60.0,281.0,280.0],[76.5,62.5,278.0,284.0]],[[81.0,61.0,281.0,280.0],[81.5,63.0,277.5,284.0]],[[87.0,61.0,283.0,281.0],[75.5,63.0,266.5,284.0]],[[57.0,61.0,256.0,280.0],[72.0,63.0,263.5,285.0]],[[76.0,61.0,275.0,283.0],[79.5,63.0,270.5,286.0]],[[78.0,63.0,275.0,284.0],[82.5,63.5,269.0,286.5]],[[79.0,63.0,274.0,284.0],[76.0,64.0,258.0,286.5]],[[65.0,64.0,258.0,284.0],[74.0,53.0,255.5,275.0]],[[84.0,39.0,272.0,262.0],[82.0,42.0,263.5,264.5]],[[81.0,39.0,272.0,262.0],[83.5,42.0,265.0,265.0]],[[84.0,39.0,272.0,262.0],[75.0,42.5,255.5,265.0]],[[68.0,40.0,254.0,262.0],[78.5,49.0,264.0,270.5]]]},{"key":[[[142.12,120.23],[171.05,181.5],[99.25,195.29],[256.82,213.26]],[[140.28,122.43],[163.88,181.25],[93.0,201.0],[252.28,201.15]],[[135.45,120.75],[160.22,180.78],[91.0,196.0],[255.5,204.42]],[[136.55,122.78],[158.41,181.49],[90.82,198.99],[241.0,205.58]],[[137.09,120.27],[167.26,179.55],[89.86,194.21],[249.32,205.65]],[[141.83,122.28],[165.91,180.82],[93.29,190.38],[257.91,201.68]],[[142.17,120.63],[167.48,180.42],[88.92,192.98],[257.12,189.6]],[[137.4,121.97],[160.61,179.32],[88.71,202.49],[243.26,199.7]],[[143.21,119.78],[169.34,180.07],[87.92,191.27],[252.12,194.89]],[[139.03,119.36],[162.4,180.31],[89.65,193.44],[242.0,199.0]],[[140.21,119.08],[163.73,179.3],[93.0,189.0],[253.06,195.7]],[[133.92,117.24],[158.02,176.38],[88.5,193.35],[245.7,195.72]],[[146.85,120.87],[167.05,162.17],[113.45,201.82],[242.32,201.69]],[[143.99,121.11],[160.88,155.63],[95.02,174.4],[236.56,201.06]],[[152.28,129.15],[157.43,151.78],[95.29,181.51],[230.85,202.35]],[[150.23,132.45],[156.0,149.0],[91.01,183.73],[229.91,201.87]]],"between":[[[122.61,80.51],[155.8,156.52],[70.54,180.09],[274.14,192.54]],[[122.06,81.5],[153.34,157.18],[60.19,185.38],[272.28,182.92]],[[122.78,83.24],[154.46,157.98],[71.38,181.68],[267.2,194.5]],[[123.14,84.33],[154.0,157.81],[59.53,176.05],[257.32,198.58]],[[120.26,74.24],[151.07,144.81],[57.06,159.21],[246.55,174.55]],[[118.56,75.38],[152.37,147.51],[51.99,161.16],[258.1,163.79]],[[126.13,74.94],[159.99,147.33],[64.25,161.6],[271.71,173.74]],[[133.57,73.22],[164.03,147.61],[66.47,164.2],[282.24,169.32]],[[112.71,62.13],[147.93,133.86],[41.74,146.93],[256.38,158.29]],[[118.51,60.82],[151.95,134.08],[50.54,147.19],[259.83,151.73]],[[121.59,59.85],[156.4,135.54],[56.18,153.58],[273.23,163.2]],[[136.73,87.3],[163.35,143.32],[73.28,170.67],[272.06,178.55]],[[127.72,91.41],[142.3,139.27],[76.19,195.4],[241.45,193.52]],[[131.4,92.04],[148.16,136.66],[60.14,165.3],[242.38,195.63]],[[149.77,108.02],[157.58,132.7],[86.71,193.99],[250.58,199.72]],[[146.41,79.18],[163.39,125.79],[77.02,166.55],[257.1,188.98]]],"registration":[[[37.0,35.0,294.0,268.0],[74.5,83.0,273.5,270.0]],[[42.0,34.0,283.0,269.0],[76.5,83.0,263.0,269.5]],[[44.0,36.0,287.0,269.0],[76.5,83.5,259.0,269.0]],[[50.0,33.0,279.0,270.0],[81.5,83.0,263.0,267.0]],[[49.0,27.0,276.0,252.0],[83.0,82.5,268.5,266.5]],[[44.0,27.0,280.0,257.0],[82.5,82.5,271.0,267.0]],[[47.0,27.0,291.0,256.0],[80.0,82.0,261.5,266.0]],[[55.0,24.0,290.0,260.0],[79.5,81.5,261.5,267.0]],[[34.0,14.0,283.0,242.0],[85.0,80.5,266.0,268.0]],[[42.0,13.0,282.0,243.0],[82.5,80.5,264.0,267.0]],[[34.0,9.0,296.0,253.0],[77.0,79.5,260.5,265.0]],[[52.0,8.0,294.0,247.0],[75.5,61.0,258.5,246.5]],[[24.0,-3.0,282.0,234.0],[78.0,44.5,267.0,229.5]],[[36.0,-3.0,289.0,234.0],[79.5,45.0,262.0,230.0]],[[45.0,-6.0,297.0,239.0],[78.0,44.0,253.0,230.0]],[[52.0,-10.0,297.0,240.0],[74.5,63.0,266.0,250.0]]]}],"8":[{"key":[[[124.73,122.78],[118.43,180.63],[118.32,233.52],[189.78,174.75]],[[131.79,127.44],[113.4,163.11],[98.47,213.15],[178.12,175.48]],[[132.88,130.25],[118.1,161.29],[102.28,213.96],[180.42,175.13]],[[119.81,131.17],[120.89,169.5],[87.14,221.02],[170.38,177.64]],[[119.74,119.2],[110.84,173.31],[121.06,229.12],[188.37,167.89]],[[132.46,122.08],[107.98,173.43],[110.96,232.05],[179.04,170.01]],[[129.93,124.17],[111.55,153.4],[101.24,227.94],[179.33,170.51]],[[110.63,123.69],[93.37,157.2],[89.79,231.22],[162.87,171.07]],[[133.47,122.02],[111.96,153.91],[114.41,231.19],[181.19,171.1]],[[127.07,125.68],[105.53,159.38],[110.02,234.05],[176.6,172.01]],[[123.89,127.11],[105.64,159.93],[105.84,233.09],[174.17,172.6]],[[111.76,123.27],[84.45,155.51],[90.91,230.65],[161.53,171.39]],[[110.72,96.76],[100.08,147.31],[116.37,199.9],[183.07,147.54]],[[121.92,94.75],[101.32,149.31],[103.84,201.17],[173.06,148.98]],[[126.64,91.95],[103.81,149.39],[107.74,200.71],[175.02,149.8]],[[113.0,96.0],[98.43,149.2],[88.47,202.32],[158.25,150.61]]],"between":[[[152.15,135.03],[135.62,171.48],[122.11,231.62],[205.07,180.02]],[[137.1,134.13],[118.32,170.23],[122.63,223.38],[186.33,182.06]],[[119.76,134.69],[104.04,169.69],[119.54,225.61],[171.81,181.01]],[[92.09,135.46],[96.6,170.64],[94.51,247.28],[164.82,182.84]],[[126.47,115.01],[117.18,174.54],[95.19,231.15],[196.08,167.77]],[[134.55,120.51],[113.85,154.21],[113.97,234.11],[184.77,167.73]],[[122.21,118.7],[99.69,151.49],[102.24,232.98],[174.63,166.92]],[[112.2,121.0],[92.14,151.93],[90.17,233.39],[163.06,169.19]],[[141.65,107.34],[121.26,141.46],[91.17,219.98],[192.02,155.44]],[[132.8,111.68],[112.46,145.51],[84.14,220.28],[184.5,157.3]],[[123.98,111.52],[103.96,147.11],[74.32,219.84],[178.46,158.08]],[[113.66,111.65],[93.07,169.92],[96.25,223.74],[166.43,162.24]],[[115.25,100.26],[105.49,152.39],[121.03,206.16],[191.64,147.46]],[[130.56,97.82],[105.69,154.98],[112.09,207.64],[184.11,152.42]],[[126.96,93.95],[93.3,151.57],[103.8,204.8],[179.02,151.16]],[[109.83,91.98],[79.9,148.47],[89.38,203.93],[159.81,142.61]]],"registration":[[[75.0,87.0,304.0,284.0],[61.0,87.0,276.5,274.0]],[[57.0,89.0,282.0,285.0],[56.5,87.0,269.5,273.0]],[[42.0,89.0,267.0,286.0],[52.5,90.0,266.5,276.0]],[[33.0,91.0,263.0,286.0],[53.0,84.5,273.5,272.0]],[[63.0,73.0,295.0,269.0],[60.0,79.0,275.5,265.0]],[[50.0,73.0,282.0,271.0],[56.5,83.0,268.0,266.0]],[[38.0,73.0,268.0,269.0],[47.0,84.0,256.0,265.5]],[[27.0,76.0,257.0,270.0],[48.0,84.5,258.0,265.0]],[[58.0,63.0,289.0,257.0],[55.5,86.0,268.5,266.0]],[[48.0,66.0,280.0,258.0],[52.5,86.5,262.0,267.5]],[[40.0,66.0,269.0,258.0],[42.5,85.5,250.0,266.0]],[[29.0,64.0,258.0,257.0],[45.5,67.5,256.5,248.5]],[[54.0,44.0,288.0,239.0],[55.0,52.5,264.5,233.0]],[[48.0,51.0,277.0,243.0],[52.5,55.0,257.5,233.5]],[[39.0,49.0,269.0,241.0],[42.5,54.5,246.5,234.5]],[[27.0,46.0,254.0,240.0],[51.5,70.5,259.0,254.5]]]},{"key":[[[124.11,123.09],[113.05,169.36],[114.97,231.01],[191.96,170.42],[212.86,132.01],[214.82,190.15],[244.28,164.55]],[[124.25,114.51],[114.0,165.0],[110.46,218.97],[169.3,170.65],[212.75,133.86],[201.97,196.45],[222.3,171.07]],[[131.45,121.68],[117.91,158.57],[105.82,226.19],[178.0,171.87],[206.07,126.93],[210.12,199.58],[228.85,166.3]],[[123.94,121.59],[99.21,179.49],[95.77,227.03],[169.82,175.62],[205.73,137.6],[204.13,205.06],[229.01,171.42]],[[114.88,122.56],[110.69,170.71],[110.88,220.57],[181.06,170.65],[211.05,125.81],[212.49,199.29],[234.48,165.09]],[[116.93,114.1],[98.28,171.24],[101.87,221.39],[169.07,172.01],[210.26,138.0],[206.39,203.48],[232.61,176.48]],[[119.06,116.71],[100.12,176.03],[99.65,228.24],[170.1,171.5],[213.35,138.09],[208.7,203.75],[220.53,173.09]],[[113.87,116.81],[90.67,174.42],[94.37,225.25],[163.31,172.14],[204.4,139.47],[199.4,204.22],[225.44,176.68]],[[120.96,118.65],[95.74,170.13],[101.71,222.98],[178.26,172.47],[210.88,133.69],[216.84,202.48],[227.67,172.0]],[[111.54,119.22],[88.96,175.22],[97.31,225.61],[169.95,171.92],[209.38,136.49],[205.72,202.8],[231.5,174.8]],[[116.86,119.16],[88.56,170.11],[97.53,221.97],[173.02,173.17],[213.29,137.46],[209.03,203.24],[234.42,174.64]],[[105.76,120.68],[107.82,158.83],[86.73,223.16],[161.71,173.37],[200.18,138.6],[197.02,204.27],[223.38,177.61]],[[97.39,95.13],[106.13,170.73],[100.97,194.55],[176.8,150.92],[213.57,120.25],[218.08,187.87],[224.81,152.51]],[[116.89,96.29],[97.03,148.28],[93.25,198.12],[167.96,152.58],[203.93,121.86],[208.8,189.42],[229.44,147.34]],[[122.04,99.62],[101.71,155.82],[101.18,202.38],[175.13,155.27],[212.92,125.65],[207.44,185.99],[237.36,150.87]],[[112.1,91.35],[93.09,149.84],[89.15,200.9],[168.74,153.48],[203.99,123.66],[207.91,190.91],[228.2,148.32]]],"between":[[[138.91,114.01],[128.35,163.58],[132.62,223.01],[205.67,165.87],[236.26,119.36],[232.76,187.45],[258.72,159.49]],[[132.08,108.2],[113.2,166.49],[116.51,219.61],[181.76,169.35],[220.9,132.29],[218.07,197.96],[244.09,173.89]],[[132.02,108.83],[107.95,164.99],[111.49,219.35],[181.66,166.71],[209.67,120.64],[215.99,196.86],[243.01,172.01]],[[117.02,117.31],[92.84,172.66],[67.21,224.21],[164.64,171.84],[192.0,124.29],[191.28,191.15],[215.82,169.86]],[[121.83,75.37],[126.18,122.08],[104.01,186.69],[192.92,127.99],[224.27,81.14],[219.65,148.13],[246.55,126.81]],[[110.02,82.41],[103.6,131.87],[102.94,172.32],[180.12,128.91],[206.57,82.39],[202.73,148.96],[227.87,128.21]],[[97.12,74.32],[97.15,133.43],[105.77,185.07],[170.49,128.2],[199.63,81.41],[201.97,155.03],[221.79,120.3]],[[82.44,76.15],[83.68,131.79],[80.48,170.94],[157.7,128.91],[187.22,81.69],[183.85,148.22],[211.05,120.67]],[[110.15,36.47],[113.54,68.06],[97.07,139.49],[190.8,81.76],[215.67,34.16],[213.31,101.65],[239.42,77.9]],[[95.31,32.73],[83.56,76.05],[78.9,115.07],[173.42,81.2],[201.43,35.15],[204.42,107.98],[239.58,83.87]],[[110.74,30.48],[90.46,69.07],[88.51,122.8],[163.25,81.47],[197.79,42.79],[190.0,101.0],[227.15,82.27]],[[81.47,38.72],[80.64,89.55],[90.93,141.28],[153.31,87.21],[179.75,54.94],[184.55,120.11],[205.3,87.04]],[[117.57,0.59],[86.59,59.37],[99.59,107.17],[189.84,48.36],[218.02,9.41],[218.59,75.66],[243.29,47.34]],[[102.26,0.62],[98.04,50.04],[86.48,107.13],[172.87,47.71],[200.14,9.81],[204.19,75.52],[228.97,48.05]],[[98.89,0.19],[94.17,49.42],[79.43,106.56],[175.2,47.55],[202.86,9.8],[201.83,74.78],[225.11,47.68]],[[112.39,-10.55],[86.86,50.35],[71.16,107.6],[161.83,42.26],[190.99,9.74],[193.11,65.23],[227.45,39.91]]],"registration":[[[74.0,67.0,313.0,271.0],[56.0,73.5,282.5,275.5]],[[49.0,71.0,284.0,274.0],[43.5,73.5,275.5,276.0]],[[41.0,68.0,283.0,272.0],[34.0,75.5,273.0,277.5]],[[24.0,72.0,273.0,275.0],[46.0,76.0,280.0,276.5]],[[62.0,27.0,304.0,232.0],[57.0,73.5,282.0,274.5]],[[44.0,27.0,284.0,232.0],[48.0,72.5,275.0,274.0]],[[33.0,27.0,277.0,232.0],[39.0,74.0,272.5,275.0]],[[20.0,27.0,266.0,232.0],[39.0,72.0,279.5,275.0]],[[52.0,-21.0,295.0,185.0],[46.5,69.5,280.0,275.0]],[[35.0,-21.0,279.0,185.0],[44.0,69.5,271.5,275.5]],[[22.0,-21.0,267.0,185.0],[34.5,71.0,268.5,276.5]],[[13.0,-20.0,262.0,186.0],[38.0,56.0,277.0,261.5]],[[51.0,-66.0,296.0,142.0],[47.5,40.0,282.0,245.5]],[[38.0,-66.0,282.0,143.0],[50.5,42.5,275.0,248.0]],[[35.0,-65.0,278.0,141.0],[42.5,43.5,273.5,249.0]],[[24.0,-63.0,268.0,142.0],[48.0,58.5,280.5,262.0]]]}],"9":[{"key":[[[123.0,175.0],[174.38,128.77],[139.42,218.53],[244.81,163.61]],[[104.71,176.06],[167.51,124.51],[124.42,214.85],[235.58,159.57]],[[109.0,179.0],[160.76,129.23],[130.54,216.0],[225.73,166.12]],[[102.0,179.0],[152.92,130.4],[123.53,216.47],[219.43,165.72]],[[118.48,167.8],[164.84,120.08],[135.92,206.12],[232.69,166.3]],[[105.0,166.0],[150.7,117.3],[128.5,201.55],[233.0,159.0]],[[107.0,166.0],[154.81,115.21],[131.83,201.94],[224.64,152.44]],[[102.0,165.0],[149.61,114.19],[123.59,202.58],[219.0,153.0]],[[112.39,162.6],[162.94,118.31],[124.28,190.43],[236.0,150.0]],[[103.0,165.0],[153.17,116.77],[128.39,201.45],[222.0,153.0]],[[106.0,165.0],[155.15,114.11],[121.08,206.08],[225.15,152.26]],[[97.0,165.0],[148.06,113.64],[122.94,201.36],[218.13,152.41]],[[112.17,150.51],[155.48,103.5],[130.95,188.25],[227.53,148.49]],[[103.24,149.04],[149.04,100.82],[117.11,188.75],[230.44,147.49]],[[106.0,147.0],[157.29,98.97],[120.9,189.1],[226.0,135.0]],[[101.0,147.0],[148.22,99.09],[122.61,184.22],[217.0,135.0]]],"between":[[[126.14,176.91],[176.65,128.23],[150.88,214.89],[257.0,163.0]],[[117.37,176.47],[167.19,125.09],[139.09,216.03],[245.486,162.297]],[[112.26,179.8],[161.96,128.78],[136.15,219.16],[242.0,171.0]],[[105.33,183.79],[155.04,131.93],[120.73,223.05],[225.95,169.44]],[[121.66,168.62],[169.92,117.92],[137.74,207.55],[251.08,160.93]],[[114.96,165.85],[161.82,116.07],[129.02,206.49],[242.23,155.05]],[[108.83,167.8],[156.36,117.57],[133.68,204.96],[235.71,158.87]],[[102.56,167.91],[152.31,118.32],[119.31,209.29],[222.97,156.32]],[[119.08,154.45],[169.442,104.115],[127.75,180.83],[248.14,140.96]],[[115.07,160.01],[160.96,110.59],[139.53,197.39],[239.0,148.0]],[[108.86,159.87],[156.75,109.73],[133.52,196.37],[236.0,151.0]],[[105.23,163.04],[152.67,111.39],[121.5,201.26],[225.41,148.25]],[[117.1,148.69],[162.45,96.73],[134.94,188.19],[246.2,137.32]],[[111.51,148.08],[158.35,95.77],[127.21,186.67],[242.94,141.65]],[[114.39,146.27],[161.7,94.21],[128.93,187.93],[241.7,134.1]],[[101.86,146.31],[150.58,94.48],[127.54,185.08],[229.23,131.15]]],"registration":[[[56.0,64.0,306.0,297.0],[49.0,64.0,288.5,293.5]],[[47.0,59.0,293.0,297.0],[41.0,65.0,280.5,294.5]],[[43.0,61.0,287.0,300.0],[38.0,65.5,281.5,295.0]],[[39.0,66.0,287.0,299.0],[44.5,57.0,287.5,287.0]],[[56.0,50.0,301.0,284.0],[47.5,49.0,288.0,280.0]],[[48.0,50.0,291.0,284.0],[41.0,50.5,281.0,281.0]],[[42.0,52.0,285.0,285.0],[38.5,51.0,279.0,281.0]],[[38.0,54.0,284.0,284.0],[44.0,50.0,284.0,280.5]],[[54.0,35.0,303.0,275.0],[46.5,50.0,285.5,280.0]],[[49.0,46.0,292.0,277.0],[41.0,51.0,280.0,280.0]],[[42.0,45.0,286.0,277.0],[38.5,51.0,278.0,280.5]],[[40.0,45.0,285.0,277.0],[43.0,41.0,282.5,271.5]],[[52.0,25.0,298.0,265.0],[45.5,31.5,283.5,262.5]],[[46.0,31.0,289.0,265.0],[41.5,32.0,278.5,263.0]],[[47.0,28.0,290.0,266.0],[38.0,32.5,276.0,263.0]],[[35.0,27.0,279.0,266.0],[45.5,48.0,286.0,278.0]]]},{"key":[[[112.0,168.0],[159.96,117.63],[159.39,212.35],[232.35,101.62],[216.51,228.81],[240.96,133.89],[238.0,198.89]],[[109.0,168.0],[165.05,122.94],[175.48,202.81],[227.97,100.98],[203.01,216.08],[234.0,142.0],[240.57,199.45]],[[108.0,168.0],[162.34,125.43],[153.78,202.66],[228.0,109.0],[206.26,211.66],[232.82,139.04],[227.34,197.75]],[[101.0,170.0],[158.34,128.16],[150.65,199.99],[224.77,99.3],[198.05,214.45],[225.99,133.47],[223.45,198.4]],[[108.14,167.46],[165.45,130.81],[165.52,191.38],[214.81,105.02],[195.97,209.15],[235.34,136.49],[233.3,195.9]],[[102.0,169.0],[162.2,132.55],[162.88,199.46],[226.16,97.46],[190.13,211.52],[235.13,142.46],[227.63,198.96]],[[103.0,170.0],[161.35,132.51],[164.01,198.83],[226.0,97.0],[187.0,211.93],[232.0,137.0],[227.24,198.47]],[[99.0,169.0],[159.57,132.97],[153.16,193.94],[222.61,96.88],[181.85,211.71],[228.29,138.04],[222.62,195.91]],[[108.0,169.0],[163.83,131.99],[161.09,196.92],[214.05,109.12],[185.89,210.25],[231.02,129.33],[230.54,198.85]],[[101.0,170.0],[162.38,133.3],[164.85,197.7],[214.55,113.65],[182.48,210.91],[234.78,143.18],[226.0,199.91]],[[103.0,171.0],[162.2,133.03],[164.45,197.49],[206.86,110.33],[181.12,210.93],[235.0,142.0],[226.42,197.46]],[[101.0,169.0],[160.08,134.69],[155.92,192.48],[208.31,113.12],[178.18,210.9],[225.07,132.6],[222.71,197.85]],[[107.05,162.63],[167.02,133.54],[166.7,198.03],[204.33,114.16],[185.08,204.15],[232.28,127.52],[232.36,190.45]],[[103.0,164.0],[164.26,133.03],[153.47,194.67],[205.0,119.0],[180.62,203.86],[227.92,124.8],[225.63,190.97]],[[104.0,164.0],[165.45,132.44],[163.51,195.89],[197.71,116.26],[182.01,203.41],[226.7,124.13],[226.9,193.57]],[[98.0,164.0],[163.4,132.2],[160.16,194.91],[198.4,118.02],[178.33,203.01],[226.0,131.0],[225.61,188.86]]],"between":[[[110.81,166.01],[157.05,116.19],[175.86,201.16],[229.73,100.4],[208.97,226.93],[237.9,137.62],[231.95,199.92]],[[102.12,166.44],[146.81,116.94],[161.53,202.89],[223.97,99.83],[204.0,216.0],[225.99,135.99],[233.64,196.88]],[[101.2,166.89],[156.4,125.04],[164.97,198.15],[224.03,99.33],[203.0,216.0],[229.7,141.35],[224.3,199.75]],[[98.38,166.66],[153.84,127.04],[161.67,196.61],[221.96,99.0],[194.64,209.3],[225.58,137.37],[230.66,193.43]],[[102.44,165.87],[160.21,128.92],[155.3,194.81],[224.78,97.22],[190.25,207.95],[227.82,132.27],[227.05,198.25]],[[100.32,166.78],[158.12,130.94],[153.29,194.91],[223.62,97.81],[185.81,209.48],[232.56,142.92],[225.11,199.2]],[[99.39,167.09],[157.63,131.47],[160.97,196.37],[222.99,98.23],[182.34,209.04],[231.3,142.1],[223.43,198.81]],[[97.14,167.05],[155.16,131.64],[151.89,194.22],[220.85,97.85],[178.69,208.79],[229.84,142.31],[222.94,199.12]],[[100.79,167.11],[157.87,131.19],[161.54,196.18],[207.85,109.86],[180.05,208.15],[221.81,131.76],[225.35,196.64]],[[99.45,167.44],[165.3,134.57],[162.89,194.33],[212.0,114.0],[178.79,208.48],[231.1,141.37],[225.63,201.14]],[[99.33,168.11],[165.36,135.22],[162.09,195.08],[206.63,116.95],[178.67,208.76],[230.41,143.43],[223.29,196.82]],[[97.01,168.46],[162.06,138.15],[162.46,196.81],[203.04,118.57],[176.6,209.58],[224.58,137.6],[221.7,199.76]],[[103.5,164.59],[165.67,134.51],[164.32,198.33],[204.67,116.69],[182.97,204.87],[228.98,132.78],[228.41,193.43]],[[100.34,165.51],[162.91,135.28],[152.46,196.77],[199.41,118.32],[179.74,206.24],[228.06,132.63],[223.67,195.06]],[[99.67,165.69],[167.12,135.86],[161.25,197.76],[197.99,119.2],[180.17,205.82],[231.18,139.02],[224.08,198.05]],[[99.55,164.55],[156.25,123.81],[150.81,198.83],[206.11,114.59],[189.99,211.45],[229.68,135.57],[229.92,192.87]]],"registration":[[[46.0,46.0,299.0,295.0],[46.0,50.5,295.5,296.0]],[[36.0,46.0,295.0,295.0],[42.5,50.0,296.0,296.0]],[[36.0,46.0,295.0,295.0],[40.5,49.5,295.0,296.0]],[[34.0,46.0,294.0,295.0],[43.5,49.5,296.0,296.5]],[[39.0,45.0,297.0,295.0],[45.0,49.0,296.5,297.0]],[[36.0,45.0,295.0,296.0],[41.5,47.5,295.0,297.0]],[[35.0,45.0,294.0,295.0],[40.0,47.0,293.5,297.0]],[[34.0,45.0,293.0,296.0],[43.0,47.0,295.5,297.0]],[[38.0,45.0,295.0,295.0],[44.5,47.0,297.0,297.5]],[[36.0,45.0,294.0,295.0],[41.5,47.0,294.5,298.0]],[[35.0,45.0,294.0,295.0],[38.5,46.5,293.5,297.5]],[[34.0,45.0,293.0,295.0],[41.5,43.5,295.5,293.5]],[[41.0,41.0,298.0,292.0],[44.5,41.0,296.0,290.5]],[[36.0,42.0,295.0,294.0],[42.0,41.0,293.5,290.5]],[[35.0,42.0,294.0,294.0],[40.5,41.0,290.5,290.5]],[[34.0,42.0,294.0,294.0],[44.0,46.0,291.5,293.5]]]}]};
  const materialSocketBuffer=document.createElement('canvas'),materialSocketContext=materialSocketBuffer.getContext('2d');materialSocketBuffer.width=materialSocketBuffer.height=96;
  const bloodstarPaletteCache=new WeakMap();
  function recolorBloodstarMaterial(data,heat){
    const amount=clamp(heat,0,2),blend=Math.min(1,amount),hot=Math.max(0,amount-1);
    if(!blend)return data;
    for(let i=0;i<data.length;i+=4){
      const r=data[i],g=data[i+1],b=data[i+2];
      // Relight red emission only. Housing, neutral specular detail, deep
      // grooves and native opacity stay exactly as authored.
      if(!data[i+3]||r<=110||r-g<=40||r-b<=35)continue;
      const strength=clamp((r-110)/60,0,1)*clamp((r-Math.max(g,b)-35)/45,0,1)*blend,red=r+(255-r)*hot*.45;
      data[i]=Math.round(r+(red-r)*strength);
      data[i+1]=Math.round(g+(red*(.78+hot*.16)-g)*strength);
      data[i+2]=Math.round(b+(red*(.035+hot*.065)-b)*strength)
    }
    return data
  }
  function bloodstarMaterialPalette(asset,rect){
    let cache=bloodstarPaletteCache.get(asset);if(!cache){cache=new Map();bloodstarPaletteCache.set(asset,cache)}
    const key=[rect.x,rect.y,rect.w,rect.h].join('/');if(cache.has(key))return cache.get(key);
    const samples=[1,2].map(heat=>{
      const sample=document.createElement('canvas');sample.width=sample.height=96;const c=sample.getContext('2d',{willReadFrequently:true});
      c.drawImage(asset,rect.x,rect.y,rect.w,rect.h,0,0,96,96);const pixels=c.getImageData(0,0,96,96);recolorBloodstarMaterial(pixels.data,heat);c.putImageData(pixels,0,0);return sample
    });cache.set(key,samples);return samples
  }
  // Native relighting changes luminous chromatic material, never the hull's
  // neutral specular ridges, dark metal, gaps or source opacity.
  function nativeEmissionWeight(r,g,b,a=255){
    if(!a)return 0;
    const high=Math.max(r,g,b),low=Math.min(r,g,b),light=clamp((high-105)/90,0,1),chroma=clamp((high-low-35)/85,0,1);
    return light*light*(3-2*light)*chroma*chroma*(3-2*chroma)
  }
  function relightNativeMaterial(data,amount=1,emissionOnly=false){
    const exposure=clamp(amount,-1,1);
    for(let i=0;i<data.length;i+=4){
      const r=data[i],g=data[i+1],b=data[i+2],alpha=data[i+3],weight=nativeEmissionWeight(r,g,b,alpha),high=Math.max(r,g,b);
      if(weight&&exposure){
        const gain=exposure<0?1+exposure*weight*.86:1+(255-high)/high*exposure*weight*.72;
        data[i]=Math.round(r*gain);data[i+1]=Math.round(g*gain);data[i+2]=Math.round(b*gain)
      }
      if(emissionOnly)data[i+3]=Math.round(alpha*weight)
    }
    return data
  }
  function nativeSocketHue(r,g,b){
    const high=Math.max(r,g,b),low=Math.min(r,g,b),span=high-low;if(!span)return 0;
    return ((high===r?(g-b)/span:high===g?(b-r)/span+2:(r-g)/span+4)*60+360)%360
  }
  // Surface light for the original three organs in each mini-boss pose.
  // Angle of the upper seam, core travel, fin color and core color.
  // Lower seams mirror the upper fin, except for Static's forked lower trace.
  const miniInlays=[
    [ .64,'ribs',  0x36dfff,0xde79ff], // Scrapper
    [ .28,'stack', 0x4affa9,0xff9e25], // Smelter
    [-.67,'vein',  0x66ff75,0xc0ff49], // Hound
    [-.83,'split', 0xbb81ff,0xe194ff], // Splinter
    [-.63,'vein',  0x18ffbf,0x63ffdc], // Briar
    [-.69,'ribs',  0xff443f,0x91ff34], // Gullet
    [-.78,'ribs',  0x9982ff,0xc079ff], // Static
    [-.78,'bloom', 0xff6619,0xffb522], // Torch
    [ .69,'iris',  0xb585ff,0x649fff], // Slingshot
    [-.82,'ribs',  0xff469a,0x27eeff], // Blackout
    [ .68,'split', 0xff442e,0xff8945], // Redlash uses its native heat sequence
    [ .38,'ribs',  0xff7723,0xffbd4e], // Splitjaw
    [-.46,'iris',  0xb784ff,0xe7b3ff], // Spindle
    [ .53,'vein',  0x50eaff,0x59ffc9], // Razorgill
    [-.84,'bloom', 0xff8341,0xffcb4a], // Thornwheel
    [ .43,'stack', 0x53ff97,0xaef765], // Undertow
    [-.61,'split', 0x38cfff,0xa0f7ff], // Shatterwing
    [-.78,'iris',  0xbc75ff,0xefacff], // Deathknell
    [ .66,'bloom', 0xff8523,0xffe269], // Sunfang
    [ .72,'ribs',  0xff3466,0xff7885]  // Conductor
  ];
  // Generated once per sampled surface in the existing bounded palette cache.
  // Extend the connected traces into their white centers and dark etched edges.
  // The distance falloff is measured from the actual seam, never the hit circle.
  function miniInlayPalette(data,w,h,weights,options){
    const count=w*h,field=new Float32Array(count),sealed=new Uint8ClampedArray(count*4),
      hot=new Uint8ClampedArray(count*4),emission=new Uint8ClampedArray(count*4);
    const profile=miniInlays[options.miniType],rgb=profile[options.miniIndex===1?3:2];
    const tint=[rgb>>16,(rgb>>8)&255,rgb&255];
    const gills=options.miniType===5&&options.miniIndex===1;
    const weld=options.miniType===1&&options.miniIndex!==1;
    const glass=options.miniType===3||options.miniType===8&&options.miniIndex===1;
    const broad=glass||options.miniType===7&&options.miniIndex===1;
    for(let p=0;p<count;p++){
      // Gullet and Smelter have dim traces between the bright links.
      const q=p*4,r=data[q],g=data[q+1],b=data[q+2];
      const link=gills?Math.min(g-r*.83,g-b):weld?Math.min(g-r,b-r):0;
      if(link>16&&g>46&&data[q+3]>80)weights[p]=Math.max(weights[p],Math.min(255,(link-16)*4.4));
      field[p]=Math.min(1,weights[p]/(gills||weld?105:145))
    }
    // Two chamfer sweeps give a narrow band of reflected light at the lip.
    for(const dir of [1,-1]){
      for(let p=dir>0?0:count-1;p>=0&&p<count;p+=dir){
        if(!data[p*4+3]){field[p]=0;continue}
        const x=p%w,row=p-dir*w,prev=x-dir>=0&&x-dir<w,next=x+dir>=0&&x+dir<w;
        let f=field[p];
        if(prev)f=Math.max(f,field[p-dir]-.105);
        if(row>=0&&row<count)f=Math.max(f,field[row]-.105,prev?field[row-dir]-.15:0,next?field[row+dir]-.15:0);
        field[p]=f
      }
    }
    for(let p=0;p<count;p++){
      const q=p*4,f=field[p];if(!f||!data[q+3])continue;
      const r=data[q],g=data[q+1],b=data[q+2],peak=Math.max(r,g,b)/255;
      const x=p%w,y=(p/w)|0,edge=Math.min(1,(.5+Math.min(x,w-1-x,y,h-1-y))/10);
      const core=Math.max(Math.min(1,weights[p]/145),Math.min(1,f*1.6)*clamp((peak-.35)*2.15,0,1));
      const alpha=edge*data[q+3],heat=clamp((peak-.34)*1.48,0,1),lip=f*f;
      const light=broad?.34+.66*(r+g+b)/765:gills?1:.58+.42*peak;
      for(let k=0;k<3;k++){
        const color=tint[k];
        sealed[q+k]=data[q+k]*.13+color*(.09+.19*peak);
        hot[q+k]=color*light+(255-color)*(gills?.56:heat*heat*(broad?.54:.91));
        emission[q+k]=color+(255-color)*heat*.61
      }
      sealed[q+3]=alpha*core;
      hot[q+3]=alpha*Math.max(core,(gills?.92:weld?.72:broad?.39:.5)*lip);
      emission[q+3]=alpha*lip*(broad?.35:.9)
    }
    return {sealed,hot,emission,weights}
  }
  function miniSurfaceState(e,node){
    const local=coreExposure.view(e,node),live=nodeIsExposed(e,node);
    if(node.destroyed||node.hp<=0||!bossDamageAllowed(e))return {live:false,frame:0,warn:false};
    if(artInspection)return {live,frame:live?15:e.weakTelegraph>0?6:0,warn:e.weakTelegraph>0};
    return signalShutters.read(e,node,local,live,settings.reducedMotion)
  }
  // This clip controls how much of the original luminous material is exposed.
  // It contributes no pixels of its own. Vents light in order, fissures spread
  // from their center and the circular drive opens from the pupil outwards.
  function openMiniSeam(c,type,index,travel){
    const profile=miniInlays[type],mode=index===1?profile[1]:'fin';
    c.beginPath();
    if(mode==='iris'||mode==='bloom'){
      c.ellipse(mode==='iris'?60:48,48,84*travel,74*travel,0,0,Math.PI*2)
    }else{
      const angle=mode==='fin'?(index===0?profile[0]:type===6?.42:-profile[0]):
        mode==='stack'||mode==='split'?Math.PI/2:mode==='vein'?.38:0;
      const a=Math.cos(angle),b=Math.sin(angle),extent=70*travel;
      const ordered=mode==='stack'||mode==='ribs';
      const start=ordered?-73:-extent,end=ordered?-48+120*travel:extent;
      c.moveTo(48+a*start+b*72,48+b*start-a*72);
      c.lineTo(48+a*end+b*72,48+b*end-a*72);
      c.lineTo(48+a*end-b*72,48+b*end+a*72);
      c.lineTo(48+a*start-b*72,48+b*start+a*72);c.closePath()
    }
    c.clip()
  }
  function lightMiniSeam(c,palette,options,material){
    const {frame,live,warn}=options.surface;
    const strength=live?material.hotAlpha:warn?.27+.22*frame/15:frame?.2:material.hotAlpha;
    if(!(strength>0)||material.destroyed||(!live&&options.highlight))return;
    c.save();
    if(frame<15&&(frame>0||warn))openMiniSeam(c,options.miniType,options.miniIndex,.08+.92*frame/15);
    c.globalAlpha=strength;c.drawImage(palette.hot,0,0,96,96);
    if(live){
      c.globalCompositeOperation='screen';c.globalAlpha=.48+material.emissionAlpha;
      c.drawImage(palette.emission,0,0,96,96)
    }
    c.restore()
  }
  // Select the luminous material of the tracked organ, not a circular area of
  // armor. Segmented reactor bars may be separate components of the same hue.
  // All three layers are transparent outside those original source texels.
  function buildNativeSocketPalette(data,width,height,options={}){
    const count=width*height,weights=new Uint8Array(count),strength=new Float32Array(count),hues=new Float32Array(count),labels=new Int32Array(count),queue=new Int32Array(count);
    const xDistance=Float32Array.from({length:width},(_,x)=>((x+.5-width/2)/(width/2))**2),yDistance=Float32Array.from({length:height},(_,y)=>((y+.5-height/2)/(height/2))**2),distanceSq=p=>xDistance[p%width]+yDistance[Math.floor(p/width)],fixedHue=Number.isFinite(options.hue);
    let seed=-1,best=0;
    for(let p=0;p<count;p++){
      const at=p*4,r=data[at],g=data[at+1],b=data[at+2],a=data[at+3],high=Math.max(r,g,b),low=Math.min(r,g,b),dimCircuit=options.lowLight&&a?clamp((high-42)/90,0,1)*clamp((high-low-28)/60,0,1):0,weight=Math.max(nativeEmissionWeight(r,g,b,a),dimCircuit);if(!weight)continue;strength[p]=weight;hues[p]=nativeSocketHue(r,g,b);
      if(!fixedHue){const score=weight*(a/255)*Math.exp(-distanceSq(p)*8);if(score>best){best=score;seed=p}}
    }
    const hue=fixedHue?options.hue:seed>=0?hues[seed]:0,spread=options.hueSpread||38;
    for(let p=0;p<count;p++){
      const difference=Math.abs(hues[p]-hue),delta=Math.min(difference,360-difference),gate=clamp((spread-delta)/Math.min(14,spread),0,1);
      strength[p]*=gate;if(strength[p]>.018)labels[p]=-1
    }
    let component=0;
    for(let start=0;start<count;start++){
      if(labels[start]!==-1)continue;component++;let head=0,tail=1,nearest=Infinity;queue[0]=start;labels[start]=component;
      while(head<tail){
        const p=queue[head++],x=p%width,y=Math.floor(p/width);nearest=Math.min(nearest,distanceSq(p));
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;const q=ny*width+nx;
          if(labels[q]===-1){labels[q]=component;queue[tail++]=q}
        }
      }
      // A complete component is retained, including its irregular branches;
      // a neighboring vent that never enters the organ's inner area stays dark.
      if(nearest>.64*.64)continue;
      for(let i=0;i<tail;i++){
        const p=queue[i],x=p%width,y=Math.floor(p/width),edge=Math.min(x+.5,y+.5,width-x-.5,height-y-.5);
        weights[p]=Math.round(255*strength[p]*Math.min(1,edge/2))
      }
    }
    if(options.surface)return miniInlayPalette(data,width,height,weights,options);
    const sealed=new Uint8ClampedArray(count*4),hot=new Uint8ClampedArray(count*4),emission=new Uint8ClampedArray(count*4);
    for(let p=0;p<count;p++){
      const at=p*4,weight=weights[p]/255;if(!weight)continue;
      const r=data[at],g=data[at+1],b=data[at+2],peak=Math.max(r,g,b),luma=r*.2126+g*.7152+b*.0722,light=luma/255,alpha=Math.round(data[at+3]*weight),warm=Math.min(255,peak*.3+luma*1.1+(options.lowLight?42:14));
      sealed[at]=r*.28;sealed[at+1]=g*.28;sealed[at+2]=b*.28;sealed[at+3]=alpha;
      hot[at]=warm;hot[at+1]=warm*(.65+light*.2);hot[at+2]=warm*(.035+light*.1);hot[at+3]=alpha;
      emission[at]=warm;emission[at+1]=warm*.95;emission[at+2]=warm*(.12+light*.13);emission[at+3]=alpha
    }
    return{sealed,hot,emission,weights}
  }
  // Three 96px RGBA canvases per entry, at most 27 MiB of palette pixels.
  // One shared LRU covers all enemies, phases, native poses and socket crops.
  const nativePaletteCache=new Map(),nativePaletteAssetIds=new WeakMap(),NATIVE_PALETTE_LIMIT=256;
  let nativePaletteAssetSerial=0;
  let nativePaletteReadbackScope=null;
  function nativePaletteKey(asset,rect,options={}){
    if(!nativePaletteAssetIds.has(asset))nativePaletteAssetIds.set(asset,++nativePaletteAssetSerial);
    return nativePaletteAssetIds.get(asset)+'/'+[rect.x,rect.y,rect.w,rect.h].map(v=>v.toFixed(3)).join('/')+'/'+(options.hue??'auto')+'/'+(options.hueSpread||38)+'/'+!!options.lowLight+(options.surface&&options.miniType<10?'/inlay/'+options.seed:'')
  }
  function prefetchNativeMaterialReadbacks(samples){
    const pending=[],seen=new Set(),N=96,LIMIT=16;
    for(const sample of samples){
      if(!sample.asset?.ready||![sample.rect.x,sample.rect.y,sample.rect.w,sample.rect.h].every(Number.isFinite)||sample.rect.w<=0||sample.rect.h<=0)return null;
      const key=nativePaletteKey(sample.asset,sample.rect,sample.options);
      if(!nativePaletteCache.has(key)&&!seen.has(key)){seen.add(key);pending.push({...sample,key})}
    }
    if(pending.length<2||pending.length>LIMIT)return null;
    // Every tile is rasterized at the origin of its own new 96x96 sampler canvas exactly like the original
    // single sampler (a destination offset inside a taller canvas changes float sampling in rare
    // geometries), then copied 1:1 at an integer offset into a new strip so only ONE readback occurs.
    // No canvas outlives this call: a long-lived sampler that had drawn a canvas source later sampled
    // image sources differently in this browser. No clip, saved state or reusable canvas exists.
    const buffer=document.createElement('canvas');buffer.width=N;buffer.height=N*pending.length;
    const raster=buffer.getContext('2d',{willReadFrequently:true});
    for(let index=0;index<pending.length;index++){
      const sample=pending[index],rect=sample.rect,sampler=document.createElement('canvas');sampler.width=sampler.height=N;
      sampler.getContext('2d',{willReadFrequently:true}).drawImage(sample.asset,rect.x,rect.y,rect.w,rect.h,0,0,N,N);raster.drawImage(sampler,0,index*N)
    }
    const rgba=raster.getImageData(0,0,N,N*pending.length).data,prepared=new Map();
    for(let index=0;index<pending.length;index++)prepared.set(pending[index].key,rgba.subarray(index*N*N*4,(index+1)*N*N*4));
    const stats=prefetchNativeMaterialReadbacks.stats||(prefetchNativeMaterialReadbacks.stats={readbacks:0,tiles:0,batches:0,maxTiles:0});stats.readbacks++;stats.tiles+=pending.length;stats.batches++;stats.maxTiles=Math.max(stats.maxTiles,pending.length);
    return prepared
  }
  function prefetchLateBossMaterialReadbacks(e,frame,sx,sy){
    if(nativeSpritePartCapture||e!==boss)return null;
    let asset=frame.source,scaleX=1,scaleY=1;const module=window.StarfighterDestruction,broken=nativeSpriteBrokenGroups(e);
    if(module?.has(asset)){
      const surface=module.surface(asset,broken,{style:nativeSpriteStyle(e)});if(!surface)return null;
      if(surface!==asset){scaleX=(surface.naturalWidth||surface.width)/(asset.naturalWidth||asset.width);scaleY=(surface.naturalHeight||surface.height)/(asset.naturalHeight||asset.height);asset=surface}
    }
    const options={hue:frame.type===5?120:frame.type===6?188:frame.type===7?270:frame.type===8?25:345,hueSpread:frame.type===6?22:45},samples=[],nodes=activeWeakNodes(e);
    for(let index=0;index<nodes.length;index++){
      const profile=nativeFractureBaseProfile(e,nodes[index]);if(profile&&broken.has(profile.groupId))continue;
      const point=frame.pointAt(index),radius=lateBossSocketRadii(frame,index),rx=radius[0]/frame.factorX,ry=radius[1]/frame.factorY,rect={x:sx+point[0]-rx,y:sy+point[1]-ry,w:rx*2,h:ry*2};
      samples.push({asset,rect:{x:rect.x*scaleX,y:rect.y*scaleY,w:rect.w*scaleX,h:rect.h*scaleY},options})
    }
    return prefetchNativeMaterialReadbacks(samples)
  }
  function nativeMaterialPalette(asset,rect,options={}){
    const key=nativePaletteKey(asset,rect,options);
    if(nativePaletteCache.has(key)){const value=nativePaletteCache.get(key);nativePaletteCache.delete(key);nativePaletteCache.set(key,value);return value}
    const N=96;let rgba=nativePaletteReadbackScope?.get(key);
    if(!rgba){
      const source=document.createElement('canvas');source.width=source.height=N;
      const sourceContext=source.getContext('2d',{willReadFrequently:true});sourceContext.drawImage(asset,rect.x,rect.y,rect.w,rect.h,0,0,N,N);rgba=sourceContext.getImageData(0,0,N,N).data
    }
    const layers=buildNativeSocketPalette(rgba,N,N,options),make=name=>{
      const sample=document.createElement('canvas');sample.width=sample.height=N;const c=sample.getContext('2d'),pixels=c.createImageData(N,N);
      pixels.data.set(layers[name]);c.putImageData(pixels,0,0);return sample
    };
    const color='#ffe49a',value={sealed:make('sealed'),hot:make('hot'),emission:make('emission'),color,sourceAsset:asset,sourceRect:{...rect}};
    nativePaletteCache.set(key,value);
    while(nativePaletteCache.size>NATIVE_PALETTE_LIMIT){
      const oldest=nativePaletteCache.keys().next().value,expired=nativePaletteCache.get(oldest);nativePaletteCache.delete(oldest);
      for(const sample of[expired.sealed,expired.hot,expired.emission])sample.width=sample.height=1
    }
    return value
  }
  const materialEmissionBuffer=document.createElement('canvas'),materialEmissionContext=materialEmissionBuffer.getContext('2d');materialEmissionBuffer.width=materialEmissionBuffer.height=96;
  // A core's persistent injury is independent of its opening window. These
  // channels reuse the native selected texels; no new geometry or palette is
  // introduced, and the destination alpha still owns the final silhouette.
  function nativeCoreMaterialState(options={}){
    const unit=(value,fallback=0)=>Number.isFinite(value)?clamp(value,0,1):fallback;
    const destroyed=!!options.destroyed,sealed=!!options.sealed&&!destroyed,health=unit(options.health,1),energy=destroyed?0:unit(options.energy),hit=destroyed?0:unit(options.hit),pressure=destroyed?0:unit(options.pressure),damage=destroyed?1:clamp((.82-health)/.64,0,1);
    return{destroyed,sealed,health,energy,hit,pressure,damage,
      sealedAlpha:destroyed?1:sealed?.88:Math.max(.12,1-energy*.88),
      sealedBrightness:destroyed?1:1-damage*.42,
      hotAlpha:destroyed?0:sealed?Math.max(hit*.32,damage*.15,pressure*.22):Math.max(energy,hit*.7),
      hotBrightness:sealed?.68+hit*.28+pressure*.04:1-damage*.1,
      emissionAlpha:!destroyed&&!sealed&&options.highlight?.18+energy*.22:0};
  }
  function drawAnatomicalSocketSample(asset,sourceRect,targetRect,options){
    if(!asset?.ready)return;
    const target=options.context||ctx,palette=socketPalette(asset,sourceRect,options),material=nativeCoreMaterialState(options),{destroyed,sealed}=material;
    const kept=options.context?null:keptPart(palette.sealed,'socket',96,`${destroyed} ${sealed}`+(options.surface?' '+options.surface.frame+' '+options.surface.live+' '+options.surface.warn:'')),c=kept?.brush||materialSocketContext,N=96,base=options.filter&&options.filter!=='none'?options.filter+' ':'',filtered=extra=>(base+extra).trim()||'none';
    if(!kept||kept.due){c.save();c.clearRect(0,0,N,N);c.shadowBlur=0;c.globalCompositeOperation='source-over';
    c.filter=filtered(material.damage>0&&!destroyed&&!options.surface?.live?`brightness(${material.sealedBrightness.toFixed(3)}) saturate(.72)`:'');
    c.globalAlpha=options.surface?1:material.sealedAlpha;c.drawImage(palette.sealed,0,0,N,N);
    if(options.surface)lightMiniSeam(c,palette,options,material);
    else if(material.hotAlpha>0){
      c.filter=filtered(sealed?`brightness(${material.hotBrightness.toFixed(3)}) saturate(1.18) hue-rotate(-18deg)`:material.damage>0?`brightness(${material.hotBrightness.toFixed(3)}) contrast(1.1)`:'');
      c.globalAlpha=material.hotAlpha;c.drawImage(palette.hot,0,0,N,N);
    }
    if(!options.surface&&material.emissionAlpha>0){
      c.filter=base||'none';c.globalCompositeOperation='screen';c.globalAlpha=material.emissionAlpha;c.drawImage(palette.emission,0,0,N,N)
    }
    // Retain the finished native scorch treatment for destroyed internal
    // housings. Detached exterior parts are still removed by their own atlas.
    if(destroyed){const scorch=c.createRadialGradient(N/2,N/2,N*.2,N/2,N/2,N/2);scorch.addColorStop(0,'#fff');scorch.addColorStop(.55,'#fff');scorch.addColorStop(1,'#ffffff00');c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.fillStyle=scorch;c.fillRect(0,0,N,N)}
    c.restore()}
    target.save();target.globalCompositeOperation='source-atop';target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';target.shadowBlur=0;
    if(destroyed)target.filter='brightness(.2)';
    target.drawImage(kept?.canvas||materialSocketBuffer,targetRect.x-targetRect.w/2,targetRect.y-targetRect.h/2,targetRect.w,targetRect.h);
    target.restore()
  }
  const boundedMaterialSamples=new WeakMap();
  function boundedMaterialSample(asset,rect,bounds){
    let cache=boundedMaterialSamples.get(asset);if(!cache){cache=new Map();boundedMaterialSamples.set(asset,cache)}
    const key=[rect.x,rect.y,rect.w,rect.h,bounds.x,bounds.y,bounds.w,bounds.h].join('/');if(cache.has(key))return cache.get(key);
    const view=document.createElement('canvas'),N=96;view.width=view.height=N;view.ready=true;view.hasAlpha=true;view.destructionComposite=true;
    const left=Math.max(rect.x,bounds.x,0),top=Math.max(rect.y,bounds.y,0),right=Math.min(rect.x+rect.w,bounds.x+bounds.w,asset.naturalWidth||asset.width),bottom=Math.min(rect.y+rect.h,bounds.y+bounds.h,asset.naturalHeight||asset.height);
    view.frameSample={source:asset,rect:{...rect},bounds:{...bounds}};
    if(right>left&&bottom>top){const raster=touchAPI?.light?view.getContext('2d',{willReadFrequently:true}):view.getContext('2d');raster.imageSmoothingEnabled=true;raster.drawImage(asset,left,top,right-left,bottom-top,(left-rect.x)/rect.w*N,(top-rect.y)/rect.h*N,(right-left)/rect.w*N,(bottom-top)/rect.h*N)}
    cache.set(key,view);if(cache.size>64)cache.delete(cache.keys().next().value);return view;
  }
  function drawMaterialSocketSample(asset,sourceRect,targetRect,options={}){
    if(nativeSpritePartCapture)return;
    if(!asset?.ready)return;
    let frameBounds=options.frameBounds;
    const owner=miniBoss?.kind==='mini'&&asset?.followMini?miniBoss:boss,module=window.StarfighterDestruction;
    if(owner&&module?.has(asset)){
      const surface=module.surface(asset,nativeSpriteBrokenGroups(owner),{style:nativeSpriteStyle(owner)});
      if(surface&&surface!==asset){const sx=(surface.naturalWidth||surface.width)/(asset.naturalWidth||asset.width),sy=(surface.naturalHeight||surface.height)/(asset.naturalHeight||asset.height);sourceRect={x:sourceRect.x*sx,y:sourceRect.y*sy,w:sourceRect.w*sx,h:sourceRect.h*sy};if(frameBounds)frameBounds={x:frameBounds.x*sx,y:frameBounds.y*sy,w:frameBounds.w*sx,h:frameBounds.h*sy};asset=surface}
    }
    if(frameBounds){asset=boundedMaterialSample(asset,sourceRect,frameBounds);sourceRect={x:0,y:0,w:96,h:96}}
    if(options.palette!=='bloodstar'){drawAnatomicalSocketSample(asset,sourceRect,targetRect,options);return}
    const energy=clamp(options.energy||0,0,1),health=clamp(options.health??1,0,1),hit=clamp(options.hit||0,0,1),destroyed=!!options.destroyed,sealed=!!options.sealed&&!destroyed,bloodstar=options.palette==='bloodstar',heat=clamp(options.heat||0,0,2),target=options.context||ctx;
    if(!asset?.ready||(!sealed&&!destroyed&&energy<=0&&health>=.55&&hit<=0))return;
    const c=materialSocketContext,N=96,base=options.filter&&options.filter!=='none'?options.filter+' ':'',palette=!bloodstar&&!destroyed?nativeMaterialPalette(asset,sourceRect):null;
    c.save();c.clearRect(0,0,N,N);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.shadowBlur=0;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.filter=destroyed?base+'brightness(.18) saturate(.35) contrast(1.14)':base||'none';
    c.drawImage(asset,sourceRect.x,sourceRect.y,sourceRect.w,sourceRect.h,0,0,N,N);c.filter='none';
    if(bloodstar&&!destroyed&&!sealed&&heat>0){const palette=bloodstarMaterialPalette(asset,sourceRect);c.globalAlpha=Math.min(1,heat);c.drawImage(palette[0],0,0,N,N);if(heat>1){c.globalAlpha=heat-1;c.drawImage(palette[1],0,0,N,N)}c.globalAlpha=1}
    else if(palette){c.filter=base||'none';c.globalAlpha=sealed?1:Math.max(energy,hit*.6);c.drawImage(sealed?palette.sealed:palette.hot,0,0,N,N);c.globalAlpha=1;c.filter='none'}
    if(destroyed||health<.55){
      c.globalAlpha=destroyed?.72:.42;c.strokeStyle='#080b10';c.lineWidth=destroyed?3:1.7;c.lineCap='round';
      const seed=options.seed||0,side=seed%2?1:-1;c.beginPath();c.moveTo(24,35+side*5);c.lineTo(40,46);c.lineTo(47,34);c.moveTo(40,46);c.lineTo(57,57+side*3);c.lineTo(70,49);c.moveTo(57,57+side*3);c.lineTo(53,70);c.stroke();
      if(destroyed){c.globalAlpha=.25;c.strokeStyle='#958b87';c.lineWidth=.8;c.beginPath();c.moveTo(25,37+side*5);c.lineTo(39,48);c.lineTo(46,36);c.stroke()}
    }
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.drawImage(asset,sourceRect.x,sourceRect.y,sourceRect.w,sourceRect.h,0,0,N,N);
    const matte=c.createRadialGradient(48,48,20,48,48,48);matte.addColorStop(0,'#fff');matte.addColorStop(.6,'#fff');matte.addColorStop(1,'#ffffff00');c.fillStyle=matte;c.fillRect(0,0,N,N);c.restore();
    target.save();target.globalCompositeOperation='source-over';target.globalAlpha*=bloodstar?1:destroyed?1:sealed?.86:health<.55?.92:Math.max(energy,hit*.8);target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';target.drawImage(materialSocketBuffer,targetRect.x-targetRect.w/2,targetRect.y-targetRect.h/2,targetRect.w,targetRect.h);
    if(options.highlight&&palette&&!destroyed&&!sealed){
      const glow=materialEmissionContext;glow.save();glow.clearRect(0,0,N,N);glow.globalAlpha=1;glow.globalCompositeOperation='source-over';glow.filter=base||'none';glow.drawImage(palette.emission,0,0,N,N);glow.filter='none';
      glow.globalCompositeOperation='destination-in';glow.fillStyle=matte;glow.fillRect(0,0,N,N);glow.restore();
      target.globalCompositeOperation='screen';target.globalAlpha*=.3+energy*.25;target.shadowColor=palette.color;target.shadowBlur=2.4;target.drawImage(materialEmissionBuffer,targetRect.x-targetRect.w/2,targetRect.y-targetRect.h/2,targetRect.w,targetRect.h)
    }
    target.restore()
  }
  // Physical violet claw organs measured in the coherent authored poses.
  const gravebellAuthoredOrbTracks=[{"2":[[263.167,234.04],[267.361,234.712],[257.186,234.726],[238.03,234.929],[258.617,238.48],[260.819,240.24],[257.547,240.51],[239.013,240.814],[252.107,242.527],[253.056,242.705],[249.093,242.909],[231.281,242.71],[244.882,221.165],[247.26,221.003],[246.893,221.291],[229.628,220.943]],"0":[null,null,null,null,null,null,null,null,null,null,null,null,[138.953,94.651],[142.534,95.393],[142.474,96.289],null]},{"2":[[88.148,187.445],[93.03,201.501],[90.901,197.465],[91.107,199.628],[101.006,197.629],[94.36,191.112],[100.695,196.178],[89.032,203.571],[99.038,192.329],[100.067,199.841],[93.807,189.512],[89.873,194.211],[90.855,136.773],[95.225,155.786],[94.035,159.914],[91.154,163.328]],"3":[[267.339,210.438],[249.624,185.367],[245.116,208.933],[242.399,206.321],[254.667,205.431],[253.287,188.909],[258.15,190.619],[234.55,209.875],[257.495,195.281],[241.621,201.289],[254.17,196.876],[236.102,201.382],[251.649,140.517],[253.467,142.623],[240.311,162.489],[235.426,166.476]],"0":[null,null,null,null,null,null,null,null,null,null,null,null,[152.338,110.338],[150.997,112.763],null,null]}];
  // Native horn/head landmarks measured in each authored pose.
  const bossAnatomyLandmarks={"7":[{"-1":[[157.35,175.42],[161.35,175.42],[153.35,175.42],[136.35,175.42],[155.35,181.42],[160.35,182.42],[161.35,182.42],[141.35,182.42],[152.35,182.42],[154.35,183.42],[153.35,183.42],[136.35,184.42],[147.35,160.42],[152.35,163.42],[151.35,161.42],[135.35,161.42]],"0":[[147,109],[151,110],[144,109],[128,109],[147,117],[153,117],[153,117],[134,116],[144,117],[147,118],[146,118],[129,118],[140,96],[144,96],[143,96],[128,97]]},{"-1":[[171.05,181.5],[161.05,180.5],[158.05,180.5],[157.05,181.5],[170.05,177.5],[165.05,181.5],[167.05,180.5],[156.05,178.5],[169.05,177.5],[159.05,179.5],[164.05,179.5],[154.05,175.5],[167.05,142.5],[162.05,143.5],[157.05,140.5],[153.05,141.5]],"0":[[154,127],[142,128],[139,126],[141,128],[152,124],[147,127],[150,125],[143,124],[151,124],[140,124],[148,122],[137,121],[148,86],[144,88],[136,90],[132,93]]}],"8":[{"-1":[[200,179],[182,179],[185,179],[170,183],[197,169],[183,171],[182,171],[157,169],[186,173],[177,172],[174,173],[155,173],[186,139],[170,140],[173,141],[154,140]],"0":[[124.73,122.78],[106.73,131.78],[107.73,134.78],[92.73,134.78],[119.73,118.78],[108.73,126.78],[105.73,128.78],[82.73,126.78],[110.73,126.78],[100.73,130.78],[97.73,131.78],[85.73,127.78],[110.73,92.78],[97.73,99.78],[99.73,94.78],[79.73,103.78]],"1":[[118.43,180.63],[106.43,185.63],[110.43,183.63],[89.43,195.63],[113.43,172.63],[103.43,174.63],[103.43,175.63],[83.43,177.63],[106.43,176.63],[98.43,181.63],[98.43,182.63],[78.43,178.63],[105.43,144.63],[97.43,148.63],[100.43,148.63],[76.43,148.63]],"2":[[118.32,233.52],[107.32,237.52],[113.32,237.52],[99.32,244.52],[121.32,227.52],[113.32,230.52],[115.32,230.52],[88.32,231.52],[115.32,230.52],[112.32,233.52],[106.32,233.52],[89.32,232.52],[118.32,198.52],[106.32,199.52],[108.32,200.52],[87.32,202.52]]},{"-1":[[199,176],[176,176],[183,180],[169,181],[188,179],[171,179],[173,179],[163,178],[181,177],[168,177],[173,177],[160,180],[179,146],[168,149],[176,153],[167,150]],"0":[[124.11,123.09],[98.11,125.09],[106.11,132.09],[93.11,136.09],[113.11,125.09],[91.11,125.09],[93.11,127.09],[80.11,128.09],[97.11,127.09],[83.11,130.09],[90.11,128.09],[76.11,131.09],[94.11,96.09],[85.11,103.09],[100.11,109.09],[85.11,102.09]],"1":[[113.05,169.36],[111.05,165.36],[102.05,176.36],[94.05,181.36],[112.05,170.36],[95.05,172.36],[95.05,178.36],[79.05,173.36],[92.05,170.36],[88.05,177.36],[89.05,170.36],[74.05,174.36],[96.05,144.36],[91.05,147.36],[103.05,154.36],[81.05,148.36]],"2":[[114.97,231.01],[111.97,220.01],[104.97,227.01],[94.97,229.01],[109.97,221.01],[98.97,225.01],[102,228],[84.97,229.01],[98.97,224.01],[97,226],[94.97,224.01],[85.97,226.01],[99.97,195.01],[92.97,199.01],[103.97,204.01],[86.97,201.01]]}]};
  function lateBossRawPoint(type,phase,frame,index){
    if(type===5){const point=voidLeviathanNodePixelAtFrame(phase,index,frame);return[point.x,point.y]}
    if(type===6){const points=prismWardenNodePixels[frame],core=points[0],point=points[index]||core;return[core[0]+(point[0]-core[0])*prismWardenContentScale,core[1]+(point[1]-core[1])*prismWardenContentScale]}
    const frames=type===7?gravebellNodePixels:type===8?solarHydraNodePixels:omegaHeartNodePixels,points=frames[phase][frame];
    if(points[index])return points[index];
    const anchor=points[type===8?3:0],reference=frames[phase][0][type===8?3:0];
    const extras=type===8?(phase?[[219,132],[221,195],[241,167]]:[]):(phase?[[242,135],[239,198]]:[[244,164]]),extra=extras[index-points.length]||reference;
    return[extra[0]+anchor[0]-reference[0],extra[1]+anchor[1]-reference[1]]
  }
  // Void Leviathan sheet cells overlap their neighbours: a few cells carry slivers of the next row's
  // spikes along their bottom edge (and one a left-edge strip), which drew as small specks floating
  // below or beside the body. These per-cell trims [left, top, right, bottom] in sheet pixels stop the
  // drawing short of them. They sit well clear of the body and every socket; verify-boss-polish-v228.cjs
  // checks them against the sheet files. Drawing only: no hit position or size changes.
  const lateBossSheetTrims={5:[{1:[6,0,0,0],8:[0,0,0,8],10:[0,0,0,4],11:[0,0,0,5]},{1:[15,0,0,0],8:[0,0,0,16],9:[0,0,0,16],10:[0,0,0,13],11:[0,0,0,17]}]};
  function lateBossMaterialFrame(e,sizeOverride,animationOverride){
    const type=e.epic?(e.epicId===0?9:8):e.type,phase=e.epic?(e.phase<=2?0:1):e.phase-1,size=sizeOverride||(e.epic?292:type===5?232:type===6?prismWardenRenderWidth:type===7?gravebellRenderSize:type===8?solarHydraRenderSize:omegaHeartRenderSize);
    const animation=animationOverride||(e.epic?epicAnimationState(e):type===5?voidLeviathanAnimationState(e):type===6?prismWardenAnimationState(e):type===7?gravebellAnimationState(e):type===8?solarHydraAnimationState(e):omegaHeartAnimationState(e)),assets=type===5?voidLeviathanGranularSprites:type===6?prismWardenGranularSprites:type===7?gravebellGranularSprites:type===8?solarHydraGranularSprites:omegaHeartGranularSprites,base=assets[phase],body=boss32Body(type,phase,animation,base),between=body.asset!==base,mix=between?.5:0,frame=body.frame,next=(frame+1)%16;
    const cellW=type===5?voidLeviathanGranularCellSize:type===6?prismWardenCellWidth:320,cellH=type===6?prismWardenCellHeight:cellW,shiftAt=f=>type===5?voidLeviathanGranularFrameShift[phase][f].map(v=>-v):type===6?prismWardenFrameShift[f]:type===7?gravebellFrameShift(phase,f):type===8?solarHydraFrameShift(phase,f):omegaHeartFrameShift(phase,f),a=shiftAt(frame),b=shiftAt(next),shift=[a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix],scale=size/cellW,recoil=e.epic?0:type===6?(e.prismRecoil||0)*2.2:type===7?(e.gravebellRecoil||0)*2.8:type===8?(e.solarHydraRecoil||0)*3.2:type===9?(e.omegaHeartRecoil||0)*3:0;
    const tracks=lateBossMaterialTracks[type]?.[phase],registration=between?tracks?.registration[frame]:null,trim=registration?null:lateBossSheetTrims[type]?.[phase]?.[frame],sourceBounds=registration?.[0]||(trim?[trim[0],trim[1],cellW-trim[2],cellH-trim[3]]:[0,0,cellW,cellH]);let factorX=1,factorY=1;
    if(registration){const reference=registration[1];factorX=(reference[2]-reference[0])/(sourceBounds[2]-sourceBounds[0]);factorY=(reference[3]-reference[1])/(sourceBounds[3]-sourceBounds[1]);shift[0]+=reference[0]-sourceBounds[0]*factorX+cellW/2*(factorX-1);shift[1]+=reference[1]-sourceBounds[1]*factorY+cellH/2*(factorY-1)}
    const pointAt=index=>{const physical=bossAnatomyLandmarks[type]?.[phase]?.[index]?.[frame];if(physical)return physical;const authored=type===7?gravebellAuthoredOrbTracks[phase]?.[index]?.[frame]:type===9&&phase===1&&index===3&&frame===2?[227.311,97.444]:null;if(authored)return authored;const registered=tracks?.[between?'between':'key']?.[frame]?.[index];if(registered)return registered;const p=lateBossRawPoint(type,phase,frame,index),q=lateBossRawPoint(type,phase,next,index);return[p[0]+(q[0]-p[0])*mix,p[1]+(q[1]-p[1])*mix]};
    return{type,phase,size,cellW,cellH,scale,recoil,shift,pointAt,source:body.asset,frame,sourceBounds,factorX,factorY,drawW:size,drawH:cellH*scale}
  }
  function lateBossSocketOffset(e,node){const frame=lateBossMaterialFrame(e),index=e.epic?(node.epicIndex??Math.max(0,activeWeakNodes(e).indexOf(node))):frame.type===5?(node.voidLeviathanIndex??0):frame.type===6?(node.prismWardenIndex??0):frame.type===7?(node.gravebellIndex??0):frame.type===8?(node.solarHydraIndex??0):(node.omegaHeartIndex??0),point=frame.pointAt(index),glide=WEAK_POINT_GLIDE?lateBossSocketGlide(e,frame,index,lateBossPoseBlend(e)):null;return{dx:((point[0]-frame.cellW/2)*frame.factorX+frame.shift[0])*frame.scale-frame.recoil+(glide?glide[0]:0),dy:((point[1]-frame.cellH/2)*frame.factorY+frame.shift[1])*frame.scale+(glide?glide[1]:0)}}
  // Where a socket sits, in drawn pixels from the body centre, for one pose; the glide is the share of the way to the next pose's socket.
  function lateBossSocketPixel(frame,point){return[((point[0]-frame.cellW/2)*frame.factorX+frame.shift[0])*frame.scale-frame.recoil,((point[1]-frame.cellH/2)*frame.factorY+frame.shift[1])*frame.scale]}
  function lateBossSocketGlide(e,frame,index,blend){if(!blend||!(blend.mix>0))return null;const a=lateBossSocketPixel(frame,frame.pointAt(index)),b=lateBossSocketPixel(blend.frame,blend.frame.pointAt(index));return[(b[0]-a[0])*blend.mix,(b[1]-a[1])*blend.mix]}
  function epicNodeOffset(e,node){return lateBossSocketOffset(e,node)}
  function lateBossSocketRadii(frame,index){
    if(frame.type===5)return index===2?[26,18]:index>=3?[18,9]:[8,7];
    if(frame.type===6)return index===0?[20,20]:[16,12];
    if(frame.type===8)return index===3?[23,23]:index<3?[15,9]:[12,11];
    if(frame.type===9)return index===0?[22,22]:index<3?[15,10]:[10,9];
    return gravebellWeakRadii[frame.phase][index]||[10,9]
  }
  // The next authored pose of a 32-state boss, only while its blend window is open.
  function lateBossPoseBlend(e){
    const type=e.epic?(e.epicId===0?9:8):e.type,animation=e.epic?epicAnimationState(e):type===5?voidLeviathanAnimationState(e):type===6?prismWardenAnimationState(e):type===7?gravebellAnimationState(e):type===8?solarHydraAnimationState(e):omegaHeartAnimationState(e);
    if(type===5&&!animation.active)return null;
    const position=animation.position,mix=poseBlendMix(position-Math.floor(position),.095);if(!(mix>0))return null;
    const next=boss32AnimationFromPosition(Math.floor(position)+1),frame=lateBossMaterialFrame(e,undefined,next);
    return frame.source?.ready?{mix,frame}:null
  }
  function renderIntegratedLateBoss(e,size,hit,filter='none'){
    const frame=lateBossMaterialFrame(e,size),asset=frame.source;if(!asset?.ready)return false;
    const motion=bossSpriteMotion(e),sx=(frame.frame%4)*frame.cellW,sy=Math.floor(frame.frame/4)*frame.cellH,bounds=frame.sourceBounds,sourceRect=[sx+bounds[0],sy+bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]],targetRect=[(bounds[0]-frame.cellW/2)*frame.factorX*frame.scale-frame.recoil,(bounds[1]-frame.cellH/2)*frame.factorY*frame.scale,(bounds[2]-bounds[0])*frame.factorX*frame.scale,(bounds[3]-bounds[1])*frame.factorY*frame.scale];
    ctx.save();ctx.scale(motion.x,motion.y);ctx.translate(frame.shift[0]*frame.scale,frame.shift[1]*frame.scale);ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.filter=filter;
    const blend=lateBossPoseBlend(e),baseAlpha=ctx.globalAlpha;
    if(blend){ctx.globalAlpha=baseAlpha*poseBlendFade(blend.mix);ctx.drawImage(asset,...sourceRect,...targetRect);ctx.globalAlpha=baseAlpha*blend.mix;
      const n=blend.frame,nx=(n.frame%4)*n.cellW,ny=Math.floor(n.frame/4)*n.cellH,nb=n.sourceBounds;
      ctx.save();ctx.translate((n.shift[0]-frame.shift[0])*frame.scale,(n.shift[1]-frame.shift[1])*frame.scale);
      ctx.drawImage(n.source,nx+nb[0],ny+nb[1],nb[2]-nb[0],nb[3]-nb[1],(nb[0]-n.cellW/2)*n.factorX*n.scale-n.recoil,(nb[1]-n.cellH/2)*n.factorY*n.scale,(nb[2]-nb[0])*n.factorX*n.scale,(nb[3]-nb[1])*n.factorY*n.scale);ctx.restore();ctx.globalAlpha=baseAlpha}
    else ctx.drawImage(asset,...sourceRect,...targetRect);
    ctx.filter='none';
    const previousReadbacks=nativePaletteReadbackScope;
    try{
    nativePaletteReadbackScope=prefetchLateBossMaterialReadbacks(e,frame,sx,sy);
    const nodes=activeWeakNodes(e);for(let index=0;index<nodes.length;index++){
      const node=nodes[index];if(nativeSocketRemoved(e,node))continue;
      const point=frame.pointAt(index),glide=WEAK_POINT_GLIDE?lateBossSocketGlide(e,frame,index,blend):null,radius=lateBossSocketRadii(frame,index),rx=radius[0]/frame.factorX,ry=radius[1]/frame.factorY,cue=nodeMaterialCue(e,node,index),localHit=Number.isFinite(node.hitTime)?clamp(1-(e.clock-node.hitTime)/.14,0,1):0;
      drawMaterialSocketSample(asset,{x:sx+point[0]-rx,y:sy+point[1]-ry,w:rx*2,h:ry*2},{x:(point[0]-frame.cellW/2)*frame.factorX*frame.scale-frame.recoil+(glide?glide[0]:0),y:(point[1]-frame.cellH/2)*frame.factorY*frame.scale+(glide?glide[1]:0),w:radius[0]*2*frame.scale,h:radius[1]*2*frame.scale},{...cue,health:node.hp/node.max,destroyed:node.destroyed,hit:localHit,filter,surface:miniSurfaceState(e,node),miniType:10+frame.type,miniIndex:index, hue:frame.type===5?120:frame.type===6?188:frame.type===7?270:frame.type===8?25:345,hueSpread:frame.type===6?22:45,seed:index+frame.type})
    }
    }finally{nativePaletteReadbackScope=previousReadbacks}
    if(hit>0){ctx.save();ctx.globalAlpha*=Math.min(.34,hit*3);ctx.filter=filter==='none'?'brightness(1.8) saturate(.75)':filter+' brightness(1.65)';ctx.drawImage(asset,...sourceRect,...targetRect);ctx.restore()}
    ctx.restore();return true
  }
  function drawVoidLeviathanSprite(b,size,hit){return renderIntegratedLateBoss(b,size,hit)}
  function drawPrismWardenSprite(b,size,hit){return renderIntegratedLateBoss(b,size,hit)}
  function drawGravebellSprite(b,size,hit){return renderIntegratedLateBoss(b,size,hit)}
  function drawGravebellWeakPoints(e){/* Material state is composited inside the animated body. */}
  function drawSolarHydraSprite(b,size,hit){return renderIntegratedLateBoss(b,size,hit)}
  function drawSolarHydraWeakPoints(e){/* Material state is composited inside the animated body. */}
  function drawOmegaHeartSprite(b,size,hit){return renderIntegratedLateBoss(b,size,hit)}
  function drawOmegaHeartWeakPoints(e){/* Material state is composited inside the animated body. */}
  function drawPrismWardenWeakPoints(e){/* Material state is composited inside the animated body. */}
  function drawIronBloomWeakPoints(e){/* Native socket material is composited with its animated body. */}

  function drawTwinMawWeakPoints(e){/* Native socket material is composited with its animated body. */}

  function drawHelixWeakPoints(e){/* Native socket material is composited with its animated body. */}

  function drawRiftWeakPoints(e){/* Native socket material is composited with its animated body. */}

  function drawVoidLeviathanWeakPoints(e){/* Material state is composited inside the animated body. */}
  function epicAnimationState(e){return boss32AnimationState(e,3.35+e.phase*.14)}
  function drawEpicBossSprite(b,size,hit){const filter=b.epicId===0?'hue-rotate(24deg) saturate(1.4) contrast(1.08)':'hue-rotate(76deg) saturate(1.45) contrast(1.08)',drawn=renderIntegratedLateBoss(b,size,hit,filter);if(drawn&&b.epicId===0&&embassyArt&&storyLevel?.art===embassyArt){ctx.save();ctx.translate(embassyPack.CHAIR[0]*size/292,embassyPack.CHAIR[1]*size/292);embassyArt.seated(ctx,76*size/292,1,b.clock,settings.reducedMotion);ctx.restore()}return drawn}
  function drawEpicAtmosphere(){if(!boss?.epic||boss.phase<2)return;const color=boss.epicId===0?'#d33cff':'#5dff47';ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.09+boss.phase*.018;const fog=ctx.createRadialGradient(W*.55+Math.sin(t*.18)*80,H*.5,20,W*.55,H*.5,W*.72);fog.addColorStop(0,color);fog.addColorStop(.48,color+'55');fog.addColorStop(1,'#00000000');ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);ctx.globalAlpha=.05;ctx.fillStyle=color;for(let i=0;i<7;i++){const x=(i*187+t*(9+i*1.5))%(W+240)-120,y=80+(i*97)%Math.max(100,H-160);ctx.beginPath();ctx.ellipse(x,y,150+i*9,28+i*2,Math.sin(i)*.25,0,Math.PI*2);ctx.fill()}ctx.restore()}
  function drawEpicHeavy(h){
    if(embassyArt&&storyLevel?.art===embassyArt){embassyArt.puppet(ctx,h,{calm:settings.reducedMotion,now:t});return}
    const active=h.active&&!h.dead,charging=active&&h.cool<.2,filter=(h.color==='#78ff56'?'hue-rotate(155deg) saturate(1.08)':'hue-rotate(-18deg)')+(h.hitFlash>0?' brightness(1.45)':'');
    ctx.save();ctx.translate(h.x,h.y);ctx.globalAlpha=h.dead?.1:active?1:.28;ctx.shadowColor=h.color;ctx.shadowBlur=active?5:0;
    // Ritual sentinels use the same authored organic machinery as the fleet.
    // The firing pose winds up at the real fan-release beat; idle mounts stay still.
    if(!atlasCell(charging?1:0,3,0,0,78,78,1,filter)){
      ctx.fillStyle='#121c28';ctx.strokeStyle=h.color;ctx.lineWidth=1.3;poly(0,0,25,6,Math.PI/6);ctx.fill();ctx.stroke()
    }
    ctx.shadowBlur=0;
    if(active){
      ctx.globalAlpha=1;ctx.fillStyle='#06101beb';ctx.fillRect(-30,40,60,5);ctx.fillStyle=h.color;ctx.fillRect(-29,41,58*clamp(h.hp/h.max,0,1),3);
      ctx.strokeStyle=h.color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-9,-38);ctx.lineTo(0,-32);ctx.lineTo(9,-38);ctx.stroke()
    }
    ctx.restore()
  }
  function drawEpicWeakPoints(e){/* Frame-registered source materials replace floating energy glyphs. */}

  function drawMiniBossFireFlash(e){
    if(!e.muzzleFlares?.length)return;ctx.save();applyEnemyPose(e,true);ctx.globalCompositeOperation='screen';
    for(const flare of e.muzzleFlares){if(flare.side&&e.weakNodes?.[flare.side<0?0:2]?.destroyed)continue;const port=Number.isFinite(flare.side)?miniBossMuzzle(e,flare.side):flare;ctx.save();ctx.translate(port.dx,port.dy);const pulse=clamp(flare.time/.1,0,1);ctx.globalAlpha=pulse*.85;ctx.shadowBlur=5;ctx.shadowColor=e.def.color;ctx.fillStyle=e.def.color;ctx.fillRect(-4-pulse*3,-1.2,6+pulse*3,2.4);ctx.fillStyle='#f4ffff';ctx.shadowBlur=0;ctx.fillRect(-2,-.65,3,1.3);ctx.restore()}
    ctx.restore()
  }
  function paintMiniBossNativeBody(e,frameOverride){
    const asset=miniBossSpriteFor(e.type),frame=frameOverride===undefined?miniBossFrame(e):((Math.trunc(frameOverride)%16)+16)%16,sw=(asset.naturalWidth||asset.width)/4,sh=(asset.naturalHeight||asset.height)/4;
    if(!asset.ready||!sw||!sh)return false;
    const motion=bossSpriteMotion(e),width=e.def.w,height=e.def.h,hit=e.hitFlash||0;
    ctx.save();ctx.scale(motion.x,motion.y);ctx.imageSmoothingEnabled=false;
    if(e.type===8){ctx.beginPath();ctx.rect(-width/2,-height/2+height*18/256,width,height*238/256);ctx.clip()}
    ctx.globalCompositeOperation=asset.hasAlpha?'source-over':'screen';
    const blend=frameOverride===undefined?miniBossBlend(e):null;
    if(blend?.mix>0){
      const baseAlpha=ctx.globalAlpha,here=miniBossFrameRegistrationAt(e,frame),there=miniBossFrameRegistrationAt(e,blend.next);
      ctx.globalAlpha=baseAlpha*poseBlendFade(blend.mix);ctx.drawImage(asset,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-width/2,-height/2,width,height);
      ctx.globalAlpha=baseAlpha*blend.mix;ctx.translate(there.dx-here.dx,there.dy-here.dy);ctx.drawImage(asset,blend.next%4*sw,Math.floor(blend.next/4)*sh,sw,sh,-width/2,-height/2,width,height);ctx.translate(here.dx-there.dx,here.dy-there.dy);ctx.globalAlpha=baseAlpha
    }else ctx.drawImage(asset,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-width/2,-height/2,width,height);
    if(hit>0){ctx.save();ctx.globalAlpha*=Math.min(.24,hit*2);ctx.filter='brightness(1.7) saturate(.85)';ctx.drawImage(asset,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-width/2,-height/2,width,height);ctx.restore()}
    if(blend?.mix>0){
      // Use the same two source cells and registration as the hull during a crossfade.
      const here=miniBossFrameRegistrationAt(e,frame),there=miniBossFrameRegistrationAt(e,blend.next),base=ctx.globalAlpha;
      ctx.globalAlpha=base*(1-blend.mix);paintMiniBossWeakPoints(e,frame);
      ctx.translate(there.dx-here.dx,there.dy-here.dy);ctx.globalAlpha=base*blend.mix;
      paintMiniBossWeakPoints(e,blend.next)
    }else paintMiniBossWeakPoints(e,frame);
    ctx.restore();return true
  }
  function paintMiniBossWeakPoints(e,frameOverride){
    const nodes=activeWeakNodes(e),asset=miniBossSpriteFor(e.type),frame=frameOverride===undefined?miniBossFrame(e):((Math.trunc(frameOverride)%16)+16)%16,col=frame%4,row=Math.floor(frame/4),sw=(asset.naturalWidth||asset.width)/4,sh=(asset.naturalHeight||asset.height)/4;
    if(!asset.ready||!sw||!sh)return;
    for(const node of nodes){
      if(nativeSocketRemoved(e,node))continue;
      const index=node.miniIndex??0,point=miniBossCoreTracks[e.type]?.[frame]?.[index],offset=point?{dx:point[0],dy:point[1]}:miniBossNodeOffset(e,node),[rx,ry]=miniBossCoreProfiles[e.type]?.[index]||[12,12];
      const sourceRect={x:col*sw+(offset.dx/e.def.w+.5)*sw-rx*sw/e.def.w,y:row*sh+(offset.dy/e.def.h+.5)*sh-ry*sh/e.def.h,w:rx*2*sw/e.def.w,h:ry*2*sh/e.def.h};
      const cue=nodeMaterialCue(e,node,index),localHit=Number.isFinite(node.hitTime)?clamp(1-(e.clock-node.hitTime)/.14,0,1):0;
      drawMaterialSocketSample(asset,sourceRect,{x:offset.dx,y:offset.dy,w:rx*2,h:ry*2},{frameBounds:{x:col*sw,y:row*sh,w:sw,h:sh},...cue,health:node.hp/node.max,destroyed:node.destroyed,hit:localHit,surface:miniSurfaceState(e,node),miniType:e.type,miniIndex:index,hue:miniBossMaterialHues[e.type]?.[index],hueSpread:42,lowLight:true,seed:index+e.type*3})
    }
  }
  const armorLight=['#44d6ff','#ff9126','#ff254e','#bd74ff','#46f4a4','#ff5e24',
    '#35c5ff','#ff4aae','#b76aff','#76ff69','#9982ff','#48ffd2'];
  const armorMini=[[0,8,0],[11,1,11],[4,9,4],[3,8,3],[11,4,11],
    [2,9,2],[8,3,8],[5,1,5],[3,10,3],[7,0,7]];
  const armorMain=[2,8,6,1,5,4,6,3,5,7];
  function armorType(e,i){
    if(e.kind==='mini')return armorMini[e.type][i]??0;
    return e.epic?(e.epicId===0?3:9):armorMain[e.type]
  }
  // Reuse two small local surfaces, independent of viewport dimensions. The
  // second is a silhouette difference so its bevel follows severed edges too.
  const armorLayers=new Map();
  function armorLayer(mini){
    const span=mini?244:408,density=touchAPI?.light?1:canvas.width>W?2:1;
    const key=mini?1:0,prior=armorLayers.get(key);
    if(prior?.density===density)return prior;
    const surface=()=>{
      const c=document.createElement('canvas');c.width=c.height=span*density;
      return c.getContext('2d')
    };
    const layer={span,density,hull:surface(),rim:surface()};
    armorLayers.set(key,layer);return layer
  }
  function lightArmor(e,paint){
    if(!(ctx.canvas?.width>0)||artInspection||nativeSpritePartCapture||settings.clearCombat)return paint();
    const mini=e.kind==='mini',out=ctx,{span,density,hull:c,rim}=armorLayer(mini);
    if(!c||!rim)return paint();
    const half=span*.5,px=span*density,r=mini?94:nativeBossRenderSize(e)*.48;
    c.save();
    try{
      c.clearRect(0,0,px,px);
      c.setTransform(density,0,0,density,px/2,px/2);
      ctx=c;
      if(paint()===false)return false;
      // The light moves with the turn, without spinning the armor or its hit area.
      const calm=settings.reducedMotion,tilt=calm?0:clamp(bossVisualAngle(e)*2,-.6,.6);
      const key=c.createLinearGradient(-r*.65,-r*(.78+tilt),r*.78,r*(.76-tilt));
      const hot=!mini&&e.phase>1;
      key.addColorStop(0,'#a8d9ff3e');key.addColorStop(.29,'#9aceff0f');
      key.addColorStop(.48,'#09132600');key.addColorStop(.78,'#02041444');
      key.addColorStop(1,armorLight[armorType(e,1)]+(hot?'42':'26'));
      c.globalCompositeOperation='source-atop';c.fillStyle=key;c.fillRect(-half,-half,span,span);
      rim.save();
      try{
        rim.clearRect(0,0,px,px);rim.drawImage(c.canvas,0,0);
        rim.globalCompositeOperation='destination-out';
        rim.drawImage(c.canvas,density*(1.35+tilt),density*(1.38-tilt));
        rim.globalCompositeOperation='source-in';
        rim.fillStyle=hot?'#ffd4b47a':'#c1efff73';rim.fillRect(0,0,px,px)
      }finally{rim.restore()}
      c.drawImage(rim.canvas,-half,-half,span,span);
      out.drawImage(c.canvas,-half,-half,span,span);
      return true
    }finally{ctx=out;c.restore()}
  }
// The game owns vulnerability. Shutter travel never opens or extends a damage window.
const signalShutters=(()=>{
  const tracking=new WeakMap();
  const sat=n=>Math.max(0,Math.min(1,n)),ease=t=>t*t*(3-2*t);
  function read(e,n,local,open,calm){
    const prior=tracking.get(n),tm=e.clock||0;
    const pre=e.kind==='mini'?.52:e.type===0&&!e.epic?(e.phase===1?.55:.42):0;
    const timed=e.weakTelegraph>0?sat(1-e.weakTelegraph/(pre||.42)):
      !pre&&!e.weakOpen&&Number.isFinite(e.weakTimer)&&e.weakTimer>0?sat(1-e.weakTimer/.29):0;
    const tell=Math.max(timed,local.state==='opening'?sat(local.telegraph):0);
    const valid=prior&&prior.phase===e.phase&&prior.owner===e&&tm>=prior.tm&&tm-prior.tm<.25;
    let part=0;
    if(open){
      const at=valid&&prior.open?prior.at:tm;
      part=calm?1:.68+.32*ease(sat((tm-at)/.083));
      tracking.set(n,{owner:e,phase:e.phase,tm,at,open,part});
    }else{
      part=calm?0:.62*ease(tell);
      if(valid&&!calm&&prior.part>part)part=Math.max(part,prior.part-(tm-prior.tm)*7.5);
      tracking.set(n,{owner:e,phase:e.phase,tm,open,part});
    }
    return {step:Math.round(part*14),frame:Math.round(part*15),live:open,warn:!open&&tell>0,stress:local.stress>.48}
  }
  return {read}
})();
  function drawMiniBossWeakPoints(e){ctx.save();applyEnemyPose(e,true);paintMiniBossWeakPoints(e);ctx.restore()}
  function drawWeakPoints(e){
    const isBoss=e.kind==='boss';if(!isBoss){drawMiniBossWeakPoints(e);return}
    const nodes=activeWeakNodes(e),asset=bossWeakpointSprites[e.type],hit=e.hitFlash||0,motion=bossSpriteMotion(e);
    if(isBoss&&e.epic){drawEpicWeakPoints(e);return}
    if(isBoss&&e.type===0)return;
    if(isBoss&&e.type===1){drawTwinMawWeakPoints(e);return}
    if(isBoss&&e.type===2){drawHelixWeakPoints(e);return}
    if(isBoss&&e.type===3){drawRiftWeakPoints(e);return}
    if(isBoss&&e.type===4){drawIronBloomWeakPoints(e);return}
    if(isBoss&&e.type===5){drawVoidLeviathanWeakPoints(e);return}
    if(isBoss&&e.type===6){drawPrismWardenWeakPoints(e);return}
    if(isBoss&&e.type===7){drawGravebellWeakPoints(e);return}
    if(isBoss&&e.type===8){drawSolarHydraWeakPoints(e);return}
    if(isBoss&&e.type===9){drawOmegaHeartWeakPoints(e);return}
    ctx.save();ctx.translate(e.x+Math.sin(t*(isBoss?165:150))*hit*(isBoss?52:42),e.y);ctx.rotate(bossVisualAngle(e));ctx.scale((1+hit*(isBoss?.62:.7))*motion.x,(1-hit*(isBoss?.24:.28))*motion.y);
    for(const node of nodes){
      if(!node.destroyed&&!nodeIsExposed(e,node))continue;
      const health=clamp(node.hp/node.max,0,1),state=node.destroyed?3:health<.5?2:1,tilt=clamp(node.dy/135,-.32,.32),pulse=node.destroyed?1:1+Math.sin(t*25)*.035;
      const seamColor=isBoss?(e.phase===1?e.def.c1:e.def.c2):'#ffd166',drawW=node.destroyed?(isBoss?16:13):(isBoss?11:9),drawH=node.destroyed?(isBoss?25:20):(isBoss?23:18),cropX=node.destroyed?.21:.115,cropY=node.destroyed?.5:.42;
      ctx.save();ctx.translate(node.dx,node.dy);ctx.rotate(tilt);ctx.scale(pulse,pulse);
      ctx.shadowBlur=node.destroyed?4:13;ctx.shadowColor=seamColor;
      const rendered=sheetCellCrop(asset,state%2,Math.floor(state/2),2,2,0,0,drawW,drawH,cropX,cropY,1,node.destroyed?'brightness(.72) contrast(1.35) saturate(1.25)':'brightness(1.3) contrast(1.35) saturate(1.65)');
      if(!rendered){ctx.strokeStyle=node.destroyed?'#252b35':seamColor;ctx.lineWidth=node.destroyed?3:2;ctx.beginPath();ctx.moveTo(0,-drawH*.42);ctx.lineTo(0,drawH*.42);ctx.stroke();if(!node.destroyed){ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(0,0,1.7,0,7);ctx.fill()}}
      ctx.restore()
    }
    ctx.restore()
  }
  // Capture only the surviving material once. Three complementary fracture
  // paths share that pose, so the last hit cannot restore a missing limb.
  function breakRemainingHull(e){
    if(trainingSession||e.hidden)return;
    const pose=enemyRenderPose(e),mini=e.kind==='mini',carry=fragmentCarry(e);
    const half=mini?130:Math.min(244,Math.ceil(nativeBossRenderSize(e)*.68));
    const extent=half*nativeFractureDensity,origin=nativeFractureBuffer.width/2-extent;
    const ready=captureNativeFractureBody(e,()=>withModularSpritePaint(e,()=>paintNativeFractureBody(e)));
    if(!ready)return;
    const sheet=document.createElement('canvas');sheet.width=sheet.height=2*extent;
    sheet.getContext('2d').drawImage(nativeFractureBuffer,origin,origin,2*extent,2*extent,0,0,2*extent,2*extent);
    const spin=.38+e.type*.23,third=Math.PI*2/3;
    const cuts=Array.from({length:3},(_,i)=>{
      const a=spin+third*i,c=Math.cos(a),s=Math.sin(a);
      return [[0,0],[.14,.046],[.25,-.04],[.39,-.01],[.54,-.1],[.8,.045],[2.85,0]].map(([x,y])=>[half*(x*c-y*s),half*(x*s+y*c)])
    });
    for(let i=0;i<3;i++){
      const axis=spin+third*(i+.5),nx=Math.cos(axis),ny=Math.sin(axis);
      const speed=(mini?78:106)*(1-.105*i),life=(mini?.61:.82)+i*.055;
      const path=cuts[i].concat(cuts[(i+1)%3].slice().reverse());
      bossFragments.push({wreck:{sheet,half,path,scaleX:pose.scaleX,scaleY:pose.scaleY},x:pose.x,y:pose.y,rot:pose.angle,
        vx:carry.x*.62+nx*speed-14,vy:carry.y*.62+ny*speed,vr:[.48,-.86,.68][i],life,max:life,smoke:0});
      ruptureSparks(pose.x+nx*half*.18,pose.y+ny*half*.18,nx,ny,carry,mini?.68:1)
    }
    // The explosion is cosmetic and never enters the collision lists.
    const size=mini?45:74;
    for(let i=0;i<4;i++){
      const a=spin+i*third,r=i===3?0:size*.54,delay=i*.053,life=.45+delay;
      addParticle({flare:true,x:pose.x+Math.cos(a)*r,y:pose.y+Math.sin(a)*r,vx:carry.x*.38,vy:carry.y*.38,
        s:i===3?size*1.55:size,life,max:life,delay})
    }
  }
  function drawHullFlare(p){
    const age=p.max-p.life-p.delay;
    if(age<0)return;
    const u=clamp(age/.45,0,1),r=p.s*(.22+.9*Math.sin(Math.sqrt(u)*Math.PI*.62));
    ctx.save();ctx.globalAlpha=(1-u)*(settings.reducedMotion||settings.clearCombat?.35:.95);ctx.globalCompositeOperation='lighter';
    ctx.drawImage(hotSeam,p.x-r,p.y-r,r*2,r*2);ctx.restore()
  }
  function drawBossFragment(f){
    const age=f.max-f.life,assembly=f.fall>0;
    const fade=assembly?clamp(f.life/(f.max*.72),0,1):clamp(f.life/f.max,0,1);
    ctx.save();ctx.translate(f.x+(f.cx||0),f.y+(f.cy||0));ctx.rotate(f.rot||0);
    const visible=settings.reducedMotion?clamp(1-age/.48,0,1):settings.clearCombat?clamp(1-age/1.1,0,1):1;
    ctx.globalAlpha=fade*fade*(3-2*fade)*visible;ctx.globalCompositeOperation='source-over';
    if(assembly){
      ctx.scale(fragmentWidth(f),1);ctx.translate(-f.pivotX,-f.pivotY);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      if(f.nativeChunk){
        const {canvas,w,h}=f.nativeChunk;ctx.drawImage(canvas,-w/2,-h/2,w,h)
      }else if(f.asset?.ready){
        const sw=(f.asset.naturalWidth||f.asset.width)/2,sh=(f.asset.naturalHeight||f.asset.height)/2;
        ctx.drawImage(f.asset,f.frame%2*sw,Math.floor(f.frame/2)*sh,sw,sh,-f.width/2,-f.height/2,f.width,f.height)
      }
      drawBreakHeat(f.pivotX+f.seamX,f.pivotY+f.seamY,age,16)
    }else if(f.wreck){
      const {sheet,half,path,scaleX,scaleY}=f.wreck;
      ctx.scale(scaleX,scaleY);ctx.beginPath();ctx.moveTo(0,0);
      for(const [x,y] of path)ctx.lineTo(x,y);
      ctx.closePath();ctx.clip();ctx.drawImage(sheet,-half,-half,half*2,half*2)
    }else{
      const width=f.w||12,height=f.h||7;
      ctx.fillStyle=f.color||'#8a5362';ctx.beginPath();ctx.moveTo(-width*.62,-height*.22);
      ctx.lineTo(width*.55,-height*.5);ctx.lineTo(width*.35,height*.52);ctx.closePath();ctx.fill()
    }
    ctx.restore()
  }
  function drawScrap(d){
    if(d.pose){drawFieldFragment(d);return}
    // Small facets take light on a single edge. No glowing projectile outlines.
    const life=clamp(d.life/d.max,0,1),k=d.size,offset=(d.shape%5)*.12;
    ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.rot);
    ctx.globalAlpha=Math.min(1,life*2.3)*(settings.clearCombat?.48:.88);
    ctx.fillStyle='#191e2b';ctx.beginPath();ctx.moveTo(-k,-k*.2);ctx.lineTo(-k*.4,-k*.59);
    ctx.lineTo(k*(.67+offset),-k*.26);ctx.lineTo(k*.37,k*.52);ctx.lineTo(-k*.68,k*.28);ctx.closePath();ctx.fill();
    ctx.fillStyle=life>.75?d.color:'#728093';ctx.beginPath();ctx.moveTo(-k,-k*.2);ctx.lineTo(-k*.4,-k*.59);
    ctx.lineTo(k*(.67+offset),-k*.26);ctx.lineTo(-k*.26,k*.06);ctx.closePath();ctx.fill();
    ctx.strokeStyle=life>.8?'#ffdeb0':'#a8b6c7';ctx.lineWidth=.75;
    ctx.beginPath();ctx.moveTo(-k*.4,-k*.59);ctx.lineTo(k*(.67+offset),-k*.26);ctx.stroke();ctx.restore()
  }
  function drawCollisionGuide(){
    if(!player||player.hp<=0||(!player.focus&&!settings.collisionGuide))return;
    ctx.save();ctx.translate(player.x,player.y);ctx.lineWidth=1;ctx.strokeStyle='#e3fcff';ctx.shadowBlur=5;ctx.shadowColor='#071422';
    ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#ffffff';ctx.strokeStyle='#071422';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,2.4,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()
  }
  function drawPlayerShot(b){
    const color=b.forceColor||(b.missile?'#ffad62':b.critical?'#ffe49b':b.charge?'#86edff':'#65e8fa');
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));ctx.shadowColor=color;ctx.shadowBlur=b.charge?12:5;
    if(b.missile){
      const plume=ctx.createLinearGradient(-24,0,-4,0);plume.addColorStop(0,'#ff781800');plume.addColorStop(1,'#ffb469');ctx.fillStyle=plume;ctx.beginPath();ctx.moveTo(-25,0);ctx.lineTo(-5,-2.5);ctx.lineTo(-5,2.5);ctx.closePath();ctx.fill();
      ctx.fillStyle='#dcecf1';ctx.strokeStyle='#14212f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(1,-3);ctx.lineTo(-7,-3);ctx.lineTo(-5,0);ctx.lineTo(-7,3);ctx.lineTo(1,3);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#ffbd75';ctx.fillRect(-6,-1,4,2)
    }else if(b.charge){
      const r=b.r,trail=ctx.createLinearGradient(-r*4,0,r,0);trail.addColorStop(0,'#58dfff00');trail.addColorStop(.65,'#69dcff77');trail.addColorStop(1,'#ddffff');ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(-r*4,0);ctx.quadraticCurveTo(-r,-r*.55,r*.9,0);ctx.quadraticCurveTo(-r,r*.55,-r*4,0);ctx.fill();
      ctx.fillStyle='#285f7e';ctx.beginPath();ctx.ellipse(0,0,r*1.3,r*.78,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(r*.18,0,r*1.1,r*.62,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=4;ctx.fillStyle='#f4ffff';ctx.beginPath();ctx.ellipse(r*.35,0,r*.75,r*.27,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#c7fcff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-r*1.3,-r*.58);ctx.lineTo(-r*.35,-r*.58);ctx.moveTo(-r*1.8,r*.58);ctx.lineTo(-r*.6,r*.58);ctx.stroke()
    }else if(b.pod&&(b.forceKind==='red'||b.forceColor===forceColors.red)){
      // Narrow lance: concentrated fire reads differently from banked shards.
      const length=10+b.r;ctx.fillStyle=color;ctx.strokeStyle='#07121d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(length,0);ctx.lineTo(2,-b.r*.55);ctx.lineTo(-length*.85,-b.r*.32);ctx.lineTo(-length*.65,b.r*.32);ctx.lineTo(2,b.r*.55);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#fff1ef';ctx.fillRect(-length*.3,-.7,length*.85,1.4)
    }else if(b.pod&&(b.forceKind==='blue'||b.forceColor===forceColors.blue)){
      ctx.fillStyle='#183c70';ctx.strokeStyle='#07121d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(-7,-4);ctx.lineTo(-3,0);ctx.lineTo(-7,4);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,-3.2);ctx.lineTo(9,0);ctx.lineTo(-6,3.2);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#e8f8ff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-1,0);ctx.lineTo(7,0);ctx.stroke()
    }else if(b.pod&&b.waveRay){
      ctx.strokeStyle='#07121d';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-14,-2);ctx.quadraticCurveTo(-5,4,9,0);ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#fff9d5';ctx.beginPath();ctx.ellipse(6,0,4.5,1.4,0,0,Math.PI*2);ctx.fill()
    }else{
      ctx.fillStyle=color;ctx.strokeStyle='#07121d';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,b.r*(b.waveRay?2.5:2),b.r*.72,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#efffff';ctx.fillRect(0,-Math.max(.6,b.r*.17),b.r*1.4,Math.max(1,b.r*.34))
    }
    ctx.restore()
  }
  function drawGravebellWarning(b){
    // Staggered drops each get the same amount of visible warning.
    if(b.warn>b.warnMax)return;
    const progress=1-b.warn/b.warnMax;
    // The HUD shades the top of the flight area. Keep the arrows below its bars.
    ctx.save();ctx.translate(b.x,58);
    const band=ctx.createLinearGradient(0,0,0,112);
    band.addColorStop(0,'#ff367ab0');band.addColorStop(1,'#ff367a00');
    ctx.fillStyle=band;ctx.fillRect(-b.r,0,b.r*2,112);
    ctx.fillStyle='#fff4ee';ctx.fillRect(-1,0,2,36*progress);
    ctx.translate(0,29+(settings.reducedMotion?7:progress*14));
    for(let i=0;i<2;i++){
      ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(0,7);ctx.lineTo(8,0);
      ctx.lineWidth=6;ctx.strokeStyle='#190718';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle=i?'#ff649d':'#fff5ec';ctx.stroke();ctx.translate(0,10)
    }
    ctx.restore()
  }
  function drawHostileShot(b){
    if(b.dead)return;
    if(b.warn>0){if(b.graveRain)drawGravebellWarning(b);return}
    if(b.graveRain||b.scarabShot){
      ctx.save();ctx.translate(b.x,b.y);ctx.fillStyle='#ff558dcc';
      if(b.scarabShot)ctx.rotate(Math.atan2(b.vy,b.vx)-Math.PI/2);
      ctx.beginPath();ctx.moveTo(1-b.r,-2);ctx.lineTo(0,b.scarabShot?-30:-22);ctx.lineTo(b.r-1,-2);ctx.fill();ctx.restore()
    }
    if(b.jackalShot){
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
      ctx.fillStyle='#ff4a9e';ctx.strokeStyle='#190d20';ctx.lineWidth=2.5;ctx.beginPath();
      if(b.jackalShot==='hook'){
        ctx.scale(1,b.side);ctx.moveTo(5,-1);ctx.quadraticCurveTo(2,8,-10,5);
        ctx.quadraticCurveTo(-3,3,-2,-2);ctx.quadraticCurveTo(2,-6,5,-1)
      }else{
        ctx.moveTo(6,0);ctx.lineTo(0,4);ctx.lineTo(-12,2);ctx.lineTo(-6,0);ctx.lineTo(-12,-2);ctx.lineTo(0,-4)
      }
      ctx.closePath();ctx.stroke();ctx.fill();ctx.fillStyle='#fff1f8';ctx.fillRect(0,-1,4,2);ctx.restore();return
    }
    if(b.piercing){
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));ctx.fillStyle='#251408';ctx.strokeStyle='#080b14';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-5,-5);ctx.lineTo(-11,0);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#ffbd4a';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff3b6';ctx.fillRect(-7,-1.4,15,2.8);ctx.restore();return
    }
    ctx.save();ctx.fillStyle=settings.clearCombat?'#ff7b96':'#ff4f88';ctx.strokeStyle='#080b14';ctx.lineWidth=4;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#ff8eaf';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#ffe2ed';ctx.beginPath();ctx.arc(b.x,b.y,Math.max(1,b.r*.35),0,Math.PI*2);ctx.fill();ctx.restore()
  }
  function drawEmitterCharge(x,y,progress,color='#ffd166'){
    const charge=clamp(progress,0,1),width=6+charge*8,height=3+charge*2;
    ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='screen';ctx.globalAlpha=settings.reducedMotion?.88:.58+charge*.36;
    ctx.shadowColor=color;ctx.shadowBlur=6+charge*10;ctx.fillStyle=color;ctx.fillRect(-width/2,-height/2,width,height);
    ctx.shadowBlur=0;ctx.fillStyle='#fff8df';ctx.fillRect(-2,-1,4,2);ctx.restore()
  }
  function drawBossLaser(b){
    if(!b.laser)return;
    if(b.laser.t>=.72){drawEmitterCharge(b.x-14,b.y,1-(b.laser.t-.72)/.93,'#ff3d81');return}
    ctx.save();ctx.globalAlpha=.9;ctx.strokeStyle='#ffffff';ctx.shadowBlur=30;ctx.shadowColor='#ff3d81';ctx.lineWidth=22;
    ctx.beginPath();ctx.moveTo(0,b.laser.y);ctx.lineTo(b.x,b.laser.y);ctx.stroke();ctx.strokeStyle='#ff3d81';ctx.lineWidth=8;ctx.stroke();ctx.restore()
  }
  function drawHostileWarning(b){
    if(b.dead||!(b.warn>0)||b.wall||b.graveRain)return;
    const progress=1-b.warn/(b.warnMax||.65),alpha=settings.reducedMotion?.85:.65+progress*.3;
    if(b.localEmitter||b.owner?.kind==='boss'||b.owner?.kind==='mini'){drawEmitterCharge(b.x,b.y,progress);return}
    ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#1b100b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.targetX,b.targetY);ctx.stroke();
    ctx.strokeStyle='#ffe19a';ctx.lineWidth=1.8;ctx.setLineDash([8,7]);ctx.stroke();ctx.setLineDash([]);
    ctx.translate(b.targetX,b.targetY);ctx.strokeStyle='#ffda7a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-24,-12);ctx.lineTo(-24,-21);ctx.lineTo(-13,-21);ctx.moveTo(13,-21);ctx.lineTo(24,-21);ctx.lineTo(24,-12);ctx.moveTo(24,12);ctx.lineTo(24,21);ctx.lineTo(13,21);ctx.moveTo(-13,21);ctx.lineTo(-24,21);ctx.lineTo(-24,12);ctx.stroke();ctx.restore()
  }
  function drawWallWarnings(){
    const walls=enemyShots.filter(b=>!b.dead&&b.wall&&b.warn>0),seen=new Set();
    for(const b of walls){const key=`${b.gapY}:${b.warn}`;if(seen.has(key))continue;seen.add(key);
      ctx.save();ctx.fillStyle='#ffb63b18';ctx.fillRect(W-26,30,26,Math.max(0,b.gapY-b.gapHalf-30));ctx.fillRect(W-26,b.gapY+b.gapHalf,26,H-b.gapY-b.gapHalf-30);
      ctx.strokeStyle='#ffd166';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W-8,30);ctx.lineTo(W-8,b.gapY-b.gapHalf);ctx.moveTo(W-8,b.gapY+b.gapHalf);ctx.lineTo(W-8,H-30);ctx.stroke();
      ctx.strokeStyle='#84f4df';ctx.lineWidth=2;ctx.strokeRect(W-32,b.gapY-b.gapHalf+5,24,b.gapHalf*2-10);ctx.fillStyle='#b6ffed';ctx.font='11px monospace';ctx.textAlign='right';ctx.fillText('SAFE GAP',W-38,b.gapY+4);ctx.restore()
    }
  }
  const deltaEffectOrigins=new WeakMap();
  function drawDeltaEffect(){
    if(!player||!(player.deltaFlash>0)||state==='art')return false;
    if(!deltaEffectOrigins.has(player))deltaEffectOrigins.set(player,{x:player.x,y:player.y});
    const origin=deltaEffectOrigins.get(player),age=clamp(1.2-player.deltaFlash,0,1.2),clear=settings.clearCombat;
    if(settings.reducedMotion){
      if(age>=.32)return false;
      // A steady, local energy facet confirms the ability without a flash
      // or an expanding shape beneath a pilot who requests reduced motion.
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=(1-age/.32)*(clear?.08:.13);ctx.fillStyle='#ffe5a1';ctx.beginPath();ctx.moveTo(origin.x+27,origin.y-11);ctx.lineTo(origin.x+65,origin.y-3);ctx.lineTo(origin.x+78,origin.y);ctx.lineTo(origin.x+65,origin.y+3);ctx.lineTo(origin.x+27,origin.y+11);ctx.lineTo(origin.x+43,origin.y);ctx.closePath();ctx.fill();ctx.restore();return true
    }
    if(age>=.78)return false;
    const progress=clamp(age/.78,0,1),radius=34+Math.pow(progress,.78)*W*.92,fade=(1-progress)*(1-progress);
    ctx.save();ctx.globalCompositeOperation='screen';ctx.lineJoin='bevel';ctx.shadowColor='#ffd166';
    if(age<.11){
      const launch=ctx.createRadialGradient(origin.x+12,origin.y,4,origin.x+12,origin.y,118);launch.addColorStop(0,'#fff8d5');launch.addColorStop(.3,'#ffd166');launch.addColorStop(1,'#ffd16600');ctx.fillStyle=launch;ctx.globalAlpha=Math.pow(1-age/.11,2)*(clear?.12:.26);ctx.beginPath();ctx.moveTo(origin.x-100,origin.y);ctx.lineTo(origin.x-22,origin.y-42);ctx.lineTo(origin.x+54,origin.y-20);ctx.lineTo(origin.x+116,origin.y);ctx.lineTo(origin.x+54,origin.y+20);ctx.lineTo(origin.x-22,origin.y+42);ctx.closePath();ctx.fill()
    }
    // Four open, tapered fronts travel outwards. Their gaps retain the
    // negative space of a shock wave rather than a charging circle.
    for(const side of[-1,1])for(const vertical of[-1,1]){
      const x=origin.x,y=origin.y;ctx.globalAlpha=fade*(clear?.14:.36);ctx.shadowBlur=clear?2:10*fade;ctx.fillStyle='#ffe8a6';ctx.strokeStyle='#fff8da';ctx.lineWidth=clear?.6:1;
      ctx.beginPath();ctx.moveTo(x+side*radius*.42,y+vertical*radius*.54);ctx.lineTo(x+side*radius*.81,y+vertical*radius*.18);ctx.lineTo(x+side*radius,y+vertical*8);ctx.lineTo(x+side*radius*.84,y+vertical*(radius*.18+6));ctx.lineTo(x+side*radius*.43,y+vertical*(radius*.54+6));ctx.closePath();ctx.fill();ctx.stroke()
    }
    ctx.restore();return true
  }
  function buildCombatReadabilityAnchors(){
    if(state==='art'&&artInspection?.isolate)return[];
    const anchors=[];if(player?.hp>0)anchors.push({x:player.x,y:player.y,radius:player.r+22});
    for(const enemy of[miniBoss,boss]){
      if(!enemy||enemy.hp<=0||!bossDamageAllowed(enemy))continue;
      for(const node of activeWeakNodes(enemy)){
        if(!nodeIsExposed(enemy,node))continue;
        const point=worldWeakNode(enemy,node);anchors.push({x:point.x,y:point.y,radius:point.r+6})
      }
    }
    return anchors
  }
  function smokeReadabilityScale(particle,anchors){
    if(!particle.smoke&&!particle.damageSmoke)return 1;
    const age=1-clamp(particle.life/(particle.max||.7),0,1),footprint=Math.max(0,particle.s||0)*(particle.damageSmoke?.7+age*1.4:.7);
    let scale=1;for(const anchor of anchors){
      const distance=Math.hypot(particle.x-anchor.x,particle.y-anchor.y),inside=anchor.radius+footprint,feather=Math.max(18,footprint+anchor.radius*.5),u=clamp((distance-inside)/feather,0,1);
      scale=Math.min(scale,.18+.82*u*u*(3-2*u))
    }
    return scale
  }
  function draw(){
    // A frozen inspection must not swap a partially built scenery layer between screenshots.
    if(state!=='art'||artInspection?.motion)biomes?.work(4);if(signalButton)showSignalButton();
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const studio=state==='art'&&artInspection?.isolate;
    if(studio){ctx.fillStyle='#0a111b';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#28415a24';ctx.lineWidth=.5;for(let x=0;x<W;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<H;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}}else{drawDepthBackground();drawEpicAtmosphere();drawStageMidground()}
    if(!['playing','paused','skilltree','upgrade','gameover','art'].includes(state)){setEncounterStripVisible(false);if(!settings.clearCombat)drawStageForeground();return}
    if(!studio){
      drawCombatBackdrop();drawStageLight();
      // Paint mission information under the playfield so even the first wave
      // and the uppermost flight lane are visible through the introduction.
      drawStageTitle();drawStageCue();drawClearCall();
      if(boss&&!boss.hidden)drawBossTransition(boss)
    }
    const cameraShake=settings.reducedMotion||state!=='playing'?0:Math.min(shake,10);
    const cameraX=rand(-cameraShake,cameraShake),cameraY=rand(-cameraShake,cameraShake);
    ctx.save();ctx.translate(cameraX,cameraY);drawDeltaEffect();drawStageHazards();drawEliteIntro();drawCollapse();if(!studio)onClimb(drawFighterWake);
    for(const e of enemies)if(e.combatRole==='splice-moth'&&!e.dead)drawMothField(e);
    gunKit()?.drawUnder(ctx);
    bossFragments.forEach(drawBossFragment);
    if(storyLevel?.duel)drawPair(storyLevel.duel);
    else if(biomes&&stageZone())drawNightEnemies(enemies);else for(const e of enemies)drawEnemySprite(e);
    for(const e of enemies)if(e.repairFlash>0&&!e.dead)drawMothRepair(e);
    if(storyLevel?.art===kiteArt)drawKiteShips();else storyLevel?.art.front(ctx,storyLevel,player,{calm:settings.reducedMotion,label:inputLabel('fire')});
    // The echo flies in front of the pack, so nobody loses sight of it.
    for(const h of stageHazards)if(h.type==='echo'&&!h.dead)drawEcho(h);
    if(conductor.wires)drawWires();
    epicHeavies.forEach(drawEpicHeavy);
    if(touchAPI?.light){if(miniBoss)readyBreaks(miniBoss);if(boss&&!boss.hidden)readyBreaks(boss)}
    if(miniBoss){
      ctx.save();applyEnemyPose(miniBoss,false);
      if(!lightArmor(miniBoss,()=>drawNativeFracturedBody(miniBoss,()=>paintMiniBossNativeBody(miniBoss)))){
        atlasCell(2,2,0,0,miniBoss.def.w,miniBoss.def.h);
      }
      ctx.restore();drawMiniBossFireFlash(miniBoss)
    }
    if(boss&&!boss.hidden){
      const d=boss.def,c=boss.epic?(boss.epicId===0?'#ee4cff':'#78ff56'):(boss.phase===1?d.c1:d.c2),hit=boss.hitFlash||0,frame=Math.floor(boss.clock*5)%2,row=boss.epic?0:boss.phase-1,size=boss.epic?292:boss.type===4?262:boss.type===5?232:boss.type===6?prismWardenRenderWidth:boss.type===7?gravebellRenderSize:boss.type===8?solarHydraRenderSize:boss.type===9?omegaHeartRenderSize:224;
      if(boss.laser?.t<.72)drawBossLaser(boss);
      ctx.save();applyEnemyPose(boss);
      const rendered=lightArmor(boss,()=>drawNativeFracturedBody(boss,()=>paintNativeBossBody(boss,hit)));if(rendered&&boss.phaseGhost)drawPhaseGhost(boss);
      if(!rendered){ctx.fillStyle=hit>0?'#ffffff':c;const arms=boss.epic?10+boss.phase*2:boss.phase===1?d.arms1:d.arms2;for(let i=0;i<arms;i++){ctx.rotate(Math.PI*2/arms);const length=58+(boss.type%4)*7+(boss.phase>1?12:0);ctx.fillRect(-6-(boss.type%3),-70-length/2,12+(boss.type%3)*2,length)}poly(0,0,boss.phase===1?70:67,boss.epic?10:d.sides,boss.clock*.08);ctx.fill()}else if(hit>0&&!boss.epic&&boss.type>9)sheetCell(bossSprites[boss.type],frame,row,2,2,0,0,size,size,Math.min(1,hit*9),'brightness(5) saturate(0)');
      ctx.restore();if(boss.laser?.t>=.72)drawBossLaser(boss);
      if(boss.refractionLance){
        const beam=boss.refractionLance,warning=beam.age<REFRACTION_WARN;
        drawRefractionLine(beam,warning,true);
        drawEmitterCharge(beam.x,beam.y,warning?beam.age/REFRACTION_WARN:1,beam.color);
      }
      drawWeakPoints(boss);if(boss.type===0)drawBloodstarAttackCue(boss);
    }
    drawBrokenJoints(miniBoss);drawBrokenJoints(boss);
    debris.forEach(drawScrap);
    const readabilityAnchors=buildCombatReadabilityAnchors();
    particles.forEach(p=>{
      ctx.globalAlpha=clamp(p.life/(p.max||.7),0,1)*(p.damageSmoke?(settings.clearCombat?.18:.72):p.smoke?(settings.clearCombat?.12:.4):1)*smokeReadabilityScale(p,readabilityAnchors);
      if(p.damageSmoke||p.exhaust)drawDamageSmoke(p);
      else if(p.spark)drawRuptureSpark(p);
      else if(p.flare)drawHullFlare(p);
      else{ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,p.s,p.s)}
    });
    ctx.globalAlpha=1;pickups.forEach(p=>drawPickupSprite(p));shots.forEach(drawPlayerShot);ctx.shadowBlur=0;drawBeamWeapon();gunKit()?.drawOver(ctx,gunPicture(gunKit().kind));podKit()?.drawOver(ctx);drawWallWarnings();enemyShots.forEach(drawHostileShot);
    if(!studio){onClimb(drawPlayerAndPod);drawImpactCue();drawCollisionGuide();enemyShots.forEach(drawHostileWarning)}
    ctx.restore();if(studio)drawBossStatus();else drawForeground();
    if(recorder&&!trainingSession&&(state==='gameover'||state==='playing'&&!victoryDelay&&stageApexIntro<0)){
      recorder.sample(t,player,enemyShots,cameraX,cameraY,state==='gameover')
    }
  }
  function stageCountdown(stage){if(storyLevel?.duel)return 'DEFEAT OR SURVIVE · '+Math.ceil(storyLevel.duel.left)+'s';if(exodusIn())return exodusObjective();if(storyLevel?.art===vigilArt&&vigilArt)return vigilObjective();if(storyLevel?.art===embassyArt&&embassyArt)return embassyObjective();if(storyLevel?.art===tetherArt&&tetherArt)return storyLevel.hold?'KNOCK BACK':storyLevel.zone===2&&!['turn','answer'].includes(storyLevel.step)?'DO NOT SIT DOWN':'FOLLOW THE CABLE';if(storyLevel)return storyLevel.phase==='traced'?'FOLLOW THE CABLE':storyLevel.phase==='watch'?'KEEP THEM OFF THE CABLE':'FIND MARA';const first=stage.id===1&&wave===1;return stagePostEliteClock>=0?`${Math.max(0,Math.ceil((first?LEVEL_ONE_POST_TIME:STAGE_POST_ELITE_TIME)-stagePostEliteClock))}s POST-ELITE RUN`:`${Math.max(0,Math.ceil((first?LEVEL_ONE_ELITE_TIME:STAGE_ELITE_TIME)-t))}s TO ELITE`}
  function inspectionFrame(e){
    if(e.kind==='mini')return miniBossFrame(e);
    if(e.epic)return epicAnimationState(e).drawFrame;
    return e.type===0?bloodstarAnimationState(e).frame:e.type===1?twinMawFrame(e):e.type===2?helixFrame(e):e.type===3?riftFrame(e):e.type===4?ironBloomFrame(e):lateBossMaterialFrame(e).frame
  }
  function setInspectionMaterial(mode='closed'){
    if(!artInspection)return;artInspection.mode=mode;const e=artInspection.target;
    e.weakOpen=['exposed','damaged','destroyed'].includes(mode);e.weakTelegraph=mode==='opening'?.28:0;e.coreAperture=e.weakOpen?1:mode==='opening'?.2:0;e.hitFlash=0;
    for(const node of activeWeakNodes(e)){node.destroyed=mode==='destroyed';node.hp=node.max*(mode==='destroyed'?0:mode==='damaged'?.32:1);node.hitTime=-100;node.detached=node.destroyed}
    const nodes=activeWeakNodes(e);e.hp=nodes.reduce((total,node)=>total+node.hp,0)+(e.kind==='boss'?(e.epic?e.max*(1-e.phase*.25):e.phase===1?e.max*.5:0):0);
    document.querySelectorAll('[data-art-state]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.artState===mode)));refreshArtInspection()
  }
  function refreshArtInspection(){
    if(!artInspection)return;const e=artInspection.target;
    $('#art-inspector-name').textContent=e.def.name+' / MATERIAL & MOTION';
    $('#art-inspector-status').textContent=`${artInspection.mode.toUpperCase()} / POSE ${String(inspectionFrame(e)+1).padStart(2,'0')}${e.kind==='boss'?' / PHASE '+e.phase:''}`;
    $('#art-motion-btn').textContent=artInspection.motion?'FREEZE MOTION':'PLAY MOTION';$('#art-stage-btn').textContent=artInspection.isolate?'SHOW STAGE':'STUDIO BACKDROP';$('#art-phase-btn').disabled=e.kind!=='boss';hud()
  }
  function advanceArtInspection(dt){
    if(!artInspection)return;const e=artInspection.target;e.clock+=dt;t+=dt;
    if(e.kind==='boss'&&!e.epic){if(e.type===3){const period=e.phase===2?1.25:1.3;e.cool=period-e.clock%period}else if(e.type===4){e.attackCycle=1;e.ironCycle=e.clock%(e.phase===2?.86:1.05)}else if(e.type===5){e.voidAnimWindow=.5;e.voidAnimDuration=2.8;e.chargeWindow=1.35-e.clock%1.35}}
    emitWeakSmoke(e,dt);updateParticles(dt);
    refreshArtInspection()
  }
  function openArtInspection(){
    const e=boss||miniBoss;if(!bossLab||!e||!['playing','paused'].includes(state))return;
    const arrays=e.kind==='mini'?[e.weakNodes]:e.epic?e.weakNodesByPhase:[e.weakNodes1,e.weakNodes2],backup={};
    for(const key of ['x','y','clock','phase','hp','intro','weakOpen','weakTelegraph','hitFlash','phaseFlash','coreAperture','cool','attackCycle','ironCycle','chargeWindow','voidAnimWindow','voidAnimDuration'])backup[key]=e[key];
    artInspection={target:e,previous:state,time:t,backup,arrays:arrays.map(nodes=>nodes.map(node=>({...node}))),motion:false,mode:'closed',isolate:true,effects:{enemyShots,shots,particles,debris,bossFragments,pickups}};
    e.x=W*.65;e.y=H*.5;e.intro=0;e.phaseFlash=0;enemyShots=[];shots=[];particles=[];debris=[];bossFragments=[];pickups=[];
    state='art';clearInput();pauseMusic();show('');$('#art-inspector').hidden=false;$('#game-shell').dataset.artView='true';setInspectionMaterial('closed');focusMenuControl()
  }
  function closeArtInspection(){
    if(!artInspection)return;const saved=artInspection,e=saved.target;Object.assign(e,saved.backup);
    const arrays=e.kind==='mini'?[e.weakNodes]:e.epic?e.weakNodesByPhase:[e.weakNodes1,e.weakNodes2];arrays.forEach((nodes,i)=>nodes.forEach((node,j)=>{for(const key of Object.keys(node))delete node[key];Object.assign(node,saved.arrays[i][j])}));
    t=saved.time;({enemyShots,shots,particles,debris,bossFragments,pickups}=saved.effects);state=saved.previous;artInspection=null;$('#art-inspector').hidden=true;$('#game-shell').dataset.artView='false';show(state==='paused'?'pause':'');if(state==='playing')resumeMusic();hud()
  }
  $('#art-inspect-btn').onclick=openArtInspection;$('#art-close-btn').onclick=closeArtInspection;
  $('#art-motion-btn').onclick=()=>{if(artInspection){artInspection.motion=!artInspection.motion;refreshArtInspection()}};
  $('#art-step-btn').onclick=()=>advanceArtInspection(1/30);
  $('#art-stage-btn').onclick=()=>{if(artInspection){artInspection.isolate=!artInspection.isolate;refreshArtInspection()}};
  $('#art-phase-btn').onclick=()=>{if(artInspection?.target.kind==='boss'){const e=artInspection.target;e.phase=e.phase%(e.epic?4:2)+1;setInspectionMaterial(artInspection.mode)}};
  document.querySelectorAll('[data-art-state]').forEach(button=>button.onclick=()=>setInspectionMaterial(button.dataset.artState));
  const hudElements=new Map(),hudValues=new Map();
  function hudElement(id){if(!hudElements.has(id))hudElements.set(id,$('#'+id));return hudElements.get(id)}
  function hudText(id,value){if(hudValues.get(id)===value)return;hudValues.set(id,value);hudElement(id).textContent=value}
  function hud(){
    const directBossLab=bossLab&&!bossLabLevel,labTotal=bossLabEpic?epicBossTypes.length:bossTypes.length,labAction=boss?.epic?(boss.ritual?'SKIP GUARDIANS':'NEXT PHASE'):'NEXT',stage=currentStage();
    // A rounded-up 23.9% cannon shot is still a tap. Delta likewise needs
    // the entire meter and a damageable target during an encounter.
    const beam=beamWeaponEquipped()?shipKit().model.view():null,bench=weaponStudyActive();
    const dose=Math.floor(player?.dose||0),charge=Math.floor((beam?beam.heat:(player?.charge||0))*100);
    const held=dose>=100&&deltaLocked(),panel=hudElement('hud');
    const nearTop=player.y<83&&stageApexIntro<0;
    panel.classList.toggle('edge-flight',nearTop);
    if(nearTop){
      const column=Math.round(100*player.x/W);
      if(column!==hudValues.get('pilot-x')){
        panel.style.setProperty('--pilot-x',column+'%');hudValues.set('pilot-x',column)
      }
    }
    panel.classList.toggle('hull-alert',player.hp===1);
    panel.classList.toggle('beam-equipped',!!beam);
    panel.classList.toggle('delta-held',held);
    const force=player?.pod.owned?`${player.laserColor?`${player.laserColor.toUpperCase()} L${player.laserLevel}`:podKit()?window.StarfighterPodParts.describe(podKit().item).name:'FORCE L0'} / ${player.pod.mode==='docked'?player.pod.dockSide.toUpperCase():player.pod.mode==='returning'?'RECALLING':'DEPLOYED'}`:'FORCE OFFLINE';
    const encounter=boss||miniBoss,objective=stageApexIntro>=0?'APEX SIGNAL LOCKED':victoryDelay?'SIGNATURE CLEARED':!player?.pod.owned&&!storyLevel?'RECOVER A COLORED CRYSTAL':stageCountdown(stage);
    hudText('score',Math.max(0,score|0).toString().padStart(6,'0'));
    hudText('loot-count',bossLab?'TEST MODE':`PARTS ${runStats?.gearCollected||0}`);
    hudText('level',bench&&podKit()?`${gunCard().tier} ${gunCard().name}`:bench&&gunKit()?`GUN TEST / ${gunCard().tier} ${gunCard().name}`:weaponStudyActive()?`WEAPON LAB / ${beam?'PRISM BEAM':'CANNON'}`:directBossLab?`${bossLabMini?'ELITE LAB':bossLabEpic?'EPIC BOSS LAB':'BOSS LAB'} ${bossLabIndex+1} / ${labTotal}`:!bossLab&&runMode==='rush'?`RUSH / APEX ${String(wave).padStart(2,'0')} OF 10`:!bossLab&&runMode==='replay'?`MISSION REPLAY / ${missionNumber(stage)} ${stage.name}`:`${missionNumber(stage)} / ${stage.name}${bossLabLevel?' / DEV LEVEL':''}`);
    const flightStatus=directBossLab?`${inputDevice==='touch'?'SKIP:':'[N]'} ${labAction}`:`RANK ${player?.rank||1}`;
    hudText('mission-status',bench&&podKit()?`${podCard().tier} ${podCard().name}${hullKit()?` · ${hullCard().tier} ${hullCard().name}`:''}`:weaponStudy?.target==='range:1'&&weaponRangeActive()?`TARGET PRACTICE · ${enemies.filter(e=>!e.dead&&e.hp>0).length} LEFT · YOU CANNOT LOSE`:weaponRangeActive()?`QUIET RANGE · TARGET ${Math.ceil(enemies.find(e=>!e.dead&&e.hp>0)?.hp||0)} / 100 HP · ONE AT A TIME`:encounter?flightStatus:`${objective} · ${flightStatus}`);
    if(hudValues.get('charge-width')!==charge){hudValues.set('charge-width',charge);hudElement('xp-bar').style.width=`${charge}%`}
    if(hudValues.get('dose-width')!==dose){hudValues.set('dose-width',dose);hudElement('dose-bar').style.width=`${dose}%`}
    const firstFlight=trainingSession?.id==='first-flight';
    const cannonLabel=charge>=100?(firstFlight?'CANNON FULL':'FULL CHARGE')+' / RELEASE':charge>=24?`${firstFlight?'CANNON':'CHARGED'} ${charge}% / RELEASE`:`${firstFlight?'CANNON':'CHARGE'} / HOLD ${inputLabel('fire')}`;
    hudText('charge-label',beam?(beam.locked?`BEAM COOLING / ${charge}%`:beam.active?`BEAM HEAT ${charge}% / POWER ${Math.round(100+beam.intensity*200)}%`:`BEAM HEAT ${charge}% / HOLD ${inputLabel('fire')}`):cannonLabel);
    hudElement('charge-label').closest('.charge-meter').classList.toggle('ready',!beam&&charge>=100);
    hudText('dose-label',held?'DELTA FULL / STANDBY':dose>=100?`${firstFlight?'DOSE 100% · ':''}DELTA READY${inputDevice==='touch'?'':` [${inputLabel('delta')}]`}`:`${firstFlight?'DOSE':'DELTA CHARGE'} ${dose}%`);
    hudElement('dose-label').closest('.dose-meter').classList.toggle('ready',dose>=100&&!held);
    hudText('combat-loadout',bench&&inputDevice==='touch'?'TEST FLIGHT':bench&&podKit()?'1 GUN · 2 POD · 3 HULL · 4 5 6 THEIR COLORS · 7 RANDOM DROP':bench&&gunKit()?'1 GUN · 4 ITS COLOR · 7 RANDOM DROP':weaponStudyActive()?(weaponRangeActive()?'QUIET RANGE · SUPPORT OFF · NO RETURN FIRE':'NEUTRAL KIT · DEFENSIVE FORCE · SUPPORT FIRE OFF'):`${force} · MISSILES ${player?.missileLevel||0} · BITS ${player?.bits||0}${player?.focus?' · PRECISION':player?.lootSurge>0?' · SURGE':''}`);
    const maxHp=Math.max(0,Math.trunc(player?.maxHp||0)),hp=clamp(Math.trunc(player?.hp||0),0,maxHp);
    hudText('health','◆'.repeat(hp)+'◇'.repeat(maxHp-hp));hudText('hull-label',hp===1?'HULL CRITICAL':'HULL');hudElement('health').classList.toggle('critical',hp===1);hudElement('health').classList.toggle('hit',player.hullHit>0);hudElement('shield-status').classList.toggle('shield-hit',player.shieldHit>0);
    hudText('shield-status',`SHIELD ${player?.shield||0}`);
    $('#game-shell').dataset.artTest=String(bossLab&&!trainingSession&&!!(boss||miniBoss)&&['playing','paused'].includes(state));
    $('#game-shell').dataset.playing=String(state==='playing'||state==='paused'||state==='skilltree');
  }
  function openFieldGuide(options={}){fieldGuideReturnFocus=document.activeElement;if($('#flight-deck')?.open)$('#flight-deck').close();fieldGuide?.open(options)}
  fieldGuide=window.StarfighterFieldGuide?.create({document,host:document.body,formatBinding:inputLabel,epicsUnlocked:()=>!!profile?.progress?.epicUnlocked,getContext:()=>runActive||bossLab||trainingSession?({forceLevel:player?.laserLevel||0,forceColor:player?.laserColor,weaponStudy:weaponStudyActive(),weaponVariant:player?.weaponVariant||'standard',mission:wave,mode:runMode}):({}),onOpen(){if(state==='playing')pause();else{clearInput();pauseMusic()}onboardingController?.tick(0)},onClose(){
    clearInput();resetMenuNavigation();
    if(trainingSession?.resumeFromRadio){
      trainingSession.resumeFromRadio=false;
      if(state==='paused'&&!document.hidden){pause();trainingNote('radioGuideClosed');canvas.focus?.({preventScroll:true});return;}
    }
    resumeMusic();focusMenuControl(fieldGuideReturnFocus,true);
  }});
  document.querySelectorAll('[data-field-guide]').forEach(button=>button.addEventListener('click',()=>openFieldGuide({category:button.dataset.fieldGuide||'combat'})));
  addEventListener('flightdeckopen',()=>{if(state==='playing')pause();else{clearInput();pauseMusic()}});
  $('#flight-deck')?.addEventListener('close',()=>{resumeMusic();resetMenuNavigation();focusMenuControl(null,true)});
  function formatInputLesson(lesson){
    if(inputDevice==='touch')return touchAPI.lesson(lesson);
    const move=inputDevice==='controller'?'the left stick or the movement buttons below':`your movement keys (${['up','left','down','right'].map(inputLabel).join(' / ')})`;
    // Substitute once so a bound C, Q or Shift label is never rewritten as
    // another action. Explicit action rows also cover lessons without key prose.
    const convert=text=>String(text).replace(/\{(move|fire|precision|force|mount|delta|pause|tree)\}|WASD or the arrow keys|WASD \/ ARROWS|WASD|Z, Space,? or X|Z \/ SPACE \/ X|\b(?:Shift|SHIFT|C|V|Q|T)\b/g,(token,action)=>action?(action==='move'?move:inputLabel(action)):token.startsWith('WASD')?move:token.startsWith('Z')?inputLabel('fire'):inputLabel(({Shift:'precision',SHIFT:'precision',C:'force',V:'mount',Q:'delta',T:'tree'})[token]));
    const actions=lesson.inputActions||({move:['move','precision'],fire:['fire'],force:['move','fire'],mount:['force','mount'],spectrum:['fire','move'],support:['fire','move'],delta:['force','delta'],cores:['fire','precision','move'],salvage:['move'],synergy:[],progression:['tree']})[lesson.id]||[];
    const labels={up:'MOVE UP',left:'MOVE LEFT',down:'MOVE DOWN',right:'MOVE RIGHT',fire:'FIRE / HOLD & RELEASE',precision:'PRECISION FLIGHT',force:'DEPLOY / RECALL FORCE',mount:'FRONT / REAR MOUNT',delta:'DELTA AT 100% DOSE',tree:'INSPECT RUN BUILD',pause:'PAUSE'};
    const allBindings=action=>(controlBindings[inputDevice][action]||[]).map(inputDevice==='controller'?bindingsAPI.labelButton:bindingsAPI.labelKey).join(inputDevice==='controller'?' or ':' / '),inputs=[];
    for(const action of [...new Set([...actions,'pause'])]){
      if(action==='move'){
        if(inputDevice==='controller')inputs.push({action:'move',label:'MOVE',binding:'Left stick (always available)'});
        for(const direction of ['up','left','down','right'])inputs.push({action:direction,label:labels[direction],binding:allBindings(direction)});
      }else inputs.push({action,label:labels[action],binding:allBindings(action)});
    }
    return{...lesson,copy:convert(lesson.copy),tip:convert(lesson.tip),keys:lesson.keys.map(convert),goals:lesson.goals.map(convert),inputs,inputHeading:inputDevice==='controller'?'YOUR CONTROLLER BUTTONS':'YOUR KEYBINDS',completeCopy:inputDevice==='controller'?'Practice complete. Press A / Cross to continue.':'Practice complete. Select Continue when you are ready.'};
  }
  function updateControlHints(){
    $('#game-shell').dataset.inputDevice=inputDevice;touchUI?.setMode(inputDevice==='touch');
    $('#combat-hint').textContent=`${inputLabel('force')} FORCE · ${inputLabel('mount')} FRONT / REAR · ${inputLabel('delta')} DELTA · ${inputLabel('pause')} PAUSE`;
    $('#tree-btn').textContent=`${streamlined()?'RUN PERKS':'SKILL TREE'} [${inputLabel('tree')}]`;$('#tree-btn').setAttribute('aria-label',streamlined()?'Inspect run perks':'Open skill tree');$('#pause-btn').textContent=`PAUSE [${inputLabel('pause')}]`;
    canvas.setAttribute('aria-label',`Starfighter: Last Signal game canvas. ${inputDevice==='controller'?'Left stick or D-pad':'Movement keys'} to fly. ${inputLabel('fire')} to fire or charge. ${inputLabel('precision')} for precision flight. ${inputLabel('pause')} to pause.`);
    for(const el of document.querySelectorAll('[data-binding-hint]'))el.textContent=inputDevice==='touch'?touchAPI.cap(el.dataset.bindingHint):el.dataset.bindingHint==='move'?['up','left','down','right'].map(id=>bindingsAPI.labelKey(controlBindings.keyboard[id][0])).join(' / '):(controlBindings.keyboard[el.dataset.bindingHint]||[]).map(bindingsAPI.labelKey).join(' / ');
    trainingController?.refreshInputHints?.();onboardingController?.refreshInputHints?.();if(fieldGuide?.isOpen)fieldGuide.refresh();
  }
  function formatOnboardingHint(hint){
    if(streamlined()&&hint.title==='ONE FIELD MODULE')return{title:'RECOVERY SERVICE',copy:'Choose one repair, shield or Delta recharge, then resume the mission. Each service applies once. VISIT GARAGE is optional if you want to compare and equip recovered gear first.'};
    if(streamlined()&&hint.title==='ONE DOCTRINE POINT')return{title:'THREE RUN PERK SLOTS',copy:'Your equipment review is complete. Choose a run perk, then depart. At three active perks, replace one or keep your build.'};
    return{...hint,copy:hint.copy.replace(/\bQ\b/g,inputLabel('delta'))};
  }
  function resetMenuNavigation(){padNavDirection='';padNavNext=0;padNavRoot=null}
  function visibleMenuControl(element,root){
    return !!(element&&root?.contains?.(element)&&!element.disabled&&!element.closest('[hidden],[inert],[aria-hidden="true"]')&&element.getClientRects?.().length&&getComputedStyle(element).visibility!=='hidden');
  }
  function focusMenuControl(preferred=null,force=false){
    if(!force&&inputDevice!=='controller')return;
    const root=controllerMenuRoot();if(!root)return;
    if(!visibleMenuControl(preferred,root)){
      if(visibleMenuControl(document.activeElement,root))return;
      const choices=state==='upgrade'?['[data-service]:not(:disabled)']:state==='skilltree'?['[data-replace-perk]:not(:disabled)','[data-perk]:not(:disabled)','[data-node]:not(:disabled)']:state==='profiles'?['.profile-slot.active']:state==='briefing'?['#briefing-training-btn','#briefing-keep-garage-btn','#briefing-depart-btn']:[];
      preferred=choices.map(selector=>root.querySelector(selector)).find(element=>visibleMenuControl(element,root));
    }
    if(preferred){preferred.focus({preventScroll:true});preferred.scrollIntoView?.({block:'nearest',inline:'nearest'})}
    else window.StarfighterControlsUI.focusFirst(root);
  }
  function setInputDevice(device){if(inputDevice===device)return;inputDevice=device;updateControlHints();if(device==='controller')focusMenuControl()}
  function applyControlBindings(next){controlBindings=bindingsAPI.normalize(next);clearInput();updateControlHints();const result=bindingsAPI.save(controlsStorage,controlBindings);if(window.STARFIGHTER_TRAINING_SANDBOX&&window.parent!==window&&typeof window.parent?.postMessage==='function')window.parent.postMessage({type:'starfighter-controls-changed',bindings:controlBindings},window.location.origin);return result}
  function openControls(){if(fieldGuide?.isOpen)fieldGuide.close();controlsReturnFocus=document.activeElement;if(state==='playing')pause();else clearInput();if($('#flight-deck')?.open)$('#flight-deck').close();controlsUI?.open();onboardingController?.tick(0)}
  function menuBack(){
    if($('#skin-shop').open){$('#skin-shop').close();return}
    if(theater?.active){theater.back();return}
    if(fieldGuide?.isOpen){fieldGuide.close();return}
    if($('#controls-dialog')?.open){controlsUI.close();return}if($('#flight-deck')?.open){$('#flight-deck').close();return}
    if($('#audio-mixer')?.classList.contains('open')){$('#audio-mixer').classList.remove('open');resetMenuNavigation();focusMenuControl(null,true);return}
    if(state==='gameover'&&recorder&&(recorder.playing||$('#loss-recording').contains(document.activeElement))){
      recorder.pause();focusMenuControl($('#retry-btn'),true);return
    }
    if(state==='art')closeArtInspection();else if(state==='playing'||state==='paused')pause();else if(state==='skilltree')backFromPerks();else if(state==='briefing')closeMissionBriefing();else if(state==='garage'&&garageIntroContext)finishGarageIntro();else if(state==='garage'&&lossGarageContext)leaveGarage();else if(state==='garage'&&garageRunContext)finishRoundGarage();else if(state!=='menu')goMenu();
  }
  function controllerMenuRoot(){
    if($('#skin-shop').open)return $('#skin-shop');
    if(theater?.active)return theater.element;
    if(fieldGuide?.isOpen)return fieldGuide.element;
    if($('#controls-dialog')?.open)return controlsUI.navigationRoot();if($('#flight-deck')?.open)return $('#flight-deck');if($('#audio-mixer')?.classList.contains('open'))return $('#audio-mixer');
    if(state==='art')return $('#art-inspector');if(trainingSession&&state==='playing')return document.querySelector('.sf-training-panel');
    return document.querySelector('.screen.active')||$('#menu');
  }
  function pollController(now=0){
    if(!gamepadController)return;if(trainingFrame||introActive||document.hidden||!inputFocused){resetMenuNavigation();padFrame=gamepadController.requireNeutral();return}
    const wasFiring=padFrame.fire,frame=gamepadController.poll();padFrame=frame;controlsUI?.setConnection(frame.pad||frame);
    const activity=frame.rawButtons.length||frame.moveX||frame.moveY;if(activity){const changed=inputDevice!=='controller';setInputDevice(frame.touch?'touch':'controller');mouse.inside=false;if(menuMusicStates.has(state)&&(changed||Object.values(frame.pressed).some(Boolean)))resumeMusic()}
    const hint=$('#controller-hint');hint.hidden=!frame.connected||inputDevice!=='controller'||state==='playing'&&!trainingController?.canContinue||$('#controls-dialog')?.open;
    const hintText=state==='playing'&&trainingController?.canContinue?`A / Cross: CONTINUE LESSON · ${inputLabel('pause')}: PAUSE`:'STICK / D-PAD NAVIGATE · A / CROSS CONFIRM · B / CIRCLE BACK';if(hint.textContent!==hintText)hint.textContent=hintText;
    if(controlsUI?.captureButtons(frame.rawButtons)||controlsUI?.isCapturing()){resetMenuNavigation();padFrame=gamepadController.requireNeutral();return}
    if(!frame.connected){resetMenuNavigation();return}
    const shown=theater?.active&&theater.controller(frame);if(shown){if(shown!=='fly')padFrame=gamepadController.requireNeutral();return}
    const modal=$('#skin-shop').open||theater?.active||$('#controls-dialog')?.open||$('#flight-deck')?.open||fieldGuide?.isOpen;
    if(!modal&&(state==='playing'&&frame.pressed.pause||state==='paused'&&frame.pressed.menuPause)){pause();return}
    const lessonMenu=trainingSession&&['synergy','progression'].includes(trainingController?.lessonId);
    if(state==='playing'&&!modal&&!lessonMenu){
      resetMenuNavigation();
      if(victoryDelay?.hold?.armed&&!victoryDelay.hold.sent&&(frame.pressed.confirm||frame.fire&&!wasFiring)){sendSignal();return}
      if(trainingController?.canContinue&&frame.pressed.confirm){trainingController.advance();clearInput();return}
      if(frame.pressed.force)togglePod();if(frame.pressed.mount)togglePodMount();if(frame.pressed.delta)activateDelta();if(frame.pressed.tree&&!trainingSession){openSkillTree();return}
      if(wasFiring&&!frame.fire&&!keyHeld('fire')&&!mouse.firing)releaseCharge();return;
    }
    // Workshop and menu button presses never become live firing inputs.
    padFrame={...frame,fire:false,precision:false,moveX:0,moveY:0};
    const root=controllerMenuRoot();if(root!==padNavRoot){resetMenuNavigation();padNavRoot=root;focusMenuControl()}if(frame.pressed.back){menuBack();padFrame=gamepadController.requireNeutral();return}
    const direction=frame.nav.y?(frame.nav.y<0?'up':'down'):frame.nav.x?(frame.nav.x<0?'left':'right'):'';
    if(direction&&(direction!==padNavDirection||now>=padNavNext)){window.StarfighterControlsUI.navigate(root,direction);padNavNext=now+(direction===padNavDirection?110:330)}padNavDirection=direction;
    if(frame.pressed.confirm){window.StarfighterControlsUI.activate(root);padFrame=gamepadController.requireNeutral()}
  }
  let simulationAccumulator=0,lastIdleRender=-100;
  const SIMULATION_STEP=1/120;
  // A tablet's 90 pictures a second do not divide into these steps, so the ship moved in small jerks. There every picture gets whole steps of its own.
  const evenSteps=!!touchAPI?.light;
  function loop(n){
    const elapsed=last?clamp((n-last)/1000,0,.1):0;last=n;
    try{
      const wasCinema=theater?.active;
      pollController(n);
      if(wasCinema||theater?.active){holdRadio();simulationAccumulator=0;requestAnimationFrame(loop);return}
      const diagnosticsOn=diagnostics.active&&state==='playing',diagnosticsStart=diagnosticsOn?performance.now():0;
      if(state==='playing'){
        simulationAccumulator+=elapsed;
        const step=evenSteps?elapsed/Math.max(1,Math.ceil(elapsed/SIMULATION_STEP-.1))||SIMULATION_STEP:SIMULATION_STEP;
        while(simulationAccumulator+1e-9>=step&&state==='playing'&&!theater?.active){
          update(step);simulationAccumulator-=step;
        }
        if(evenSteps)simulationAccumulator=0;
      }else{holdRadio();simulationAccumulator=0;if(state==='art'&&artInspection?.motion)advanceArtInspection(elapsed)}
      onboardingController?.tick(elapsed);
      const artAvailable=String(bossLab&&!!(boss||miniBoss)&&['playing','paused'].includes(state));if($('#game-shell').dataset.artTest!==artAvailable)$('#game-shell').dataset.artTest=artAvailable;
      const playing=state==='playing'||state==='paused'||state==='skilltree';
      if($('#game-shell').dataset.playing!==String(playing))$('#game-shell').dataset.playing=String(playing);
      const diagnosticsMid=diagnosticsOn?performance.now():0;
      if(state==='gameover')recorder?.tick(elapsed);
      if(state==='playing'||state==='art'||(state==='gameover'&&recorder&&!recorder.frozen)||n-lastIdleRender>=100){renderInterpolating=state==='playing'&&!theater?.active;renderBlend=renderInterpolating&&!evenSteps?clamp(simulationAccumulator/SIMULATION_STEP,0,1):1;try{draw()}finally{renderInterpolating=false;renderBlend=1}lastIdleRender=n}
      if(diagnosticsOn&&state==='playing')diagnostics.frame(n,diagnosticsMid-diagnosticsStart,performance.now()-diagnosticsMid);else diagnostics.idle();
    }catch(error){
      console.error('Game loop stopped after an error:',error);clearInput();pauseMusic();
      ctx.fillStyle='#050816';ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#ff3d81';ctx.font='700 20px sans-serif';ctx.textAlign='center';
      ctx.fillText('SIGNAL INTERRUPTED — RELOAD TO RETRY',W/2,H/2);
      return;
    }
    requestAnimationFrame(loop)
  }
  function pointMouse(e){if(e.pointerType==='touch')return;const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)*W/r.width;mouse.y=(e.clientY-r.top)*H/r.height;mouse.inside=mouse.x>=0&&mouse.x<=W&&mouse.y>=0&&mouse.y<=H}
  function toggleMouse(){mouse.move=!mouse.move;storage.setItem('mouseFlight',mouse.move);$('#mouse-btn').textContent=`MOUSE FLIGHT: ${mouse.move?'ON':'OFF'}`}
  const chargeKeyHeld=()=>keyHeld('fire')||padFrame.fire;
  canvas.addEventListener('pointermove',pointMouse);
  canvas.addEventListener('pointerenter',pointMouse);
  canvas.addEventListener('pointerleave',()=>{mouse.inside=false});
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||state!=='playing'||mouse.pointerId!=null)return;e.preventDefault();pointMouse(e);mouse.firing=true;mouse.pointerId=e.pointerId;canvas.setPointerCapture?.(e.pointerId)});
  addEventListener('pointerup',e=>{if(e.pointerId!==mouse.pointerId)return;const firing=mouse.firing;mouse.firing=false;mouse.pointerId=null;pointMouse(e);if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(firing&&!chargeKeyHeld())releaseCharge()});
  const cancelPointer=e=>{if(e.pointerId!==mouse.pointerId)return;mouse.pointerId=null;mouse.firing=false;if(!chargeKeyHeld()){if(player)player.charge=0;sfx.stopCharge()}};
  canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);canvas.addEventListener('contextmenu',e=>e.preventDefault());
  function flightTime(seconds){
    return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
  }
  function renderPause(){
    const stage=currentStage(),enemy=boss||miniBoss;
    const contact=enemy||stageApexIntro>=0&&{kind:'boss',type:upcomingApex()};
    const record=contact&&encounterRow(contact.type,contact.kind);
    const label=trainingSession?'FLIGHT SCHOOL':bossLab?'DEV LAB':runMode==='rush'?'RUSH':runMode==='replay'?'REPLAY':'MISSION';
    const picture=$('#pause-scene');
    picture.style.setProperty('--sector','url("'+stage.art+'")');
    picture.style.setProperty('--accent',stage.accent);
    $('#pause-sector').textContent=label+'   /   '+levelNumber()+'   /   '+stage.sector;
    $('#pause-location').textContent=stage.name;
    $('#pause-contact').textContent=trainingSession?'TRAINING IN PROGRESS':
      victoryDelay?.collapse?('CLEARED   /   '+victoryDelay.collapse.name):
      record?(contact.kind==='mini'?'ELITE   /   ':contact.type>=10?'EPIC   /   ':'APEX   /   ')+record.name:
      'HAZARD   /   '+stage.hazardLabel;
    $('#pause-guidance').textContent=trainingSession?'Resume to continue your current flight exercise.':
      victoryDelay?'Resume to continue to the debrief.':
      enemy?.ritual?epicRitualObjective(enemy):record?record.tactic:stage.briefing;
    $('#pause-time').textContent=flightTime(bossLab||trainingSession?t:runElapsed);
    $('#pause-hull').textContent=player.hp+' / '+player.maxHp;
    $('#pause-shields').textContent=String(player.shield||0);
    $('#pause-delta').textContent=Math.floor(player.dose||0)+'%';
    $('#pause-save-note').hidden=bossLab||!!trainingSession;
    $('#pause-save-note').textContent='Main Menu keeps your last checkpoint and recovered gear.';
    const restart=$('#restart-btn');
    restart.textContent=trainingSession?'RESTART LESSON':bossLab?'RESTART TEST':runMode==='replay'?'RESTART MISSION':'RESTART RUN';
    restart.dataset.armed='false'
  }
  function pause(){
    if(theater?.active)return;
    if(state==='playing'){
      state='paused';renderPause();show('pause');$('#pause').scrollTop=0
    }else if(state==='paused'&&!document.hidden){
      state='playing';show('');resumeMusic()
    }
  }
  function restartFromLoss(){
    if(state!=='gameover'||!canRetryPoint())return;
    const restart=$('#restart-run-btn');
    if(restart.dataset.armed==='true'){restartRunFromStart();return}
    restart.dataset.armed='true';restart.textContent='CONFIRM RESTART';
  }
  function restartFromPause(){
    if(state!=='paused')return;
    const restart=$('#restart-btn');
    if(bossLab||trainingSession||restart.dataset.armed==='true'){restartRunFromStart();return}
    restart.dataset.armed='true';restart.textContent='CONFIRM RESTART';
    $('#pause-save-note').textContent='Restart replaces this run’s checkpoint. Your Garage and permanent unlocks stay with you.'
  }
  function onboardingAllowed(id){
    if(window.STARFIGHTER_TRAINING_SANDBOX||trainingSession||trainingFrame||garageIntroContext||bossLab||document.hidden||$('#flight-deck')?.open||$('#controls-dialog')?.open||fieldGuide?.isOpen)return false;
    if(id==='gear'||id==='synergy')return state==='garage';
    if(!runActive||runMode!=='story')return false;
    if(id==='module')return state==='upgrade';
    if(id==='doctrine')return state==='skilltree'&&!!pendingUpgrade;
    if(id==='delta'&&!(player?.dose>0)||id==='shield'&&!(player?.shield>0))return false;
    return state==='playing'&&!boss&&!miniBoss&&!victoryDelay&&stageApexIntro<0
  }
  function requestOnboarding(id){
    if(window.STARFIGHTER_TRAINING_SANDBOX||trainingSession||bossLab)return;
    onboardingController?.show(id)
  }
  function acknowledgeOnboarding(id){if(onboardingController?.activeId===id)onboardingController.dismiss()}
  function initializeOnboarding(){
    onboardingController?.dispose();onboardingController=null;
    if(window.STARFIGHTER_TRAINING_SANDBOX||!window.StarfighterOnboarding)return;
    onboardingController=window.StarfighterOnboarding.create({root:$('#game-shell'),formatHint:formatOnboardingHint,getScope:()=>profile,getSeen:()=>profile.progress.onboardingSeen||[],isAllowed:onboardingAllowed,
      getAnchor:id=>['gear','synergy','module','doctrine'].includes(id)?$('#onboarding-'+(id==='gear'||id==='synergy'?'garage':id)+'-anchor'):null,
      remember:id=>{if(!ONBOARDING_IDS.includes(id)||profile.progress.onboardingSeen.includes(id))return;profile.progress.onboardingSeen.push(id);saveProfile('FLIGHT TIP REMEMBERED')}
    })
  }
  function openFlightSchool(continueStory=false,course='full'){
    if(window.STARFIGHTER_TRAINING_SANDBOX||trainingFrame)return;
    trainingController?.close();onboardingController?.close();course=course==='intro'?'intro':'full';
    trainingReturn={profile,continueStory,course,briefing:pendingBriefing};clearInput();pauseMusic();sfx.setMuted(true);
    const overlay=document.createElement('div');overlay.className='training-frame-bar';overlay.style.cssText='position:fixed;inset:0;z-index:3000;background:#060914;color:#b9d1e1;font:12px sans-serif';
    const title=document.createElement('span');title.textContent=course==='intro'?'FIRST FLIGHT':'FLIGHT SCHOOL · OPTIONAL PRACTICE';title.style.cssText='position:absolute;top:13px;left:16px;letter-spacing:.12em';
    const back=document.createElement('button');back.className='training-frame-return';back.textContent=pendingBriefing?'BACK TO BRIEFING':'RETURN TO MENU';back.style.cssText='position:absolute;right:12px;top:5px;padding:7px 12px;border:1px solid #37596d;background:#102336;color:#e5faff;font:700 10px sans-serif;cursor:pointer';back.onclick=()=>closeFlightSchool(false);
    const frame=document.createElement('iframe');frame.title=course==='intro'?'First Flight training route':'Flight School guided practice';frame.src=`flight-school.html?v=195&course=${course}&muted=${muted?1:0}&music=${musicVolume}&sfx=${sfxVolume}&text=${uiText.value}&device=${inputDevice}&controls=${encodeURIComponent(JSON.stringify(controlBindings))}`;frame.allow='autoplay';frame.style.cssText='position:absolute;top:40px;left:0;width:100%;height:calc(100% - 40px);border:0;background:#060914';
    trainingFrame=frame;trainingOverlay=overlay;syncSpotifyAway();overlay.append(title,back,frame);document.body.appendChild(overlay);frame.focus?.();
  }
  function closeFlightSchool(completed=false){
    if(!trainingFrame)return;const prior=trainingReturn;trainingOverlay?.remove();trainingOverlay=null;trainingFrame=null;syncSpotifyAway();trainingReturn=null;trainingController?.close();$('#game-shell').dataset.training='false';sfx.setMuted(muted||document.hidden);
    if(completed&&prior?.profile===profile){if(prior.course==='intro')profile.progress.introComplete=true;else{profile.progress.trainingComplete=true;profile.progress.onboardingSeen=[...ONBOARDING_IDS]}saveProfile(prior.course==='intro'?'FIRST FLIGHT COMPLETE':'FLIGHT SCHOOL COMPLETE')}
    if(completed&&prior?.course==='intro'&&prior.profile===profile&&beginGarageIntro(prior.briefing)){resumeMusic();return}
    if(completed&&prior?.continueStory&&prior.briefing===pendingBriefing){departMission();return}
    resumeMusic();focusMenuControl(state==='briefing'?$('#briefing-depart-btn'):null,true)
  }
  function trainingNote(type,payload={}){
    if(!trainingSession)return;
    const seen=trainingSession.observed,first=!seen.has(type);seen.add(type);if(payload.type)seen.add(`${type}:${payload.type}`);if(payload.color)seen.add(`${type}:${payload.type||''}:${payload.color}`);
    if(type==='shot'&&payload.color)seen.add(`shot:${payload.color}`);
    if(type==='podBlock'&&trainingSession.id==='mount'&&(seen.has('deployed')||player.pod.mode==='deployed')){trainingController?.tick(0,{x:player.x,y:player.y,podMode:player.pod.mode,dockSide:player.pod.dockSide,dose:player.dose});seen.add('mountBlock');enemyShots.length=0}
    if(first&&type==='armorHit'&&trainingSession.id==='cores'&&miniBoss){miniBoss.weakOpen=false;miniBoss.weakTelegraph=.52;miniBoss.weakTimer=0;miniBoss.coreAperture=0}
    trainingController?.note(type,payload)
  }
  function beginTrainingPractice(){
    if(!window.STARFIGHTER_TRAINING_SANDBOX)return false;
    trainingSession={id:'move',clock:0,shotClock:0,observed:new Set()};settings.clearCombat=true;
    $('#game-shell').dataset.training='true';$('#tree-btn').hidden=true;$('#art-inspect-btn').hidden=true;
    state='playing';show('');return true;
  }
  function setupTrainingLesson(id){
    if(!trainingSession)return;
    reset(CLASSIC_RULESET);bossLab=true;bossLabLevel=false;bossLabMini=false;bossLabEpic=false;runActive=false;runMode='story';wave=1;miniBossSpawned=true;stageIntro=0;stageHazardClock=999;stageApexIntro=-1;
    trainingSession={id,clock:0,shotClock:0,observed:new Set()};$('#loot-toast').textContent='';player.x=155;player.y=H/2;player.hp=player.maxHp=3;player.inv=0;player.shield=0;player.skillPoints=0;
    if(['mount','spectrum','support','delta','cores'].includes(id)){player.pod.owned=true;player.pod.mode='docked';player.pod.dockSide=player.pod.returnSide='front';player.laserColor='red';player.laserLevel=1;player.pod.x=player.x+50;player.pod.y=player.y}
    if(id==='delta')player.dose=80;
    if(id==='cores'){
      makeMiniBoss();Object.assign(miniBoss,{x:455,y:H/2,intro:0,cool:999,clock:0,weakOpen:false,weakTimer:999,coreAperture:0,flight:{phase:'hold',time:0,rest:999,duration:1,leg:0,vx:0,vy:0}});
      player.pod.owned=false;player.laserColor=null;player.laserLevel=0
    }
    state='playing';show('');$('#hud').classList.remove('hidden');playLevelMusic(1);hud()
  }
  function flightBinding(action){
    if(action==='move'&&inputDevice!=='touch')return inputDevice==='controller'?'Left stick':['up','left','down','right'].map(inputLabel).join(' ');
    return inputLabel(action);
  }
  function openFlightGuide(id){
    if(!fieldGuide||trainingSession?.id!=='first-flight')return;
    trainingSession.resumeFromRadio=state==='playing';
    if(trainingSession.resumeFromRadio)canvas.focus?.({preventScroll:true});
    if(['arc','hangar'].includes(id))openFieldGuide({category:'gear',query:'Guns'});
    else if(['dose','delta'].includes(id))openFieldGuide({category:'combat',query:'DOSE'});
    else if(['missiles','guards'].includes(id))openFieldGuide({category:'pickups'});
    else if(['force','mount','rear','blue','yellow'].includes(id))openFieldGuide({category:'force'});
    else openFieldGuide({category:'combat'});
  }
  function drawFlightPreview(canvas,cue){
    const c=canvas.getContext?.('2d');if(!c)return;
    const w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);
    if(cue.supplies){
      c.save();c.scale(1.5,1.5);
      cue.supplies.forEach((p,i)=>drawPickupSprite({...p,x:w/1.5*(i+1)/(cue.supplies.length+1),y:h/3},c));c.restore();return;
    }
    if(cue.id==='delta'){
      c.save();c.strokeStyle='#ffdb75';c.fillStyle='#fff0a8';c.lineWidth=3;
      for(const radius of [17,25]){c.beginPath();c.arc(w/2,h/2,radius,0,Math.PI*2);c.stroke();}
      c.beginPath();c.moveTo(63,23);c.lineTo(48,43);c.lineTo(59,43);c.lineTo(56,58);c.lineTo(73,36);c.lineTo(62,36);c.fill();c.restore();return;
    }
    if(cue.id==='cores'){
      const bossArt=miniBossSpriteFor(0);
      if(bossArt.ready){c.drawImage(bossArt,0,0,bossArt.naturalWidth/4,bossArt.naturalHeight/4,2,1,w-4,h-2);return;}
    }
    const pod=['rear','mount'].includes(cue.id),tile=pod?1:0;
    if(!pod){c.save();c.translate(w/2,h/2);const ready=paintFighter(c,skinIndex(),0,0,true);c.restore();if(ready)return}
    if(!atlasCell(0,tile,w/2,h/2,pod?64:100,pod?64:78,1,'none',c)){
      spriteAtlas.addEventListener?.('load',()=>{if(trainingSession?.cue===cue)drawFlightPreview(canvas,cue)},{once:true});
    }
  }
  const flightFormations={
    fire:[0],force:[0],rear:[0],blue:[-75,75],yellow:[-55,65],missiles:[-32,50],arc:[0,-74,74],dose:[0,48],delta:[-58,0,58]
  };
  function flyTrainingFormation(school){
    const id=school.cue.id,lanes=flightFormations[id];if(!lanes)return;
    const lane=clamp(player.y,90,H-90);
    const add=(x,y,speed)=>{
      spawnLevelOneUnit('drone',x,clamp(y,50,H-45),'range');
      const drone=enemies[enemies.length-1];drone.cool=999;drone.speed=speed;drone.hp=drone.maxHp=2;
    };
    if(id==='rear')add(Math.max(17,player.x-135),lane,24);
    const room=id==='delta'?lanes.length:Math.max(0,4-enemies.filter(e=>!e.dead&&e.hp>0).length);
    lanes.slice(0,room).forEach((offset,i)=>add(Math.min(W-26,Math.max(W*.72,player.x+210))+i*25,lane+offset,52+i*8));
  }
  function enterFlightCue(cue){
    const school=trainingSession;if(school?.id!=='first-flight')return;
    school.cue=cue;school.volley=0;school.shotClock=cue.id==='mount'?0:1.6;school.formationClock=5;
    for(const [i,supply] of (cue.supplies||[]).entries()){
      const weaponDemo=cue.id==='blue'||cue.id==='yellow';
      const offset=weaponDemo?-18:(player.y<H/2?1:-1)*(i?64:36);
      const item={...supply,x:Math.min(W-90,player.x+215+i*52),y:clamp(player.y+offset,52,H-46),r:supply.type==='gear'?13:11,spin:0,flightAssistAfter:weaponDemo?1:5};
      if(supply.type==='gear')item.gear=garageParts.made('force',0,[]);
      pickups.push(item);
    }
    if(cue.id==='arc'){player.parts={gun:garageParts.codeOf(garageParts.made('lash',0,[]))};fitRunParts()}
    if(cue.id==='delta'){
      miniBossSpriteFor(0).preload();
      if(player.dose<100)addDose(100-player.dose,{scale:false});
    }
    if(cue.id==='cores'){
      makeMiniBoss();miniBoss.cool=999;miniBoss.weakTimer=3.2;
    }else if(cue.id==='hangar'){
      miniBoss=null;
    }
    flyTrainingFormation(school);
  }
  function updateFirstFlightScene(school,dt){
    if(!school.cue)return;
    const id=school.cue.id;
    school.formationClock-=dt;
    if(flightFormations[id]&&school.formationClock<=0){
      if(enemies.filter(e=>!e.dead&&e.hp>0).length<4)flyTrainingFormation(school);
      school.formationClock=4.8;
    }
    if(school.shotClock>0||!['mount','guards','dose','delta'].includes(id))return;
    const amber=id==='guards'&&school.volley%3===1;
    const targetY=id==='guards'&&!amber?(bitPositions()[0]?.y??player.y):player.y;
    const x=Math.min(W-12,Math.max(W*.72,player.x+260));
    fireFrom(x,targetY,Math.PI,180,5,{damage:1,piercing:amber,warn:amber?.5:0});
    school.volley++;school.shotClock=id==='mount'?1.2:2.1;
  }
  function updateTrainingScene(dt){
    const school=trainingSession;if(!school)return;school.clock+=dt;school.shotClock-=dt;
    if(school.id==='first-flight'){updateFirstFlightScene(school,dt);return;}
    player.x=Math.min(player.x,W*(school.id==='mount'?.4:.58));
    if(player.pod.mode==='deployed')school.observed.add('deployed');
    const has=key=>school.observed.has(key),supply=(type,color)=>{
      const key=color?`pickup:${type}:${color}`:`pickup:${type}`;if(has(key)||pickups.some(p=>!p.dead&&p.type===type&&(!color||p.color===color)))return;
      const item={x:Math.min(510,player.x+110),y:player.y,r:type==='gear'?13:11,type,color,spin:0};
      if(type==='gear')item.gear=garageParts.made('lash',2,['five','bounce']);
      pickups.push(item)
    };
    if(school.id==='force')supply('crystal','red');
    if(school.id==='spectrum'){if(!has('pickup:crystal:blue'))supply('crystal','blue');else if(has('shot:blue'))supply('crystal','yellow')}
    if(school.id==='support'){
      if(!has('pickup:missile'))supply('missile');else if(!has('pickup:bit'))supply('bit');else supply('shield')
    }
    if(school.id==='salvage'&&!has('gear'))supply('gear');
    if(school.id==='fire'&&!enemies.some(e=>!e.dead))enemies.push({x:470,y:H/2,r:17,hp:60,maxHp:60,speed:0,phase:0,cool:999,role:'trainingDummy',originY:H/2,type:'turret',stageStyle:'drift',threat:sectorThreat(1),coolScale:1,c:'#4ef5ff'});
    if(school.id==='spectrum'&&!enemies.some(e=>!e.dead))enemies.push({x:480,y:H*.32,r:14,hp:60,maxHp:60,speed:0,phase:0,cool:999,role:'trainingDummy',originY:H*.32,type:'drone',stageStyle:'drift',threat:sectorThreat(1),coolScale:1,c:'#4ef5ff'});
    if(school.shotClock<=0){
      let origin=null,target=null;
      if(school.id==='mount'&&player.pod.owned&&!has('mountBlock')){origin={x:620,y:player.y};target={x:player.x,y:player.y}}
      if(school.id==='delta'&&player.dose<100&&!has('delta')){origin={x:570,y:player.y};target={x:player.x,y:player.y}}
      if(school.id==='support'&&player.bits>0&&!has('bitBlock')){const bit=bitPositions()[0];origin={x:570,y:bit.y};target=bit}
      else if(school.id==='support'&&player.shield>0&&has('bitBlock')&&!has('shieldHit')){origin={x:Math.max(20,player.x-100),y:player.y};target=player}
      if(origin){const angle=Math.atan2(target.y-origin.y,target.x-origin.x);enemyShots.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*210,vy:Math.sin(angle)*210,r:5,damage:1})}
      school.shotClock=school.id==='delta'?.28:.8
    }
  }
  function trainingTick(dt){
    if(!trainingSession)return;trainingController?.tick(dt,{x:player.x,y:player.y,precision:player.focus,podMode:player.pod.mode,dockSide:player.pod.dockSide,laserColor:player.laserColor,dose:player.dose,paused:state!=='playing'||document.hidden});
    if(!trainingSession||trainingSession.id==='first-flight')return;
    hudText('level','FLIGHT SCHOOL');hudText('loot-count','PRACTICE · NO SAVED REWARDS');hudText('mission-status','SAFE SIMULATOR · FOLLOW THE LESSON');$('#art-inspect-btn').hidden=true;$('#tree-btn').hidden=true
  }
  function finishTrainingPractice(result){
    if(!window.STARFIGHTER_TRAINING_SANDBOX||!trainingSession)return;
    trainingController?.close();clearInput();pauseMusic();sfx.setMuted(true);trainingSession=null;$('#game-shell').dataset.training='false';$('#hud').classList.add('hidden');state='menu';
    if(window.parent!==window)window.parent.postMessage({type:'starfighter-flight-school-finished',completed:!!result.completed},window.location.origin);
    else{state='menu';goMenu()}
  }
  function initializeFlightSchool(){
    if(!window.STARFIGHTER_TRAINING_SANDBOX){trainingController?.close();trainingController=null;$('#game-shell').dataset.training='false';if($('#training-menu-btn'))$('#training-menu-btn').onclick=()=>openFlightSchool(false,'full');return}
    if(!window.StarfighterTraining)return;
    trainingController=window.StarfighterTraining.create({root:$('#game-shell'),begin:beginTrainingPractice,setupLesson:setupTrainingLesson,enterFlightCue,drawFlightPreview,flightBinding,openFlightGuide,finish:finishTrainingPractice,pauseToggle:pause,formatLesson:formatInputLesson,isPractice:()=>!!trainingSession&&['playing','paused'].includes(state),isPaused:()=>state==='paused'||document.hidden});
    const course=typeof URLSearchParams==='function'&&new URLSearchParams(window.location.search).get('course')==='intro'?'intro':'full';
    trainingController.start({continueStory:false,course})
  }
  addEventListener('message',event=>{
    if(window.STARFIGHTER_TRAINING_SANDBOX&&event.source===window.parent&&event.origin===window.location.origin&&event.data?.type==='starfighter-ui-text-save-result'){uiText.setSaveResult({value:event.data.value,saved:event.data.saved===true});return}
    if(window.STARFIGHTER_TRAINING_SANDBOX&&event.source===window.parent&&event.origin===window.location.origin&&event.data?.type==='starfighter-controls-save-result'){controlsUI?.setSaveResult({saved:event.data.saved===true});return}
    if(!trainingFrame||event.source!==trainingFrame.contentWindow||event.origin!==window.location.origin)return;
    if(event.data?.type==='starfighter-ui-text-changed'&&window.StarfighterUiText.choices.includes(event.data.value)){const result=uiText.set(event.data.value);trainingFrame.contentWindow?.postMessage?.({type:'starfighter-ui-text-save-result',value:result.value,saved:result.saved},window.location.origin);return}
    if(event.data?.type==='starfighter-controls-changed'){
      if(!bindingsAPI.save({setItem(){}},event.data.bindings).saved)return;
      const result=applyControlBindings(event.data.bindings);trainingFrame.contentWindow?.postMessage?.({type:'starfighter-controls-save-result',saved:result.saved},window.location.origin);return;
    }
    if(event.data?.type==='starfighter-flight-school-finished')closeFlightSchool(!!event.data.completed)
  });
  function restartCurrentRun(){if(retryLastCheckpoint())return;restartRunFromStart()}
  function restartRunFromStart(){if(trainingSession){trainingController?.retry?.();return}if(weaponStudyActive()&&weaponStudy.gun){startGunLab(weaponStudy.gun.item,weaponStudy.target,weaponStudy.pod?.item,weaponStudy.hull?.item);return}if(weaponStudyActive()){startWeaponLab(weaponStudy.mode,weaponStudy.target);return}if(bossLab&&boss?.precisionExposure){startPrecisionBreachLab();return}if(bossLabMini){startMiniBossLab(bossLabIndex);return}if(bossLab&&storyLevel){const s=storyLevel;startStoryLab(false,s.stage.story==='vigil'?(s.zone===3?vigilPack.TIME.room:s.zone===2?vigilPack.TIME.garden:0):s.stage.story==='tether'?s.zone===2?tetherPack.TIME.seat:0:s.panes.some(Boolean)?kitePack.TIME.garden:0,s.stage.story);return}bossLab?(bossLabLevel?startLevelLab(bossLabIndex):bossLabEpic?startEpicBossLab(bossLabIndex,bossLabRunAll):startBossLab(bossRotation[bossLabIndex],bossLabRunAll)):start(runMode,runStartWave,runRuleset,runStory)}
  const editingTarget=target=>target?.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]');
  addEventListener('keydown',e=>{
    if($('#skin-shop').open)return;
    if(theater?.active)return;
    if(menuMusicStates.has(state))resumeMusic();
    if(state==='art'){if(e.code==='Escape'||e.code==='F2'){e.preventDefault();closeArtInspection()}return}
    if(e.code==='F2'&&!e.repeat&&bossLab&&!trainingSession&&!fieldGuide?.isOpen){e.preventDefault();openArtInspection();return}
    if($('#flight-deck')?.open||$('#controls-dialog')?.open||fieldGuide?.isOpen)return;
    setInputDevice('keyboard');
    if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'&&state!=='playing'){e.preventDefault();if(!e.repeat)menuBack();return}
    if(editingTarget(e.target))return;
    if(e.target?.closest?.('button')&&['Space','Enter'].includes(e.code))return;
    const actions=bindingsAPI.actionsForKey(controlBindings,e.code);
    if(e.repeat&&(!keys.has(e.code)||actions.some(action=>['pause','force','mount','delta','mouse','tree'].includes(action))||e.code==='KeyN'))return;
    if(state==='playing'){keys.add(e.code);if(actions.length||['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()}
    if(actions.includes('pause')&&['playing','paused'].includes(state)){e.preventDefault();pause();return}
    if(actions.includes('force'))togglePod();if(actions.includes('mount'))togglePodMount();if(actions.includes('delta'))activateDelta();if(actions.includes('mouse'))toggleMouse();
    if(e.code==='KeyN'&&!actions.length&&bossLab&&!trainingSession&&state==='playing')skipBossLabSegment();
    if(!actions.length&&!e.repeat&&state==='playing'&&weaponStudyActive()&&weaponStudy.gun)swapTestPart(e.code);
    if(actions.includes('tree')&&!trainingSession){if(state==='playing')openSkillTree();else if(state==='skilltree')backFromPerks()}
  });
  addEventListener('keyup',e=>{const wasHeld=keys.delete(e.code);if(wasHeld&&controlBindings.keyboard.fire.includes(e.code)&&!chargeKeyHeld()&&!mouse.firing)releaseCharge()});
  $('#pause-btn').onclick=pause;
  $('#story-mode-btn').onclick=()=>selectRunMode('story');$('#rush-mode-btn').onclick=()=>selectRunMode('rush');$('#load-game-btn').onclick=loadGame;$('#missions-menu-btn').onclick=openMissionSelect;$('#mission-back-btn').onclick=goMenu;$('#complete-retry-btn').onclick=()=>start(runMode,runStartWave,runRuleset,runStory);$('#complete-menu-btn').onclick=goMenu;
  $('#start-btn').onclick=start;$('#profiles-menu-btn').onclick=openProfiles;$('#profiles-back-btn').onclick=goMenu;$('#new-game-btn').onclick=newGame;$('#retry-btn').onclick=restartCurrentRun;$('#restart-run-btn').onclick=restartFromLoss;$('#resume-btn').onclick=pause;$('#restart-btn').onclick=restartFromPause;
  $('#restart-run-btn').onblur=resetLossRestart;
  $('#restart-run-btn').onkeydown=$('#restart-btn').onkeydown=e=>{if(e.repeat&&e.key==='Enter')e.preventDefault()};
  $('#restart-btn').onblur=()=>{if(state==='paused'&&$('#restart-btn').dataset.armed==='true')renderPause()};$('#pause-menu-btn').onclick=goMenu;$('#menu-btn').onclick=goMenu;$('#garage-menu-btn').onclick=openGarage;$('#garage-btn').onclick=openGarage;$('#garage-launch-btn').onclick=start;$('#garage-back-btn').onclick=leaveGarage;$('#boss-lab-menu-btn').onclick=()=>openBossLab();$('#boss-lab-all-btn').onclick=()=>startBossLab(0,true);$('#boss-lab-breach-btn').onclick=startPrecisionBreachLab;
  $('#jackal-solo-btn').onclick=()=>startCounterattackLab(2);$('#jackal-pair-btn').onclick=()=>startCounterattackLab(4);
  $('#bell-tender-btn').onclick=startBellTenderLab;$('#iris-scarab-btn').onclick=()=>startCounterattackLab(5);
  $('#splice-moth-btn').onclick=()=>startCounterattackLab(7);
  garageView=garageParts.mount(document,{place:placeName,changed:garageChanged});
  gunLab=window.StarfighterGunParts?.mountLab(document,{pods:window.StarfighterPodParts,hulls:window.StarfighterHullParts,fly:(gun,pod,hull)=>startGunLab(gun,undefined,pod,hull)})||null;$('#epic-boss-lab-all-btn').onclick=()=>startEpicBossLab(0,true);$('#boss-lab-back-btn').onclick=goMenu;$('#sound-btn').onclick=()=>{muted=!muted;storage.setItem('starfighterMuted',muted);soundtrack.muted=muted;applyMusicVolume();sfx.setMuted(muted);if(!muted)resumeMusic();$('#sound-btn').textContent=`SOUND: ${muted?'OFF':'ON'}`};$('#mouse-btn').onclick=toggleMouse;$('#tree-btn').onclick=()=>{if(state==='playing')openSkillTree()};$('#tree-continue').onclick=closeSkillTree;
  initPaint();
  $('#garage-save-btn').onclick=()=>{profile.name=($('#profile-name').value.trim()||'LAST SIGNAL PILOT').slice(0,20);saveProfile();renderGarage();renderProfileMenu();$('#profile-save-status').textContent='PROFILE SAVED'};
  $('#start-btn').onclick=launchNewRun;$('#garage-launch-btn').onclick=launchFromGarage;$('#briefing-depart-btn').onclick=departMission;$('#briefing-back-btn').onclick=closeMissionBriefing;$('#upgrade-garage-btn').onclick=openRoundGarage;$('#tree-garage-btn').onclick=openRoundGarage;$('#complete-garage-btn').onclick=openGarage;
  $('#briefing-training-btn').onclick=()=>chooseBriefingIntro(true);$('#briefing-skip-intro-btn').onclick=()=>chooseBriefingIntro(false);$('#briefing-empty-garage-btn').onclick=()=>chooseBriefingGarage(true);$('#briefing-keep-garage-btn').onclick=()=>chooseBriefingGarage(false);
  $('#garage-intro-prev-btn').onclick=()=>moveGarageIntro(-1);$('#garage-intro-next-btn').onclick=()=>moveGarageIntro(1);$('#garage-intro-skip-btn').onclick=finishGarageIntro;
  const audioMixer=$('#audio-mixer'),musicSlider=$('#music-volume'),sfxSlider=$('#sfx-volume');function syncAudioMixer(){musicSlider.value=Math.round(musicVolume*100);sfxSlider.value=Math.round(sfxVolume*100);$('#music-volume-value').textContent=`${musicSlider.value}%`;$('#sfx-volume-value').textContent=`${sfxSlider.value}%`}$('#audio-btn').onclick=()=>{if(state==='playing')pause();audioMixer.classList.toggle('open');resetMenuNavigation();focusMenuControl(audioMixer.classList.contains('open')?musicSlider:null,true)};musicSlider.addEventListener('input',()=>{musicVolume=musicSlider.value/100;applyMusicVolume();storage.setItem('starfighterMusicVolume',musicVolume);$('#music-volume-value').textContent=`${musicSlider.value}%`});sfxSlider.addEventListener('input',()=>{sfx.setVolume(sfxSlider.value/100);storage.setItem('starfighterSfxVolume',sfxVolume);$('#sfx-volume-value').textContent=`${sfxSlider.value}%`});syncAudioMixer();
  // Opt-in Spotify music (spotify.js, SPOTIFY.md). The module is not even loaded, and nothing is contacted, until the player presses
  // CONNECT SPOTIFY (or signed in on an earlier visit). Raw browser storage only: never saves, exports or the performance log.
  // Spotify yields the soundtrack only while it is really playing; every failure hands the music back. Inert in Flight School.
  function syncSpotifyAway(){spotifyCtl?.setAway(document.hidden||!!trainingFrame)}
  function onSpotifyChange(){const hold=!!spotifyCtl?.takesMusic;if(hold===spotifyHeld)return;spotifyHeld=hold;if(hold)pauseMusic();else resumeMusic()}
  function initSpotify(){
    const group=$('#spotify-group');if(!group)return;
    if(window.STARFIGHTER_TRAINING_SANDBOX){group.hidden=true;const mini=$('#spotify-mini');if(mini)mini.hidden=true;return}
    const raw={getItem:key=>{try{return window.localStorage.getItem(key)}catch{return null}},setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>{try{window.localStorage.removeItem(key)}catch{}}};
    const tag=releaseNumber?`?v=${releaseNumber}`:'';
    const redirect=$('#spotify-redirect');try{if(redirect)redirect.textContent=new URL('spotify-callback.html',window.location.href).href}catch{}
    let loading=null;
    const load=()=>loading||(loading=new Promise((resolve,reject)=>{
      const make=()=>{try{spotifyCtl=window.StarfighterSpotify.create({window,document,storage:raw,onChange:onSpotifyChange});spotifyCtl.bind(document);spotifyCtl.setLevel(musicVolume,muted);syncSpotifyAway();resolve(spotifyCtl)}catch(error){reject(error)}};
      if(window.StarfighterSpotify)return make();
      const script=document.createElement('script');script.src='spotify.js'+tag;script.onload=make;script.onerror=()=>reject(new Error('Spotify module missing'));document.head.append(script);
    }).catch(()=>{loading=null;const status=$('#spotify-status');if(status)status.textContent='Spotify is not included in this build. The game music keeps playing.';return null}));
    $('#spotify-connect')?.addEventListener('click',()=>{if(!spotifyCtl)load().then(ctl=>ctl?.connect())});
    $('#spotify-copy')?.addEventListener('click',()=>{if(!spotifyCtl)load().then(ctl=>ctl?.copyRedirect?.())});
    if(raw.getItem('starfighterSpotifyOn')==='1')load().then(ctl=>ctl?.restore());
  }
  initSpotify();
  // The studio card holds the menu music while it plays. A click or key can enable the sting if autoplay is blocked.
  // Flight School practice and ?nointro go straight to the game.
  const cinemaLink=!window.STARFIGHTER_TRAINING_SANDBOX&&window.location?.search?.match(/[?&](theater|cinema|storyboards)(?:&|$)/)?.[1];
  const storyRequested=!window.STARFIGHTER_TRAINING_SANDBOX&&fieldGuide&&/[?&]story(?:&|$)/.test(window.location?.search||'');
  function initStudioIntro(){
    const cover=$('#studio-intro');if(!cover)return;
    if(storyRequested||cinemaLink&&theater){cover.hidden=true;return}
    const module=window.StarfighterStudioIntro;
    if(window.STARFIGHTER_TRAINING_SANDBOX||!module||/[?&]nointro(?:[=&]|$)/.test(String(window.location?.search||''))){cover.hidden=true;return}
    const intro=module.create({window,document,cover,calm:!!settings.reducedMotion||!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
      volume:()=>muted?0:module.stingGain*clamp(sfxVolume/.82,0,1.25)*SFX.mixGain,
      onDone(){introActive=false;padFrame=gamepadController?.requireNeutral?.()||emptyPadFrame();resumeMusic()}});
    if(!intro){cover.hidden=true;return}
    introActive=true;intro.start();
  }
  function suspendPlay(){holdRadio();if(state==='playing'&&!theater?.active)pause();else clearInput();pauseMusic()}
  addEventListener('blur',()=>{inputFocused=false;suspendPlay()});
  addEventListener('focus',()=>{inputFocused=true;sfx.setMuted(muted||document.hidden);resumeMusic()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){suspendPlay();sfx.setMuted(true)}else{sfx.setMuted(muted);resumeMusic()}syncSpotifyAway()});
  addEventListener('pagehide',()=>{inputFocused=false;suspendPlay();sfx.c?.suspend?.().catch(()=>{})});
  addEventListener('pageshow',()=>{inputFocused=true;sfx.setMuted(muted||document.hidden);resumeMusic()});
  // Browsers may defer title music until the first click or key press.
  document.addEventListener('pointerdown',e=>{const finger=e.pointerType==='touch';if(finger)inputFocused=true;setInputDevice(finger?'touch':'keyboard');if(theater?.active)return;if(menuMusicStates.has(state))resumeMusic();if(e.target.closest?.('button'))sfx.menu()});
  // Enter, Space and the controller press a button without a pointer, so their click count is zero.
  document.addEventListener('click',e=>{if(e.detail===0&&!theater?.active&&e.target.closest?.('button'))sfx.menu()},true);
  $('#sound-btn').textContent=`SOUND: ${muted?'OFF':'ON'}`;
  controlsUI=window.StarfighterControlsUI.create({host:$('#controls-dialog'),getBindings:()=>controlBindings,
    onChange:applyControlBindings,
    onCaptureChange:()=>clearInput(),onClose:()=>{clearInput();onboardingController?.tick(0);focusMenuControl(controlsReturnFocus,true)}});
  gamepadController=window.StarfighterGamepad.create({getGamepads:()=>{if(typeof window.navigator?.getGamepads!=='function')throw new Error('Gamepad API unavailable');return window.navigator.getGamepads()},getBindings:()=>controlBindings.controller,
    onDisconnect:()=>{const active=inputDevice==='controller'||padFrame.fire;padFrame=emptyPadFrame();if(active){if(state==='playing')pause();else clearInput();if(player)systemToast('CONTROLLER DISCONNECTED // INPUT CLEARED','#ffd166')}}});
  // A touch screen stands in for the controller, so fingers use the same flight rules (touch-controls.js).
  function touchStatus(){
    const film=theater?.active&&theater.element.dataset.flight==='on'&&theater.element,lesson=trainingSession&&['synergy','progression'].includes(trainingController?.lessonId);
    return{film,busy:theater?.active?theater.element.dataset.view==='film'&&theater.element.dataset.paused!=='true':state==='playing',seated:!theater?.active&&(['playing','paused'].includes(state)||state==='skilltree'&&!pendingUpgrade),flying:film?film.dataset.paused!=='true':state==='playing'&&!theater?.active&&!lesson&&!introActive&&!trainingFrame,
      pod:!!player?.pod?.owned,podOut:player?.pod?.mode==='deployed',delta:player?.dose>=100&&!deltaLocked(),perks:!bossLab&&(streamlined()?!!runProgression?.perks?.length:!!player?.skillsSpent),lab:trainingSession||!bossLab?'':weaponStudyActive()&&weaponStudy.gun?'parts':'skip'}
  }
  touchUI=touchAPI?.create({gamepad:gamepadController,status:touchStatus,pause:()=>{if(state==='playing')pause()},back:()=>trainingFrame?closeFlightSchool(false):menuBack(),
    wake(){resumeMusic();sfx.init()},dropCharge(){if(player)player.charge=0;padFrame={...padFrame,fire:false};sfx.stopCharge()},
    lab:act=>act==='skip'?skipBossLabSegment():(act==='colors'?['Digit4','Digit5','Digit6']:[act]).forEach(swapTestPart)})||null;
  if(touchUI)gamepadController=touchUI;
  for(const id of['controls-menu-btn','controls-pause-btn','controls-manual-btn'])$('#'+id).onclick=openControls;
  updateControlHints();
  renderProfileMenu();$('#mouse-btn').textContent=`MOUSE FLIGHT: ${mouse.move?'ON':'OFF'}`;
  if(!window.STARFIGHTER_TRAINING_SANDBOX){
    theater=window.StarfighterTheater?.create({
      host:$('#game-shell'),calm:()=>settings.reducedMotion,muted:()=>muted,
      mute:value=>{if(value!==muted)$('#sound-btn').click()},
      audio:()=>({context:sfx.init(),music:spotifyHeld?0:musicVolume,fx:sfxVolume*SFX.mixGain}),
      input:()=>({actions:code=>bindingsAPI.actionsForKey(controlBindings,code),label:inputLabel,keys:id=>inputDevice==='touch'?inputLabel(id):(controlBindings[inputDevice][id]||[]).slice(0,2).map(inputDevice==='controller'?bindingsAPI.labelButton:bindingsAPI.labelKey).join(' / '),device:inputDevice,mouse:mouse.move}),
      enter(){clearInput();pauseMusic()},
      leave(){last=0;clearInput();resumeMusic()}
    });
    if(theater){
      $('#theater-btn').hidden=false;
      $('#theater-btn').onclick=()=>theater.library();
      $('#briefing-film').onclick=()=>{
        const active=pendingBriefing;if(active?.mode!=='story')return;
        theater.play(0,0,false,()=>{if(active===pendingBriefing)active.watched=true});
      }
    }
  }
  reset();state='menu';initializeOnboarding();initializeFlightSchool();initStudioIntro();if(!trainingSession)resumeMusic();
  if(cinemaLink&&theater){
    if(cinemaLink==='storyboards')theater.board(0);
    else if(cinemaLink==='cinema')theater.play(0,0,true);
    else theater.library()
  }else if(storyRequested)openFieldGuide({category:'story'});
  requestAnimationFrame(loop)
})();
