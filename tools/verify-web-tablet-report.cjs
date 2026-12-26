const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../tablet-report-web.js','utf8');
function setup(mode){
 const events={},elements={},storage=new Map(),downloads=[],shares=[],blobs=[],timers=[];
 const elem=tag=>({tagName:tag,style:{},listeners:{},children:[],textContent:'',disabled:false,
  addEventListener(n,fn){this.listeners[n]=fn},append(el){this.children.push(el);el.parentNode=this;elements[el.id]=el},
  after(el){this.parentNode.append(el)},click(){downloads.push({name:this.download,url:this.href})},remove(){}});
 const body=elem('body'),home=elem('home'),resume=elem('button'),canvas={width:960,height:540,getBoundingClientRect:()=>({width:900,height:505})};
 resume.id='resume-btn';home.append(resume);
 const note=elem('small');
 const nav={userAgent:'Test tablet',hardwareConcurrency:4,canShare:()=>mode==='share'||mode==='cancel'||mode==='fail',share:async d=>{
   shares.push(d);if(mode==='cancel')throw {name:'AbortError'};if(mode==='fail')throw new Error('test');
 }};
 let t=100;
 const context={document:{documentElement:{dataset:{touchFlight:'run'}},body,hidden:false,querySelector(s){
  if(s.startsWith('script['))return mode==='private'?{}:null;if(s==='#pause .pause-actions')return home;
  if(s==='#diagnostics-group small')return note;if(s==='canvas')return canvas;return null
 },getElementById(id){return elements[id]},createElement:elem},navigator:nav,
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},innerWidth:1024,innerHeight:768,devicePixelRatio:2,matchMedia:()=>({matches:false}),
 performance:{now:()=>t+=10,getEntriesByType:()=>[]},
 addEventListener:(name,fn)=>events[name]=fn,requestAnimationFrame:fn=>{context.frame=fn},setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},
 Blob,File,URL:{createObjectURL(blob){blobs.push(blob);return 'blob:report'},revokeObjectURL(){}},console,
 StarfighterDiagnostics:{keys:{enabled:'enabled'},create:()=>({snapshot:()=>({schema:1,recording:true,sessions:[{frames:42}]})})},
 StarfighterTouch:{light:true,renderLimit:1.5}};
 context.window=context;vm.runInNewContext(code,context);
 if(mode==='private'){assert.equal(events.DOMContentLoaded,undefined);return {private:true}}
 context.StarfighterDiagnostics.create({});events.DOMContentLoaded();assert.equal(storage.get('enabled'),'1');
 const button=elements['tablet-report'];assert.equal(button.textContent,'SEND REPORT');
 const target={closest:()=>true};
 events.pointerdown({pointerType:'touch',pointerId:1,clientX:10,clientY:20,timeStamp:90,target});
 events.pointermove({pointerType:'touch',pointerId:1,clientX:20,clientY:30,timeStamp:100,target});
 context.frame(120);events.pointerup({pointerType:'touch',pointerId:1,clientX:20,clientY:30,timeStamp:120});
 return {button,shares,downloads,blobs,note};
}
(async()=>{
 for(const mode of ['share','download','cancel','fail','private']){
   const s=setup(mode);if(s.private){console.log('PASS private server helper not duplicated');continue}
   await s.button.listeners.click();
   assert.equal(s.button.disabled,false);
   if(mode==='share'){assert.equal(s.shares.length,1);assert.equal(s.downloads.length,0)}
   if(mode==='download'||mode==='fail'){assert.equal(s.downloads.length,1);assert.ok(s.downloads[0].name.endsWith('.json'))}
   if(mode==='cancel'){assert.equal(s.downloads.length,0);assert.equal(s.button.textContent,'SEND REPORT')}
   const file=s.shares[0]?.files[0]||s.blobs[0];if(file){const data=JSON.parse(await file.text());assert.equal(data.kind,'starfighter-tablet-report');assert.equal(data.game.sessions[0].frames,42);assert.equal(data.touch.thumbToPageMs.count,1);assert.ok(data.touch.path.length>=3);assert.equal(data.delivery,'manual-share')}
   console.log('PASS '+mode);
 }
})().catch(e=>{console.error(e);process.exitCode=1});
