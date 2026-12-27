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
function page(sandbox,{tablet=true,script=true,before=null}={}){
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
  before?.(sandbox);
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
  pad.move(1,202,700);assert.equal(pad.frame().moveX,0,'a resting thumb does not drift');
});
test('the ring follows a long slide, so turning back answers at once',()=>{
  const pad=T.createPad();pad.press(1,'stick',200,700,50);pad.move(1,500,700);near(pad.frame().moveX,1);pad.move(1,400,700);near(pad.frame().moveX,-1);
  pad.move(1,400,200);near(pad.frame().moveY,-1,.01);
});
test('screen edges change only the visual ring, never steering on touchdown',()=>{
  const pad=T.createPad(),room={left:45,top:600,bottom:755};
  pad.press(1,'stick',5,790,50,room,0);
  const f=pad.stick().finger;assert.deepEqual([f.showX,f.showY],[45,755]);assert.deepEqual([f.baseX,f.baseY],[5,790]);
  near(pad.frame(20).moveX,0);near(pad.frame(20).moveY,0);
  pad.move(1,55,790,100);near(pad.frame(110).moveX,1);
  pad.move(1,5,790,120);near(pad.frame(130).moveX,0);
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
  g.move(1,175,730);a.pollController();assert.equal(a.padFrame.precision,true);x=a.player.x;a.update(.1);assert.ok(a.player.x>x&&a.player.x-x<=255*.1*.45+1e-6);
  g.up(1);a.pollController();x=a.player.x;a.update(.1);near(a.player.x,x);
});
test('full travel still dodges, while small corrections move gently',()=>{
  const g=flying(),a=g.api,at=x=>{g.move(1,x,730);a.pollController();return a.padFrame.moveX*(a.padFrame.precision?.45:1)};g.down(1,'stick',150,730);
  const small=at(155);assert.ok(small>.05&&small<.11,'5px correction is immediate but controlled');near(at(201),1);near(at(99),-1);
});
test('fast and slow moves to the same point have identical output without coasting',()=>{
  const R=51,trace=(step,dt)=>{const p=T.createPad();let t=0;p.press(1,'stick',300,700,R,{},t);for(let x=0;x<30;x+=step)p.move(1,300+x,700,t+=dt);p.move(1,330,700,t+=dt);const v=p.frame(t+1);const later=p.frame(t+100);near(v.moveX,later.moveX);return v.moveX*(v.precision?.45:1)};
  near(trace(1,100),trace(10,5));
  const p=T.createPad();p.press(1,'stick',300,700,R,{},0);p.move(1,351,700,5);p.move(1,300,700,10);near(p.frame(11).moveX,0);near(p.frame(32).moveX,0);p.release(1);near(p.frame().moveX,0);
});
test('precision response is monotonic and continuously crosses focus threshold',()=>{
  const R=51,p=T.createPad('fine');p.press(1,'stick',300,700,R);let last=0;
  for(let i=0;i<=510;i++){p.move(1,300+i/10,700);const f=p.frame();const v=f.moveX*(f.precision?.45:1);assert.ok(v>=last-1e-8&&v-last<.01);last=v}near(last,1);
  p.move(1,305,700);const five=p.frame();assert.ok(five.moveX*.45<.03);
  p.move(1,310,700);const ten=p.frame();assert.ok(ten.moveX*.45<.09);
});
test('all three steering profiles give increasing gain, no prediction, and smooth full travel',()=>{
  const output=(mode,px)=>{const p=T.createPad(mode);p.press(1,'stick',300,700,60*p.profile.reach,{},0);p.move(1,300+px,700,10);const f=p.frame(11);return f.moveX*(f.precision?.45:1)};
  const fine=output('fine',10),balanced=output('balanced',10),fast=output('responsive',10);
  assert.ok(fine<.09&&balanced>.16&&balanced<.20&&fast>.25&&fast<.35,[fine,balanced,fast]);
  for(const mode of ['fine','balanced','responsive']){
    const p=T.createPad(mode),r=60*p.profile.reach;let prev=0;p.press(1,'stick',300,700,r,{},0);
    for(let x=0;x<=r;x+=.05){p.move(1,300+x,700,10+x);const f=p.frame();const v=f.moveX*(f.precision?.45:1);assert.ok(v>=prev-1e-8&&v-prev<.01);prev=v}
    p.move(1,300+r,700,100);near(p.frame().moveX,1);
    p.move(1,300,700,110);p.move(1,300+r,700,109);near(p.frame().moveX,0);
  }
  const p=T.createPad();assert.equal(p.profile,T.STEERING.balanced);p.setProfile('fine');assert.equal(p.profile,T.STEERING.fine);p.setProfile('invalid');assert.equal(p.profile,T.STEERING.balanced);
});
test('a small pullback slows the ship without requiring a new touch or a delayed stop',()=>{
  const p=T.createPad(),r=59.5*p.profile.reach;
  p.press(1,'stick',0,0,r);p.move(1,r,0);near(p.frame().moveX,1);
  p.move(1,r-5,0);const v=p.frame().moveX;
  assert.ok(v>.77&&v<.84);near(p.frame(10000).moveX,v);
  p.release(1);near(p.frame().moveX,0)
});
test('centering tolerates thumb jitter, even after dragging the base or holding fire',()=>{
  for(const key of ['fine','balanced','responsive'])for(const half of [36,60,66]){
    const p=T.createPad(key),r=half*p.profile.reach;
    p.press(1,'stick',100,100,r);p.press(2,'fire');p.move(1,100+r+12,100);
    near(p.frame().moveX,1);
    for(const [x,y] of [[2.4,0],[-1.5,1.9],[0,-2.45],[1,0],[0,0]]){
      p.move(1,112+x,100+y);const state=p.frame();near(state.moveX,0);near(state.moveY,0);assert.ok(state.fire);
    }
    p.move(1,109,100);assert.ok(p.frame().moveX<0);
    p.move(1,112-r,100);near(p.frame().moveX,-1);
    p.release(1);near(p.frame().moveX,0);
  }
});
test('returning to center stops the actual ship on the next poll and leaves it still',()=>{
  const g=flying(),a=g.api;g.down(1,'stick',150,730);g.move(1,187,730);
  a.pollController();a.update(1/60);const x=a.player.x,y=a.player.y;
  for(let i=0;i<60;i++){
    g.move(1,150+2*Math.sin(i),730+2*Math.cos(i));a.pollController();a.update(1/60);
    near(a.player.x,x);near(a.player.y,y)
  }
  g.move(1,145,730);a.pollController();a.update(1/60);assert.ok(a.player.x<x);
  const stopped=a.player.x;g.up(1);a.pollController();a.update(1/60);near(a.player.x,stopped)
});
test('the tablet setting persists and changes real ship response',()=>{
  const g=flying(),a=g.api,select=g.document.querySelector('#touch-steering');
  const speed=()=>{g.down(1,'stick',150,730);g.move(1,160,730);a.pollController();const f=a.padFrame;g.up(1);return f.moveX*(f.precision?.45:1)};
  const normal=speed();select.value='responsive';select.dispatchEvent({type:'change',target:select});const fast=speed();
  assert.ok(fast>normal*1.3);assert.equal(g.sandbox.localStorage.getItem('starfighter-touch-steering-v1'),'responsive');
  select.value='fine';select.dispatchEvent({type:'change',target:select});assert.ok(speed()<normal*.6);
});
test('on a tablet a broken boss part leaves a moment later, and hits, damage and rewards are the same as on a computer',()=>{
  const fight=(tablet,start)=>{
    const g=setup({tablet}),a=g.api;a[start](0);if(!a.boss&&!a.miniBoss)a.makeBoss();const e=a.boss||a.miniBoss;for(let i=0;i<420;i++)a.update(1/120);a.draw();
    const node=a.activeWeakNodes(e).find(n=>!n.destroyed),before=e.hp;a.damageWeakNode(e,node,node.hp+1);const hit=[node.destroyed,+(before-e.hp).toFixed(6),a.player.dose];
    let pictures=0;while(!node.nativeDetached&&pictures<90){a.draw();pictures++}return{hit,pictures,off:!!node.nativeDetached}};
  const computer=fight(false,'startMiniBossLab'),tablet=fight(true,'startMiniBossLab');
  assert.deepEqual(tablet.hit,computer.hit);assert.equal(tablet.off,computer.off,'the part comes off on both');assert.ok(tablet.pictures<=60,'within '+tablet.pictures+' pictures');
  const source=read('destruction.js');assert.match(source,/light\(\)\?canvas\.getContext\('2d',\{willReadFrequently:true\}\):canvas\.getContext\('2d'\)/,'a computer keeps its own canvases');
});
test('a boss or mini boss never changes the size of the picture on a tablet',()=>{
  const css=read('touch-controls.css'),width=query=>{const at=css.indexOf(query);assert.ok(at>=0,query);return css.slice(at,css.indexOf('}',at))};
  const plain=width('html[data-touch-flight="run"] #game-shell{'),boss=width('html[data-touch-flight="run"] #game-shell[data-encounter-strip]{');
  assert.match(plain,/width:min\(100vw,calc\(\(100dvh - var\(--touch-dock\)\) \* 16 \/ 9\)\)/);
  assert.match(boss,/--flight-width:min\(100vw,calc\(\(100dvh - var\(--touch-dock\) - var\(--radio-height,0px\)\) \* 16 \/ 9\)\)/,'only the radio of the first lesson may take room');
});
test('the ship moves evenly on a 90 Hz tablet, and a computer keeps its own steps',()=>{
  const moves=tablet=>{
    const g=setup({tablet}),a=g.api;let next=null;g.sandbox.requestAnimationFrame=fn=>{next=fn;return 1};a.start('story');
    const seen=[];let n=5000;const run=()=>{const fn=next;next=null;fn(n);n+=1000/90};a.loop(n);n+=1000/90;for(let i=0;i<4;i++)run();
    if(tablet){g.down(1,'stick',150,730);g.move(1,210,730)}else g.key('keydown','KeyD');run();a.player.x=120;let x=a.player.x;for(let i=0;i<24;i++){run();seen.push(a.player.x-x);x=a.player.x}
    return seen};
  const tablet=moves(true),computer=moves(false);for(const step of tablet)near(step,255/90,1e-6);
  for(const step of computer)assert.ok([1,2].some(k=>Math.abs(step-k*255/120)<1e-6),'computer step '+step);near(computer.reduce((x,y)=>x+y),tablet.reduce((x,y)=>x+y),3);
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
  const samsung={navigator:{maxTouchPoints:10,userAgent:'Mozilla/5.0 (Linux; Android 10; K)'},matchMedia:query=>({matches:!/hover: none/.test(query)})};
  assert.equal(T.primary(samsung),true,'a Samsung tablet that claims to have a mouse');assert.equal(T.primary({...samsung,matchMedia:()=>({matches:false})}),true,'an Android tablet with a mouse plugged in');
  assert.equal(T.primary({navigator:{maxTouchPoints:10,userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'},matchMedia:()=>({matches:false})}),false,'a Windows laptop with a touch screen');
  assert.equal(T.startDevice('keyboard',screen(false,10)),'keyboard','a laptop with a touch screen');assert.equal(T.startDevice('keyboard',screen(true,0)),'keyboard');assert.equal(T.startDevice('keyboard',screen(true,5)),'touch');
  assert.equal(T.startDevice('controller',{...screen(true,5),STARFIGHTER_TRAINING_SANDBOX:true,location:{search:'?device=controller'}}),'controller');assert.equal(T.startDevice('keyboard',{...screen(false,5),STARFIGHTER_TRAINING_SANDBOX:true,location:{search:'?device=touch'}}),'touch');
});
test('an iPad is never put in full screen, because pulling the stick down would close it and pause the game',()=>{
  const mac={userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15',platform:'MacIntel'},asks=nav=>{
    let asked=0;const g=setup({before:sandbox=>{
      Object.assign(sandbox.navigator,nav);sandbox.document.documentElement.requestFullscreen=()=>{asked++;return Promise.resolve()};
    }});
    const press={closest:q=>q.includes('canvas')?press:null};g.document.dispatchEvent({type:'pointerup',pointerType:'touch',pointerId:3,target:press});return{asked,hidden:!!g.document.querySelector('#fullscreen-btn').hidden};
  };
  assert.deepEqual(asks(mac),{asked:0,hidden:true},'an iPad');assert.deepEqual(asks({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)',platform:'iPhone'}),{asked:0,hidden:true},'an iPhone');
  assert.deepEqual(asks({userAgent:'Mozilla/5.0 (Linux; Android 10; K)',platform:'Linux armv81'}),{asked:1,hidden:false},'an Android tablet still fills the screen');
  assert.equal(T.pullCloses({navigator:{...mac,maxTouchPoints:0}}),false,'a real Mac');assert.equal(T.pullCloses({navigator:{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',platform:'Win32',maxTouchPoints:10}}),false,'a Windows laptop with a touch screen');
});
test('only a tablet draws lighter: fewer pixels and no soft glows, while a computer keeps them all',()=>{
  for(const[options,limit,kept]of[[{},1.25,false],[{tablet:false},2,true]]){
    const g=setup(options),pen=g.document.querySelector('#game').getContext('2d');assert.equal(g.sandbox.StarfighterTouch.renderLimit,limit);pen.shadowBlur=12;assert.equal(pen.shadowBlur,kept?12:0);
  }
  const game=read('game.js');for(const shortcut of['if(touchAPI?.light&&night.length){','if(!touchAPI?.light||nativeSpritePartCapture)return null;','const light=touchAPI?.light;if(light)mix='])assert.equal(game.split(shortcut).length,2,'only a tablet takes the shortcut: '+shortcut);
  const calls=[],source=touchSource.match(/function plain\(canvas\)\{[\s\S]*?\n    \}/)[0],pen={filter:'none',drawImage:(...a)=>calls.push(['draw',...a]),save:()=>calls.push(['save']),restore:()=>calls.push(['restore']),clip:f=>calls.push(['clip',...f.box])};
  vm.runInNewContext(source+';plain(canvas)',{canvas:{getContext:()=>pen},win:{Path2D:class{rect(...box){this.box=box}}}});
  pen.drawImage('ship',1,2,30,20);assert.deepEqual(calls.splice(0),[['draw','ship',1,2,30,20]],'a plain picture is drawn as before');
  pen.filter='brightness(1.3)';pen.drawImage('ship',0,0,64,64,-15,-10,30,20);assert.equal(JSON.stringify(calls.splice(0)),JSON.stringify([['save'],['clip',-17,-12,34,24],['draw','ship',0,0,64,64,-15,-10,30,20],['restore']]),'an effect stays inside its ship');
  const css=read('touch-controls.css'),only=css.slice(css.indexOf('html[data-touch-tablet][data-touch-flight]'));assert.doesNotMatch(css.replace(/:hover/g,''),/hover:/,'no style may ask whether there is a mouse');assert.equal(css.match(/filter:none/g).length,1);assert.match(only,/#game-shell::after\{display:none\}[\s\S]*#game\{filter:none\}/);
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

/* Full screen on an iPad: the Home Screen copy starts empty, so its address brings the progress along. */
/* The screen stays on by itself. A pretend browser counts what is asked of it. */
function screen({locks=true,stream=true,refuse=false}={}){
  const b={time:0,hidden:false,held:0,asked:0,films:[],drawn:0};
  b.win={performance:{now:()=>b.time},navigator:locks?{wakeLock:{async request(kind){assert.equal(kind,'screen');b.asked++;if(refuse)throw new Error('no');b.held++;let gone=null,done=false;return{addEventListener:(_,fn)=>{gone=fn},async release(){if(done)return;done=true;b.held--;gone?.()},lose(){this.release()}}}}}:{},
    document:{get hidden(){return b.hidden},createElement(tag){
      if(tag==='canvas')return{getContext:()=>({fillRect(){b.drawn++}}),...(stream?{captureStream:()=>'live'}:{})};
      const film={paused:true,async play(){this.paused=false;b.held++},pause(){this.paused=true;b.held--}};b.films.push(film);return film}}};
  b.awake=T.createAwake(b.win);
  b.run=async(seconds,busy)=>{for(let i=0;i<seconds;i++){b.time+=1000;b.awake.tick(()=>busy);await null;await null;await null}};return b;
}
const later=async(name,fn)=>{try{await fn();results.push(true);console.log('PASS '+name)}catch(error){results.push(false);console.error('FAIL '+name+'\n'+error.stack)}};
function browser(saves={},{home=false,hash=''}={}){
  const map=new Map(Object.entries(saves));let reloads=0;
  return{map,get reloads(){return reloads},Response,Blob,CompressionStream,DecompressionStream,TextDecoder,btoa,atob,navigator:{standalone:home},matchMedia:()=>({matches:false}),location:{hash,reload(){reloads++}},
    localStorage:{get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))}};
}
(async()=>{
  const pilot=JSON.stringify({name:'NÉPHEW ★',missions:[1,2,3],gear:'x'.repeat(20000)}),saves={starfighterProfileSlot1:pilot,starfighterActiveProfile:'0',starfighterMusicVolume:'0.3',lastSignalBest:'4200',starfighterDiagnosticsSessions:'[]',starfighterSpotify:'secret',other:'no'};
  for(const locks of[true,false])await later(`the screen stays on through a long flight or story scene ${locks?'where the browser can be asked':'on the plain private link'}`,async()=>{
    const b=screen({locks});await b.run(3600,true);assert.equal(b.held,1,'on for a whole hour without a touch');assert.equal(b.awake.on,true);
    if(!locks){assert.equal(b.films.length,1);assert.equal(b.films[0].muted,true);assert.equal(b.films[0].srcObject,'live');assert.ok(b.drawn>3000,'the picture stays live')}else assert.equal(b.asked,1);
    await b.run(290,false);assert.equal(b.held,1,'a short pause or a menu');await b.run(20,false);assert.equal(b.held,0,'left alone for five minutes');assert.equal(b.awake.on,false);
    b.awake.touched();await b.run(2,false);assert.equal(b.held,1,'a touch brings it back');b.hidden=true;await b.run(2,true);assert.equal(b.held,0,'another app is in front');b.hidden=false;await b.run(2,true);assert.equal(b.held,1);
  });
  await later('a live picture that is slow to start still gets going',async()=>{
    const b=screen({locks:false}),make=b.win.document.createElement;b.win.document.createElement=tag=>{const node=make(tag);if(tag==='video')node.play=function(){this.paused=false;b.held++;return new Promise(done=>{const look=()=>b.drawn>=4?done():setImmediate(look);look()})};return node};
    await b.run(3,true);assert.ok(b.drawn>=3,'a new picture every second while it starts');await b.run(5,true);assert.equal(b.awake.on,true);assert.equal(b.held,1);
  });
  await later('a browser that refuses to stay on is asked now and then, and one without either way is left alone',async()=>{
    const b=screen({refuse:true});await b.run(60,true);assert.ok(b.asked>=5&&b.asked<=7,String(b.asked));assert.equal(b.awake.on,false);
    const old=screen({locks:false,stream:false});await old.run(30,true);assert.equal(old.awake.on,false);assert.equal(old.films.length,0);
  });
  await later('the real game keeps the screen on in flight, and with a controller or keys too',async()=>{
    for(const tablet of[true,false]){let asked=0;const g=setup({tablet,before:s=>{let t=0;s.performance.now=()=>t+=400;s.navigator.wakeLock={async request(){asked++;return{addEventListener(){},async release(){}}}}}});g.api.start('story');for(let i=0;i<9;i++){g.api.pollController();await null;await null}assert.equal(asked,1,tablet?'tablet':'computer');assert.equal(g.api.touchUI.awake,true)}
  });
  await later('the Home Screen copy gets the whole pilot once, and nothing that is not progress',async()=>{
    const hash=await T.packProgress(browser(saves));assert.match(hash,/^#move=[a-z0-9]+\.[\w-]+$/);assert.ok(hash.length<2000,'a long save packs small');
    const home=browser({},{home:true,hash});assert.equal(await T.moveIn(home),true);assert.equal(home.reloads,1);assert.equal(home.map.get('starfighterProfileSlot1'),pilot);
    assert.deepEqual([...home.map.keys()].sort(),['lastSignalBest','starfighterActiveProfile','starfighterMovedIn','starfighterMusicVolume','starfighterProfileSlot1']);
    home.map.delete('starfighterProfileSlot1');assert.equal(await T.moveIn(home),false,'deleting the pilot later does not bring the old one back');assert.equal(home.reloads,1);
  });
  await later('progress never moves over a save, into Safari itself, or from a broken address',async()=>{
    const hash=await T.packProgress(browser(saves)),kept=browser({starfighterProfileSlot2:'mine'},{home:true,hash});assert.equal(await T.moveIn(kept),false);assert.deepEqual([...kept.map],[['starfighterProfileSlot2','mine']]);
    const safari=browser({},{hash});assert.equal(await T.moveIn(safari),false);assert.equal(safari.map.size,0);
    for(const bad of['','#move=','#move=a.!!','#move=abc.AAAA',hash.slice(0,-9)]){const b=browser({},{home:true,hash:bad});assert.equal(await T.moveIn(b),false,bad.slice(0,20));assert.equal(b.map.size,0);assert.equal(b.reloads,0)}
    assert.equal(await T.packProgress(browser({other:'x'})),'','nothing to carry');
  });
  console.log(`${results.filter(Boolean).length}/${results.length} touch checks passed`);if(results.includes(false))process.exitCode=1;
})();
