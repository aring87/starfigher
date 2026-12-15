#!/usr/bin/env node
'use strict';
// Dependency-free checks for the reference's rules coverage and interactive
// search/modal lifecycle. Browser layout and controller traversal need UI QA.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const guide=require('../field-guide.js');
const source=fs.readFileSync(path.resolve(__dirname,'../game.js'),'utf8');
let passed=0;
function test(name,work){work();passed++;console.log('PASS '+name)}
function declaration(name,end){
  const prefix='const '+name+'=',start=source.indexOf(prefix);assert.ok(start>=0,'Runtime declaration '+name+' exists');
  const at=source.indexOf(end,start+prefix.length);assert.ok(at>start,'Runtime boundary '+end+' exists');
  return vm.runInNewContext('('+source.slice(start+prefix.length,at).trim().replace(/;$/,'')+')');
}
function fixture(options={}){
  const lifecycle=[],doc={activeElement:null};
  function node(tag){
    const attributes=new Map(),listeners=new Map();
    const el={tagName:tag.toUpperCase(),children:[],parentNode:null,dataset:{},value:'',hidden:false,open:false,textContent:'',
      appendChild(child){this.children.push(child);child.parentNode=this;return child},
      replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];children.forEach(child=>this.appendChild(child))},
      setAttribute(key,value){attributes.set(key,String(value));if(key==='open')this.open=true},
      getAttribute(key){return attributes.get(key)??null},
      removeAttribute(key){attributes.delete(key);if(key==='open')this.open=false},
      addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn)},
      emit(type){for(const fn of listeners.get(type)||[])fn({target:this,type})},
      focus(){doc.activeElement=this},
      showModal(){assert.equal(this.open,false);this.open=true;lifecycle.push('show')},
      close(){this.open=false;lifecycle.push('native-close');this.emit('close')},
      remove(){if(this.parentNode){const list=this.parentNode.children;list.splice(list.indexOf(this),1);this.parentNode=null}},
      get isConnected(){return this===doc.body||!!this.parentNode?.isConnected}
    };
    Object.defineProperty(el,'innerHTML',{set(){throw new Error('Reference content must use textContent, not HTML interpolation')}});
    return el;
  }
  doc.body=node('body');doc.createElement=node;
  const trigger=node('button');doc.body.appendChild(trigger);trigger.focus();
  const api=guide.create({document:doc,host:doc.body,onOpen:()=>lifecycle.push('pause'),onClose:()=>lifecycle.push('return'),...options});
  const walk=(root=api.element)=>[root,...root.children.flatMap(child=>walk(child))];
  const byId=id=>walk().find(item=>item.id===id),byEntry=id=>walk().find(item=>item.dataset.guideEntry===id);
  return{api,doc,trigger,lifecycle,walk,byId,byEntry,clickCategory(id){walk().find(item=>item.dataset.guideCategory===id&&item.tagName==='BUTTON').emit('click')},search(text){byId('field-guide-search').value=text;byId('field-guide-search').emit('input')}};
}

