(() => {
  'use strict';

  window.STARFIGHTER_STAGES = [
    {
      speaker:'sen',dispatch:'Sen here. I saw you turn. I’ll keep the channel open.',
      id:1,name:'SHATTERED MERIDIAN',sector:'ORBITAL GRAVEYARD',art:'assets/levels/level-01-shattered-meridian.png',
      briefing:'Break up the wreckage with your cannon or ram it with the Force Pod.',hazard:'wreck',hazardLabel:'DRIFTING WRECKAGE',
      sky:['#030718','#21114a','#5b2876'],accent:'#62eaff',accent2:'#d66cff',silhouette:'#050815',enemyStyle:'drift',scroll:1
    },
    {
      speaker:'visor',dispatch:'Kite used to buy glass here. The furnaces are still hot.',
      id:2,name:'CINDER RAIL',sector:'MOBILE FOUNDRY',art:'assets/levels/level-02-cinder-rail.png',
      lanes:[.50,.34,.66,.42,.63],formation:[-35,-12,12,35],
      briefing:'Follow the green markers through alternating openings in the piston line.',hazard:'piston',hazardLabel:'CRUSHER ARRAY',
      sky:['#0a0505','#4a130c','#e35b16'],accent:'#ffb13c',accent2:'#3ff3df',silhouette:'#090506',enemyStyle:'rail',scroll:1.12
    },
    {
      speaker:'visor',dispatch:'A Federation beacon. Something’s calling from under the water.',
      id:3,name:'PELAGIC TRENCH',sector:'ABYSSAL FACILITY',art:'assets/levels/level-03-pelagic-trench.png',
      lanes:[.51,.42,.6,.45],formation:[10,-39,-51,26],
      briefing:'Ride the current through gaps in the mines. Shoot a mine to open a path.',hazard:'current',hazardLabel:'PRESSURE SURGE',
      sky:['#01080e','#052d3c','#087b77'],accent:'#54fff0',accent2:'#82ff72',silhouette:'#010a0d',enemyStyle:'swim',scroll:.82
    },
    {
      speaker:'sen',dispatch:'Fly between the crystals. I can trace her signal.',
      id:4,name:'CRYSTAL VESPER',sector:'PRISM CATHEDRAL',art:'assets/levels/level-04-crystal-vesper.png',
      formation:[-46,46,-25,25],
      briefing:'Move clear of the two guide rails before the prism fires along them.',hazard:'prism',hazardLabel:'REFRACTION LANCE',
      sky:['#07051a','#222061','#56369a'],accent:'#c8f8ff',accent2:'#df78ff',silhouette:'#080717',enemyStyle:'mirror',scroll:.94
    },
    {
      speaker:'visor',dispatch:'That’s Kite steel in their hulls. I know the mill stamp.',
      id:5,name:'IRON ORCHARD',sector:'AUTONOMOUS COLONY',art:'assets/levels/level-05-iron-orchard.png',
      lanes:[.47,.65,.38,.56],formation:[-48,-12,46,12],
      briefing:'Follow the opening as the cables bend. Stay between the green markers.',hazard:'vine',hazardLabel:'CABLE BLOOM',
      sky:['#06100e','#174139','#805b1a'],accent:'#ffcc55',accent2:'#5fffd2',silhouette:'#06100c',enemyStyle:'seed',scroll:.9
    },
    {
      speaker:'visor',dispatch:'The walls are breathing. I’m inside one of them.',
      id:6,name:'HOLLOW ENGINE',sector:'LIVING DREADNOUGHT',art:'assets/levels/level-06-hollow-engine.png',
      lanes:[.5,.37,.63,.43],formation:[-32,16,50,-10],
      briefing:'The jaws breathe in and out. Aim for the middle as they close.',hazard:'maw',hazardLabel:'PERISTALTIC GATE',
      sky:['#090307','#321019','#173d2a'],accent:'#69ff86',accent2:'#ff526e',silhouette:'#080306',enemyStyle:'pulse',scroll:.78
    },
    {
      speaker:'mara',dispatch:'I hear you. I’ve moved everyone under the relay shield.',
      id:7,name:'NECROPOLIS RELAY',sector:'DEAD SIGNAL ARRAY',art:'assets/levels/level-07-necropolis-relay.png',
      lanes:[.32,.72,.39,.65],formation:[-56,0,56,0],
      briefing:'Each relay shifts once. Watch the markers before committing to a lane.',hazard:'emp',hazardLabel:'EMP ECHO',
      sky:['#030711','#15223c','#342658'],accent:'#86efff',accent2:'#aa79ff',silhouette:'#03060d',enemyStyle:'ghost',scroll:.86
    },
    {
      speaker:'visor',dispatch:'The heat’s burning through the signal. Stay with me, Mara.',
      id:8,name:'HELIOS SCAR',sector:'CORONAL HARVESTER',art:'assets/levels/level-08-helios-scar.png',
      lanes:[.30,.70,.35,.72],formation:[-57,-19,19,57],
      briefing:'Follow the moving shadow between the two advancing solar fronts.',hazard:'flare',hazardLabel:'CORONAL FRONT',
      sky:['#120805','#7e280d','#ffe07a'],accent:'#fff3ad',accent2:'#ff6638',silhouette:'#0e0807',enemyStyle:'solar',scroll:1.16
    },
    {
      speaker:'visor',dispatch:'Sen, check my telemetry. The engine just skipped a beat.',
      id:9,name:'EVENTIDE ENGINE',sector:'GRAVITY OBSERVATORY',art:'assets/levels/level-09-eventide-engine.png',
      lanes:[.48,.73,.28,.61,.36],formation:[0,-52,52,0],
      briefing:'Steer against the blue arrows. The bright rim of each well deals damage.',hazard:'gravity',hazardLabel:'GRAVITY WELL',
      sky:['#010208','#100d2d','#39226a'],accent:'#b8f6ff',accent2:'#9e68ff',silhouette:'#02030a',enemyStyle:'orbit',scroll:.72
    },
    {
      speaker:'visor',dispatch:'One clear shot. Keep recording, Sen.',
      id:10,name:'LAST SIGNAL',sector:'BEACON ZERO',art:'assets/levels/level-10-last-signal.png',
      lanes:[.37,.58,.5,.65,.42,.5],formation:[-60,38,-22,59],
      briefing:'Slip through the gate, break the debris and dodge the locked beam.',hazard:'collapse',hazardLabel:'CORE COLLAPSE',
      sky:['#02040b','#10295a','#641d65'],accent:'#efffff',accent2:'#ff4fbd',silhouette:'#02040a',enemyStyle:'apex',scroll:1.04
    }
  ];
})();
