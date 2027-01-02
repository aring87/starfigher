'use strict';
// Last Signal: the script, the recordings, the pictures, the choice and both endings.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {game,read}=require('./open-wide-fixture.cjs');
const root=path.resolve(__dirname,'..'),there=file=>fs.existsSync(path.join(root,file));
let passed=0;
function check(name,run){run();passed++;console.log('PASS '+name)}

const page={StarfighterStory:{frames:{}}};page.window=page;vm.createContext(page);
for(const file of ['assets/story/last-signal-lines.js','assets/story/last-signal.js'])vm.runInContext(read(file),page,{filename:file});
const script=page.StarfighterLastSignalScript,story=page.StarfighterLastSignal,number=id=>/^LS\.\d+$/.test(id)?+id.slice(3):0;
const voice=id=>'assets/audio/story/voices/'+id.toLowerCase().replace('.','-')+'.ogg';
const reels=[];
for(const route of Object.keys(story.films))for(const mode of Object.keys(story.films[route]))for(const ending of [null,...story.choices]){
  const reel=story.film(route,mode,ending);reels.push([route+' '+mode,reel]);
  if(reel.choose)for(const pick of story.choices)reels.push([route+' '+mode+' '+pick,reel.choose(pick)])
}

check('Every approved line is heard, in the words of the script',()=>{
  const rows=[...read('docs/last-signal/script.md').matchAll(/^\| (\d+) \|[^|]*\| \*\*(.+?)\*\* \| (.+?) \|\s*$/gm)];
  assert.equal(rows.length,559);assert.equal(script.lines.length,559);
  for(const [,n,who,text] of rows){
    const line=script.lines[n-1];
    assert.equal(line[0],who,'Speaker '+n);
    assert.equal(line[1].replace(/[“”"]/g,''),text.replace(/[“”"]/g,''),'Line '+n)
  }
  const films=new Set(reels.flatMap(([,reel])=>reel.says.map(say=>number(say.id)))),flights=new Set();
  for(const route of Object.keys(story.radio))for(const ending of story.choices)
    for(const call of story.calls(route,[],ending))if(!call.sound)flights.add(number(call.voice));
  for(let n=1;n<=559;n++)assert.ok(films.has(n)!==flights.has(n),'Line '+n+' is '+(films.has(n)?'said twice':'missing'))
});
check('Every recording and picture is in the game',()=>{
  for(let n=1;n<=559;n++)assert.ok(there(voice('LS.'+String(n).padStart(3,'0'))),'Voice '+n);
  for(const id of Object.keys(script.sounds))assert.ok(there(voice('LS.'+id)),'Sound '+id);
  assert.deepEqual([...script.painted],Array.from({length:34},(_,i)=>i+1));
  const used=new Set();
  for(const [name,reel] of reels)for(const shot of reel.shots){
    if(shot.painted)used.add(shot.number);
    for(const file of [shot.painted,shot.old.file])if(file)assert.ok(there('assets/story/'+file),name+' '+file);
    if(shot.old.film)assert.ok(shot.old.to>shot.old.from,name+' '+shot.stand)
  }
  assert.equal(used.size,34,'All 34 story pictures are shown')
});
check('Films run in order and leave room for every voice',()=>{
  for(const [name,reel] of reels){
    for(let i=1;i<reel.says.length;i++)assert.ok(reel.says[i].at>=reel.says[i-1].at+reel.says[i-1].length+.2,name+' overlaps');
    for(let i=1;i<reel.shots.length;i++)assert.equal(reel.shots[i].at,reel.shots[i-1].end);
    for(const gate of reel.gates)for(const say of reel.says)assert.ok(gate.at<=say.at||gate.at>=say.at+say.length,name+' button cuts a line');
    const last=reel.says.at(-1);if(last)assert.ok(reel.duration>=last.at+last.length,name)
  }
});
check('No lighthouse, and nothing left of the old story, in the words',()=>{
  const words=[...script.lines.map(line=>line[1]),...story.options.flat(),...Object.keys(story.films).flatMap(route=>story.choices.flatMap(ending=>[...story.debrief(route,ending)]))].join(' ');
  assert.doesNotMatch(words,/lighthouse|beacon zero|wrong way home/i)
});
check('Both answers are offered the same way, and only the last scene asks',()=>{
  assert.deepEqual([...story.options.map(option=>option[0])],['order','burn']);
  for(const [name,reel] of reels)assert.equal(!!reel.choose,name==='signal ending'||name==='flight entry'&&reel.gates.some(gate=>gate.choice),name);
  assert.ok(story.film('flight','entry',null).choose,'An old save is asked before the last mission');
  for(const ending of story.choices)assert.equal(story.film('flight','entry',ending).choose,undefined,'Nobody is asked twice');
  assert.notDeepEqual(story.film('flight','exit','order').says,story.film('flight','exit','burn').says)
});
check('Every radio moment belongs to its mission',()=>{
  const sources=['game.js','levels.js','long-vigil.js','assets/story/open-wide/approach.js','assets/story/open-wide/finale.js','assets/story/open-wide/vigil.js','assets/story/open-wide/embassy.js',
    'assets/story/open-wide/eventide.js','assets/story/open-wide/kite.js','assets/story/open-wide/tether.js','assets/story/exodus.js','exodus-lane.js'].filter(there).map(read).join('\n');
  for(const route of Object.keys(story.radio))for(const ending of story.choices)for(const call of story.calls(route,[],ending)){
    const on=call.on.replace(/^run\d$/,'run');
    assert.ok(sources.includes("'"+on+"'")||sources.includes('"'+on+'"')||new RegExp('\\b'+on+'\\s*:').test(sources),route+' has no moment '+on)
  }
});
check('The choice is saved, steers Mission 20 and survives a reload',()=>{
  for(const ending of story.choices){
    const run=game('?nointro'),a=run.api;
    a.start('story',1,undefined,null,a.chapters[18]);
    assert.equal(a.profile.progress.ending,undefined);
    run.film.choose(ending);
    assert.equal(a.profile.progress.ending,ending);
    const again=game('?nointro',new Map(run.storage)).api;
    assert.equal(again.profile.progress.ending,ending);
    again.start('story',1,undefined,null,again.chapters[19]);
    const said=again.radioCalls().map(call=>number(call.voice));
    assert.ok(ending==='order'?said.includes(527):said.includes(550),'Mission 20 follows the choice')
  }
  // A save with a damaged choice is simply asked again.
  const run=game('?nointro'),a=run.api;
  a.start('story',1,undefined,null,a.chapters[18]);run.film.choose('neither');
  const mended=game('?nointro',new Map(run.storage));
  assert.equal(mended.api.profile.progress.ending,undefined);
});
check('A story line is never lost to a busy radio or a change of scene',()=>{
  const run=game('?nointro'),a=run.api;
  a.start('story',1,undefined,null,a.chapters[1]);run.film.launch();
  const calls=a.radioCalls();
  assert.ok(calls.length&&calls.every(call=>call.keep||call.sound));
  const heard=new Set();
  for(let i=0;i<16*60;i++){a.player.inv=9;a.update(1/60);if(a.line)heard.add(number(a.line.voice))}
  for(const n of [29,30,31])assert.ok(heard.has(n),'Line '+n)
});
console.log(passed+' passed, 0 failed')
