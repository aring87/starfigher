#!/usr/bin/env node
'use strict';
// Touch controls: the finger logic alone, then the real game flown with fingers, then proof that a computer notices nothing.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8'),T=require('../touch-controls.js'),touchSource=read('touch-controls.js');
const file=path.join(__dirname,'verify-game.cjs');let support=fs.readFileSync(file,'utf8');
support=support.slice(0,support.indexOf('\ntest(')).replace('globalThis.__gameTest = {','globalThis.__gameTest = {pollController,formatInputLesson,inputLabel,updateControlHints,get inputDevice(){return inputDevice},get padFrame(){return padFrame},get touchUI(){return touchUI},startGunLab:typeof startGunLab==="function"?startGunLab:null,');
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(support+'\nmodule.exports={createGame};',file);const{createGame}=m.exports,results=[];
const near=(a,b,slack=1e-8)=>assert.ok(Math.abs(a-b)<=slack,`${a} != ${b}`);
function test(name,fn){try{fn();results.push(true);console.log('PASS '+name)}catch(error){results.push(false);console.error('FAIL '+name+'\n'+error.stack)}}

/* The harness page has only what the game itself needs. The buttons need a little more. */
function page(sandbox,{tablet=true,script=true}={}){
  const doc=sandbox.document,make=doc.createElement;
  const grow=node=>{
    node.offsetWidth=120;node.offsetHeight=150;node.contains=other=>{for(let n=other;n;n=n.parentNode)if(n===node)return true;return false};
    const own=node.append.bind(node);node.append=(...kids)=>{for(const kid of kids){if(kid.parentNode)kid.parentNode.children=kid.parentNode.children.filter(k=>k!==kid);kid.parentNode=node}own(...kids)};
    Object.defineProperty(node,'firstChild',{get:()=>node.children[0]||null});
    node.closest=query=>{for(let n=node;n;n=n.parentNode){if(query.includes('[data-control]')&&n.dataset?.control)return n;if(query.includes('button')&&n.tagName==='BUTTON')return n}return null};
    return node;
  };
  doc.createElement=tag=>grow(make(tag));grow(doc.body);
  sandbox.innerWidth=1280;sandbox.innerHeight=800;
  if(tablet){sandbox.navigator.maxTouchPoints=10;sandbox.matchMedia=query=>({matches:/pointer: coarse/.test(query),addEventListener(){}})}
  if(script)vm.runInContext(touchSource,sandbox,{filename:'touch-controls.js'});
}
function setup(options={}){
  const pads=options.pads||[],g=createGame({ruleset:'streamlined-v1',navigator:{getGamepads:()=>pads},prepare:sandbox=>page(sandbox,options)});g.pads=pads;const made=g.document.body.children.find(n=>n.id==='touch-controls');if(made)made.cssRect={left:0,top:0,width:1280,height:800};
  const layer=()=>g.document.body.children.find(n=>n.id==='touch-controls');
  g.layer=layer;g.button=name=>{const walk=n=>n.dataset?.control===name&&n.className.includes(name==='stick'?'touch-steer':'touch-button')?n:n.children.map(walk).find(Boolean);return walk(layer())};
  const point=(type,id,target,x,y,to=[])=>{const e={type,pointerType:'touch',pointerId:id,button:0,clientX:x,clientY:y,target,preventDefault(){}};for(const place of to)place.dispatchEvent(e)};
  g.down=(id,name,x=150,y=730)=>{const node=g.button(name);point('pointerdown',id,node,x,y,[g.document,layer()])};
  g.move=(id,x,y)=>point('pointermove',id,layer(),x,y,[g.sandbox]);
  g.up=(id,x=0,y=0)=>point('pointerup',id,layer(),x,y,[g.document,g.sandbox]);
  g.cancel=id=>point('pointercancel',id,layer(),0,0,[g.sandbox]);
  g.tap=name=>{g.down(90,name);g.up(90);g.api.pollController()};
  g.key=(type,code)=>g.sandbox.dispatchEvent({type,code,repeat:false,target:g.document.body});
  return g;
}
const flying=options=>{const g=setup(options);g.api.start('story');g.api.pollController();return g};