test('all guide entries have stable unique identities, valid categories and nonempty summaries',()=>{
  assert.equal(guide.entries.length,94,'Current weapon, enemy, pickup, gear and reward reference coverage');
  assert.equal(new Set(guide.entries.map(item=>item.id)).size,guide.entries.length);
  assert.ok(Object.isFrozen(guide.entries));assert.ok(Object.isFrozen(guide.entries[0].details));
  for(const item of guide.entries){assert.ok(guide.categories.some(category=>category.id===item.category));assert.ok(item.title&&item.summary);assert.ok(Array.isArray(item.details))}
});
test('every actual random-roll stat has a searchable explanation',()=>{
  const affixes=declaration('gearAffixes','  const gunVariants='),ids={damagePct:'fighter-damage',chargePct:'charge-speed',critPct:'critical-chance',weakPct:'core-damage',hull:'maximum-hull',shields:'starting-shields',evadePct:'evasion',speedPct:'flight-speed',profilePct:'smaller-profile',podDamagePct:'pod-damage',podSize:'pod-size'};
  const actual=new Set(Object.values(affixes).flat().map(item=>item[0]));assert.deepEqual([...actual].sort(),Object.keys(ids).sort());
  for(const key of actual)assert.ok(guide.searchEntries({query:key}).some(item=>item.id===ids[key]),key+' maps to its actual stat explanation');
});
test('every runtime weapon intrinsic and armor, engine and Pod intrinsic is explained',()=>{
  const weapons=declaration('gunVariants','  const gearTraits='),traits=declaration('gearTraits','  const gearCombos=');
  for(const intrinsic of[...weapons,...Object.values(traits).flat()]){
    const matches=guide.searchEntries({query:intrinsic.name,category:'gear'});
    assert.ok(matches.some(item=>item.title.toLowerCase()===intrinsic.name.toLowerCase()),intrinsic.name);
  }
});
test('every actual named equipment pair lists both required effects',()=>{
  const combos=declaration('gearCombos','  const gearNames=');
  for(const combo of combos){const item=guide.entries.find(item=>item.title.toLowerCase()===combo.name.toLowerCase());assert.ok(item,combo.name);for(const[,,name]of combo.requires)assert.ok([item.summary,...item.details].join(' ').toLowerCase().includes(name.toLowerCase()),combo.name+' requires '+name)}
});
test('every current run perk and alignment set is covered without revealing secret encounters',()=>{
  const progression=require('../run-progression.js');for(const perk of progression.catalogue)assert.ok(guide.searchEntries({query:perk.name,category:'rewards'}).some(item=>item.title===perk.name));
  for(const alignment of['Vanguard','Aegis','Vector'])assert.ok(guide.entries.some(item=>item.title===alignment+' set'));
  assert.doesNotMatch(JSON.stringify(guide.entries),/NULL CATHEDRAL|MIASMA THRONE|10% scheduling|secret boss/i);
});
test('blue ricochets from level one and exact level patterns keep their shared mission limits',()=>{
  const blue=guide.entries.find(item=>item.id==='blue-force');assert.match(blue.details.join(' '),/Level 1: two angled shots, each with one bounce/);assert.match(blue.details.join(' '),/Level 2: two stronger angled shots, each with one bounce/);assert.match(blue.details.join(' '),/Level 3: three lanes including a straight center shot; the angled lanes can bounce twice/);
  assert.match(guide.currentKit({forceLevel:1,forceColor:'blue'}),/two angled shots; one boundary bounce each/);assert.match(guide.currentKit({forceLevel:2,forceColor:'blue'}),/two stronger angled shots/);assert.match(guide.currentKit({forceLevel:3,forceColor:'blue'}),/straight center shot; angled lanes can bounce twice/);assert.match(guide.currentKit({forceLevel:3,forceColor:'yellow'}),/three guided rays/);
  assert.match(guide.entries.find(item=>item.id==='force-levels').summary,/share one Force level/);
});
test('Force descriptions explain roles, bank locations, finite flight and the limits of guidance',()=>{
  const text=id=>{const item=guide.entries.find(item=>item.id===id);return[item.summary,...item.details].join(' ')};
  assert.match(text('red-force'),/Concentrated straight shots/);assert.match(text('red-force'),/penetrates one extra regular target/);assert.match(text('red-force'),/Defense Bits add supporting shots/);
  assert.match(text('blue-force'),/upper and lower arena edges/);assert.match(text('blue-force'),/quicker bank/);assert.match(text('blue-force'),/each shot hits less hard than red/);assert.match(text('blue-force'),/does not automatically reflect hostile bullets/);
  assert.match(text('yellow-force'),/Lower direct output/);assert.match(text('yellow-force'),/rather than guaranteeing hits/);assert.match(text('force-control'),/fade after three seconds/);
});
test('Dark Bestias shows all six callsigns and roles, with old names retained only for search',()=>{
  const roster=[
    ['amber-sentry','Needle','Armor Piercer'],['wake-jackal','Backbite','Flanking Predator'],
    ['bell-tender','Angler','Area Denial'],['interceptor-wing','Crosscut','Interceptor'],
    ['iris-scarab','Echoshell','Armored Marksman'],['splice-moth','Stitchwing','Swarm Healer']
  ];
  const f=fixture();f.api.open();f.clickCategory('chorus');
  const cards=f.walk().filter(item=>item.dataset.guideEntry);
  assert.deepEqual(cards.map(item=>item.dataset.guideEntry),roster.map(([id])=>id));
  assert.match(f.byId('field-guide-intro').textContent,/living fleet/);
  assert.deepEqual(guide.searchEntries({query:'The Chorus'}).map(item=>item.id),roster.map(([id])=>id));
  for(const [id,title,role] of roster){
    const card=f.byEntry(id),oldName=id.replace('-',' ');
    assert.equal(card.children.find(el=>el.tagName==='H3').textContent,title);
    assert.equal(card.children.find(el=>el.tagName==='SMALL').textContent,'Dark Bestias · '+role);
    assert.ok(!f.walk(card).some(el=>el.textContent.toLowerCase().includes(oldName)));
    for(const query of [title.toUpperCase(),role,oldName]){
      assert.ok(guide.searchEntries({query,category:'chorus'}).some(item=>item.id===id),query);
    }
  }
  f.search('splice moth');assert.ok(f.byEntry('splice-moth'));
  assert.doesNotMatch(f.byId('field-guide-intro').textContent,/living fleet/);
});
test('pilot callsigns, former names, pairings and locked encounters use one catalogue',()=>{
  const {catalogue}=require('../encounter-tactics.js');
  const rows=guide.searchEntries({category:'bosses'});
  assert.equal(rows.length,20);
  const portraits=guide.searchEntries({category:'bosses',unlocked:true}).map(row=>row.portrait);
  assert.deepEqual(portraits.sort((a,b)=>a-b),catalogue.map((_,index)=>index));
  for(let mission=1;mission<=10;mission++){
    const pair=guide.searchEntries({category:'bosses',query:'Mission '+mission});
    assert.deepEqual(pair,rows.slice(2*(mission-1),2*mission));
  }
  for(const row of catalogue){
    const lookup=(query,unlocked=false)=>guide.searchEntries({query,category:'bosses',unlocked}).some(item=>item.title===row.title);
    for(const name of [row.title,row.previous]){
      assert.equal(lookup(name),!!row.mission);
      assert.ok(lookup(name,true));
    }
    if(row.mission)assert.equal(rows[2*(row.mission-1)+Number(row.kind==='boss')].title.toUpperCase(),row.name);
  }
  let unlocked=false;const f=fixture({epicsUnlocked:()=>unlocked});
  f.api.open({category:'bosses'});assert.equal(f.byEntry('epic-1'),undefined);
  unlocked=true;f.api.refresh();assert.ok(f.byEntry('epic-1'));
  f.search('gravebell');assert.equal(f.byEntry('gravebell').children[1].textContent,'Deathknell');
  f.api.close()
});
test('the archive follows the retreat order through the five chapters and preserves the field guide',()=>{
  const f=fixture();f.api.open({category:'story'});
  const cards=f.walk().filter(item=>item.dataset.guideEntry);assert.equal(cards.length,5);
  const story=cards.flatMap(c=>c.children.map(n=>n.textContent)).join(' ');
  for(const word of ['Federation of Planets','Coalition','Dark Bestias','Peregrine','Triangulam','emitter','retreat','commandeered'])assert.ok(story.includes(word));
  f.clickCategory('combat');assert.ok(f.byEntry('dose'));f.api.close();assert.equal(f.doc.activeElement,f.trigger);
});
test('new enemy topics explain their own cues, saved aim, limits and counterplay without spoilers',()=>{
  const sentry=guide.searchEntries({query:'amber sentry',category:'combat'}).find(item=>item.id==='amber-sentry');
  const interceptor=guide.searchEntries({query:'interceptor wing',category:'combat'}).find(item=>item.id==='interceptor-wing');
  const jackal=guide.searchEntries({query:'wake jackal',category:'combat'}).find(item=>item.id==='wake-jackal');
  assert.ok(sentry);assert.ok(interceptor);assert.ok(jackal);
  const text=item=>[item.summary,...item.details].join(' ');
  assert.match(text(jackal),/0\.5 seconds/);assert.match(text(jackal),/hooks/);assert.match(text(jackal),/one trigger pull/);
  assert.match(text(jackal),/return at random/);
  const tender=guide.searchEntries({query:'bell tender',category:'combat'}).find(item=>item.id==='bell-tender');
  assert.ok(tender);assert.match(text(tender),/three vanes/);assert.match(text(tender),/One starter shot clears the buoy/);
  assert.match(text(tender),/four arc marks/);assert.match(text(tender),/pressure wave/);
  assert.match(text(tender),/0\.6 seconds/);assert.match(text(tender),/four starter hits/);
  const moth=guide.searchEntries({query:'splice moth',category:'combat'}).find(item=>item.id==='splice-moth');
  assert.ok(moth);assert.match(text(moth),/1\.1 seconds/);assert.match(text(moth),/two hull points/);
  assert.match(text(moth),/every wounded enemy ship inside/);assert.match(text(moth),/interrupt the whole pulse/);
  assert.ok(guide.searchEntries({query:'aoe'}).some(item=>item.id==='splice-moth'));
  const scarab=guide.searchEntries({query:'iris scarab',category:'combat'}).find(item=>item.id==='iris-scarab');
  assert.ok(scarab);assert.match(text(scarab),/quarter of normal/);assert.match(text(scarab),/1\.6 seconds/);assert.match(text(scarab),/two pink shots/);
  assert.match(text(scarab),/0\.5 seconds/);assert.match(text(scarab),/0\.4 seconds/);
  assert.match(text(guide.searchEntries({query:'gravebell'})[0]),/chain weight/);
  assert.match(text(guide.searchEntries({query:'black hole'})[0]),/bright rim/);
  assert.match(text(sentry),/mission 2/);assert.match(text(sentry),/turret/);assert.match(text(sentry),/muzzle charges for 0\.65 seconds/);assert.match(text(sentry),/one amber piercing shot/);assert.match(text(sentry),/position you occupied when the charge began/);assert.match(text(sentry),/does not follow your later movement/);assert.match(text(sentry),/Move after the charge cue starts, or destroy the Needle before release/);assert.match(text(sentry),/Force and Defense Bits cannot stop/);
  assert.match(text(interceptor),/mission 3/);assert.match(text(interceptor),/fragile formation wing/);assert.match(text(interceptor),/engine-and-wing cue lasts 0\.55 seconds/);assert.match(text(interceptor),/one lane change over 0\.8 seconds/);assert.match(text(interceptor),/at most 96 pixels/);assert.match(text(interceptor),/lane saved when its cue began/);assert.match(text(interceptor),/Move clear after the cue, or destroy the wing early/);assert.match(text(interceptor),/does not track your later movement or add new bullets/);
  assert.doesNotMatch(text(sentry)+' '+text(interceptor),/targeting line|NULL CATHEDRAL|MIASMA THRONE|secret boss/i);
  for(const query of['muzzle tell','saved aim','engine tell','lane change'])assert.ok(guide.searchEntries({query,category:'combat'}).some(item=>item.id==='amber-sentry'||item.id==='interceptor-wing'),query+' finds enemy counterplay');
});

