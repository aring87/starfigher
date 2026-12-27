'use strict';
// node tools/verify-depth.cjs   — no GPU or third-party packages needed
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const harness=path.join(__dirname,'verify-game.cjs');
let support=fs.readFileSync(harness,'utf8');support=support.slice(0,support.indexOf('const pendingTests ='));
const hook='  globalThis.__gameTest = {';
support=support.replace(hook,hook+'activeWarning,drawStageWarning,');
const loader=new Module(harness,module);loader.filename=harness;loader.paths=Module._nodeModulePaths(__dirname);
loader._compile(support+'\nmodule.exports=createGame;',harness);
const {api:a,sandbox:g}=loader.exports({ruleset:'streamlined-v1',prepare(box){
  const Base=box.Image;
  box.Image=class extends Base{
    get src(){return super.src}
    set src(p){
      super.src=p;
      if(!p.includes('/depth-'))return;
      const raw=fs.readFileSync(path.join(__dirname,'..',p));
      assert.equal(raw.toString('ascii',8,16),'WEBPVP8X');
      assert.ok(raw[20]&16,'Transparency required');
      this.naturalWidth=1+raw.readUIntLE(24,3);this.naturalHeight=1+raw.readUIntLE(27,3);
      assert.deepEqual([this.naturalWidth,this.naturalHeight],[1536,768])
    }
  }
}});
const c=a.drawingContext,world=g.StarfighterBiomes.create({W:960,H:540,image:()=>null});
let count=0;
for(const stage of g.STARFIGHTER_STAGES){
  world.prepare(stage);
  for(let zone=0;zone<3;zone++){
    const v={ctx:c,stage,zone,t:9,scroll:900+zone*3200,heroX:140,heroY:270,post:-1,relay:.1,night:{parted:0},score:{row:-1,level:0,wave:-1,open:0,hush:0},out:0,sun:{awake:1,toll:9}};
    world.far(v);v.scroll+=600;world.far(v);
    function check(opts={}){
      const start=c.globalAlpha;c.trace=[];
      world.middle({...v,...opts});
      assert.equal(c.globalAlpha,start);
      const stamps=c.trace.filter(r=>r.image?.src?.includes('/depth-'));
      for(const r of stamps){
        const [,x,y,w,h]=r.args;
        assert.equal(r.image.src,'assets/field/depth-'+stage.id+'-v312.webp');
        assert.ok(x>=2&&x+w<=1534&&y>=2&&y+h<=766);
        assert.deepEqual([w,h,x%192,y%192],[188,188,2,2])
      }
      return stamps.map(r=>[r.args,r.matrix])
    }
    const active=check();if(active.length)count++;
    assert.equal(check({clear:true}).length,0);
    assert.deepEqual(check({calm:true}),check({calm:true,t:37,scroll:v.scroll+200,heroY:40}));
    if(active.length)assert.notDeepEqual(active,check({t:9.7}))
  }
}
assert.equal(count,26);
c.trace=null;
a.start();a.stageHazards.length=0;
const slow={warn:1.4,full:2,label:'LATER'},soon={warn:.4,full:1,label:'FIRST'};
a.stageHazards.push(slow,{warn:.07,delay:.3},{warn:.01,dead:true},soon);
const before=JSON.stringify(a.stageHazards);
assert.equal(a.activeWarning(),soon);c.trace=[];a.drawStageWarning();
assert.ok(c.trace.some(r=>r.op==='fillText'&&r.args[0].includes('FIRST')));
assert.equal(JSON.stringify(a.stageHazards),before);
soon.warn=0;assert.equal(a.activeWarning(),slow);
console.log('PASS 30 zones, 10 transparent atlases, 26 model placements, Clear Combat, Reduced Motion and priority warnings')
