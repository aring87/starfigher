/* Presentation for the three-slot run track and one-time recovery services.
 * Resource changes, reward validation and persistence belong to the game.
 */
(function(root,factory){
  'use strict';
  const model=typeof module==='object'&&module.exports?require('./run-progression.js'):root?.StarfighterRunProgression;
  const api=factory(model);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterRunRewardsUI=api;
})(typeof window==='object'?window:null,function(model){
  'use strict';
  const roles={precisionRelay:'CORE PRECISION',coreSurge:'CORE MOBILITY',bitReclaimer:'ACTIVE DEFENSE',secondChance:'EMERGENCY DEFENSE',fieldNanites:'RECOVERY',deltaReserve:'PICKUP ECONOMY'};
  const format=value=>Number(Number(value).toFixed(1)).toString();
  const precise=(value,digits=2)=>Number(Number(value).toFixed(digits)).toString();
  const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
  // Flight-deck symbols use the same 48-unit grid on recovery and perk cards.
  const symbols={
    repair:'M9 11 24 5 39 11V25L34 35 24 43 14 35 9 25ZM21 13H27V20H34V26H27V33H21V26H14V20H21Z',
    shield:'M6 10 24 4 42 10V22Q40 35 24 44Q8 35 6 22ZM12 15 24 11 36 15V22Q35 30 24 37Q13 30 12 22ZM24 11V37',
    dose:'M24 5 45 41H3ZM24 16 35 35H13ZM5 31 12 19M43 31 36 19',
    precisionRelay:'M5 18V8H15M33 8H43V18M43 30V40H33M15 40H5V30M24 11 37 24 24 37 11 24ZM20 24H28M24 20V28',
    coreSurge:'M6 13 18 24 6 35M18 8 34 24 18 40M30 10 44 24 30 38',
    bitReclaimer:'M24 15 33 24 24 33 15 24ZM9 15A17 17 0 0 1 39 16M39 33A17 17 0 0 1 9 32M4 19H13V28H4ZM35 20H44V29H35Z',
    secondChance:'M6 19A18 18 0 1 1 7 33M5 10V20L15 17M24 14V34M14 24H34',
    fieldNanites:'M24 4 33 9V19L24 24 15 19V9ZM15 19 6 24V34L15 39 24 34V24L33 19 42 24V34L33 39 24 34M20 14H28M24 10V18',
    deltaReserve:'M24 5 43 37H5ZM24 16 32 31H16ZM12 43H36'
  };
  function symbol(doc,card,id){
    const mark=add(doc,card,'span','reward-symbol');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.3"><path d="'+symbols[id]+'"/></svg>';
  }
  // Keep an available charge just below 100 visually distinct from a full one.
  const meter=value=>value<100?Math.min(99.99,Number(precise(value))):100;
  function serviceMeter(doc,card,prior,after,total){
    const bar=add(doc,card,'span','reserve-meter');
    bar.setAttribute('aria-hidden','true');
    bar.style.setProperty('--prior',(100*prior/total)+'%');
    bar.style.setProperty('--after',(100*after/total)+'%');
    bar.style.setProperty('--units',String(total===100?10:total));
  }
  const perkFields={precisionRelay:'weakBreakDose',coreSurge:'weakOverdrive',bitReclaimer:'bitDose',secondChance:'secondChance',fieldNanites:'repairOnApex',deltaReserve:'surplusDose'};
  // Describe detached hypothetical perk lists. Never apply effects to a player,
  // consume a reward, or refresh a spent guard while constructing a comparison.
  function perkPreview(perks,id,replaceId,player){
    const before=model.effectConfig(perks),replacementRequired=perks.length>=3&&!replaceId;
    const next=replacementRequired?[id]:replaceId?perks.map(old=>old===replaceId?id:old):[...perks,id];
    const after=model.effectConfig(next),gain=finite(player?.doseGain,1);
    const definitions=[
      ['weakBreakDose','Delta charge / core break','%',true],
      ['weakOverdrive','Core-break Surge',' s',false],
      ['bitDose','Delta charge / Bit block','%',true],
      ['secondChance','Lethal-hit saves / mission','',false],
      ['repairOnApex','Hull repaired / next apex','',false],
      ['surplusDose','Delta charge / surplus kit','%',true]
    ];
    const rows=definitions.filter(([key])=>(!replacementRequired||key===perkFields[id])&&before[key]!==after[key]).map(([key,label,unit,scaled])=>({key,label,unit,before:Number(before[key])*(scaled?gain:1),after:Number(after[key])*(scaled?gain:1)}));
    return{replacementRequired,rows};
  }
  function buildSnapshot(player){
    if(!player)return null;
    const charge=finite(player.chargeSpeed,1);
    return{main:[
      ['Hull',`${format(player.hp)} / ${format(player.maxHp)}`],
      ['Shields',`${format(player.shield||0)} / 4`],
      ['Delta charge',`${meter(player.dose||0)}%`],
      ['Fighter damage',`×${precise(finite(player.damage,1),3)}`],
      ['Force damage',`×${precise(finite(player.podDamage,1),3)}`],
      ['Full charge · base',charge>0?`${precise(1.25/charge)} s`:'—']
    ],details:[
      ['Flight speed · base',`${precise(finite(player.speed,255))} px/s`],
      ['Core damage bonus',`×${precise(finite(player.weakDamage,1),3)}`],
      ['Critical chance',`${precise(finite(player.critChance)*100)}%`],
      ['Delta charge gain',`×${precise(finite(player.doseGain,1),3)}`]
    ]};
  }
  function add(doc,parent,tag,className,text){
    const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;parent.appendChild(node);return node;
  }
  function button(doc,parent,className,text,action){
    const node=add(doc,parent,'button',className,text);node.type='button';node.onclick=action;return node;
  }
  function renderBuildSnapshot(doc,parent,player){
    const snapshot=buildSnapshot(player);if(!snapshot)return;
    const panel=add(doc,parent,'section','reward-build-snapshot');panel.setAttribute('aria-label','Current fighter statistics');
    add(doc,panel,'b','reward-build-title','CURRENT FIGHTER');
    const rows=(target,values)=>{const list=add(doc,target,'dl','reward-build-values');for(const[label,value]of values){const row=add(doc,list,'div','reward-build-stat');add(doc,row,'dt','',label);add(doc,row,'dd','',value)}};
    rows(panel,snapshot.main);
    const details=add(doc,panel,'details','reward-build-details');add(doc,details,'summary','','MORE BUILD STATS');rows(details,snapshot.details);
    add(doc,details,'p','','Base damage multipliers are before charge, Force color and level, rear mounting, critical hits and enemy armor. Temporary Surge is excluded from base flight and charge time.');
    add(doc,details,'p','reward-build-note','These stats include your equipped gear. Return to the Garage if you want to change equipment before departing.');
  }
  function renderPerkPreview(doc,parent,perks,id,replaceId,player){
    const preview=perkPreview(perks,id,replaceId,player),box=add(doc,parent,'span','run-effect-preview');
    add(doc,box,'small','run-effect-heading',replaceId?'BUILD CHANGES':'IF CHOSEN');
    for(const row of preview.rows){const line=add(doc,box,'span','run-effect-row '+(row.after>row.before?'effect-gain':'effect-loss'));line.dataset.effect=row.key;add(doc,line,'span','',row.label);add(doc,line,'b','',`${precise(row.before)}${row.unit} → ${precise(row.after)}${row.unit}`)}
    if(preview.rows.some(row=>row.key==='weakBreakDose'||row.key==='bitDose'||row.key==='surplusDose'))add(doc,box,'small','run-effect-note','Includes your gain multiplier. Maximum charge is 100%.');
    if(id==='coreSurge')add(doc,box,'small','run-effect-note','Surge gives +6% flight and charge speed. A stronger active Surge is kept.');
    if(preview.replacementRequired)add(doc,box,'small','run-effect-note','Preview a swap before committing.');
  }
  function perkContext(id,player,owned){
    if(!player)return'';
    if(id==='bitReclaimer'){
      const bits=Math.max(0,Math.floor(Number(player.bits)||0));
      return bits?`ACTIVE · ${bits} Defense Bit${bits===1?'':'s'} equipped.`:'NEEDS A DEFENSE BIT · Collect one to activate this perk.';
    }
    if(id==='fieldNanites')return owned?'NEXT APEX · Repairs one hull if damaged.': 'STARTS AT YOUR NEXT APEX · Selecting this does not repair hull now.';
    if(id==='secondChance')return owned?(player.secondChanceReady?'READY THIS MISSION · One lethal-hit protection charge.':'USED THIS MISSION · Refreshes at the next mission.'):'READY WHEN SELECTED · One protection charge each mission.';
    return'';
  }
  function addPerkContext(doc,parent,id,player,owned){const text=perkContext(id,player,owned);if(text)add(doc,parent,'span','run-perk-context',text)}
  function renderService({container,player,onChoose,onSkip}){
    const doc=container.ownerDocument||document;
    container.replaceChildren();container.classList.remove('retrofit-cards');container.classList.add('run-service-cards');
    renderBuildSnapshot(doc,container,player);
    const hp=Number(player.hp),maxHp=Number(player.maxHp),shield=Number(player.shield||0),dose=Number(player.dose||0),alive=hp>0;
    const choices=[
      {id:'repair',name:'REPAIR HULL',kind:'repair',effect:'Repair one hull.',context:`Hull ${hp} / ${maxHp} → ${Math.min(maxHp,hp+1)} / ${maxHp}.`,disabled:!alive||hp>=maxHp,unavailable:'HULL FULL'},
      {id:'shield',name:'ADD A SHIELD',kind:'shield',effect:'Add one shield charge, up to four.',context:`Shields ${shield} / 4 → ${Math.min(4,shield+1)} / 4.`,disabled:!alive||shield>=4,unavailable:'SHIELDS FULL'},
      {id:'dose',name:'CHARGE DELTA',kind:'dose',effect:'Add 12% Delta charge, up to 100%.',context:`Delta charge ${meter(dose)}% → ${meter(Math.min(100,dose+12))}%.`,disabled:!alive||dose>=100,unavailable:'DELTA READY'}
    ];
    const allFull=choices.every(choice=>choice.disabled);
    if(allFull)add(doc,container,'p','run-service-note','RESERVES FULL · Your hull, shields and Delta charge are ready.');
    const grid=add(doc,container,'div','run-service-grid');let busy=false;
    const commit=choice=>{if(busy)return;busy=true;for(const node of grid.children)node.disabled=true;skip.disabled=true;if(choice)onChoose(choice);else onSkip?.()};
    for(const choice of choices){
      const card=button(doc,grid,'run-service-choice run-service-'+choice.kind,'',()=>commit(choice.id));card.dataset.service=choice.id;card.disabled=choice.disabled;
      symbol(doc,card,choice.id);
      add(doc,card,'b','run-reward-name',choice.name);
      add(doc,card,'span','run-reward-effect',choice.effect);
      if(choice.id==='repair')serviceMeter(doc,card,hp,Math.min(hp+1,maxHp),maxHp);
      else if(choice.id==='shield')serviceMeter(doc,card,shield,Math.min(shield+1,4),4);
      else serviceMeter(doc,card,dose,Math.min(dose+12,100),100);
      add(doc,card,'span','run-reward-context',choice.context);
      add(doc,card,'span','run-reward-action',choice.disabled?choice.unavailable:'CHOOSE & RESUME MISSION →');
    }
    const skip=button(doc,container,'run-reward-skip',allFull?'RESUME MISSION':'SKIP & RESUME MISSION',()=>commit(null));skip.dataset.service='skip';skip.disabled=!alive;
    return{allFull};
  }
  function renderPerks({container,progress,player,inspect=false,final=false,onChoose,onCompare}){
    if(!model?.catalogue)throw new Error('Load run progression before its reward screen.');
    const doc=container.ownerDocument||document,lookup=new Map(model.catalogue.map(perk=>[perk.id,perk])),contextPlayer=final?null:player;
    const owned=progress.perks||[],offered=!inspect&&progress.pending==='perk'?(progress.offer||[]):[];
    let selected=null,busy=false;
    function choose(newId,oldId){if(busy)return;busy=true;for(const node of container.querySelectorAll('button'))node.disabled=true;onChoose(newId,oldId)}
    function render(){
      container.replaceChildren();container.classList.add('run-perk-screen');
      onCompare?.(selected?lookup.get(selected).name:null);
      container.dataset.view=selected?'replacing':offered.length?'offers':'inspect';
      renderBuildSnapshot(doc,container,player);
      const header=add(doc,container,'div','run-perk-heading');add(doc,header,'b','',`CURRENT BUILD · ${owned.length} / 3 PERKS`);add(doc,header,'span','','LASTS FOR THIS RUN');
      const current=add(doc,container,'div','run-active-perks');
      for(let index=0;index<3;index++){
        const perk=lookup.get(owned[index]),slot=add(doc,current,'article',perk?'run-active-perk filled':'run-active-perk empty');slot.dataset.perkSlot=String(index);
        add(doc,slot,'small','',`SLOT ${index+1}${perk?' · CURRENT':''}`);add(doc,slot,'b','',perk?.name||'OPEN PERK SLOT');
        if(perk&&!selected){add(doc,slot,'p','',perk.description);addPerkContext(doc,slot,perk.id,contextPlayer,true)}
      }
      if(!offered.length){add(doc,container,'p','run-perk-note',final?'This build is complete. Its perks are retained for this run only; recovered gear stays in the Garage.':owned.length?'Your next apex victory offers another perk. Three active perks is the limit; new choices replace an existing perk.':'No run perks chosen yet. Defeat an apex boss to choose your first perk.');return}
      if(selected){
        const incoming=lookup.get(selected),preview=add(doc,container,'div','run-perk-proposal');add(doc,preview,'small','','ADD TO YOUR BUILD');add(doc,preview,'b','',incoming.name);add(doc,preview,'p','',incoming.description);addPerkContext(doc,preview,incoming.id,contextPlayer,false);
        add(doc,container,'p','run-perk-note','Three perks are active. Choose one to replace. Its effect will be removed.');
        const grid=add(doc,container,'div','run-perk-replacements');
        for(const id of owned){const old=lookup.get(id),replacement=button(doc,grid,'run-perk-replace','',()=>choose(selected,id));replacement.dataset.replacePerk=id;replacement.dataset.newPerk=selected;add(doc,replacement,'small','','GIVE UP '+old.name);add(doc,replacement,'span','run-reward-effect',old.description);addPerkContext(doc,replacement,id,contextPlayer,true);renderPerkPreview(doc,replacement,owned,selected,id,contextPlayer);add(doc,replacement,'b','run-reward-action',`REPLACE & DEPART WITH ${incoming.name} →`);replacement.setAttribute('aria-label',`Replace ${old.name} with ${incoming.name} and depart`)}
        const cancel=button(doc,container,'run-reward-skip','BACK TO PERK CHOICES',()=>{const previous=selected;selected=null;render();container.querySelector(`[data-perk="${previous}"]`)?.focus?.({preventScroll:true})});cancel.dataset.cancelReplacement='true';
        return;
      }
      add(doc,container,'p','run-perk-note',owned.length<3?'CHOOSE ONE · Fill an open slot with a new perk.':'CHOOSE ONE · Preview which current perk it would replace.');
      const grid=add(doc,container,'div','run-perk-offers');
      for(const id of offered){
        const perk=lookup.get(id);if(!perk)continue;
        const card=button(doc,grid,'run-perk-choice','',()=>{if(owned.length<3){choose(id);return}selected=id;render();container.querySelector('[data-replace-perk]')?.focus?.({preventScroll:true})});card.dataset.perk=id;
        symbol(doc,card,id);
        add(doc,card,'small','run-reward-label',roles[id]||'RUN PERK');add(doc,card,'b','run-reward-name',perk.name);add(doc,card,'span','run-reward-effect',perk.description);addPerkContext(doc,card,id,contextPlayer,false);renderPerkPreview(doc,card,owned,id,null,contextPlayer);add(doc,card,'em','run-reward-duration','THIS RUN ONLY');add(doc,card,'span','run-reward-action',owned.length<3?'ADD PERK & DEPART →':'CHOOSE REPLACEMENT →');
      }
    }
    render();
    return{get selected(){return selected},clearSelection(){selected=null;render()}};
  }
  return Object.freeze({renderService,renderPerks,perkPreview,buildSnapshot});
});
