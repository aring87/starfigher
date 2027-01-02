// Chrome smoke test. Local project files only, using a fresh browser profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const out='artifacts/story-outline/Finished-Boards/review';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const file=path.resolve('.'+decodeURIComponent(url.pathname));
      if(url.host!=='localhost'||!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();
      return route.fulfill({path:file});
    });
    page.setDefaultTimeout(6000);
    await page.goto('http://localhost/storyboards.html');
    async function check(id){
      await page.waitForFunction(n=>document.querySelector('#art').src.endsWith(String(n).padStart(2,'0')+'.webp'),id);
      assert.equal(await page.locator('#art').evaluate(async a=>{await a.decode();return a.naturalWidth/a.naturalHeight}),2.5);
    }
    async function open(id){
      await page.click('#gallery');
      await page.click('section button[value="'+id+'"]');
      await check(id);
    }
    async function screen(name){
      await page.screenshot({path:out+'/'+name+'.jpg',quality:86});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight+1),true,name+' overflow');
    }
    await check(1);
    await screen('first');
    const count=await page.evaluate(async()=>{
      const files=new Set(lastSignalBoards.flatMap(b=>[...b.lines,...(b.alternate||[])].map(c=>c.file)));
      const ctx=new AudioContext();
      for(const f of files){
        const buf=await (await fetch(f)).arrayBuffer();
        await ctx.decodeAudioData(buf);
      }
      await ctx.close();
      return files.size;
    });
    console.log('Decoded '+count+' voice clips');
    await page.click('#play');
    await page.waitForFunction(()=>document.querySelector('#speaker').textContent==='Dr. Sen',null,{timeout:10000});
    await page.click('#play');
    for(let n=2;n<=25;n++){await page.click('#next');await check(n)}
    for(const [choice,ending] of [['first',[26,27,28,29,30]],['second',[31,32,33,29,34]]]){
      await open(25);
      await page.click('#'+choice);
      await check(ending[0]);
      await page.click('#play');
      for(const n of ending.slice(1)){await page.click('#next');await check(n)}
      await page.click('#previous');await check(29);
      await page.click('#previous');await check(ending[2]);
    }
    for(const [width,height] of [[844,390],[390,844],[320,568]]){
      await page.setViewportSize({width,height});
      for(const id of [25,34,7]){
        await open(id);
        await screen(width+'-'+id);
      }
      await page.click('#stage');
      await page.keyboard.press('ArrowRight');await check(8);
      await page.keyboard.press('Escape');
      assert.ok(await page.isVisible('#gallery'));
    }
    await page.setViewportSize({width:1280,height:720});
    await page.goto('http://localhost/index.html?nointro',{waitUntil:'domcontentloaded'});
    await page.click('#boards-btn');
    const frame=page.frameLocator('#boards-dialog iframe');
    await frame.locator('#art').evaluate(a=>a.decode());
    await frame.locator('#exit').click();
    await page.waitForSelector('#boards-dialog',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('All boards, both branches, small screens and game menu passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
