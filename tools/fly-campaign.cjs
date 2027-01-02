'use strict';
// node tools/fly-campaign.cjs [seed] [first] [last] [--practice]
// node tools/fly-campaign.cjs [seed] --campaign
// A reproducible, imperfect pilot. Real movement, weapons, collisions and hull.
// Default runs are independent. Practice uses Delta, weak points and three retries.
// Campaign uses one pilot and requires a valid checkpoint after each debrief.
// --radio lists the calls a mission never had time to say. --burn flies the second ending.
const {game}=require('./open-wide-fixture.cjs');
const campaign=process.argv.includes('--campaign');
const practice=campaign||process.argv.includes('--practice');
const listen=process.argv.includes('--radio'),ending=process.argv.includes('--burn')?'burn':'order';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function steer(a,level){
  const p=a.player,s=a.story,b=a.boss||a.miniBoss,o=s?.target;
  const front=a.enemies.filter(e=>!e.dead&&e.x>p.x&&e.x<1010).sort((a,b)=>a.x-b.x)[0];
  const prey=b||s?.duel?.main||front;
  let x=b?232:152,y=prey?.y??270;
  let fire=true,priority=false;
  if(a.trap?.active)y=[144,396,270,270][Math.floor(a.time/1.6)%4];
  if(a.train?.active){y=132;fire=a.train.open}
  if(a.rescue?.active)y=a.rescue.locked?355:190;
  if(a.prism?.active)y=143;
  if(a.prism?.ring)y=[154,270,386][Math.floor(a.time/1.4)%3];
  if(a.mill?.cargo.some(q=>!q.open))y=a.mill.cargo.find(q=>!q.open).y;
  if(a.mill?.jaw)y=Math.floor(a.time/1.4)%2?296:377;
  if(a.optic?.phase==='cut')y=[149,270,391][Math.floor(a.time/1.4)%3];
  if(['dodge','rush'].includes(a.optic?.phase))y=b.y>270?90:460;
  if(a.array?.phase==='duel')y=a.array.echo.y;
  if(level===9){
    if(s.raid?.phase==='burn')y=s.speakers[0].y>270?90:440;
    else if(s.raid?.phase==='exposed')y=s.raid.sac.y;
    else if(s.speakers?.length)y=s.speakers[0].y
  }
  if(level===10){
    const d=s.raid;
    if(d.phase==='echo'){y=d.lock||d.age%6>1.7?354:120;priority=true}
    if(d.phase==='drop'){y=102;fire=d.hits<2||d.ready}
    if(d.phase==='root')y=303;
  }
  if(a.sunRun){
    const storm=a.stageHazards.find(h=>h.type==='storm'&&!h.dead);
    const ray=a.stageHazards.find(h=>h.type==='ray'&&!h.dead);
    if(storm?.rows?.length)y=a.stormRow(storm,storm.rows[0]);
    else if(ray&&a.sunRun.charge<1)y=ray.y;
    if(a.sunRun.chain)y=a.sunRun.chain.gap||a.sunRun.chain.y
  }
  if(a.engineRun){
    const e=a.engineRun;
    if(e.beam)y=e.beam.y+(e.beam.age>2.08?90:0);
    if(e.rescue){
      priority=true;
      if(e.rescue==='lure'){
        const cue=e.route(a.post);
        [x,y]=cue.startsWith('SKIM')?[370,350]:cue.startsWith('CLIMB')?[395,166]:[623,154]
      }
      if(e.rescue==='catch')[x,y]=[405,395];
      if(e.rescue==='wrap')[x,y]=[[322,284],[490,113],[655,247]][e.turn]
    }
  }
  if(o){
    y=o.y;
    if(level===16&&o.lock)y=o.y>270?110:430;
    if(level===18)x=o.armor.hp>0?110:o.x
  }
  if(level===19&&s.phase==='lanes')y=s.band?456:165;
  if(s?.beam&&s.beam.age>1.8&&s.beam.age<3.36&&Math.abs(y-s.beam.y)<50)y+=y>270?-88:88;
  const gate=a.stageHazards.find(h=>h.type==='gate'&&h.x>p.x-70&&h.x<p.x+250);
  if(gate)y=gate.gapY;
  if(!Number.isFinite(y))y=270;
  if(practice){
    if(p.dose>=100&&(b||a.enemies.length>=6||a.enemyShots.length>=6))a.activateDelta();
    if(b&&b.x>570&&!s?.raid?.sac&&!a.optic?.phase){
      x=level===6?216:[4,8,19].includes(level)?190:310;
      if(!b.ritual&&!b.intro&&b.weakOpen&&y===b.y){
        const node=a.activeWeakNodes(b).find(n=>!n.destroyed);
        if(node)y=a.worldWeakNode(b,node).y
      }
    }
    if(a.array&&a.array.lit<6&&!b){
      const dish=a.stageHazards.find(h=>h.type==='dish'&&!h.dead&&!h.on&&h.x>p.x+60);
      if(dish)y=dish.y
    }
    if(b?.refractionLance){
      const r=b.refractionLance,line=r.y+(x-r.x)*Math.tan(r.angle);
      if(Math.abs(y-line)<86)y=line+(line>270?-105:105)
    }
    if(level===10&&b?.phase===2&&b.ritual&&p.pod.dockSide==='front'&&p.pod.mode==='docked')a.togglePodMount();
    if(level===10&&s.raid.phase==='drop'&&s.raid.hits<2)fire=Math.floor(a.time*10)%9<2;
    if(level===11&&a.sunRun.chain){
      const c=a.sunRun.chain;
      y=c.mode==='pass'?c.gap:c.y;priority=true
    }
    if(a.array?.phase==='duel')y=a.time%5<1.35?90:385;
    if(a.array?.phase==='bank'){
      const dish=a.stageHazards.find(h=>h.type==='dish'&&!h.dead&&!h.on);
      if(dish)y=dish.y
    }
    const beam=a.stageHazards.find(h=>h.type==='beam'&&!h.dead);
    if(beam&&Math.abs(y-beam.y)<82)y=beam.y+(beam.y>270?-112:112);
    if(level===7&&a.time>=24&&a.time<30&&!b)y=82;
    if(level===9&&s.raid?.phase==='exposed')priority=true;
    if(level===4&&a.rescue.active)priority=true;
    if(s?.tow){
      const wave=a.stageHazards.find(h=>h.type==='whip'&&h.x>p.x-75&&h.x<p.x+290);
      if(wave)y=wave.amp>0?108:438;
      const reach=a.stageHazards.find(h=>h.type==='reach'&&h.delay<=0&&h.ex!==h.ox);
      if(reach){
        const line=reach.oy+(p.x-reach.ox)*(reach.ey-reach.oy)/(reach.ex-reach.ox);
        if(Math.abs(line-y)<85)y=line+(line>270?-114:114)
      }
    }
    if(level===17&&o&&o.x-p.x<215)priority=true;
    if(a.trap?.lens){x=a.trap.lens.x;y=a.trap.lens.y}
  }
  // Score short, reachable moves against the visible incoming fire.
  const threats=[...a.enemyShots,...a.enemies,...a.stageHazards].filter(e=>!e.dead&&e.y&&e.x>p.x-110&&e.x<p.x+225&&e.type!=='gate');
  let best=Infinity;
  for(const dy of priority?[0]:[0,60,-60,115,-115,180,-180]){
    const target=clamp(dy?p.y+dy:y,54,486);
    let cost=Math.abs(target-y)*.55+Math.abs(target-p.y)*.08;
    for(const e of threats){
      const vx=e.vx??-e.speed,dt=clamp((p.x-e.x)/(vx||-90),0,.65);
      const dist=Math.hypot(e.x+(vx||0)*dt-p.x,e.y+(e.vy||0)*dt-p.y-clamp(target-p.y,-240*dt,240*dt));
      cost+=Math.max(0,(e.r||14)+24-dist)*7
    }
    if(gate&&Math.abs(target-gate.gapY)>gate.gap/2-20)cost+=300;
    if(cost<best){best=cost;Object.assign(a.mouse,{move:true,inside:true,x,y:target})}
  }
  return fire
}
function fly(level,seed,session){
  const run=session||game('?nointro',undefined,seed),a=run.api;
  const row=a.chapters[level-1];
  if(!session)a.start('story',1,undefined,null,row);
  else if(level===1)a.start('story');
  else run.film.onNext();
  if(a.chapter!==row)throw Error('Wrong chapter for '+row.route);
  run.film.launch();
  const log=[],hits=[],said=new Map(),hz=60;
  a.profile.progress.ending=ending;
  let fire=true,retries=0,seconds=0;
  for(let i=0;i<(practice?420:255)*hz;i++){
    if(a.state==='gameover'&&practice&&retries<(campaign?6:3)){
      if(!a.retryLastCheckpoint())throw Error('Retry missing '+row.route);
      retries++
    }
    if(a.state!=='playing')break;
    seconds=(i+1)/hz;
    const s=a.story,p=a.player,life=p.hp,shield=p.shield;
    const phase=a.boss?'boss'+a.boss.phase:a.miniBoss?'elite':s?.raid?.phase||s?.phase||s?.step||(a.post>=0?'return':'field');
    if(log.at(-1)?.[1]!==phase)log.push([Math.floor(i/hz),phase]);
    if(i%6===0)fire=steer(a,level);
    if(level===20||s?.hold){
      if(level===20?s.age>8&&s.age<8.2:i%11<4)a.keys.add('KeyZ');else a.keys.delete('KeyZ')
    }else if(i%11===0){a.keys.delete('KeyZ');if(fire)a.releaseCharge()}
    a.update(1/hz);
    if(a.line&&!said.has(a.line.voice))said.set(a.line.voice,Math.round(seconds));
    if(i%hz===0&&practice){a.draw();a.hud()}
    if(p.hp<life||p.shield<shield)hits.push(Math.round(i/hz)+(p.hp<life?':'+(a.cause?.label||'hull'):'s'));
    for(const k of ['resume','dive'])if(run.film[k]){const cb=run.film[k];delete run.film[k];cb()}
  }
  const result=a.state==='playing'?'timeout':a.state;
  console.log([level,row.route,result,Math.round(seconds),a.kills,a.story?.count??'-',log.slice(-6).map(x=>x.join(':')).join(','),hits.join(','),retries].join('\t'));
  if(listen){
    const late=a.radioCalls().filter(call=>!call.sound&&!said.has(call.voice));
    console.log('  said '+said.size+(late.length?', not said: '+late.map(call=>call.voice.slice(3)+' '+call.on).join(', '):''));
    if(process.argv.includes('--times'))console.log('  '+[...said].map(([voice,at])=>voice.slice(3)+'@'+at).join(' '))
  }
  if(session){
    if(result!=='complete')throw Error('Campaign stopped at '+row.title);
    if(level<20&&(!a.checkpointValid()||a.profile.checkpoint.chapter!==a.chapters[level].route))throw Error('Bad checkpoint after '+row.title);
    if(level===20&&(a.profile.checkpoint||a.profile.lastRun.result!=='complete'))throw Error('Missing final report')
  }
}
const [seed=47,first=1,last=20]=process.argv.slice(2).filter(v=>!v.startsWith('--')).map(Number);
if(campaign){
  const session=game('?nointro',undefined,seed);
  for(let level=1;level<=20;level++)fly(level,seed,session)
}else for(let i=first;i<=last;i++)fly(i,seed);