test('a small push is slow flight, a full push is top speed, and speed never jumps between them',()=>{
  const pad=T.createPad(),speed=push=>{const s=pad.stick();return Math.hypot(s.x,s.y)*(s.calm?.45:1)};let last=0;
  pad.press(1,'stick',200,700,100);
  for(let push=0;push<=100;push++){pad.move(1,200+push,700);const now=speed();assert.ok(now>=last-1e-9&&now-last<.06,`push ${push}: ${last} to ${now}`);last=now}
  near(last,1);assert.equal(pad.frame().precision,false);pad.move(1,230,700);const f=pad.frame();assert.equal(f.precision,true);assert.ok(f.moveX>0&&f.moveX<1);near(f.moveY,0);
  pad.move(1,205,700);assert.equal(pad.frame().moveX,0,'a resting thumb does not drift');
});
test('the ring follows a long slide, so turning back answers at once',()=>{
  const pad=T.createPad();pad.press(1,'stick',200,700,50);pad.move(1,500,700);near(pad.frame().moveX,1);pad.move(1,400,700);near(pad.frame().moveX,-1);
  pad.move(1,400,200);near(pad.frame().moveY,-1,.01);
});
test('the ring stays on the screen, so there is always room to push left and down',()=>{
  const pad=T.createPad(),room={left:45,top:600,bottom:755};pad.press(1,'stick',300,700,50,room);pad.move(1,2,700);let f=pad.stick().finger;assert.ok(f.baseX>=45);near(pad.frame().moveX,-1);
  pad.move(1,120,799);f=pad.stick().finger;assert.ok(f.baseY<=755);assert.ok(pad.frame().moveY>.5);pad.move(1,120,300);assert.equal(pad.stick().finger.baseY,600);near(pad.frame().moveY,-1,.01);
  pad.release(1);pad.press(2,'stick',5,790,50,room);f=pad.stick().finger;assert.deepEqual([f.baseX,f.baseY],[45,755]);
});
test('fingers work together, one thumb steers, and a very quick tap still counts once',()=>{
  const pad=T.createPad();pad.press(1,'stick',200,700,50);pad.move(1,200,640);pad.press(2,'fire');let f=pad.frame();near(f.moveY,-1);assert.equal(f.fire,true);
  assert.equal(pad.press(3,'stick',300,700,50),false);pad.press(4,'force');pad.release(4);f=pad.frame();assert.equal(f.pressed.force,true);assert.equal(f.fire,true);assert.equal(pad.frame().pressed.force,false);
  pad.release(2);assert.equal(pad.frame().fire,false);pad.press(5,'fire');pad.release(5);assert.equal(pad.frame().fire,true);assert.equal(pad.frame().fire,false);near(pad.frame().moveY,-1);
});
test('a screen change drops every held button and waits for the thumb to move again',()=>{
  const pad=T.createPad();pad.press(1,'stick',200,700,50);pad.move(1,250,700);pad.press(2,'fire');pad.press(3,'delta');pad.clear();const f=pad.frame();assert.equal(f.fire,false);assert.equal(f.moveX,0);assert.equal(f.pressed.delta,false);
  pad.move(1,260,700);pad.move(1,310,700);near(pad.frame().moveX,1);
});
test('the frame has every field the controller sends, and never presses a menu by itself',()=>{
  const real=require('../gamepad.js').create({getGamepads:()=>[]}).poll(),mine=T.createPad().frame();
  for(const key of['connected','moveX','moveY','fire','precision','pressed','nav','rawButtons'])assert.ok(key in real&&key in mine,key);
  for(const key of Object.keys(real.pressed))assert.equal(typeof mine.pressed[key],'boolean',key);
  assert.equal(mine.pressed.confirm||mine.pressed.back||mine.pressed.menuPause,false);
});

