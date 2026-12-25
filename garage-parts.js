/* The parts a pilot owns: which mission drops which part, how good a drop can be,
 * and the collection in the Garage. The guns, pods and hulls themselves live in
 * their own three files. The game saves; this file only changes the garage object
 * it is handed. */
(function(root,factory){
  'use strict';const node=typeof module==='object'&&module.exports;
  const api=node?factory(require('./gun-parts.js'),require('./pod-parts.js'),require('./hull-parts.js')):factory(root.StarfighterGunParts,root.StarfighterPodParts,root.StarfighterHullParts);
  if(node)module.exports=api;
  if(root)root.StarfighterGarageParts=api;
})(typeof window==='object'?window:null,function(gunParts,podParts,hullParts){
  'use strict';
  const tiers=gunParts.tiers;
  const slots=Object.freeze([
    {key:'gun',word:'GUN',plain:'PLAIN CANNON',api:gunParts,list:gunParts.guns},
    {key:'pod',word:'POD',plain:'PLAIN POD',api:podParts,list:podParts.pods},
    {key:'hull',word:'HULL',plain:'PLAIN HULL',api:hullParts,list:hullParts.hulls}
  ].map(Object.freeze));
  const all=Object.freeze(slots.flatMap(slot=>slot.list.map(part=>Object.freeze({id:part.id,name:part.name,slot:slot.key}))));
  const known=id=>all.find(part=>part.id===id)||null,slotOf=key=>slots.find(slot=>slot.key===key)||null;

  // What each mission drops. The key is the story level, or the game's own mission number.
  // `main` comes from the boss, or from the people she helped. `second` comes from the elite.
  // Tether Line and Both Engines Out have no fight, so they drop nothing.
  const homes=Object.freeze({
    exodus:{main:'mercy',gift:true},
    1:{main:'lash',second:'force'},2:{main:'saw',second:'peregrine'},3:{main:'razor',second:'bell'},4:{main:'prism',second:'mirror'},
    5:{main:'jaw',second:'living'},6:{main:'heart',second:'hole'},7:{main:'mirror',second:'spore'},
    vigil:{main:'spore',great:true},embassy:{main:'living',great:true},
    8:{main:'bell',second:'prism'},9:{main:'hole',second:'razor'},
    kite:{main:'glass',gift:true},
    10:{main:'any',second:'heart',great:true}
  });
  const homeKey=level=>String(level?.story||level?.wave||'');
  const homeOf=level=>homes[homeKey(level)]||null;
  // Common, Uncommon, Rare, Super Rare, Exotic. The two bosses of the quiet middle and the last one
  // never drop below Rare. A secret boss always drops an Exotic, and it can be any part.
  const odds=Object.freeze({field:[.75,.25,0,0,0],elite:[.5,.32,.14,.04,0],boss:[.34,.33,.22,.09,.02],great:[0,0,.6,.34,.06],secret:[0,0,0,0,1]});
  function pickTier(row,random){let n=random(),tier=0;while(tier<4&&n>=row[tier])n-=row[tier++];while(!row[tier])tier--;return tier}

  // One owned part. Two parts with the same color and extras are the same part, so the code is also its name.
  const codeOf=part=>`${part.part}/${part.tier}/${part.extras.join('+')}`;
  function made(id,tier,extras){
    const part=known(id);if(!part)return null;
    const item=slotOf(part.slot).api.make(id,tier,extras);return{slot:part.slot,part:id,tier:item.tier,extras:[...item.extras]}
  }
  function fromCode(code,slot=null){
    const [id,tier,extras='']=String(typeof code==='string'?code:'').split('/'),part=known(id);
    if(!part||slot&&part.slot!==slot||!/^[0-4]$/.test(tier||''))return null;
    return made(id,Number(tier),extras.split('+'))
  }
  // The shape the three parts files work with.
  const kitItem=part=>part?slotOf(part.slot).api.make(part.part,part.tier,part.extras):null;
  const describe=part=>slotOf(part.slot).api.describe(kitItem(part));

  // What can drop here, for the mission card and the briefing.
  function dropsOf(level){
    const home=homeOf(level);if(!home)return[];
    return[{part:home.main,from:home.gift?'gift':'boss'},...(home.second?[{part:home.second,from:'elite'}]:[])]
  }
  // Where one part comes from, in the order the story reaches those missions.
  const route=['exodus','1','2','3','4','5','6','7','vigil','embassy','8','9','kite','10'];
  function placesOf(id){
    const found=[];
    for(const key of route)for(const from of['main','second'])if(homes[key][from]===id)found.push({level:/^\d/.test(key)?{story:null,wave:Number(key)}:{story:key},from:from==='second'?'elite':homes[key].gift?'gift':'boss'});
    return found
  }
  function roll(level,source,random=Math.random){
    const home=homeOf(level)||homes[10],any=()=>all[Math.floor(random()*all.length)].id;
    let id=source==='secret'?'any':source==='elite'?home.second:source==='field'&&home.second&&random()<.5?home.second:home.main;
    if(!id||id==='any')id=any();
    const row=source==='secret'||source==='field'||source==='elite'?odds[source]:home.great?odds.great:odds.boss,tier=pickTier(row,random),item=slotOf(known(id).slot).api.roll(id,tier,random);
    return{slot:known(id).slot,part:id,tier,extras:[...item.extras]}
  }

  // --- The collection ---------------------------------------------------------
  function fresh(){return{parts:[],fitted:{gun:null,pod:null,hull:null},best:{}}}
  // Reads whatever a save holds and leaves only sound parts. A part keeps its level, which nothing uses yet.
  function read(garage){
    const saved=Array.isArray(garage.parts)?garage.parts:[],parts=new Map();
    for(const entry of saved){
      if(!entry||typeof entry!=='object'||!known(entry.part)||!Number.isInteger(entry.tier)||entry.tier<0||entry.tier>4)continue;
      const part=made(entry.part,entry.tier,Array.isArray(entry.extras)?entry.extras:[]),id=codeOf(part),level=Number.isSafeInteger(entry.level)&&entry.level>=1?entry.level:1,old=parts.get(id);
      parts.set(id,{id,...part,level:Math.max(level,old?.level||1),isNew:entry.isNew===true})
    }
    garage.parts=[...parts.values()];
    const fitted=garage.fitted&&typeof garage.fitted==='object'?garage.fitted:{},best=garage.best&&typeof garage.best==='object'?garage.best:{};
    garage.fitted=Object.fromEntries(slots.map(({key})=>[key,garage.parts.some(part=>part.id===fitted[key]&&part.slot===key)?fitted[key]:null]));
    garage.best={};
    for(const {id} of all){
      const top=Math.max(Number.isInteger(best[id])&&best[id]>=0&&best[id]<=4?best[id]:-1,...garage.parts.filter(part=>part.part===id).map(part=>part.tier));
      if(top>=0)garage.best[id]=top
    }
    return garage
  }
  const ALLOY=[1,2,4,8,16];
  // Puts a drop into the Garage. An exact copy of a part she already has turns into Alloy.
  function keep(garage,drop){
    const part=made(drop.part,drop.tier,drop.extras),id=codeOf(part),before=garage.best[part.part],first=before===undefined,better=!first&&part.tier>before;
    if(garage.parts.some(owned=>owned.id===id)){const alloy=ALLOY[part.tier];garage.materials=(garage.materials||0)+alloy;return{id,part,first:false,better:false,alloy}}
    garage.parts.push({id,...part,level:1,isNew:true});garage.best[part.part]=Math.max(part.tier,before??0);
    return{id,part,first,better,alloy:0}
  }
  function fit(garage,id){const part=garage.parts.find(owned=>owned.id===id);if(!part)return null;garage.fitted[part.slot]=id;part.isNew=false;return part}
  function takeOff(garage,slot){if(slotOf(slot))garage.fitted[slot]=null}
  function fittedPart(garage,slot){return garage.parts?.find(part=>part.id===garage.fitted?.[slot])||null}
  // What the ship flies with, as three short codes. They travel in the run's checkpoint.
  function codes(garage){return Object.fromEntries(slots.map(({key})=>[key,fittedPart(garage,key)?.id||null]))}
  const found=garage=>all.filter(({id})=>garage.best?.[id]!==undefined).length;

  // --- The Garage screen ------------------------------------------------------
  const picture=id=>`assets/parts/${id}.webp?v=282`;
  const source={boss:'from the boss',elite:'from the elite',gift:'as a thank-you'};
  function mount(doc,{place,changed}){
    const at=id=>doc.getElementById(id);
    if(!at('garage-slots'))return null;
    let garage=null,selected=null;
    const add=(parent,tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;parent.appendChild(el);return el};
    const button=(parent,cls,click)=>{const el=add(parent,'button',cls);el.type='button';el.onclick=click;return el};
    const image=(parent,id)=>{const pic=add(parent,'img');pic.src=picture(id);pic.alt='';return pic};
    const owned=id=>garage.parts.filter(part=>part.part===id).sort((a,b)=>b.tier-a.tier||a.id.localeCompare(b.id));
    const placeText=id=>{const list=placesOf(id).map(row=>`${place(row.level)}, ${source[row.from]}`);return list.length?list.join('. ')+'.':''};
    function select(id,focus){
      selected=id;let seen=false;for(const part of garage.parts)if(part.part===id&&part.isNew){part.isNew=false;seen=true}
      draw();if(seen)changed('seen');if(focus)at('garage-part-card').focus?.({preventScroll:true})
    }
    function drawSlots(){
      const box=at('garage-slots');box.replaceChildren();
      for(const slot of slots){
        const part=fittedPart(garage,slot.key),info=part&&describe(part),el=button(box,'garage-slot'+(part?'':' empty'),()=>select(part?.part||slot.list.find(p=>garage.best[p.id]!==undefined)?.id||slot.list[0].id));
        el.dataset.partSlot=slot.key;if(part)image(el,part.part);
        const words=add(el,'span');add(words,'small','',`YOUR ${slot.word}`);const name=add(words,'b','',info?`${info.tier} ${info.name}`:slot.plain);if(info)name.style.color=info.color
      }
    }
    function drawCollection(){
      const box=at('garage-collection');box.replaceChildren();
      for(const slot of slots){
        const row=add(box,'div','garage-row');row.setAttribute('role','group');row.setAttribute('aria-label',`${slot.word}S`);add(row,'h3','',`${slot.word}S`);
        for(const {id,name} of slot.list){
          const best=garage.best[id],have=best!==undefined,cell=button(row,'garage-part'+(have?'':' missing'),()=>select(id,true));
          cell.dataset.part=id;cell.setAttribute('aria-pressed',String(id===selected));image(cell,id);add(cell,'b','',name);
          if(have){const line=add(cell,'small','',tiers[best].name);line.style.color=tiers[best].color}
          else{const first=placesOf(id)[0];add(cell,'small','',first?place(first.level):'')}
          // The line below the name shows the best color she owns, so the tag names the color on the ship if it is another one.
          const worn=fittedPart(garage,slot.key);if(worn?.part===id)add(cell,'i','on',worn.tier===garage.best[id]?'FITTED':`${tiers[worn.tier].name.toUpperCase()} FITTED`);
          else if(garage.parts.some(part=>part.part===id&&part.isNew))add(cell,'i','new','NEW')
        }
      }
    }
    function drawCard(){
      const box=at('garage-part-card'),part=known(selected),info=slotOf(part.slot).api.describe(slotOf(part.slot).api.make(part.id,0)),copies=owned(part.id),best=garage.best[part.id];
      box.replaceChildren();box.style.borderColor=best===undefined?'#3b5364':tiers[best].color;box.classList.toggle('missing',best===undefined);
      const top=add(box,'div','part-top');image(top,part.id);const words=add(top,'div');add(words,'h3','',part.name);add(words,'p','',info.does);add(words,'small','',best===undefined?`Not found yet. ${placeText(part.id)}`:placeText(part.id));
      const list=add(box,'div','part-copies');
      for(const copy of copies){
        const d=describe(copy),on=garage.fitted[copy.slot]===copy.id,row=add(list,'div','part-copy'+(on?' on':'')),text=add(row,'div'),color=add(text,'b','',d.tier);color.style.color=d.color;
        if(d.extras.length||d.gold){const extras=add(text,'ul');for(const line of d.extras)add(extras,'li','',line);if(d.gold)add(extras,'li','gold',d.gold)}else add(text,'p','','No extras at this color.');
        const act=button(row,on?'secondary':'primary',()=>{if(on)takeOff(garage,copy.slot);else fit(garage,copy.id);draw();changed(on?'off':'fit',copy);at('garage-part-card').querySelector?.(`[data-copy="${copy.id}"]`)?.focus?.({preventScroll:true})});
        act.dataset.copy=copy.id;act.textContent=on?'TAKE OFF':'FIT';act.setAttribute('aria-label',`${on?'Take off':'Fit'} ${d.tier} ${d.name}`)
      }
    }
    function draw(){drawSlots();drawCollection();drawCard();at('garage-count').textContent=`${found(garage)} / ${all.length} PARTS FOUND`;at('garage-alloy').textContent=`${garage.materials||0} ALLOY`}
    // `show` puts one part on the card, for example the one that just dropped.
    function render(next,show=null){
      if(garage!==next){garage=next;selected=null}
      if(show&&known(show))selected=show;
      if(!selected)selected=(garage.parts.find(part=>part.isNew)||fittedPart(garage,'gun')||garage.parts[0])?.part||'lash';
      draw()
    }
    return Object.freeze({render,select,get selected(){return selected}})
  }
  return Object.freeze({tiers,slots,all,homes,odds,known,dropsOf,placesOf,roll,made,codeOf,fromCode,kitItem,describe,fresh,read,keep,fit,takeOff,fittedPart,codes,found,picture,mount});
});
