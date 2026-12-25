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
    if(source.kind==='beam'&&source.refraction)return message('refraction','REFRACTION LANCE','Move off the dashed line as soon as it locks. Stay clear until the beam fades.');
    if(source.kind==='beam')return message('beam','BOSS BEAM','Dodge the marked lane during the charge. Destroy the middle head to disable the beam.');
    if(source.kind==='glass')return message('glass','THE LAST PANE BROKE','A closing ring shows how long a ship has pulled. Shoot it before the ring is full, and fly low to stop the divers.');
    if(source.kind==='seat')return message('seat','YOU SAT DOWN','Three taps mean: you awake? Tap Fire twice to answer before the ring closes. Holding the button down does not count.');
    if(source.kind==='contact')return message('contact',source.boss?'BOSS COLLISION':'ENEMY COLLISION','Keep clear of the enemy hull. Use precision flight to move through a clear lane.');
    if(source.kind==='hazard'){
      if(source.hazardType==='bell-buoy')return message('bell-buoy','ANGLER BUOY','Shoot the buoy or pass above or below its three open vanes.');
      if(source.hazardType==='well')return message('gravity','GRAVITY WELL','Move around the well’s center and correct your flight as it pulls you.');
      if(source.hazardType==='beam')return message('hazard-beam','ENVIRONMENT BEAM','Leave the marked lane before the beam activates.');
      if(source.hazardType==='runner')return message('runner','RUNAWAY LADLE','Its rail lights up first. Leave that row before the ladle comes through.');
      if(source.hazardType==='fall'){
        const drop={crystal:['FALLING CRYSTAL','Dust falls'],icicle:['FALLING ICE','Frost falls'],plate:['LOOSE HULL PLATE','Sparks fall'],pane:['FALLING GLASS','Glass dust falls'],cinder:['FALLING SLAG','Embers fall'],key:['SPINNING SEED','Leaves fall']}[source.variant]||['ROCKFALL','Dust falls'];
        return message('fall',drop[0],drop[1]+' first. Leave that column, or shoot what drops.')
      }
      if(source.hazardType==='spear'){
        const reach={flare:['FUEL FLARE','The leak glows before it lights.'],cable:['LIVE CABLE','The cable glows before it sparks.'],weight:['CHAIN WEIGHT','The way down is marked before it drops.'],root:['REDLASH ROOT','The wall glows before it reaches out.'],pour:['MOLTEN POUR','The spout glows before it opens.'],steam:['STEAM JET','The pipe glows before it bursts.'],geyser:['MOLTEN GEYSER','The floor glows before it erupts.'],smoker:['BLACK SMOKER','The sea floor glows before it erupts.'],briar:['IRON BRIAR','The hedge glows before it grows.'],feeler:['FEELER','The wall glows before it reaches out.']}[source.variant];
        return message('spear',reach?.[0]||'CRYSTAL SPEAR',(reach?.[1]||'A bright crack opens where it will grow.')+' Cross on the other side of the lane.')
      }
      if(source.hazardType==='claw')return message('claw','DREADNOUGHT CLAW','Its rows light up first. Fly to the row that stays dark.');
      if(source.hazardType==='tide')return message('tide','ACID','A dashed line shows how high it will rise. Stay above that line until it drains.');
      if(source.hazardType==='cell')return message('cell','PALE CELL','One hit pops a cell. Shoot the ones in your row, or let them drift past.');
      if(source.hazardType==='strike'&&source.variant==='tower')return message('tower','SIGNAL BEAM','Bright lines show where each beam rises. Move left or right into the open air between them.');
      if(source.hazardType==='ring')return message('ring','SIGNAL PULSE','Green marks show the way through. Stay between them as each ring passes.');
      if(source.hazardType==='ladder')return message('ladder','DYING SHIELD','The posts light up at the bottom first. Cross above the posts, or go under the arc once it has climbed past you.');
      if(source.hazardType==='watch')return message('watch','GUARD BUOY','Stay out of its beam, or shoot it. It fires along the dashed line once it has seen you.');
      if(source.hazardType==='bulkhead')return message('bulkhead','LOCKDOWN DOOR','The two orange lines mark the gap that stays open. Be level with it before the doors meet.');
      if(source.hazardType==='clean')return message('clean','CLEANING LIGHT','The striped half of the room burns next. Cross to the other half, then cross back.');
      if(source.hazardType==='pod')return message('pod','SPORE POD','Shoot it from a distance. It bursts soon after you come close.');
      if(source.hazardType==='husk')return message('husk','DEAD SHIP','They hold still until something touches or shoots them. Fly around them, or use the big ones as cover.');
      if(source.hazardType==='derelict')return message('derelict','DRIFTING CRUISER','It crosses the screen in one slow line. Move to the side it came from.');
      if(source.hazardType==='reactor')return message('reactor','DYING REACTOR','The dashed ring shows how far it will reach. Be outside the ring before the core turns pink.');
      if(source.hazardType==='guardmine')return message('guardmine','HONOR GUARD MINE','They stand in two lines. Fly down the middle, or shoot a gap in the line.');
      if(source.hazardType==='dart')return message('dart','PANICKED SHUTTLE','It flies straight down the marked lane. Leave the lane while the horn sounds.');
      if(source.hazardType==='box')return message('box','LOST CARGO','Containers tumble in with a gap between them. Fly through the gap, or shoot one open.');
      if(source.hazardType==='fuel')return message('fuel','BURNING FUEL','The flame runs along the dotted line of drops. Move away from the line before it lights.');
      if(source.hazardType==='drum')return message('drum','LOOSE FUEL DRUM','A hit drum blinks, then explodes as far as its ring. Shoot it from a distance.');
      if(source.hazardType==='arm')return message('arm','REDLASH REACHED OUT','A dotted curve shows where the arm will go. Stay off the curve, then shoot any part of the arm.');
      if(source.hazardType==='swing')return message('swing','LOOSE CABLE','The dotted curve shows where its end swings. Pass below the curve.');
      if(source.hazardType==='spark')return message('spark','SPARKS FROM A CUT END','Dashed lines mark where it will spark. They take turns from above and below, so change height.');
      if(source.hazardType==='whip')return message('whip','THE CABLE MOVED','A dashed curve shows how far the wave will reach. Leave that side of the cable until it has passed.');
      if(source.hazardType==='static')return message('static','STATIC BETWEEN SHIPS','A dotted line shows before it sparks. Fly around the pair, or pass between them while it is dark.');
      if(source.hazardType==='reach')return message('reach','REACHING THREAD','It strikes along the dashed line, at the place where you were. Move off the line and keep moving.');
      if(source.variant==='satellite')return message('satellite','DEAD SATELLITE','It tumbles slowly. Shoot it apart, or fly around the panels.');
      if(source.variant==='cableice')return message('cableice','ICE OFF THE CABLE','One hit breaks a piece. Shoot the ones in your row, or stay away from the cable.');
      if(source.hazardType==='mast')return message('mast','TOPPLING MAST','It falls inside the curve drawn on the field. Fly above the curve or to its other side.');
      if(source.hazardType==='storm'&&source.variant==='toll')return message('toll','THE BELL','Its sound fills the field. Fly to the bright row marked LIGHT before it tolls, and follow the row as it drifts.');
      if(source.hazardType==='storm')return message('storm','SOLAR FLARE','Fly to the dark row marked SHADOW before the flash, and follow it as it drifts.');
      if(source.hazardType==='loop')return message('loop','PLASMA LOOP','Its arch is drawn first. Stay well inside it or fly over the top, but never touch the line.');
      if(source.hazardType==='lens')return message('lens','BURNING GLASS','The bright spot follows a dotted line. Leave that line before the spot reaches you.');
      if(source.hazardType==='hand')return message('hand','CLOCK HAND','It moves only on the tick, to the place drawn in dashes. Fly over its tip, or cross right after it moves.');
      if(source.hazardType==='cue')return message('cue','CONDUCTED VOLLEY','The numbers show the order the rows fire in. Leave row 1 first, then move back once it has fired.');
      if(source.hazardType==='infall')return message('infall','FALLING WRECKAGE','It comes from behind. Its row lights up first, so leave that row.');
      if(source.hazardType==='moon')return message('moon','ORBITING ROCK','Shoot the rocks, or stay outside the dashed circle they fly on.');
      if(source.hazardType==='gear')return message('gear','LOOSE GEAR','A dashed line shows how much of the lane it takes. Stay on the other side until it has rolled by.');
      if(source.hazardType==='horizon')return message('horizon','THE EDGE','A dashed curve shows how far it will come. Fly left, against the pull, until it sinks back.');
      if(source.hazardType==='strike')return message('strike','LIGHTNING','Bright lines show where it lands. Move left or right into the open air between them.');
      if(source.hazardType==='saw')return message('saw','PRUNING SAW','Its path is marked before it drops. Fly under the swing, or shoot the blade until it breaks.');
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