test('a tablet starts with touch buttons, which show only during flight',()=>{
  const g=setup(),a=g.api;assert.equal(a.inputDevice,'touch');a.pollController();assert.equal(g.layer().hidden,true);assert.ok('touch' in g.document.documentElement.dataset);
  a.start('story');a.pollController();assert.equal(g.layer().hidden,false);assert.equal(g.document.documentElement.dataset.touchFlight,'run');
  assert.equal(g.button('force').hidden,true,'no pod, no pod button');assert.equal(g.button('mount').hidden,true);
  a.goMenu();a.pollController();assert.equal(g.layer().hidden,true);assert.equal(g.document.documentElement.dataset.touchFlight,undefined);
});
test('the thumb stick flies the real ship at the game\'s own speeds',()=>{
  const g=flying(),a=g.api;g.down(1,'stick',150,730);g.move(1,210,730);a.pollController();let x=a.player.x;a.update(.1);near(a.player.x-x,255*.1,1e-6);
  g.move(1,187,730);a.pollController();assert.equal(a.padFrame.precision,true);x=a.player.x;a.update(.1);assert.ok(a.player.x>x&&a.player.x-x<=255*.1*.45+1e-6);
  g.up(1);a.pollController();x=a.player.x;a.update(.1);near(a.player.x,x);
});
test('a small thumb movement is enough for full speed and for turning right round',()=>{
  const g=flying(),a=g.api,at=x=>{g.move(1,x,730);a.pollController();return a.padFrame.moveX};g.down(1,'stick',150,730);
  assert.ok(at(155)>0,'answers within 5 pixels');near(at(186),1);near(at(186-74),-1);
});
test('FIRE taps, charges and lets go through the real gun, while the other thumb steers',()=>{
  const g=flying(),a=g.api;g.down(1,'stick');g.move(1,150,660);g.down(2,'fire');a.pollController();const y=a.player.y,count=a.shots.length;a.update(.6);a.pollController();assert.ok(a.player.y<y);assert.ok(a.player.charge>.3);assert.equal(a.shots.length,count);
  g.up(2);a.pollController();assert.ok(a.shots.some(s=>s.charge>.3));assert.equal(a.player.charge,0);const after=a.shots.length;a.pollController();assert.equal(a.shots.length,after);
  a.update(1);g.tap('fire');a.update(1/60);a.pollController();assert.ok(a.shots.length>after,'a quick tap is a quick shot');
});
test('POD, FLIP and DELTA do what their keys do, once per tap',()=>{
  const g=flying(),a=g.api;a.collectCombatPickup({type:'crystal',color:'red'});a.player.pod.mode='docked';a.pollController();assert.equal(g.button('force').hidden,false);
  g.tap('force');assert.equal(a.player.pod.mode,'deployed');a.pollController();assert.equal(a.player.pod.mode,'deployed');assert.ok(g.button('force').classList.contains('out'));
  g.tap('mount');assert.equal(a.player.pod.returnSide,'rear');a.player.dose=100;a.pollController();assert.ok(g.button('delta').classList.contains('ready'));g.tap('delta');assert.equal(a.player.dose,0);assert.ok(a.player.deltaFlash>0);
});
test('sliding the firing thumb onto POD throws the pod and keeps the charge',()=>{
  const g=flying(),a=g.api;a.collectCombatPickup({type:'crystal',color:'red'});a.player.pod.mode='docked';a.pollController();g.button('force').cssRect={left:900,top:600,width:80,height:80};
  g.down(2,'fire',1180,720);a.pollController();a.update(.4);const charge=a.player.charge,count=a.shots.length;g.move(2,940,640);a.pollController();assert.equal(a.player.pod.mode,'deployed');assert.equal(a.shots.length,count);a.update(.2);assert.ok(a.player.charge>charge);
});
test('PAUSE pauses without a shot, and the held thumb cannot fire after the pause',()=>{
  const g=flying(),a=g.api;g.down(2,'fire');a.pollController();a.update(.5);const count=a.shots.length;g.tap('pause');assert.equal(a.state,'paused');assert.equal(a.shots.length,count);assert.equal(a.player.charge,0);a.pollController();assert.equal(g.layer().hidden,true);
  a.pause();a.pollController();assert.equal(a.state,'playing');a.update(.3);near(a.player.charge,0);g.up(2);a.pollController();assert.equal(a.shots.length,count);
});
test('a finger the tablet takes away drops its charge without a shot',()=>{
  const g=flying(),a=g.api;g.down(2,'fire');a.pollController();a.update(.5);const count=a.shots.length;g.cancel(2);a.pollController();assert.equal(a.shots.length,count);assert.equal(a.player.charge,0);
});
test('turning the tablet upright or leaving the game pauses it',()=>{
  const g=flying(),a=g.api;g.sandbox.innerWidth=800;g.sandbox.innerHeight=1280;a.pollController();assert.equal(a.state,'paused');
  const h=flying();h.sandbox.dispatchEvent({type:'blur'});assert.equal(h.api.state,'paused');
});
test('a key brings the keyboard back, a touch brings the buttons back, and a controller in use wins',()=>{
  const pad={index:0,id:'Pad',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))},g=flying({pads:[pad]}),a=g.api;
  g.key('keydown','KeyD');assert.equal(a.inputDevice,'keyboard');assert.equal(g.layer().hidden,true);assert.equal(g.document.documentElement.dataset.touch,undefined);let x=a.player.x;a.update(.1);near(a.player.x-x,25.5);g.key('keyup','KeyD');
  g.document.dispatchEvent({type:'pointerdown',pointerType:'touch',pointerId:7,target:g.document.body});a.pollController();assert.equal(a.inputDevice,'touch');assert.equal(g.layer().hidden,false);
  pad.axes=[1,0,0,0];a.pollController();assert.equal(a.inputDevice,'controller');near(a.padFrame.moveX,1);
});

