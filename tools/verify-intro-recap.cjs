const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const{createHarness}=require('./verify-training.cjs');let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name)}
test('radio guidance explains weapons and DOSE alongside each encounter',()=>{
  const h=createHarness(),notes={};h.api.start({course:'intro',continueStory:true});
  for(let i=0;i<180&&h.api.active;i++){
    notes[h.api.lessonId]=h.root.querySelector('.first-flight-copy').textContent;
    assert.equal(h.root.querySelector('.sf-training-panel'),null);
    h.api.tick(1);
  }
  for(const [cue,words] of Object.entries({
    fire:['cannon','release'],force:['red','Force Pod'],mount:['pink','DOSE','amber'],
    rear:['rear','forward'],blue:['bounce'],yellow:['bend'],missiles:['homing'],
    guards:['Bit','shield'],arc:['diagonal'],dose:['Delta Weapon','gear crate','Kills','Force blocks','core hits','surplus'],
    delta:['100%','hostile shots','ordinary enemies','bosses'],cores:['four quick shots','bright core'],hangar:['Garage','weapon guide']
  })){
    for(const word of words)assert.ok(notes[cue].includes(word),cue+' explains '+word);
  }
  assert.equal(h.calls.finishes.length,1);assert.equal(h.calls.finishes[0].completed,true);
});
test('firing Delta hands the radio directly to the armored target',()=>{
  const h=createHarness();h.api.start({course:'intro'});
  while(h.api.lessonId!=='delta')h.api.tick(1);
  h.api.note('delta');h.api.refreshInputHints();h.api.tick(1/120);
  assert.equal(h.api.lessonId,'cores');assert.match(h.root.textContent,/bright core/);
  h.api.close();assert.equal(h.calls.finishes.length,0);
});
test('the weapon guide opens the five Story gun traits as a single group',()=>{
  const guide=require('../field-guide.js');
  assert.deepEqual(guide.searchEntries({category:'gear',query:'Weapon intrinsics'}).map(item=>item.title),
    ['Arc Splitter','Siege Coil','Core Borer','Null Lance','Pod Synchronizer']);
});
test('advanced practice describes current rolls, set thresholds and exit banking',()=>{const h=createHarness();h.api.start();h.select('salvage');assert.match(h.root.textContent,/random stat rolls/);assert.match(h.root.textContent,/menu exit, restart and normal page close/);h.select('synergy');assert.match(h.root.textContent,/two or four matching alignments/);assert.match(h.root.textContent,/four pieces keep the two-piece/)});
fs.writeFileSync('artifacts/intro-recap-v159.json',JSON.stringify({passed,failed:0,sourceSha256:crypto.createHash('sha256').update(fs.readFileSync('training.js')).digest('hex'),limits:'Controller lifecycle and current-copy contracts; native simulator, input and parent save isolation are covered separately.'},null,2));console.log(passed+' intro recap checks passed, 0 failed');
