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
  const frames = {};
  for (const [sheet, pair] of Object.entries(plates)) {
    pair.forEach((id, half) => frames[id] = {src:'assets/story/'+sheet+'.png', half});
  }
  const pilot = 'Peregrine', mara = 'Mara  /  Kite Station', sen = 'Dr. Sen  /  Coalition Research';
  const shot = (art, speaker, line, seconds, cue='', extra={}) => ({art, speaker, line, seconds, cue, ...extra});
  const chapters = [
    {
      title:'Night Shift', site:'Kite Station', when:'Prologue', before:1, cover:'mara',
      logline:'A test pilot calls home on the night the outer colonies go dark.',
      shots:[
        shot('station',pilot,'When we were kids, my sister Mara and I shared a bedroom wall.',5,'wind',{place:'Kite Station',time:'Federation outer rim   /   Five months ago'}),
        shot('wall',pilot,'Three knocks meant “You awake?”',3.3,'three'),
        shot('radio',pilot,'Years later, even over the radio, she still gave me two back.',4.2,'two'),
        shot('mara',mara,'It’s four in the morning. This had better be a good story.',4.2,'voice'),
        shot('shadow',mara,'Wait. Something’s moving across the moon.',3.5,'hull'),
        shot('cup',pilot,'Kite Station, come in. Mara?',4.1,'cut'),
        shot('envoy',pilot,'The Federation sent ambassadors. The Dark Bestias took their ships apart while they were still talking.',6.4,'hull',{place:'First contact',time:'Federation diplomatic channel'}),
        shot('sen',sen,'That static is a command language. Every living ship in the swarm answers to the same mind.',6.2,'voice',{place:'Project Peregrine',time:'Triangulam galaxy   /   Present day'}),
        shot('emitter',sen,'Only your Peregrine has the emitter. Get close to the hive and you could silence every ship at once.',6.4,'charge'),
        shot('hangar','Coalition Flight Control','All crews, evacuate. Leave the prototype on the deck.',3.8,'alarm',{place:'Launch bay 06',time:'Sector evacuation in progress'}),
        shot('visor','Coalition Flight Control','Peregrine, you’re going the wrong way. Acknowledge the order.',4.1,'voice',{action:'Turn toward the hive'}),
        shot('turn',pilot,'I heard you.',3.3,'burn')
      ]
    },{
      title:'Open Channel',site:'Pelagic Trench',when:'After Mission 03',before:4,cover:'wreck',
      logline:'A distress beacon is still drawing power on the trench floor. Its last recording has two voices.',
      shots:[
        shot('wreck',pilot,'Sen, I found the ambassador’s ship. One of her beacons is still running.',4.8,'water',{place:'Pelagic Trench',time:'Diplomatic vessel   /   Recovery channel'}),
        shot('envoy','Ambassador  /  Flight recorder','We come on behalf of the Federation of Planets. We ask that you let us bring our people home.',6,'cut'),
        shot('wreck','Unknown  /  Beneath the recording','… north greenhouse is holding. Send the next families down to the pumps …',4.6,'voice'),
        shot('visor',pilot,'I know that voice. When did they record this?',3.5),
        shot('scope',sen,'The ambassador? Five months ago. The woman underneath her? Seventeen minutes.',5.2,'beacon')
      ]
    },{
      title:'The Greenhouse',site:'Hollow Engine',when:'After Mission 06',before:7,cover:'ribs',
      logline:'Inside the living dreadnought, the pilot finds a way to tell a memory from a live voice.',
      shots:[
        shot('ribs',pilot,'See that crooked weld on the feed arm? Dad did that. That dish is from Kite.',5.1,'hull',{place:'Hollow Engine',time:'Inside the dreadnought'}),
        shot('sen',sen,'They absorb our technology. They can replay anything that’s ever passed through those dishes.',5.4,'voice'),
        shot('radio',pilot,'Mara? Knock once for every pane I broke in Dad’s greenhouse.',4.1,'voice',{action:'Key the radio'}),
        shot('ribs','Kite Station  /  Return signal','[ Five uneven knocks ]',3.7,'five'),
        shot('glass',pilot,'Four. The storm got the fifth one.',3.2),
        shot('shelter',mara,'You’ve had twenty years to come up with a better lie.',4.3,'voice')
      ]
    },{
      title:'Borrowed Wings',site:'Beacon Zero',when:'After Mission 09',before:10,cover:'visor',
      logline:'The command reaches every machine made from Bestia tissue. Sen has one last warning.',
      shots:[
        shot('heart',pilot,'I’ve got the source. Why is my engine pulsing in time with it?',4.5,'hull',{place:'Beacon Zero',time:'Edge of the command field'}),
        shot('emitter',sen,'We grew your armor around a Bestia nerve. It’s reached the drive.',4.5,'charge'),
        shot('scope',sen,'If the emitter works, you’ll lose your engine too. I can still bring you back.',5.2,'voice'),
        shot('visor',pilot,'You still have my flight recorder?',3.1),
        shot('radio',sen,'Every second, from the day we gave you your wings.',3.9,'voice'),
        shot('approach',pilot,'Good. My sister’s waiting for a story.',3.6,'burn')
      ]
    },{
      title:'Two Back',site:'Kite Station',when:'Epilogue',before:11,cover:'adrift',
      logline:'After the last signal, a single receiver stays open on the edge of the Federation.',
      shots:[
        shot('wave',pilot,'It took five months to get here. The signal lasted less than a second.',4.7,'pulse',{place:'Beacon Zero',time:'Transmission complete'}),
        shot('adrift','Peregrine  /  Flight computer','Drive offline. Emergency radio on reserve power.',4,'cut'),
        shot('radio',pilot,'I had enough left to ask one question.',3.7,'hush',{action:'Send three taps'}),
        shot('adrift','Peregrine  /  Open channel','[ Three taps ]',3.5,'three'),
        shot('relief','Kite Station  /  Return signal','[ Two taps ]',3.1,'two',{place:'Kite Station',time:'First light'}),
        shot('relief',mara,'The ships over the valley just stopped. I’ve got your beacon. We’re coming to get you.',5.6,'voice'),
        shot('smile',pilot,'Mara? Are you still on the night shift?',3.5,'beacon'),
        shot('dawn',mara,'I’ve got time for that story.',5.8,'dawn')
      ]
    }
  ];
  const duration = chapter => chapter.shots.reduce((sum,s)=>sum+s.seconds,0);
  const api = {frames,chapters,duration};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StarfighterStory=api;
})(typeof window==='object'?window:null);
