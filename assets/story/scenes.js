/* Starfighter · Last Signal. Each row is a timed shot, not a gameplay timer.
   The two plates in each artwork file share an image request. */
(function(root){
  'use strict';
  const plates = {
    kite: ['station','mara'], silence: ['shadow','cup'], contact: ['envoy','wreck'],
    signal: ['sen','emitter'], flight: ['hangar','turn'], pilot: ['visor','radio'],
    hive: ['ribs','heart'], echo: ['wave','adrift'], answer: ['relief','dawn'],
    memory: ['wall','glass'], relay: ['scope','shelter'], reserve: ['approach','smile']
  };
  // Pictures drawn for the voiced script, most of them Mara's change into the Conductor.
  const paintings = {
    youth: ['younger','tumble'], recorder: ['ambassador','families'], trench: ['listen','doubt'],
    greenhouse: ['cable','sleeve'], asleep: ['sleeper','feel'], bonds: ['tether','claimed'],
    taken: ['calm','empty'], throne: ['conducting','conductor'], breach: ['through','holding'],
    plea: ['plea','failing'], regret: ['match','sorry'], keepsake: ['wings','husk'],
    daybreak: ['daylight','alone'], awake: ['knuckles','herself'], parting: ['laugh','still'],
    goodnight: ['vigil','child']
  };
  const frames = {};
  for (const [sheets, type] of [[plates,'.png'],[paintings,'.jpg']]) {
    for (const [sheet, pair] of Object.entries(sheets)) {
      pair.forEach((id, half) => frames[id] = {src:'assets/story/'+sheet+type, half});
    }
  }
  const kira = 'Kira', mara = 'Mara  /  Kite Station', sen = 'Dr. Sen  /  Coalition Research', flight = 'Coalition Flight Control';
  // mood picks the live chords. voice is the recorded line, heard .25 s into the shot unless voiceAt says otherwise.
  // cueAt holds a sound effect and its signal lamps until later in the shot.
  // flight names the part of Both Engines Out that is flown during the shot. The picture stands in for it on the storyboard.
  const shot = (art, speaker, line, seconds, cue='', mood='hush', extra={}) => ({art, speaker, line, seconds, cue, mood, ...extra});

  // The story can end two ways. Mara dies for now. A later version can let the player
  // choose right after the Conductor begs, before the emitter fires: pass the choice to epilogue().
  const endings = {
    'mara-dies': {
      emitter:shot('turn',kira,'Night shift’s over, Mara.',3.6,'charge','rise',{voice:'B.6',voiceAt:0.5}),
      farewell:[
        shot('herself','Mara','I am now. Not for long, though. So make it a good story.',6.8,'','home',{voice:'5.11'}),
        shot('tumble',kira,'Okay. Okay. So there I am, upside down, both engines out…',8.6,'','home',{voice:'5.12',flight:'fall'}),
        shot('tumble','The test ship','[ Wind ]',14,'','hush',{flight:'glide'}),
        shot('laugh','Mara','It was one engine, Kira.',3,'','home',{voice:'5.13',flight:'joke'}),
        shot('tumble','The test ship','[ One engine coughs, and lights ]',1.6,'','hush',{flight:'spark'}),
        shot('smile',kira,'Hey. Who’s telling this story?',4.8,'','home',{voice:'5.14',flight:'up'}),
        shot('tumble','The test ship','[ One engine, humming ]',23,'','hush',{flight:'sun'}),
        shot('alone',kira,'Mara? Mara.',3.5,'','hush',{voice:'5.15'}),
        shot('alone','Peregrine  /  Open channel','[ Three taps ]',2.6,'three','hush'),
        shot('still','No answer','[ Silence ]',3.2,'','hush'),
        shot('glass',kira,'It was five, Mara. I broke all five.',6.9,'','hush',{voice:'5.18'}),
        shot('dawn',kira,'Everyone she hid under that shield walked out alive. Some nights, the little ones can’t sleep. So I knock on the wall.',10.2,'dawn','light',{voice:'5.19',voiceAt:0.9,place:'Kite Station',time:'Months later'}),
        shot('vigil',kira,'[ Three taps ]',2.4,'three','light'),
        shot('child','A child at Kite Station','[ Two taps ]',4.5,'two','light')
      ]
    },
    'mara-lives': {
      emitter:shot('turn',kira,'Time to wake up, Mara.',3.1,'charge','rise',{voice:'A.1',voiceAt:0.5}),
      farewell:[
        shot('herself','Mara','I am now. This had better be a good story.',5,'','home',{voice:'A.2'}),
        shot('tumble',kira,'Okay. So there I am, upside down, both engines out…',5.7,'dawn','light',{voice:'A.3'}),
        shot('dawn','In the dark','[ Two taps ]',4.5,'two','light')
      ]
    }
  };
  const afterTheSignal = [
    shot('wave',kira,'It took five months to get here. The signal lasted less than a second.',7,'pulse','light',{voice:'5.1',voiceAt:1,place:'Beacon Zero',time:'Transmission complete'}),
    shot('adrift','Peregrine  /  Flight computer','Drive offline. Emergency radio on reserve power.',5.6,'cut','hush',{voice:'5.2',voiceAt:0.7}),
    shot('daylight',flight,'Peregrine! Every ship in the swarm just stopped! Kite’s people are walking out into the daylight! Do you hear me?',8,'voice','home',{voice:'5.3',place:'Kite Station',time:'First light'}),
    shot('visor',kira,'I heard you.',2.3,'','home',{voice:'5.4'}),
    shot('husk',kira,'The Conductor had broken open. Mara was inside. She wasn’t moving.',6.2,'','dusk',{voice:'5.5'}),
    shot('radio',kira,'I had enough left to ask one question.',3.6,'','hush',{voice:'5.6',action:'Send three taps'}),
    shot('radio','Peregrine  /  Open channel','[ Three taps ]',3,'three','hush'),
    shot('alone',kira,'Come on. Come on, Mara.',4,'','hush',{voice:'5.8'}),
    shot('knuckles','Inside the wreck  /  Return signal','[ Two taps ]',2.5,'two','hush'),
    shot('smile',kira,'You awake?',2.4,'','hush',{voice:'5.10'})
  ];
  const epilogue = ending => [endings[ending].emitter, ...afterTheSignal, ...endings[ending].farewell];
  const ending = 'mara-dies';
  const chapters = [
    {
      title:'Night Shift', site:'Kite Station', when:'Prologue', before:1, cover:'mara',
      logline:'Two sisters, one bad radio, and the last ordinary night in the outer colonies.',
      shots:[
        shot('station',kira,'When we were kids, my sister Mara and I shared a bedroom wall. Thin as paper. I could hear her turning pages.',9,'wind','home',{voice:'1.1',place:'Kite Station',time:'Federation outer rim   /   Five months ago'}),
        shot('wall',kira,'Three knocks meant “You awake?” Two back meant… well, “I am now.”',7.3,'three','home',{voice:'1.2',voiceAt:1.55}),
        shot('younger',kira,'Years later I was flying test ships on the far side of the Federation, and she still gave me two back. Every time.',8.9,'two','dusk',{voice:'1.3',cueAt:7.29}),
        shot('mara',mara,'It’s four in the morning, Kira. This had better be a good story.',6.2,'voice','home',{voice:'1.4'}),
        shot('tumble',kira,'Oh, it’s the best story. So there I am, upside down, both engines out…',6.5,'','home',{voice:'1.5'}),
        shot('shadow',mara,'Wait. Something’s moving across the moon.',3.7,'hull','dread',{voice:'1.6',voiceAt:0.1}),
        shot('radio',kira,'What kind of something?',2.6,'','hush',{voice:'1.7'}),
        shot('shadow',mara,'It’s blocking out the stars. Kira… Get away from the glass! Everybody, get…',6.9,'cut','dread',{voice:'1.8',cueAt:5.66}),
        shot('cup',kira,'Mara? Kite Station, come in. Mara, knock. Just… knock.',7.6,'','hush',{voice:'1.9'}),
        shot('envoy',kira,'The Federation sent ambassadors. The Dark Bestias took their ships apart while they were still saying hello.',7.6,'hull','dread',{voice:'1.10',place:'First contact',time:'Federation diplomatic channel'}),
        shot('sen',sen,'It isn’t static. Listen to it. It’s grammar! Every living ship in that swarm is taking orders from one mind.',9.1,'','sea',{voice:'1.11',place:'Project Peregrine',time:'Triangulam galaxy   /   Present day'}),
        shot('emitter',sen,'Only your Peregrine can carry the emitter. Get it close to the hive, and you could silence all of them. At once.',7.5,'charge','rise',{voice:'1.12'}),
        shot('visor',kira,'How close?',1.7,'','sea',{voice:'1.13'}),
        shot('sen',sen,'Closer than I’d like.',3.2,'','sea',{voice:'1.14'}),
        shot('hangar',flight,'All crews, evacuate! Leave the prototype on the deck! That is an order!',7,'alarm','rise',{voice:'1.15',voiceAt:0.5,place:'Launch bay 06',time:'Sector evacuation in progress'}),
        shot('visor',flight,'Peregrine, you’re going the wrong way! Pilot! ACKNOWLEDGE!',6.2,'voice','dusk',{voice:'1.16',action:'Turn toward the hive'}),
        shot('turn',kira,'I heard you.',3.3,'burn','light',{voice:'1.17',voiceAt:0.35})
      ]
    },{
      title:'Open Channel',site:'Pelagic Trench',when:'After Mission 03',before:4,cover:'wreck',
      logline:'A distress beacon is still drawing power on the trench floor. Its last recording has two voices.',
      shots:[
        shot('wreck',kira,'Sen… I found the ambassador’s ship. One of her beacons is still running.',6.1,'water','sea',{voice:'2.1',voiceAt:0.6,place:'Pelagic Trench',time:'Diplomatic vessel   /   Recovery channel'}),
        shot('sen',sen,'Nothing down there should have power. Play it.',5,'voice','dusk',{voice:'2.2'}),
        shot('ambassador','Ambassador  /  Flight recorder','We come on behalf of the Federation of Planets. We ask only that you let us bring our people home.',7.8,'voice','dusk',{voice:'2.3'}),
        shot('envoy','Ambassador  /  Flight recorder','Keep recording. Whatever happens, keep…',4.8,'cut','dread',{voice:'2.4',cueAt:3.67}),
        shot('families','Unknown  /  Beneath the recording','…north greenhouse is holding. Send the next families down to the pumps. Little ones first.',7.6,'voice','sea',{voice:'2.5'}),
        shot('listen',kira,'Stop. Go back. I know that voice.',4.6,'','hush',{voice:'2.6'}),
        shot('listen',kira,'Sen… when did they record this?',3.6,'','hush',{voice:'2.7'}),
        shot('scope',sen,'The ambassador? Five months ago. The woman underneath her? Seventeen minutes.',6.6,'beacon','dusk',{voice:'2.8'}),
        shot('radio',kira,'She’s awake.',2.7,'','rise',{voice:'2.9'}),
        shot('scope',sen,'There’s something under her signal. It breathes when she does.',6.1,'voice','dread',{voice:'2.10'})
      ]
    },{
      title:'The Greenhouse',site:'Hollow Engine',when:'After Mission 06',before:7,cover:'ribs',
      logline:'Inside the living dreadnought, Kira finds a way to tell a memory from a live voice.',
      shots:[
        shot('ribs',kira,'See that crooked weld on the feed arm? Dad did that. He swore it was straight. That dish is from Kite.',8.9,'hull','home',{voice:'3.1',voiceAt:0.6,place:'Hollow Engine',time:'Inside the dreadnought'}),
        shot('doubt',sen,'They can replay anything that ever passed through those dishes. Anything. Anyone.',6.4,'voice','dread',{voice:'3.2'}),
        shot('visor',kira,'You think she’s a recording.',2.6,'','dusk',{voice:'3.3'}),
        shot('doubt',sen,'I think you need to be sure.',3,'voice','dusk',{voice:'3.4'}),
        shot('radio',kira,'Mara? It’s me. Knock once for every pane I broke in Dad’s greenhouse.',6.1,'','sea',{voice:'3.5',action:'Key the radio'}),
        shot('ribs','Kite Station  /  Return signal','[ Five uneven knocks ]',3.7,'five','hush'),
        shot('glass',kira,'Four. The storm got the fifth one.',4.4,'','dusk',{voice:'3.7'}),
        shot('shelter',mara,'You’ve had twenty years to come up with a better lie.',5.1,'voice','home',{voice:'3.8'}),
        shot('smile',kira,'Hi, Mara.',2.6,'','home',{voice:'3.9'}),
        shot('shelter',mara,'Took you long enough, Kira.',2.9,'voice','home',{voice:'3.10'}),
        shot('radio',kira,'How are you even on the air? Kite lost power months ago.',5.4,'','dusk',{voice:'3.11'}),
        shot('cable',mara,'One of them crashed by the north wall. I ran a cable from its nerve to the pumps. Heat, water, radio. It kept everybody alive.',10.2,'voice','sea',{voice:'3.12'}),
        shot('sen',sen,'Ask her what’s on the other end of that cable.',3,'voice','dread',{voice:'3.13'}),
        shot('sleeve',mara,'Me. Somebody had to steer it. It’s fine, Kira. It only talks when I’m asleep.',8.1,'voice','dread',{voice:'3.14'}),
        shot('sleeper','Kite Station  /  That night','[ Mara sleeps. Her hand does not. ]',4.2,'','dread')
      ]
    },{
      title:'Borrowed Wings',site:'Beacon Zero',when:'After Mission 09',before:10,cover:'visor',
      logline:'Kira reaches the one mind behind the swarm. It already knows her knock.',
      shots:[
        shot('heart',kira,'I’ve got the source. Sen… why is my engine pulsing in time with it?',6.8,'hull','dread',{voice:'4.1',voiceAt:0.6,place:'Beacon Zero',time:'Edge of the command field'}),
        shot('emitter',sen,'We grew your armor around a Bestia nerve. It’s reached the drive.',5.7,'charge','dusk',{voice:'4.2'}),
        shot('visor',kira,'And you were going to tell me when?',3.7,'','dusk',{voice:'4.3'}),
        shot('heart','Beacon Zero  /  Command signal','[ Three taps ]',2.6,'three','hush'),
        shot('approach',kira,'Three. Sen, that isn’t a pulse. It’s knocking.',5.8,'','hush',{voice:'4.5'}),
        shot('match',sen,'The hive needed a new voice. Someone who could keep frightened people moving in the dark. The Conductor is Mara.',8.8,'voice','dread',{voice:'4.6'}),
        // What happened to Mara while Kira was flying, told without a word.
        shot('feel','Kite Station  /  The first night','[ She feels every ship ]',2.6,'','dread'),
        shot('tether','Kite Station  /  The second night','[ She ties down her own hand ]',2.6,'','dread'),
        shot('claimed','Kite Station  /  The third night','[ It does not hold ]',2.8,'hull','dread'),
        shot('calm','Kite Station  /  The last night','[ She stops fighting ]',2.8,'','dread'),
        shot('empty','Kite Station  /  Before dawn','[ Her chair is empty ]',3.2,'wind','hush'),
        shot('conducting','Beacon Zero  /  Now','[ Every ship is listening ]',3.2,'','dread'),
        shot('conductor','The Conductor','Hello, Peregrine. It’s quiet in here. Nobody is afraid anymore. Come closer.',7.9,'hull','dread',{voice:'4.7'}),
        shot('plea',kira,'Mara, it’s me. It’s Kira.',4,'','hush',{voice:'4.8'}),
        shot('through','Mara  /  Inside the signal','Kira! Don’t listen when it sounds like me! Use the emitter! Use it on me!',6.1,'voice','rise',{voice:'4.9'}),
        shot('visor',kira,'Sen. What does the emitter do to her?',3.9,'','dusk',{voice:'4.10'}),
        shot('sorry',sen,'I don’t know. I’m sorry. I don’t know.',4.3,'voice','dusk',{voice:'4.11'}),
        shot('sorry',sen,'If the emitter works, you lose your engine with all the rest. Turn around. Please. I can still bring you back.',7.3,'voice','sea',{voice:'4.12'}),
        shot('wings',kira,'You still have my flight recorder?',3.3,'','sea',{voice:'4.13'}),
        shot('wings',sen,'Every second. From the day we gave you your wings.',4.2,'voice','rise',{voice:'4.14'}),
        shot('approach',kira,'Good. My sister’s waiting for a story.',4,'burn','rise',{voice:'4.15',voiceAt:0.35})
      ]
    },{
      title:'Two Back',site:'Kite Station',when:'Epilogue',before:11,cover:'adrift',
      logline:'After the last signal, one radio stays open.',
      shots:epilogue(ending)
    }
  ];
  const duration = chapter => chapter.shots.reduce((sum,s)=>sum+s.seconds,0);
  // Calls heard in flight, by mission. The real Mara says "Kira". The machine using her voice says "Peregrine".
  // at is the centre of the portrait inside the picture. breaksIn cuts off whoever is speaking.
  const call = (on, voice, name, art, at, line, extra={}) => ({on, voice, name, art, at, line, ...extra});
  const cockpit = [777,232], core = [720,801];
  const radio = {
    7:[call('start','R.1','MARA  //  KITE STATION','feel',[965,766],'I hear you. I’ve moved everyone under the relay shield. Kira… I can feel where all their ships are.')],
    8:[call('start','R.2','MARA  //  KITE STATION','claimed',[930,756],'Keep talking to me. I can’t fall asleep. When I sleep, it uses my hands.')],
    9:[
      call('start','R.3','MARA?  //  KITE STATION','calm',[705,215],'Everyone here is calm now, Peregrine. You should come home.'),
      call('start','R.4','KIRA  //  FLIGHT LOG','visor',cockpit,'She’s never called me that.')
    ],
    10:[
      call('arrival','B.1','THE CONDUCTOR','conductor',core,'All ships. Bring down the Peregrine.'),
      call('arrival','B.2','KIRA  //  OPEN CHANNEL','visor',cockpit,'Hold on, Mara. I’m coming to get you.'),
      call('half','B.3','THE CONDUCTOR','conductor',core,'She was so tired, Peregrine. She begged for sleep. We let her sleep.'),
      call('third','B.4','MARA  //  INSIDE THE CONDUCTOR','holding',[694,711],'Kira! I’m holding it open! Aim for the light! It’s okay, it’s me! Shoot!',{breaksIn:true}),
      call('dying','B.5','THE CONDUCTOR','failing',[600,785],'Stop. Please. It will be so dark without us.')
    ]
  };
  const api = {frames,chapters,duration,endings,epilogue,ending,radio};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StarfighterStory=api;
})(typeof window==='object'?window:null);
