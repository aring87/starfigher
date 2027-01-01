// Bake the approved paintings into alpha-backed joint atlases. Run from repo root
// with sharp on NODE_PATH. Source coordinates stay in the rig for registration.
const fs=require('node:fs'),sharp=require('sharp');
const {components}=require('./build-bloodstar-masks.cjs');
const src='artifacts/story-outline/Exodus-Lane/',out='assets/enemies/exodus/';
fs.mkdirSync(out,{recursive:true});
const manifest={};
const cuts={
 Coupling:[],
 Wing:[
  '374,380 530,0 1480,0 1480,291 830,370 696,487 643,473 565,528 477,528 483,438',
  '683,514 826,360 1480,284 1480,592 933,647 800,582 718,577',
  '0,276 475,388 398,438 327,530 350,562 285,595 232,648 0,700',
  '0,708 206,671 276,606 333,622 327,687 181,818 0,818',
  '971,620 1133,603 1160,743 985,790',
  '1132,603 1282,539 1305,720 1159,743',
  '1281,539 1536,539 1536,755 1304,720'
 ],
 Drone:[
  '0,80 477,80 542,145 556,287 513,362 393,365 343,479 0,493',
  '0,510 396,508 442,628 538,690 623,806 551,886 0,903',
  '1225,152 1536,152 1536,368 1328,422 1257,333',
  '1341,377 1536,370 1536,550 1347,535',
  '585,202 723,57 828,72 917,295 731,363',
  '823,63 1003,35 1094,261 958,281 914,298',
  '1000,30 1191,21 1279,291 1090,258'
 ],
 Scrapper:[
  '365,201 452,225 526,239 580,280 707,297 788,272 803,0 365,0',
  '395,680 469,673 525,660 595,632 757,581 789,875 395,875',
  '0,291 150,336 226,374 251,424 233,497 194,533 0,570'
 ],
 Redlash:[
  '448,145 482,243 542,244 682,177 948,161 948,0 484,0',
  '487,258 516,331 552,349 731,281 950,285 950,140 674,178 555,238',
  '534,337 545,435 950,430 950,277 741,270 615,342',
  '541,433 511,509 669,586 963,553 963,428 683,432',
  '495,517 443,577 556,637 723,632 766,690 892,690 890,564 668,574',
  '408,575 366,618 407,767 752,754 731,637 569,627 468,565'
 ]
};
// Span intersections on pixel centres. Keep the painted overlap at hinges.
function spans(spec,w,h){
 const pts=spec.split(' ').map(pair=>pair.split(',').map(Number));
 return Array.from({length:h},(_,y)=>{
  const xs=[];
  pts.forEach(([x0,y0],i)=>{
   const [x1,y1]=pts[(i+1)%pts.length];
   if((y0>y)!==(y1>y))xs.push(x0+(x1-x0)*(y-y0)/(y1-y0));
  });
  return xs.sort((a,b)=>a-b);
 });
}
async function bake(name){
 const {data,info:{width:w,height:h}}=await sharp(src+name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 // Flood connected neutral backing only. Preserve dark steel, shadows and highlights.
 const q=new Int32Array(w*h);let end=0;
 function flood(p){
  const i=p*4;if(!data[i+3])return;
  const r=data[i],g=data[i+1],b=data[i+2];
  if(r<34||r>57||g<34||g>58||b<36||b>60||Math.max(r,g,b)-Math.min(r,g,b)>8)return;
  data[i+3]=0;q[end++]=p;
 }
 for(let x=0;x<w;x++){flood(x);flood(w*(h-1)+x)}
 for(let i=0;i<end;i++){
  const p=q[i];flood(p-1);flood(p+1);flood(p-w);flood(p+w);
 }
 const boss=['Scrapper','Redlash'].includes(name);
 const width=boss?Math.floor(w/2):w, layers=[],meta=manifest[name]={};
 let ax=2,ay=2,band=0;
 const atlasWidth=2048;
 for(let state=0;state<=(boss?1:0);state++){
  const offset=state*width,body=Buffer.alloc(width*h*4);
  for(let y=0;y<h;y++)data.copy(body,y*width*4,(y*w+offset)*4,(y*w+offset+width)*4);
  const parts=[body];
  cuts[name].forEach((poly,index)=>{
   const part=Buffer.alloc(body.length),rows=spans(poly,width,h);
   for(let y=0;y<h;y++){
    // The same fracture line owns both sides. Interlock torn edges along
    // muscle grain while leaving the machined bearing and drill edge smooth.
    const torn=name==='Scrapper'?index<2:name==='Redlash'||(name==='Drone'&&index<2);
    const xs=rows[y];
    const grain=torn?Math.round(3*Math.sin(.91*y)+4*Math.sin(.33*y)+2*Math.sin(2.13*y)):0;
    for(let i=0;i<xs.length;i+=2)for(let x=Math.max(0,Math.floor(xs[i])+grain);x<Math.min(width,xs[i+1]+grain);x++){
     const a=(y*width+x)*4;
     part.writeUInt32LE(data.readUInt32LE((y*w+x+offset)*4),a);body[a+3]=0;
    }
   }
   parts.push(part);
  });
  for(let k=0;k<parts.length;k++){
   if(state&&k&&!(name==='Scrapper'&&k===3))continue; // alternate spinning drill
   const part=parts[k];
   // Reject isolated slivers of neighbouring hooks and the opposite pose.
   const alpha=new Uint8Array(width*h);
   for(let i=0;i<alpha.length;i++)alpha[i]=part[i*4+3];
   const {label,main,sizes}=components(alpha,width,h);
   for(let i=0;i<alpha.length;i++)if(label[i]!==main&&(name==='Redlash'||sizes[label[i]]<400))part[i*4+3]=0;
   let x0=width,y0=h,x1=0,y1=0;
   for(let i=3;i<part.length;i+=4)if(part[i]){
    const x=(i>>2)%width,y=Math.floor((i>>2)/width);
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   }
   const pw=x1-x0+1,ph=y1-y0+1;
   if(pw<1||ph<1)throw Error(name+' empty joint '+k);
   if(ax+pw>=atlasWidth){ay+=band+4;ax=2;band=0}
   const input=await sharp(part,{raw:{width,height:h,channels:4}}).extract({left:x0,top:y0,width:pw,height:ph}).png().toBuffer();
   layers.push({input,left:ax,top:ay});
   meta[state*10+k]=[ax,ay,pw,ph,x0,y0];
   band=Math.max(band,ph);ax+=pw+4;
  }
 }
 let sheet=sharp({create:{width:atlasWidth,height:ay+band+2,channels:4,background:'#0000'}}).composite(layers);
 if(name==='Coupling'){
  const [x,y,w,h]=meta[0];
  sheet=sharp(await sheet.png().toBuffer()).extract({left:x,top:y,width:w,height:h}).resize(192,192);
  meta[0]=[0,0,192,192,0,0];
 }
 await sheet.webp({quality:94,alphaQuality:100}).toFile(out+name+'.webp');
}
(async()=>{
 for(const name of Object.keys(cuts))await bake(name);
 await sharp(src+'Shuttle-Boarder-Rig.png').resize(480).webp({quality:96,alphaQuality:100}).toFile(out+'Boarder.webp');
 await sharp(src+'Rupture.png').resize(448,448).webp({quality:95,alphaQuality:100}).toFile(out+'Rupture.webp');
 fs.writeFileSync(out+'joints.js','// Generated by tools/build-exodus-bestias.cjs\nwindow.ExodusJoints='+JSON.stringify(manifest,null,1).replace(/\[\s+([0-9,\s]+)\]/g,(_,a)=>'['+a.replace(/\s/g,'')+']')+';\n');
 for(const name of ['Launch-Rail','Clear-Deck','Carrier-Nine','Reverse','Big-Sis']){
  await sharp(src+name+'.png').webp({quality:94}).toFile('assets/story/open-wide/'+name+'.webp');
 }
})();
