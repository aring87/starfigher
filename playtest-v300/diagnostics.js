/* Opt-in, local-only performance and combat diagnostics for playtests.
 *
 * When switched on in Flight Manual, this records frame timing, hitch context, memory
 * samples and script errors in memory, autosaves a compact copy to this browser
 * profile, and exports it ONLY when the player presses SAVE FILE or COPY TEXT.
 * Nothing is sent anywhere. Combat hooks accept a fixed allowlist of equipped stat
 * rolls, intrinsic IDs and numeric combat measurements; no inventory, saves, names,
 * file paths or page address. Every public method swallows its own errors so diagnostics
 * can never interrupt the game loop. It is inert (and its controls hidden) inside the
 * isolated Flight School practice document. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterDiagnostics=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const SCHEMA=1,ENABLED_KEY='starfighterDiagnostics',SESSIONS_KEY='starfighterDiagnosticsSessions';
  // The outer schema remains 1: old performance sessions are retained verbatim.
  // New sessions add measurementVersion:2 and an optional combat.schema:1 block.
  const LIMITS=Object.freeze({recent:100,worst:40,encounters:120,errors:20,heap:240,sessions:5,storedBytes:150000,
    combatGroups:512,combatSources:1024,combatEvents:160,combatBuilds:128,combatBuildSnapshots:128,combatPhases:80,combatActiveTargets:256});
  // A hitch is an interval of two or more 60 Hz frames, or one frame whose own work is long.
  // Intervals up to GAP_MS are real stalls and are recorded (a 3 s freeze is the most important hitch to see).
  // Longer gaps mean sleep or a debugger; hidden pages reset the clock explicitly (see listen()).
  const SLOW_INTERVAL_MS=34,SLOW_WORK_MS=20,GAP_MS=10000,MARK_WINDOW_MS=5000,AUTOSAVE_MS=20000,HEAP_MS=15000;
  const PRIVACY='Frame timing, errors and combat totals, including equipped gear rolls, intrinsic IDs, run perks and build stats. No saves, names, file paths or page address. Stored on this computer and exported only by the player; nothing is sent automatically.';
  const round=(value,digits=1)=>{const p=10**digits;return Math.round(value*p)/p};
  const clip=(value,limit=200)=>String(value??'').slice(0,limit);
  const fileOnly=value=>clip(String(value||'').split(/[?#]/)[0].split(/[\\/]/).pop(),80);
  const hist=(step,max)=>({step,counts:new Uint32Array(Math.ceil(max/step)+1),total:0});
  function add(h,value){const i=Math.min(h.counts.length-1,Math.max(0,Math.floor(value/h.step)));h.counts[i]++;h.total++}
  function quantile(h,q){
    if(!h.total)return null;const target=Math.max(1,Math.ceil(h.total*q));let run=0;
    for(let i=0;i<h.counts.length;i++){run+=h.counts[i];if(run>=target)return round(i*h.step,2)}
    return null;
  }
  function sparse(h){const out=[];for(let i=0;i<h.counts.length;i++)if(h.counts[i])out.push([round(i*h.step,2),h.counts[i]]);return out}
  const stats=(h,max)=>({count:h.total,p50:quantile(h,.5),p95:quantile(h,.95),p99:quantile(h,.99),max:round(max,2),histogram:sparse(h)});
  const MODES=new Set(['story','rush','replay','dev','dev-lab','unknown']);
  const KINDS=new Set(['enemy','mini','boss','epic']);
  const SOURCES=new Set(['fighter','charge','beam','force-red','force-blue','force-yellow','bit','missile','force-contact','delta','other']);
  const EVENT_SOURCES=new Set([...SOURCES,'ablative','second-chance','projectile','contact','beam','hazard','toxin','unknown','red','blue','yellow']);
  const OUTCOMES=new Set(['killed','escaped','phase-clear','abandoned','contact','scripted']);
  const EVENTS=new Set(['fire','player-damage','shield-hit','force-block','bit-block','delta','pickup','retry','refit','reward','run-start','run-end','evade','guard','core-break','precision-prime','precision-open']);
  const REASONS=new Set(['recording-start','run-start','run-end','new-game','load-game','retry','checkpoint','checkpoint-load','mission','encounter','phase','refit','reward','perk','perk-choice','recovery','repair','shield','dose','complete','story','rush','replay','pickup','gear','gear-pickup','combat-pickup','delta-used','run-complete','death','mode-change','stage-start','stage-end','boss-start','mini-start','epic-start','run-reset','resume','garage-apply','reward-change','encounter-start','encounter-end']);
  const INTRINSICS=new Set(['arc','siege','core','null','sync','recovery','capacitor','ablative','scavenger','phase','vector','siphon','shepherd','relay']);
  const PERKS=new Set(['precisionRelay','coreSurge','bitReclaimer','secondChance','fieldNanites','deltaReserve']);
  const PAIRS=new Set(['absorptionCircuit','chargedBastion','salvageMomentum','rearGuard']);
  const ALIGNMENTS=new Set(['VANGUARD','AEGIS','VECTOR']);
  const ROLLS=['damagePct','chargePct','critPct','weakPct','hull','shields','evadePct','speedPct','profilePct','podDamagePct','podSize'];
  const EFFECTIVE=['damage','chargeDamage','shieldedChargeBonus','chargeSpeed','critChance','weakDamage','podDamage','missileDamage','missileGuidance','redForce','blueForce','blueVelocity','yellowForce','yellowGuidance','speed','r','rate','gun','maxHp','evade','doseGain','podMove','rearForce','signalPower','gearMagnet','lootSurgeDuration','lootSurgePower','lootSurgeStrength','lootSurge','lootInvulnerability','weakBreakDose','weakOverdrive','bitDose','podBlockDose','shieldDose','surplusDose','podRadius','chargeSeconds','beamDamagePerSecond','beamPeakDamagePerSecond','beamCoolingSeconds','beamSustainSeconds','beamRampSeconds'];
  const TRANSIENT=new Set(['lootSurgeStrength','lootSurge','ablativeReady','secondChanceReady']);
  const ROLES=new Set(['sine','escort','pincerTop','pincerBottom','cross','command','lancer','anchor','arc','stagger','drone','wing','turret','sentry','interceptor','wake-jackal','bell-tender','iris-scarab','splice-moth']);
  const PICKUPS=new Set(['crystal','red','blue','yellow','missile','bit','shield','gear','common','uncommon','rare','super','superrare','exotic','repair','dose','perk','recovery']);
  const number=(value,min=0,max=1e9)=>typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):null;
  const choice=(value,values,fallback=null)=>values.has(value)?value:fallback;
  const numericFields=(value,fields)=>{const out={};if(value&&typeof value==='object')for(const field of fields){const n=number(value[field]);if(n!==null)out[field]=n}return out};
  const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value)}return value};
  const cloneData=value=>JSON.parse(JSON.stringify(value));
  function sanitizeBuild(raw){
    if(!raw||typeof raw!=='object')return null;
    const equipment=[],equipmentKnown=raw.equipmentKnown===true;
    // The fitted gun, pod and hull, as name/color/extras. Anything that does not look like that is left out.
    const parts={};for(const slot of ['gun','pod','hull']){const code=raw.parts?.[slot];parts[slot]=typeof code==='string'&&/^[a-z]{3,12}\/[0-4]\/[a-z+]{0,40}$/.test(code)?code:null}
    for(const slot of equipmentKnown?['weapon','armor','engine','pod']:[]){
      const item=(Array.isArray(raw.equipment)?raw.equipment.find(item=>item?.slot===slot):raw.equipment?.[slot]);
      if(!item||typeof item!=='object')continue;
      const rarity=typeof item.rarity==='number'?number(item.rarity,0,4):choice(item.rarity,new Set(['common','uncommon','rare','super','superrare','exotic']));
      equipment.push({slot,rarity,power:number(item.power,0,10000),intrinsic:choice(item.intrinsic,INTRINSICS),alignment:choice(item.alignment,ALIGNMENTS),stats:numericFields(item.stats,ROLLS)});
    }
    const sets=[];for(const alignment of ALIGNMENTS){const row=Array.isArray(raw.sets)?raw.sets.find(row=>row?.alignment===alignment):null;if(row)sets.push({alignment,count:Math.floor(number(row.count,0,4)||0)})}
    const perks=Array.isArray(raw.perks)?[...new Set(raw.perks.filter(id=>PERKS.has(id)))].slice(0,3):[];
    const pairs=Array.isArray(raw.pairs)?[...new Set(raw.pairs.filter(id=>PAIRS.has(id)))].slice(0,4):[];
    const effective=numericFields(raw.effective,EFFECTIVE);for(const key of ['podAuto','salvageRepair','ablativeOwned','ablativeReady','secondChance','secondChanceReady'])if(typeof raw.effective?.[key]==='boolean')effective[key]=raw.effective[key];
    const arsenal=numericFields(raw.arsenal,['forceLevel','missiles','bits']);arsenal.forceColor=choice(raw.arsenal?.forceColor,new Set(['red','blue','yellow']));arsenal.weaponVariant=choice(raw.arsenal?.weaponVariant,new Set(['standard','arc','siege','core','vigil','null','sync','beam']));
    const resources=numericFields(raw.resources,['hp','maxHp','shields','dose']);
    return{mode:choice(raw.mode,MODES,'unknown'),mission:number(raw.mission,1,10),diagnostic:raw.diagnostic===true,runId:number(raw.runId,0,1e9),ruleset:choice(raw.ruleset,new Set(['streamlined-v1','classic-v1'])),equipmentKnown,equipmentBasis:equipmentKnown?'applied':'checkpoint-unknown',parts,equipment,perks,sets:equipmentKnown?sets:[],pairs:equipmentKnown?pairs:[],effective,arsenal,resources};
  }
  function combatState(){return{seconds:0,run:0,currentBuild:0,nextBuild:0,nextSnapshot:0,nextTarget:0,active:0,targets:new WeakMap(),groups:new Map(),sources:new Map(),eventTotals:new Map(),eventCounts:{},contexts:new Map(),builds:[],buildSnapshots:[],buildKeys:new Map(),phases:[],events:[],
    totals:{seen:0,killed:0,escaped:0,phaseClears:0,abandoned:0,contact:0,scripted:0,mixedBuildTargets:0,mixedBuildKills:0,hits:0,attemptedDamage:0,damage:0,unappliedDamage:0},
    dropped:{activeTargets:0,targetGroups:0,sourceGroups:0,eventGroups:0,contexts:0,events:0,builds:0,buildSnapshots:0,phases:0,untrackedHits:0,invalidHits:0,invalidSteps:0,storageBuilds:0,storageBuildSnapshots:0,storagePhases:0,storageEvents:0,storageSources:0,storageGroups:0,storageEventGroups:0,storageContexts:0}}}
  function combatSnapshot(c){
    const roundFields=row=>Object.fromEntries(Object.entries({...row,...(typeof row.damage==='number'?{hpRemoved:row.damage}:{})}).map(([key,value])=>[key,typeof value==='number'?round(value,4):value]));
    return{schema:1,clock:'simulation-seconds',seconds:round(c.seconds,4),run:c.run,currentBuild:c.currentBuild,
      totals:roundFields(c.totals),groups:[...c.groups.values()].map(roundFields),sources:[...c.sources.values()].map(roundFields),
      eventTotals:[...c.eventTotals.values()].map(roundFields),eventCounts:cloneData(c.eventCounts),contexts:[...c.contexts.values()].map(roundFields),builds:cloneData(c.builds),buildSnapshots:cloneData(c.buildSnapshots),phases:c.phases.map(roundFields),events:cloneData(c.events),dropped:{...c.dropped},activeTargets:c.active,
      notes:'Damage is actual HP removed, not attempted output. Kill times exclude escaped, contact, scripted and abandoned targets. Phase clears are reported separately. Diagnostic contexts are not campaign balance evidence.'};
  }
  const newSession=(id,startedAt,startNow)=>({id,startedAt,startNow,frames:0,visibleMs:0,interval:hist(1,200),draw:hist(.25,50),update:hist(.25,50),
    max:{interval:0,draw:0,update:0},slow:{ms34:0,ms50:0,ms100:0,work20:0},recent:[],worst:[],encounters:new Map(),marks:{},heap:[],errors:[],errorCount:0,combat:combatState()});
  function serialize(s,now){
    const encounters={};
    for(const[key,e]of s.encounters)encounters[key]={frames:e.frames,meanInterval:round(e.intervalSum/Math.max(1,e.frames),2),meanDraw:round(e.drawSum/Math.max(1,e.frames),2),
      meanUpdate:round(e.updateSum/Math.max(1,e.frames),2),slow34:e.slow34,slow50:e.slow50,worstInterval:round(e.worstInterval,1),worstDraw:round(e.worstDraw,1)};
    const used=s.heap.map(h=>h.usedMB);
    return{schema:SCHEMA,id:s.id,startedAt:s.startedAt,durationSec:round((now-s.startNow)/1000,1),playedSec:round(s.visibleMs/1000,1),frames:s.frames,
      interval:stats(s.interval,s.max.interval),draw:stats(s.draw,s.max.draw),update:stats(s.update,s.max.update),
      slow:{...s.slow,perMinuteOver34:s.visibleMs?round(s.slow.ms34/(s.visibleMs/60000),2):0},
      encounters,marks:{...s.marks},heap:{samples:s.heap.slice(),firstMB:used[0]??null,lastMB:used.at(-1)??null,maxMB:used.length?Math.max(...used):null},
      worst:s.worst.slice(),recent:s.recent.slice(),errorCount:s.errorCount,errors:s.errors.slice(),measurementVersion:2,combat:combatSnapshot(s.combat)};
  }
  function create(options={}){
    const win=options.window||null,doc=options.document||win?.document||null,store=options.storage||null,sandbox=!!options.sandbox;
    const now=options.now||(()=>win?.performance?.now?.()??Date.now()),version=clip(options.version||'dev',24);
    let enabled=false,session=null,previous=[],contextFn=null,keyFn=null,settingsFn=null,envFn=null,buildFn=null;
    let lastFrame=0,lastHeap=0,lastSave=0,marks={},listening=false;
    const guard=(fn,fallback)=>{try{return fn()}catch{return fallback}};
    const read=key=>guard(()=>store?.getItem(key),null);
    const write=(key,value)=>guard(()=>{store?.setItem(key,value);return true},false);
    const recording=()=>enabled&&!sandbox&&!!session;
    function captureBuild(reason='encounter'){
      if(!recording())return null;
      return guard(()=>{
        const value=sanitizeBuild(buildFn?.());if(!value)return null;
        const c=session.combat,why=choice(reason,REASONS,'encounter');
        // Configuration identity deliberately excludes resources, location and
        // temporary readiness/timers. Repeated pickups cannot consume build IDs.
        const stableEffective=Object.fromEntries(Object.entries(value.effective).filter(([key])=>!TRANSIENT.has(key)));
        const signature=JSON.stringify({ruleset:value.ruleset,parts:value.parts,equipmentKnown:value.equipmentKnown,equipment:value.equipment,perks:[...value.perks].sort(),sets:value.sets,pairs:[...value.pairs].sort(),effective:stableEffective,arsenal:value.arsenal});
        let id=c.buildKeys.get(signature);
        if(!id){
          id=++c.nextBuild;c.buildKeys.set(signature,id);c.builds.push(freeze({id,t:round(c.seconds,4),reason:why,run:c.run,...value}));
          if(c.builds.length>LIMITS.combatBuilds){const expired=c.builds.shift();for(const[key,build]of c.buildKeys)if(build===expired.id){c.buildKeys.delete(key);break}c.dropped.builds++}
        }
        c.currentBuild=id;c.currentContext={build:id,run:c.run,mode:value.mode,mission:value.mission,diagnostic:value.diagnostic};
        c.buildSnapshots.push(freeze({snapshotId:++c.nextSnapshot,t:round(c.seconds,4),reason:why,...c.currentContext,runId:value.runId,resources:value.resources,transient:Object.fromEntries(Object.entries(value.effective).filter(([key])=>TRANSIENT.has(key)))}));
        if(c.buildSnapshots.length>LIMITS.combatBuildSnapshots){c.buildSnapshots.shift();c.dropped.buildSnapshots++}
        return id;
      },null);
    }
    function step(dt){
      if(!recording())return false;
      return guard(()=>{
        const c=session.combat;
        if(!(typeof dt==='number'&&Number.isFinite(dt)&&dt>0&&dt<=1)){c.dropped.invalidSteps++;return false}
        if(!c.started){c.started=true;if(!c.currentBuild)captureBuild('recording-start')}
        c.seconds+=dt;
        const row=contextGroup(context());if(row)row.seconds+=dt;return true;
      },false);
    }
    const context=()=>session.combat.currentContext||{build:0,run:session.combat.run,mode:'unknown',mission:null,diagnostic:false};
    function targetMeta(raw={}){
      const kind=choice(raw.kind,KINDS);if(!kind)return null;
      const type=typeof raw.type==='number'?number(raw.type,0,99):choice(raw.type,new Set(['drone','wing','turret','guardian']),'unknown');
      return{...context(),kind,type,phase:Math.floor(number(raw.phase,1,4)||1),role:choice(raw.role,ROLES),maxHp:number(raw.maxHp)};
    }
    const contextKey=meta=>[meta.run,meta.build,meta.mode,meta.mission,Number(meta.diagnostic)].join(':');
    const targetKey=meta=>[contextKey(meta),meta.kind,meta.type,meta.phase,meta.role||''].join(':');
    function contextGroup(meta){
      const c=session.combat,key=contextKey(meta);let row=c.contexts.get(key);
      if(!row){if(c.contexts.size>=LIMITS.combatGroups){c.dropped.contexts++;return null}row={...meta,seconds:0,seen:0,killed:0,escaped:0,phaseClears:0,abandoned:0,contact:0,scripted:0,hits:0,attemptedDamage:0,damage:0,unappliedDamage:0};c.contexts.set(key,row)}return row;
    }
    function targetGroup(meta){
      const c=session.combat,key=targetKey(meta);let group=c.groups.get(key);
      if(!group){
        if(c.groups.size>=LIMITS.combatGroups){c.dropped.targetGroups++;return null}
        group={...meta,seen:0,killed:0,escaped:0,phaseClears:0,abandoned:0,contact:0,scripted:0,mixedBuildKills:0,hits:0,attemptedDamage:0,damage:0,unappliedDamage:0,killEngagedSec:0,killSeenSec:0,killTimed:0,killDamage:0,phaseEngagedSec:0,phaseSeenSec:0,phaseTimed:0,phaseDamage:0};c.groups.set(key,group);
      }
      return group;
    }
    function trackTarget(target,raw={}){
      if(!recording()||!target||typeof target!=='object')return false;
      return guard(()=>{
        const c=session.combat,meta=targetMeta(raw);if(!meta)return false;
        const old=c.targets.get(target);
        if(old&&!old.finished){
          if(old.meta.kind===meta.kind&&old.meta.type===meta.type&&old.meta.phase===meta.phase)return true;
          finishTarget(target,'phase-clear');
        }else if(old&&old.meta?.phase===meta.phase)return false;
        if(c.active>=LIMITS.combatActiveTargets){c.dropped.activeTargets++;return false}
        const entry={id:++c.nextTarget,meta,seen:c.seconds,firstHit:null,damage:0,finished:false,group:targetGroup(meta),context:contextGroup(meta)};
        c.targets.set(target,entry);c.active++;c.totals.seen++;if(entry.group)entry.group.seen++;if(entry.context)entry.context.seen++;return true;
      },false);
    }
    function hitTarget(target,raw={}){
      if(!recording()||!target||typeof target!=='object')return false;
      return guard(()=>{
        const c=session.combat,entry=c.targets.get(target);if(!entry||entry.finished){c.dropped.untrackedHits++;return false}
        const before=number(raw.before),after=number(raw.after),attempted=number(raw.attempted);
        if(before===null||after===null||attempted===null){c.dropped.invalidHits++;return false}
        const damage=Math.min(before,Math.max(0,before-after)),unappliedDamage=Math.max(0,attempted-damage),source=choice(raw.source,SOURCES,'other'),zone=choice(raw.zone,new Set(['body','armor','core','protected']),'body');
        if(damage>0&&entry.firstHit===null)entry.firstHit=c.seconds;entry.damage+=damage;
        const impact={...entry.meta,...context()},same=contextKey(impact)===contextKey(entry.meta);
        if(!same&&!entry.mixedBuild){entry.mixedBuild=true;c.totals.mixedBuildTargets++}
        const group=same?entry.group:targetGroup(impact),buildContext=same?entry.context:contextGroup(impact);
        const addHit=row=>{row.hits++;row.attemptedDamage+=attempted;row.damage+=damage;row.unappliedDamage+=unappliedDamage};
        addHit(c.totals);if(group)addHit(group);if(buildContext)addHit(buildContext);
        const key=[targetKey(impact),source,zone].join(':');let row=c.sources.get(key);
        if(!row){if(c.sources.size>=LIMITS.combatSources){c.dropped.sourceGroups++;return true}row={...impact,source,zone,hits:0,attemptedDamage:0,damage:0,unappliedDamage:0};c.sources.set(key,row)}addHit(row);return true;
      },false);
    }
    function finishTarget(target,outcome='abandoned'){
      if(!recording()||!target||typeof target!=='object')return false;
      return guard(()=>{
        const c=session.combat,entry=c.targets.get(target);if(!entry||entry.finished||!OUTCOMES.has(outcome))return false;
        entry.finished=true;c.active=Math.max(0,c.active-1);
        const finishedMeta={...entry.meta,...context()},same=contextKey(finishedMeta)===contextKey(entry.meta);
        if(!same&&!entry.mixedBuild){entry.mixedBuild=true;c.totals.mixedBuildTargets++}
        const group=same?entry.group:targetGroup(finishedMeta),buildContext=same?entry.context:contextGroup(finishedMeta);
        const field=outcome==='phase-clear'?'phaseClears':outcome;c.totals[field]++;if(group)group[field]++;if(buildContext)buildContext[field]++;
        if(entry.mixedBuild&&outcome==='killed'){c.totals.mixedBuildKills++;if(group)group.mixedBuildKills++}
        const seenSec=Math.max(0,c.seconds-entry.seen),engagedSec=entry.firstHit===null?null:Math.max(0,c.seconds-entry.firstHit);
        if((outcome==='killed'||outcome==='phase-clear')&&group&&engagedSec!==null&&!entry.mixedBuild){
          const prefix=outcome==='killed'?'kill':'phase';group[prefix+'Timed']++;group[prefix+'EngagedSec']+=engagedSec;group[prefix+'SeenSec']+=seenSec;group[prefix+'Damage']+=entry.damage;
        }
        if(entry.meta.kind!=='enemy'){
          c.phases.push({...entry.meta,target:entry.id,finishBuild:finishedMeta.build,mixedBuild:!!entry.mixedBuild,seenAt:round(entry.seen,4),firstHitAt:entry.firstHit===null?null:round(entry.firstHit,4),finishedAt:round(c.seconds,4),seenSec:round(seenSec,4),engagedSec:engagedSec===null?null:round(engagedSec,4),damage:round(entry.damage,4),outcome});
          if(c.phases.length>LIMITS.combatPhases){c.phases.shift();c.dropped.phases++}
        }
        return true;
      },false);
    }
    function event(name,raw={}){
      if(!recording()||!EVENTS.has(name))return false;
      return guard(()=>{
        const c=session.combat;
        if(name==='run-start'){c.run++;c.currentContext=null;captureBuild('run-start')}
        const amount=number(raw.amount)??1,source=choice(raw.source,EVENT_SOURCES),type=choice(raw.type,PICKUPS),reason=REASONS.has(raw.reason)||PERKS.has(raw.reason)?raw.reason:null,meta=context();
        const part=(name==='precision-prime'||name==='precision-open')&&Number.isInteger(raw.part)&&raw.part>=0&&raw.part<16?raw.part:null;
        const target=part!==null?targetMeta(raw.target):null,signature=target?{kind:target.kind,type:target.type,phase:target.phase}:null;
        const details={...meta,name,amount,...(source?{source}:{}),...(type?{type}:{}),...(reason?{reason}:{}),...(part!==null?{part}:{}),...(signature?{target:signature}:{})};
        const summary=c.eventCounts[name]||(c.eventCounts[name]={count:0,amount:0});summary.count++;summary.amount+=amount;
        const key=[contextKey(meta),name,source||'',type||'',reason||'',part??'',signature?.kind||'',signature?.type??'',signature?.phase??''].join(':');let row=c.eventTotals.get(key);
        if(!row){if(c.eventTotals.size>=LIMITS.combatSources)c.dropped.eventGroups++;else{row={...details,count:0,amount:0};c.eventTotals.set(key,row)}}if(row){row.count++;row.amount+=amount}
        c.events.push({t:round(c.seconds,4),...details});if(c.events.length>LIMITS.combatEvents){c.events.shift();c.dropped.events++}
        return true;
      },false);
    }
    function loadPrevious(){
      const list=guard(()=>JSON.parse(read(SESSIONS_KEY)||'[]'),[]);
      return(Array.isArray(list)?list:[]).filter(s=>s&&typeof s==='object'&&s.schema===SCHEMA&&Number.isFinite(s.id)).slice(-(LIMITS.sessions-1));
    }
    function persist(){
      if(!store||!session)return false;
      return guard(()=>{
        let list=cloneData([...previous,serialize(session,now())].slice(-LIMITS.sessions)),text=JSON.stringify(list);
        if(text.length>LIMITS.storedBytes){list=list.map(s=>({...s,recent:[]}));text=JSON.stringify(list)}
        while(text.length>LIMITS.storedBytes&&list.length>1){list.shift();text=JSON.stringify(list)}
        // Preserve numerical aggregates before detail. Pruning only affects the
        // stored copy, never live measurements; missing detail has explicit counts.
        const compactCombat=(field,dropField,keep=0)=>{
          if(text.length<=LIMITS.storedBytes)return;
          for(const s of list)if(s.combat&&Array.isArray(s.combat[field])){
            const rows=s.combat[field],removed=Math.max(0,rows.length-keep);if(!removed)continue;
            s.combat[field]=keep?rows.slice(-keep):[];s.combat.dropped[dropField]=(s.combat.dropped[dropField]||0)+removed;
          }
          text=JSON.stringify(list);
        };
        compactCombat('events','storageEvents');compactCombat('buildSnapshots','storageBuildSnapshots',32);compactCombat('phases','storagePhases');
        compactCombat('sources','storageSources',160);compactCombat('eventTotals','storageEventGroups',160);compactCombat('groups','storageGroups',200);
        if(text.length>LIMITS.storedBytes){list=list.map(s=>({...s,worst:s.worst?.slice(0,12)||[],heap:s.heap?{...s.heap,samples:s.heap.samples?.slice(-24)||[]}:s.heap}));text=JSON.stringify(list)}
        compactCombat('sources','storageSources');compactCombat('eventTotals','storageEventGroups',80);compactCombat('groups','storageGroups',80);compactCombat('contexts','storageContexts',120);
        compactCombat('builds','storageBuilds',64);compactCombat('buildSnapshots','storageBuildSnapshots');compactCombat('groups','storageGroups');compactCombat('eventTotals','storageEventGroups');
        compactCombat('contexts','storageContexts',60);compactCombat('builds','storageBuilds',16);
        // An oversized external hitch context must not defeat the storage limit.
        if(text.length>LIMITS.storedBytes){list=list.map(s=>({...s,worst:[]}));text=JSON.stringify(list)}
        if(text.length>LIMITS.storedBytes)return false;
        return write(SESSIONS_KEY,text);
      },false);
    }
    // Errors raised by the optional Spotify player are never recorded: the log must hold no Spotify data of any kind.
    const fromSpotify=event=>/spotify|scdn\.co/i.test(`${event?.message||''} ${event?.filename||''} ${event?.error?.message||''} ${event?.reason?.message||event?.reason||''}`);
    function onError(event){
      if(!enabled||!session||guard(()=>fromSpotify(event),false))return;
      guard(()=>{
        session.errorCount++;if(session.errors.length>=LIMITS.errors)return;
        session.errors.push({t:round((now()-session.startNow)/1000,1),message:clip(event?.message||event?.error?.message||event?.reason?.message||event?.reason),file:fileOnly(event?.filename),line:Number.isFinite(event?.lineno)?event.lineno:null});
      });
    }
    function listen(){
      if(listening||!win?.addEventListener)return;listening=true;
      win.addEventListener('error',onError);win.addEventListener('unhandledrejection',onError);
      win.addEventListener('pagehide',()=>{if(enabled)persist()});
      doc?.addEventListener?.('visibilitychange',()=>{if(doc.visibilityState==='hidden'){lastFrame=0;if(enabled)persist()}});
    }
    function start(){
      previous=loadPrevious();
      const t=now();session=newSession((previous.at(-1)?.id||0)+1,new Date().toISOString(),t);
      lastFrame=0;lastHeap=lastSave=t;marks={};listen();
    }
    function sinceMarks(t){
      const out={};for(const name of Object.keys(marks)){const dt=t-marks[name];if(dt>=0&&dt<=MARK_WINDOW_MS)out[name]=Math.round(dt)}
      return out;
    }
    function recordSlow(event){
      session.recent.push(event);if(session.recent.length>LIMITS.recent)session.recent.shift();
      const score=Math.max(event.interval,event.draw,event.update),w=session.worst;
      let at=w.length;while(at>0&&Math.max(w[at-1].interval,w[at-1].draw,w[at-1].update)<score)at--;
      if(at<LIMITS.worst){w.splice(at,0,event);if(w.length>LIMITS.worst)w.pop()}
    }
    function frame(nowMs,updateMs,drawMs){
      if(!enabled||sandbox||!session)return;
      guard(()=>{
        const previousFrame=lastFrame;lastFrame=nowMs;if(!previousFrame)return;
        const interval=nowMs-previousFrame;if(!(interval>0)||interval>GAP_MS)return;
        const s=session,u=Math.max(0,+updateMs||0),d=Math.max(0,+drawMs||0);
        s.frames++;s.visibleMs+=interval;add(s.interval,interval);add(s.draw,d);add(s.update,u);
        if(interval>s.max.interval)s.max.interval=interval;if(d>s.max.draw)s.max.draw=d;if(u>s.max.update)s.max.update=u;
        let key=clip(guard(()=>keyFn?.(),'')||'unknown',48),e=s.encounters.get(key);
        if(!e){if(s.encounters.size>=LIMITS.encounters)key='other',e=s.encounters.get(key);if(!e){e={frames:0,intervalSum:0,drawSum:0,updateSum:0,slow34:0,slow50:0,worstInterval:0,worstDraw:0};s.encounters.set(key,e)}}
        e.frames++;e.intervalSum+=interval;e.drawSum+=d;e.updateSum+=u;if(interval>e.worstInterval)e.worstInterval=interval;if(d>e.worstDraw)e.worstDraw=d;
        if(interval>=SLOW_INTERVAL_MS){s.slow.ms34++;e.slow34++}if(interval>=50){s.slow.ms50++;e.slow50++}if(interval>=100)s.slow.ms100++;
        if(d>=SLOW_WORK_MS||u>=SLOW_WORK_MS)s.slow.work20++;
        if(interval>=SLOW_INTERVAL_MS||d>=SLOW_WORK_MS||u>=SLOW_WORK_MS)
          recordSlow({t:round((nowMs-s.startNow)/1000,1),interval:round(interval,1),draw:round(d,1),update:round(u,1),key,sinceMark:sinceMarks(nowMs),ctx:guard(()=>contextFn?.(),null)});
        if(nowMs-lastHeap>=HEAP_MS){
          lastHeap=nowMs;const memory=win?.performance?.memory;
          if(memory&&Number.isFinite(memory.usedJSHeapSize)&&s.heap.length<LIMITS.heap)s.heap.push({t:round((nowMs-s.startNow)/1000,0),usedMB:round(memory.usedJSHeapSize/1048576,1),totalMB:round((memory.totalJSHeapSize||0)/1048576,1)});
        }
        if(nowMs-lastSave>=AUTOSAVE_MS){lastSave=nowMs;persist()}
      });
    }
    function environment(){
      const nav=win?.navigator||{},scr=win?.screen||{};
      return{userAgent:clip(nav.userAgent,240),cpuThreads:nav.hardwareConcurrency??null,deviceMemoryGB:nav.deviceMemory??null,
        screen:[scr.width??null,scr.height??null],window:[win?.innerWidth??null,win?.innerHeight??null],pixelRatio:win?.devicePixelRatio??null,
        ...(guard(()=>envFn?.(),null)||{})};
    }
    function snapshot(){
      const t=now();
      return{schema:SCHEMA,app:'Starfighter: Last Signal',build:version,generatedAt:new Date().toISOString(),privacy:PRIVACY,environment:environment(),
        settings:guard(()=>settingsFn?.(),null)||{},recording:enabled,sessions:[...previous,...(session?[serialize(session,t)]:[])]};
    }
    const safeSnapshot=()=>guard(snapshot,{schema:SCHEMA,app:'Starfighter: Last Signal',build:version,privacy:PRIVACY,recording:enabled,sessions:[]});
    const exportText=()=>guard(()=>JSON.stringify(safeSnapshot(),null,1),'{}');
    function fileName(){
      const d=new Date(),p=n=>String(n).padStart(2,'0');
      return `starfighter-diagnostics-${version}-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
    }
    function download(text,name){
      if(options.download)return options.download(text,name);
      return guard(()=>{
        const blob=new win.Blob([text],{type:'application/json'}),url=win.URL.createObjectURL(blob),link=doc.createElement('a');
        link.href=url;link.download=name;link.style.display='none';doc.body.append(link);link.click();link.remove();
        win.setTimeout(()=>win.URL.revokeObjectURL(url),2000);return true;
      },false);
    }
    function save(){if(sandbox)return null;return guard(()=>{persist();const text=exportText(),name=fileName();return{ok:!!download(text,name),name,bytes:text.length}},null)}
    async function copy(){
      if(sandbox)return false;const text=exportText();
      try{if(win?.navigator?.clipboard?.writeText){await win.navigator.clipboard.writeText(text);return true}}catch{}
      return guard(()=>{
        const area=doc.createElement('textarea');area.value=text;area.style.position='fixed';area.style.opacity='0';doc.body.append(area);area.select();
        const ok=doc.execCommand('copy');area.remove();return !!ok;
      },false);
    }
    function setEnabled(value){
      if(sandbox)return false;value=!!value;
      if(value&&!enabled){enabled=true;write(ENABLED_KEY,'1');start()}
      else if(!value&&enabled){persist();enabled=false;write(ENABLED_KEY,'0')}
      return enabled;
    }
    function clear(){
      previous=[];guard(()=>store?.removeItem(SESSIONS_KEY));
      if(enabled){const t=now();session=newSession(1,new Date().toISOString(),t);lastFrame=0;marks={}}else session=null;
    }
    function describe(){
      if(sandbox)return'Not available in practice.';
      if(!enabled)return previous.length?`Off. ${previous.length} earlier session${previous.length===1?'':'s'} stored on this computer.`:'Off. Turn on before playing, then send the saved file with your feedback.';
      const s=session,c=s.combat;return`Recording: ${s.frames} frames, ${s.slow.ms34} hitches over 34 ms, worst ${round(s.max.interval,0)} ms. Combat: ${round(c.seconds,0)}s, ${c.totals.killed} kills, ${c.builds.length} build snapshots.${previous.length?` ${previous.length} earlier session${previous.length===1?'':'s'} kept.`:''}`;
    }
    function bind(document=doc){
      const find=id=>guard(()=>document?.getElementById(id),null),group=find('diagnostics-group'),box=find('diagnostics-enabled'),status=find('diagnostics-status');
      let hold=0;const say=(text,keep=false)=>{if(status)status.textContent=text;if(keep)hold=now()+8000};
      if(sandbox){if(group)group.hidden=true;return false}
      const privacy=find('diagnostics-privacy')||group?.querySelector?.('p:not([id])');if(privacy)privacy.textContent=PRIVACY;
      if(box){box.checked=enabled;box.addEventListener?.('change',()=>{box.checked=setEnabled(box.checked);say(describe())})}
      find('diagnostics-save')?.addEventListener?.('click',()=>{const r=save();say(r?.ok?`Saved ${r.name} (${Math.max(1,Math.round(r.bytes/1024))} KB). Send it with your feedback.`:'Could not save a file. Try COPY TEXT instead.',true)});
      find('diagnostics-copy')?.addEventListener?.('click',async()=>say(await copy()?'Copied. Paste it into a message or a text file.':'Could not copy. Try SAVE FILE instead.',true));
      find('diagnostics-clear')?.addEventListener?.('click',()=>{clear();say('Cleared. '+describe(),true)});
      // Keep the live counts fresh while Flight Manual is open, without overwriting a recent button message.
      win?.setInterval?.(()=>{if(!status||now()<hold)return;const text=describe();if(status.textContent!==text)status.textContent=text},2000);
      say(describe());return true;
    }
    if(!sandbox&&read(ENABLED_KEY)==='1'){enabled=true;start()}
    return{
      get active(){return enabled&&!sandbox},get enabled(){return enabled},get sandbox(){return sandbox},
      setEnabled(value){return guard(()=>setEnabled(value),false)},frame,idle(){lastFrame=0},
      mark(name){if(enabled&&!sandbox)guard(()=>{marks[clip(name,24)]=now();if(session)session.marks[clip(name,24)]=(session.marks[clip(name,24)]||0)+1})},
      setContext(context){contextFn=typeof context==='function'?context:null},setKey(fn){keyFn=typeof fn==='function'?fn:null},
      setSettings(fn){settingsFn=typeof fn==='function'?fn:null},setEnvironment(fn){envFn=typeof fn==='function'?fn:null},
      setBuild(fn){buildFn=typeof fn==='function'?fn:null},captureBuild,step,trackTarget,hitTarget,finishTarget,event,
      snapshot:safeSnapshot,exportText,save,copy,clear(){return guard(clear)},describe(){return guard(describe,'Diagnostics unavailable.')},bind(document){return guard(()=>bind(document),false)},persist,fileName,
    };
  }
  return Object.freeze({create,schema:SCHEMA,limits:LIMITS,slowIntervalMs:SLOW_INTERVAL_MS,slowWorkMs:SLOW_WORK_MS,keys:Object.freeze({enabled:ENABLED_KEY,sessions:SESSIONS_KEY})});
});