test('on a computer the game flies exactly as it does without the touch file',()=>{
  const fly=script=>{
    const g=setup({tablet:false,script}),a=g.api,log=[];a.start('story');a.pollController();const note=()=>log.push([a.player.x,a.player.y,a.player.charge,a.shots.length,a.state,a.inputDevice,JSON.stringify(a.padFrame)]);
    for(const[type,code,time]of[['keydown','KeyD',.2],['keydown','ShiftLeft',.2],['keyup','ShiftLeft',.1],['keydown','KeyZ',.8],['keyup','KeyZ',.1],['keyup','KeyD',.1],['keydown','ArrowUp',.3],['keyup','ArrowUp',.1],['keydown','Escape',.1],['keyup','Escape',0]]){g.key(type,code);a.pollController();a.update(time);note()}
    return{log,g};
  };
  const plain=fly(false),withTouch=fly(true);assert.deepEqual(withTouch.log,plain.log);assert.equal(withTouch.g.layer(),undefined,'no buttons are made');assert.equal(withTouch.g.document.documentElement.dataset.touch,undefined);
});
test('a computer keeps full picture quality, and only a finger-first screen counts as a tablet',()=>{
  assert.equal(T.renderLimit,2);const screen=(matches,points)=>({matchMedia:()=>({matches}),navigator:{maxTouchPoints:points}});
  assert.equal(T.startDevice('keyboard',screen(false,10)),'keyboard','a laptop with a touch screen');assert.equal(T.startDevice('keyboard',screen(true,0)),'keyboard');assert.equal(T.startDevice('keyboard',screen(true,5)),'touch');
  assert.equal(T.startDevice('controller',{...screen(true,5),STARFIGHTER_TRAINING_SANDBOX:true,location:{search:'?device=controller'}}),'controller');assert.equal(T.startDevice('keyboard',{...screen(false,5),STARFIGHTER_TRAINING_SANDBOX:true,location:{search:'?device=touch'}}),'touch');
});
test('only a tablet draws lighter: fewer pixels and no soft glows, while a computer keeps them all',()=>{
  for(const[options,limit,kept]of[[{},1.25,false],[{tablet:false},2,true]]){
    const g=setup(options),pen=g.document.querySelector('#game').getContext('2d');assert.equal(g.sandbox.StarfighterTouch.renderLimit,limit);pen.shadowBlur=12;assert.equal(pen.shadowBlur,kept?12:0);
  }
  const css=read('touch-controls.css'),only=css.slice(css.indexOf('@media (pointer:coarse) and (hover:none){'));assert.equal(css.match(/filter:none/g).length,1);assert.match(only,/#game-shell::after\{display:none\}[\s\S]*#game\{filter:none\}/);
});
test('practice names the touch buttons and no keys, and the keyboard keeps its own words',()=>{
  const box={};vm.runInNewContext(read('training.js').replace('window.StarfighterTraining=Object.freeze({','window.StarfighterTraining=Object.freeze({LESSONS,FIRST_FLIGHT,'),{window:box});
  const {LESSONS:lessons,FIRST_FLIGHT:first}=box.StarfighterTraining;assert.ok(lessons.length>5&&first.length>2,'lessons were read');const keys=/\b(press [A-Z]\b|shift|space|wasd|arrow|mouse|click|enter|keyboard)/i;
  for(const lesson of lessons){const t=T.lesson(lesson);assert.doesNotMatch([t.copy,t.tip,...(t.keys||[]),...(t.goals||[]),...t.inputs.map(i=>i.binding)].join(' | '),keys,lesson.id);assert.equal(t.id,lesson.id)}
  for(const cue of first){const said=[cue.copy,cue.tip,cue.title].join(' | ').replace(/\{(\w+)\}/g,(all,action)=>T.label(action));assert.doesNotMatch(said,/\{|\b(press [A-Z]\b|shift|space|wasd|mouse|keyboard)/i,cue.id)}
  const g=setup();assert.equal(g.api.inputLabel('fire'),'FIRE');assert.equal(g.api.inputLabel('force'),'POD');const k=setup({tablet:false});assert.equal(k.api.inputLabel('fire'),setup({tablet:false,script:false}).api.inputLabel('fire'));
  assert.match(read('assets/story/theater.js'),/device==='touch'\?'THUMB STICK/);
});
test('the page, the practice page and the Windows build all carry the touch files',()=>{
  for(const name of['index.html','flight-school.html']){const html=read(name);assert.match(html,/href="touch-controls\.css\?v=\d+"/,name);const at=html.indexOf('src="touch-controls.js?v=');assert.ok(at>0&&at<html.indexOf('src="game.js?v='),name)}
  const build=read('tools/build-windows-playtest.py');for(const name of['touch-controls.js','touch-controls.css'])assert.ok(build.includes(`'${name}'`),name);
});
test('every touch style waits for a touch screen, apart from the one that stops page scrolling',()=>{
  const css=read('touch-controls.css').replace(/\/\*[\s\S]*?\*\//g,'').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'').replace(/@media[^{]+\{/g,'');
  for(const[,selector]of css.matchAll(/([^{}]+)\{[^{}]*\}/g)){const s=selector.trim();if(s!=='html')assert.match(s,/^(html\[data-touch|\.touch-)/,s)}
  assert.match(css,/html\{touch-action:none;overscroll-behavior:none/);
});
console.log(`${results.filter(Boolean).length}/${results.length} touch checks passed`);if(results.includes(false))process.exitCode=1;
