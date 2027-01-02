// Build the 5:2 game frames and matching dialogue from the painted masters.
// node tools/build-storyboards.cjs [directory containing Board-*.png] (requires sharp)
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const masters = process.argv[2] || path.join(root, 'artifacts/story-outline/Finished-Boards');
const dest = path.join(root, 'assets/story/last-signal');
const script = path.join(root, 'docs/last-signal');
const voices = require(path.join(script, 'voices.json'));
const pad = n => String(n).padStart(2, '0');
// Final takes, top to bottom. Null skips a superseded painting.
const sheets = {
  '01-02-03':[1,2,3], '04-05-15':[4,5,15], '06-08-12':[6,8,12],
  '07-09-10':[7,9,10], '11-22-26':[11,22,26], '13-14-19':[13,14,null],
  '16-17':[16,17], '16-17-18':[null,null,18], '19-33':[19,33],
  '20-21-23':[null,21,23], '24-28-33':[null,28,null], '20-24-30':[20,null,null],
  '24-30':[24,30],
  '25-27-34':[25,27,34], '29-30':[29,null], '31-32':[31,32]
};
const scenes = [
  ["The spike in its chest","Mission 2: Shattered Meridian",[42,43,45]],
  ["Forty, just before","Mission 5: Crystal Vesper",[107,109]],
  ["The lights go out","Mission 5: Crystal Vesper",[110,111,114]],
  ["The end of the line","Mission 6: Iron Orchard",[116,117,118]],
  ["“I’ve got another one”","Mission 6: Iron Orchard",[142,143]],
  ["“My hand”","Mission 7: Hollow Engine",[163,164,165]],
  ["She breaks it herself","Mission 7: Hollow Engine",[166,167,168]],
  ["“We just stole a warship!”","Mission 7: Hollow Engine",[169,171]],
  ["“They’re awake in there”","Mission 7: Hollow Engine",[173,175,176]],
  ["All of them turn","Mission 8: Necropolis Relay",[179,180,181]],
  ["“Carrier Twelve, stop!”","Mission 11: Helios Scar",[304,305,306]],
  ["Steel fingertips","Mission 12: Eventide Engine",[341,342]],
  ["The plan on the glass","Mission 13: Kite Station",[345,346,347]],
  ["Two cups","Mission 13: Kite Station",[375,376,378]],
  ["Tied into the nerve","Mission 14: Tether Line",[379]],
  ["Right in the back","Mission 14: Tether Line",[399,400,403]],
  ["It only has to hold once","Mission 14: Tether Line",[406,407]],
  ["The Throne","Mission 18: Blind Spot",[452,453]],
  ["“Because I said so”","Mission 18: Blind Spot",[466,467,469]],
  ["Torn out","Mission 18: Blind Spot",[468,470]],
  ["It’s let her go","Mission 18: Blind Spot",[471,472]],
  ["Sunrise","Mission 19: Last Signal",[474,475,476]],
  ["Wired into its heart","Mission 19: Last Signal",[481,482,491]],
  ["Nobody’s flying her","Mission 19: Last Signal",[500,501,505]],
  ["“Kira? Is that you?”","The choice",[506,507,508,509,510,511,512,513,514]],
  ["A hundred collars break","Ending 1: Mara gives the order",[516,517,518]],
  ["“We do not let go”","Ending 1: Mara gives the order",[519,520]],
  ["Back through the gate","Ending 1: Mara gives the order",[521,522]],
  ["Falling","Mission 20: Both Engines Out (both endings)",[525]],
  ["She keeps looking back","Ending 1, Mission 20",[532,533,534]],
  ["“Is everybody home?”","Ending 2: Kira burns the machine",[540,541]],
  ["The lights go out","Ending 2: Kira burns the machine",[542,543,544]],
  ["Very carefully","Ending 2: Kira burns the machine",[545]],
  ["“Five, Kira”","Ending 2, Mission 20",[554,555,556]]
];

async function build(){
  fs.mkdirSync(dest, {recursive:true});
  const packed = new Set();
  for(const [name,rows] of Object.entries(sheets)){
    const file = path.join(masters,'Board-'+name+'.png');
    const {width,height} = await sharp(file).metadata();
    const cuts = name==='25-27-34' ? [0,506,922,height] :
      Array.from({length:rows.length+1},(_,i)=>Math.round(height*i/rows.length));
    for(const [i,id] of rows.entries()){
      if(!id) continue;
      if(packed.has(id)) throw Error('Duplicate painting '+id);
      const span = cuts[i+1]-cuts[i];
      const unit = id===20 ? 197 : Math.floor(Math.min(width/5,(span-10)/2));
      const left = Math.round((width-5*unit)*({16:0.72,17:0.8,20:0,32:0.94}[id] ?? 0.5));
      const top = id===25 || id===20 ? 0 : cuts[i]+Math.floor(span/2)-unit;
      const frame = sharp(file).extract({left,top,width:unit*5,height:unit*2});
      await frame.clone().png().toFile(path.join(masters,pad(id)+'.png'));
      await frame.webp({quality:94,effort:5}).toFile(path.join(dest,pad(id)+'.webp'));
      packed.add(id);
    }
  }
  const cue = n => {
    const {who,text,file,seconds} = voices.find(line=>line.line===n);
    const shared='assets/audio/story/voices/ls-'+path.basename(file);
    if(!fs.existsSync(path.join(root,shared))) throw Error('Run tools/build-last-signal.py first');
    return {who,text,file:shared,seconds};
  };
  const boards = scenes.map(([title,mission,lines],index)=>{
    const id=index+1;
    if(!packed.has(id)) throw Error('Missing painting '+id);
    const board={id,title,mission,lines:lines.map(cue)};
    // Both routes share the fall, but Flight Control has two takes.
    if(id===29) board.alternate=[cue(547)];
    return board;
  });
  fs.writeFileSync(path.join(dest,'boards.js'),'// Generated by tools/build-storyboards.cjs\nwindow.lastSignalBoards = '+JSON.stringify(boards,null,2)+';\n');
  console.log('Packed '+packed.size+' boards.');
}
build().catch(e=>{console.error(e);process.exitCode=1});
