// Playwright smoke test. Expose the simulation clock inside the test page only.
// No writes to user profiles or real game sources.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const phone=process.argv.includes('--phone'),out='output/exodus-bestias/'+(phone?'phone/':'');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage(phone?{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1}:{viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.host!=='localhost')return route.abort();
   const file=path.resolve('.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   if(url.pathname==='/game.js'){
    const body=fs.readFileSync(file,'utf8').replace('function loop(n){','function loop(n){if(window.freeze)return;')
     .replace('function draw(){',`window.probe={
      get boss(){return boss},get mini(){return miniBoss},get squad(){return enemies},get level(){return storyLevel},
      get contacts(){return redlashContacts(boss)},get flotsam(){return bossFragments},get wrecks(){return debris},
      W,H,draw,enterExodus,defeatEnemy,severRedlash,damageWeakNode,activeWeakNodes,
      get sprays(){return bloodSprays},
      set blood(value){settings.combatBlood=value},
      shootArm(power){
        const r=storyLevel.reach,[x,y]=exodusArt.armAt(r,.5);
        shots.push({x,y,d:power,r:6,vx:0,vy:0,life:1,pierce:0});
        this.step(1)
      },
      stress(){
        const original=settings.reducedMotion,clear=settings.clearCombat,blood=settings.combatBlood;
        try{
          for(const mode of ['reducedMotion','clearCombat']){
            settings.reducedMotion=mode==='reducedMotion';settings.clearCombat=mode==='clearCombat';
            settings.combatBlood=false;bloodSprays.length=0;
            const limit=settings.clearCombat?40:60;
            debris.length=0;for(let i=0;i<limit;i++)reserveFieldWreck(.7);
            const target=zoneEnemy('drone',580,180,{speed:84,cool:2});
            target.swarm=1;defeatEnemy(target);
            if(debris.length>limit||!debris.some(d=>d.swarmWreck?.pose.paint))throw Error('Missing painted wreck under load');
            if(bloodSprays.length)throw Error('Disabled blood emitted');
            draw();
          }
        }finally{
          debris.length=0;settings.reducedMotion=original;settings.clearCombat=clear;settings.combatBlood=blood
        }
      },
      step(n){for(let i=0;i<n;i++){player.inv=10;update(1/60)}draw()}
     };function draw(){`);
    return route.fulfill({body,contentType:'text/javascript'})
   }
   return route.fulfill({path:file})
  });
  await page.goto('http://localhost/index.html?opening',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('dialog[open] canvas',{timeout:9000});
  const snap=async(name,sel='#game')=>{
   if(phone)return page.screenshot({path:out+name+'.png'});
   const png=await page.locator(sel).first().evaluate(c=>c.toDataURL());
   fs.writeFileSync(out+name+'.png',Buffer.from(png.split(',')[1],'base64'))
  };
  const boarding=process.argv.includes('--boarding'),mouth=process.argv.includes('--scrapper');
  const replay=boarding||mouth||process.argv.includes('--replay');
  if(replay)await page.locator('dialog[open] [data-id="skip"]').click();
  else if(phone)await page.locator('dialog[open] [data-id="skip"]').tap();
  else{
  await page.waitForSelector('[data-cue="fire"]',{timeout:15000});
  await snap('fire','dialog[open] canvas');
  await page.keyboard.press('Space');
  await page.waitForTimeout(850);await snap('impact','dialog[open] canvas');
  await page.waitForSelector('[data-cue="bank"]',{timeout:22000});
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(730);await snap('turn','dialog[open] canvas');
  }
  await page.waitForFunction(()=>!!window.probe?.level,{},{timeout:14000});
  await page.waitForFunction(()=>['Wing','Drone','Boarder','Scrapper','Redlash','Rupture'].every(window.ExodusBestias.ready));
  await page.evaluate(()=>{
    const api=window.ExodusBestias;
    for(const kind of ['bus','ferry','hauler','tanker','window']){
      for(let seat=0;seat<(kind==='bus'||kind==='window'?1:2);seat++){
        const rider={host:{kind},seat};
        let planted=null;
        for(let frame=0;frame<=60;frame++){
          rider.bite=frame<36?(36-frame)/60:1-(frame-36)/60;
          const p=api.boarderPose(frame/10,1,rider,frame/60,frame<36?0:Math.max(0,1-(frame-36)/13));
          const feet=p.parts.slice(8).flatMap(q=>[q.x+q.fx,q.y+q.fy]);
          planted??=feet;
          if(!feet.every((v,j)=>Math.abs(v-planted[j])<1e-6))throw Error(kind+' lost its foothold');
          if(p.parts.some(q=>!Object.values(q).every(Number.isFinite)))throw Error('Invalid boarder geometry');
        }
      }
    }
  });
  if(replay){
   // Fixed simulation ticks, cropped directly from the running game.
   const sharp=require('sharp'),width=576,height=324,frames=[];
   await page.evaluate(frame=>{window.freeze=true;probe.step(frame)},boarding?98:190);
   const clip=async(subject,count,span)=>{
    for(let i=0;i<count;i++){
     const url=await page.evaluate(({subject,span,width,height,mouth})=>{
      const game=document.querySelector('#game'),a=window.filmCanvas??=document.createElement('canvas');
      a.width=width;a.height=height;probe.step(mouth?1:2);
      if(mouth){
        const {upper,lower,gape,slide}=probe.mini.cutter;
        (window.jaws??=[]).push({upper,lower,gape,slide,cycle:probe.mini.attackCycle})
      }
      const e=subject==='boarder'?probe.squad.find(q=>q.rider&&!q.dead):
        subject==='ferry'?probe.squad.find(q=>q.rider?.host.kind==='ferry'&&!q.dead):
        subject==='wing'?probe.squad.find(q=>!q.rider&&q.swarm===0&&!q.dead):probe[subject];
      const h=span*height/width,px=game.width/probe.W,py=game.height/probe.H;
      const x=Math.min(probe.W-span,Math.max(0,e.x-span/2+(subject==='wing'?48:subject==='ferry'?41:mouth?-19:0)));
      const y=Math.min(probe.H-h,Math.max(0,e.y-h/2+(subject==='boarder'?14:subject==='ferry'?18:0)));
      a.getContext('2d').drawImage(game,x*px,y*py,span*px,h*py,0,0,width,height);
      return a.toDataURL()
     },{subject,span,width,height,mouth});
     const frame=Buffer.from(url.split(',')[1],'base64');
     if(i%12===0)fs.writeFileSync(out+subject+'-'+i+'.png',frame);
     frames.push(await sharp(frame).removeAlpha().raw().toBuffer())
    }
   };
   if(mouth){
     await page.evaluate(()=>{probe.enterExodus(1);probe.step(125)});
     await page.waitForTimeout(650);await clip('mini',240,320);
     const frames=await page.evaluate(()=>window.jaws);
     const shots=frames.filter((f,i)=>i&&f.cycle!==frames[i-1].cycle);
     assert.ok(shots.length>=3&&shots.every(f=>f.gape>.88),'Open on each shot');
     for(const key of ['upper','lower','slide']){
       const jump=Math.max(...frames.slice(1).map((f,i)=>Math.abs(f[key]-frames[i][key])));
       console.log(key,'max step',jump.toFixed(3));
       assert.ok(jump<(key==='slide'?.14:.08));
     }
     assert.ok(frames.some(f=>f.gape<.1)&&frames.some(f=>Math.abs(f.upper-f.lower)>.12));
   }else if(boarding){
     await clip('boarder',110,182);
     await page.evaluate(()=>probe.step(690));await clip('ferry',80,258);
   }else{
   await clip('boarder',62,229);await clip('wing',39,300);
   await page.evaluate(()=>{probe.enterExodus(1);probe.step(131)});
   await page.waitForTimeout(650);await clip('mini',75,360);
   await page.evaluate(()=>{probe.enterExodus(2)});
   await page.waitForTimeout(500);
   await page.evaluate(()=>{for(let i=0;i<1200&&(!probe.boss||probe.boss.intro>0);i+=15)probe.step(15)});
   await clip('boss',115,420);
   }
   const file=out+(mouth?'scrapper-jaws.webp':boarding?'shuttle-boarders.webp':'exodus-flight.webp');
   await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,channels:3,pageHeight:height}})
    .webp({quality:83,effort:2,loop:0,delay:frames.map((_,i)=>mouth?(i%3===0?16:17):(i%3===0?34:33))}).toFile(file);
   assert.equal((await sharp(file).metadata()).pages,frames.length);assert.deepEqual(errors,[]);
   console.log('Rendered',frames.length,'gameplay frames');return
  }
  await page.evaluate(()=>{window.freeze=true;probe.step(315)});
  await snap('wings');
  if(!phone){
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause-threats:not([hidden])',{timeout:3000});
  const colors=await page.locator('#pause-threats span').evaluateAll(items=>items.map(item=>getComputedStyle(item,'::before').borderTopColor));
  assert.equal(new Set(colors).size,4);
  await page.screenshot({path:out+'legend.png'});
  await page.locator('#resume-btn').click();
  }
  const broken=await page.evaluate(()=>{
   for(const row of [0,1]){
    const e=probe.squad.find(o=>o.swarm===row&&!o.dead);
    if(!e)throw Error('Missing swarm row '+row);
    probe.defeatEnemy(e)
   }
   probe.step(8);
   const drone=probe.wrecks.find(d=>d.swarmWreck?.pose.row===1)?.swarmWreck.pose;
   if(!drone?.boarder||drone.parts.length!==12)throw Error('Missing boarder wreck');
   return probe.wrecks.filter(d=>d.swarmWreck?.pose.paint).map(d=>d.swarmWreck.pose.row)
  });
  assert.deepEqual(broken.sort(),[0,1]);await snap('swarm-cut');
  await page.evaluate(()=>probe.stress());
  if(phone){
   await page.evaluate(()=>probe.step(688));await snap('ferry');
   await page.evaluate(()=>probe.step(797));await snap('wall');
  }
  await page.evaluate(()=>{probe.enterExodus(1);probe.step(154)});
  await page.waitForTimeout(700);
  await page.evaluate(()=>probe.step(7));await snap('drill');
  await page.evaluate(()=>{
    const e=probe.mini;e.weakOpen=true;probe.damageWeakNode(e,e.weakNodes[0],99,'core','force-contact');probe.step(13)
  });await snap('fins');
  await page.evaluate(()=>{probe.step(84);if(probe.mini)throw Error('Scrapper did not retreat');probe.enterExodus(2)});await page.waitForTimeout(450);
  await page.evaluate(()=>{for(let i=0;i<1250&&(!probe.boss||probe.boss.intro>0);i+=15)probe.step(15)});
  await page.waitForTimeout(240);await page.evaluate(()=>probe.draw());await snap('boss');
  assert.equal(await page.evaluate(()=>new Set(probe.contacts.map(p=>p.slot)).size),6);
  await page.evaluate(()=>{for(let i=0;i<350&&probe.level.reach?.mode!=='hold';i+=10)probe.step(10)});
  await snap('grip');
  const count=await page.evaluate(()=>{
   const r=probe.level.reach;if(r.mode!=='hold')throw Error('missing grapple');
   probe.shootArm(1);
   if(!probe.sprays.length||r.hp!==5)throw Error('Nonlethal strike missed the arm');
   probe.shootArm(8);probe.step(14);
   if(probe.level.reach||!probe.sprays.every(s=>Number.isFinite(s.x+s.y)))throw Error('Invalid cut position');
   const i=[1,3].find(k=>k!==r.slot);
   probe.severRedlash(probe.boss,i);probe.step(10);
   return new Set(probe.contacts.map(p=>p.slot)).size;
  });
  await snap('cut');
  assert.ok(count<=4);assert.deepEqual(errors,[]);
  await page.evaluate(()=>{
   for(let i=0;i<600&&probe.level.reach?.mode!=='hold';i+=10)probe.step(10);
   const arm=probe.level.reach;
   probe.blood=false;probe.shootArm(1);
   if(probe.sprays.length)throw Error('Combat blood switch ignored on grapple hit');
   probe.severRedlash(probe.boss,arm.slot);probe.step(2);
   if(probe.level.release?.strike!==0||probe.sprays.length)throw Error('Invalid shoulder tear');
   probe.blood=true
  });
  await page.evaluate(()=>{
   for(let i=0;i<6;i++)probe.severRedlash(probe.boss,i);
   probe.step(12)
  });
  assert.equal(await page.evaluate(()=>probe.contacts.length),0);
  await snap('all-cut');
  assert.deepEqual(errors,[]);
  console.log('PASS interactive launch, bank, boarding, capped debris, accessibility modes, drill, fin release, six Redlash arms, grip and cuts');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