test('diagnostics retain the bounded combat roles and reject arbitrary role strings without changing schema',()=>{
  const Diagnostics=require('../diagnostics.js'),log=Diagnostics.create({now:()=>1000,version:'v180'});
  assert.equal(log.setEnabled(true),true);
  for(const[type,role]of[['turret','sentry'],['wing','interceptor'],['wing','wake-jackal'],['drone','bell-tender'],['turret','iris-scarab'],['drone','drone'],['wing','wing'],['turret','turret'],['wing','private-player-text']])assert.equal(log.trackTarget({},{kind:'enemy',type,role,maxHp:3}),true);
  const snapshot=log.snapshot(),combat=snapshot.sessions.at(-1).combat;
  assert.equal(Diagnostics.schema,1);assert.equal(snapshot.schema,1);assert.equal(combat.schema,1);
  assert.deepEqual(combat.groups.map(row=>row.role),['sentry','interceptor','wake-jackal','bell-tender','iris-scarab','drone','wing','turret',null]);
  assert.doesNotMatch(log.exportText(),/private-player-text/);
  assert.equal(combat.groups[0].type,'turret');assert.equal(combat.groups[1].type,'wing');
});

test('search handles multiple terms, case, diacritics, and missing matches',()=>{
  assert.ok(guide.searchEntries({query:'DÓSE'}).some(item=>item.id==='dose'));
  assert.ok(guide.searchEntries({query:'BLUE LASER'}).some(item=>item.id==='blue-force'));
  assert.ok(guide.searchEntries({query:'critical chance'}).some(item=>item.id==='critical-chance'));
  assert.equal(guide.searchEntries({query:'blue laser',category:'rewards'}).length,0);assert.equal(guide.searchEntries({query:'zzzz-unused'}).length,0);
});
test('beam prototype explains its binding, heat trade-off and limited availability without changing normal weapon help',()=>{
 const e=guide.entries.find(e=>e.id==='prism-beam');assert.ok(e);const text=[e.summary,...e.details].join(' ');assert.match(text,/hold \{fire\}/);assert.match(text,/560 pixels/);assert.match(text,/1\.6 seconds/);assert.match(text,/2\.4 seconds/);assert.match(text,/8 to 24/);assert.match(text,/Quiet Range/);assert.match(text,/not in random drops/);assert.match(guide.currentKit({weaponStudy:true,weaponVariant:'beam'}),/RELEASE TO COOL/);assert.match(guide.currentKit({weaponStudy:true,weaponVariant:'standard'}),/TAP OR CHARGE/);
});
test('opening pauses before showing, limits initial topics, and closes back to its trigger once',()=>{
  const f=fixture();assert.equal(f.api.isOpen,false);assert.equal(f.api.open(),true);assert.deepEqual(f.lifecycle,['pause','show']);
  assert.equal(f.walk().filter(item=>item.dataset.guideEntry).length,15);assert.equal(f.doc.activeElement.id,'field-guide-search');
  f.api.open();assert.deepEqual(f.lifecycle,['pause','show'],'Opening an already-open guide must not pause/show again');
  f.api.close();assert.deepEqual(f.lifecycle,['pause','show','native-close','return']);assert.equal(f.doc.activeElement,f.trigger);assert.equal(f.api.isOpen,false);
  f.api.close();assert.equal(f.lifecycle.filter(item=>item==='return').length,1);
});
test('typing searches all topics, category buttons filter, and native clear returns to basics',()=>{
  const f=fixture();f.api.open();f.search('blue laser');assert.ok(f.byEntry('blue-force'));
  assert.equal(f.walk().find(item=>item.dataset.guideCategory==='all'&&item.tagName==='BUTTON').getAttribute('aria-pressed'),'true');
  f.clickCategory('gear');assert.equal(f.walk().filter(item=>item.dataset.guideEntry).length,0);assert.match(f.byId('field-guide-status').textContent,/0 entries/);
  f.walk().find(item=>item.className==='sf-guide-clear').emit('click');assert.equal(f.walk().filter(item=>item.dataset.guideEntry).length,15);assert.equal(f.byId('field-guide-search').value,'');assert.equal(f.byId('field-guide-search').getAttribute('aria-controls'),'field-guide-results');
});
test('binding refresh preserves search and uses actual labels as safe text',()=>{
  let delta='BUTTON B';const f=fixture({formatBinding:action=>action==='delta'?delta:'KEY '+action});f.api.open({query:'DOSE'});
  const readDose=()=>f.byEntry('dose').children.find(item=>item.className==='sf-guide-summary').textContent;
  assert.match(readDose(),/BUTTON B/);delta='<img src=x onerror=alert(1)>';f.api.refresh();assert.ok(readDose().includes(delta));assert.equal(f.byId('field-guide-search').value,'DOSE');
  assert.doesNotMatch(readDose(),/\{delta\}/);
});
test('binding/device refresh retains open details, controller reading focus and scroll',()=>{
  let delta='Q';const f=fixture({formatBinding:action=>action==='delta'?delta:'KEY '+action});f.api.open({query:'DOSE'});
  const details=f.byEntry('dose').children.find(item=>item.tagName==='DETAILS'),paragraphs=details.children.filter(item=>item.tagName==='P');
  details.open=true;paragraphs[1].focus();f.api.element.scrollTop=420;
  for(const paragraph of paragraphs){assert.equal(paragraph.tabIndex,0);assert.equal(paragraph.dataset.guideReadStop,'dose')}
  delta='BUTTON B';f.api.refresh();const updated=f.byEntry('dose').children.find(item=>item.tagName==='DETAILS');
  assert.equal(updated.open,true);assert.equal(f.doc.activeElement,updated.children.filter(item=>item.tagName==='P')[1]);assert.equal(f.api.element.scrollTop,420);assert.equal(f.byId('field-guide-search').value,'DOSE');
  updated.children[0].focus();f.api.refresh();const again=f.byEntry('dose').children.find(item=>item.tagName==='DETAILS');assert.equal(f.doc.activeElement,again.children[0]);assert.equal(again.open,true);
});
test('kit explanations read frozen context without modifying player data',()=>{
  const context=Object.freeze({forceLevel:2,forceColor:'blue',mission:2,mode:'story'}),f=fixture({getContext:()=>context});f.api.open({category:'force'});
  assert.match(f.byId('field-guide-kit').textContent,/two stronger angled shots; one boundary bounce each/);assert.equal(f.byId('field-guide-kit').hidden,false);assert.equal(context.forceLevel,2);
  const menu=fixture();assert.equal(menu.byId('field-guide-kit').hidden,true);
});
test('missing/throwing input context uses readable defaults and dispose removes its modal',()=>{
  const f=fixture({getContext:()=>{throw new Error('No run')},formatBinding:()=>{throw new Error('No input')}});f.api.open({query:'DOSE'});
  assert.match(f.byEntry('dose').children.find(item=>item.className==='sf-guide-summary').textContent,/your Delta control/);
  f.api.dispose();assert.equal(f.api.element.isConnected,false);assert.equal(f.api.open(),false);assert.equal(f.lifecycle.filter(item=>item==='return').length,1);
});
console.log(`${passed} field-guide checks passed.`);
