#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {create}=require('../flight-recorder.js');
let passed=0;
function test(label,work){
  work();passed++;console.log('PASS '+label);
}
function setup({badSurface=false,badView=false}={}){
  const events=[],surfaces=[],source={},nodes={};
  for(const id of ['view','play','position','legend','stamp','panel']){
    nodes[id]={setAttribute(key,value){this[key]=value},style:{setProperty(){}}};
  }
  const context={
    setTransform(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},setLineDash(){},
    drawImage(){events.length=0},
    arc(x,y,r){events.push(['circle',x,y,r])},
    translate(x,y){events.push(['pilot',x,y])}
  };
  Object.assign(nodes.view,{width:960,height:540,getContext(){
    if(badView)throw Error('unavailable output context');
    return context;
  }});
  const document={
    getElementById(id){return id==='loss-recording'?nodes.panel:nodes[id.replace('recorder-','')]},
    createElement(tag){
      assert.equal(tag,'canvas');
      const surface={getContext:()=>badSurface?null:{drawImage(image,x,y,w,h){
        assert.equal(image,source);assert.deepEqual([x,y,w,h],[0,0,surface.width,surface.height]);
      }}};
      surfaces.push(surface);return surface;
    }
  };
  const recorder=create({document,canvas:source,width:960,height:540});
  const pilot=Object.freeze({x:128,y:240});
  const seek=position=>{nodes.position.value=String(position);nodes.position.oninput()};
  return {recorder,surfaces,events,pilot,seek,...nodes};
}
function record(f){
  const decoy={x:128,y:240},shot={x:900,y:70};
  for(let i=0;i<=600;i++){
    shot.x=730-i;shot.y=540-i*.5;
    if(i===600)f.recorder.finish(shot);
    f.recorder.sample(i/60,f.pilot,[decoy,shot],2,-3,i===600);
    assert.equal(shot.x,730-i);
  }
  shot.x=0;shot.y=0;
}
test('ten seconds of flight reuse 24 small frames and one sharp impact frame for the last two seconds',()=>{
  const f=setup();record(f);
  assert.equal(f.surfaces.length,25);assert.equal(f.position.max,'24');
  assert.equal(f.surfaces.filter(s=>s.width===480&&s.height===270).length,24);
  assert.equal(f.surfaces.filter(s=>s.width===960&&s.height===540).length,1);
  assert.equal(f.panel.hidden,false);assert.equal(f.recorder.frozen,true);
  assert.equal(f.stamp.textContent,'IMPACT');assert.equal(f.play.textContent,'REPLAY');
  f.seek(0);assert.equal(f.stamp.textContent,'−2.00 s');
  f.recorder.reset();record(f);assert.equal(f.surfaces.length,25);
});
test('the fatal round keeps its identity and camera offsets through a crossing',()=>{
  const f=setup();record(f);
  assert.match(f.legend.textContent,/FINAL SHOT/);
  assert.deepEqual(f.events.slice(0,2),[['circle',132,237,12],['pilot',130,237]]);
  f.seek(12);assert.deepEqual(f.events,[['circle',192,267,12],['pilot',130,237]]);
  f.recorder.sample(11,f.pilot,[],0,0,true);assert.equal(f.position.value,'12');
});
test('half speed, pause, scrub, resume and stop at impact are local to the report',()=>{
  const f=setup();record(f);f.play.onclick();
  assert.equal(f.play.textContent,'PAUSE');assert.equal(f.position.value,'0');
  for(let i=0;i<20;i++)f.recorder.tick(.1);
  assert.equal(f.position.value,'12');assert.equal(f.stamp.textContent,'−1.00 s');
  f.recorder.pause();f.recorder.tick(.1);assert.equal(f.play.textContent,'PLAY');
  f.play.onclick();f.seek(4);f.recorder.tick(.1);assert.equal(f.position.value,'4');
  assert.match(f.position['aria-valuetext'],/before impact/);
  f.play.onclick();for(let i=0;i<40;i++)f.recorder.tick(.1);
  assert.equal(f.stamp.textContent,'IMPACT');assert.equal(f.play.textContent,'REPLAY');
});
test('reset clears shot history and a hazard never acquires a bullet trace',()=>{
  const f=setup();record(f);f.play.onclick();f.recorder.reset();f.recorder.tick(.1);
  assert.equal(f.recorder.frozen,false);assert.equal(f.panel.hidden,true);
  f.recorder.sample(.1,f.pilot,[],0,0);f.recorder.finish();
  f.recorder.sample(.2,f.pilot,[{x:55,y:85}],0,0,true);
  assert.equal(f.position.max,'1');assert.match(f.legend.textContent,/YOUR SHIP/);
  assert.deepEqual(f.events,[['pilot',128,240],['circle',0,0,3.5]]);
});
test('a clock rewind or long gap starts a new clip even before the next sample deadline',()=>{
  for(const time of [0,9]){
    const f=setup();f.recorder.sample(3,f.pilot,[],0,0);
    f.recorder.sample(time,f.pilot,[],0,0,true);
    assert.equal(f.position.max,'0');assert.equal(f.play.disabled,true);assert.equal(f.position.disabled,true);
    assert.equal(f.stamp.textContent,'IMPACT');
  }
});
test('unsupported canvas contexts disable only the recorder',()=>{
  assert.equal(setup({badView:true}).recorder,null);
  const f=setup({badSurface:true});
  for(let i=0;i<100;i++)f.recorder.sample(i/60,f.pilot,[],0,0,i===99);
  assert.equal(f.surfaces.length,1);assert.equal(f.panel.hidden,true);assert.equal(f.recorder.frozen,true);
});
console.log(passed+' flight recorder checks passed.');
