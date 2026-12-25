/* Gear levels: color decides what a part does, level decides how strong it is.
 * NOT CONNECTED YET. No page of the game loads this file, and it starts switched
 * off: while it is off, every answer below is what the game does today.
 * It never saves, draws or changes a part by itself. artifacts/gear-levels/ has a
 * page to try it on and a note on where it plugs in. */
(function(root,factory){
  'use strict';const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterGearLevels=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const STEP=1.1;            // each level is a tenth stronger than the one before, for parts and enemies alike
  const AHEAD=15,BEHIND=30;  // past this many levels apart, the difference stops growing
  const STORY_SLACK=3;       // in the story you never count as further behind than this, so bad luck cannot block it
  const LIFT=5;              // one spare lifts a favorite by this many levels at most
  const EXTRAS=[0,1,2,3,3];  // how many extras each color carries, as in gun-parts.js
  const FIRST_CHANGE=20,EVERY=5,TOGETHER=3;

  // The story in the order the player meets it. A quiet level has no fight, so
  // it keeps its own number: otherwise it would be a free ride to the top.
  const missions=Object.freeze(['EXODUS LANE','SHATTERED MERIDIAN','CINDER RAIL','PELAGIC TRENCH','CRYSTAL VESPER','IRON ORCHARD','HOLLOW ENGINE','NECROPOLIS RELAY',
    'LONG VIGIL','SILENT EMBASSY','HELIOS SCAR','EVENTIDE ENGINE','KITE STATION','TETHER LINE','LAST SIGNAL','BOTH ENGINES OUT']
    .map((name,i)=>Object.freeze({place:i+1,name,quiet:name==='TETHER LINE'||name==='BOTH ENGINES OUT'})));
  const LAST=missions.length;

  // What changes in the fight, one more every five levels. These are only names
  // and sentences. Each one still has to be built in the game.
  const changes=Object.freeze([
    {id:'leader',kind:'group',text:'Every enemy group brings a tougher leader.'},
    {id:'second',kind:'boss',text:'Bosses fire a second wave right after the first.'},
    {id:'ambush',kind:'group',text:'One more ambush waits in every level.'},
    {id:'guards',kind:'boss',text:'Bosses bring two guards.'},
    {id:'hunters',kind:'group',text:'Special hunters come in pairs.'},
    {id:'storm',kind:'place',text:'The dangers of the place come more often.'}
  ].map(Object.freeze));

  let on=false;
  // Anything that is not a whole number from 1 up counts as Level 1.
  const level=n=>Number.isFinite(n)&&n>=1?Math.min(Math.floor(n),Number.MAX_SAFE_INTEGER):1;
  const levelOf=part=>on?level(part?.level):1;
  const withLevel=(part,n)=>Object.freeze({...part,level:level(n)});

  // Strength on its own, where Level 1 is 1. Good for comparing two parts. A fight
  // never uses it: it only looks at how many levels lie between, so it cannot overflow.
  const strength=n=>on?Math.exp(Math.min(700,(level(n)-1)*Math.log(STEP))):1;
  const partStrength=part=>strength(levelOf(part));
  const enemyStrength=n=>Object.freeze({toughness:strength(n),hit:strength(n)});

  // How a part does in a fight of one level: 1 is a fair match, more is better.
  function gap(part,fight,story=false){return on?clamp(levelOf(part)-level(fight),story?-STORY_SLACK:-BEHIND,AHEAD):0}
  const power=(part,fight,story)=>Math.pow(STEP,gap(part,fight,story));
  // Panes, shells and healing also slow down in a hull that is behind. They never run faster than today.
  const pace=(hull,fight,story)=>Math.min(1,power(hull,fight,story));

  // What one hit really takes from an enemy. Small enemies have so little hull that
  // being one level behind would double the shots they need. So a sliver that
  // matching gear would have finished by now does not survive.
  function blow(enemy,amount,scale=1){
    if(!on)return amount;
    const hit=amount*scale;if(!enemy)return hit;
    enemy.fairHits=(enemy.fairHits||0)+amount;
    const left=enemy.hp-hit;
    return scale<1&&left>0&&left<=hit/4&&enemy.fairHits>=enemy.maxHp-1e-9?enemy.hp:hit
  }
  // Hull is counted in whole points, so a hit is worth whole points too. Make one
  // counter per flight and ask it once for each hit. A better hull shrugs some hits
  // off, but never the first one. A weaker hull now and then loses more.
  function hitCounter(hull,fight,story){
    const each=1/power(hull,fight,story);let taken=0,paid=0;
    return()=>{taken++;const due=each>=1?Math.floor(taken*each+1e-9):Math.ceil(taken*each-1e-9),now=due-paid;paid=due;return now}
  }

  // Progress is two numbers: how many story levels are beaten, and the highest replay level open.
  function progress(saved){
    const story=clamp(Math.floor(Number(saved?.story))||0,0,LAST);
    return Object.freeze({story,open:story<LAST?0:Math.max(LAST+1,level(saved?.open))})
  }
  // Which levels a mission can be replayed at, or null while it is still locked.
  function range(saved,place){
    const p=progress(saved),mission=missions[place-1];
    if(!mission||place>p.story)return null;
    return on&&p.open&&!mission.quiet?Object.freeze({from:1,to:p.open}):Object.freeze({from:place,to:place})
  }
  // A run is {mode:'story',place} or {mode:'replay',place,level}. This is the level of the fight and of its drops.
  function runLevel(run){
    if(!on)return 1;
    const mission=missions[run?.place-1];
    return run?.mode==='replay'&&!mission?.quiet?level(run.level):mission?mission.place:1
  }
  // What a win changes. `opened` is the new level it opened, or 0.
  function win(saved,run){
    const p=progress(saved),same={progress:p,opened:0};
    if(!on||!missions[run?.place-1])return same;
    if(run.mode==='story'){
      if(run.place!==p.story+1)return same;
      const next=progress({story:run.place});return{progress:next,opened:next.open}
    }
    const can=range(p,run.place);
    if(run.mode!=='replay'||!can||!p.open||missions[run.place-1].quiet||run.level!==p.open)return same;
    const next=progress({story:p.story,open:p.open+1});return{progress:next,opened:next.open>p.open?next.open:0}
  }
  // The day levels are switched on, every old part is Level 1. This lifts it to where the story is, once.
  const catchUp=(part,saved)=>withLevel(part,Math.max(level(part?.level),progress(saved).story,1));

  const slotOf=part=>['gun','pod','hull'].find(key=>part&&part[key])||null;
  const samePart=(a,b)=>{const slot=slotOf(a);return!!slot&&slot===slotOf(b)&&a[slot]===b[slot]};
  // Feeding eats the spare and lifts the favorite, which keeps its color and extras.
  // It never goes above the spare, so feeding cannot make a level nobody has found.
  function feed(favorite,spare){
    const from=levelOf(favorite),no=why=>({ok:false,why,part:favorite,from,to:from});
    if(!on)return no('off');
    if(favorite===spare)return no('itself');
    if(!samePart(favorite,spare))return no('other part');
    if(levelOf(spare)<=from)return no('not higher');
    const to=Math.min(levelOf(spare),from+LIFT);return{ok:true,why:null,part:withLevel(favorite,to),from,to}
  }

  // Which extras a drop gets, from a list of any length. Pass `keep` when a part
  // goes up a color, so it keeps what it had and only gains the missing ones.
  function pickExtras(list,tier,random=Math.random,keep=[]){
    const ids=(list||[]).map(e=>e.id??e),want=Math.min(ids.length,EXTRAS[clamp(Math.floor(tier)||0,0,4)]);
    const picked=[...new Set(keep)].filter(id=>ids.includes(id)).slice(0,want),bag=ids.filter(id=>!picked.includes(id));
    while(picked.length<want)picked.push(bag.splice(Math.min(bag.length-1,Math.floor(random()*bag.length)),1)[0]);
    return ids.filter(id=>picked.includes(id))
  }

  // The newest changes stay, three at most, and the list starts over after the last one. So it never ends and never piles up.
  function fightChanges(n){
    const at=on?level(n):1,count=Math.max(0,Math.floor((at-FIRST_CHANGE)/EVERY)+1),of=i=>changes[i%changes.length];
    const now=[];for(let i=Math.max(0,count-TOGETHER);i<count;i++)now.push(of(i));
    return{now,isNew:count>0&&(at-FIRST_CHANGE)%EVERY===0,next:{level:FIRST_CHANGE+count*EVERY,change:of(count)}}
  }

  return Object.freeze({
    get on(){return on},turn(value){on=value===true;return on},
    rules:Object.freeze({STEP,AHEAD,BEHIND,STORY_SLACK,LIFT,LAST,FIRST_CHANGE,EVERY,TOGETHER}),missions,changes,
    levelOf,withLevel,strength,partStrength,enemyStrength,gap,power,pace,blow,hitCounter,
    progress,range,runLevel,win,catchUp,samePart,feed,pickExtras,fightChanges
  })
});
