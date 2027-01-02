/* Last Signal. The approved script, cut into films and radio calls.
   Every number below is a line in docs/last-signal/script.md, already recorded.

   A film is a list of shots: [picture, stand-in, what you hear, options].
   picture   number in Last-Signal-art-for-ChatGPT.docx, or 0. Used as soon as it is painted.
   stand-in  'film:scene@from-to' replays part of an older film ('!' after the scene: its button is already pressed),
             'still:file/band/bands' shows one painting.
   hear      12 a line, k07 a sound, ~cave a background, %crew a human death, *impact a game sound, _1.5 a pause.
   options   go: the button that ends the shot, hit: its sound, s: shortest length, dark: the city lights go out ('already': they are out, a number: the picture painted without them). */
(function(root){
  'use strict';
  const {lines,sounds,painted}=root.StarfighterLastSignalScript;
  const GAP=.35,LEAD=.3,choices=['order','burn'];
  const people={
    'Kira':['KIRA  //  PEREGRINE','visor',[777,232],'#66eafa'],
    'Mara':['MARA  //  CARRIER NINE','mara',[595,749],'#ffba70'],
    'Dr. Sen':['DR. SEN  //  RESEARCH','sen',[1005,212],'#ff997e'],
    'Flight Control':['FLIGHT CONTROL','hangar',[85,205],'#c6d8ea'],
    'Mercy Four':['MERCY FOUR  //  BRIDGE','hangar',[690,249],'#9ff0c8'],
    'Ambassador':['AMBASSADOR  //  LAUNCH','ambassador',[760,150],'#ffe08a'],
    'Foreman':['FOREMAN  //  DOCK CREW','foreman',[985,150],'#ffc27a'],
    'Nightingale':['NIGHTINGALE  //  MERCY ONE','',[0,0],'#cfe8ff'],
    'Echo':['THE COPY  //  YOUR VOICE','visor',[777,232],'#c79bff'],
    'Conductor':['THE CONDUCTOR','heart',[700,800],'#ff7ab8'],
    'Conductor, in Mara’s voice':['THE CONDUCTOR  //  MARA’S VOICE','heart',[700,800],'#ff7ab8'],
    'Deck crew':['DECK CREW  //  LAUNCH RAIL','',[0,0],'#c6d8ea'],
    'Lab computer':['LAB COMPUTER  //  LONG VIGIL','',[0,0],'#c6d8ea']
  };
  const NINE='still:open-wide/Carrier-Nine.webp',SISTER='still:open-wide/Big-Sis.webp',GREENHOUSE='still:greenhouse.jpg/1/2';
  const CITIES='still:open-wide/hollow.png/2/3',WIRED='still:taken.jpg/0/2',KIRA='still:daybreak.jpg/1/2',SEN='still:relay.png/0/2';
  const KIRAS_HAND='still:plea.jpg/0/2',FALLING='still:open-wide/finale.png/2/5',AWAY='still:flight.png/1/2';

  const choosing=[
    [25,WIRED,'~heart _1 506'],[25,KIRAS_HAND,'507'],[25,'still:regret.jpg/0/2','508 509 510 511 512 513'],
    [25,WIRED,'_.6 514 _.8',{go:'choice'}]
  ];
  const chosen={
    order:[
      [25,KIRAS_HAND,'~heart 515'],[25,WIRED,'*lastSignal 516'],[26,CITIES,'~skywind k34 517 k35 518'],
      [27,'still:breach.jpg/0/2','~heart 519 k36 520'],[28,'still:throne.jpg/0/2','~gate k37 521 k38 522 _1'],
      [29,FALLING,'~falling 523 524 _1']
    ],
    burn:[
      [25,KIRAS_HAND,'~heart 540'],[31,'still:plea.jpg/1/2','*lastSignal ~fire k42 radio 541 _1.6'],
      [32,CITIES,'~skywind 542 k44 543 544 _1.5',{dark:true}],[33,'still:parting.jpg/1/2','~fire k45 545'],
      [29,FALLING,'~falling k38 546 _3']
    ]
  };
  const falling={
    order:[[29,FALLING,'~falling k39 525 526',{go:'GLIDE',hit:'launch'}]],
    burn:[[29,FALLING,'~falling k39 547 548 _1.8 549',{go:'GLIDE',hit:'launch'}]]
  };
  const films={
    opening:{
      entry:[
        [0,'opening:entry@0-2','~yard 1',{go:'FIRE',hit:'shot'}],
        [0,'opening:entry@2-4','*tentacleBreak _.3 *impact _.3 *tentacleBreak',{s:2}],
        [0,'opening:entry@4-5.5','2'],[0,NINE,'~void 3 4'],[0,'opening:entry@10.73-11.75','*launch',{s:1}]
      ],
      ending:[
        [0,'opening:entry@11.82-13.3','~void *impact _.4 *tentacleBreak 18'],[0,NINE,'19 20'],[0,SISTER,'~greenhouse 21'],
        [0,NINE,'~void 22'],[0,SISTER,'~greenhouse 23'],[0,SEN,'24'],[0,'hollow:entry@0.3-4.4','~void 25 _.6']
      ]
    },
    meridian:{
      entry:[[0,'meridian:entry@0-4','~heart %man 26 27',{go:'STOP IT',hit:'shot'}],[0,'meridian:entry@4-5','28']],
      ambush:[[0,'meridian:pin@0-3.2','*impact _.2 *tentacleBreak 40 41']],
      ending:[[1,'still:plea.jpg/1/2','~chest k01 42 43 44 45 _.6']]
    },
    cinder:{
      entry:[[0,'cinder:train@0-4.6','~fire 46 47',{go:'BOARD',hit:'launch'}],[0,'cinder:train@4.6-5','48']],
      ambush:[[0,'cinder:press@0-1.45','~fire 54'],[0,'cinder:press@1.5-3.2','*impact _.2 *tentacleBreak 55']],
      ending:[
        [0,'cinder:sea@0.3-2.2','~cave *impact k12 60',{go:'LIGHTS ON',hit:'lamp'}],[0,'cinder:sea@2.6-5.3','61',{go:'DIVE',hit:'launch'}],
        [0,'cinder:sea@5.4-6.4','62']
      ]
    },
    pelagic:{
      entry:[[0,'pelagic:entry@0-4.6','~cave 63 64',{go:'DIVE',hit:'launch'}],[0,'pelagic:entry@4.6-5','65']],
      ending:[
        [0,'pelagic:ending@0-1.2','~cave 78'],[0,'pelagic:ending@1.2-3.3','*tentacleBreak _.2 *impact 79'],
        [0,'pelagic:ending!@18.9-20.6','k12 80'],[0,NINE,'~void k28 81'],[0,'pelagic:ending!@18.9-20.6','~cave k12 82'],
        [0,'pelagic:ending@9.6-11.6','~greenhouse _1',{go:'CUT IT IN HALF',hit:'gore'}],
        [0,'pelagic:ending!@11.7-12.4','83'],[0,'pelagic:ending!@12.9-18','~void k11 84 85 86 _.5']
      ]
    },
    vesper:{
      entry:[
        [0,'vesper:entry@5-7.3','~cave 87 88 89 90'],[0,'vesper:entry@0-1.75','91',{go:'FOLLOW',hit:'launch'}],
        [0,'vesper:entry@5-7.3','92']
      ],
      ambush:[[0,'vesper:ambush@0-3.2','~cave 99 *impact _.15 *tentacleBreak 100']],
      ending:[
        [0,'vesper:entry@5-7.3','~cave _.8',{go:'SHOOT THE CRYSTAL',hit:'shot'}],
        [2,CITIES,'*impact 107 108 k02 109'],[2,CITIES,'k03 110',{dark:3}],[3,CITIES,'111 112 113 _.6 114 115 _1.5']
      ]
    },
    orchard:{
      entry:[[4,'orchard:entry@0-4.5','~yard k05 116 117 k04 118 119',{go:'BREAK IN',hit:'launch'}],[4,'orchard:entry@3-4.6','120']],
      ambush:[[0,'orchard:ambush@0-4.8','~yard 131 132 133']],
      ending:[
        [0,'orchard:ending@0-1.8','~yard 139 140',{go:'START THE ROLLERS',hit:'gore'}],[0,'orchard:ending!@1.9-4.2','*tentacleBreak _.3 *impact 141'],
        [5,'orchard:ambush@0-4.8','plate 142 k06 143 144'],[0,NINE,'~void 145 146 147 148 _.5']
      ]
    },
    hollow:{
      entry:[[0,'hollow:entry@0-4.4','~void 149 150',{go:'FLY IN',hit:'launch'}],[0,'hollow:entry@4-4.6','~chest 151']],
      ending:[
        [0,'hollow:ending@0-2.6','~chest *tentacleBreak 162 163'],[6,GREENHOUSE,'~greenhouse 164 k07 165'],
        [7,'hollow:ending@0.3-2.6','~void 166 k12 k08 167 k09 168'],[8,'hollow:ending@3.6-7','~greenhouse 169 170 k10 171'],
        [0,'hollow:ending@7.9-13','~void 172 173 174',{go:'FLASH 1 OF 2',hit:'flash'}],[0,'hollow:ending@13-15','_.2',{go:'FLASH 2 OF 2',hit:'flash'}],
        [9,CITIES,'k11 175 k12 176 177 178 _.8']
      ]
    },
    necropolis:{
      entry:[
        [10,CITIES,'~void 179 k13 180 181'],[0,'still:silence.png/0/2','~skywind 182',{go:'LIGHT A DISH',hit:'flash'}],
        [0,'still:silence.png/0/2','radio 183']
      ],
      ambush:[[0,'necropolis:ambush@0-9','~skywind *tentacleBreak 203 204 205 206']],
      ending:[
        [0,'necropolis:ending@0-1.8','~skywind 207',{go:'TAKE THE SHOT',hit:'shot'}],[0,'necropolis:ending!@1.9-4.2','*tentacleBreak _.3 *impact 208'],
        [0,'necropolis:ambush@3-9','209 210 211 212 _.4']
      ]
    },
    vigil:{
      entry:[[0,'vigil:entry@0-5','~chest 213 214 215',{go:'BREAK IN',hit:'launch'}],[0,'vigil:entry@4-5.1','216']],
      ambush:[[0,'vigil:ambush@0-4.8','*tentacleBreak _.2 *impact 224 225 226']],
      ending:[[0,'vigil:ending@0-5.7','~chest 239 240 241',{go:'TRACE THE CALL',hit:'flash'}],[0,'vigil:ending!@6-13','242 243 244 245 _.5']]
    },
    embassy:{
      entry:[[0,'necropolis:ending@0-1.8','~void 246',{go:'BAIT IT',hit:'launch'}],[0,'necropolis:ending@0-1.8','247']],
      ambush:[[0,'embassy:ambush@0-3.5','~void 250 251'],[0,'embassy:ambush@3.6-5.4','*impact',{s:1.4}]],
      procession:[[0,'embassy:procession@0-3.3','*impact _.2 *tentacleBreak 262 263']],
      ending:[
        [0,'embassy:ending@0-1.9','~void 267 268 269 270'],[0,'embassy:ending@2.2-9.4','271 272'],[0,KIRA,'273 274',{go:'SHOOT THE COPY',hit:'shot'}],
        [0,'embassy:ending!@12.1-13.8','*tentacleBreak 275'],[0,'embassy:ending@9.7-11.9','276'],[0,'embassy:ending!@14-20.8','~sun 277 _.4']
      ]
    },
    helios:{
      entry:[[0,'helios:entry@0-5.2','~sun 282 283',{go:'CHASE IT',hit:'launch'}],[0,'helios:entry@3-5.2','284']],
      ending:[
        [0,'helios:ending@0-2.9','~sun *impact _.3 *tentacleBreak',{s:2.4}],[11,'still:open-wide/helios.png/1/3','303',{go:'GIVE THE ORDER',hit:'launch'}],
        [11,'helios:ending!@4.6-9.4','304 k14 k15 305 _.8 306 307 308'],[0,'helios:ending!@10-17','309 310 311 _.6']
      ]
    },
    eventide:{
      entry:[[0,'eventide:entry@0-5','~void 312 313',{go:'INTERCEPT',hit:'launch'}],[0,'eventide:entry@3-5','314']],
      ambush:[[0,'eventide:ambush@0-3.3','~void *tentacleBreak 323'],[0,'eventide:entry@0-5','*impact %hitman 324 325 326 327']],
      ending:[
        [0,'eventide:ending@0-2.1','~void 335',{go:'LIGHT THE LANE',hit:'flash'}],[0,'eventide:ending!@2.3-9','336 337 338 339'],
        [10,CITIES,'_.8 radio 340'],[12,GREENHOUSE,'~greenhouse k17 341 k16 342 _.8']
      ]
    },
    kite:{
      entry:[
        [0,'eventide:ending!@9.6-13','~greenhouse 343 344'],[13,'still:relay.png/1/2','345 346 k18 347 348 349 350 351 352'],
        [0,'kite:entry@0-5','~skywind 353',{go:'COVER THE TRAIN',hit:'launch'}],[0,'kite:entry@3-5','354']
      ],
      ending:[
        [0,'kite:ending@0-2.3','~skywind *tentacleBreak _.2 *impact 371'],[0,'kite:ending@4.9-7.2','~greenhouse 372 373'],
        [0,'orchard:ambush@0-4.8','~skywind 374'],[14,'still:taken.jpg/1/2','~kitchen 375 k19 376 377 _1.4 378 _1']
      ]
    },
    tether:{
      entry:[[15,'still:nerve.jpg/1/2','~greenhouse k20 379',{go:'FIRE THE HOOK',hit:'launch'}],[0,'tether:entry@0-4.5','~skywind *impact 380 381 382 383']],
      cut:[[0,'tether:cut@0-3','*impact _.2 *tentacleBreak 390']],
      strike:[[16,'tether:strike@0-3.7','~throne 399 k21 400 401 402 k22 403 _.5']],
      snap:[[17,'still:open-wide/tether.png/2/3','~throne k23 406 407']]
    },
    deadweight:{
      entry:[[0,'deadweight:entry@0-4.7','~yard 408 409',{go:'SHOOT THE CLAMPS',hit:'launch'}]],
      exit:[[0,'deadweight:exit@0-5.5','~fire *impact 422 423 _.5']]
    },
    reef:{
      entry:[[0,'reef:entry@0-4.7','~cave 424 425',{go:'WAKE THE MINES',hit:'launch'}]],
      exit:[[0,'reef:exit@0-5.5','~cave *impact 440 441 _.5']]
    },
    bite:{
      entry:[[0,'bite:entry@0-4.7','~void 442 443',{go:'FLY IN',hit:'launch'}]],
      exit:[[0,'bite:exit@0-5.5','~void *tentacleBreak 449 _.7 450 451 _3']]
    },
    blind:{
      entry:[[18,'blind:entry@0-4.7','~throne 452 k24 453 454 455',{go:'FIND THE LOCKS',hit:'launch'}]],
      exit:[
        [18,'blind:exit@0-5.5','~throne 462 k24 463 464 465'],[19,'still:breach.jpg/1/2','~greenhouse 466 467 k25 468 469'],
        [20,'still:parting.jpg/1/2','~throne k27 k28 470'],[21,'still:throne.jpg/1/2','~heart k29 471 472 _2.5 473 _1.5']
      ]
    },
    signal:{
      entry:[
        [22,'still:echo.png/0/2','~gate k30 474 475'],[22,CITIES,'%crew 476 %hitwoman 477'],
        [18,'still:throne.jpg/0/2','~throne 478',{go:'STEAL IT',hit:'launch'}]
      ],
      ending:[
        [23,WIRED,'~throne 499'],[24,NINE,'~gate k09 500 501 502'],[23,WIRED,'~throne 503'],
        [24,NINE,'~gate k32 k39 504 505 _.6'],...choosing
      ]
    },
    flight:{
      entry:choosing,
      catch:{order:[[0,'flight:catch@0-3.7','~skywind *impact 530 531']],burn:[[0,'flight:catch@0-3.7','~skywind *impact 552 _1.6']]},
      exit:{
        order:[[30,KIRA,'~skywind k41 533 k40 534'],[0,KIRA,'radio 535 knock _1.6 tap _.6 536 537 538'],[0,AWAY,'*launch 539 _1.2']],
        burn:[[34,'still:parting.jpg/0/2','~skywind 554 taps 555 k12 556'],[32,'still:silence.png/0/2','_.6',{go:'FLASH YOUR LIGHTS',hit:'flash',dark:'already'}],
          [32,'still:silence.png/0/2','_1.8 557 558',{dark:'already'}],[0,AWAY,'*launch 559 _1.2']]
      }
    }
  };
  // Radio in flight: [moment, lines]. 'place@4' is four seconds into that part of the mission. '!' goes before anything still waiting.
  const radio={
    opening:[['start','5 6 7 8 9 10'],['!glass','%woman 11'],['pods','%crew 12'],['!warning','13'],['behind','14 15'],['safe','16 17']],
    meridian:[['start','29 30 31'],['fleet@13','32'],['carrier@1','33 34 35 36 37'],['feeding@6','38'],['!half','39']],
    cinder:[['start','49'],['trains@9','50'],['!glassworks@3','51'],['glassworks@8','52 53'],['furnace@5','56'],['furnace@12','57'],['!arrival','58'],['!third','59']],
    pelagic:[['start','66 67 68'],['!shelf@11','69'],['drop@2','70'],['drop@10','71'],['!mini','72'],['bridge@4','73 74'],['!arrival','75'],['!worn','76'],['!third','77']],
    vesper:[['start','93 94'],['!cathedral@9','95'],['lightless@2','96'],['lightless@8','97'],['!mini','98'],['geode@2','101'],['geode@7','102 103 104'],['!arrival','105'],['!third','106']],
    orchard:[['start','121 122'],['!canopy@10','123'],['harvest@2','124 125 126 127'],['harvest@15','128 129'],['!mini','130'],['clearing@3','134 135 136'],['!arrival','137'],['!half','138']],
    hollow:[['start','152 153'],['!throat@2','154'],['throat@9','155 156'],['chamber@2','157'],['chamber@10','158 159'],['!arrival','160'],['!half','161']],
    necropolis:[['start','184'],['!dead@4','185'],['dead@11','192'],['calls@1','186 187 188 189 190 191'],['calls@20','193 194'],['!mini','195'],['shield@2','196 197 198'],['shield@13','199 200'],['!arrival','201'],['!half','202']],
    vigil:[['roof','217'],['ward','218 219 220'],['laugh','221 222'],['!bait','223'],['garden','227'],['!pods','228'],['pods','229 230 231 232 233 234 235 236'],['!guard','237'],['!blight','238']],
    embassy:[['!bait','248'],['!baited','249'],['!cover','252'],['spent','253'],['strings','254 255 256 257 258 259'],['guard','260'],['!salute','261'],['!rescue','264'],['!named','265'],['!reverse','266'],['!chase','278 279 280 281']],
    helios:[['start','285'],['mirrors@4','286 287 288 289 290 291 292'],['!scar@5','293'],['scar@9','294'],['!mini','295'],['!bell@.4','296'],['bell@7','297 298 299'],['bell@25','300'],['!arrival','301'],['half','302']],
    eventide:[['start','315'],['!clockwork@4','316'],['!slow@1','317'],['slow@6','318 319'],['!mini','320'],['edge@2','321'],['!arrival','322'],['!lure','328'],['catch','329 330 331 332'],['wrap','333'],['reel','334']],
    kite:[['!roof','%man 355'],['power','356'],['!lights','357'],['!clear','358'],['glass','359 360'],['memory','361 362 363'],['wire','364 365 366 367'],['!rush','368'],['!spool','369'],['!open','370']],
    tether:[['start','384 385 386'],['arc','387'],['!teeth','388'],['!kick','389'],['second','391'],['short','392'],['paint','393'],['end','394 395 396 397'],['!drive','398'],['!coil','404'],['!loose','405']],
    deadweight:[['run0','410 411 412'],['run1','413 414 415 416 417 418 419 420'],['!run3','421']],
    reef:[['run0','426 427 428'],['run1','429 430 431 432 433 434 435'],['run2','436 437 438'],['!run3','439']],
    bite:[['run0','444 445 446'],['run2','447'],['!run3','448']],
    blind:[['run0','456 457 458 459'],['run3','460 461']],
    signal:[['track','479 480 481 482 483'],['dodge','484 485'],['order','486 487 488'],['fake','489'],['guard','490'],['crown','491 492 493'],['locks','494 495 496 497 498']],
    flight:{order:[['way','527'],['lights','528 529'],['tell','532']],burn:[['way','550'],['lights','551'],['engine','553']]}
  };
  const debriefs={
    opening:['Mercy Four is safe.','Mara is alive, inside the biggest monster of them all.'],
    meridian:['Redlash is dead.','The collars come in by train. Next stop, Cinder Rail.'],
    cinder:['Over the edge.','There’s a baby in that car, and he’s sinking.'],
    pelagic:['He’s out.','His mother heard him cry. Now find the crystal that carries the Signal.'],
    vesper:['A hundred left.','If the Signal stops, every collar fires. Find out where the cities go.'],
    orchard:['The crew’s aboard.','That collar only comes off from the inside. Go in through the mouth.'],
    hollow:['You stole a warship.','A hundred more cities are awake in there. Turn her around.'],
    necropolis:['Nine is hidden.','They’re growing copies of you in a lab called Long Vigil.'],
    vigil:['The lab is wrecked.','Something inside the Silent Embassy just answered in your voice.'],
    embassy:['The Ambassador’s free.','Everyone you saved is following a copy of you past the sun.'],
    helios:['It listened.','One small order worked. A full shot will cost you both engines.'],
    eventide:['The convoy’s going home.','Now the Conductor wants to know who’s flying Nine.'],
    kite:['The hook is loaded.','Mara didn’t know her own kitchen.'],
    tether:['Right in the back.','The Conductor knows Mara’s name. Keep that cable alive.'],
    deadweight:['The line is clear.','Mara’s arm is steel up to the elbow.'],
    reef:['A way through.','The pilot inside the Conductor wouldn’t let go, either.'],
    bite:['Out of its teeth.','Mara never calls you Peregrine.'],
    blind:['All five locks.','It has Mara.'],
    signal:{order:['A hundred cities went home.','Mara didn’t. Both your engines are gone.'],burn:['The war is over.','Mara is alive. A hundred cities aren’t. Both your engines are gone.']},
    flight:{order:['Peregrine. Turning back.','A hundred cities are home. One person isn’t.'],burn:['Peregrine. Turning back.','Mara came home.']}
  };

  const pad=n=>String(n).padStart(3,'0'),human=id=>['crew','man','woman','hitman','hitwoman'].includes(id);
  const known=ending=>choices.includes(ending)?ending:null;
  function speaker(n){
    const [who,text,seconds]=lines[n-1],[name,art,at,color]=people[who];
    return {who,text,seconds,name:who==='Mara'&&n>473?'MARA':name,art,face:at,color}
  }
  // The foreman's portrait comes from her own film. The others already had one.
  function portraits(){
    const frames=root.StarfighterStory?.frames;
    if(frames&&!frames.foreman)frames.foreman={src:'assets/story/open-wide/orchard.png',half:0};
    return frames||{}
  }
  function picture(text){
    if(text.startsWith('still:')){
      const [file,band=0,bands=1]=text.slice(6).split('/').reduce((all,part)=>{
        if(/^\d+$/.test(part))all.push(+part);else all[0]=all[0]?all[0]+'/'+part:part;
        return all
      },['']);
      return {file,band,bands}
    }
    const [,film,mode,lit,from,to]=text.match(/^(\w+):(\w+)(!?)@([\d.]+)-([\d.]+)$/);
    return {film,mode,lit:!!lit,from:+from,to:+to}
  }
  function compile(shots){
    const reel={shots:[],says:[],cues:[],beds:[],gates:[],captions:[]};
    let t=0;
    for(const [number,stand,hear,{go,hit,s=0,dark=false}={}] of shots){
      const at=t;t+=LEAD;
      for(const token of hear.split(' ')){
        const id=token.slice(1);
        if(/^\d+$/.test(token)){
          const line=speaker(+token);
          reel.says.push({at:t,id:'LS.'+pad(+token),length:line.seconds});
          reel.captions.push({...line,at:t});
          t+=line.seconds+GAP
        }else if(token[0]==='_')t+=+id;
        else if(token[0]==='~')reel.beds.push({at,id:'LS.'+id});
        else if(token[0]==='*'){reel.cues.push({at:t,game:id});t+=.12}
        else{
          const cue=token[0]==='%'?id:token;
          if(!sounds[cue])throw new Error('Unknown story sound '+token);
          reel.cues.push({at:t,id:'LS.'+cue,human:human(cue)});
          t+=Math.max(.6,sounds[cue]*.75)
        }
      }
      t=Math.max(t,at+s);
      const last=reel.shots[reel.shots.length-1],same=!!last&&(last.number===number||last.dark===number)&&(painted.includes(number)||last.stand===stand);
      reel.shots.push({at,end:t,number,stand,cut:!same,since:same?last.since:at,dark,darkened:painted.includes(dark)?'last-signal/'+String(dark).padStart(2,'0')+'.webp':'',painted:painted.includes(number)?'last-signal/'+String(number).padStart(2,'0')+'.webp':'',old:picture(stand)});
      if(go)reel.gates.push({at:t,label:go,hit,choice:go==='choice'})
    }
    reel.duration=t+.4;
    return reel
  }
  function film(route,mode,ending){
    let shots=films[route]?.[mode];
    if(!shots)return null;
    if(!Array.isArray(shots))shots=shots[known(ending)||'order'];
    // Mission 20 only asks when a save has no answer yet.
    if(route==='flight'&&mode==='entry'&&known(ending))shots=falling[ending];
    const reel=compile(shots);
    if(reel.gates.some(gate=>gate.choice))reel.choose=pick=>compile([...shots,...chosen[pick],...(route==='flight'?falling[pick]:[])]);
    return reel
  }
  function makeCalls(route,ending){
    let moments=radio[route];
    if(!moments)return null;
    if(!Array.isArray(moments))moments=moments[known(ending)||'order'];
    portraits();
    return moments.flatMap(([moment,hear])=>{
      const urgent=moment[0]==='!',[on,after='0']=(urgent?moment.slice(1):moment).split('@'),tokens=hear.split(' ');
      return tokens.map((token,i)=>{
        if(token[0]==='%')return {voice:'LS.'+token.slice(1),sound:true,on,after:+after,name:'',line:'',at:[0,0],art:''};
        const {name,art,face:at,text}=speaker(+token);
        return {voice:'LS.'+pad(+token),name,art,at,line:text,on,after:+after,rest:i===tokens.length-1?.5:.3,keep:true,urgent}
      })
    })
  }
  // The game keeps one list of calls per mission. Swapping its contents keeps every part of the mission on the same words.
  const made=new WeakMap();
  function calls(route,list,ending){
    if(!radio[route])return list;
    const key=route+'/'+(Array.isArray(radio[route])?'':known(ending)||'order');
    if(list&&made.get(list)!==key){list.splice(0,list.length,...makeCalls(route,ending));made.set(list,key)}
    return list
  }
  // Everything one mission can play, so its films and its radio share the loaded recordings.
  function voices(route,ending){
    const ids=new Set((makeCalls(route,ending)||[]).map(call=>call.voice)),add=reel=>{
      for(const one of [...reel.says,...reel.cues,...reel.beds])if(one.id)ids.add(one.id)
    };
    for(const mode of Object.keys(films[route]||{})){
      const reel=film(route,mode,ending);add(reel);
      if(reel.choose)for(const pick of choices)add(reel.choose(pick))
    }
    return [...ids]
  }
  function debrief(route,ending){
    const words=debriefs[route];
    return !words?null:Array.isArray(words)?words:words[known(ending)||'order']
  }
  root.StarfighterLastSignal={film,calls,voices,debrief,portraits,choices,painted,films,radio,
    options:[['order','Let Mara give the order','A hundred cities go home. Mara becomes the Conductor, and the war goes on.'],
      ['burn','Burn the machine','Mara lives, and the war is over forever. A hundred cities die.']],
    has:(route,mode)=>!!films[route]?.[mode],lineCount:lines.length}
})(window);
