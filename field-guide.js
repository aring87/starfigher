/* Read-only field reference. Combat, equipment, progression and saves stay in the
 * game; this module only explains the current rules and owns its modal UI. */
(function(root,factory){
  'use strict';
  const tactics=root?.StarfighterEncounterTactics||(typeof module==='object'&&module.exports?require('./encounter-tactics.js'):null);
  const parts=root?.StarfighterGarageParts||(typeof module==='object'&&module.exports?require('./garage-parts.js'):null);
  const api=factory(tactics,parts);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterFieldGuide=api;
})(typeof window==='object'?window:null,function(tactics,parts){
  'use strict';
  const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value)}return value};
  const categories=freeze([
    {id:'combat',name:'Combat basics'},
    {id:'chorus',name:'Dark Bestias'},
    {id:'bosses',name:'Bosses'},
    {id:'story',name:'Story'},
    {id:'force',name:'Force weapons'},
    {id:'pickups',name:'Pickups'},
    {id:'gear',name:'Guns, pods & hulls'},
    {id:'rewards',name:'Run rewards'}
  ]);
  const capitals=name=>name.toLowerCase().replace(/(^|[ -])[a-z]/g,letter=>letter.toUpperCase());
  const entry=(id,category,title,summary,details=[],keywords='',section='')=>({id,category,title,summary,details,keywords,section});
  // Dark Bestias links to the six combat cards. Keep the old callsigns as search aliases.
  const enemy=(id,title,classification,summary,details,keywords)=>({
    ...entry(id,'combat',title,summary,details,keywords),classification
  });
  // Technical part IDs and old callsigns remain stable across pilot saves.
  function bossEntry(row){
    const rank=row.epicId!==undefined?'Epic':row.kind==='mini'?'Elite':'Apex';
    const label=(row.mission?'Mission '+String(tactics.missionNumber(row.mission)).padStart(2,'0')+' · ':'')+rank+' · '+row.role;
    const bell=row.id==='boss-7';
    const summary=bell?'Pink and white arrows mark the incoming drops, even at the back edge. Slide sideways into a gap.':row.tactic;
    const details=bell?['Watch for a second set of arrows between the first lanes and for sweeps from either side.',
      'Destroy a chain weight to clear rain lanes on that side. The center drop stays active. Break the horn to reduce homing fire.']:[];
    const keywords=['boss',row.previous,label,row.mission?'mission '+tactics.missionNumber(row.mission):'',bell?'grave bell helios scar chains':''].join(' ');
    return {...entry(bell?'gravebell':row.id,'bosses',row.title,summary,details,keywords),label,rank,mission:row.mission&&tactics.missionNumber(row.mission),portrait:row.kind==='mini'?row.type:10+row.type}
  }
  const bosses=tactics.catalogue.filter(row=>row.mission).sort((a,b)=>a.mission-b.mission).map(bossEntry);
  const epics=freeze(tactics.catalogue.filter(row=>row.epicId!==undefined).map(bossEntry));
  const chapter=(number,title,text)=>({...entry('story-'+number,'story',title,text),label:'Flight archive / '+number});
  const entries=freeze([
    chapter('01','The last check-in', 'Humanity crossed the edge of the solar system and settled other worlds. The colonies formed the Federation of Planets to share resources. A discovery on one planet could power a city on another. Then the farthest colonies missed their scheduled check-ins. One by one, whole worlds went dark.'),
    chapter('02','The Dark Bestias', 'The first images showed what looked like a fleet. Then a hull opened its mouth. Each ship was alive, a fusion of tissue and machinery. The Dark Bestias stripped technology from every world they attacked and absorbed it into their bodies. The Federation sent ambassadors ahead of the fleet, broadcasting offers of peace. The Bestias attacked every ship. The Coalition sent its forces and lost battle after battle.'),
    chapter('03','Project Peregrine', 'In the nearby Triangulam galaxy, Coalition engineers built a fighter that could turn captured Bestia technology into weapons and armor. The Federation sent its best pilots to test the Peregrine class. You were one of them. In combat trials you could finally hold your own. Each fighter was costly and slow to build. Qualified pilots were scarcer still.'),
    chapter('04','A language in the static', 'A separate research team listened to the interference that swallowed every distress call. What sounded like static was a command language linking the Bestias in a single hive mind. If someone could disrupt that language at its source, every creature receiving the orders might go still. Their prototype emitter only worked at close range.'),
    chapter('05','The order', 'The team fitted one Peregrine with the emitter before the Dark Bestias broke into the sector. Coalition Command ordered a retreat. You had lost too many people to run again. You commandeered the prototype and turned into the advancing swarm. Somewhere inside it was the heart of the hive. You had one last signal to send.'),
    ...bosses,
    entry('dose','combat','DOSE / Delta charge','DOSE is the charge for your Delta Weapon. Fill it to 100%, then press {delta} to use it.',[
      'Delta spends the whole meter to clear hostile bullets, destroy ordinary enemies and damage surviving boss cores. It does not restore hull or shields.',
      'Fill it by destroying enemies, blocking pink shots with the Force, damaging boss cores and collecting parts. Surplus combat pickups also add charge.',
      'DOSE is energy, not poison, damage taken or a currency. Perks that generate DOSE help you use Delta more often.',
      'Delta cannot activate during protected boss arrivals, phase transitions or guardian rituals.'
    ],'dose delta energy meter charge super bomb ultimate'),
    entry('fire','combat','Quick shots & charged shots','Tap {fire} for a quick shot. Hold, then release, for a charged shot.',[
      'Holding charges the cannon; the charged shot fires when you release. Keep moving while charging.',
      'A full charge takes 1.25 seconds. A Surge and some gun extras make it faster.',
      'A full charge hits eight times as hard as a quick shot. Your gun can change what it does.'
    ],'cannon wave cannon fire hold release charge speed'),
    entry('threats','combat','Pink shots & amber shots','The Force and Defense Bits block pink shots that touch them. Amber shots pass through both.',[
      'Move out of amber firing lanes during the attached charge cue. Shield charges can still absorb an amber hit.',
      'Neither Force nor Bits cover your entire fighter. Their positions matter; dodge shots that pass around them.',
      'Scenery, smoke and falling cosmetic fragments are not bullets. Clear Combat in the Flight Manual makes live threats easier to read.'
    ],'red bullets pink amber orange piercing block projectile defense defence'),
    entry('cores','combat','Boss armor & exposed cores','Armor takes 25% shot damage. A bright exposed core takes full damage and your core-damage bonuses.',[
      'Concentrate four quick shots on the same sealed weak spot, or land one full charged fighter shot there, to open it early.',
      'After a short tell, that spot opens for 1.8 seconds. Keep aiming at the bright core for full damage. Cores also open on their normal cycle.',
      'One forced opening runs at a time per enemy, followed by recovery. A stronger gun does not open it sooner. Delta, Bits and Force contact do not prime cores.',
      'Each core has its own health. Destroying it removes that part for the current phase and can disable an associated attack.',
      'Scorch marks, heat leakage and smoke show damage. A bright exposure window tells you when full core damage applies.',
      'Armor hits and core hits reduce the same phase health. You do not have to break every core to finish a phase.',
      'Entry, phase transitions and certain protected mechanics prevent damage. Brightness alone does not cancel those protections.'
    ],'weak point weakpoint weakspot weakness boss armor armour core exposed exposure phase breach precision priming forward emitter'),
    entry('surge','combat','Surge','A short boost to movement and charging speed, shown as SURGE on your combat loadout.',[
      'Picking up a part gives you a four-second Surge: 6% faster flight and charging.',
      'Core Surge grants four seconds at 6%. Overlapping Surges keep the strongest active bonus and do not multiply.'
    ],'surge boost loot overdrive movement speed charge'),
    entry('precision','combat','Precision flight & collision boundary','Hold {precision} for slower movement and a visible guide to your fighter’s collision boundary.',[
      'The actual fighter collision boundary is smaller than its wings. Shield artwork does not change that boundary.',
      'Enable Collision Guide in the Flight Manual to keep the boundary visible.'
    ],'precision focus collision hitbox profile radius guide'),
    entry('hull','combat','Hull, shields & protection','Losing all hull ends the attempt. Shield charges absorb hits before hull is lost.',[
      'Each shield charge lights a pair of cyan edges around the ship and absorbs one hit. Four pairs make a full shield. The small plates under the fuselage show remaining hull. At one hull, the last plate turns red.',
      'Fitting a new part during a run does not refill your hull or shields.',
      'Some hulls and the Second Chance perk protect you in their own way. Read what each one does before you rely on it.'
    ],'health hp life damage shield protection refit'),
    enemy('amber-sentry','Needle','Armor Piercer','From mission 3, dodge when this turret’s muzzle lights up. Its amber shot pierces the Force Pod.',[
      'The muzzle charges for 0.65 seconds, then releases one amber piercing shot toward the position you occupied when the charge began. It does not follow your later movement.',
      'Move after the charge cue starts, or destroy the Needle before release. Force and Defense Bits cannot stop its amber shot. A shield charge can still absorb a hit.'
    ],'amber sentry turret piercing charge muzzle tell saved aim locked position dodge enemy'),
    enemy('wake-jackal','Backbite','Flanking Predator','Dodge the crossing shots, then watch your back. This raider banks around for a second attack.',[
      'During Hook Volley, both hooks light up and pink brackets mark your position. The two bolts bow apart and cross at that spot. Change rows when the brackets appear. Two starter cannon hits stop the first Cinder Rail Backbite.',
      'Watch for Wake Burst as it turns. A bright nose and three short dashes give you 0.5 seconds before two spikes fire down the same row. Dodge once and stay clear for both, or press {mount} to dock the Force Pod on the firing side. At the left wall it swings out in front.',
      'Backbites return at random during ordinary waves from Cinder Rail onward. Reinforcements take three starter hits, rising to four in Mission 8. In Crystal Vesper you can hit its front escort and the Backbite with one trigger pull using the forward cannon and a rear-mounted Red Force.'
    ],'wake jackal cinder rail crystal vesper rear pod flip hooks pink block escort same row flank hook volley wake burst'),
    enemy('bell-tender','Angler','Area Denial','In Pelagic Trench, shoot the buoy this carrier lowers into your path. One hit stops the pressure wave.',[
      'The Angler follows your row until its claws open. It lowers the buoy in 0.6 seconds. Destroy the carrier before release with four starter hits, or five from Mission 8 onward.',
      'One starter shot clears the buoy and breaks its pressure wave. Its three vanes open after 0.4 seconds. Move as the three lights fill. The coral ring reaches the four arc marks in half a second.',
      'Fly beyond the marks or cross behind the passing ring. The open vanes hurt on contact for three seconds. Watch the back of formations for another Angler.'
    ],'bell tender buoy mine minelayer pelagic trench winch pressure wave coral ring vanes folded carrier contact lane'),
    enemy('interceptor-wing','Crosscut','Interceptor','From mission 4, watch for a flash from this fragile formation wing. It cuts into your lane once.',[
      'An engine-and-wing cue lasts 0.55 seconds. It then makes one lane change over 0.8 seconds, moving at most 96 pixels toward the lane saved when its cue began.',
      'Move clear after the cue, or destroy the wing early. It does not track your later movement or add new bullets.'
    ],'interceptor wing formation engine tell lane change saved lane dodge enemy'),
    enemy('iris-scarab','Echoshell','Armored Marksman','Fire between the open petals in Iron Orchard. Keep moving after the first shot. The turret takes aim again.',[
      'After the Iron Orchard elite, the Echoshell follows your row until its petals spread. Closed petals take a quarter of normal weapon damage. Keep tapping {fire} to chip the shell, or hold {fire} as the Echoshell comes to a stop.',
      'The exposed barrel takes full damage for 1.6 seconds. Release a full starter charge into the gap to destroy the Echoshell in one hit.',
      'Watch for two pink shots. The first flies straight down the row 0.5 seconds after the petals open. The barrel then aims at your new position and fires again 0.4 seconds after the first shot. Keep moving until you clear both, or block them with the Force Pod.'
    ],'iris scarab iron orchard armored petals shell turret armor window chip damage charged shot exposed barrel pink follow up'),
    enemy('splice-moth','Stitchwing','Swarm Healer','In Necropolis Relay, hit the healer when it stops. One shot interrupts the group heal.',[
      'The Stitchwing flies ahead of two wounded drones. The lavender circle marks the repair area. You can fly through it safely. Hit the stationary Stitchwing once during its 1.1 seconds of charging to interrupt the whole pulse.',
      'When the circle turns green, every wounded enemy ship inside recovers up to two hull points. Green crosses show which ships healed. Each Stitchwing gets one attempt.'
    ],'splice moth necropolis relay escort repair pulse dishes interrupt wounded ally group healing aoe area of effect'),
    entry('gravity-well','combat','Gravity wells','In Mission 12, a warning at the right edge marks the height of the next black hole.',[
      'The bright rim surrounds the damaging core. You can cross the thin outer disk safely.',
      'Blue arrows show which way the well pulls your ship. Steer against them to keep your distance. Nearby enemy shots can curve too.'
    ],'gravity well eventide engine singularity black hole pull arrows rim'),
    entry('force-control','force','The detachable Force gun','Your first colored crystal equips the Force. It fires with you, blocks pink shots and damages enemies by contact.',[
      'Press {force} to deploy or recall it. Deployment places it ahead of the fighter while you steer.',
      'Press {mount} to select front or rear mounting. A rear-docked Force fires backward; a deployed Force fires forward.',
      'The Force is indestructible, but amber shots pierce it. Another pod changes what it does up close. The crystals still choose its lasers.',
      'Manual and automatic Force shots share a firing interval. Faster tapping does not bypass it.',
      'Force laser shots fade after three seconds. Guided rays cannot circle a target indefinitely.'
    ],'force pod gun attachment detachable deploy recall front rear barrier'),
    entry('red-force','force','Red Force / direct fire','Concentrated straight shots. Line up a target for stronger direct hits.',[
      'Level 1: one direct shot. Level 2: a stronger direct shot. Level 3: stronger again and penetrates one extra regular target.',
      'Owned Defense Bits add supporting shots while red Force is selected.',
      'Red rewards a clear firing lane. It does not steer after a moving target.',
      'A red crystal selects red and raises the shared Force level until the current mission limit.'
    ],'red laser crystal direct penetration beam'),
    entry('blue-force','force','Blue Force / ricochet','Spreads damage across angled shots that bank off the upper and lower arena edges, starting at Level 1.',[
      'Level 1: two angled shots, each with one bounce. Level 2: two stronger angled shots, each with one bounce. Level 3: three lanes including a straight center shot; the angled lanes can bounce twice.',
      'Use blue to cover different lanes. Fire near the upper or lower edge for a quicker bank; each shot hits less hard than red.',
      'Blue does not automatically reflect hostile bullets or bounce off enemy armor.',
      'A blue crystal selects blue and raises the shared Force level until the current mission limit.'
    ],'blue laser crystal ricochet bounce angled spread reflect'),
    entry('yellow-force','force','Yellow Force / guided rays','Lower direct output, but shots steer after targets while you reposition.',[
      'Level 1: one guided ray. Level 2: two guided rays. Level 3: three guided rays.',
      'Guidance steers shots rather than guaranteeing hits. Red offers more concentrated direct output; blue covers angled lanes.',
      'A yellow crystal selects yellow and raises the shared Force level until the current mission limit.'
    ],'yellow laser crystal guided homing wave rays'),
    entry('force-levels','force','Force levels & mission limits','All three colors share one Force level. Changing color does not reset it.',[
      'Story and Mission Replay: Force level 1 in mission 2; level 2 becomes available in mission 3; level 3 in mission 5.',
      'A crystal collected at the limit still changes color and grants surplus DOSE. It cannot unlock a higher level early.',
      'Rush and direct Dev Lab fights use the full kit. The parts in your Garage are separate and stay yours.'
    ],'force level upgrade cap mission unlock crystal colors colours'),
    entry('crystals','pickups','Colored crystals','Red, blue and yellow diamonds equip the Force, select its firing pattern and upgrade its shared level.',[
      'The first crystal equips the detachable gun. Further crystals raise its level until your mission limit.',
      'At the limit, a crystal still selects its color and grants surplus DOSE. See Force Weapons for each color’s exact level behavior.'
    ],'crystal laser red blue yellow diamond color colour pickup'),
    entry('missiles','pickups','Missile module','The orange-tipped rack adds guided missiles that launch when you fire.',[
      'Missiles have their own cooldown; there is no separate missile button.',
      'One launcher is available up to mission 3. A second launcher becomes available in mission 4.',
      'From mission 3, a formation leader can carry your first missing launcher once you own Force. Further upgrades remain random.',
      'Fighter-damage bonuses also increase missile output.'
    ],'orange rack missile homing launcher weapon'),
    entry('bits','pickups','Defense Bits','Small drones above and below the fighter intercept pink shots that touch them.',[
      'They do not create a continuous barrier and cannot block amber shots. Maximum two; the second unlocks in mission 4.',
      'Bits add supporting shots with red Force. The Bit Reclaimer perk adds DOSE when a Bit blocks a shot.',
      'From mission 4, a formation leader can carry your first missing Bit once you own Force and a missile launcher.'
    ],'defense defence bit white drone block guard support'),
    entry('ward','pickups','Aegis Ward / shield pickup','The gold-edged faceted ward adds one shield charge, up to four.',[
      'Each charge absorbs one incoming hit. This is separate from Force and Bit interception.',
      'At full shields, collecting a ward grants surplus DOSE instead. Delta Reserve increases that surplus gain.'
    ],'aegis ward shield pickup gold yellow circle barrier'),
    entry('parts-pickup','pickups','Parts','A glowing crate holds a gun, a pod or a hull. It goes straight to your Garage.',[
      'The color of the glow is the color of the part: grey Common, green Uncommon, blue Rare, purple Super Rare or gold Exotic.',
      'A part does not change your ship until you fit it in the Garage.',
      'Picking one up also adds DOSE and gives you a short Surge. Parts from bosses and elites are handed to you when you win.'
    ],'asterprint gear loot cache equipment drop common uncommon rare super exotic crate part gun pod hull'),
    entry('surplus','pickups','Surplus pickups','A combat pickup above your current limit grants DOSE instead of another upgrade.',[
      'The usual gain is 2 percentage points, before DOSE-generation bonuses. Delta Reserve raises it to 5.',
      'Crystal color can still change even when the Force level is capped. A full meter cannot exceed 100%.',
      'Mission limits prevent upgrades from unlocking before their intended mission.'
    ],'surplus limit capped full duplicate dose delta reserve'),
    entry('gear-basics','gear','Your ship','Your ship carries one gun, one pod and one hull. Fit them in the Garage.',[
      'An empty place means the plain one the ship was built with. It still works.',
      'Colored crystals, missiles, Bits and shields are something else. You collect those again in every run.',
      'After a boss the Garage opens, and you can fit what you just found. New parts do not refill your hull or shields.'
    ],'gear equipment garage loadout slot fit equip refit parts','Basics'),
    entry('part-colors','gear','Colors and extras','The color says how many extras a part has.',[
      'Grey Common parts have none. Green Uncommon parts have one, blue Rare parts two, and purple Super Rare parts all three.',
      'Gold Exotic parts have all three, and one special gold extra on top.',
      'Two parts of the same color can have different extras. Pick a part in the Garage to read what each of yours does.'
    ],'rarity color colour common uncommon rare super exotic extras roll','Basics'),
    entry('part-places','gear','Where parts come from','Every mission has its own parts. Its card in Mission Select shows which ones.',[
      'Every boss drops one, and so does every elite. Now and then an ordinary enemy leaves a simple one behind.',
      'Fly a mission again to get the same part in a better color or with other extras.',
      'The bosses of the Long Vigil, the Silent Embassy and the last signal never drop anything below Rare.'
    ],'drop loot boss elite replay mission farm chance source','Basics'),
    entry('alloy','gear','Alloy','Find exactly the same part twice, and the second one turns into Alloy.',[
      'Exactly the same means the same part, the same color and the same extras.',
      'You can spend Alloy on the look of your hangar bay.'
    ],'alloy duplicate dismantle materials bay','Basics'),
    ...parts.slots.flatMap(slot=>slot.list.map(part=>entry('part-'+part.id,'gear',capitals(part.name),part.does,[
      'Extras it can have: '+part.extras.map(extra=>extra.text).join(' '),
      'Only on an Exotic: '+part.gold.text
    ],slot.key+' part '+part.name,{gun:'Guns',pod:'Pods',hull:'Hulls'}[slot.key]))),
    entry('reward-types','rewards','Parts, recovery & run perks','Parts stay in the Garage. An elite offers one recovery service. A boss offers a perk for this run.',[
      'Parts go straight to your Garage. Fit one there to change your ship.',
      'An elite goes straight to recovery, with an optional Garage visit. A boss opens the Garage first, then a run perk and departure; the final boss leads to your results.',
      'Keep up to three different run perks. When all slots are full, replace one or keep your current build.',
      'Press {tree} to inspect your active run build. New runs reset perks; your parts stay with the pilot.',
      'Older checkpoints may show Field Modules and Doctrine instead. Those recorded rewards keep their original rules.'
    ],'reward gear parts run perk recovery miniboss boss elite apex permanent temporary doctrine module'),
    entry('recovery-service','rewards','Miniboss recovery service','Choose one: repair a hull, add a shield charge, or add up to 12% Delta charge.',[
      'The service applies once. Hull, shields and DOSE cannot exceed their normal limits; full choices are disabled.',
      'Delta recharge adds exactly 12 percentage points before the 100% cap. DOSE-generation bonuses do not multiply this service.',
      'Choose one service or skip, then resume the mission. VISIT GARAGE is optional if you want to fit a new part first. Combat pauses and the current music continues.'
    ],'recovery service repair heal shield dose delta twelve 12'),
    entry('precision-relay','rewards','Precision Relay','Run perk: destroying a boss core generates 6% DOSE.',[],'precision relay core break dose perk'),
    entry('core-surge','rewards','Core Surge','Run perk: destroying a boss core grants four seconds of +6% movement and charge speed.',[
      'It uses the shared Surge timer. Overlapping Surges keep the strongest active bonus and do not multiply.'
    ],'core surge movement charge perk'),
    entry('bit-reclaimer','rewards','Bit Reclaimer','Run perk: each hostile shot blocked by a Defense Bit generates 0.4% DOSE.',[
      'Requires an owned Bit that actually intercepts a shot. Force blocks use their own DOSE reward.'
    ],'bit reclaimer reclamation defense defence block dose perk'),
    entry('second-chance','rewards','Second Chance','Run perk: once each mission, survive a lethal unshielded hull hit with one hull remaining.',[
      'Its protection refreshes next mission. Fitting parts in the Garage does not bring it back.'
    ],'second chance lethal protection survive perk'),
    entry('field-nanites','rewards','Field Nanites','Run perk: after defeating an apex, repair one missing hull.',[
      'Selecting it does not immediately heal you. Its first repair is at your next apex victory, up to maximum hull.'
    ],'field nanites repair heal hull apex perk'),
    entry('delta-reserve','rewards','Delta Reserve','Run perk: surplus combat pickups generate 5% DOSE instead of 2%.',[
      'This helps after a weapon, Bit or shield reaches its limit. Crystals can still change Force color at the limit.'
    ],'delta reserve surplus pickup dose perk')
  ]);
  const normalize=value=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const defaultBindings={delta:'your Delta control',fire:'your fire control',precision:'your precision control',force:'your deploy/recall control',mount:'your mount control',tree:'your run-build control'};
  function resolveEntries(formatBinding,unlocked=false){
    const replace=text=>String(text).replace(/\{(delta|fire|precision|force|mount|tree)\}/g,(_,action)=>{
      let label;try{label=formatBinding?.(action)}catch{}
      return typeof label==='string'&&label.trim()?label:defaultBindings[action];
    });
    return (unlocked?entries.concat(epics):entries).map(item=>({...item,title:replace(item.title),summary:replace(item.summary),details:item.details.map(replace)}));
  }
  const enemyLabel=item=>item.classification?`Dark Bestias · ${item.classification}`:'';
  function searchEntries({query='',category='all',formatBinding,unlocked=false}={}){
    const normalized=normalize(query),catalog=resolveEntries(formatBinding,unlocked);
    if(category==='gear'&&normalized){
      const section=catalog.filter(item=>item.category===category&&normalize(item.section)===normalized);
      if(section.length)return section;
    }
    const terms=normalized.split(/\s+/).filter(Boolean);
    const mission=normalized.match(/\bmission\s+(\d+)\b/);
    return catalog.filter(item=>{
      if(category!=='all'&&category!==item.category&&!(category==='chorus'&&item.classification)&&!(category==='combat'&&item.id==='gravebell'))return false;
      if(!terms.length)return true;
      if(mission&&item.category==='bosses'&&item.mission!==Number(mission[1]))return false;
      const text=normalize([enemyLabel(item),item.classification?'the chorus':'',item.title,item.summary,...item.details,item.keywords].join(' '));
      return terms.every(term=>text.includes(term));
    });
  }
  function currentKit(context={}){
    if(context.weaponStudy)return context.weaponVariant==='beam'?'WEAPON BENCH // PRISM BEAM · HOLD FIRE; RELEASE TO COOL · SUPPORT FIRE OFF':'WEAPON BENCH // STANDARD CANNON · TAP OR CHARGE · SUPPORT FIRE OFF';
    const level=Math.max(0,Math.min(3,Math.floor(Number(context.forceLevel)||0))),color=['red','blue','yellow'].includes(context.forceColor)?context.forceColor:null;
    if(!level||!color)return'No active Force equipped. Your first colored crystal equips the detachable gun.';
    const patterns={red:['one direct shot','one stronger direct shot','direct fire with one extra regular-target penetration'],blue:['two angled shots; one boundary bounce each','two stronger angled shots; one boundary bounce each','three lanes including a straight center shot; angled lanes can bounce twice'],yellow:['one guided ray','two guided rays','three guided rays']};
    return`Current Force: ${color[0].toUpperCase()+color.slice(1)} level ${level} — ${patterns[color][level-1]}.`;
  }
  function create(options={}){
    const doc=options.document||(typeof document==='object'?document:null),host=options.host||doc?.body;
    if(!doc?.createElement||!host?.appendChild)throw new TypeError('Field Guide needs a document and host.');
    let disposed=false,opened=false,returnFocus=null,category='combat',lastQuery='',rendered=[];
    function add(parent,tag,className,text){const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;parent.appendChild(node);return node}
    const dialog=add(host,'dialog','sf-field-guide');dialog.id='field-guide';dialog.setAttribute('aria-labelledby','field-guide-title');dialog.setAttribute('aria-describedby','field-guide-intro');
    const header=add(dialog,'header','sf-guide-header'),heading=add(header,'div');add(heading,'p','sf-guide-eyebrow','PILOT REFERENCE');const title=add(heading,'h2','','Field Guide');title.id='field-guide-title';
    const closeButton=add(header,'button','sf-guide-close','CLOSE');closeButton.type='button';closeButton.setAttribute('aria-label','Close Field Guide');
    const guideIntro='Look up a term, compare weapon patterns, or read what a part does.';
    const intro=add(dialog,'p','sf-guide-intro',guideIntro);intro.id='field-guide-intro';
    const tools=add(dialog,'div','sf-guide-tools'),label=add(tools,'label','sf-guide-search-label','SEARCH THE GUIDE');label.setAttribute('for','field-guide-search');
    const searchRow=add(tools,'div','sf-guide-search-row'),input=add(searchRow,'input','sf-guide-search');input.id='field-guide-search';input.type='search';input.maxLength=100;input.autocomplete='off';input.spellcheck=false;input.placeholder='DOSE, blue laser, Deathknell, Peregrine…';input.setAttribute('aria-controls','field-guide-results');
    const clearButton=add(searchRow,'button','sf-guide-clear','CLEAR');clearButton.type='button';clearButton.setAttribute('aria-label','Clear guide search');clearButton.hidden=true;
    const nav=add(dialog,'nav','sf-guide-categories');nav.setAttribute('aria-label','Field Guide categories');
    const categoryButtons=[];
    for(const item of[{id:'all',name:'All topics'},...categories]){
      const button=add(nav,'button','sf-guide-category',item.name);button.type='button';button.dataset.guideCategory=item.id;button.setAttribute('aria-controls','field-guide-results');button.setAttribute('aria-pressed',String(item.id===category));
      button.addEventListener('click',()=>{category=item.id;render();});categoryButtons.push(button);
    }
    const kit=add(dialog,'p','sf-guide-kit');kit.id='field-guide-kit';
    const status=add(dialog,'p','sf-guide-status');status.id='field-guide-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
    const results=add(dialog,'section','sf-guide-results');results.id='field-guide-results';results.setAttribute('aria-label','Reference entries');
    function context(){try{return options.getContext?.()||{}}catch{return{}}}
    function render({preserve=false}={}){
      if(disposed)return;
      const expanded=new Set(preserve?rendered.filter(item=>item.details?.open).map(item=>item.id):[]),scroll=dialog.scrollTop;
      let focus=null;
      if(preserve)for(const item of rendered){
        if(doc.activeElement===item.summary)focus={id:item.id,paragraph:-1};
        const index=item.paragraphs.indexOf(doc.activeElement);if(index>=0)focus={id:item.id,paragraph:index};
      }
      const reading=category==='story'&&!input.value;
      dialog.dataset.view=reading?'archive':category;
      title.textContent=reading?'The war so far':'Field Guide';
      intro.textContent=category==='chorus'?'The Dark Bestias are a living fleet. Pilots name each threat for the way it hunts.':
        category==='bosses'?'Federation pilots give the largest Dark Bestias callsigns. Search by callsign, former name or mission.':
        reading?'Federation of Planets  /  Coalition flight archive  /  Triangulam':guideIntro;
      tools.hidden=reading;status.hidden=reading;
      lastQuery=String(input.value||'').slice(0,100);clearButton.hidden=!lastQuery;
      for(const button of categoryButtons)button.setAttribute('aria-pressed',String(button.dataset.guideCategory===category));
      const state=context();kit.textContent=currentKit(state);kit.hidden=reading||(state.forceLevel==null&&state.forceColor==null);
      const found=searchEntries({query:lastQuery,category,unlocked:!!options.epicsUnlocked?.(),formatBinding:options.formatBinding});results.replaceChildren();rendered=[];
      const scope=categories.find(item=>item.id===category)?.name||'All topics';status.textContent=`${found.length} ${found.length===1?'entry':'entries'} · ${scope}${lastQuery?' · Matching “'+lastQuery+'”':''}`;
      if(!found.length){const empty=add(results,'div','sf-guide-empty');add(empty,'h3','','No matching entries');add(empty,'p','','Try a shorter term or choose All topics. Example: “DOSE”, “shield” or “blue”.');return;}
      let section='';
      for(const item of found){
        if(category==='gear'&&item.section!==section){section=item.section;add(results,'h3','sf-guide-section-title',section);}
        const card=add(results,'article',item.classification?'sf-guide-entry sf-guide-enemy':'sf-guide-entry');card.dataset.guideEntry=item.id;card.dataset.guideCategory=item.category;
        if(item.rank){
          card.dataset.rank=item.rank;
          // Five columns, in art order. Campaign order can change independently.
          card.style?.setProperty('--portrait-x',(item.portrait%5)*25+'%');
          card.style?.setProperty('--portrait-y',Math.floor(item.portrait/5)*25+'%');
        }
        if(item.category==='story'||item.category==='bosses'){card.tabIndex=0;card.dataset.guideReadStop=item.id}
        add(card,'small','sf-guide-entry-category',item.label||enemyLabel(item)||categories.find(group=>group.id===item.category)?.name||'Reference');add(card,'h3','',item.title);add(card,'p','sf-guide-summary',item.summary);
        const row={id:item.id,card,details:null,summary:null,paragraphs:[]};rendered.push(row);
        if(item.details.length){
          row.details=add(card,'details','sf-guide-details');row.details.open=expanded.has(item.id);row.summary=add(row.details,'summary','','More details');row.summary.setAttribute('aria-label','More details about '+item.title);
          for(const text of item.details){const paragraph=add(row.details,'p','',text);paragraph.tabIndex=0;paragraph.dataset.guideReadStop=item.id;row.paragraphs.push(paragraph);}
        }
      }
      if(preserve){
        const row=focus&&rendered.find(item=>item.id===focus.id),target=row&&(focus.paragraph<0?row.summary:row.paragraphs[focus.paragraph]);target?.focus({preventScroll:true});
        if(Number.isFinite(scroll))dialog.scrollTop=scroll;
      }
    }
    function finished(){
      if(!opened)return;opened=false;const target=returnFocus;returnFocus=null;options.onClose?.();
      if(target?.isConnected&&typeof target.focus==='function')target.focus({preventScroll:true});
    }
    function close(){if(!opened||disposed)return;if(dialog.open&&typeof dialog.close==='function'){dialog.close();finished()}else{dialog.removeAttribute('open');finished()}}
    function open(config={}){
      if(disposed)return false;
      if(!opened){returnFocus=doc.activeElement;options.onOpen?.();}
      category=config.category==='all'||categories.some(item=>item.id===config.category)?config.category:config.query?'all':'combat';input.value=String(config.query||'').slice(0,100);render();
      if(!opened){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');opened=true;}
      dialog.scrollTop=0;
      (category==='story'?closeButton:input).focus({preventScroll:true});return true;
    }
    input.addEventListener('input',()=>{category='all';render();});
    clearButton.addEventListener('click',()=>{input.value='';category='combat';render();input.focus({preventScroll:true});});
    closeButton.addEventListener('click',close);dialog.addEventListener('close',finished);
    function dispose(){if(disposed)return;close();disposed=true;dialog.remove();}
    render();
    return Object.freeze({open,close,refresh:()=>render({preserve:true}),dispose,get isOpen(){return opened},get element(){return dialog}});
  }
  return freeze({categories,entries,resolveEntries,searchEntries,currentKit,create});
});
