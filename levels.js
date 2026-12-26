(() => {
  'use strict';

  window.STARFIGHTER_STAGES = [
    {
      speaker:'sen',dispatch:'Sen here. I saw you turn. I’ll keep the channel open.',
      id:1,name:'SHATTERED MERIDIAN',sector:'ORBITAL GRAVEYARD',art:'assets/levels/level-01-shattered-meridian.png',
      briefing:'Break up the wreckage with your cannon or ram it with the Force Pod.',hazard:'wreck',hazardLabel:'DRIFTING WRECKAGE',
      sky:['#030718','#21114a','#5b2876'],accent:'#62eaff',accent2:'#d66cff',silhouette:'#050815',enemyStyle:'drift',scroll:1,
      // First flight: places turn a little later and random dangers come slower and smaller.
      turn:19,gentle:true,
      zones:[
        {id:'fleet',name:'THE LOST FLEET',note:'SOMEBODY WAS EXPECTING THESE SHIPS.',hazard:'wreck',wild:['flares','plating'],
          layers:[
            {speed:.36,lift:24,alpha:.94,colors:['#04061a','#0b0e2c','#171c48','#2b3170','#6a62b4','#c3a5f4'],paint:'#e4dcff',
              ships:[
                {x:.13,y:.27,length:430,tall:35,angle:-.1,name:'KITE RELIEF 2',snap:-.02,bites:1},
                {x:.44,y:.77,length:350,tall:31,angle:.13,flip:true,snap:-.05,gap:24,bites:2},
                {x:.7,y:.24,length:290,tall:25,angle:.2,name:'KITE RELIEF 5',nameSize:14,nameAt:.24,snap:-.3},
                {x:.93,y:.73,length:390,tall:36,angle:-.07,name:'KITE RELIEF 1',snap:-.02,bites:1}
              ]},
            {texture:'steel',colors:['#04050f','#0c1024','#1b2143','#353d6c','#8f8ec9'],top:15,bottom:17,square:36,spikes:6,spikeLength:42,rough:.6,speed:.92,lift:24,
              glowCount:6,glowColors:['#62eaff','#ffe0a8']}
          ]},
        {id:'carrier',name:'INSIDE THE RESCUE CARRIER',note:'BEDS FOR ALL OF KITE. EVERY ONE IS EMPTY.',hazard:'wreck',
          dark:.8,night:'#02040d',failing:true,wild:['cables','breach','plating'],
          beats:[{at:22.6,kind:'lurkers',sides:'both',count:2}],
          layers:[
            {texture:'hold',fill:true,open:true,speed:.34,lift:22,colors:['#05070f','#131b30','#27345a','#435685','#7088b8','#c3d5f2'],hot:['#2a1408','#8a4313','#f08a2a','#ffe2a0'],paint:'#eef4ff',
              marks:[{text:'MEDICAL',x:.25,y:232,size:27,alpha:.62},{text:'BUNKS',x:.5,y:212,size:25,alpha:.6},{text:'1-400',x:.5,y:240,size:25,alpha:.6},{text:'KITE',x:.625,y:238,size:50,alpha:.7},{text:'RELIEF 1',x:.75,y:240,size:30,alpha:.7},{text:'BUNKS',x:0,y:212,size:25,alpha:.6},{text:'401-800',x:0,y:240,size:25,alpha:.6}],
              beams:[{x:.0625,y:18,w:250,h:430,color:'#ffc27a'},{x:.3125,y:18,w:230,h:400,color:'#ff6a48'},{x:.5625,y:18,w:270,h:450,color:'#ffd9a0'},{x:.8125,y:18,w:230,h:400,color:'#ff6a48'}],
              glints:34,glowColors:['#cfe6ff','#ffe2b0']},
            {texture:'steel',colors:['#05070f','#121829','#263149','#475674','#93a6c6'],top:34,bottom:30,square:48,spikes:8,spikeLength:78,rough:.8,speed:.94,lift:30,
              glowCount:9,glowHang:22,glowColors:['#ffc27a','#8fdcff']}
          ]},
        {id:'feeding',name:'THE FEEDING GROUND',note:'REDLASH ATE THE RESCUE FLEET.',hazard:'wreck',start:.46,
          dark:.34,night:'#0d0207',glow:2.4,grade:[['#d24a5a',.86,'multiply'],['#ff3c22',.13,'screen']],wild:['roots','plating','flares'],
          beats:[{at:13.6,kind:'lurkers',sides:'both',count:2}],
          layers:[
            {speed:.38,lift:24,alpha:.97,colors:['#0d0510','#240e22','#451a38','#742b4a','#b84c5e','#ff9f94'],hot:['#6a0f1c','#d42a22','#ff7a32','#ffe0a0'],paint:'#ffd9d9',glowColors:['#ff4a30','#ff8a3c'],
              ships:[
                {x:.12,y:.75,length:440,tall:42,angle:.09,name:'KITE RELIEF 3',snap:.02,gap:26,bites:5},
                {x:.43,y:.24,length:400,tall:38,angle:-.13,flip:true,snap:-.18,bites:5},
                {x:.74,y:.76,length:360,tall:36,angle:-.16,name:'KITE RELIEF 4',nameSize:15,nameAt:.28,snap:-.22,bites:4},
                {x:.95,y:.23,length:300,tall:30,angle:.15,snap:.05,gap:22,bites:4}
              ]},
            {texture:'infested',colors:['#0b0509','#1c0d16','#351a26','#5c3140','#a0687a'],hot:['#4a0a16','#a8161c','#ff4a2c','#ffc27a'],top:26,bottom:26,square:30,spikes:8,spikeLength:52,rough:.9,speed:.94,lift:28,
              glowCount:16,glowInside:true,glowColors:['#ff4a30','#ff7a3c']}
          ]}
      ]
    },
    {
      speaker:'visor',dispatch:'Kite used to buy glass here. The furnaces are still hot.',
      id:2,name:'CINDER RAIL',sector:'MOBILE FOUNDRY',art:'assets/levels/level-02-cinder-rail.png',
      lanes:[.50,.34,.66,.42,.63],formation:[-35,-12,12,35],
      briefing:'Follow the green markers through alternating openings in the piston line.',hazard:'piston',hazardLabel:'CRUSHER ARRAY',
      sky:['#0a0505','#4a130c','#e35b16'],accent:'#ffb13c',accent2:'#3ff3df',silhouette:'#090506',enemyStyle:'rail',scroll:1.12,
      zones:[
        {id:'trains',name:'THE GLASS TRAINS',note:'NOBODY RUNS THEM. THEY NEVER STOPPED.',hazard:'piston',wild:['pours','cinders'],
          beats:[{at:9.4,kind:'couriers',count:3,y:0.3,hold:0.5}],
          layers:[
            {scene:'train',rail:446,speed:.6,lift:18,alpha:.96,colors:['#0b0405','#210e0b','#431f13','#76391a','#bd6a2b','#ffc27a'],hot:['#7a1c08','#e0500f','#ff9c2e','#fff0b8'],glass:['#12343c','#24707a','#55b4b4','#b6f2e6','#ffffff']},
            {texture:'steel',colors:['#070304','#160a09','#2f1813','#563022','#a4623c'],top:18,bottom:22,square:40,spikes:9,spikeLength:52,rough:.7,speed:.94,lift:24,
              glowCount:8,glowInside:true,glowColors:['#ffb45a','#ff7a2a']}
          ]},
        {id:'glassworks',name:'THE EMPTY GLASSWORKS',note:'IT IS STILL MAKING GLASS. WHO FOR?',hazard:'runner',hazardLabel:'RUNAWAY LADLES',
          dark:.21,night:'#100507',glow:2.6,wild:['panes','steam'],
          beats:[{at:24.2,kind:'couriers',count:4,y:0.36,hold:0.5},{at:29.4,kind:'lurkers',sides:'top',count:3,hold:1.6},{at:33.8,kind:'couriers',count:3,y:0.66,hold:0.5},{at:36.4,kind:'procession',y:0.5,count:7,hold:2.8,rise:80,span:560}],
          layers:[
            {texture:'glassworks',fill:true,speed:.3,lift:20,colors:['#0d0607','#26120f','#4a261d','#7a4530','#b06c45','#f0b57c'],hot:['#561208','#b8330c','#ff8420','#ffe39c'],
              glints:26,glowColors:['#ffcf8a','#b6f2e6']},
            {scene:'hooks',rail:54,tall:190,wide:32,heat:.26,crate:.6,speed:.52,lift:26,alpha:.94,colors:['#0c0708','#251613','#4a2e22','#7a5237','#b98a5a','#f0cf98'],hot:['#8a220a','#ec5c12','#ffa63a','#fff4c8'],glass:['#103038','#1f6470','#4aa8ac','#aeeee2','#ffffff'],
              paint:'#fff0cf',marks:[{text:'KITE STATION',x:.6,y:424,size:13,alpha:.95},{text:'5 PANES',x:.6,y:452,size:23,alpha:.95}]},
            {texture:'steel',colors:['#080405','#1a0e0c','#362019','#603d2b','#ab7549'],top:22,bottom:20,square:44,spikes:7,spikeLength:44,rough:.6,speed:.94,lift:28,
              glowCount:7,glowInside:true,glowColors:['#ffb45a','#9feadf']}
          ]},
        {id:'furnace',name:'THE FURNACE HEART',note:'THE SWARM WANTS THOUSANDS MORE.',hazard:'piston',
          dark:.24,night:'#140302',glow:3,wild:['geysers','updraft','cinders'],melt:{y:506,colors:['#a82408','#ff6a14','#ffb93c','#fff3c0']},
          beats:[{at:18.3,kind:'couriers',count:4,y:0.34,hold:1.15},{at:22.4,kind:'lurkers',sides:'top',count:3,hold:1.6},{at:25.4,kind:'choir',count:3,hold:2.4}],
          layers:[
            {texture:'crucible',fill:true,speed:.3,lift:20,colors:['#0c0304','#210707','#430f08','#75200a','#b7440f','#f2873a'],hot:['#6a1406','#cf3c0a','#ff8a1e','#ffe9a0'],
              glints:20,glowColors:['#ffcf7a','#ff8a3a']},
            {scene:'hooks',rail:40,tall:150,wide:27,heat:.86,speed:.56,lift:24,alpha:.95,colors:['#0b0405','#260c09','#4c1c10','#803718','#c4682c','#ffc079'],hot:['#a62a08','#ff6a14','#ffb648','#fffbe0'],glass:['#3a2418','#8a4a22','#e0964a','#ffe2a8','#ffffff']},
            {texture:'steel',colors:['#080303','#1d0906','#3e160c','#702c12','#c86426'],top:24,bottom:10,square:34,spikes:8,spikeLength:46,rough:.9,speed:.94,lift:26,
              glowCount:10,glowInside:true,glowColors:['#ffb45a','#ff7a2a']}
          ]}
      ]
    },
    {
      speaker:'visor',dispatch:'A Federation beacon. Something’s calling from under the water.',
      id:3,name:'PELAGIC TRENCH',sector:'ABYSSAL FACILITY',art:'assets/levels/level-03-pelagic-trench.png',
      lanes:[.51,.42,.6,.45],formation:[10,-39,-51,26],
      briefing:'Ride the current through gaps in the mines. Shoot a mine to open a path.',hazard:'current',hazardLabel:'PRESSURE SURGE',
      sky:['#01080e','#052d3c','#087b77'],accent:'#54fff0',accent2:'#82ff72',silhouette:'#010a0d',enemyStyle:'swim',scroll:.82,
      zones:[
        {id:'shelf',name:'THE SUNLIT SHELF',note:'HER ESCORT SHIPS NEVER GOT PAST HERE.',hazard:'current',wild:['undertow','stingers'],
          start:.12,drift:.9,grade:[['#1f9aa0',.2,'screen']],rays:{count:6,color:'#9ff4ec',power:.5},bubbles:{count:26,color:'#c8fff6'},
          beats:[{at:2.2,kind:'shoal',count:7,y:0.44,hold:0.8}],
          layers:[
            {ships:[{x:.2,y:.71,length:470,tall:42,angle:.17,bites:3,name:'FEDERATION ESCORT',nameSize:15},{x:.55,y:.8,length:330,tall:34,angle:-.24,flip:true,bites:2,name:'ESCORT TWO',nameSize:14},{x:.86,y:.67,length:400,tall:38,angle:.42,bites:3}],
              speed:.32,lift:16,alpha:.95,colors:['#031a22','#0a3440','#17525c','#2f7a7c','#62aca0','#c6efd6'],hot:['#0a3a34','#1c6a50','#3f9a68','#8ecf8a'],paint:'#dff7ea'},
            {scene:'kelp',stalks:26,tall:330,sway:17,speed:.62,lift:22,colors:['#03211f','#0a3d33','#17614a','#2f8a5c','#6dba74','#c9e8a0']},
            {texture:'reef',colors:['#04161a','#0c2c31','#1d4a4d','#3b7470','#83b8a4'],hot:['#4a1f33','#83394a','#c0665c','#f0b48c'],top:12,bottom:30,spikes:7,spikeLength:34,speed:.95,lift:28}
          ]},
        {id:'drop',name:'THE LONG DROP',note:'NO SUN DOWN HERE. THE BEACON IS GETTING LOUDER.',hazard:'current',hazardLabel:'MINES IN THE DARK',
          dark:.93,night:'#010711',ping:{every:3.6,color:'#ffd79a'},bubbles:{count:18,color:'#7fc4d8'},lanes:[.46,.6,.4,.54],wild:['smokers','stingers','undertow'],
          beats:[{at:24.2,kind:'shoal',count:9,y:0.42,hold:1.6},{at:28.2,kind:'lurkers',sides:'both',count:4,hold:1.8},{at:32.4,kind:'procession',y:0.52,count:7,hold:2.6,rise:126,span:730},{at:36.4,kind:'shoal',count:9,y:0.58,hold:1.6}],
          layers:[
            {texture:'abyss',fill:true,speed:.3,lift:22,colors:['#02080d','#0a1a24','#173340','#2c5360','#5a8a92','#a9d2cf'],hot:['#5a2408','#c65a14','#ff9e36','#ffe6ae'],glass:['#1a2c33','#4a666a','#8fa9a2','#d3dfcf','#ffffff'],
              glints:80,glowColors:['#a8f0ff','#7fb8ff','#d8fff2']},
            {texture:'rock',colors:['#060d12','#122029','#243a44','#44636b','#8db4b2'],top:64,bottom:62,spikes:11,spikeLength:84,speed:.56,lift:26,
              glowCount:30,glowHang:52,glowColors:['#4f9dff','#6fd8ff','#8a86ff']},
            {texture:'rock',colors:['#04090d','#0f1a21','#20313a','#3c545b','#7f9f9e'],top:28,bottom:28,spikes:9,spikeLength:50,speed:.95,lift:34,
              glowCount:9,glowHang:16,glowColors:['#6fd8ff','#5a8cff']}
          ]},
        {id:'bridge',name:'THE AMBASSADOR’S SHIP',note:'THE BRIDGE IS HERE. HER CHAIR IS NOT.',hazard:'bulkhead',hazardLabel:'BULKHEAD DOORS',
          dark:.52,night:'#020a14',bubbles:{count:20,color:'#a8e6ee'},start:.4,grade:[['#04222e',.55,'multiply']],wild:['cables','sinking','undertow'],
          beats:[{at:18.3,kind:'shoal',count:9,y:0.4,hold:1.85},{at:22,kind:'lurkers',sides:'top',count:3,hold:1.6},{at:25.2,kind:'shoal',count:9,y:0.6,hold:1.85}],
          layers:[
            {texture:'bridge',fill:true,open:true,anchored:true,speed:.3,lift:16,colors:['#060d18','#14243a','#2a4560','#52748c','#9cb8bf','#f0ead2'],glass:['#123244','#2c6a7a','#6fc0c4','#d8f6ea','#fff4d0'],
              beacon:{x:.606,y:352,color:'#ffb352',every:3.6},beams:[{x:.5,y:62,w:400,h:440,color:'#ffe2b0'}],
              paint:'#f3e6c2',marks:[{text:'AMBASSADOR',x:.5,y:471.5,size:13,alpha:.95},{text:'FEDERATION OF PLANETS',x:.5,y:86,size:15,alpha:.75}]},
            {texture:'steel',colors:['#050b14','#101d2e','#22384e','#456176','#8ea9b2'],top:20,bottom:16,square:42,spikes:8,spikeLength:46,rough:.7,speed:.94,lift:26,
              glowCount:6,glowInside:true,glowColors:['#ffcf8a','#8fe6ff']}
          ]}
      ]
    },
    {
      speaker:'sen',dispatch:'Fly between the crystals. I can trace her signal.',
      id:4,name:'CRYSTAL VESPER',sector:'PRISM CATHEDRAL',art:'assets/levels/level-04-crystal-vesper.png',
      formation:[-46,46,-25,25],
      briefing:'Move clear of the two guide rails before the prism fires along them.',hazard:'prism',hazardLabel:'REFRACTION LANCE',
      sky:['#07051a','#222061','#56369a'],accent:'#c8f8ff',accent2:'#df78ff',silhouette:'#080717',enemyStyle:'mirror',scroll:.94,
      zones:[
        {id:'cathedral',name:'PRISM CATHEDRAL',note:'EVERY CRYSTAL IS CARRYING HER SIGNAL',hazard:'prism',wild:['shardfall','spears'],
          layers:[
            {texture:'crystal',colors:['#05051a','#0b0c30','#191a58','#3a3f9c','#8ea6ec'],top:15,bottom:17,spikes:7,spikeLength:44,sharp:1,rough:.5,speed:.9,lift:22,
              glowCount:7,glowColors:['#a9c8ff','#df9cff']}
          ]},
        {id:'lightless',name:'THE LIGHTLESS CAVES',note:'HER SIGNAL RUNS UNDERGROUND. HEADLIGHTS ON.',hazard:'cavern',hazardLabel:'FALLING ROCK TEETH',
          dark:.94,night:'#010308',lanes:[.4,.62,.5,.34,.66],wild:['rockfall','draft'],
          beats:[{at:24.1,kind:'lurkers',sides:'top',count:3,hold:1.8},{at:27.4,kind:'procession',y:0.5,count:8,hold:3.4,rise:74,span:694},{at:32.4,kind:'lurkers',sides:'both',count:4,hold:2.2},{at:35.8,kind:'procession',y:0.42,count:6,flip:true,hold:2.6,rise:74,span:694}],
          layers:[
            {texture:'cavern',fill:true,colors:['#04080d','#101b25','#203443','#3a5768','#658594','#a9c4c6'],speed:.3,lift:22,
              glints:70,glowColors:['#bff6ff','#8de0ff','#ffd9f6']},
            {texture:'rock',colors:['#0c1015','#1c252e','#33414c','#566874','#93a7ab'],top:78,bottom:70,spikes:13,spikeLength:92,speed:.55,lift:26,
              glowCount:26,glowHang:46,glowColors:['#4dffd2','#58b8ff','#4dffd2','#9a7bff']},
            {texture:'rock',colors:['#0f0c0e','#252022','#443b3d','#726460','#c2ad98'],top:34,bottom:32,spikes:9,spikeLength:54,speed:.95,lift:34,
              glowCount:10,glowHang:14,glowColors:['#58ffc8','#ff74d0']}
          ]},
        {id:'geode',name:'THE SLEEPING GEODE',note:'THE LIGHT BREATHES WHEN SHE DOES.',hazard:'prism',dark:.7,night:'#0a0420',breath:5.4,wild:['spears','shardfall'],
          beats:[{at:18.2,kind:'choir',count:3,hold:2.4},{at:21.8,kind:'lurkers',sides:'both',count:2,hold:1.6},{at:25,kind:'choir',count:3,flip:true,hold:2.4}],
          layers:[
            {texture:'geode',fill:true,colors:['#0b0420','#23104c','#472083','#7a3fb8','#b878e4','#f3d4ff'],speed:.28,lift:20,
              glowCount:0,glints:46,glowColors:['#ff9df4','#b7a2ff','#9fe4ff']},
            {texture:'crystal',colors:['#0a031c','#220b48','#4b1c84','#8e42c8','#ecb4ff'],top:20,bottom:22,spikes:9,spikeLength:62,sharp:.9,rough:.5,speed:.92,lift:28,
              glowCount:14,glowInside:true,glowColors:['#ff8df0','#9fe4ff']}
          ]}
      ]
    },
    {
      speaker:'visor',dispatch:'That’s Kite steel in their hulls. I know the mill stamp.',
      id:5,name:'IRON ORCHARD',sector:'AUTONOMOUS COLONY',art:'assets/levels/level-05-iron-orchard.png',
      lanes:[.47,.65,.38,.56],formation:[-48,-12,46,12],
      briefing:'Follow the opening as the cables bend. Stay between the green markers.',hazard:'vine',hazardLabel:'CABLE BLOOM',
      sky:['#06100e','#174139','#805b1a'],accent:'#ffcc55',accent2:'#5fffd2',silhouette:'#06100c',enemyStyle:'seed',scroll:.9,
      zones:[
        {id:'canopy',name:'THE IRON CANOPY',note:'KITE STEEL, GROWN INTO TREES.',hazard:'vine',wild:['lightning','squall'],
          start:.1,drift:.9,grade:[[['#0b1c30','#1a3a44','#0d1f22'],.46,'multiply']],storm:{every:6.4,color:'#bfe2ff'},rain:{count:190,color:'#b9dcea',lean:.34},
          beats:[{at:9.6,kind:'procession',y:0.38,count:6,rise:96,span:650},{at:9.6,kind:'procession',y:0.62,count:6,flip:true,hold:2.4,rise:96,span:650}],
          layers:[
            {scene:'orchard',trees:9,pods:'shut',size:.72,girth:9,reach:40,step:84,high:120,shine:1.5,speed:.3,lift:14,alpha:.96,colors:['#04110f','#0b231f','#1a3f38','#35655a','#76a692'],hot:['#4a2c0c','#a8641c','#f0b04a','#ffe9b0'],glowColors:['#ffb452']},
            {scene:'orchard',trees:5,pods:'shut',size:1.1,girth:15,reach:58,step:104,high:70,shine:2,speed:.62,lift:22,colors:['#030908','#0a1816','#1a2d29','#3a4a40','#7f8468'],hot:['#3a2006','#8a5414','#d6963c','#ffdf9a'],glowColors:['#ffb452']},
            {texture:'thicket',colors:['#030907','#0a1a15','#1c3128','#3f5240','#8d8f66'],top:26,bottom:30,spikes:9,spikeLength:40,sharp:1.2,speed:.96,lift:28}
          ]},
        {id:'harvest',name:'THE HARVESTER',note:'THE COLONY STILL WORKS. NOBODY IS IN IT.',hazard:'vine',lanes:[.5,.6,.4,.55],wild:['saws','lightning'],
          start:.55,drift:.9,grade:[[['#16283a','#2a4a50','#16282a'],.4,'multiply']],storm:{every:8.2,color:'#bfe2ff'},rain:{count:110,color:'#b9dcea',lean:.24},
          machine:{colors:['#0a0f12','#1c272c','#38494d','#66777a','#b4bfb4'],hot:['#3a2406','#a86a12','#f2b233','#ffe08a'],glass:['#1a1408','#6a4614','#e0a040','#ffe3a0','#fffbe6'],far:['#070d10','#0d181b','#172629','#22373a','#34504f'],paint:'#e6e0c4',
            marks:[{text:'KITE MILL',x:.2292,y:78,size:34,alpha:.85},{text:'HARVESTER 07',x:.3792,y:80,size:21,alpha:.7}]},
          beats:[{at:24.6,kind:'harvester'},{at:29.2,kind:'choir',count:3,hold:2.2},{at:36.8,kind:'procession',y:0.5,count:7,hold:2.2,rise:129,span:530}],
          layers:[
            {scene:'orchard',trees:10,pods:'shut',size:.66,girth:8,reach:36,step:80,high:150,shine:1.4,speed:.3,lift:14,alpha:.96,colors:['#071412','#10292a','#214548','#3f6d6a','#86b0a0'],hot:['#4a2c0c','#a8641c','#f0b04a','#ffe9b0'],glowColors:['#ffb452']},
            {texture:'thicket',colors:['#04090a','#0d1a1c','#22302e','#4a5747','#9a9a70'],top:14,bottom:34,spikes:7,spikeLength:26,sharp:1.2,speed:.96,lift:26}
          ]},
        {id:'clearing',name:'THE CLEARING',note:'THE TREES ARE FULL.',hazard:'vine',wild:['seeds','briars','saws'],
          start:.3,drift:.8,grade:[[['#ffeec4','#ffd293','#8a6248'],.58,'source-over'],[['#fff6d8','#ffd79a','#8a6a58'],.62,'soft-light']],rays:{count:8,color:'#fff0c0',power:.8},motes:{count:70,color:'#fff0c8'},heart:2.6,
          beats:[{at:11,kind:'sleepers',count:3,rows:[0.27,0.72,0.3],hold:1.2},{at:18.6,kind:'procession',y:0.5,count:7,hold:1.8,rise:84,span:716},{at:21.4,kind:'sleepers',count:4,rows:[0.7,0.26,0.74,0.3],hold:1.2},{at:25.6,kind:'choir',count:3,hold:1.8}],
          layers:[
            {scene:'orchard',trees:9,arms:2,pods:'open',size:.8,girth:8,reach:42,step:120,high:112,shine:2,speed:.28,lift:14,alpha:.72,colors:['#4a3428','#6b4c36','#946c48','#c39560','#f6d8a0'],hot:['#5a3a34','#6f7a80','#95a8a8','#ffe0b8'],glass:['#6a3a1c','#9a5a26','#e0983e','#ffd27c','#fff6d8'],glowColors:['#ffc05a']},
            {scene:'orchard',trees:5,pods:'open',size:1.36,girth:15,reach:74,step:136,high:58,arms:3,shine:2.4,speed:.58,lift:22,alpha:.86,colors:['#1a100c','#2f2118','#54402c','#8a6b44','#f0d096'],hot:['#25151a','#41607a','#7298a6','#ffd9ae'],glass:['#3a1c0c','#7a4014','#c98030','#f2b85a','#fff4d0'],glowColors:['#ffc05a']},
            {texture:'thicket',colors:['#0a0806','#1d1811','#3b3220','#6e6238','#cdb878'],top:16,bottom:26,spikes:7,spikeLength:28,sharp:1.2,speed:.96,lift:28}
          ]}
      ]
    },
    {
      speaker:'visor',dispatch:'The walls are breathing. I’m inside one of them.',
      id:6,name:'HOLLOW ENGINE',sector:'LIVING DREADNOUGHT',art:'assets/levels/level-06-hollow-engine.png',
      lanes:[.5,.37,.63,.43],formation:[-32,16,50,-10],
      briefing:'Its claws light up their rows first. Inside, aim for the middle of the jaws.',hazard:'maw',hazardLabel:'CLAWS AND JAWS',
      sky:['#090307','#321019','#173d2a'],accent:'#69ff86',accent2:'#ff526e',silhouette:'#080306',enemyStyle:'pulse',scroll:.78,
      zones:[
        {id:'shape',name:'THE SHAPE',note:'IT IS BLOCKING OUT THE STARS.',hazard:'wreck',wild:['claws','pull'],
          space:{sky:['#040818','#0a1430','#1a1c3e'],stars:210,
            moon:{x:.75,y:.36,r:84,colors:['#e4fbf6','#9fd6d6','#4d8f9c','#17384e'],ring:'#a8d8e0'},
            shape:{from:2.2,over:15.4,heart:'#ff3f9c',colors:['#06030e','#120a20','#241540','#46306a','#c7b0ea'],hot:['#2c0a30','#4c1450','#7c2470','#b04a94']}},
          beats:[{at:9.4,kind:'choir',count:3,hold:2.2}],
          layers:[
            {scene:'moonlets',count:15,size:17,speed:.3,lift:12,alpha:.9,colors:['#050916','#101a30','#22344e','#456682','#bfe6ea']},
            {scene:'moonlets',count:13,size:46,rim:true,speed:.95,lift:26,colors:['#03060f','#0a1222','#16233a','#2f475e','#7fa6b0']}
          ]},
        {id:'throat',name:'THE THROAT',note:'THE MOUTH IS CLOSING BEHIND YOU.',hazard:'maw',hazardLabel:'PERISTALTIC GATE',lanes:[.5,.4,.6,.45],wild:['breath','acid','eggs'],
          mouth:{gullet:'#12030a',bone:['#8a6a54','#e9d2ae','#fff4da','#a98568'],gum:['#2a0712','#7a1f33','#e07a78']},
          start:.1,drift:.9,breath:5.2,swell:26,grade:[[['#3a0f1c','#5a1a24','#1c2a18'],.4,'multiply']],motes:{count:36,color:'#ffd0b0'},
          beats:[{at:24.3,kind:'acid'},{at:29.6,kind:'eggs',count:4,sides:'both'},{at:36.6,kind:'procession',y:0.5,count:7,hold:2.2,rise:96,span:440}],
          layers:[
            {scene:'ribs',count:9,bow:58,girth:12,sac:17,shine:0,speed:.32,lift:14,alpha:.94,colors:['#0e0307','#1f080f','#3a1219','#5e2526','#96523f'],glass:['#1a0508','#34101a','#5c1e2a','#8a3a38','#c06a52']},
            {texture:'flesh',bone:true,colors:['#10030a','#2c0a14','#5a1822','#93373a','#e39a80'],hot:['#1d4a24','#46933c','#9ff07a','#efffc4'],glass:['#6d4a3a','#a67f62','#d9bd94','#fff0d0'],top:30,bottom:34,spikes:9,spikeLength:32,sharp:1.1,speed:.95,lift:28}
          ]},
        {id:'chamber',name:'THE LISTENING CHAMBER',note:'IT SWALLOWED EVERY DISH IT EVER FOUND.',hazard:'maw',hazardLabel:'PERISTALTIC GATE',lanes:[.5,.42,.58,.46],wild:['feelers','breath'],
          start:.45,drift:.8,heart:1.5,core:{x:.56,glow:'#8dff8e',live:['#04140c','#0f4a2b','#2a9a4e','#7ae878','#d8ffa4','#fdfff0'],still:['#030d08','#0a2618','#123a26','#1c5234','#2a6844','#3c7c52']},swell:14,grade:[[['#0d3324','#1c5a3c','#0c2a1c'],.62,'source-over'],[['#9dffb0','#3f9a62','#123a26'],.4,'soft-light']],motes:{count:60,color:'#c8ffb8'},
          beats:[{at:18.5,kind:'alarm',count:5,hold:1.5},{at:26.6,kind:'eggs',count:4,sides:'both',hold:1.3}],
          layers:[
            {scene:'ribs',count:7,bow:84,girth:10,sac:14,shine:0,speed:.2,lift:10,alpha:.75,colors:['#0a2a1c','#123c28','#1f5a3c','#3a8a5a','#9ae6a0'],glass:['#0c2a1a','#164a2c','#2a6e42','#4c9a60','#8ad08c']},
            {scene:'dishes',shine:2,speed:.36,lift:16,alpha:.96,colors:['#07120e','#1f3026','#5c6250','#a8936c','#f2dfb2'],hot:['#5a3a0c','#b87a24','#ffd27a','#fff0c0'],glowColors:['#ffd27a'],
              dishes:[{x:.08,y:.42,r:46,tilt:.62,deck:120},{x:.24,y:.6,r:34,tilt:.62,deck:96,broken:.3},{x:.42,y:.36,r:58,tilt:.62,deck:150},{x:.57,y:.64,r:30,tilt:.62,deck:80},{x:.74,y:.5,r:96,tilt:.62,crooked:true,broken:.2},{x:.93,y:.62,r:36,tilt:.62,deck:90}]},
            {texture:'flesh',colors:['#040f0a','#0c2218','#1d4430','#3f7550','#a8dc98'],hot:['#123c26','#1f5f38','#34834c','#6cb87a'],top:22,bottom:30,spikes:8,spikeLength:44,sharp:1.3,speed:.95,lift:28}
          ]}
      ]
    },
    {
      speaker:'mara',dispatch:'Kira… I can feel where all their ships are.',
      id:7,name:'NECROPOLIS RELAY',sector:'DEAD SIGNAL ARRAY',art:'assets/levels/level-07-necropolis-relay.png',
      lanes:[.32,.72,.39,.65],formation:[-56,0,56,0],
      briefing:'Shoot the dead dishes to light them. Each relay gate shifts once, so follow its markers.',hazard:'emp',hazardLabel:'RELAY GATE',
      sky:['#030711','#15223c','#342658'],accent:'#86efff',accent2:'#aa79ff',silhouette:'#03060d',enemyStyle:'ghost',scroll:.86,
      zones:[
        {id:'dead',name:'THE DEAD DISHES',note:'LIGHT THE DISHES. HIDE THE STATION.',hazard:'emp',wild:['icicles','masts'],
          relay:{range:[0,.44],dishes:3,note:'THE FOG IS SINKING.'},kite:{x:.69,y:.25,r:27},fog:{color:'#456076',tint:'#93b1c2',clears:1.5},
          start:.03,drift:.8,grade:[[['#33475e','#40586c','#22303e'],.5,'multiply']],
          beats:[{at:6.2,kind:'dishes',count:3,rows:[0.36,0.62,0.44]},{at:12.8,kind:'choir',count:3,hold:0.6}],
          layers:[
            {scene:'dishes',signal:'#a8f6ff',shine:3,speed:.2,lift:10,alpha:.95,colors:['#0b131d','#1b2a38','#33485a','#5d7a8c','#b4ced8'],
              dishes:[{x:.07,y:.5,r:40,tilt:.62,deck:90,broken:.24},{x:.2,y:.62,r:26,tilt:.62},{x:.36,y:.45,r:62,tilt:.62,deck:130,broken:.3},{x:.52,y:.63,r:30,tilt:.62},{x:.68,y:.52,r:46,tilt:.62,deck:90,broken:.18},{x:.86,y:.58,r:34,tilt:.62}]},
            {scene:'graves',count:9,high:128,speed:.56,lift:18,colors:['#060b12','#121d29','#273849','#4c6475','#cfe3ea'],glass:['#0b1a24','#17465a','#3a9ab0','#a6f0f6']},
            {texture:'frost',bone:true,colors:['#04080e','#0d1722','#223344','#48617a','#d5ebf3'],glass:['#2c536e','#6ca6c2','#c0ebf7','#ffffff'],top:18,bottom:26,spikes:12,spikeLength:46,spikeWidth:.62,sharp:1,speed:.95,lift:28}
          ]},
        {id:'calls',name:'THE OLD CALLS',note:'THESE DISHES REPLAY EVERYTHING THEY EVER HEARD.',hazard:'rings',hazardLabel:'SIGNAL PULSE',wild:['echo','beacons'],
          relay:{range:[.4,.74],dishes:5,note:'THE SHIELD IS GROWING.'},kite:{x:.79,y:.27,r:24},
          space:{sky:['#070a24','#1b1f4e','#4a4280'],stars:190,moon:{x:.36,y:.34,r:96,colors:['#f2fffb','#b4e2de','#5f9fa8','#1f4258'],ring:'#bfe9ec'}},motes:{count:34,color:'#dfe8ff'},
          beats:[{at:19,kind:'dishes',count:2,rows:[0.4,0.6]},{at:26,kind:'echo'},{at:31.6,kind:'choir',count:3},{at:36.6,kind:'procession',y:0.5,count:7,hold:0.5,rise:110,span:720},{at:34.4,kind:'dishes',count:3,rows:[0.6,0.36,0.55]}],
          layers:[
            {scene:'clouds',deck:372,puff:46,step:30,rows:5,swell:20,colors:['#26295a','#2f346a','#3a417a','#48518c','#59639e','#6d78ae','#858fc0','#a1aad0'],speed:.14,lift:8,alpha:.95},
            {scene:'dishes',signal:'#a8f6ff',shine:3,speed:.34,lift:14,colors:['#0b0d24','#1b2146','#363f74','#6c78b0','#d5dcff'],
              dishes:[{x:.1,y:.56,r:44,tilt:.62,deck:70},{x:.3,y:.66,r:28,tilt:.62},{x:.48,y:.5,r:58,tilt:.62,deck:100,broken:.14},{x:.66,y:.66,r:30,tilt:.62},{x:.84,y:.58,r:46,tilt:.62,deck:70,broken:.1}]},
            {scene:'clouds',deck:438,puff:58,step:30,rows:4,swell:18,colors:['#1e224b','#282d5c','#353b6e','#464e82','#5a6395','#727ca8','#8f98ba','#aeb3c8'],speed:.62,lift:20},
            {scene:'clouds',deck:496,puff:66,step:26,rows:3,swell:14,colors:['#1f224b','#2a2f5b','#373f6d','#49527f','#5e6791','#777fa1','#9196af','#abaeb8'],speed:.98,lift:28}
          ]},
        {id:'shield',name:'THE LAST ROW',note:'ONE MORE ROW, AND NOTHING CAN SEE KITE.',hazard:'emp',wild:['beacons','masts','echo'],
          relay:{range:[.58,1],dishes:6,note:'KITE IS ALMOST HIDDEN.'},kite:{x:.6,y:.27,r:30},aurora:{y:250,colors:['#3dffc4','#5ab8ff','#ffcf7a']},fog:{color:'#1f3a4c',tint:'#6fa0ac',clears:.95},
          start:.62,drift:.7,grade:[[['#1c3a52','#24566a','#16303e'],.6,'multiply']],motes:{count:44,color:'#c8fff0'},
          beats:[{at:10.8,kind:'dishes',count:3,rows:[0.4,0.62,0.42]},{at:18.8,kind:'echo',hold:1.4},{at:21.6,kind:'dishes',count:3,rows:[0.62,0.38,0.5]},{at:24,kind:'choir',count:3,hold:1.4},{at:27.4,kind:'procession',y:0.45,count:7,hold:1.35,rise:132,span:605}],
          layers:[
            {scene:'dishes',signal:'#b6fff0',shine:3.4,speed:.16,lift:8,alpha:.95,colors:['#071820','#133240','#23566a','#4b8f9c','#b8f2ea'],
              dishes:[{x:.05,y:.6,r:26,tilt:.62},{x:.16,y:.55,r:34,tilt:.62,deck:80},{x:.28,y:.62,r:24,tilt:.62},{x:.4,y:.54,r:38,tilt:.62,deck:80},{x:.52,y:.62,r:26,tilt:.62},{x:.64,y:.55,r:34,tilt:.62,deck:80},{x:.77,y:.62,r:26,tilt:.62},{x:.9,y:.54,r:36,tilt:.62,deck:80}]},
            {scene:'dishes',signal:'#e6fffa',shine:3.6,speed:.44,lift:16,colors:['#050f16','#0f2632','#1f4554','#4a7f8c','#d2f7f2'],
              dishes:[{x:.14,y:.6,r:84,tilt:.62,deck:140,broken:.12},{x:.5,y:.64,r:66,tilt:.62,deck:110,broken:.08},{x:.82,y:.58,r:96,tilt:.62,deck:150,broken:.1}]},
            {texture:'frost',bone:true,colors:['#030a0f','#0b1c26','#1c3b4a','#437888','#cdf6f0'],glass:['#1f5a68','#58b0b6','#b2f4ea','#ffffff'],top:14,bottom:28,spikes:10,spikeLength:36,spikeWidth:.62,sharp:1,speed:.95,lift:28}
          ]}
      ]
    },
    {
      speaker:'mara',dispatch:'Keep talking to me. When I sleep, it uses my hands.',
      id:8,name:'HELIOS SCAR',sector:'CORONAL HARVESTER',art:'assets/levels/level-08-helios-scar.png',
      lanes:[.30,.70,.35,.72],formation:[-57,-19,19,57],
      briefing:'Light fills the emitter. When the sun flares, get into a shadow. When the bell tolls, stay in the light.',hazard:'flare',hazardLabel:'CORONAL FRONT',
      sky:['#120805','#7e280d','#ffe07a'],accent:'#fff3ad',accent2:'#ff6638',silhouette:'#0e0807',enemyStyle:'solar',scroll:1.16,
      zones:[
        {id:'mirrors',name:'THE MIRROR FIELD',note:'KEEP HER TALKING.',hazard:'flare',wild:['lens','foil'],
          sunlight:{range:[.04,.36],need:6},
          space:{sky:['#0b0613','#2c1220','#6b2a1c'],stars:120},
          star:{x:.735,y:.43,r:[62,150],over:18,colors:['#8a2a0e','#d4581a','#f59a34','#ffd06a','#fff0bc'],corona:'#ff9a3c',glow:'#ff7a2a'},motes:{count:34,color:'#ffe0a8'},
          beats:[{at:5.6,kind:'rays',rows:[0.36,0.66],gap:5.4,hold:4.6},{at:9.2,kind:'choir',count:4,hold:0.6},{at:13.4,kind:'choir',count:3,hold:0.6}],
          layers:[
            {scene:'sails',shine:1.6,speed:.16,lift:8,alpha:.95,colors:['#1c0d14','#3e1e1c','#7a4224','#b87a36','#f0c678'],hot:['#c98a3c','#ffd27a','#fff2c4'],
              sails:[{x:.05,y:.4,r:62,tilt:.2},{x:.17,y:.66,r:44,tilt:-.14},{x:.3,y:.3,r:52,tilt:.34,torn:.2},{x:.43,y:.6,r:70,tilt:.12},{x:.57,y:.36,r:46,tilt:-.2},{x:.69,y:.68,r:54,tilt:.26,torn:.14},{x:.82,y:.4,r:66,tilt:.05},{x:.93,y:.66,r:40,tilt:.3}]},
            {scene:'sails',speed:.42,lift:16,alpha:.96,colors:['#10070c','#271216','#54281c','#8f5528','#e2ae5c'],hot:['#a8682c','#f0b456','#ffe6a4'],
              sails:[{x:.12,y:.86,r:132,tilt:.36,torn:.12},{x:.46,y:.12,r:108,tilt:-.3,torn:.22},{x:.8,y:.9,r:140,tilt:.18,torn:.08}]},
            {texture:'steel',colors:['#080408','#1a0d10','#36191a','#6a3520','#d08a44'],top:13,bottom:18,square:46,spikes:8,spikeLength:44,rough:.6,speed:.95,lift:26}
          ]},
        {id:'scar',name:'THE SCAR',note:'WHEN IT FLARES, HIDE IN THE SHADOWS.',hazard:'flare',wild:['loops','foil'],
          sunlight:{range:[.36,.7],need:7},
          start:.02,drift:1.1,grade:[[['#8a3a1c','#d8742c','#ffb45a'],.78,'multiply']],motes:{count:60,color:'#ffd58a'},
          melt:{y:506,colors:['#b8380e','#ff8a24','#ffd86e','#fffbe0']},
          beats:[{at:18.6,kind:'rays',rows:[0.4],hold:4.4},{at:24.3,kind:'storm'},{at:29.2,kind:'choir',count:4,hold:0.6},{at:31,kind:'rays',rows:[0.62],hold:4.2},{at:36.2,kind:'storm'}],
          layers:[
            {scene:'sails',speed:.5,lift:16,colors:['#080406','#170a0a','#2e130e','#5c2612','#b8581e'],hot:['#4a1c0c','#9c4214','#e88a2e'],
              sails:[{x:.1,y:.2,r:112,tilt:.5,torn:.4},{x:.42,y:.74,r:92,tilt:-.62,torn:.5},{x:.74,y:.16,r:124,tilt:-.4,torn:.44}]},
            {texture:'steel',colors:['#060304','#150807','#2e110b','#5e2410','#e07a26'],top:24,bottom:8,square:40,spikes:8,spikeLength:58,rough:.8,speed:.95,lift:26}
          ]},
        {id:'bell',name:'THE BELL',note:'EVERY TOLL PUTS HER TO SLEEP.',hazard:'flare',wild:['weights','toll','flares','cables'],labels:{flares:'SOLAR FLARES',cables:'TORN CABLES'},lanes:[.5,.36,.64,.44],
          sunlight:{range:[.7,.94],need:7},
          space:{sky:['#07051a','#17123a','#3a2456'],stars:210},
          star:{x:.68,y:.42,r:[112,112],colors:['#8a4a1a','#e09a3c','#ffd27a','#fff0bc','#fffdf0'],corona:'#ffcf8a',glow:'#c98aff',hush:'#070418'},
          bell:{colors:['#040210','#0c0820','#1b1438','#40336e','#ffe2a8'],hot:['#3a1f7a','#8a5ae0','#d9b8ff','#fff4ff']},motes:{count:40,color:'#d8ccff'},
          beats:[{at:3.4,kind:'toll',hold:1.6},{at:11,kind:'rays',rows:[0.42],hold:4.6},{at:18.3,kind:'toll',hold:1.6},{at:23.6,kind:'choir',count:3,hold:1.4}],
          layers:[
            {scene:'chains',count:13,size:26,drop:190,shine:1.5,speed:.22,lift:8,alpha:.92,colors:['#0a0720','#171136','#2c2358','#584a94','#c4b4f0'],hot:['#4a2a94','#a478f0','#ecd8ff']},
            {scene:'chains',count:6,size:62,drop:120,shine:1.4,speed:.52,lift:18,colors:['#05030f','#0f0a24','#1f173e','#443672','#d8c8ff'],hot:['#3a1f7a','#8a5ae0','#ecd8ff']},
            {texture:'steel',colors:['#04020c','#0d0a1e','#1d1738','#3f3568','#b8a8e8'],top:18,bottom:22,square:44,spikes:9,spikeLength:46,rough:.7,speed:.95,lift:26}
          ]}
      ]
    },
    {
      speaker:'mara',dispatch:'Kira, I can feel your ship. Why can I feel your ship?',
      id:9,name:'EVENTIDE ENGINE',sector:'GRAVITY OBSERVATORY',art:'assets/levels/level-09-eventide-engine.png',
      lanes:[.48,.73,.28,.61,.36],formation:[0,-52,52,0],
      briefing:'Steer against the pull and stay off the bright rim of each well. If the swarm pushes, look for the gap.',hazard:'gravity',hazardLabel:'GRAVITY WELL',
      sky:['#010208','#100d2d','#39226a'],accent:'#b8f6ff',accent2:'#9e68ff',silhouette:'#02030a',enemyStyle:'orbit',scroll:.72,
      zones:[
        {id:'clockwork',name:'THE BROKEN CLOCK',note:'EVERYTHING HERE IS FALLING THE SAME WAY.',hazard:'gravity',wild:['hands','infall'],
          clock:{range:[21,23],over:18},
          space:{sky:['#03031a','#120f40','#2e1d68'],stars:260},
          hole:{x:.8,y:.4,r:[17,38],over:18,glow:'#ff8a3a',colors:['#4a1510','#9c3a16','#e07a28','#ffbe5c','#fff2cc']},motes:{count:36,color:'#cfd6ff'},
          beats:[{at:5.2,kind:'herd'},{at:9.8,kind:'choir',count:4},{at:13.2,kind:'procession',y:0.42,count:7,rise:101,span:520}],
          layers:[
            {scene:'orrery',shine:1.5,speed:.13,lift:8,alpha:.95,colors:['#0b0a26','#1c1846','#3a2f6a','#7a6a8e','#d8c08a'],hot:['#8a6a3a','#e8bc6a','#fff0c4'],
              rings:[{x:.14,y:.44,r:150,w:15,hands:[[.6,.9,5]]},{x:.42,y:.66,r:96,w:12,hands:[[-1.2,.8,4]]},{x:.63,y:.3,r:120,w:13},{x:.88,y:.62,r:132,w:14,hands:[[2.4,.86,5]]}]},
            {scene:'orrery',shine:1.6,speed:.4,lift:16,alpha:.97,colors:['#080618','#17112e','#3a2822','#8a5f2c','#f0c878'],hot:['#a8702a','#f4c25e','#fff2c8'],
              rings:[{x:.2,y:.98,r:216,w:26,broken:.34,hands:[[-1.9,.7,9]]},{x:.56,y:-.06,r:188,w:23,broken:.3},{x:.86,y:1.08,r:232,w:28,broken:.4}]},
            {texture:'steel',colors:['#04030f','#0f0b22','#261a30','#5a4030','#d8ac62'],top:13,bottom:18,square:46,spikes:8,spikeLength:46,rough:.6,speed:.95,lift:26}
          ]},
        {id:'slow',name:'THE SLOW HOURS',note:'EVERY BREATH HERE IS AN HOUR AT HOME.',hazard:'gravity',wild:['moons','gears','hands'],
          clock:{range:[23,25],over:30},
          start:.02,drift:1,grade:[[['#7a7ad0','#b8a8e4','#f4d0a0'],.6,'multiply']],motes:{count:44,color:'#e8dcff'},
          gears:{speed:.3,lift:12,colors:['#0a0716','#16122a','#2a2446','#4c406c','#8d7fb4'],
            wheels:[{x:.06,y:1.02,r:170,teeth:26,way:1},{x:.21,y:.9,r:92,teeth:14,spokes:4,way:-1},{x:.4,y:-.02,r:150,teeth:22,way:-1},{x:.53,y:1.04,r:138,teeth:20,way:1},{x:.66,y:.02,r:104,teeth:16,spokes:4,way:1},{x:.82,y:1,r:182,teeth:28,spokes:6,way:-1},{x:.94,y:.04,r:120,teeth:18,way:1}]},
          beats:[{at:18.8,kind:'pocket',y:0.46},{at:24.2,kind:'herd'},{at:27.4,kind:'pocket',y:0.66},{at:28.8,kind:'choir',count:4},{at:32.6,kind:'procession',y:0.55,count:7,rise:90,span:800},{at:35.2,kind:'pocket',y:0.36},{at:36.6,kind:'choir',count:3,flip:true}],
          layers:[
            {texture:'steel',colors:['#05030f','#120c22','#2e2030','#6e4c2e','#e8ba66'],top:22,bottom:26,square:44,spikes:9,spikeLength:40,rough:.6,speed:.95,lift:26}
          ]},
        {id:'edge',name:'THE EDGE',note:'THE ENGINES ARE NOT ENOUGH.',hazard:'gravity',wild:['infall','horizon','moons'],lanes:[.5,.32,.68,.42],
          clock:{range:[25,27],over:36,fight:27.85},
          space:{sky:['#07020e','#260a1c','#64201c'],stars:150},
          hole:{x:.71,y:.45,r:[80,128],over:40,glow:'#ff7a2a',colors:['#5a140c','#b23c12','#f07e22','#ffc45c','#fff4d2'],drain:{count:54,color:'#ffdca6'}},
          swarm:{from:14,over:16,count:46,y:.47,eye:'#ffb060',road:'#cfe6ff',colors:['#0a0410','#1c0c1c','#3a1a2a','#7a3a34']},
          beats:[{at:4.6,kind:'pocket',y:0.6},{at:18.2,kind:'herd',pair:true,hold:1.65},{at:23.4,kind:'choir',count:4,hold:1.4},{at:26.6,kind:'procession',y:0.5,count:7,hold:1.35,rise:146,span:630}],
          layers:[
            {scene:'ribbons',shine:1.5,speed:.2,lift:10,alpha:.96,colors:['#0c0410','#241020','#4a2230','#94503a','#f0b070'],hot:['#a85a2a','#ffb45a','#fff0c8'],
              wrecks:[{x:.08,y:.24,long:300,h:26,lean:.12},{x:.34,y:.8,long:340,h:34,lean:-.14},{x:.6,y:.16,long:260,h:20,lean:.16},{x:.8,y:.86,long:300,h:28,lean:-.18}]},
            {texture:'steel',colors:['#04010a','#140714','#2e121c','#6a2e24','#f0a458'],top:14,bottom:16,square:42,spikes:9,spikeLength:60,rough:.9,speed:.95,lift:26}
          ]}
      ]
    },
    {
      speaker:'visor',dispatch:'One clear shot. Keep recording, Sen.',
      id:10,name:'LAST SIGNAL',sector:'BEACON ZERO',art:'assets/levels/level-10-last-signal.png',
      lanes:[.37,.58,.5,.65,.42,.5],formation:[-60,38,-22,59],
      briefing:'Slip through the gate, break the debris and dodge the locked beam.',hazard:'collapse',hazardLabel:'CORE COLLAPSE',
      sky:['#02040b','#10295a','#641d65'],accent:'#efffff',accent2:'#ff4fbd',silhouette:'#02040a',enemyStyle:'apex',scroll:1.04,
      zones:[
        {id:'turned',name:'THE TURNED SKY',note:'EVERY SHIP THERE IS HAS TURNED TO LOOK.',hazard:'collapse',wild:['cue','arcs'],conducted:true,
          space:{sky:['#030414','#0c1238','#2a1c5a'],stars:210},
          world:{x:.36,r:1150,rise:118,dawn:[.1,.3],over:18,colors:['#04060f','#0d1a34','#24406a'],air:'#5f8fe0',sun:'#ffb066'},
          tether:{from:[.3,.93],to:[1.02,.2],line:'#7a6aa8',color:'#ff9ae0'},
          watchers:{from:.4,count:54,size:.86,alpha:1,eye:'#fff0d8',colors:['#0a0718','#211a3e','#40356e','#8f7ccc']},motes:{count:26,color:'#cfd0ff'},
          beats:[{at:5.2,kind:'strings',count:5},{at:9.6,kind:'choir',count:4},{at:13.4,kind:'procession',y:0.46,count:7}],
          layers:[
            {scene:'orrery',shine:1.5,speed:.2,lift:10,alpha:.96,colors:['#080618','#17122e','#2f2758','#5a4c94','#b9a4ee'],hot:['#5a4c94','#a994ea','#efe6ff'],
              rings:[{x:.1,y:-.12,r:210,w:26,broken:.42},{x:.44,y:1.16,r:240,w:28,broken:.36},{x:.78,y:-.16,r:230,w:27,broken:.4}]},
            {texture:'steel',colors:['#04030c','#0f0c1f','#241d3e','#4a3f72','#b6a2e6'],top:13,bottom:16,square:46,spikes:8,spikeLength:44,rough:.6,speed:.95,lift:26}
          ]},
        {id:'quiet',name:'THE QUIET',note:'NOBODY IS AFRAID HERE. NOBODY IS ANYTHING.',hazard:'collapse',wild:['blackout','cue','arcs'],conducted:true,night:'#020109',
          start:.06,drift:.9,grade:[[['#5a62c8','#8a78d8','#6a5ab0'],.62,'multiply']],
          watchers:{hang:true,count:34,size:.72,eye:'#d9c6ff',wake:'#cdbcff',colors:['#05040d','#100c20','#221a3c','#54467e']},motes:{count:34,color:'#dcd2ff'},
          beats:[{at:24.4,kind:'blackout'},{at:31.4,kind:'strings',count:6},{at:33.4,kind:'cue'},{at:38,kind:'choir',count:3,flip:true}],
          layers:[
            {texture:'steel',colors:['#04030b','#0e0b1c','#221b38','#463a66','#a894d8'],top:20,bottom:24,square:44,spikes:9,spikeLength:46,rough:.6,speed:.95,lift:26,
              glowCount:12,glowHang:30,glowColors:['#ffd9a0','#ffe9c8']}
          ]},
        {id:'inside',name:'THE LIGHT INSIDE',note:'SOMEBODY IN THERE IS STILL AWAKE.',hazard:'collapse',wild:['cue','arcs','blackout'],conducted:true,night:'#03010b',
          space:{sky:['#05031a','#1a1244','#4a2352'],stars:170},
          world:{x:.4,r:1150,rise:112,dawn:[.2,.62],over:36,fight:.7,colors:['#05070f','#13223e','#2f4c74'],air:'#7fa6ea',sun:'#ffb066'},
          tether:{from:[.3,.92],to:[.72,.44],line:'#8f7cbc',color:'#ffb87a'},
          lantern:{x:.72,y:.42,size:[.62,.98],light:'#ffd08a',warm:'#ff8a34',halo:'#c04ab0',edge:'#e85fc0',colors:['#07050f','#151024','#2a2142','#54457c','#a890d8']},
          watchers:{from:.34,count:42,size:.78,eye:'#fff0d8',colors:['#0a0716','#1f1836','#3c2f60','#8a74b8']},
          beats:[{at:1.6,kind:'choir',count:4},{at:4.4,kind:'taps'},{at:7.2,kind:'strings',count:5},{at:18.4,kind:'cue'},{at:22.6,kind:'choir',count:4,flip:true},{at:25.4,kind:'taps'},{at:28.2,kind:'procession',y:0.5,count:7}],
          layers:[
            {texture:'steel',colors:['#04030b','#120c20','#2a1c40','#5a3f78','#c79ae0'],top:13,bottom:15,square:42,spikes:9,spikeLength:56,rough:.8,speed:.95,lift:26}
          ]}
      ]
    }
  ];
})();
