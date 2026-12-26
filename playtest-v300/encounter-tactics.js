/* Authored weapon support groups. Pure encounter data; image loading, debris,
 * attack emission and damage remain the live game's responsibility.
 */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterEncounterTactics=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value)}return value};
  const miniNames=[
    ['Scrapper','Wreck Reaver','Salvage Hunter'],
    ['Smelter','Forge Gnawer','Furnace Gunner'],
    ['Hound','Abyss Stalker','Deep Pursuit'],
    ['Splinter','Vesper Shard','Crystal Skirmisher'],
    ['Briar','Seed Tyrant','Seed Caster'],
    ['Gullet','Hollow Maw','Broadside Gunner'],
    ['Static','Relay Warden','Relay Guard'],
    ['Torch','Cinder Seraph','Solar Striker'],
    ['Slingshot','Gravity Lancer','Orbital Gunner'],
    ['Blackout','Signal Executor','Hive Sentinel']
  ];
  const miniTactics=[
    'Block pink fire. Break a side assembly to open its firing lane.',
    'Silence a side cannon to remove its fan, then work the center reactor.',
    'Evade tracking fire. Break side fins to reduce pursuit.',
    'Find a gap in the rotating ring and break a side fin to widen it.',
    'Hold a gap in the seed ring and strip its side assemblies.',
    'Break one side cannon, then cross through its missing salvo.',
    'Block the fan with Force. Break side hardware to weaken support.',
    'Reposition between spreads. Break a wing to thin the next fan.',
    'Read the ring speed. Break a side plate to open a safer arc.',
    'Block pink fire. Evade amber shots and strip the outer weapons.'
  ];
  const bossNames=[
    ['Redlash','The Bloodstar','Tentacle Barrage'],
    ['Splitjaw','Twin Maw','Twin Salvos'],
    ['Spindle','Helix Crown','Rotating Barrage'],
    ['Razorgill','Rift Wraith','Refraction Lance'],
    ['Thornwheel','Iron Bloom','Armored Barrage'],
    ['Undertow','Void Leviathan','Ambush Predator'],
    ['Shatterwing','Prism Warden','Prism Barrage'],
    ['Deathknell','Gravebell','Overhead Rain'],
    ['Sunfang','Solar Hydra','Three-Headed Striker'],
    ['Conductor','Omega Heart','Command Core']
  ];
  const bossTactics=[
    'Use Force on aimed fire and break tentacles to open gaps in the rotating barrage.',
    'Silence one jaw to remove its fan and attack through that opening.',
    'Move through rotating gaps and break crown shells to remove their spokes.',
    'Dodge the dashed Refraction Lance after it locks. Break crescent blades to open gaps in the volleys.',
    'Hold a gap in the ring. Break the mandibles to widen that gap.',
    'Evade its lunge and break tails to weaken tracking fire and outer fan lanes.',
    'Read the rotating layers and break crystal fins to open their firing arcs.',
    'Dodge marked drops. Break chain weights to clear lanes and the horn to weaken pursuit.',
    'Sever a head to stop its fan. The middle head also powers the beam.',
    'Use Force on pink volleys and destroy tendrils to thin its changing patterns.'
  ];
  const epicNames=[
    ['Requiem','Null Cathedral','Ritual Guardian'],
    ['Blight','Miasma Throne','Toxin Carrier']
  ];
  const epicTactics=[
    'Dismantle tendrils between rituals, then destroy the active guardian.',
    'Strip firing heads and rear spines between rituals. Defeat the active guardian.'
  ];
  const bossCounts=[[8,8],[3,4],[3,4],[3,4],[3,4],[5,6],[3,4],[3,4],[3,4],[3,5]],epicCounts=[[3,4,5,7],[3,4,5,7]];
  // Campaign order is independent of the permanent art, damage and save IDs.
  const bossRotation=freeze([0,2,3,4,1,5,6,7,8,9]);
  // What the player reads. The game itself counts the ten boss missions (wave, stage id, saves);
  // on screen all sixteen levels count in story order, so six numbers belong to the story levels.
  const missionNumbers=freeze([2,3,4,5,6,7,8,11,12,15]),storyNumbers=freeze({exodus:1,vigil:9,embassy:10,kite:13,tether:14,flight:16});
  const missionNumber=wave=>missionNumbers[wave-1]||wave;
  const callsign=([title,previous,role])=>({title,previous,role,name:title.toUpperCase()});
  const catalogue=freeze([
    ...miniNames.map((row,type)=>({id:'mini-'+type,kind:'mini',type,mission:type+1,...callsign(row),tactic:miniTactics[type]})),
    ...bossNames.map((row,type)=>({id:'boss-'+type,kind:'boss',type,mission:bossRotation.indexOf(type)+1,...callsign(row),tactic:bossTactics[type]})),
    ...epicNames.map((row,epicId)=>({id:'epic-'+epicId,kind:'boss',type:10+epicId,epicId,...callsign(row),tactic:epicTactics[epicId]}))
  ]);
  const part=(id,label,...indices)=>({id,label,indices});
  const range=(start,end,make)=>Array.from({length:Math.max(0,end-start)},(_,index)=>make(start+index));
  function hydraParts(nodeCount){return[
    part('hydra-head-0','upper head',0),part('hydra-head-1','middle head',1),part('hydra-head-2','lower head',2),
    ...range(4,nodeCount,index=>part('hydra-spine-'+index,'rear spine '+(index-3),index))
  ]}
  function describe(input){
    if(!input||typeof input!=='object'||Array.isArray(input))return null;
    const {kind,type,epicId}=input,phase=input.phase===undefined?1:input.phase;
    if(!['mini','boss'].includes(kind)||!Number.isInteger(type)||!Number.isInteger(phase))return null;
    const epic=kind==='boss'&&(epicId!==undefined||type>=10);
    const anomaly=epic?(epicId===undefined?type-10:epicId):null;
    if(epic&&(!Number.isInteger(anomaly)||anomaly<0||anomaly>1||type!==10+anomaly))return null;
    if(!epic&&(type<0||type>9)||phase<1||phase>(kind==='mini'?1:epic?4:2))return null;
    const expected=kind==='mini'?3:epic?epicCounts[anomaly][phase-1]:bossCounts[type][phase-1];
    const nodeCount=input.nodeCount===undefined?expected:input.nodeCount;
    if(!Number.isInteger(nodeCount)||nodeCount<1||nodeCount>32)return null;
    const row=catalogue.find(item=>item.kind===kind&&item.type===type);
    let parts=[],fanPorts={},beamPart,rainParts;
    if(kind==='mini'){
      parts=[part('upper','upper assembly',0),part('lower','lower assembly',2)];
      fanPorts={upper:'upper',lower:'lower'};
    }else if(epic){
      if(anomaly===0)parts=range(1,nodeCount,index=>part('omega-tendril-'+index,'tendril '+index,index));
      else parts=hydraParts(nodeCount);
    }else switch(type){
      case 0:parts=range(2,Math.min(8,nodeCount),index=>part('bloodstar-tentacle-'+index,'tentacle '+(index-1),index));break;
      case 1:
        parts=phase===1?[part('upper-jaw','upper jaw',0),part('lower-jaw','lower jaw',1)]:[part('upper-jaw','upper jaw',0,2),part('lower-jaw','lower jaw',1,3)];
        fanPorts={upper:'upper-jaw',lower:'lower-jaw'};break;
      case 2:parts=[part('shell-0','upper crown shell',0),part('shell-1','lower crown shell',1),...(phase===2?[part('shell-3','rear crown blade',3)]:[])];break;
      case 3:parts=[part('rift-blade-0','upper crescent blade',0),part('rift-blade-1','lower crescent blade',1),...(phase===2?[part('rift-blade-2','rear crescent blade',2)]:[])];break;
      case 4:parts=[part('bloom-jaw-0','upper mandible',0),part('bloom-jaw-1','forward beak',1),part('bloom-jaw-2','lower mandible',2)];break;
      case 5:parts=range(3,nodeCount,index=>part('void-tail-'+index,'ventral tail '+(index-2),index));break;
      case 6:parts=range(1,nodeCount,index=>part('prism-fin-'+index,index===1?'upper crystal fin':index===2?'lower crystal fin':'rear crystal fin',index));break;
      case 7:
        parts=[part('grave-horn','crown horn',0),...(phase===1?[part('grave-right-weight','right chain weight',2)]:[part('grave-left-weight','left chain weight',2),part('grave-right-weight','right chain weight',3)])];
        rainParts=parts.filter(item=>item.id!=='grave-horn').map(item=>item.id);break;
      case 8:
        parts=hydraParts(nodeCount);fanPorts={upper:'hydra-head-0',middle:'hydra-head-1',lower:'hydra-head-2'};beamPart='hydra-head-1';break;
      default:parts=range(1,nodeCount,index=>part('omega-tendril-'+index,'tendril '+index,index));break;
    }
    return freeze({name:row.name,tactic:row.tactic,parts,fanPorts,...(beamPart?{beamPart}:{}),...(rainParts?{rainParts}:{})});
  }
  function status(definition,nodes){
    if(!definition||typeof definition!=='object'||!Array.isArray(definition.parts)||!Array.isArray(nodes))return freeze([]);
    if(definition.parts.some(item=>!item||typeof item!=='object'||!Array.isArray(item.indices)))return freeze([]);
    return freeze(definition.parts.map(item=>({
      ...item,indices:[...item.indices],
      // A missing support is never evidence that a shared weapon was severed.
      destroyed:item.indices.length>0&&item.indices.every(index=>Number.isInteger(index)&&index>=0&&Object.hasOwn(nodes,index)&&nodes[index]?.destroyed===true)
    })));
  }
  return freeze({version:1,catalogue,bossRotation,missionNumber,storyNumbers,describe,status});
});
