'use strict';
// Shared in-memory game instance for mission tests and flight probes.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), Module = require('node:module');
const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const harness = path.join(__dirname, 'verify-game.cjs');
const source = fs.readFileSync(harness, 'utf8');
const hook = 'globalThis.__gameTest = {';
assert.ok(source.includes(hook) && source.includes('\ntest('), 'Expected the game VM fixture');
const support = source.slice(0, source.indexOf('\ntest(')).replace(hook, hook + `
  bloodSprays, bloodBead, redlashContacts, get cause(){return lastCombatLoss}, get cue(){return stageCue}, get chapter(){return chapter}, get chapters(){return chapters}, get currentNumber(){return levelNumber()},
  finishChapter(){if(chapter.index===0)finishExodus();else finishPreviewChase()}, checkpointValid(){return !!validateRunCheckpoint(profile.checkpoint)},
  startLevelReplay, loseChapter(){player.hp=0;over()},
  get engineRun(){return eventide}, get sunRun(){return helios}, get post(){return stagePostEliteClock}, stormRow,
  get escorts(){return epicHeavies}, togglePodMount,
  get score(){return score}, get story(){return storyLevel}, get line(){return radio.current}, radioCalls, reloadPreview:loadGame, retryLastCheckpoint, releaseCharge,
  get trap(){return meridian}, get train(){return cinder}, get rescue(){return pelagic}, get zone(){return stageZoneIndex()},
  get prism(){return vesper}, get mill(){return orchard}, get optic(){return hollow}, get array(){return necropolis},
`);
const fixture = new Module(harness, module);
fixture.filename = harness;
fixture.paths = Module._nodeModulePaths(__dirname);
fixture._compile(support + '\nmodule.exports={createGame};', harness);

function game(search, initialStorage, seed=47) {
  const film = {};
  const fixtureGame = fixture.exports.createGame({ruleset:'streamlined-v1', exodus:true, initialStorage, prepare(box) {
    box.location.search = search;
    const context = vm.createContext(box);
    for (const filename of ['assets/story/scenes.js','assets/story/last-flight.js','assets/story/open-wide/finale.js','assets/story/open-wide/approach.js','assets/story/open-wide/tether.js','assets/story/open-wide/kite.js','assets/story/open-wide/eventide.js','assets/story/open-wide/helios.js','assets/story/open-wide/embassy.js','assets/story/open-wide/vigil.js','assets/story/open-wide/necropolis.js','assets/story/open-wide/hollow.js','assets/story/open-wide/orchard.js','assets/story/open-wide/vesper.js','assets/story/open-wide/pelagic.js','assets/story/open-wide/cinder.js','assets/story/open-wide/meridian.js','assets/story/last-signal-lines.js','assets/story/last-signal.js','assets/story/open-wide/open-wide.js']) {
      vm.runInContext(read(filename), context, {filename});
    }
    // The only stub here is the opening UI. No real browser storage or audio.
    box.StarfighterOpenWide = {...box.StarfighterOpenWide, create:({launch,onMenu,onNext,choose,ending}) => ({
      active:false, element:box.document.createElement('dialog'), sky(){},
      play(){Object.assign(film,{launch,onMenu,onNext,choose,ending})}, finish(result){film.result = result;},
      pin(resume){film.pinCount=(film.pinCount||0)+1;film.resume=resume},
      dive(finish){film.dive=finish}
    })};
    if(search==='?legacy')delete box.StarfighterOpenWide;
    vm.runInContext('let seed='+Number(seed)+'; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)', context);
  }});
  return {...fixtureGame, film};
}

module.exports={game,read};
