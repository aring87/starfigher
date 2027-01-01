/* One concise explanation for the hit that removed hull. Presentation only. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterCombatLoss=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const message=(key,label,tip)=>Object.freeze({key,label,tip});
  function describe(source={}){
    if(!source||typeof source!=='object')source={};
    if(source.kind==='toxin')return message('toxin','RITUAL TOXIN','Destroy the bright active guardian before the timer expires to protect the next phase.');
    if(source.kind==='beam'&&source.refraction)return message('refraction','REFRACTION LANCE','Move as soon as the lance charges. Stay clear until the beam fades.');
    if(source.kind==='beam')return message('beam','BOSS BEAM','Change height when the middle head glows. Destroy it to disable the beam.');
    if(source.kind==='glass')return message('glass','THE LAST PANE BROKE','A closing ring shows how long a ship has pulled. Shoot it before the ring is full, and fly low to stop the divers.');
    if(source.kind==='clamp')return message('clamp','CABLE SNAG','Shoot the orange motor before the timer closes.');
    if(source.kind==='mine')return message('mine','MIRROR MINE','Line up with a mine, then leave its lane as soon as the ring turns orange.');
    if(source.kind==='fang')return message('fang','CLOSING JAWS','Break the glowing root, then stay inside the gap until the teeth pass.');
    if(source.kind==='searchlight')return message('searchlight','SEARCHLIGHT','Wait until the beam turns orange, then move above or below it.');
    if(source.kind==='volley')return message('volley','FLEET VOLLEY','Lure Echo into the first lane and move away after the guns lock.');
    if(source.kind==='winch')return message('winch','TRACTOR LOCK','Release Fire. Wait for the third knock, then tap Fire twice before the ring closes.');
    if(source.kind==='seat')return message('seat','YOU SAT DOWN','Three taps mean: you awake? Tap Fire twice to answer before the ring closes. Holding the button down does not count.');
    if(source.kind==='contact')return message('contact',source.boss?'BOSS COLLISION':'ENEMY COLLISION','Keep clear of the enemy hull. Use precision flight to move through a clear lane.');
    if(source.kind==='hazard'){
      if(source.hazardType==='bell-buoy')return message('bell-buoy','ANGLER BUOY','Shoot the buoy or pass above or below its three open vanes.');
      if(source.hazardType==='well')return message('gravity','GRAVITY WELL','Move around the well’s center and correct your flight as it pulls you.');
      if(source.hazardType==='beam')return message('hazard-beam','ENVIRONMENT BEAM','Move away from the flash before the beam fires.');
      if(source.hazardType==='runner')return message('runner','RUNAWAY LADLE','Watch the arrows at the right edge. Change height before the ladle comes through.');
      if(source.hazardType==='fall'){
        const drop={crystal:['FALLING CRYSTAL','Dust falls'],icicle:['FALLING ICE','Frost falls'],plate:['LOOSE HULL PLATE','Sparks fall'],pane:['FALLING GLASS','Glass dust falls'],cinder:['FALLING SLAG','Embers fall'],key:['SPINNING SEED','Leaves fall']}[source.variant]||['ROCKFALL','Dust falls'];
        return message('fall',drop[0],drop[1]+' first. Leave that column, or shoot what drops.')
      }
      if(source.hazardType==='spear'){
        const reach={flare:['FUEL FLARE','The leak glows before it lights.'],cable:['LIVE CABLE','The cable glows before it sparks.'],weight:['CHAIN WEIGHT','Watch for a flash before the weight drops.'],root:['REDLASH ROOT','The wall glows before it reaches out.'],pour:['MOLTEN POUR','The spout glows before it opens.'],steam:['STEAM JET','The pipe glows before it bursts.'],geyser:['MOLTEN GEYSER','The floor glows before it erupts.'],smoker:['BLACK SMOKER','The sea floor glows before it erupts.'],briar:['IRON BRIAR','The hedge glows before it grows.'],feeler:['FEELER','The wall glows before it reaches out.']}[source.variant];
        return message('spear',reach?.[0]||'CRYSTAL SPEAR',(reach?.[1]||'A bright crack opens where it will grow.')+' Cross on the other side of the lane.')
      }
      if(source.hazardType==='claw')return message('claw','DREADNOUGHT CLAW','Watch for flashes on the right. Change height before the claws strike.');
      if(source.hazardType==='tide')return message('tide','ACID','Climb as the acid rises. Stay high until it drains.');
      if(source.hazardType==='cell')return message('cell','PALE CELL','One hit pops a cell. Shoot the ones in your row, or let them drift past.');
      if(source.hazardType==='strike'&&source.variant==='tower')return message('tower','SIGNAL BEAM','Watch for the arrows. Move sideways between the rising beams.');
      if(source.hazardType==='ring')return message('ring','SIGNAL PULSE','Look for the opening in each pulse and fly through it.');
      if(source.hazardType==='ladder')return message('ladder','DYING SHIELD','The posts light up at the bottom first. Cross above the posts, or go under the arc once it has climbed past you.');
      if(source.hazardType==='watch')return message('watch','GUARD BUOY','Stay out of its searchlight. If it locks on, change direction or shoot the buoy.');
      if(source.hazardType==='bulkhead')return message('bulkhead','LOCKDOWN DOOR','Line up with the opening as the doors slide shut.');
      if(source.hazardType==='clean')return message('clean','CLEANING LIGHT','Watch the ceiling and floor. Fly away from the flashing lamps.');
      if(source.hazardType==='pod')return message('pod','SPORE POD','Shoot it from a distance. It bursts soon after you come close.');
      if(source.hazardType==='husk')return message('husk','DEAD SHIP','They hold still until something touches or shoots them. Fly around them, or use the big ones as cover.');
      if(source.hazardType==='derelict')return message('derelict','DRIFTING CRUISER','It crosses the screen in one slow line. Move to the side it came from.');
      if(source.hazardType==='reactor')return message('reactor','DYING REACTOR','Give the reactor a wide berth before the core turns pink.');
      if(source.hazardType==='guardmine')return message('guardmine','HONOR GUARD MINE','They stand in two lines. Fly down the middle, or shoot a gap in the line.');
      if(source.hazardType==='dart')return message('dart','PANICKED SHUTTLE','Change height when you hear the horn. The shuttle flies straight ahead.');
      if(source.hazardType==='box')return message('box','LOST CARGO','Containers tumble in with a gap between them. Fly through the gap, or shoot one open.');
      if(source.hazardType==='fuel')return message('fuel','BURNING FUEL','Leave room around the fuel drops. Fire jumps from one drop to the next.');
      if(source.hazardType==='drum')return message('drum','LOOSE FUEL DRUM','Shoot the drum from a distance. It blinks just before it blows.');
      if(source.hazardType==='arm')return message('arm','REDLASH REACHED OUT','Dodge the claw when Redlash winds up. Shoot the extended arm to free Mercy Four.');
      if(source.hazardType==='swing')return message('swing','LOOSE CABLE','Watch the glowing cable tip. Pass underneath as it swings away.');
      if(source.hazardType==='spark')return message('spark','SPARKS FROM A CUT END','Watch the cut ends. Dodge low when the ceiling sparks and high when the floor sparks.');
      if(source.hazardType==='whip')return message('whip','THE CABLE MOVED','Pull away from the cable when the end flashes. Wait for the wave to pass.');
      if(source.hazardType==='static')return message('static','STATIC BETWEEN SHIPS','Fly around the pair when the ships glow. Cross between them while they are dark.');
      if(source.hazardType==='reach')return message('reach','REACHING THREAD','The thread strikes where you were when it charged. Keep moving.');
      if(source.variant==='satellite')return message('satellite','DEAD SATELLITE','It tumbles slowly. Shoot it apart, or fly around the panels.');
      if(source.variant==='cableice')return message('cableice','ICE OFF THE CABLE','One hit breaks a piece. Shoot the ones in your row, or stay away from the cable.');
      if(source.hazardType==='mast')return message('mast','TOPPLING MAST','Watch for a shaking mast. Fly above its tip or away from the fall.');
      if(source.hazardType==='storm'&&source.variant==='toll')return message('toll','THE BELL','Its sound fills the field. Fly to the bright row marked LIGHT before it tolls, and follow the row as it drifts.');
      if(source.hazardType==='storm')return message('storm','SOLAR FLARE','Fly to the dark row marked SHADOW before the flash, and follow it as it drifts.');
      if(source.hazardType==='loop')return message('loop','PLASMA LOOP','Watch for two glowing spots. Stay low between them or fly above the arch.');
      if(source.hazardType==='lens')return message('lens','BURNING GLASS','Keep moving across the path of the bright spot as it sweeps past.');
      if(source.hazardType==='hand')return message('hand','CLOCK HAND','Cross just after the hand ticks or fly around its tip.');
      if(source.hazardType==='cue')return message('cue','CONDUCTED VOLLEY','The numbers show the order the rows fire in. Leave row 1 first, then move back once it has fired.');
      if(source.hazardType==='infall')return message('infall','FALLING WRECKAGE','Watch the arrows on the left. Change height to dodge the wreckage.');
      if(source.hazardType==='moon')return message('moon','ORBITING ROCK','Shoot the rocks or keep clear of their orbit.');
      if(source.hazardType==='gear')return message('gear','LOOSE GEAR','Move to the opposite side as the gear rolls past.');
      if(source.hazardType==='horizon')return message('horizon','THE EDGE','Fly left against the pull until the edge sinks back.');
      if(source.hazardType==='strike')return message('strike','LIGHTNING','Watch the lightning symbols. Move sideways between strikes.');
      if(source.hazardType==='saw')return message('saw','PRUNING SAW','Fly under the swing or shoot the blade until it breaks.');
      if(source.hazardType==='gate'&&source.variant==='leg')return message('leg','HARVESTER LEG','Fly low. Each leg lifts as it reaches you.');
      if(source.hazardType==='gate')return message('gate','SECTOR HAZARD','Move into the opening before the barrier reaches the fighter.');
      if(source.variant==='arc')return message('arc','BROKEN BEACON RING','A few shots break each piece. There is open sky above and below every one.');
      if(source.variant==='foil')return message('foil','TORN MIRROR','A few shots break each piece. The gaps between them are wide enough to fly through.');
      if(source.variant==='jelly')return message('jelly','STINGING JELLYFISH','Shoot a way through, or use the wide opening in the curtain.');
      return message('debris',source.mine?'DRIFTING MINE':'FLYING DEBRIS','Shoot debris or ram it with the Force Pod. Keep the fighter’s hull clear.');
    }
    if(source.kind==='projectile'){
      if(source.echo)return message('echo','YOUR OWN ECHO','It flies the rows you flew a moment ago. Keep moving to new rows, or stop and shoot it down.');
      if(source.pressureLance)return message('lance','AMBER LANCE','Reposition when the amber charge locks on. Amber fire passes through the Force Pod and Bits.');
      if(source.wall)return message('wall','AMBER WALL','Move into the wall’s open gap. The Force Pod and Bits cannot stop amber fire.');
      if(source.piercing)return message('piercing','PIERCING SHOT','Evade amber fire; it passes through the Force Pod and Defense Bits.');
      if(source.homing)return message('tracking','TRACKING SHOT','Change lanes to evade tracking fire. The Force Pod and Bits can block pink shots.');
      return message('shot','HOSTILE SHOT','Block pink shots with the Force Pod or Defense Bits, or move through an open lane.');
    }
    return message('unknown','HULL DAMAGE','Use precision flight for small corrections and watch for an open lane.');
  }
  return Object.freeze({version:1,describe});
});
