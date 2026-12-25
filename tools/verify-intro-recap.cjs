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
    guards:['Bit','shield'],arc:['one up and one down','missiles'],dose:['Delta Weapon','crate','Kills','Force blocks','core hits','surplus'],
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
test('the encyclopedia lists the five guns as a single group',()=>{
  const guide=require('../field-guide.js');
  assert.deepEqual(guide.entries.filter(item=>item.section==='Guns').map(item=>item.title),
    ['Peregrine Cannon','Lash Cannon','Prism Beam','Spore Cannon','Black-Hole Cannon']);
});
test('advanced practice describes the crate, its color and the three places on the ship',()=>{const h=createHarness();h.api.start();h.select('salvage');assert.match(h.root.textContent,/a gun, a pod or a hull inside/);assert.match(h.root.textContent,/color says how many extras/);h.select('synergy');assert.match(h.root.textContent,/one gun, one pod and one hull/);assert.doesNotMatch(h.root.textContent,/alignment|set bonus|Siege Coil/)});
fs.writeFileSync('artifacts/intro-recap-v159.json',JSON.stringify({passed,failed:0,sourceSha256:crypto.createHash('sha256').update(fs.readFileSync('training.js')).digest('hex'),limits:'Controller lifecycle and current-copy contracts; native simulator, input and parent save isolation are covered separately.'},null,2));console.log(passed+' intro recap checks passed, 0 failed');
