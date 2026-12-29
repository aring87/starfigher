/* Starfighter biomes. Each mission crosses several places, described by `zones`
 * in levels.js. This module only paints: it never moves, spawns or hurts anything,
 * and it keeps its own random numbers so a fight plays the same with or without it. */
(function(root){
  'use strict';
  // A local name: the painting loops below call this millions of times.
  const Math=globalThis.Math;
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const hash=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  const rgb=color=>[1,3,5].map(at=>parseInt(color.slice(at,at+2),16));
  const FAR_SPEED=.13,SEAM_SPEED=3.3,GRAIN=1.5,STRIP=1440;
  // The lamps reach most of the way across the field, so a glowing ship is
  // always seen first and its hull a moment later.
  const LAMP_REACH=780,LAMP_SPREAD=.43,LAMP_HALF=360;

  // A tight beam inside a wide spill, like a pair of landing lamps.
  function lamp(dx,dy){
    if(dx<=0||dx>=LAMP_REACH)return 0;
    const side=Math.abs(dy),fall=1-dx/LAMP_REACH,start=Math.min(1,dx/40);
    const spill=smooth(1.12-side/(15+dx*LAMP_SPREAD)),beam=smooth(1.25-side/(9+dx*.17));
    return clamp((spill*.66+beam*.5)*Math.pow(fall,.42)*start,0,1)
  }

  // ---- Painted rock, crystal and steel, drawn once per place -------------
  function chance(a,b,c){let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1440662683)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296}
  // Cracked cells whose columns repeat every STRIP, so a layer scrolls without a join.
  function cells(across,sy,seed){
    const sx=STRIP/across,out={edge:0,id:0,ox:0,oy:0},rows=Math.ceil(1200/sy)+4,px=new Float32Array(across*rows),py=new Float32Array(across*rows);
    for(let cy=0;cy<rows;cy++)for(let cx=0;cx<across;cx++){px[cy*across+cx]=.15+.7*chance(cx,cy,seed);py[cy*across+cx]=.15+.7*chance(cx,cy,seed+1)}
    return(x,y)=>{
      const ux=x/sx,uy=y/sy+2,gx=Math.floor(ux),gy=Math.max(1,Math.min(rows-2,Math.floor(uy)));let best=9,next=9,found=0;
      for(let j=-1;j<2;j++){
        const row=(gy+j)*across;
        for(let i=-1;i<2;i++){
          let cx=(gx+i)%across;if(cx<0)cx+=across;
          const at=row+cx,dx=ux-gx-i-px[at],dy=uy-gy-j-py[at],d=dx*dx+dy*dy;
          if(d<best){next=best;best=d;found=at;out.ox=dx;out.oy=dy}else if(d<next)next=d
        }
      }
      out.id=chance(found,7,seed+2);
      out.edge=Math.sqrt(next)-Math.sqrt(best);return out
    }
  }
  const textures={
    rock(seed){
      const big=cells(31,58,seed),small=cells(96,19,seed+7);
      return(x,y)=>{
        const b=big(x,y),be=b.edge;let v=.42+(b.id-.5)*.3-b.ox*.34-b.oy*.24;
        const q=small(x,y);v+=(q.id-.5)*.2-q.oy*.12;
        return be<.07?v*.42:q.edge<.1?v*.76:v
      }
    },
    crystal(seed){
      const c=cells(55,92,seed);
      return(x,y)=>{const q=c(x+y*.32,y);return q.edge<.08?.98:.38+(q.id-.5)*.42-q.ox*.62}
    },
    steel:seed=>(x,y)=>{
      const row=Math.floor(y/26),shift=chance(row,seed,1)*70,col=Math.floor((x+shift)/64),fx=(x+shift)/64-col,fy=y/26-row;
      let v=.36+(chance(col,row,seed)-.5)*.3-fy*.16;
      if(fx<.03||fy<.07)v*=.38;else if(fy<.15)v+=.2;
      if(chance(col,row,seed+3)>.72&&fx>.3&&fx<.7&&Math.floor(fy*9)%3===1)v*=.5;
      return v
    },
    // A whole cavern wall: boulders, dripstone columns and side tunnels.
    cavern(seed){
      const big=cells(15,128,seed),mid=cells(44,40,seed+5),grit=cells(130,14,seed+9),holes=[],columns=[];
      for(let i=0;i<5;i++)holes.push({x:(i+.2+.6*chance(i,1,seed))*STRIP/5,y:150+230*chance(i,2,seed),rx:62+66*chance(i,3,seed),ry:44+52*chance(i,4,seed)});
      for(let i=0;i<8;i++)columns.push({x:(i+.15+.7*chance(i,5,seed))*STRIP/8,w:15+22*chance(i,6,seed),waist:200+150*chance(i,7,seed),gap:chance(i,8,seed)>.45?0:40+70*chance(i,9,seed)});
      const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      return(x,y)=>{
        const wx=x+9*Math.sin(y*.031+seed),b=big(wx,y),be=b.edge;let v=.36+(b.id-.5)*.2-b.ox*.3-b.oy*.26;
        const m=mid(wx,y),me=m.edge;v+=(m.id-.5)*.16-m.ox*.12-m.oy*.12;
        const g=grit(x,y);v+=(g.id-.5)*.12;
        if(be<.05)v*=.4;else if(me<.08)v*=.72;
        for(const h of holes){
          const dx=near(x,h.x)/(h.rx*(1+.12*Math.sin(y*.09))),dy=(y-h.y)/(h.ry*(1+.14*Math.sin(x*.07))),d=Math.hypot(dx,dy);
          if(d<1)v=d<.62?.02+.05*(g.id):.05+.2*(d-.62)/.38*(dy>0?1.5:.6);
          else if(d<1.13)v+=dy>0?.26:-.12
        }
        for(const c of columns){
          const dx=near(x,c.x),away=Math.abs(y-c.waist);if(c.gap&&away<c.gap)continue;
          const width=c.gap?c.w*Math.min(1,Math.pow((away-c.gap)/130,.7)):c.w*(.42+Math.min(.9,Math.pow(away/210,1.5)));
          const wide=width+2.5*Math.sin(y*.13+c.x);
          if(Math.abs(dx)<wide){const u=dx/wide;v=.56-u*.34+(g.id-.5)*.16+.1*Math.sin(y*.2+Math.sin(y*.05)*3)*(1-Math.abs(u));if(u<-.72)v+=.2}
          else if(dx>0&&dx<wide+13)v*=.45
        }
        return v
      }
    },
    // Inside a dead carrier: ribs, bunks, pipes and stacked supplies. -1 is a tear
    // in the hull, open to whatever is painted outside.
    hold(seed){
      const grit=cells(150,12,seed),tears=[],bay=180;
      for(const [i,x] of [.125,.375,.875].entries())tears.push({x:x*STRIP,y:215+90*chance(i,2,seed),rx:84+22*chance(i,3,seed),ry:62+34*chance(i,4,seed),turn:6.28*chance(i,5,seed)});
      const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      return(x,y)=>{
        const col=Math.floor(x/bay),fx=x-col*bay,wall=Math.min(y,540-y),g=grit(x,y);let v,peel=0;
        for(const t of tears){
          const dx=near(x,t.x),dy=y-t.y,a=Math.atan2(dy/t.ry,dx/t.rx),d=Math.hypot(dx/t.rx,dy/t.ry)/(1+.15*Math.sin(a*5+t.turn)+.09*Math.sin(a*11+t.turn*2)+.05*Math.sin(a*23));
          if(d<1){
            // A few bent ribs still cross the hole.
            const rib=((x+dy*.18)%46+46)%46;if(rib<5&&d>.5+.4*chance(Math.floor(x/46),3,seed))return .3+(rib<1.6?.34:0);
            return -1
          }
          if(d<1.16)peel=Math.max(peel,1-(d-1)/.16)
        }
        const ribWidth=20+Math.max(0,96-wall)*.42,ribAt=Math.abs(fx-bay/2);
        if(ribAt<ribWidth/2+4){
          const u=(fx-bay/2)/(ribWidth/2+4);v=.5-u*.2+(g.id-.5)*.05;
          if(wall>150&&wall<158&&Math.abs(u)<.9)return 2+(Math.floor((x+y)/7)%2?.86:.05);
          if(u<-.8)v=.86;else if(u>.84)v=.08;else if(Math.abs(u)<.42&&Math.floor(y/30)%2===0&&y%30>6&&y%30<24)v=.1;
          else if(Math.abs(u)>.56&&Math.abs(u)<.7&&y%15<3)v+=.24
        }else{
          const px=Math.floor(x/45),py=Math.floor(y/36),ex=x-px*45,ey=y-py*36;
          v=.29+(chance(px,py,seed)-.5)*.13+(g.id-.5)*.06-ey*.0014;
          if(ex<1.6||ey<1.6)v=.07;else if(ey<3.4)v+=.09;
          // Bunks along the upper deck, all empty.
          if(y>112&&y<172){
            const slot=fx%30,row=(y-112)%30;v=.12+.05*(row/30);
            if(slot<3||row<3)v=.42-(slot<3?slot*.05:row*.05);else if(row>20&&slot>5&&slot<27)v=chance(Math.floor(x/30),Math.floor((y-112)/30),seed+3)>.4?(row<23?.84:.5):.18
          }
          if(y>172&&y<180)v=y<174?.82:.34;
          // A few reading lamps never went out.
          if(y>120&&y<160&&fx%30>12&&fx%30<18&&(y-112)%30>8&&(y-112)%30<12&&chance(Math.floor(x/30),Math.floor((y-112)/30),seed+6)>.86)return 2.92;
          // Pipes and a cable tray.
          for(const [top,deep] of [[78,11],[94,7],[366,9]])if(y>=top&&y<top+deep){const u=(y-top)/deep;v=u<.28?.6:.42-u*.3;if((x+top*7)%90<7)v+=.16}
          // Supplies that never arrived.
          if(y>392){
            for(let row=2;row>=0;row--){
              const size=46-row*3,cx=Math.floor((x+row*23)/size),bx=(x+row*23)-cx*size,base=540-52-row*40,top=base-38;
              if(chance(cx,row,seed+9)<.34+row*.22||y<top||y>base+(row?0:60))continue;
              const by=y-top;v=.36+(chance(cx,row,seed+4)-.5)*.18-by*.003;if(bx<2||by<2)v=.7;else if(bx>size-3||by>35&&by<38)v=.09;else if(Math.abs(by-18)<2.4)v=.12;else if(bx>7&&bx<17&&by>6&&by<13)v=.7;
              if(chance(cx,row,seed+5)>.7&&by>24&&by<30)return 2+.5
            }
          }
        }
        v-=clamp((wall<60?60-wall:0)/60,0,1)*.08;
        return peel?v*(1-peel*.55)+(peel>.74?.6:peel*.1):v
      }
    },
    // A working glasshouse with nobody in it: brick, tall slit windows, furnace mouths.
    glassworks(seed){
      const grit=cells(150,12,seed),bay=240;
      return(x,y)=>{
        const col=Math.floor(x/bay),fx=x-col*bay-bay/2,g=grit(x,y),row=Math.floor(y/15),shift=row%2*18,brick=Math.floor((x+shift)/36)%40,bx=(x+shift)%36,by=y-row*15;
        let v=.27+(chance(brick,row,seed)-.5)*.17+(g.id-.5)*.06-by*.005;if(bx<1.8||by<1.8)v=.09;
        if(y>484)v=y<488?.74:.2+(chance(Math.floor(x/60),Math.floor((y-484)/14),seed+2)-.5)*.1-((y-484)%14<2?.12:0);
        else if(col%2===0){
          const d=y<388?Math.hypot(fx/80,(388-y)/58):Math.abs(fx)/80;
          if(d<1){
            if((fx+80)%27<4.5||y>428&&y<433)return .1;
            return 2+clamp(.3+(1-d)*.42+(y-330)/420+.1*Math.sin(x*.21+Math.sin(y*.13)*2),0,.97)
          }
          if(d<1.24)v=((Math.atan2(388-y,fx)*7+40)%1<.12&&y<388||y>=388&&y%19<2)?.16:.66-(d-1)*1.3;
          else v+=.38*Math.max(0,1-(d-1.24)/1.15)
        }else if(y>104&&y<250&&Math.abs(fx)<74){
          const slit=(fx+74)%50;if(slit>8&&slit<42){const arch=y<124?Math.hypot((slit-25)/17,(124-y)/18):0;if(arch<1){if(Math.abs(slit-25)<1.6||(y-104)%36<3)return .08;return 2+.06+.26*(y-104)/146+.05*(g.id-.5)}v=.52}
          else v=.4
        }
        if(Math.abs(fx)>bay/2-14){const u=(bay/2-Math.abs(fx))/14*(fx<0?1:-1);v=.42-u*.2+(y%30<2?-.2:0)}
        if(y>284&&y<297)v=y<287?.82:y<291?.4:(x%20<3?.14:.3);
        return v
      }
    },
    // Inside the furnace itself: great fire blocks, hot in patches and hotter toward the floor.
    crucible(seed){
      const patch=cells(9,180,seed),grit=cells(60,40,seed+5),ports=[.1,.27,.43,.6,.77,.93].map((x,i)=>({x:x*STRIP,y:196+30*chance(i,1,seed),r:30+12*chance(i,2,seed)}));
      return(x,y)=>{
        const rib=STRIP/6,rx=Math.abs(x-(Math.floor(x/rib)+.5)*rib),arch=rx>rib/2-20;
        const row=Math.floor(y/36),shift=(row&1)*40,brick=Math.floor((x+shift)/80)%24,bx=(x+shift)%80,by=y-row*36,p=patch(x,y),g=grit(x,y);
        const heat=clamp((y-150)/370,0,1),spot=clamp(1-Math.hypot(p.ox||0,p.oy||0)*1.15,0,1)*(p.id>.45?1:.35),warm=clamp(heat*.7+spot*heat*.8,0,1);
        for(const h of ports){
          const d=Math.hypot(x-h.x,y-h.y)/h.r;
          if(d<1)return d>.86?.08:2+clamp(1-d*.62+.06*Math.sin(y*.4+x*.17),0,.97);
          if(d<1.34)return .7-(d-1)*1.3;
          if(d<2.3&&!arch){const glow=.34*(1-(d-1.34)/.96);if(bx>=3&&by>=3)return clamp(.16+.2*heat+glow+(chance(brick,row,seed)-.5)*.1,0,.95)}
        }
        if(arch){const u=(rib/2-rx)/20;return u<.14?.06:clamp(.3+.3*(1-u)+.28*heat-(y%36<3?.2:0)+(g.id-.5)*.06,0,.9)}
        if(bx<3||by<3)return warm>.56?2+clamp((warm-.5)*1.15,0,.86):.05;
        const rim=by<6?.1:by>32?-.07:0;
        return clamp(.14+.36*warm+rim+(chance(brick,row,seed)-.5)*.13+(g.id-.5)*.05,.02,.93)
      }
    },
    // Steel that something has grown through. Values from 2 up use the hot colors.
    infested(seed){
      const plate=textures.steel(seed),vein=cells(21,74,seed+3),fine=cells(58,30,seed+6);
      return(x,y)=>{
        const wx=x+10*Math.sin(y*.05+seed),e=vein(wx,y+8*Math.sin(x*.03)).edge,f=fine(wx,y).edge;
        if(e<.055)return 2+.45+.5*(1-e/.055);if(e<.13)return 2+.12+.3*(1-(e-.055)/.075);if(f<.05&&e<.3)return 2.2;
        return plate(x,y)*(e<.24?.6:1)
      }
    },
    // Wet muscle in long strands, with a lit gland here and there.
    flesh(seed){
      const strand=cells(24,150,seed),fine=cells(64,58,seed+4),knot=cells(17,88,seed+9);
      return(x,y)=>{
        const wx=x+16*Math.sin(y*.021+seed)+6*Math.sin(y*.07),k=knot(x,y+9*Math.sin(x*.05)),gland=k.id>.86?Math.hypot(k.ox,k.oy*.8):1;
        if(gland<.27)return gland>.22?.1:2+.96*(1-gland/.22);
        const s=strand(wx,y+12*Math.sin(x*.02)),id=s.id,oy=s.oy;if(s.edge<.04)return .05;
        return clamp(.4+(id-.5)*.24-oy*.3+.1*Math.sin(y*.17+id*9)-(fine(wx,y).edge<.08?.15:0)+(gland<.36?.14:0),.03,.97)
      }
    },
    // A drowned hillside: weathered rock with coral grown over it in patches.
    reef(seed){
      const stone=textures.rock(seed),patch=cells(26,64,seed+3),twig=cells(120,13,seed+8);
      return(x,y)=>{
        const p=patch(x+8*Math.sin(y*.06),y),id=p.id,edge=p.edge,v=stone(x,y);if(id<.6||edge<.12)return v*(edge<.12&&id>=.6?.6:1);
        const q=twig(x,y);return q.edge<.13?v*.5:2+clamp(.34+(id-.8)*1.1-q.oy*.5-q.ox*.3,0,.97)
      }
    },
    // The side of a sea trench: worn ledges, chimneys, and the bones of something enormous.
    abyss(seed){
      const big=cells(14,150,seed),mid=cells(52,28,seed+5),grit=cells(150,12,seed+9),stacks=[],turn=Math.PI*2/STRIP;
      for(let i=0;i<7;i++)stacks.push({x:(i+.15+.7*chance(i,1,seed))*STRIP/7,tall:96+150*chance(i,2,seed),w:15+13*chance(i,3,seed),s:i});
      const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      const from=.1*STRIP,to=.56*STRIP,spine=x=>158+34*Math.sin((x-from)/(to-from)*Math.PI)*-1+10*Math.sin(x*.021);
      return(x,y)=>{
        const ledge=y+16*Math.sin(x*turn*3+seed)+9*Math.sin(x*turn*8+seed*2)+4*Math.sin(x*turn*23),step=Math.floor(ledge/58),f=ledge/58-step,b=big(x,y);
        let v=.3+(b.id-.5)*.2-b.ox*.2+(chance(step,1,seed)-.5)*.1;if(b.edge<.045)v*=.5;
        const m=mid(x,y);v+=(m.id-.5)*.14-m.ox*.12-m.oy*.12;if(m.edge<.08)v*=.76;const g=grit(x,y);v+=(g.id-.5)*.1;
        v+=f<.13?.24*(1-f/.13):f>.8?-.16*(f-.8)/.2:0;
        // Old bones, half in the wall.
        if(x>from&&x<to){
          const back=spine(x),u=(x-from)/(to-from),dy=y-back;
          const knob=Math.abs(((x-from)%34)-17);
          if(Math.abs(dy)<8+(knob<10?4:0)-5*u)return 4+clamp(.62-dy*.03-(knob>14?.3:0)+(g.id-.5)*.14,.06,.96);
          for(let k=-1;k<3;k++){
            const root=from+(Math.floor((x-from)/52)+k)*52+14;if(root<from+20||root>to-120)continue;
            const rise=(y-spine(root))/(170-60*Math.abs((root-from)/(to-from)-.42)*2);if(rise<0||rise>1||chance(Math.round((root-from)/52),4,seed)<.12&&rise>.45)continue;
            const at=root-44*Math.sin(rise*2.7),half=5.4*(1-rise*.62);if(Math.abs(x-at)<half)return 4+clamp(.56-(x-at)/half*.26-rise*.16+(g.id-.5)*.12,.05,.96)
          }
        }
        // The skull it ends in: a high brow, a long snout and a jaw that has dropped open.
        {const dx=x-to-34,dy=y-spine(to)-10,grain=(g.id-.5)*.14;
          if(dx>-50&&dx<176&&Math.abs(dy)<100){
            const long=clamp((dx-10)/150,0,1),top=dx<12?-46*Math.sqrt(Math.max(0,1-Math.pow((dx-6)/52,2))):-46+30*Math.pow(long,.7)-5*Math.sin(long*9),low=dx<12?30*Math.sqrt(Math.max(0,1-Math.pow((dx-6)/52,2))):27-17*long;
            if(dx<166&&dy>top&&dy<low){
              if(Math.hypot((dx-4)/17,(dy+8)/15)<1)return .02;if(Math.hypot((dx-116)/10,(dy+9)/4.5)<1)return .05;
              if(dy>low-9&&dx>34&&Math.abs(((dx%13)+13)%13-6.5)>4.2)return .05;
              const rim=dy-top<5?.24:low-dy<5?-.2:0,brow=Math.hypot((dx-4)/25,(dy+10)/22)<1?.16:0;
              return 4+clamp(.5-dy*.007+rim+brow+(Math.abs(dy+3+dx*.04)<1.3&&dx>30?-.24:0)+grain,.05,.97)
            }
            const jaw=34+.3*(dx+8)+7*Math.sin(clamp((dx+8)/150,0,1)*Math.PI),deep=15-7*clamp(dx/150,0,1);
            if(dx>-14&&dx<146&&dy>jaw&&dy<jaw+deep){if(dy<jaw+7&&dx>32&&Math.abs(((dx%12)+12)%12-6)>3.8)return .05;return 4+clamp(.52-(dy-jaw)*.026+grain,.05,.96)}
          }}
        for(const c of stacks){
          const dx=near(x,c.x),up=540-y;if(up>c.tall)continue;
          const wide=c.w*(1.9-1.1*up/c.tall)+3*Math.sin(y*.16+c.s*2);
          // Built up in lumps, with heat showing through the cracks near the mouth.
          if(Math.abs(dx)<wide){
            const u=dx/wide,down=c.tall-up,lip=6+6*chance(Math.floor(dx/5),c.s,seed);v=.5-u*.34+(g.id-.5)*.3-(Math.abs((y+c.s*7+4*Math.sin(dx*.3))%17)<2.4?.16:0);
            if(down<lip)return down<lip-4?.05:.8-u*.3;if(down<lip+5&&Math.abs(u)<.74)return 2+.9-.5*Math.abs(u);
            const seamAt=Math.sin(up*.13+c.s)*5+Math.sin(up*.37+c.s*3)*2.4,hot=clamp(1-down/(c.tall*.5),0,1);if(hot>0&&Math.abs(dx-seamAt)<.8+2*hot)return 2+.22+.6*hot;if(hot>.35&&Math.abs(dx+seamAt*1.2+3)<1.1*hot)return 2+.2+.4*hot
          }
          else if(dx>0&&dx<wide+10)v*=.5
        }
        return clamp(v,.02,.96)
      }
    },
    // The bridge of the Ambassador's ship. The hull is torn away on one side, the crew
    // seats stand in their rows, and the middle of the deck has only four bolts in it.
    bridge(seed){
      const grit=cells(150,12,seed),bay=288,dais=720,tears=[{x:452,y:196,rx:206,ry:150,turn:.7},{x:1262,y:176,rx:104,ry:88,turn:2.9}];
      const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      // A crew seat, side on. Its foot stands on y=478.
      const seat=(dx,y)=>{
        const lean=(446-y)*.16;
        if(y>388&&y<446&&dx+lean>-17&&dx+lean<-6)return dx+lean<-14.4?.9:y<394?.86:y>414&&y<417?.2:.52;
        if(y>376&&y<390&&dx>-29&&dx<-16)return y<379?.92:.56;
        if(y>=440&&y<452&&dx>-17&&dx<21)return y<443?.94:y>449?.16:.5;
        if(y>=422&&y<426&&dx>-13&&dx<14)return .74;if(y>=426&&y<441&&dx>9&&dx<13)return .4;
        if(y>=452&&y<474&&dx>-3&&dx<5)return dx<-1?.7:.3;
        if(y>=474&&y<480&&dx>-16&&dx<18)return y<476?.8:.3;
        return -1
      };
      return(x,y)=>{
        const g=grit(x,y),mark=near(x,dais);let peel=0;
        // The deck comes first: nothing that tore the hull reached the floor.
        if(y>=478){
          const deep=(y-478)/62,row=Math.floor(Math.pow(deep,.7)*4),slant=(x-dais)/(1+deep*.5);
          let v=.3+(chance(Math.floor(((x%STRIP)+STRIP)%STRIP/72),row,seed)-.5)*.1+(g.id-.5)*.06;if(y<480.5)v=.8;
          if(Math.abs(((slant%72)+72)%72)<1.6)v*=.45;return v
        }
        if(y>=462&&Math.abs(mark)<172-(y<468?5:0))return y<464?.97:y<468?.62:y>475?.1:.34+(g.id-.5)*.05;
        // Seen a little from above: the clean round patch where a chair stood for years.
        if(y>=416&&y<462&&Math.abs(mark)<166-(462-y)*.8){
          for(const [bx,by] of [[-54,429],[54,429],[-68,450],[68,450]]){
            const ex=mark-bx,ey=y-by,d=Math.hypot(ex,ey*1.7),size=by>440?1.14:1;
            // The bolt itself: a bright six-sided head on a sheared stem.
            if(Math.abs(ex)<6.6*size&&ey<=-7*size&&ey>-14*size)return Math.abs(ex)>5.6*size||ey<-12.4*size?4.98:ex<-2?4.9:ex<2.4?4.74:4.5;
            if(Math.abs(ex)<3.4*size&&ey<=2&&ey>-8*size)return ex<-.6?4.72:4.36;
            if(d<15*size)return d>12.4*size?4.66:.02;
            // The deck tore and curled up around each one.
            if(d<27*size&&Math.sin(Math.atan2(ey*1.7,ex)*5+bx)>.4)return d<19*size?.92:d<23*size?.6:.12
          }
          const plate=Math.hypot(mark/100,(y-440)/19);
          if(plate<1)return plate>.95?.1:plate>.88?.66:.8-(y-422)*.004+(g.id-.5)*.05-(Math.abs(plate-.5)<.02?.16:0);
          return y<418.5?.8:.36-(y-416)*.002+(g.id-.5)*.07-(Math.abs(((mark%56)+56)%56)<1.5?.14:0)
        }
        // Snapped cables where it was wired in.
        for(const [bx,h,l] of [[-24,44,-20],[-9,26,12],[14,54,17],[30,30,-10]]){const up=440-y;if(up>0&&up<h+18&&Math.abs(mark-bx-l*Math.sin(up/(h+18)*2.2))<1.9)return up>h+13?4.92:mark-bx-l*Math.sin(up/(h+18)*2.2)<0?.74:.4}
        for(const [i,sx] of [60,204,330,930,1074,1390].entries()){const v=seat((i<3?1:-1)*near(x,sx),y);if(v!==-1)return v}
        for(const t of tears){
          const dx=near(x,t.x),dy=y-t.y,a=Math.atan2(dy/t.ry,dx/t.rx),d=Math.hypot(dx/t.rx,dy/t.ry)/(1+.13*Math.sin(a*5+t.turn)+.1*Math.sin(a*9+t.turn*2)+.05*Math.sin(a*21));
          if(d<1){
            const rib=((x+dy*.24)%72+72)%72;if(rib<6&&d>.44+.5*chance(Math.floor((x+dy*.24)/72),3,seed))return .26+(rib<1.8?.42:0);
            return -1
          }
          if(d<1.14)peel=Math.max(peel,1-(d-1)/.14)
        }
        const col=Math.floor(x/bay),fx=x-col*bay-bay/2;let v;
        if(y<74){
          v=.3+(chance(Math.floor(x/48),Math.floor(y/18),seed)-.5)*.1+(g.id-.5)*.05-(y%18<1.6?.16:0);
          if(y>66)v=y<69?.12:.76;if(Math.abs(fx)<62&&y>40&&y<52)v=chance(col,5,seed)>.5?4.8:.14
        }else if(Math.abs(fx)>bay/2-19){
          const u=(bay/2-Math.abs(fx))/19*(fx<0?1:-1);v=.56-u*.24+(g.id-.5)*.05;if(Math.abs(u)>.9)v=u<0?.92:.1;else if(Math.abs(u)<.34&&y%40>7&&y%40<33)v=.2
        }else if(y<300){
          // Tall round-headed windows. The glass that is left has cracked.
          const w=104,top=96,arch=y<top+58?Math.hypot(fx/w,(top+58-y)/58):Math.abs(fx)/w,low=y>282;
          if(arch<1&&!low&&y>top){
            if(Math.abs(fx)<2.4||Math.abs(y-206)<2)return .5;
            const hx=fx+34-68*chance(col,6,seed),hy=y-170-60*chance(col,7,seed),out=Math.hypot(hx,hy),turnAt=Math.atan2(hy,hx)/6.2832*9+9,arm=Math.floor(turnAt+.16*Math.sin(Math.floor(out/19)*2.7+col)),off=Math.abs(turnAt+.16*Math.sin(Math.floor(out/19)*2.7+col)-arm-.5)*out*.698;
            if(off<1&&out<46+74*chance(arm%9,col,seed)||Math.abs(out-24-5*Math.sin(arm*3))<.9&&arm%3!==1)return 4.78;if(out<8)return -1;
            return(Math.round(x/GRAIN)+Math.round(y/GRAIN))%2?-1:4+.1+.12*(1-(y-top)/190)
          }
          v=arch<1.09||low&&Math.abs(fx)<w*1.09&&y<290?(arch>1.055?.24:.86):.34+(chance(Math.floor(x/36),Math.floor(y/30),seed)-.5)*.1+(g.id-.5)*.05
        }else if(y<318)v=y<303?.9:y<307?.2:.46;
        else if(y<398){
          // Work stations. One screen in the whole room never went out.
          const desk=((x%96)+96)%96,sy=y-332;v=.36-(y-318)*.0016+(g.id-.5)*.05;
          if(desk<2)v=.1;else if(desk>12&&desk<84&&sy>0&&sy<34)v=desk<15||desk>81||sy<3||sy>31?.66:Math.floor(x/96)===9?4.5+.4*(Math.sin(desk*.7)*Math.sin(sy*.9)>.2?1:0):.07+(desk+sy*2>94&&desk+sy*2<104?.14:0);
          else if(y>374&&y<388&&desk>14&&desk<82&&desk%8<5)v=(y-374)%7<4?chance(Math.floor(x/8),Math.floor(y/7),seed)>.96?4.8:.54:.2;
          if(y>=394)v=.14
        }else v=.2+(chance(Math.floor(x/48),2,seed)-.5)*.07+(g.id-.5)*.05-(x%48<1.6?.1:0)+(y<402?.24:0);
        return peel?v>=4?v:v*(1-peel*.5)+(peel>.72?.6:peel*.1):v
      }
    },
    // Plated leaves and cable packed tight: a hedge that somebody built.
    thicket(seed){
      const leaf=cells(30,46,seed),small=cells(66,24,seed+5),turn=Math.PI*2/STRIP;
      return(x,y)=>{
        for(let k=0;k<3;k++){
          const off=((y+17*Math.sin(x*turn*(5+k*3)+k*2+seed)+k*47)%139+139)%139-70;
          if(Math.abs(off)<4.6)return Math.floor((x+k*31)/13)%4?.52-off*.075:.16
        }
        // Big leaves over small ones over shadow, each beaten out of one plate.
        for(const [grid,k,tone] of [[leaf,1,.5],[small,.8,.27]]){
          const q=grid(x,y),way=q.id*6.283,c=Math.cos(way),n=Math.sin(way),long=q.ox*c+q.oy*n*k,side=q.oy*k*c-q.ox*n,half=.33*(1-Math.pow(long/.62,2));
          if(Math.abs(side)>=half)continue;
          return Math.abs(side)<.035?tone+.3:half-Math.abs(side)<.05?tone-.22:tone+(q.id-.5)*.2-side*.6-long*.16
        }
        return .06+.05*Math.sin(x*.11+y*.07)
      }
    },
    // Steel plate under years of frost, with ice packed into every seam.
    frost(seed){
      const drift=cells(30,40,seed),fine=cells(110,11,seed+6);
      return(x,y)=>{
        const row=Math.floor(y/30),sx=x+(row%2?24:0)+row*7,col=Math.floor(sx/48),fx=sx-col*48,fy=y-row*30,d=drift(x+7*Math.sin(y*.05),y);
        if(d.id>.6&&d.edge>.1)return clamp(.72-d.oy*.4+(fine(x,y).id-.5)*.16,.4,.97);
        if(fx<1.8||fy<1.8)return .05;let v=.24+(chance(col,row,seed)-.5)*.13;if(fy<4)v+=.2;if(fx>44)v-=.08;
        if((fx>5&&fx<8||fx>40&&fx<43)&&(fy>5&&fy<8||fy>22&&fy<25))v=.56;
        return clamp(v+(d.id>.6?.18:0),.03,.97)
      }
    },
    // Inside a hollow crystal: long spears lean in from every side.
    geode(seed){
      const back=cells(27,96,seed),spears=[];
      for(let i=0;i<34;i++){
        const top=i%2,size=.35+.65*chance(i,1,seed),lean=(chance(i,2,seed)-.5)*1.15,length=95+215*size,len=Math.hypot(1,lean);
        spears.push({x:(i+chance(i,3,seed))*STRIP/34,y:top?-14:554,ux:lean/len,uy:(top?1:-1)/len,length,w:13+25*size*chance(i,4,seed)+6,tone:(chance(i,5,seed)-.5)*.2,cut:.1+.35*chance(i,6,seed)})
      }
      spears.sort((a,b)=>b.length-a.length);
      const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      return(x,y)=>{
        const q=back(x+y*.4,y),middle=1-Math.min(1,Math.abs(y-270)/250);
        let v=.2+(q.id-.5)*.2-q.ox*.16-middle*.12;if(q.edge<.05)v+=.12;
        for(const c of spears){
          const dx=near(x,c.x),dy=y-c.y,along=dx*c.ux+dy*c.uy;if(along<0||along>c.length)continue;
          const side=dx*c.uy-dy*c.ux,half=c.w*Math.min(1,(c.length-along)/(c.w*1.9));if(Math.abs(side)>half)continue;
          const u=side/half*(c.uy>0?1:-1),rise=along/c.length;
          v=(u<-.35?.66:u<c.cut?.46:.25)+c.tone+rise*.2+.05*Math.sin(along*.11+c.x);
          if(Math.abs(u+.35)<.05||Math.abs(u-c.cut)<.045)v+=.22;
          if(Math.abs(u)>.9)v=u<0?v+.22:v*.5
        }
        return v
      }
    }
  };
  // Dead ships adrift in the middle distance. Each returns a shade, or -1 for open space.
  function shipsOf(layer,seed,H){
    const count=layer.ships.length,list=layer.ships.map((ship,i)=>{
      const half=(ship.length||360)/2,tall=ship.tall||40,angle=ship.angle||0,bites=[];
      for(let k=0;k<(ship.bites||0);k++)bites.push({p:(-.72+1.5*(k+.2+.6*hash(seed+i,k))/ship.bites)*half,q:(hash(seed+i+3,k)>.5?-1:1)*tall*(.5+.5*hash(seed+i+5,k)),r:tall*(.4+.42*hash(seed+i+7,k))});
      return{...ship,half,tall,bites,cos:Math.cos(angle),sin:Math.sin(angle),cx:(ship.x??(i+.5)/count)*STRIP,cy:ship.y*H,s:seed+i*13,span:half+30,rise:Math.abs(Math.sin(angle))*half+tall*2.3}
    });
    const near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
    const shade=(ship,x,y)=>{
      const dx=near(x,ship.cx),dy=y-ship.cy;if(Math.abs(dx)>ship.span||Math.abs(dy)>ship.rise)return -1;
      let p=dx*ship.cos+dy*ship.sin;const q=-dx*ship.sin+dy*ship.cos;if(ship.flip)p=-p;
      const u=p/ship.half,tall=ship.tall;if(Math.abs(u)>1)return -1;
      const block=Math.floor(p/17),lump=chance(block,1,ship.s);
      let up=tall*(.8+.2*lump),down=tall*(.76+.24*chance(block,2,ship.s));
      if(u>.5){const taper=1-Math.floor((u-.5)*12)/12*1.45;up*=taper;down*=taper*.9}
      else if(u<-.66){up=tall*1.12;down=tall*1.06}else if(u<-.54){up*=.62;down*=.62}
      if(u>-.48&&u<-.16)up=tall*(u<-.36||u>-.24?1.42:1.9);
      if(u>-.33&&u<-.315)up=tall*2.25;
      if(u>.02&&u<.34)down=tall*1.28;
      if(q<-up||q>down)return -1;
      // The hull snapped here. Only the frames are left.
      const snap=(ship.snap??.12)*ship.half,gap=Math.abs(p-snap-7*Math.sin(q*.34)-4*Math.sin(q*.9)),width=ship.gap??17;
      if(gap<width){const rib=((p%11)+11)%11;return Math.abs(q)<tall*.72&&rib<2.6&&chance(Math.floor(p/11),4,ship.s)>.25||Math.abs(q+tall*.3)<1.7?.2:-1}
      let burn=0;
      for(const b of ship.bites){
        const a=Math.atan2(q-b.q,p-b.p),d=Math.hypot(p-b.p,q-b.q)/(b.r*(1+.1*Math.sin(a*7+b.r)+.06*Math.sin(a*13)));
        if(d<1)return d>.72&&chance(Math.floor(p/9),Math.floor(q/3),ship.s)>.6?.12:-1;
        if(d<1.3)burn=Math.max(burn,1-(d-1)/.3)
      }
      if(burn>.62)return 2+.35+.6*(burn-.62)/.38;
      const row=Math.floor((q+200)/12),fx=((p%27)+27)%27,fy=(q+200)-row*12;
      let v=.33+(chance(Math.floor(p/27),row,ship.s)-.5)*.17-q/tall*.13;
      if(fx<1.6||fy<1.4)v*=.45;else if(fy<2.8)v+=.07;
      if(u<-.9&&Math.abs(q)<tall*.9)v=Math.floor((q+200)/9)%3?.06:.36;
      if(u<.44&&u>-.52&&Math.abs(q+tall*.42)<2.2&&((p%9)+9)%9<4)v=chance(Math.floor(p/9),7,ship.s)>.84?.99:.07;
      if(width&&gap<width+7)v+=.18*(1-(gap-width)/7);
      // The planet shines from below, the stars from above.
      if(down-q<3.4)v=.86;else if(down-q<9)v+=.14;if(q+up<2.4)v=.66;
      return burn>.2?v*(1-burn*.7):v
    };
    return{list,at(x,y){for(const ship of list){const v=shade(ship,x,y);if(v!==-1)return v}return -1}}
  }
  // One sheet of blown glass, taller than a person and curved like a shell. Every
  // second pixel inside is left open, so whatever stands behind it shows through.
  function pane(dx,dy,w,h,x,y){
    const round=w*1.05,end=Math.abs(dy)-(h/2-round),half=end>0?w*Math.sqrt(Math.max(0,1-end*end/(round*round))):w;
    if(Math.abs(dy)>h/2||Math.abs(dx)>half)return -1;
    const u=dx/half;if(half-Math.abs(dx)<2.3||h/2-Math.abs(dy)<2)return .94;
    if(u>-.7&&u<-.52)return .84;if(u>-.42&&u<-.35||u>.56&&u<.63)return .58;
    return(Math.round(x/GRAIN)+Math.round(y/GRAIN))%2?-1:.14+.1*(1-u)+.16*(dy/h+.5)
  }
  const reachTo=(x,y,x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1,u=clamp(((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy),0,1);return Math.hypot(x-x1-u*dx,y-y1-u*dy)};
  // Somebody asleep, knees up, head bowed. Returns -1 outside, else 0 outline or hair,
  // 1 sleepwear, 2 sleepwear in the light, 3 skin.
  const SLEEPER=[[2,2.5,-.8,-4.4,7.6,-2],[3,2.3,9,-1.2,9.4,-.6],[2,4.5,-4.4,9.6,7.8,2.4],[3,2.3,4.2,16.6,8.2,17.2],[1,3.4,7.8,2.4,3.4,15.4]];
  function sleeper(a,b,fine=true){
    for(const [tone,r,x1,y1,x2,y2] of SLEEPER){const d=reachTo(a,b,x1,y1,x2,y2)-r;if(d<0)return fine&&d>-.85?0:tone}
    const dx=a-3.4,dy=b+12.8,head=Math.hypot(dx,dy*.94)-6.1;
    if(head<0)return head>-.8&&fine||dx*.9-dy*.3<-1.5||dy<-3.1-dx*.12?0:fine&&Math.abs(dy-.9-dx*.1)<.46&&dx>1.5&&dx<4.2?1:3;
    const body=reachTo(a,b,-2,-5,-4.6,9)-6.7;return body<0?fine&&body>-.85?0:a>-3.4+b*-.1?2:1:-1
  }
  // One pod, 17 by 30 at size 1. Shut, it is only a metal bud with light in the seams.
  function podShade(px,py,size,open,way=1,grown=1){
    const a=px/size,b=py/size;if(Math.abs(a)>20||b<-37||b>33)return -1;
    if(b<-27&&Math.abs(a)<6.5-(b+27)*-.3)return b<-34?.8:.5-a*.04;
    if(Math.abs(b)>=30)return -1;
    const half=17*Math.sqrt(1-b*b/900)*(b<0?.93:1);if(Math.abs(a)>half)return -1;
    const u=a/half;
    if(!open){
      if(Math.abs(Math.abs(u)-.36)<.07&&b>-21&&b<25)return 2.62+.25*(1-Math.abs(b)/30);
      return clamp((Math.abs(u)<.36?.5:.36)-u*.22-(b>18?.12:0)+(Math.abs(u)>.88?(u<0?.24:-.1):0),.04,.96)
    }
    // Four metal petals still hold it, above and below.
    if(b>17+7*Math.abs(Math.sin(u*3.1))||b<-20-5*Math.abs(Math.sin(u*3.1)))return clamp(.46-u*.26+(b>0?-.06:.1),.05,.95);
    if(half-Math.abs(a)<1.9)return u<0?4.97:4.74;
    if(u>-.74&&u<-.6&&b>-13&&b<9)return 4.98;
    const who=sleeper(a*way/grown,(b-(1-grown)*13)/grown,size>.95);if(who>=0)return 2+who/3*.995;
    return 4.46+.34*(1-Math.hypot(a/17,b/29))
  }
  // The colony's harvester, side on, walking left. The top of it never fits on the screen.
  const MACHINE={w:960,h:216,legW:84,legH:460};
  function machineBody(seed){
    const wear=cells(40,40,seed),hoppers=[330,548,766];
    return(x,y)=>{
      const cab=x<172;let low=cab?Math.min(176,176-(46-x)*1.7):x>890?122-(x-890)*1.2:122;
      let hopper=-1;for(const c of hoppers)if(y>=118&&y<160&&Math.abs(x-c)<58-(y-118)*.62)hopper=c;
      if(y>=low&&hopper<0){
        for(const c of [214,440,660,860])if(Math.abs(x-c)<2.6&&y<low+20||Math.hypot(x-c,y-low-22)<5)return Math.hypot(x-c,y-low-22)<3?4.9:.4;
        return -1
      }
      const q=wear(x,y),row=Math.floor(y/27),shift=chance(row,2,seed)*60,col=Math.floor((x+shift)/52),fx=x+shift-col*52,fy=y-row*27;
      let v=.36+(chance(col,row,seed)-.5)*.17-(y-60)/600+(q.id-.5)*.08;
      if(hopper>=0){v=.3-(x-hopper)*.003;if(y<123||y>155)v=.74;else if(Math.abs((x-hopper)%19)<1.6)v*=.5;return v}
      if(cab){
        // A lit cab, a lever, a seat. Nobody in it.
        const wx=x-52,wy=y-92,slope=wy<0?0:0;
        if(wx>=0&&wx<104&&wy>=0&&wy<54&&wx+wy*.5>14){
          if(wx<3||wx>100||wy<3||wy>50||wx+wy*.5<17.5||Math.abs(wx-72)<1.7)return .86;
          if(wx>45&&wx<52&&wy>13&&wy<45||wx>30&&wx<52&&wy>=36&&wy<44||wx>43&&wx<53&&wy>9&&wy<17)return 4.05;
          if(Math.abs(wx-24-(48-wy)*.22)<1.5&&wy>24||Math.hypot(wx-29.5,wy-23)<3)return 4.05;
          if(wx>76&&wy>30)return (Math.floor(wx/5)+Math.floor(wy/5))%3?4.05:4.95;
          return 4.55+.2*(1-wy/54)+slope
        }
        if(low-y<5)return .82
      }
      if(!cab&&y>100&&y<111)return((x+y)%30+30)%30<15?2.72:.07;
      if(!cab&&y>=112&&y<120&&x%64>24&&x%64<44)return 4.94;
      if(low-y<3)return .84;if(y<12)return .12;
      if(y>16&&y<32&&x>190&&x%22<13&&x<880)return .08;
      if(fx<1.6||fy<1.5)return v*.45;if(fy<3.2)v+=.13;
      if(fy>6&&fy<9&&(Math.abs(fx-6)<1.4||Math.abs(fx-46)<1.4))return .78;
      return q.edge<.05&&q.id>.6?v*.72:v
    }
  }
  function machineLeg(seed){
    return(x,y)=>{
      const dx=x-42,sole=MACHINE.legH;
      if(y>=sole-62){
        // The foot: three claws that close on the ground.
        const d=y-sole+62,half=20+d*.34;if(Math.abs(dx)>half)return -1;
        if(d>40&&Math.abs((((dx+half)/(half*2)*3)%1+1)%1-.5)>.5-(d-40)/70)return -1;
        if(d<4)return .86;if(d>9&&d<21)return((x+y)%16+16)%16<8?2.74:.07;
        return clamp(.46-dx/half*.3-(d>21&&d<24?.2:0)+(d>58?.2:0),.05,.95)
      }
      const knee=Math.hypot(dx,y-226);if(knee<30)return knee>26?.88:knee<7?4.92:knee<10?.1:clamp(.44-dx*.011,.05,.95);
      const upper=y<226,half=upper?14:23;
      if(!upper&&Math.abs(Math.abs(dx)-33)<3.4&&y>250&&y<380)return dx<0?.72:.34;
      if(!upper&&Math.abs(Math.abs(dx)-30)<9&&(y>=246&&y<253||y>=378&&y<386))return .56;
      if(Math.abs(dx)>half)return -1;
      const u=dx/half,ring=(y%38+38)%38;
      return ring<2?.1:ring<4.5?.72:clamp(.48-u*.32+(u<-.72?.2:0)-(upper?.08:0),.05,.95)
    }
  }
  // ---- The dreadnought that crossed Mara's moon --------------------------
  // Claws first, then a body wide enough to put out the whole sky.
  const SHAPE={w:2040,h:600,rim:900};
  function shapeShade(seed){
    const plate=cells(19,64,seed),small=cells(52,30,seed+7),arms=[
      [[1010,120],[640,-60],[250,96],62],[[960,190],[520,70],[60,262],74],[[980,300],[560,250],[330,372],54],
      [[960,380],[480,380],[20,470],78],[[1010,470],[640,500],[300,592],58],[[1080,60],[820,-70],[560,10],44]
    ].map(([a,b,c,w],n)=>{
      const beads=[];for(let i=0;i<=26;i++){const u=i/26,v=1-u;beads.push({x:v*v*a[0]+2*v*u*b[0]+u*u*c[0],y:v*v*a[1]+2*v*u*b[1]+u*u*c[1],r:Math.max(1.4,w*.5*Math.pow(v,.72)*(1+.13*Math.sin(i*1.9+n)))})}
      const xs=beads.map(b=>b.x),ys=beads.map(b=>b.y);return{beads,x0:Math.min(...xs)-6,x1:Math.max(...xs)+w,y0:Math.min(...ys)-w,y1:Math.max(...ys)+w}
    });
    const edge=y=>SHAPE.rim-40+46*Math.sin(y*.013+1)+20*Math.sin(y*.047+2)+Math.pow(Math.abs(y/SHAPE.h-.5)*2,2)*150;
    return(x,y)=>{
      let best=1,tilt=0,joint=0;
      for(const arm of arms){
        if(x<arm.x0||x>arm.x1||y<arm.y0||y>arm.y1)continue;
        for(let i=1;i<arm.beads.length;i++){
          const p=arm.beads[i-1],q=arm.beads[i],dx=q.x-p.x,dy=q.y-p.y,u=clamp(((x-p.x)*dx+(y-p.y)*dy)/(dx*dx+dy*dy),0,1),r=p.r+(q.r-p.r)*u,cy=p.y+dy*u,d=Math.hypot(x-p.x-dx*u,y-cy)/r;
          if(d<best){best=d;tilt=(y-cy)/r;joint=i%4===0&&u<.3?1:0}
        }
      }
      if(best<1)return tilt<-.7?.93:clamp(.34-tilt*.34-joint*.2-(best>.9?.12:0),.04,.9);
      const inside=x-edge(y);if(inside<0)return -1;
      if(inside<5)return .9;
      const c=plate(x+10*Math.sin(y*.03),y),e=c.edge,id=c.id,oy=c.oy,f=small(x,y).edge;
      if(e<.045&&id>.7)return 2+.1+.8*(1-e/.045);if(e<.08)return .03;
      return clamp(.27+(id-.5)*.2-oy*.36-(f<.07?.1:0)+(inside<40?.2*(1-inside/40):0),.04,.85)
    }
  }
  function buildShape(look,seed){
    const ramp=look.colors.map(rgb),hot=look.hot.map(rgb),shade=shapeShade(seed);
    return rowRaster(Math.round(SHAPE.w/GRAIN),Math.round(SHAPE.h/GRAIN),(data,py,offset,width)=>{
      for(let px=0;px<width;px++){
        const v=shade(px*GRAIN,py*GRAIN);if(v<=-1)continue;
        const tone=v>=2?hot:ramp,top=tone.length-1,step=clamp(v>=2?v-2:v,0,.999)*top,low=Math.floor(step),c=tone[Math.min(top,low+(step-low>.5?1:0))],at=offset+px*4;
        data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
      }
    },true)
  }
  // One lopsided organ in a cage of its own vessels.
  const CORE={w:360,h:300,cy:176};
  function coreShade(seed){
    const vein=cells(29,40,seed),fine=cells(13,17,seed+3),tubes=[];
    for(let i=0;i<9;i++){const side=(i-4)/4;tubes.push({x0:side*34+(hash(i,seed)-.5)*14,y0:112+Math.abs(side)*26,x1:side*170+(hash(i,seed+1)-.5)*30,bend:side*30+(hash(i,seed+2)-.5)*60,w:5+7*hash(i,seed+4)})}
    return(px,py)=>{
      const x=px-CORE.w/2,y=py,dy=y-CORE.cy,dx=x+dy*.16,a=Math.atan2(dy,dx),d=Math.hypot(dx/(dy>0?1-dy/210:1),dy/(dy>0?1.28:.94))/(62*(1+.07*Math.sin(a*3+1)+.05*Math.sin(a*5+2)+.03*Math.sin(a*9)));
      if(d<1){
        const v=vein(x+9*Math.sin(y*.05),y+7*Math.sin(x*.06)),f=fine(x,y),edge=v.edge;
        if(d>.95)return .03;const deep=clamp(.6-d*.42-(dx*.5+dy*.55)/200+(v.id-.5)*.08-(f.edge<.12?.06:0),.1,.6);
        // Bright vessels over dark muscle.
        return edge<.05?clamp(1.05-d*.42,.55,.99):edge<.1?deep*.55:deep
      }
      let best=-1;
      for(const t of tubes){
        if(y>t.y0+8)continue;const u=clamp(1-y/t.y0,0,1),cx=t.x0+(t.x1-t.x0)*u*u+t.bend*u*(1-u),half=t.w*(1-.35*u),q=(x-cx)/half;if(Math.abs(q)>1)continue;
        const ring=((y+t.x0*3)%17+17)%17<2.4;best=Math.abs(q)>.8?.04:clamp(.44-q*.3-(ring?.16:0)-u*.2,.08,.6)
      }
      return best
    }
  }
  function buildCore(look,seed){
    const shade=coreShade(seed),paint=colors=>{const ramp=colors.map(rgb),top=ramp.length-1;return rowRaster(Math.round(CORE.w/GRAIN),Math.round(CORE.h/GRAIN),(data,py,offset,width)=>{for(let px=0;px<width;px++){const v=shade(px*GRAIN,py*GRAIN);if(v<0)continue;const step=clamp(v,0,.999)*top,low=Math.floor(step),c=ramp[Math.min(top,low+(step-low>.5?1:0))],at=offset+px*4;data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255}})};
    return{live:paint(look.live),still:paint(look.still)}
  }
  const nearBy=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
  // Things built in rows. Like the ships, each returns a shade or -1. Glass uses 4 and up.
  // ---- A sun, and the bell that hangs in front of it -----------------------
  const STAR=320,BELL={w:330,h:486,top:96,tall:262};
  function starShade(seed){
    const big=cells(31,44,seed),fine=cells(96,15,seed+3),R=STAR/2-10;
    return(px,py)=>{
      const x=px-STAR/2,y=py-STAR/2,d=Math.hypot(x,y)/R;if(d>1)return -1;
      // Foreshorten the surface, so it reads as a ball and not a plate.
      const z=Math.sqrt(1-d*d),k=1/(.42+.58*z),c=big(400+x*k+9*Math.sin(y*.05),400+y*k+9*Math.sin(x*.04)),f=fine(400+x*k,400+y*k);
      return clamp(.3+.62*z-(c.edge<.09?.17:0)-(f.edge<.13?.07:0)+(c.id-.5)*.14+(c.id>.95?-.3:0),.02,.98)
    }
  }
  function buildStar(look,seed){
    const ramp=look.colors.map(rgb),top=ramp.length-1,shade=starShade(seed),size=Math.round(STAR/GRAIN);
    return rowRaster(size,size,(data,py,offset,width)=>{for(let px=0;px<width;px++){const v=shade(px*GRAIN,py*GRAIN);if(v<0)continue;const step=v*top,low=Math.floor(step),c=ramp[Math.min(top,low+(step-low>.5?1:0))],at=offset+px*4;data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255}})
  }
  // The sun's own crown: long uneven rays, seen best when something covers the rest.
  function buildCorona(look,seed){
    const size=300,[r,g,k]=rgb(look.corona),ray=(a,n,s)=>.5+.5*Math.sin(a*n+hash(seed,s)*6.28);
    return rowRaster(size,size,(data,py,offset,width)=>{for(let px=0;px<width;px++){
      const x=px-size/2+.5,y=py-size/2+.5,d=Math.hypot(x,y)/(size/2);if(d>1||d<.2)continue;const a=Math.atan2(y,x);
      const long=.36+.26*ray(a,3,1)*ray(a,5,2)+.16*ray(a,11,3)*ray(a,17,4)+.1*ray(a,31,5)*ray(a,43,6),u=clamp((d-.26)/long,0,1),v=Math.pow(1-u,2.1)*(.62+.38*ray(a,59,7)*ray(a,83,8)),at=offset+px*4,white=Math.pow(v,1.6);
      data[at]=r+(255-r)*white;data[at+1]=g+(255-g)*white;data[at+2]=k+(255-k)*white;data[at+3]=255*Math.min(1,v)*Math.min(1,(1-d)*6)
    }})
  }
  // Half the width of the bell at one height, from its crown (0) to its lip (1).
  const bellHalf=v=>v<.1?22+30*Math.sqrt(v/.1):52+16*Math.pow((v-.1)/.9,.8)+34*Math.pow(clamp((v-.62)/.38,0,1),2.1);
  function bellShade(seed){
    const plate=cells(44,30,seed),links=(dx,y,wide)=>{const p=((y%17)+17)%17,turn=Math.floor(y/17)%2,rx=turn?2.4:wide,q=Math.hypot(dx/rx,(p-8.5)/9.4);return q<1&&q>(turn?.1:.52)?(dx<0?.92:.6):-1};
    return(px,py)=>{
      const x=px-BELL.w/2,y=py,v=(y-BELL.top)/BELL.tall;
      // The horned crest looks the way it is going, like the thing that is coming.
      if(y>BELL.top-62&&y<BELL.top+60){
        const up=BELL.top+44-y,tip=x+30+up*.05;if(up>0&&up<104){const wide=17*(1-up/104);if(Math.abs(tip-up*.62+8)<wide)return Math.abs(tip-up*.62+8)>wide-2.6?.97:.36}
        const beak=(x+96)/52,by=Math.abs(y-BELL.top-34-10*beak);if(beak>0&&beak<1&&by<15*beak)return by>15*beak-2.4?.97:beak>.5&&by<3.4?2.9:.3
      }
      if(y<BELL.top+4){const c=links(x-6,y,8);if(c>0)return c}
      if(v>=0&&v<=1){
        const half=bellHalf(v),q=Math.abs(x)/half;
        if(q<=1){
          const gap=(1-q)*half;if(gap<2.8)return .98;if(gap<6)return .7;
          if(v>.86&&v<.885||v>.95&&v<.97||v>.16&&v<.18)return .74;
          const u=x/half,slot=Math.abs(Math.abs(u)-.46)<.1&&v>.34&&v<.62&&(v-.34)%.07>.012;if(slot)return 2+.4+.5*(1-Math.abs(v-.48)/.16);
          const p=plate(400+x,400+y);return clamp(.26-u*.07+(p.id-.5)*.12-(p.edge<.06?.16:0)+(1-v)*.06,.03,.5)
        }
      }
      if(v>1&&v<1.14){const c=Math.hypot(x/19,(v-1.03)*BELL.tall/24);if(c<1)return c>.84?.95:2.5}
      // Three blades on chains.
      for(const [cx,from,to] of [[-122,.1,1.02],[128,.16,1.12],[0,1.12,1.32]]){
        const top=BELL.top+from*BELL.tall,end=BELL.top+to*BELL.tall,swing=cx?Math.sign(cx)*(-46+46*clamp((y-top)/70,0,1)):0,dx=x-cx-swing;
        if(y>=top&&y<end){const c=links(dx,y,6);if(c>0)return c}
        const bx=x-cx,by=y-end,d=Math.hypot(bx,by),inner=Math.hypot(bx,by+17);if(by>-8&&d<34&&inner>33)return d>31||inner<35?.97:.4;if(d<9)return d>6.8?.95:2.8
      }
      return -1
    }
  }
  function buildBell(look,seed){
    const ramp=look.colors.map(rgb),hot=look.hot.map(rgb),shade=bellShade(seed);
    return rowRaster(Math.round(BELL.w/GRAIN),Math.round(BELL.h/GRAIN),(data,py,offset,width)=>{for(let px=0;px<width;px++){const v=shade(px*GRAIN,py*GRAIN);if(v<0)continue;const tone=v>=2?hot:ramp,top=tone.length-1,step=clamp(v>=2?v-2:v,0,.999)*top,low=Math.floor(step),c=tone[Math.min(top,low+(step-low>.5?1:0))],at=offset+px*4;data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255}})
  }
  // ---- A black hole, and the clockwork somebody built to watch it ----------
  // Every pixel of the bright disk remembers which ring it is on and where on that ring.
  // A frame only turns the rings, the inner ones faster, so the light really flows.
  const HOLE={r:69,w:528,h:340},BANDS=40,AROUND=256;
  function buildHole(look,seed){
    const {r,w,h}=HOLE,canvas=canvasOf(w,h),brush=canvas.getContext('2d'),image=brush?.createImageData?.(w,h);if(!image?.data?.length)return null;
    const flow=new Float32Array(BANDS*AROUND),at=[],band=[],turn=[],gain=[],lean=look.lean??-.2,c=Math.cos(lean),n=Math.sin(lean),flat=.19;
    for(let b=0;b<BANDS;b++)for(let a=0;a<AROUND;a++){
      let v=0;for(const [k,part] of [[6,.34],[14,.3],[33,.22],[64,.14]]){const u=a/AROUND*k,i=Math.floor(u),f=smooth(u-i),row=b>>(k<10?2:k<20?1:0);v+=part*(chance(i%k,row,seed+k)*(1-f)+chance((i+1)%k,row,seed+k)*f)}
      flow[b*AROUND+a]=v
    }
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const x0=(px-w/2+.5)/r,y0=(py-h/2+.5)/r,x=x0*c+y0*n,y=-x0*n+y0*c,d=Math.hypot(x,y),i=py*w+px;let power=0,ring=0,way=0;
      const put=(p,u,a)=>{if(p>power){power=p;ring=clamp(Math.floor(u*BANDS),0,BANDS-1);way=a}},bright=clamp(1-.3*x/1.5,.5,1.4);
      // The near half of the disk crosses in front. The far half is bent up over the top, and a little of it under.
      const z=y/flat,far=Math.hypot(x,z),front=y>0;
      if(far>1.5&&far<3.7&&(front||d>1.02)){const u=(far-1.5)/2.2;put(Math.pow(1-u,1.25)*smooth(u/.05)*bright*1.02,u,Math.atan2(z,x))}
      if(d>1.03&&!(front&&power>.12)){const high=-y/d,edge=high>0?1.5+.3*high:1.22+.28*Math.max(0,1+high*2.2),u=(d-1.03)/(edge-1.03);if(u<1)put(Math.pow(1-u,.95)*smooth(u/.07)*(high>-.2?.98:.6)*bright,u*.5,Math.atan2(y,x))}
      if(d>.975&&d<1.045&&!(front&&power>.3))put(1.25,0,Math.atan2(y,x));
      if(power>.02){at.push(i);band.push(ring);turn.push(Math.floor((way/6.28318+1)*AROUND)%AROUND);gain.push(power)}
      else if(d<1){image.data[i*4]=2;image.data[i*4+1]=1;image.data[i*4+2]=5;image.data[i*4+3]=255}
    }
    return{canvas,brush,image,flow,at:Int32Array.from(at),band:Uint8Array.from(band),turn:Uint8Array.from(turn),gain:Float32Array.from(gain),ramp:look.colors.map(rgb),shift:new Float32Array(BANDS),drawn:null}
  }
  function turnHole(hole,time){
    const now=Math.floor(time*24);if(hole.drawn===now)return;hole.drawn=now;
    const {image:{data},flow,at,band,turn,gain,ramp,shift}=hole,top=ramp.length-1;
    for(let b=0;b<BANDS;b++)shift[b]=now/24*34*Math.pow(1+b/BANDS*1.7,-1.5);
    for(let k=0;k<at.length;k++){
      const i=at[k],o=i*4,b=band[k],u=turn[k]-shift[b],p=Math.floor(u),a=flow[b*AROUND+(p&255)];
      const signal=a+(flow[b*AROUND+((p+1)&255)]-a)*(u-p);
      const v=gain[k]*(.38+.94*signal),shade=clamp(v*(top+1)-.54,0,top),lo=Math.floor(shade);
      const cold=ramp[lo],hot=ramp[Math.min(lo+1,top)],f=shade-lo;
      for(let j=0;j<3;j++)data[o+j]=cold[j]+(hot[j]-cold[j])*f;
      data[o+3]=Math.min(255,v*1050)
    }
    hole.brush.putImageData(hole.image,0,0)
  }
  // One wheel of the clock. It is drawn live, because it still ticks.
  function gearShade(teeth,spokes,seed){
    return(x,y)=>{
      const d=Math.hypot(x,y),turn=Math.atan2(y,x)/6.28318+1,k=turn*teeth%1,edge=k>.24&&k<.76?1:.9;if(d>edge)return -1;
      if(d>edge-.026||k>.2&&k<.8&&d>.9&&(k<.27||k>.73))return .93;
      if(d>.75){const slot=Math.floor(turn*24),f=turn*24-slot;return d<.775?.7:f<.05?.14:Math.hypot(d-.83,(f-.5)*.2)<.022?.86:.34+(chance(slot,3,seed)-.5)*.16}
      if(d>.25){const s=(turn*spokes%1-.5)*6.28318/spokes*d,wide=.05+.03*(1-d);return Math.abs(s)<wide?Math.abs(s)>wide-.018?.74:.36:-1}
      return d>.222?.9:d<.05?.06:d<.085?.8:.3+(1-d)*.06
    }
  }
  function buildGear(look,g,seed){
    const ramp=look.colors.map(rgb),shade=gearShade(g.teeth||22,g.spokes||5,seed),size=Math.round(g.r*2/GRAIN);
    return rowRaster(size,size,(data,py,offset,width)=>{for(let px=0;px<width;px++){const v=shade((px+.5)/width*2-1,(py+.5)/width*2-1);if(v<0)continue;const step=clamp(v,0,.999)*(ramp.length-1),low=Math.floor(step),c=ramp[Math.min(ramp.length-1,low+(step-low>.5?1:0))],at=offset+px*4;data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255}})
  }
  // One blade of the shell that closes around the last light. It points down, toward the middle.
  const PETAL={w:96,h:190};
  function buildPetal(look,seed){
    const ramp=look.colors.map(rgb),edge=rgb(look.edge);
    return raster(PETAL.w,PETAL.h,(data,w,h)=>{for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const u=py/h,x=px-w/2+.5,half=(w/2-2)*(u<.24?.62+.38*smooth(u/.24):Math.pow(1-(u-.24)/.76,.72)),lean=7*Math.sin(u*2.6);
      const q=(x-lean)/Math.max(1,half);if(Math.abs(q)>1||half<1)continue;
      const rib=Math.floor(u*13),k=u*13-rib,rim=half*(1-Math.abs(q));let v=.3-q*.2+(chance(rib,Math.floor(q*3),seed)-.5)*.12;
      if(k<.13)v=.08;else if(k<.24)v+=.2;
      if(Math.abs(q)<.09)v=.62;if(rim<2.2)v=q<0?.98:.7;
      const at=(py*w+px)*4,hot=rim>=2.2&&rim<4.6&&u>.3,c=hot?edge:ramp[clamp(Math.round(clamp(v,0,1)*(ramp.length-1)),0,ramp.length-1)];data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
    }})
  }
  // A Bestia seen from the side, far off: a hooked wing, a spine, one pale eye. It looks to the left.
  const SWARM={w:64,h:44};
  function buildSwarm(look){
    const ramp=look.colors.map(rgb);
    return raster(SWARM.w,SWARM.h,(data,w,h)=>{for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const x=px-w/2+.5,y=py-h/2+.5,u=(x+30)/60;let v=-1;
      const body=u>0&&u<1?5.6*Math.pow(Math.sin(Math.pow(u,.62)*Math.PI),.8):0,mid=2+1.6*Math.sin(u*5);if(Math.abs(y-mid)<body)v=y<mid-body+1.5?.95:.26-(y-mid)*.03;
      for(const side of [-1,1]){const k=(side*(y-2))/20;if(k>0&&k<1){const root=-14+29*Math.pow(k,.8)*(side<0?1:.86),wide=21*(1-k)+2,q=(x-root)/wide;if(q>0&&q<1)v=q<.14?.95:((x+y*side)%6+6)%6<1.3?.5:.2}}
      if(x<-22&&Math.abs(y-mid)<3.4&&x>-27)v=Math.hypot(x+24.2,y-mid+.4)<1.7?3:v;
      if(v<0)continue;const c=v>=3?rgb(look.eye):ramp[Math.min(ramp.length-1,Math.round(clamp(v,0,1)*(ramp.length-1)))],at=(py*w+px)*4;data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
    }})
  }
  const scenes={
    // The rings of an observatory as big as a moon, once one clock. Most of it has been pulled away.
    orrery(layer,seed){
      const list=layer.rings.map((g,i)=>({...g,x:g.x*STRIP,y:g.y*540,seed:seed+i*41}));
      const one=(g,dx,dy)=>{
        const d=Math.hypot(dx,dy),turn=(Math.atan2(dy,dx)/6.28318+1)%1,part=Math.floor(turn*12),wide=g.w||18,off=d-g.r;
        for(const [a,long,girth] of g.hands||[]){const along=dx*Math.cos(a)+dy*Math.sin(a),side=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a)),u=along/(g.r*long);if(u>-.16&&u<1){const half=girth*(u<0?1.3:u>.72?(1-u)*3.4+.12:.55+.5*u);if(side<half)return side>half-1.8?.96:.4}}
        if(Math.abs(off)<wide/2){
          const f=turn*12-part;if(chance(part,3,g.seed)<(g.broken??.24)&&f>.06+.05*chance(Math.floor(off/3),part,g.seed)&&f<.95-.05*chance(Math.floor(off/3),part,g.seed+1))return -1;
          if(Math.abs(off)>wide/2-2.2)return off>0?.96:.52;
          const slot=Math.floor(turn*60),k=turn*60-slot;if(slot%5===0&&k<.5&&Math.abs(off)<wide*.3)return 2.7;if(k<.14)return .74;
          return clamp(.36-dy/d*.16-dx/d*.1+(chance(slot,5,g.seed)-.5)*.1,.05,.8)
        }
        if(Math.abs(d-g.r*.76)<1.7&&chance(part,7,g.seed)>.34)return .62;
        if(d<g.r*.76&&Math.abs((turn*4%1-.5))*6.28318/4*d<1.6&&chance(Math.floor(turn*4),9,g.seed)>.3)return .4;
        return d<13?d>9.6?.96:d<3.4?2.9:.3:-1
      };
      return(x,y)=>{let found=-1;for(const g of list){const dx=nearBy(x,g.x),dy=y-g.y,out=g.r+(g.w||18);if(Math.abs(dx)>out||Math.abs(dy)>out)continue;const v=one(g,dx,dy);if(v!==-1)found=v}return found}
    },
    // Ships that got too close. They are still falling, and the end that is nearer falls faster.
    ribbons(layer,seed){
      const list=layer.wrecks.map((g,i)=>({...g,x:g.x*STRIP,y:g.y*540,c:Math.cos(g.lean||0),n:Math.sin(g.lean||0),seed:seed+i*53}));
      return(x,y)=>{
        let found=-1;
        for(const g of list){
          const dx=nearBy(x,g.x),dy=y-g.y,u=(dx*g.c+dy*g.n)/g.long;if(u<-.06||u>1)continue;const v=-dx*g.n+dy*g.c;if(Math.abs(v)>g.h*1.6)continue;
          const bow=u<.05?Math.sqrt(clamp((u+.06)/.11,0,1)):1,half=g.h*bow*Math.pow(1-u,1.5)+(u>.5?1.1:0),wave=3*Math.sin(u*9+g.seed);if(Math.abs(v-wave*u)>half){
            // Fins and masts, drawn out into threads.
            const k=Math.floor(u*7),f=u*7-k,side=k%2?1:-1,top=half+g.h*.7*(1-u)*(1-f);if(chance(k,1,g.seed)>.4&&v*side>0&&Math.abs(v)<top&&f<.5)found=Math.abs(v)>top-1.7?.9:.3;continue
          }
          const row=Math.floor((v/half+1)*3),plate=Math.floor(Math.sqrt(Math.max(0,u))*13),f=Math.sqrt(Math.max(0,u))*13-plate;
          if(chance(plate,row,g.seed)<.08+.34*u){found=-1;continue}
          if(row===1&&u<.4&&f>.3&&f<.62&&chance(plate,8,g.seed)>.45){found=2.7;continue}
          found=v-wave*u<-half+2?.96:f<.07?.12:clamp(.44-v/half*.22+(chance(plate,row,g.seed+3)-.5)*.16,.04,.85)
        }
        return found
      }
    },
    // Mirror sails, each as big as a town, all turned to the same light. Some are torn.
    sails(layer,seed){
      const glows=[],list=layer.sails.map((s,i)=>{const c=Math.cos(s.tilt||0),n=Math.sin(s.tilt||0);glows.push({x:((s.x*STRIP)%STRIP+STRIP)%STRIP,y:s.y*540,r:(layer.shine||0)*s.r/70,phase:i*2.1,color:layer.glowColors?.[0]||'#ffe9a8',thread:0});return{...s,x:s.x*STRIP,y:s.y*540,c,n,wide:s.r*(s.wide||.62),seed:seed+i*37}});
      const one=(s,dx,dy)=>{
        const a=dx*s.c+dy*s.n,k=-dx*s.n+dy*s.c,v=k/s.r,belly=.13*s.r*(1-v*v),u=(a+belly)/s.wide;
        // The mast behind it, and the little ship that carries it.
        const hull=Math.hypot((a-s.wide*1.24)/(s.r*.2),k/(s.r*.07));if(hull<1)return hull>.78?.8:Math.abs(k)<s.r*.018?2.9:.2;
        if(a>s.wide*.4&&a<s.wide*1.24&&(Math.abs(k)<1.7||Math.abs(Math.abs(k)-(s.wide*1.24-a)/(s.wide*.84)*s.r*.6)<1.2))return .5;
        const width=1-.16*Math.abs(v);if(Math.abs(v)>1||Math.abs(u)>width)return Math.abs(v)<1.05&&Math.abs(a+belly)<1.8?.6:-1;
        if(Math.abs(v)>.965||Math.abs(u)>width-.035)return .97;
        const gx=(u+1)*3.5,gy=(v+1)*5,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy,lost=chance(ix,iy,s.seed)<(s.torn??.06);
        if(fx<.055||fy<.05||fx>.955||fy>.955)return .3;if(lost)return(fx+fy*.6+.3*Math.sin(fy*13+ix))%.9<.2?.2:-1;
        const bright=chance(ix,iy,s.seed+4);if(layer.hot&&bright>.86)return 2+clamp(.5+(fx-fy)*.4,0,.97);
        return clamp(.5+.16*u-.12*v+(bright-.5)*.2+((fx+fy)%.5<.05?.12:0),.08,.93)
      };
      const at=(x,y)=>{let found=-1;for(const s of list){const dx=nearBy(x,s.x);if(Math.abs(dx)>s.r*1.5||Math.abs(y-s.y)>s.r*1.3)continue;const v=one(s,dx,y-s.y);if(v!==-1)found=v}return found};
      at.glows=layer.shine?glows:[];return at
    },
    // Chains let down from somewhere above, each with a bell on it. Nobody is ringing them yet.
    chains(layer,seed){
      const count=layer.count||12,glows=[],list=[];
      for(let i=0;i<count;i++){const size=(layer.size||30)*(.7+.7*chance(i,2,seed)),y=70+(layer.drop||260)*chance(i,3,seed);list.push({x:(i+.15+.7*chance(i,1,seed))*STRIP/count,y,size});glows.push({x:((i+.15+.7*chance(i,1,seed))*STRIP/count)%STRIP,y:y+size*1.3,r:(layer.shine||0)*size/30,phase:i*1.7,color:layer.glowColors?.[0]||'#b48cff',thread:0})}
      const at=(x,y)=>{
        let found=-1;
        for(const l of list){
          const dx=nearBy(x,l.x);if(Math.abs(dx)>l.size)continue;
          if(y<l.y){const k=l.size/5,p=((y%k)+k)%k,turn=Math.floor(y/k)%2,q=Math.hypot(dx/(turn?1.3:l.size*.13),(p-k/2)/(k*.56));if(q<1&&(turn||q>.5))found=dx<0?.78:.5;continue}
          const v=(y-l.y)/(l.size*1.25);if(v>1.16)continue;
          if(v>1){if(Math.hypot(dx/(l.size*.17),(v-1.06)/.095)<1)found=dx<0?2.9:2.5;continue}
          const half=l.size*bellHalf(v)/118,q=Math.abs(dx)/half;if(q>1)continue;
          found=(1-q)*half<1.9?(dx<0?.97:.7):v>.84&&v<.89?.72:clamp(.3-dx/half*.14+(1-v)*.1,.05,.6)
        }
        return found
      };
      at.glows=layer.shine?glows:[];return at
    },
    // An orchard of plated trunks, with something hanging from every branch.
    orchard(layer,seed){
      const count=layer.trees||8,open=layer.pods==='open',near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d},trees=[],glows=[];
      for(let i=0;i<count;i++){
        const x=(i+.2+.6*chance(i,1,seed))*STRIP/count,top=(layer.high||84)+64*chance(i,2,seed),w=(layer.girth||14)*(.85+.4*chance(i,3,seed)),lean=(chance(i,4,seed)-.5)*46,arms=[];
        const middle=y=>lean*Math.sin((548-y)/(548-top)*1.4);
        for(let k=0;k<(layer.arms||3);k++){
          const side=(k+i)%2?1:-1,y=top+30+k*(layer.step||92)+24*chance(i,10+k,seed),reach=(layer.reach||54)*(.8+.75*chance(i,20+k,seed)),size=(layer.size||1)*(.88+.28*chance(i,40+k,seed)),from=middle(y);
          const px=from+side*reach,py=y-24+30+37*size;arms.push({side,y,reach,size,from,px,py,way:chance(i,50+k,seed)>.5?1:-1,grown:chance(i,60+k,seed)>.72?.78:1});
          glows.push({x:((x+px)%STRIP+STRIP)%STRIP,y:py,r:(layer.shine||3)*size,phase:0,color:layer.glowColors?.[0]||'#ffbe5c',thread:0})
        }
        trees.push({x,top,w,lean,arms,middle,tone:(chance(i,5,seed)-.5)*.14,wide:lean*.5+(layer.reach||54)*1.6+30*(layer.size||1)})
      }
      const tree=(t,dx,y)=>{
        for(const arm of t.arms){const v=podShade(dx-arm.px,y-arm.py,arm.size,open,arm.way,arm.grown);if(v!==-1)return v}
        for(const arm of t.arms){
          const along=(dx-arm.from)*arm.side/arm.reach;if(along<-.05||along>1.06)continue;
          const line=arm.y-26*Math.sin(Math.min(1,along)*2.05),thick=5.4-2.6*along,off=y-line;
          if(Math.abs(off)<thick)return .6-off/thick*.3+t.tone;
          if(Math.abs(dx-arm.px)<1.5&&y>line&&y<arm.py)return .5;
          for(const at of [.26,.5,.74]){
            // Leaves like beaten plate, one up and one down.
            const lx=(along-at)*arm.reach,ly=y-(arm.y-26*Math.sin(at*2.05)),way=at===.5?1:-1,p=lx*.5+ly*way*.86,q=lx*.86-ly*way*.5;
            if(p>1&&p<25&&Math.abs(q)<6.4*Math.sin(p/25*Math.PI))return Math.abs(q)<.9?.8:.42-q*.045+t.tone
          }
        }
        const up=(548-y)/(548-t.top);if(up<-.02)return -1;
        const cx=dx-t.lean*Math.sin(Math.min(1.08,up)*1.4);
        if(up>.93){
          const cy=y-t.top,d=Math.hypot(cx,cy),turn=(Math.atan2(cy,cx)/6.2832*7+7.5)%1,pet=Math.abs(turn-.5)*2;
          if(d<40*(1-pet*pet*.86)&&cy<14)return pet<.1?.82:clamp(.62-pet*.4-d*.004+t.tone,.04,.96)
        }
        if(up>1)return -1;
        const half=t.w*(1.2-.5*up)+(up<.09?(1-up/.09)*t.w:0);if(Math.abs(cx)>half)return -1;
        const u=cx/half,row=Math.floor(y/31),fy=y-row*31;
        if(fy<2)return .09;let v=.42-u*.3+t.tone+(chance(row,3,seed+Math.round(t.x))-.5)*.1;
        if(fy<4.4)v+=.2;if(u<-.78)v+=.2;else if(u>.84)v-=.12;
        if(fy>9&&fy<12.5&&Math.abs(Math.abs(u)-.5)<.1)v=.84;
        return clamp(v,.03,.97)
      };
      const at=(x,y)=>{let found=-1;for(const t of trees){const dx=near(x,t.x);if(Math.abs(dx)>t.wide)continue;const v=tree(t,dx,y);if(v!==-1)found=v}return found};
      at.glows=layer.shine===0?[]:glows;return at
    },
    // Loose rock in open space, lit along the edge that faces the moon.
    moonlets(layer,seed){
      const count=layer.count||14,face=textures.rock(seed+3),list=[];
      for(let i=0;i<count;i++)list.push({x:(i+.15+.7*chance(i,1,seed))*STRIP/count,y:(layer.rim?chance(i,2,seed)>.5?14+34*chance(i,3,seed):540-14-30*chance(i,3,seed):60+430*chance(i,2,seed)),r:(layer.size||20)*(.4+.9*Math.pow(chance(i,4,seed),1.6)),s:i*2.3+seed});
      return(x,y)=>{
        for(const m of list){
          const dx=nearBy(x,m.x),dy=y-m.y;if(Math.abs(dx)>m.r*1.5||Math.abs(dy)>m.r*1.3)continue;
          const a=Math.atan2(dy,dx),d=Math.hypot(dx/1.18,dy)/(m.r*(1+.13*Math.sin(a*3+m.s)+.08*Math.sin(a*5+m.s*2)+.05*Math.sin(a*11)));if(d>1)continue;
          const light=(dx*.72-dy*.7)/m.r;return light>.36&&d>.86?.96:clamp(.22+light*.34+(face(x*1.7,y*1.7)-.45)*.5,.02,.9)
        }
        return -1
      }
    },
    // Ribs from floor to ceiling. Some carry a lit sac.
    ribs(layer,seed){
      const count=layer.count||8,list=[],glows=[];
      for(let i=0;i<count;i++){
        const rib={x:(i+.25+.5*chance(i,1,seed))*STRIP/count,bow:(layer.bow||64)*(.7+.6*chance(i,2,seed)),w:(layer.girth||13)*(.8+.5*chance(i,3,seed)),tone:(chance(i,4,seed)-.5)*.14,sac:null};
        if(layer.sac&&chance(i,5,seed)>.42){
          const y=130+290*chance(i,6,seed),r=layer.sac*(.75+.55*chance(i,7,seed)),x=rib.bow*Math.sin(y/548*Math.PI)+rib.w+r*.55;rib.sac={x,y,r};
          glows.push({x:((rib.x+x)%STRIP+STRIP)%STRIP,y,r:(layer.shine||3)*r/20,phase:i*1.7,color:layer.glowColors?.[0]||'#7dff8a',thread:0})
        }
        list.push(rib)
      }
      const at=(x,y)=>{
        let found=-1;const arch=Math.sin(clamp(y/548,0,1)*Math.PI);
        for(const rib of list){
          const dx=nearBy(x,rib.x);if(Math.abs(dx)>rib.bow+rib.w*2+(rib.sac?rib.sac.r*2.4:0))continue;
          if(rib.sac){const a=(dx-rib.sac.x)/(rib.sac.r*.8),b=(y-rib.sac.y)/rib.sac.r,d=Math.hypot(a,b);if(d<1){found=d>.87?.12:4+clamp(.9-d*.75-(a+b)*.12,.02,.97);continue}}
          const half=rib.w*(1.75-.95*arch),q=(dx-rib.bow*arch)/half;if(Math.abs(q)>1)continue;
          const ring=((y+rib.x*.7)%30+30)%30;found=clamp(.46-q*.3+rib.tone-(ring<3?.26:ring<6?-.1:0)+(q<-.76?.22:0),.03,.97)
        }
        return found
      };
      at.glows=layer.shine===0?[]:glows;return at
    },
    // Dishes it swallowed, still standing on their masts and all turned one way.
    dishes(layer,seed){
      const glows=[],list=layer.dishes.map((d,i)=>{
        const c=Math.cos(d.tilt),s=Math.sin(d.tilt),x=d.x*STRIP,R=d.r,base=-R*.42*s*-1,feed={x:s*R*.8,y:-c*R*.8};
        glows.push({x:((x+feed.x)%STRIP+STRIP)%STRIP,y:d.y*540+feed.y,r:(layer.shine||2)*Math.min(1.7,R/46),phase:i,color:layer.glowColors?.[0]||'#ffd27a',thread:0});
        return{...d,x,y:d.y*540,c,s,R,base,seed:seed+i*31,span:R*1.15+30}
      });
      const one=(d,dx,y)=>{
        const dy=y-d.y,a=(dx*d.c+dy*d.s)/d.R,b=(-dx*d.s+dy*d.c)/d.R;
        // The feed arm. One of them was welded by somebody who swore it was straight.
        if(b<.05&&b>-.95){
          if(Math.hypot(a,b+.8)<.075)return .97;
          const thin=Math.max(.016,1.7/d.R),bend=d.crooked?-.17:0;
          if(d.crooked){if(reachTo(a,b,-.6,0,bend-.16,-.46)<thin*1.5||reachTo(a,b,bend-.16,-.46,0,-.8)<thin*1.5)return .82;if(Math.hypot(a-bend+.16,b+.46)<.055)return .98}
          else if(reachTo(a,b,-.6,0,0,-.8)<thin)return .78;
          if(reachTo(a,b,.6,0,0,-.8)<thin)return .5
        }
        const face=Math.hypot(a,b/.34);
        if(face<1){
          const turn=(Math.atan2(b/.34,a)/6.2832+.5)*20,ring=Math.floor(face*4),slot=Math.floor(turn),lost=ring>0&&chance(ring,slot,d.seed)<(d.broken??.05);
          if(face>.955)return .96;if(lost)return .06;
          if(face*4-ring<.09||turn-slot<.09)return .3;
          return clamp(.72+a*.14+b*.4+(chance(ring,slot,d.seed+3)-.5)*.1-(1-face)*.2,.05,.95)
        }
        if(b>0&&Math.hypot(a,b/.5)<1)return clamp(.3-b*.45+(((a*9)%1+1)%1<.12?.2:0),.03,.6);
        // Mast and platform.
        const mx=dx-d.base*-1,my=y-d.y-d.R*.42*d.c;if(my<0)return -1;
        const half=4+d.R*.06;
        if(d.deck&&Math.abs(my-d.deck)<4&&Math.abs(mx)<d.R*.5+10)return .5;
        if(d.deck&&my<d.deck-4&&my>d.deck-20&&Math.abs(Math.abs(mx)-d.R*.28-6)<9)return my<d.deck-17?.6:((mx%6)+6)%6<3&&my<d.deck-8&&my>d.deck-14?2.9:.26;
        if(Math.abs(mx)>half)return -1;
        if(Math.abs(mx)>half-2.2)return mx<0?.62:.3;
        const p=((my+mx)%18+18)%18,q=((my-mx)%18+18)%18;return p<2.6||q<2.6?.42:-1
      };
      const at=(x,y)=>{let found=-1;for(const d of list){const dx=nearBy(x,d.x);if(Math.abs(dx)>d.span)continue;const v=one(d,dx,y);if(v!==-1)found=v}return found};
      at.glows=layer.shine===0?[]:glows;return at
    },
    // A sea of cloud from above. Round heads over round heads, lit by the moon, nothing solid.
    clouds(layer,seed){
      const puffs=[],rows=layer.rows||4;
      for(let row=0;row<rows;row++){
        const size=(layer.puff||60)*(.72+.2*row),count=Math.ceil(STRIP/(size*.86));
        for(let i=0;i<count;i++){
          const big=chance(i,row,seed),x=(i+.8*chance(i,row+20,seed))*STRIP/count,swell=(layer.swell||26)*Math.sin(x/STRIP*Math.PI*2*(2+row%2)+seed+row);
          puffs.push({x,y:layer.deck+row*(layer.step||34)+swell*(1-row/rows)-big*big*size*.55+size*.5,r:size*(.55+.6*big),seed:seed+i*7+row*31})
        }
      }
      return puffField(puffs,540,STRIP)
    },
    // Switch cabinets, tipped over like headstones. A few screens still remember something.
    graves(layer,seed){
      const count=layer.count||9,list=[];
      for(let i=0;i<count;i++){const h=(layer.high||120)*(.6+.65*chance(i,2,seed)),a=(chance(i,3,seed)-.5)*.62;list.push({x:(i+.15+.7*chance(i,1,seed))*STRIP/count,h,w:h*(.4+.16*chance(i,4,seed)),c:Math.cos(a),s:Math.sin(a),seed:seed+i*17,live:chance(i,5,seed)>.55,sink:10+22*chance(i,6,seed)})}
      return(x,y)=>{
        let found=-1;
        for(const g of list){
          const dx=nearBy(x,g.x);if(Math.abs(dx)>g.h*.8+g.w)continue;
          const dy=y-548-g.sink,a=dx*g.c+dy*g.s,b=-(-dx*g.s+dy*g.c);if(Math.abs(a)>g.w/2||b<0||b>g.h)continue;
          const u=a/(g.w/2),down=g.h-b,snow=5+3*Math.sin(a*.3+g.seed)+(u<0?3:0);
          if(down<snow){found=down<1.8?.98:.86;continue}
          if(Math.abs(u)>.93||down<snow+2){found=.12;continue}
          if(Math.abs(u)>.8){found=u<0?.62:.28;continue}
          const top=g.h*.16,tall=g.h*.4;
          if(down>top&&down<top+tall&&Math.abs(u)<.64){
            // Rows of old call signs, burned into the glass.
            const row=Math.floor((down-top)/5),slot=Math.floor((a+g.w)/4),fy=(down-top)%5;
            found=!g.live?.07:fy>1.4&&fy<3.6&&chance(slot,row,g.seed)>.42&&chance(row,9,g.seed)>.25?4+.5+.45*chance(slot,row,g.seed+2):4.06;continue
          }
          if(down>top-3&&down<top+tall+3&&Math.abs(u)<.7){found=.1;continue}
          const slat=down%9;found=down>top+tall+10&&Math.abs(u)<.6?slat<4?.1:.36:clamp(.34-u*.16,.05,.9)
        }
        return found
      }
    },
    // Kelp standing up from the sea floor, each ribbon with leaves down both sides.
    kelp(layer,seed){
      const count=layer.stalks||24,list=[],near=(a,b)=>{let d=a-b;if(d>STRIP/2)d-=STRIP;else if(d<-STRIP/2)d+=STRIP;return d};
      for(let i=0;i<count;i++)list.push({x:(i+.1+.8*chance(i,1,seed))*STRIP/count,tall:(layer.tall||300)*(.42+.58*chance(i,2,seed)),bend:10+22*chance(i,3,seed),turn:6.28*chance(i,4,seed),w:.8+.5*chance(i,5,seed),tone:(chance(i,6,seed)-.5)*.24});
      return(x,y)=>{
        const up=548-y;let found=-1;
        for(const k of list){
          if(up>k.tall)continue;const dx=near(x,k.x);if(Math.abs(dx)>k.bend+34)continue;
          const u=up/k.tall,off=dx-k.bend*Math.sin(u*3.6+k.turn)*u,thin=1-u*.55;
          if(Math.abs(off)<2.6*k.w*thin)found=.62+k.tone-(off>0?.24:0);
          else{
            const slot=Math.floor(up/21+(off>0?.5:0)),along=Math.abs(off)/(25*k.w*thin),leaf=up/21+(off>0?.5:0)-slot-.22-along*.44;
            if(along<1&&Math.abs(leaf)<.2*Math.sin(Math.min(1,along*1.1+.12)*Math.PI)+.03)found=clamp(.44+k.tone+u*.2-(leaf<0?.2:0)-(slot%3===0?.08:0),.05,.97)
          }
        }
        return found
      }
    },
    // Flatcars racked with new glass, and the boiler cars that pull them.
    train(layer,seed){
      const rail=layer.rail||448,long=240;
      return(x,y)=>{
        const car=Math.floor(x/long),cx=x-car*long,up=rail-y,kind=car%3===1?'boiler':'rack';
        if(y>=rail+22&&y<rail+27)return y<rail+24?.8:.34;
        if(y>=rail+27&&y<rail+36)return x%24<9?.24:-1;
        for(const wheel of [38,64,176,202]){const d=Math.hypot(cx-wheel,y-rail-14);if(d<9)return d<2.4?.7:d>6.6?.62:.16}
        if(cx<7||cx>long-7)return up<4&&up>-4?.4:-1;
        if(up<=0&&up>-9)return up>-2.4?.86:up>-6?.4:.18;
        if(up<0)return -1;
        if(kind==='boiler'){
          if(up<74&&cx>18&&cx<222){
            const u=(up-37)/37,cap=Math.min(cx-18,222-cx);if(cap<20&&Math.hypot((20-cap)/20,u)>1)return -1;
            if(up>16&&up<40&&cx>46&&cx<196&&(cx-46)%38<23)return (cx-46)%38<3||up>37?.14:2.34+.4*(1-(up-16)/24)+.1*chance(Math.floor(x/38),1,seed);
            return clamp(.4+u*.3-(u<-.5?.12:0)-(cx%51<2.4?.26:0)+(u>.78?.26:0),.05,.95)
          }
          if(cx>168&&cx<190&&up>=70&&up<116)return cx<172?.7:up>108?.6:.3;
          if(cx>60&&cx<84&&up>=70&&up<88)return cx<64?.6:.3;
          return -1
        }
        if(up<106&&(cx<15||cx>long-15))return cx%8<2?.66:.34;
        if(up>=100&&up<106)return up>103?.74:.3;
        if(up>40&&up<43)return .42;
        const slot=Math.floor((cx-15)/42),dx=cx-15-42*(slot+.5);
        if(slot<0||slot>4||chance(car*5+slot,3,seed)<.1)return -1;
        const v=pane(dx,up-51,17,94,x,y);return v===-1?-1:(chance(car*5+slot,4,seed)<.24?2:4)+v
      }
    },
    // Finished glass on an overhead line. Some of it still glows from the furnace.
    hooks(layer,seed){
      const top=layer.rail||54,tall=layer.tall||188,wide=layer.wide||32,gap=STRIP/12,heat=layer.heat??.28,crate=layer.crate===undefined?-1:layer.crate*STRIP;
      return(x,y)=>{
        if(y>=top-10&&y<top){const r=y-top+10;return r<1.7?.86:r>7.6?.1:x%24<3?.2:.46}
        const slot=Math.floor(x/gap),dx=x-(slot+.5)*gap,h=tall*(.9+.16*chance(slot,1,seed)),cy=top+27+h/2;
        if(y>=top&&y<top+30){
          if(y<top+8&&Math.abs(dx)<13)return Math.abs(Math.abs(dx)-8)<4&&y<top+6?.7:.3;
          if(chance(slot,2,seed)<.17){if(Math.abs(dx)<1.5||y>top+22&&Math.abs(Math.hypot(dx-4,y-top-22)-5)<1.4)return .56;return -1}
          if(Math.abs(Math.abs(dx)-9)<1.5&&y<top+22)return y%6<4?.62:.2;
          if(y>top+20&&Math.abs(dx)<16)return y<top+23?.8:.36
        }
        if(chance(slot,2,seed)>=.17){const v=pane(dx,y-cy,wide,h,x,y);if(v!==-1)return(chance(slot,3,seed)<heat?2:4)+v}
        if(crate<0)return -1;
        // Sheets waiting on trolleys, and one old order that was never collected.
        const box=x-crate,by=y-398;
        if(Math.abs(box)<62&&by>=0&&by<86){
          if(Math.abs(box)>57||by<5||by>80)return by<2||box<-60?.92:.62;
          return .36+(Math.floor((box+62)/15.5)%2)*.07-(((box+62)%15.5)<1.6?.2:0)+(chance(Math.floor((box+62)/15.5),1,seed)-.5)*.06
        }
        const rack=STRIP/6,rx=x-(Math.floor(x/rack)+.5)*rack;
        if(Math.abs(x-crate)<150||y<404)return -1;
        if(y>=476&&y<484)return Math.abs(rx)<72?(y<479?.76:.3):-1;
        if(Math.abs(Math.abs(rx)-68)<2.4&&y<476&&y>410)return .5;
        for(let i=0;i<4;i++){const v=pane(rx+45-i*30,y-441,12.5,68,x,y);if(v!==-1)return 4+v}
        return -1
      }
    }
  };
  // Faded paint: a ship's name, a crate's address. Follows the hull it is painted on.
  function stencil(brush,layer,ships){
    const paint=(text,x,y,size,angle,alpha,color)=>{
      brush.save();brush.globalCompositeOperation='source-atop';brush.globalAlpha=alpha;brush.fillStyle=color;brush.textAlign='center';brush.textBaseline='middle';
      brush.font=`bold ${Math.round(size/GRAIN)}px "Courier New",monospace`;brush.translate(x/GRAIN,y/GRAIN);brush.rotate(angle);brush.fillText(text,0,0);brush.restore()
    };
    const color=layer.paint||'#d5def5';
    for(const ship of ships?.list||[])if(ship.name)for(const wrap of [-STRIP,0,STRIP]){
      const p=(ship.nameAt??.44)*ship.half*(ship.flip?-1:1);paint(ship.name,ship.cx+wrap+p*ship.cos-2*ship.sin,ship.cy+p*ship.sin+2*ship.cos,ship.nameSize||17,ship.angle||0,.62,color)
    }
    for(const mark of layer.marks||[])for(const wrap of [0,STRIP])paint(mark.text,mark.x*STRIP+wrap,mark.y,mark.size||20,mark.angle||0,mark.alpha||.5,mark.color||color)
  }
  function ridge(x,seed,rough){
    // Whole waves per strip, so the end meets the start.
    let sum=0,total=0;
    for(let k=0;k<5;k++){
      const waves=[2,5,9,17,31][k],weight=[1,.8,.55,.3,.18][k]*(k?rough:1);
      sum+=weight*Math.sin(x/STRIP*Math.PI*2*waves+hash(seed,k)*6.283);total+=weight
    }
    return .5+.5*sum/total
  }
  function canvasOf(width,height){const c=root.document.createElement('canvas');c.width=width;c.height=height;return c}
  // Large paintings are finished a few rows per frame, so loading never stalls play.
  const waiting=[];
  function rowRaster(width,height,row,urgent=false,finish=null){
    const canvas=canvasOf(width,height),brush=canvas.getContext('2d'),probe=brush?.createImageData?.(1,1);
    if(!probe?.data?.length)return null;
    const job={canvas,ready:false,at:0,cancelled:false,step(){
      const rows=Math.min(6,height-job.at),image=brush.createImageData(width,rows);
      for(let i=0;i<rows;i++)row(image.data,job.at+i,i*width*4,width,height);
      brush.putImageData(image,0,job.at);job.at+=rows;if(job.at>=height){finish?.(brush);job.ready=true}
    }};
    if(urgent)waiting.unshift(job);else waiting.push(job);return job
  }
  function work(budget=4){
    // Counted as well as timed: a stopped or coarse clock must not paint a whole cave at once.
    const start=root.performance.now();let steps=0;
    while(waiting.length&&steps++<10&&root.performance.now()-start<budget){const job=waiting[0];if(!job.cancelled)job.step();if(job.ready||job.cancelled)waiting.shift()}
    return waiting.length
  }
  function raster(width,height,paint){
    const canvas=canvasOf(width,height),brush=canvas.getContext('2d'),image=brush?.createImageData?.(width,height);
    if(!image?.data?.length)return null;
    paint(image.data,width,height);brush.putImageData(image,0,0);return canvas
  }
  // Shades overlapping round puffs. The last one in the list stands in front.
  function puffField(puffs,floor,wrap=0){
    const cell=24,columns=new Map();
    puffs.forEach((p,order)=>{for(let c=Math.floor((p.x-p.r*1.12)/cell);c<=Math.floor((p.x+p.r*1.12)/cell);c++){const key=wrap?((c%(wrap/cell))+wrap/cell)%(wrap/cell):c;if(!columns.has(key))columns.set(key,[]);columns.get(key).push(order)}});
    return(x,y)=>{
      const near=columns.get(Math.floor(x/cell));let found=-1;if(!near)return found;
      for(let i=near.length-1;i>=0;i--){
        const p=puffs[near[i]];let dx=x-p.x;if(wrap){if(dx>wrap/2)dx-=wrap;else if(dx<-wrap/2)dx+=wrap}
        const dy=y-p.y,way=Math.atan2(dy,dx),r=p.r*(1+.05*Math.sin(way*5+p.seed)+.035*Math.sin(way*11-p.seed*2)),far=Math.hypot(dx,dy)/r;
        // Below its middle a puff melts into the bank instead of ending in an edge.
        const body=dy>0&&Math.abs(dx)<r*.86;if(far>=1&&!body)continue;
        const u=dx/r,v=Math.min(dy/r,1),z=Math.sqrt(Math.max(0,1-Math.min(1,u*u+v*v)));
        found=clamp(.42-v*.4-u*.16+z*.1+(far<1&&v<-.2?.1*smooth((far-.72)/.28):0)-Math.max(0,y-p.y)/floor*.3+(chance(Math.floor(x/3),Math.floor(y/3),p.seed)-.5)*.035,.02,.98);break
      }
      return found
    }
  }
  function buildStrip(layer,seed,H){
    const width=Math.round(STRIP/GRAIN),height=Math.round(H/GRAIN),ramp=layer.colors.map(rgb),hot=(layer.hot||layer.colors).map(rgb),glass=(layer.glass||layer.colors).map(rgb),ships=layer.ships?shipsOf(layer,seed,H):layer.scene?{list:[],at:scenes[layer.scene](layer,seed)}:null;
    const texture=(textures[layer.texture]||textures.rock)(seed),mirror=layer.fill||ships?null:(textures[layer.texture]||textures.rock)(seed+13);
    const edges=[],gums=[],glows=[];
    if(!ships)for(const side of [0,1]){
      const depth=side?layer.bottom:layer.top,spikes=[],s=seed+side*41;
      for(let i=0;i<(layer.spikes||0);i++)spikes.push({
        x:(i+.2+.6*hash(s,i))/layer.spikes*STRIP,w:(13+hash(s+1,i)*25)*(layer.spikeWidth||1),h:(.35+.65*hash(s+2,i))*layer.spikeLength,lean:(hash(s+3,i)-.5)*22
      });
      const line=new Float32Array(width),gum=layer.bone?new Float32Array(width):null;
      for(let px=0;px<width;px++){
        // Rock rolls. Built things step.
        const x=layer.square?Math.floor(px*GRAIN/layer.square)*layer.square:px*GRAIN;let h=depth*(.42+.58*ridge(x,s,layer.rough??1)),spike=0;
        for(const tooth of spikes){
          let dx=x-tooth.x;if(dx>STRIP/2)dx-=STRIP;else if(dx<-STRIP/2)dx+=STRIP;
          const u=1-Math.abs(dx)/tooth.w;if(u<=0)continue;
          // A snapped girder keeps its width and ends in a ragged cut.
          if(layer.square){if(u>.55)spike=Math.max(spike,tooth.h*(.8+.2*chance(Math.floor(px/3),1,s)))}
          else spike=Math.max(spike,tooth.h*Math.pow(u,layer.sharp??1.7))
        }
        line[px]=h+spike;if(gum)gum[px]=spike>2?spike-1:0
      }
      edges.push(line);gums.push(gum);
      const count=layer.glowCount||0;
      for(let i=0;i<count;i++){
        const x=(i+hash(s+5,i))/count*STRIP,at=line[Math.min(width-1,Math.floor(x/GRAIN))],inside=layer.glowInside?-hash(s+6,i)*at*.6:0;
        const hang=layer.glowHang&&!side?4+hash(s+7,i)*layer.glowHang:-3;
        const y=at+hang+inside;
        glows.push({x,y:side?H-y:y,r:1.1+hash(s+8,i)*1.7,phase:hash(s+9,i)*6.28,color:layer.glowColors[i%layer.glowColors.length],thread:hang>4?hang:0})
      }
    }
    for(const ship of ships?.list||[])ship.bites.forEach((b,i)=>{
      const p=(b.p+b.r*.7*(hash(ship.s,i)-.5))*(ship.flip?-1:1),q=b.q+b.r*.7*(hash(ship.s+1,i)-.5);
      if(layer.glowColors)glows.push({x:((ship.cx+p*ship.cos-q*ship.sin)%STRIP+STRIP)%STRIP,y:ship.cy+p*ship.sin+q*ship.cos,r:1+hash(ship.s+2,i)*1.2,phase:hash(ship.s+3,i)*6.28,color:layer.glowColors[i%layer.glowColors.length],thread:0})
    });
    if(ships?.at?.glows)glows.push(...ships.at.glows);
    for(let i=0;i<(layer.glints||0);i++)glows.push({x:hash(seed,i)*STRIP,y:60+hash(seed+1,i)*(H-120),r:.9+hash(seed+2,i)*1.5,phase:hash(seed+3,i)*6.28,color:layer.glowColors[i%layer.glowColors.length],glint:true,thread:0});
    const put=(data,at,v)=>{if(v<=-1)return;const tone=v>=4?glass:v>=2?hot:ramp,top=tone.length-1,step=clamp(v>=4?v-4:v>=2?v-2:v,0,.999)*top,low=Math.floor(step),c=tone[Math.min(top,low+(step-low>.5?1:0))];data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255};
    const painting=rowRaster(width,height,(data,py,offset)=>{
      if(ships){for(let px=0;px<width;px++)put(data,offset+px*4,ships.at(px*GRAIN,py*GRAIN));return}
      if(layer.fill){for(let px=0;px<width;px++)put(data,offset+px*4,texture(px*GRAIN,py*GRAIN));return}
      for(let side=0;side<2;side++){
        const n=side?height-1-py:py,line=edges[side];
        for(let px=0;px<width;px++){
          const reach=line[px],inside=reach-n*GRAIN;if(inside<=0)continue;
          const slope=(line[Math.min(width-1,px+2)]-line[Math.max(0,px-2)])/(4*GRAIN);
          if(gums[side]&&inside<gums[side][px]){put(data,offset+px*4,4+clamp(.5+slope*.13+(inside<2.4?.3:0)-inside/gums[side][px]*.34,.02,.97));continue}
          const tone=(side?mirror:texture)(px*GRAIN,py*GRAIN);
          put(data,offset+px*4,tone>=2?tone:tone+clamp(1-inside/9,0,1)*.3-clamp(inside/150,0,1)*.24-clamp(slope,-1.2,1.2)*.1*clamp(1-inside/40,0,1))
        }
      }
    },false,ships?.list.some(ship=>ship.name)||layer.marks?brush=>stencil(brush,layer,ships):null);
    const beams=(layer.beams||[]).map((beam,i)=>({...beam,x:beam.x*STRIP,phase:hash(seed,i+40)*40}));
    return painting&&{painting,canvas:painting.canvas,glows,beams,get ready(){return painting.ready},fill:!!layer.fill&&!layer.open,speed:layer.speed,alpha:layer.alpha??1,lift:layer.lift||0,sway:layer.sway||0,anchored:!!layer.anchored,beacon:layer.beacon||null,signal:layer.signal||null}
  }
  function buildMachine(look,seed){
    const tones=(colors,hot,glass)=>[colors.map(rgb),hot.map(rgb),glass.map(rgb)];
    const paint=(w,h,shade,[ramp,hot,glass],finish=null)=>rowRaster(Math.round(w/GRAIN),Math.round(h/GRAIN),(data,py,offset,width)=>{
      for(let px=0;px<width;px++){
        const v=shade(px*GRAIN,py*GRAIN);if(v<=-1)continue;
        const tone=v>=4?glass:v>=2?hot:ramp,top=tone.length-1,step=clamp(v>=4?v-4:v>=2?v-2:v,0,.999)*top,low=Math.floor(step),c=tone[Math.min(top,low+(step-low>.5?1:0))],at=offset+px*4;
        data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
      }
    },false,finish);
    const lit=tones(look.colors,look.hot,look.glass),dim=tones(look.far,look.far,look.far);
    return{...MACHINE,body:paint(MACHINE.w,MACHINE.h,machineBody(seed),lit,brush=>stencil(brush,{paint:look.paint,marks:look.marks},null)),leg:paint(MACHINE.legW,MACHINE.legH,machineLeg(seed),lit),farLeg:paint(MACHINE.legW,MACHINE.legH,machineLeg(seed),dim)}
  }
  // A curtain of the new place's own rock or steel hides the join while the
  // ship flies from one place into the next.
  function buildCurtain(layer,seed,H){
    const span=330,width=Math.round(span/GRAIN),height=Math.round(H/GRAIN),ramp=layer.colors.map(rgb),texture=(textures[layer.texture]||textures.rock)(seed+29);
    const hot=(layer.hot||layer.colors).map(rgb);
    if(layer.scene==='clouds'){
      // Out through the top of a cloud bank: nothing hard to pass, only white.
      const puffs=[];for(let i=0;i<46;i++){const r=34+44*chance(i,2,seed);puffs.push({x:span/2+(chance(i,1,seed)-.5)*(span-r*2.3),y:i/45*(H+80)-10,r,seed:seed+i*5})}
      const at=puffField(puffs,H);
      return rowRaster(width,height,(data,py,offset)=>{for(let px=0;px<width;px++){
        const x=px*GRAIN,v=at(x,py*GRAIN);if(v<0)continue;const step=v*(ramp.length-1),low=Math.floor(step),c=ramp[Math.min(ramp.length-1,low+(step-low>.5?1:0))],i=offset+px*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255*smooth(Math.min(x,span-x)/46)
      }})
    }
    return rowRaster(width,height,(data,py,offset)=>{
      const y=py*GRAIN,flare=Math.pow(Math.abs(y/H-.5)*2,2)*58;
      const left=78-flare+22*Math.sin(y*.021+seed)+12*Math.sin(y*.063+seed*2)+(hash(Math.floor(y/7),seed)-.5)*9;
      const right=span-78+flare+22*Math.sin(y*.019+seed*3)+12*Math.sin(y*.071+seed)+(hash(Math.floor(y/6),seed+4)-.5)*9;
      for(let px=0;px<width;px++){
        const x=px*GRAIN;if(x<left||x>right)continue;
        const tone=texture(x+900,y),from=tone>=2?hot:ramp,shades=from.length-1,v=tone>=2?tone-2:tone+clamp(1-Math.min(x-left,right-x)/10,0,1)*.24-clamp((x-left)/(right-left),0,1)*.2;
        const step=clamp(v,0,.999)*shades,low=Math.floor(step),c=from[Math.min(shades,low+(step-low>.5?1:0))],at=offset+px*4;
        data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
      }
    })
  }
  // Production environment sprites. Each source rectangle is isolated on an
  // alpha atlas; it is composed into a repeatable scenery strip ONCE, never
  // stamped dozens of times per live frame. None of these props are colliders.
  const POLISH_PROPS={   "carrier": [     4,     119,     376,     147   ],   "locomotive": [     388,     130,     376,     124   ],   "glass-car": [     772,     98,     376,     189   ],   "submarine": [     4,     487,     376,     178   ],   "orchard": [     388,     399,     376,     354   ],   "dish": [     849,     388,     222,     376   ],   "rib": [     28,     772,     328,     376   ],   "sail": [     388,     778,     376,     364   ],   "bell": [     804,     772,     313,     376   ],   "gear": [     7,     1156,     370,     376   ],   "crystal-ledge": [     388,     1197,     376,     294   ],   "sentinel": [     772,     1194,     376,     301   ],   "cloud": [     4,     1661,     376,     134   ],   "capsule": [     512,     1540,     129,     376   ],   "kelp": [     820,     1540,     281,     376   ],   "relay": [     122,     1924,     141,     376   ],   "crystals": [     388,     1981,     376,     262   ],   "bulkhead": [     772,     2042,     376,     140   ] };
  function polishProp(ctx,atlas,name,x,y,w,h,angle=0,flip=false,alpha=1,stretch=false){
    const box=POLISH_PROPS[name];if(!box)return;
    const [sx,sy,sw,sh]=box,k=Math.min(w/sw,h/sh),dw=stretch?w:sw*k,dh=stretch?h:sh*k;
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);if(angle)ctx.rotate(angle);if(flip)ctx.scale(-1,1);
    ctx.drawImage(atlas,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh);ctx.restore()
  }
  function polishedStrip(layer,seed,stage,zone,atlas,H){
    const type=layer.ships?'ships':layer.scene,edge=(!type&&!layer.fill&&(layer.top>0||layer.bottom>0));
    if(!type&&!edge)return null;
    const supported=['ships','train','hooks','kelp','orchard','moonlets','ribs','dishes','graves','clouds','sails','chains','orrery','ribbons'];
    if(type&&!supported.includes(type))return null;
    // Built at the same logical resolution as the existing 1440px scenic loop.
    // Wrap every wide object across both ends so horizontal travel has no pop.
    const out=canvasOf(STRIP,H),c=out.getContext('2d');
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    const prop=(name,x,y,w,h,angle=0,flip=false,alpha=1,stretch=false)=>{
      for(const offset of [-STRIP,0,STRIP])if(x+offset+w*.75>=0&&x+offset-w*.75<=STRIP)
        polishProp(c,atlas,name,x+offset,y,w,h,angle,flip,alpha,stretch)
    };
    // A narrow physical rail: three baked metallic passes, not live vector art.
    const rail=(y,hot=false)=>{
      const g=c.createLinearGradient(0,y-5,0,y+10);g.addColorStop(0,hot?'#8a5b3d':'#617684');g.addColorStop(.24,'#34414c');g.addColorStop(.64,'#101720');g.addColorStop(1,'#060b12');
      c.fillStyle=g;c.fillRect(0,y-5,STRIP,15);c.fillStyle='#85939855';c.fillRect(0,y-5,STRIP,1);
      c.fillStyle='#171d24';for(let i=0;i<STRIP;i+=32)c.fillRect(i,y+10,12,8)
    };
    if(type==='ships'){
      const underwater=stage.id===3,list=shipsOf(layer,seed,H).list;
      for(const s of list)prop(underwater?'submarine':'carrier',s.cx,s.cy,s.half*2,s.tall*3.3,s.angle||0,s.flip,underwater?.64:zone.id==='feeding'?.68:.9);
      // Names stay with the particular relief carrier that originally wore them.
      if(!underwater){c.save();c.globalCompositeOperation='source-atop';c.font='700 14px monospace';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#d1d9e6';for(const s of list)if(s.name)for(const off of [-STRIP,0,STRIP]){c.save();c.translate(s.cx+off,s.cy+9);c.rotate(s.angle||0);c.globalAlpha=.7;c.fillText(s.name,0,0);c.restore()}c.restore()}
    }else if(type==='train'){
      const y=layer.rail||446;rail(y+23,true);
      for(let i=0;i<6;i++){const name=i%3===1?'locomotive':'glass-car',height=name==='locomotive'?83:118;prop(name,(i+.5)*240,y+22-height/2,226,height,0,false,.97,true)}
    }else if(type==='hooks'){
      const y=layer.rail||54,tall=layer.tall||188;rail(y,true);
      for(let i=0;i<12;i++){const x=(i+.5)*120,h=tall*(.88+hash(seed,i)*.15);if(hash(i,seed)>.12)prop('capsule',x,y+h*.5,h*.34,h,0,false,.82+hash(seed+1,i)*.18)}
      if(layer.crate!==undefined){for(let i=0;i<4;i++)prop('capsule',layer.crate*STRIP-55+i*34,H-47,28,80,0,false,.7)}
    }else if(type==='kelp'){
      for(let i=0;i<12;i++){const h=(layer.tall||330)*(.45+.55*hash(seed,i));prop('kelp',(i+hash(i,seed)*.7)*STRIP/12,H-h*.44,h*.58,h,(hash(seed+2,i)-.5)*.12,i%2===0,.58+hash(seed+7,i)*.24)}
    }else if(type==='orchard'){
      const count=layer.trees||8;
      for(let i=0;i<count;i++){const h=(H-(layer.high||84))*(.64+.25*hash(seed,i)),w=h*.66;prop('orchard',(i+.2+.6*hash(i,seed))*STRIP/count,H-h*.48,w,h,(hash(seed+6,i)-.5)*.07,i%2===0,layer.speed<.4?.73:.95,true)}
    }else if(type==='moonlets'){
      for(let i=0;i<(layer.count||12);i++){const s=(layer.size||22)*(.8+hash(i,seed)*1.2);prop('crystal-ledge',hash(seed+2,i)*STRIP,hash(seed+6,i)*H,s*2.4,s*1.5,hash(i,seed+3)*6.28,i%2===0,.55)}
    }else if(type==='ribs'){
      const count=layer.count||9;
      for(let i=0;i<count;i++){const h=H*(.98+hash(seed,i)*.16),w=158+hash(seed+2,i)*60;prop('rib',(i+.5)*STRIP/count,H*.5,w,h,(hash(seed+5,i)-.5)*.06,i%2===0,zone.id==='chamber'?.66:.82,true)}
    }else if(type==='dishes'){
      for(const d of layer.dishes||[]){const r=d.r||42,h=r*2.9+(d.deck||60)*.55;prop('dish',d.x*STRIP,d.y*H+h*.17,h*.64,h,0,d.tilt<0,.85,true)}
    }else if(type==='graves'){
      const count=layer.count||9;
      for(let i=0;i<count;i++){const h=(layer.high||128)*(.8+.7*hash(seed,i));prop('relay',(i+.25+.5*hash(i,seed))*STRIP/count,H-h*.48,h*.39,h,0,i%2===0,.86)}
    }else if(type==='clouds'){
      const deck=layer.deck||372,rows=Math.min(3,layer.rows||3);
      for(let row=0;row<rows;row++){const h=120+row*52,w=410+row*113;for(let i=0;i<Math.ceil(STRIP/(w*.6));i++)prop('cloud',i*STRIP/Math.ceil(STRIP/(w*.6))+row*190,deck+row*(layer.step||34)+30,w,h,0,i%2===0,.72+row*.08,true)}
    }else if(type==='sails'){
      for(const s of layer.sails||[])prop('sail',s.x*STRIP,s.y*H,s.r*1.62*(s.wide||.9),s.r*2.15,s.tilt||0,false,.9,true)
    }else if(type==='chains'){
      const count=layer.count||12;
      for(let i=0;i<count;i++){const size=(layer.size||30)*(.7+.7*chance(i,2,seed)),x=(i+.15+.7*chance(i,1,seed))*STRIP/count,y=70+(layer.drop||260)*chance(i,3,seed),h=size*2.1;
        c.strokeStyle='#797184';c.lineWidth=Math.max(1,size*.075);c.beginPath();c.moveTo(x,0);c.lineTo(x,y+3);c.stroke();
        prop('bell',x,y+h*.35,size*1.6,h,0,false,.87)}
    }else if(type==='orrery'){
      for(const g of layer.rings||[])prop('gear',g.x*STRIP,g.y*H,g.r*2.06,g.r*2.06,hash(g.x*23,seed)*Math.PI,false,.88,true)
    }else if(type==='ribbons'){
      for(const g of layer.wrecks||[])prop('carrier',g.x*STRIP+g.long*.45,g.y*H,g.long,g.h*3,g.lean||0,false,.69,true)
    }else if(edge){
      // Replace only decorative edge silhouettes. The original terrain heights
      // still decide how much of the extreme upper/lower border is occupied.
      // Every planet retains its original foreground shape and accent family.
      const crystal=stage.id===4,metal=layer.texture==='steel',water=stage.id===3,kind=crystal?'crystals':metal?'bulkhead':water?'kelp':null;
      if(!kind)return null;
      for(const side of [0,1]){const depth=side?layer.bottom:layer.top;if(!(depth>0))continue;
        const count=crystal?10:metal?7:11;
        for(let i=0;i<count;i++){const high=Math.max(16,depth*(.75+.44*hash(seed+i,side))+(layer.spikeLength||0)*.22),width=STRIP/count*1.18;
          prop(kind,(i+.5)*STRIP/count,side?H-high*.15:high*.15,width,high*1.35,side?0:Math.PI,i%2===0,crystal?.85:metal?.83:.57,true)}
      }
    }
    return out
  }
  // Each place has a distinct but restrained lighting grade. It lives below
  // interactive hazards and projectile silhouettes and is cached per palette.
  const PLACE_LIGHT={
    fleet:['#526b9d','#0c1227'],carrier:['#d6a26c','#10121f'],feeding:['#aa4c55','#210d20'],
    trains:['#e37931','#26100a'],glassworks:['#6cabc3','#111c28'],furnace:['#fa783b','#2a1009'],
    shelf:['#45bca7','#042b37'],drop:['#3c759d','#071d32'],bridge:['#57a9b9','#0b1927'],
    cathedral:['#9a9bd4','#15182e'],lightless:['#4988b1','#071423'],geode:['#a66ee0','#211337'],
    canopy:['#9da66b','#102b26'],harvest:['#70a991','#09231e'],clearing:['#d9b875','#193b30'],
    shape:['#745eab','#161123'],throat:['#b36368','#2c0c17'],chamber:['#6caa8d','#102b24'],
    dead:['#72a7c1','#142337'],calls:['#69b2ca','#1c2341'],shield:['#74c9d2','#122c40'],
    mirrors:['#f0be69','#321b15'],scar:['#e2773d','#2e150f'],bell:['#c4a5de','#201332'],
    clockwork:['#c6ad79','#17233d'],slow:['#9284bf','#221b32'],edge:['#ea915b','#311522'],
    turned:['#8d91d8','#19132d'],quiet:['#aa83bf','#21162e'],inside:['#d2a6ee','#1a102d']
  };
  const STORY_LIGHT={exodus:['#c89478','#21192a'],vigil:['#82a894','#101b22'],embassy:['#ae8cb9','#1b152a'],tether:['#809fba','#1b2033'],kite:['#e0b090','#132634']};

  function create({W,H,image,story=null}){
    const built=new Map(),dots=new Map(),LW=Math.round(W/4),LH=Math.round(H/4);
    let stageId=0,current=null,previous=null,entered=0,shade=null,shadeBrush=null,ball=null,cone=null,glass=null,toolsFailed=false;
    function tools(){
      if(shade||toolsFailed)return !toolsFailed;
      try{
        ball=raster(64,64,data=>{for(let y=0;y<64;y++)for(let x=0;x<64;x++){const d=Math.hypot(x-31.5,y-31.5)/32,at=(y*64+x)*4;data[at]=data[at+1]=data[at+2]=255;data[at+3]=255*smooth(1-d)}});
        const paintCone=(strength,tint)=>raster(LAMP_REACH/2,LAMP_HALF,(data,w,h)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=lamp(x*2,(y-h/2)*2),at=(y*w+x)*4;data[at]=tint[0];data[at+1]=tint[1];data[at+2]=tint[2];data[at+3]=255*Math.min(1,v*strength)}});
        cone=paintCone(1.25,[255,255,255]);glass=paintCone(.8,[214,240,255]);
        const canvas=canvasOf(LW,LH),brush=canvas.getContext('2d');
        if(!ball||!cone||!glass||!brush)throw new Error('No pixel access');
        shade=canvas;shadeBrush=brush
      }catch{toolsFailed=true}
      return !toolsFailed
    }
    // A stage owns its decoded art. The procedural renderer remains the fallback
    // for slow or missing images. A late callback can only touch its own kit.
    let polishAtlas=null,polishPending=[],polishFailed=false,polishReady=false;const polishJobs=[];
    function workArt(budget=4){
      const start=root.performance.now();while(polishJobs.length){const job=polishJobs.shift();if(job.kit.disposed)continue;try{job.run()}catch{/* Fallback scene remains available. */}break}
      return work(Math.max(0,budget-(root.performance.now()-start)))+polishJobs.length
    }
    function usePolish(kit,install){
      if(polishFailed||typeof Image!=='function')return;
      if(polishReady&&polishAtlas?.naturalWidth){if(!kit.disposed)install(polishAtlas);return}
      polishPending.push(()=>{if(!kit.disposed)install(polishAtlas)});
      if(polishAtlas)return;
      const pic=polishAtlas=new Image();pic.decoding='async';
      pic.onload=()=>{polishReady=!!pic.naturalWidth;const queue=polishPending;polishPending=[];if(pic.naturalWidth)for(const job of queue){try{job()}catch{/* Original art remains a safe fallback. */}}};
      pic.onerror=()=>{polishFailed=true;polishPending=[]};
      pic.src='assets/field/environment-props-v305.webp'
    }
    function dressProps(kit,stage,zone,seed){
      usePolish(kit,atlas=>{
        for(let i=0;i<kit.strips.length;i++){
          const strip=kit.strips[i],layer=zone.layers?.[i];if(!layer||strip.fill||layer.fill)continue;
          polishJobs.push({kit,run(){
            const plate=polishedStrip(layer,seed+i*97,stage,zone,atlas,H);if(!plate)return;
            strip.plate=plate;strip.painting.cancelled=true;strip.canvas.width=strip.canvas.height=1;
            // Status-linked dishes still own their signal positions; baked
            // materials already carry their own reflected highlights.
            if(!strip.signal&&layer.scene!=='dishes'&&layer.scene!=='chains')strip.glows=[]
          }})
        }
        if(zone.gears)polishJobs.push({kit,run(){
          const prepared=zone.gears.wheels.map(g=>{
            const size=Math.max(64,Math.ceil(g.r*2)),canvas=canvasOf(size,size),brush=canvas.getContext('2d');
            polishProp(brush,atlas,'gear',size/2,size/2,size,size,0,false,1,true);return{ready:true,canvas}
          });
          for(const old of kit.gears||[])if(old)old.cancelled=true;kit.gears=prepared
        }});
        if(zone.swarm)polishJobs.push({kit,run(){const canvas=canvasOf(256,176),brush=canvas.getContext('2d');polishProp(brush,atlas,'sentinel',128,88,256,176);kit.polishedSwarm=canvas}})
      })
    }
    const fieldZones=new Set('fleet carrier feeding trains glassworks furnace shelf drop bridge cathedral lightless geode canopy harvest clearing shape throat chamber dead calls shield mirrors scar bell clockwork slow edge turned quiet inside'.split(' '));
    function loadPlate(kit,path,install,fallback){
      if(typeof Image!=='function')return;
      const pic=new Image();
      pic.decoding='async';
      pic.onload=()=>{
        pic.onload=pic.onerror=null;
        if(!kit.disposed&&pic.naturalWidth)install(pic)
      };
      pic.onerror=()=>{pic.onload=pic.onerror=null;if(!kit.disposed)fallback?.()};
      pic.src=path
    }
    // Shattered Meridian. The carrier is an open shell: the planet keeps
    // moving behind the broken glass, independently of the bunks and ribs.
    const mFiles=['fracture','ward','shadow','wrecks','rib','salvage','halo','briar'];
    let meridian=null;
    function loadMeridian(enabled){
      if(meridian)meridian.disposed=true;
      const set=meridian=enabled?{}:null;
      if(!set)return;
      for(const name of mFiles){
        const path='assets/field/meridian/'+name+'-v315.webp';
        // Share the mission card and the distant sky, including while loading.
        const cover=name==='fracture'&&image?.(path);
        if(cover){cover.preload?.();Object.defineProperty(set,name,{get:()=>cover.ready?cover:null})}
        else loadPlate(set,path,pic=>{set[name]=pic})
      }
    }
    function hasMeridian(zone){
      if(!meridian)return false;
      switch(zone.id){
        case 'fleet':return !!meridian.fracture;
        case 'carrier':return !!(meridian.ward&&meridian.fracture);
        case 'feeding':return !!meridian.shadow;
        default:return false
      }
    }
    // Only damageable hull fragments. All other stages, mines and unloaded
    // sheets keep the original renderer. Keep the existing physics radius.
    function salvage(c,h){
      const pic=meridian?.salvage;
      if(!pic||h.mine||h.variant)return false;
      const col=h.color==='#62eaff'?0:1,row=Math.floor(h.r)%2,r=h.r*1.08;
      c.save();c.translate(h.x,h.y);c.rotate(h.rot);c.imageSmoothingEnabled=true;
      c.drawImage(pic,col*176+1,row*176+1,174,174,-r,-r,2*r,2*r);
      const dx=col?(row?.32:.2):.13,dy=col?(row?-.03:.02):(row?.06:-.3);
      spill(c,h.color,r*dx,r*dy,r*.56,r*.53,.54);
      c.restore();return true
    }
    function orbitalSky(view,zone){
      const {ctx:c,calm,clear,heroY,scroll}=view,ward=zone.id==='carrier',hot=zone.id==='feeding',
        pic=hot?meridian.shadow:meridian.fracture,t=calm?0:view.t,tilt=calm?0:clamp(heroY/H-.5,-.5,.5),
        h=H*1.046,w=h*pic.naturalWidth/pic.naturalHeight,
        pan=ward?.5+.45*Math.sin(t*.14):hot?.60+.28*Math.sin(t*.058):.42+.47*Math.sin(t*.065),
        x=(W-w)*pan,y=ward?-302-tilt*13:(H-h)*.30-tilt*14;
      c.save();c.imageSmoothingEnabled=true;c.fillStyle='#030614';c.fillRect(0,0,W,H);
      c.drawImage(pic,x,y,w,h);
      if(!ward&&!clear){
        const a=hot?.36:.22,light=hot?'#ff5429':'#8ddaff',k=a*(.76+.24*Math.cos(t*1.34));
        const sx=x+w*(hot?.352:.78),sy=y+h*(hot?.23:.036);
        spill(c,light,sx,sy,98,78,k);spill(c,light,sx,sy,155,3.5,k*.91);
        if(!hot){
          // A broken wheel in a lower orbit than the moon.
          const d=calm?0:scroll;
          if(meridian.halo){
            c.save();c.translate(143-d*.188,408-tilt*23);c.rotate(-.07+t*.027);
            c.globalAlpha=.81;c.drawImage(meridian.halo,-115,-115,230,230);
            spill(c,'#ff8a43',83,-81,33,26,.54+.21*Math.cos(t*3));
            spill(c,'#ffa76d',72,45,21,17,.68);c.restore()
          }else poseAt(c,158-d*.105,385-tilt*16,184,-.48+t*.022,t*2.2,.59)
        }
      }
      if(ward&&!clear){
        const d=calm?0:scroll;
        poseAt(c,1050-(d*.116%1320),98-tilt*17,130,-.52,t*2,.57)
      }
      c.restore()
    }
    // An emergency light and the reflected pool below it share a circuit.
    // Use the same transform for lettering, light and damage as for the wall.
    const lampsAt=[258,714,1307,1798];
    function wardPass(view,zone,lights){
      const {ctx:c,calm,clear}=view,strip=stripsOf(view.stage,zone).strips[0];
      if(!strip)return;
      const time=calm?0:view.t,y=-strip.lift*(calm?.5:clamp(view.heroY/H,0,1));
      c.save();c.imageSmoothingEnabled=true;
      for(let x=stripAt(view,strip);x<W;x+=STRIP){
        c.save();c.translate(x,y);c.scale(STRIP/2021,(H+strip.lift)/778);
        if(!lights){
          c.drawImage(meridian.ward,0,0,2022,778);
          if(!clear)for(let j=0;j<2;j++){
            const dx=315+j*1008;
            skylight(c,'#a2baff',dx+Math.sin(.36*time)*42,88,261,465,.34,.16);
            spill(c,'#a7bdff',dx+56,256,240,26,.22)
          }
        }else for(let j=0;j<lampsAt.length;j++){
          const dx=lampsAt[j],power=calm?.68:.27+.73*failing(time+j*2.51),a=power*(clear?.46:view.pressure?.74:1);
          if(dx*STRIP/2021+x< -190||dx*STRIP/2021+x>W+190)continue;
          spill(c,'#ffae51',dx,458,92,32,a*.74);
          spill(c,'#ffca85',dx,458,41,6,a);
          spill(c,'#ff9945',dx,694,127,12,a*.53);
          if(!clear)skylight(c,'#ffb370',dx,456,196,248,0,.51*a)
        }
        c.restore()
      }
      c.restore()
    }
    // The length of each track is longer than the viewport plus its ship.
    // The two torn ends of a wreck rotate around the cable at the break.
    const lostFleet=[
      [0,267,113,492,-.16,26,2],[1,653,396,466,.12,39,0],
      [0,1316,133,369,.18,33,5],[1,1638,356,610,-.15,42,1]
    ],feedingFleet=[
      [2,320,426,512,.12,31,3],[1,924,85,427,-.16,37,0],
      [2,1500,389,594,-.18,42,4],[2,2020,141,365,.16,33,0]
    ];
    function derelicts(view,zone){
      const {ctx:c,calm,clear}=view,hot=zone.id==='feeding',t=calm?0:view.t,
        elapsed=calm?0:hot?Math.max(0,view.post||0):t,art=meridian.wrecks,
        pilot=calm?0:clamp(view.heroY/H-.5,-.5,.5),gain=clear?.53:view.fight?.76:1;
      c.save();c.imageSmoothingEnabled=true;
      for(const [row,start,line,w,angle,speed,number] of hot?feedingFleet:lostFleet){
        const period=hot?2440:2250,x=((start+430-speed*elapsed)%period+period)%period-430;
        if(x< -w*.6||x>W+w*.6)continue;
        const h=w*.225,p=t*.34+start,y=line+Math.sin(p)*5-pilot*speed*.76;
        c.save();c.translate(x,y);c.rotate(angle+.034*Math.sin(p*.57));
        c.scale(w/960,h/216);
        c.globalAlpha=gain*(row===1?.76:.85);
        if(row===1){
          c.save();c.translate(143,3);c.rotate(.081*Math.sin(p));
          c.drawImage(art,0,217,624,214,-623,-110,624,214);
          if(number){
            c.fillStyle='#dfe8fc';c.font='bold 20px DejaVu Sans, sans-serif';c.textAlign='center';
            c.fillText('KITE RELIEF '+number,-262,22,100)
          }
          c.restore();
          c.drawImage(art,623,217,337,214,143,-107,337,214)
        }else c.drawImage(art,0,row*216+1,960,214,-480,-107,960,214);
        if(number&&row!==1){
          c.fillStyle='#f0f5ff';c.font='bold 20px DejaVu Sans, sans-serif';c.textAlign='center';c.textBaseline='middle';
          c.fillText('KITE RELIEF '+number,row===0?101:-123,row===0?32:16,row===0?97:122)
        }
        if(!clear){
          const k=.45+.47*Math.sin(p*4),key=hot?'#ff371e':'#ff9e50';
          if(row===0){
            spill(c,'#91edff',234,-22,32,16,.44+.37*k);
            spill(c,'#ffa362',-64,62,30,37,.34+.2*k)
          }else if(row===1){
            spill(c,key,105,7,89,57,.6+.34*k);
            for(let j=0;j<9;j++){
              const v=(t*.34+j*.618)%1;
              spill(c,'#ffc378',112+v*96*Math.sin(j*8),10+v*(j%2?1:-1)*(76+j*8),4,5,.88*(1-v))
            }
          }else{
            for(let j=0;j<5;j++){
              const power=.25+.55*Math.pow(.5+.5*Math.cos(t*2-j*1.3),3);
              const xx=66+j*58,yy=25+19*Math.cos(j*1.9);
              spill(c,key,xx,yy,78,59,power);
              spill(c,'#ff7045',xx,yy,14,11,power)
            }
          }
        }
        c.restore()
      }
      c.restore()
    }
    function meridianPass(view,zone){
      if(!hasMeridian(zone))return false;
      if(zone.id==='carrier')wardPass(view,zone,false);
      else if(meridian.wrecks)derelicts(view,zone);
      else return false;
      if(!view.clear){
        const indoor=zone.id==='carrier',hot=zone.id==='feeding';
        drift(view.ctx,view,indoor?'#ebd7b2':hot?'#ff8050':'#a1c6ff',indoor?'air':hot?'ember':'plate',
          view.calm?0:view.t,view.calm?0:view.scroll,view.pressure||view.fight?.37:.82)
      }
      return true
    }
    function threshold(view,x){
      const c=view.ctx;
      c.save();c.translate(x,0);c.imageSmoothingEnabled=true;
      // The lamp sits on the near steel. The ship and live fire are always above it.
      c.drawImage(meridian.rib,-128,-4,256,H+8);
      for(const side of [-1,1])for(const y of [H*.40,H*.61]){
        spill(c,'#ff962e',side*31,y,view.clear?12:37,24,.6)
      }
      c.restore()
    }
    // A near broken truss skims the edges of the frame. Leave the center
    // free of thorns, including while the pilot hugs the ceiling.
    function brambles(view){
      const c=view.ctx,offset=view.calm?0:view.scroll*.89,t=view.calm?0:view.t;
      const lift=view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*15;
      c.save();c.imageSmoothingEnabled=true;
      for(const side of [1,-1]){
        const base=side===1?0:H;
        let x=(((side>0?335:910)-offset)%1260+1260)%1260-630;
        for(;x<W+490;x+=1260){
          c.save();c.translate(x,base-lift);c.scale(side,side);
          c.globalAlpha=view.fight?.65:.88;
          c.drawImage(meridian.briar,-480,-74,960,122);
          spill(c,'#e53727',-23,2,72,28,.38+.16*Math.cos(t*1.45+side));c.restore()
        }
      }
      c.restore()
    }
    // Cinder Rail. Keep the background quiet through the flight corridor.
    // The foundry atlas is shared by the stage and the two solid hazards.
    let cinder=null;
    const cinderViews={trains:'viaduct',glassworks:'cathedral',furnace:'heart'};
    function loadCinder(enabled){
      if(cinder)cinder.disposed=true;
      const kit=cinder=enabled?{}:null;
      if(!kit)return;
      for(const name of ['viaduct','cathedral','heart','rolling-stock','foundry']){
        const path='assets/field/cinder/'+name+'-v316.webp';
        const cover=name==='viaduct'&&image?.(path);
        if(cover){cover.preload?.();kit.cover=cover}
        else loadPlate(kit,path,pic=>{kit[name]=pic})
      }
    }
    function cinderSky(zone){
      if(!cinder)return null;
      if(zone.id==='trains'&&cinder.cover?.ready)return cinder.cover;
      return cinder[cinderViews[zone.id]]
    }
    function paintFoundry(view,zone,pic){
      const {ctx:c,calm,clear}=view,t=calm?0:view.t,train=zone.id==='trains',hall=zone.id==='glassworks';
      const h=H*1.04,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=train?.27+.62*smooth(t/22):hall?.5+.43*Math.sin(.065*t-2):.44+.28*Math.sin(.05*t);
      const x=(W-w)*pan,y=(H-h)*.47-(calm?0:clamp(view.heroY/H-.5,-.5,.5)*18);
      c.save();c.imageSmoothingEnabled=true;c.translate(x,y);c.drawImage(pic,0,0,w,h);
      if(!clear){
        const beat=calm?.65:.66+.15*Math.sin(t*3)+.1*Math.cos(t*7);
        if(train){
          spill(c,'#ffcd7c',w*.273,h*.222,190,4,.48);
          spill(c,'#ffaf61',w*.273,h*.222,94,73,.49);
          for(const p of [.805,.836,.88])spill(c,'#ff6424',w*p,h*.178,52,79,.43*beat)
        }else if(hall){
          for(const p of [.158,.452,.624])skylight(c,'#89eeff',w*p,0,143,361,-.49,.21);
          spill(c,'#80edff',w*.159,h*.068,69,65,.31);
          spill(c,'#ff8525',w*.96,h*.722,172,109,.58*beat)
        }else{
          // The throat, falling stream and splash stay locked to the same painting.
          const lip=w*.253,top=h*.252,bottom=h*.889;
          c.save();c.translate(lip,0);
          spill(c,'#ff852d',0,h*.084,176,158,.53*beat);
          spill(c,'#ff7823',0,bottom,162,66,.79*beat);
          for(let j=0;j<11;j++){
            const u=(t*(.41+.033*j)+hash(17,j))%1;
            const v=u*(.38+.62*u);
            spill(c,'#ffcd64',6*Math.sin(j*5+u),top+(bottom-top)*v,2+hash(3,j)*3,26+31*v,.61*Math.sin(Math.PI*u))
          }
          for(let j=0;j<22;j++){
            const u=(t*(.54+.46*hash(15,j))+hash(28,j))%1;
            const dx=(j%2?1:-1)*u*(36+hash(j,34)*95);
            spill(c,'#ffac49',dx,bottom-4*u*(1-u)*(23+72*hash(j,12)),2.5,3.7,.83*(1-u))
          }
          c.restore()
        }
      }
      c.restore()
    }
    function wheel(c,x,y,r,angle){
      c.save();c.translate(x,y);c.rotate(angle);
      c.drawImage(cinder.foundry,188,353,416,416,-r,-r,r*2,r*2);c.restore()
    }
    // An open truss carries the train. Bake the rivets and beams once.
    function trestle(){
      if(cinder.bridge)return cinder.bridge;
      const canvas=canvasOf(720,100),b=canvas.getContext('2d');
      const g=b.createLinearGradient(0,0,0,25);
      ['#daa171','#433746','#11121e','#30202a','#110c15','#ad512b'].forEach((v,i)=>g.addColorStop(i/5,v));
      b.fillStyle=g;b.fillRect(0,0,720,26);
      for(let x=0;x<720;x+=90){
        b.fillStyle='#100f1a';b.fillRect(x+38,6,14,94);
        for(const sign of [-1,1]){
          b.beginPath();b.moveTo(x+45+sign*45,23);b.lineTo(x+45,65);
          b.strokeStyle='#120f18';b.lineWidth=11;b.stroke();
          b.strokeStyle='#82442f';b.lineWidth=1;b.stroke()
        }
        b.fillStyle='#905834';b.fillRect(x+4,7,83,2);
        b.fillStyle='#141220';b.fillRect(x+28,3,34,17);
        b.fillStyle='#ed8f46';b.fillRect(x+39,10,12,3);
        for(let j=5;j<90;j+=16){b.fillStyle='#b27858';b.fillRect(x+j,18,2,2)}
      }
      cinder.bridge=canvas;return canvas
    }
    const wagons=[0,1,2,1,1,2];
    function railConvoy(view){
      const {ctx:c,calm,clear}=view,t=calm?0:view.t,scroll=calm?0:view.scroll;
      const y=463-(calm?0:(view.heroY/H-.5)*25),width=394,h=84,period=width*wagons.length+665;
      c.save();c.translate(0,y);c.imageSmoothingEnabled=true;
      const bridge=trestle();
      for(let x=-(scroll*.66%720);x<W;x+=720)c.drawImage(bridge,x,0,721,100);
      // Keep couplings and wheels fixed relative to the rail, even when banking.
      for(let first=555-period-(t*151%period);first<W;first+=period){
        for(let j=0;j<wagons.length;j++){
          const x=first+j*width,row=wagons[j];if(x+width<0||x>W)continue;
          c.save();c.translate(x,0);
          if(j){c.fillStyle='#251a1c';c.fillRect(-12,-21,26,9)}
          c.globalAlpha=clear?.58:.95;
          c.drawImage(cinder['rolling-stock'],0,row*200+1,960,198,0,-h+4,width,h);
          if(!clear){
            if(!row){
              spill(c,'#ecffff',24,-35,55,19,.8);
              spill(c,'#9edfff',-54,-35,130,4,.73);
              spill(c,'#ff911a',264,-33,55,12,.58)
            }else if(row===1){
              for(const edge of [99,194,314]){
                const power=calm?.24:Math.pow(.5+.5*Math.cos(t*2.6+edge+j),5);
                spill(c,'#90fffd',edge,-64,24,5,power*.62)
              }
            }else for(const hot of [86,197,310])spill(c,'#ff691d',hot,-40,58,32,.5+.12*Math.cos(t*4+j));
            for(const mount of [63,194,325]){
              const u=(t*3+hash(mount,j))%1;
              spill(c,'#ff9845',mount+u*40,-2-7*Math.sin(Math.PI*u),10,2,.72*(1-u))
            }
          }
          c.restore()
        }
      }
      c.restore()
    }
    function conveyor(view){
      const {ctx:c,calm,clear}=view,t=calm?0:view.t,travel=calm?0:view.scroll*.52;
      c.save();c.translate(0,calm?0:-(view.heroY/H-.5)*21);
      c.fillStyle='#100f19';c.fillRect(0,14,W,13);
      c.fillStyle='#806342';c.fillRect(0,24,W,2);
      for(let i=0;i<10;i++){
        const x=((i*164+125-travel)%1640+1640)%1640-64;if(x< -55||x>W+55)continue;
        const h=86+30*hash(i,21),w=h*.43;
        c.save();c.translate(x,23);
        c.fillStyle='#161a22';c.fillRect(-16,-8,32,15);c.fillRect(-3,0,6,20);
        c.fillStyle='#ffba66';c.fillRect(-6,-3,12,2);
        c.translate(0,14);c.rotate(calm?0:.056*Math.sin(t*1.53+i*1.9));
        c.globalAlpha=clear?.27:view.pressure?.48:.76;
        c.drawImage(cinder.foundry,0,352,180,420,-w/2,0,w,h);
        // A narrow moving reflection, confined to the glass below the clamp.
        if(!clear){
          const sweep=calm?.6:(.22*t+i*.37)%1;
          spill(c,'#aaffff',w*(sweep-.5)*.72,h*.59,3,h*.34,Math.sin(Math.PI*sweep)*.62)
        }
        c.restore()
      }
      c.restore()
    }
    function kiteCrate(c){
      if(cinder.crate)return cinder.crate;
      const panel=canvasOf(380,198),b=panel.getContext('2d');
      for(let i=0;i<5;i++){
        const x=39+59*i;
        b.fillStyle='#163444';b.fillRect(x,5,54,168);
        b.strokeStyle='#80e9ed';b.lineWidth=4;b.strokeRect(x+3,7,48,161)
      }
      const g=b.createLinearGradient(0,40,0,180);
      g.addColorStop(0,'#a46f46');g.addColorStop(.08,'#322738');g.addColorStop(.94,'#14131e');g.addColorStop(1,'#886146');
      b.fillStyle=g;b.fillRect(7,38,366,148);
      for(const x of [7,327])b.drawImage(cinder.foundry,0,0,180,348,x,29,45,158);
      b.textAlign='center';b.fillStyle='#ffd8a7';b.font='bold 26px sans-serif';b.fillText('KITE STATION',190,91);
      b.font='bold 40px sans-serif';b.fillText('5 PANES',190,145);
      cinder.crate=panel;return panel
    }
    function cinderMiddle(view,zone){
      if(!cinderSky(zone)||!cinder.foundry||!cinder['rolling-stock'])return false;
      const {ctx:c,calm,clear}=view,t=calm?0:view.t,d=calm?0:view.scroll;
      const train=zone.id==='trains',hall=zone.id==='glassworks',dim=view.fight?.32:view.pressure?.54:1;
      if(train)railConvoy(view);
      else if(hall){
        conveyor(view);
        const x=((1430-d*.52)%1690+1690)%1690-180;
        c.save();c.globalAlpha=clear?.38:.86;
        c.drawImage(kiteCrate(),x,396,190,99);c.restore()
      }else if(!clear){
        // The remote flywheel rides on a sill, under the overhead drive.
        c.save();c.globalAlpha=dim*.8;
        const x=755+26*Math.cos(t*.26);
        c.fillStyle='#120e15';c.fillRect(x-16,0,32,75);
        if(relief?.complete&&relief.naturalWidth===1536)poseAt(c,x,42,175,-.24,t*6,.88);
        else wheel(c,x,42,71,t*.62);
        c.restore()
      }
      if(!clear)drift(c,view,hall?'#8af9ff':'#ff9b46',hall?'air':'ember',t,d,dim*.92);
      return true
    }
    function cinderJoin(view,x){
      const {ctx:c}=view,angle=view.calm?0:view.t*.79;
      c.save();c.translate(x,0);
      const g=c.createLinearGradient(-48,0,48,0);
      ['#080917','#5e4c42','#161827','#272937','#0a0d16','#674332','#160e0b'].forEach((v,i)=>g.addColorStop(i/6,v));
      c.fillStyle=g;c.fillRect(-48,0,96,H);
      for(const side of [-1,1]){
        c.save();if(side<0){c.translate(0,H);c.scale(-1,-1)}
        c.drawImage(cinder.foundry,0,96,180,250,-53,-9,106,178);
        wheel(c,0,84,81,angle*side);wheel(c,0,209,46,-angle*side*1.76);
        c.restore()
      }
      c.restore()
    }
    // Local y=0 is the actual gap boundary. Keep the warning stripe there.
    // Extend only the polished shaft, never the head or the collar.
    function crusher(c,h,length,calm){
      if(!cinder?.foundry||h.variant!=='metal'||length<=0)return false;
      const r=h.width*.55,p=cinder.foundry;
      c.save();c.beginPath();c.rect(-r,0,r*2,length);c.clip();
      const body=Math.max(33,length-49);
      c.drawImage(p,0,45,180,139,-r,15,r*2,body-14);
      c.drawImage(p,0,179,180,169,-r,body,r*2,55);
      c.drawImage(p,0,0,180,60,-r,0,r*2,19);
      c.fillStyle='#ffbd5f';c.fillRect(-r,0,r*2,2.2);
      c.fillStyle='#fff7cf';c.fillRect(-r,0,7,3);c.fillRect(r-7,0,7,3);
      c.fillStyle='#bd8048';c.fillRect(-r,2,1.5,length);
      for(const s of [-1,1])spill(c,'#ff780e',s*r*.59,body+28,12,15,calm?.8:.72+.23*Math.sin(h.phase*4));
      c.restore();return true
    }
    function ladle(c,h,calm,clear){
      if(!cinder?.foundry||h.type!=='runner'||h.warn>0)return false;
      const r=h.r,t=calm?0:h.phase;
      c.save();c.translate(h.x,h.y);
      c.fillStyle='#0b0d15';c.fillRect(-r*.58,-r-13,r*1.16,9);
      c.fillStyle='#d9c4a8';c.fillRect(-r*.38,-r-12,r*.76,2);
      if(!clear){
        spill(c,'#ff6a17',r*.62,0,r*2.8,r*1.43,.62);
        for(let j=0;j<10;j++){
          const v=(t*2.43+hash(j,8))%1;
          spill(c,'#ff9e47',r*(.72+4.6*v),r*(-.48+v*(hash(j,4)-.37)),7,2,.94*(1-v))
        }
      }
      c.drawImage(cinder.foundry,188,0,320,348,-r*1.2,-r-11,2.4*r,2*r+13);
      spill(c,'#ff8b22',0,-r*.34,1.28*r,.54*r,.54+.18*Math.sin(t*7));
      c.restore();return true
    }
    // Pelagic Trench. The first plate doubles as the mission thumbnail.
    let sea=null;
    function loadSea(active){
      if(sea)sea.disposed=true;
      const kit=sea=active?{}:null;if(!kit)return;
      for(const name of ['shelf','drop','bridge','reef','pressure']){
        const src='assets/field/pelagic/'+name+'-v317.webp';
        const cover=name==='shelf'&&image?.(src);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,src,pic=>{kit[name]=pic})
      }
    }
    function seaPlate(zone){
      if(!sea)return null;
      return zone.id==='shelf'&&sea.cover?.ready?sea.cover:sea[zone.id]
    }
    // All painted highlights, reflections and the sonar share one projection.
    function seaFrame(view,zone){
      const pic=seaPlate(zone),t=view.calm?0:view.t;
      const h=H*1.045,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=zone.id==='shelf'?.12+.74*smooth(t/21):zone.id==='drop'?.45+.34*Math.sin(.071*t-2):.5+.076*Math.sin(.14*t);
      const x=(W-w)*pan,y=(H-h)*.5-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*19);
      return {pic,t,x,y,w,h,bx:x+w*(zone.id==='drop'?.758:.743),by:y+h*(zone.id==='drop'?.582:.671)}
    }
    function ocean(view,zone){
      const {ctx:c,clear}=view,{pic,t,x,y,w,h}=seaFrame(view,zone);
      c.save();c.imageSmoothingEnabled=true;c.drawImage(pic,x,y,w,h);
      c.translate(x,y);
      if(zone.id==='bridge'){
        // The nameplate sits on the step beneath the missing command chair.
        c.save();c.translate(w*.5,h*.865);
        c.fillStyle='#0b141a';c.fillRect(-69,-7,138,14);
        c.strokeStyle='#987944';c.lineWidth=.9;c.strokeRect(-69,-7,138,14);
        c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle='#e5cba1';
        c.fillText('A M B A S S A D O R',0,3,127);c.restore()
      }
      if(!clear&&zone.id==='shelf'){
        // Small changes in angle about the same pool of sunlight.
        for(let i=0;i<6;i++){
          const a=Math.sin(t*.57+i*2.6);
          skylight(c,'#d0fff6',w*(.105+i*.03),10,110+i*10,290+i*30,-.22-i*.083+a*.048,.25+.09*a)
        }
        for(let j=0;j<17;j++){
          const u=hash(j,18),f=.5+.5*Math.sin(t*1.75+27*u);
          spill(c,'#b8ffe8',w*(.3+.36*u)+15*f,h*(.88+.1*hash(j,4)),34,5,.45*f)
        }
      }else if(!clear&&zone.id==='bridge'){
        const a=Math.sin(t*.74);
        skylight(c,'#81fbff',w*.685,h*.215,210,445,.55+.03*a,.42);
        spill(c,'#66faff',w*.691,h*.211,110,13,.54+.21*a);
        spill(c,'#ffdda6',w*.5,h*.8,133,18,.34+.12*a)
      }
      c.restore()
    }
    // A shoal climbs into the upper light, turning its tails in depth.
    // Body and tail angles follow the same path with a short phase delay.
    function shoal(view,t,d){
      const c=view.ctx;
      c.save();c.fillStyle='#033443';c.strokeStyle='#62c2bb';c.lineWidth=.8;
      for(let i=0;i<22;i++){
        const u=hash(i,7),z=hash(i,49),a=9*t+u*31;
        const x=1400-((d*.84+u*306+136)%1780),y=117+49*z+18*Math.sin(t*.88+u*3);
        if(x< -24||x>W+24)continue;
        const scale=.37+.55*z,tail=10+6*Math.cos(a);
        c.save();c.translate(x,y);c.rotate(-.13*Math.cos(t*.88+u*3));c.scale(scale,scale);
        c.globalAlpha=.27+.38*z;
        c.beginPath();c.moveTo(-14,0);c.quadraticCurveTo(-4,-7,8,-1);
        c.lineTo(tail,-5);c.lineTo(tail-1,4);c.lineTo(8,1);c.quadraticCurveTo(-3,6,-14,0);c.fill();
        c.beginPath();c.moveTo(-12,-1);c.quadraticCurveTo(-5,-6,4,-2);c.stroke();c.restore()
      }
      c.restore()
    }
    function seaPass(view,zone){
      if(!seaPlate(zone))return false;
      const {ctx:c,clear,calm}=view,t=calm?0:view.t,d=calm?0:view.scroll;
      const lift=calm?0:(view.heroY/H-.5)*22;
      c.save();c.imageSmoothingEnabled=true;
      if(zone.id==='shelf'){
        if(!clear){
          shoal(view,t,d);
          // One migrating pair, high and behind the shoal.
          if(!calm)for(let i=0;i<2;i++){
            const x=1370+148*i-88*t;
            if(x> -120&&x<W+120)poseAt(c,x,110+28*i+14*Math.sin(t*.62+i),165-49*i,.12,t*9+11*i,.34-.09*i)
          }
        }
        if(sea.reef){
          // Two grounded escorts, each passing once before the shelf ends.
          for(const [cx,y,w,angle,flip] of [[298,480,537,.055,1],[1034,468,397,-.14,-1]]){
            const x=cx-d*.39;if(x< -w*.6||x>W+w*.6)continue;
            c.save();c.translate(x,y-lift);c.rotate(angle);c.scale(flip,1);
            c.globalAlpha=clear?.35:.93;c.drawImage(sea.reef,0,0,896,236,-w/2,-w*.145,w,w*.264);
            if(!clear)spill(c,'#8effea',w*.16,w*.019,77,8,.16+.11*Math.cos(t*1.5));
            c.restore()
          }
        }
      }else if(zone.id==='drop'&&sea.reef&&!clear){
        for(let j=0;j<6;j++){
          const x=((j*282-d*.39)%1692+1692)%1692-112;
          if(x< -104||x>W+104)continue;
          const h=100+hash(j,18)*110;
          c.save();c.translate(x,H+19-lift);c.scale(j%2?1:-1,1);
          c.globalAlpha=view.pressure?.55:.88;
          c.drawImage(sea.reef,600,244,260,344,-h*.37,-h,h*.74,h);
          spill(c,'#665aff',h*.135,-h*.665,46,21,.6+.22*Math.sin(t*1.94+j));c.restore()
        }
      }else if(zone.id==='bridge'&&sea.pressure&&!clear){
        for(let j=0;j<3;j++){
          const x=((j*546-d*.49)%1638+1638)%1638-100;
          if(x< -91||x>W+91)continue;
          const w=104+hash(j,81)*74;
          c.save();c.translate(x,-14-lift);c.rotate(.035*Math.sin(t*1.23+j));
          c.globalAlpha=view.fight?.4:.8;c.drawImage(sea.pressure,100,254,286,258,-w/2,0,w,w*.9);c.restore()
        }
      }
      c.restore();return true
    }
    function reefEdge(view,zone){
      if(!seaPlate(zone))return false;
      const {ctx:c,calm}=view,t=calm?0:view.t,d=calm?0:view.scroll;
      if(zone.id==='shelf'&&sea.reef){
        for(let j=0;j<9;j++){
          const x=((j*187+70-d*.83)%1683+1683)%1683-100;
          if(x< -110||x>W+110)continue;
          const h=115+hash(j,38)*70;
          c.save();c.translate(x,H+22-(calm?0:(view.heroY/H-.5)*31));
          if(j%3===0){
            c.globalAlpha=.89;c.drawImage(sea.reef,276,244,320,250,-h*.62,-h*.75,h*1.24,h*.97)
          }else{
            c.rotate(-.18+.07*Math.sin(t*1.45+j*2));c.scale(j%2?1:-1,1);
            c.globalAlpha=.72;c.drawImage(sea.reef,0,244,272,316,-h*.36,-h,h*.72,h)
          }
          c.restore()
        }
      }
      paintBubbles(view,zone.bubbles);return true
    }
    function beaconGlow(view,zone){
      if(!seaPlate(zone)||zone.id==='shelf')return;
      const {ctx:c,calm,clear}=view,{bx,by,t}=seaFrame(view,zone);
      const f=calm?.48:Math.pow(1-Math.min(1,t%3.6/1.24),2);
      spill(c,'#ff9730',bx,by,32+f*64,32+f*64,.50+.24*f);
      spill(c,'#ffde83',bx,by,11+13*f,9,.81);
      if(!clear){
        spill(c,'#ffb148',bx,by,115,3,f*.77);
        if(zone.id==='bridge')spill(c,'#ff9336',bx,by+82,11,82,.48*f)
      }
    }
    function seaJoin(view,x){
      const c=view.ctx;
      c.save();c.translate(x,0);
      if(current.id==='drop'){
        c.fillStyle='#04162b';c.fillRect(-40,0,80,H);
        for(let j=0;j<4;j++){
          c.save();c.translate(0,145*j-28);c.scale(j%2?-1:1,1);
          c.drawImage(sea.reef,600,249,260,339,-110,-25,220,291);c.restore()
        }
      }else{
        for(let i=0;i<2;i++){
          c.save();if(i===1){c.translate(0,H);c.scale(1,-1)}
          c.drawImage(sea.pressure,0,210,90,306,-43,0,86,H/2+1);c.restore()
        }
      }
      c.restore()
    }
    // Gameplay coordinates are the anchor, including the exact door lips.
    function seaDebris(c,h,calm,clear){
      if(!sea?.pressure||(!h.mine&&h.variant!=='jelly'))return false;
      const r=h.r,t=calm?0:h.phase,p=sea.pressure;
      c.save();c.translate(h.x,h.y);c.imageSmoothingEnabled=true;
      if(h.mine){
        const pulse=.76+.18*Math.cos(t*5);
        c.save();c.rotate(calm?0:h.rot);
        c.drawImage(p,0,0,200,200,-r,-r,2*r,2*r);c.restore();
        // Keep the mine's hot core legible at the minimum 13px radius.
        c.beginPath();c.arc(0,0,r*.278,0,Math.PI*2);c.lineWidth=1.4;c.strokeStyle=h.color;c.stroke();
        spill(c,h.color,0,0,r*.76,r*.76,pulse);
        spill(c,'#eaffec',-r*.08,-r*.08,r*.29,r*.29,.83);
        if(!clear)spill(c,h.color,0,0,r*1.6,r*1.6,.32*pulse)
      }else{
        // Trailing filaments lag the contraction of the bell. The shear is
        // zero at the join, so the two parts never separate as it swims.
        const beat=Math.sin(3.1*t),w=r*(1.17+.11*beat),bell=r*(1.52-.17*beat);
        const lip=bell*.39,shear=.17*Math.sin(t*2.25),tail=r*(1.35+.16*Math.sin(3.1*t-.8));
        if(!clear)spill(c,'#846cff',0,0,r*1.75,r*1.5,.5);
        c.drawImage(p,212,0,240,139,-w,lip-bell,2*w,bell);
        c.translate(0,lip);c.transform(1,0,shear,1,0,0);
        c.drawImage(p,212,139,240,107,-w,-.3,2*w,tail);
      }
      c.restore();return true
    }
    function seaDoor(c,h,length,calm){
      if(!sea?.pressure||h.variant!=='bulkhead'||length<=0)return false;
      const r=h.width*.55,p=sea.pressure;
      c.save();c.beginPath();c.rect(-r,0,r*2,length);c.clip();
      c.fillStyle='#131e28';c.fillRect(-r,0,r*2,length);
      // Retain the heavy sealing edge even on very short arms.
      for(let y=0;y<length;y+=r*6.68)c.drawImage(p,0,210,90,306,-r,y,r*2,r*6.8);
      c.fillStyle='#ffdd84';c.fillRect(-r,0,r*2,2);
      if(!calm)spill(c,'#ffae42',0,r*1.8,r*.45,r*1.34,.4+.2*Math.cos(4*h.phase));
      c.restore();return true
    }
    // Crystal Vesper. Keep the moving backdrop, its lamps and the reflected
    // rose window in one camera space. Only the nearer ledges scroll past.
    let vesper=null;
    function loadVesper(active){
      if(vesper)vesper.disposed=true;
      const kit=vesper=active?{}:null;if(!kit)return;
      for(const slot of ['cathedral','lightless','geode','relics','hazards']){
        const path='assets/field/vesper/'+slot+'-v318.webp';
        const cover=slot==='cathedral'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,path,pic=>{kit[slot]=pic})
      }
    }
    function vesperArt(zone){
      if(!vesper||!zone)return null;
      return zone.id==='cathedral'&&vesper.cover?.ready?vesper.cover:vesper[zone.id]
    }
    function vaultFrame(view,zone){
      const pic=vesperArt(zone),t=view.calm?0:view.t;
      const lift=view.calm?0:clamp(view.heroY/H-.5,-.5,.5);
      const h=H*1.055,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=zone.id==='cathedral'?.1+.59*smooth(t/21):zone.id==='lightless'?.54+.38*Math.sin(.073*t-2):.5+.15*Math.sin(t*.095);
      return {pic,t,w,h,x:(W-w)*pan,y:(H-h)*.5-lift*22}
    }
    function astrolabe(c,x,y,r,angle,alpha){
      if(!vesper.relics)return;
      c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(angle);
      c.drawImage(vesper.relics,360,360,356,356,-r,-r,r*2,r*2);c.restore()
    }
    const spectrum=['#ff727f','#ffc568','#94ffda','#7acbff','#ab7fff'];
    function vault(view,zone){
      const {ctx:c,calm,clear}=view,{pic,t,x,y,w,h}=vaultFrame(view,zone);
      c.save();c.translate(x,y);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(pic,0,0,w,h);
      if(!clear&&zone.id==='cathedral'){
        const cx=w*.257,cy=h*.157,ry=h*.878;
        astrolabe(c,cx,cy,97,t*.072,.47);
        // Pick up the window's actual colors in the pool. Offset thin bands
        // at slightly different speeds, confined to the reflected image.
        if(!calm){
          c.save();c.globalAlpha=.58;
          for(let j=0;j<12;j++){
            const row=.818+j*.009,dx=Math.sin(2.4*t+j*1.7)*2.8+Math.sin(t+3*j);
            c.drawImage(pic,pic.naturalWidth*.182,pic.naturalHeight*row,pic.naturalWidth*.15,pic.naturalHeight*.009,
              cx-w*.075+dx,h*row,w*.15,h*.009)
          }
          c.restore()
        }
        // The mirrored movement shares the exact hinge of the window.
        c.save();c.translate(cx,ry);c.scale(1,-.48);
        astrolabe(c,0,0,97,t*.072,.29);c.restore();
        const sun=.67+.12*Math.sin(t*1.4);
        spill(c,'#ffdc97',cx,cy,112,102,sun);
        spill(c,'#ffdf9e',cx,ry,93,26,sun);
        for(let j=0;j<5;j++)skylight(c,spectrum[j],cx,cy,76,266,.25+.049*j+.095*Math.sin(.47*t),.235);
        for(let i=0;i<14;i++){
          const u=hash(i,77),a=t*2.45+u*27;
          spill(c,'#9bb9ff',cx+156*Math.sin(13*u)+10*Math.sin(a),ry+(u-.57)*65,12+u*24,2,.22+.18*Math.cos(a))
        }
      }else if(!clear&&zone.id==='lightless'){
        // Thin vertical streaks stay inside the two tiers of the waterfall.
        for(let j=0;j<15;j++){
          const lower=j%2,u=(hash(8,j)+t*(.8+.37*hash(9,j)))%1;
          spill(c,'#77ffe1',w*((lower?.24:.17)+hash(7,j)*.072),h*((lower?.885:.773)+u*(lower?.052:.094)),2,10,.64*Math.sin(u*Math.PI))
        }
        astrolabe(c,w*.966,h*.916,w*.137,-t*.05,.52)
      }else if(zone.id==='geode'){
        const b=calm?.46:breath(t,zone.breath),cx=w*.501,cy=h*.829;
        // Keep the pearl in its socket. Light travels out through the seams.
        if(!clear){
          // Fine points travel along the painted gold veins on the exhale.
          const u=t%zone.breath/zone.breath;
          if(!calm&&u>.42)for(const side of [-1,1]){
            const v=(u-.42)/.58;
            const px=cx+side*w*(.104+.238*v),py=cy+h*(.082-.105*v-.021*Math.sin(v*7));
            spill(c,'#ff9152',px,py,64,9,Math.sin(v*Math.PI)*.57)
          }
        }
        if(!clear)for(const side of [-1,1])for(let j=1;j<6;j++){
          const u=j/6,p=calm?.23:breath(t+zone.breath-u*1.1,zone.breath);
          spill(c,'#ff9455',cx+side*u*w*.52,h*(.904-.089*u+.028*Math.cos(u*10)),98,21,p*.48)
        }
      }
      c.restore()
    }
    // Project drifting minerals through a shallow volume. The larger pieces
    // move faster. None enter the central ribbon used by the warning rails.
    function vesperPass(view,zone){
      if(!vesperArt(zone))return false;
      if(view.clear)return true;
      const {ctx:c,calm}=view,t=calm?0:view.t,d=calm?0:view.scroll;
      const cave=zone.id==='lightless',warm=zone.id==='geode';
      const gain=view.fight?.4:view.pressure?.6:1;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      if(!cave)for(let j=0;j<5;j++){
        const z=.54+hash(j,48)*.72;
        const x=((j*368+478-d*.23*z)%1840+1840)%1840-135;
        if(x< -115||x>W+115)continue;
        const y=(j%2?H-86:85)+13*Math.sin(t*.63+j);
        poseAt(c,x,y,122*z,.14*Math.sin(t*.55+j),t*(4+z)+j*12,gain*(warm?.25:.48))
      }
      const color=cave?'#6fe8ff':warm?'#ffb684':'#c8e0ff';
      for(let j=0;j<24;j++){
        const z=.4+hash(j,39),u=hash(j,5),x=((u*1370-d*z*.51)%1370+1370)%1370-82;
        if(x<0||x>W)continue;
        const side=hash(j,4)>.5,y=(side?H:0)+(side?-1:1)*(28+hash(j,2)*109+13*Math.sin(j+t*.58));
        const p=Math.pow(.5+.5*Math.cos(t*1.64+40*u),4)*gain;
        if(p<.04)continue;
        spill(c,color,x,y,z*6,z*6,p*.91);
        if(p>.58)spill(c,color,x,y,z*18,1.2,p*.6)
      }
      c.restore();return true
    }
    function vesperLedge(view,zone){
      if(!vesperArt(zone))return false;
      if(!vesper.relics)return true;
      const {ctx:c,calm}=view,d=calm?0:view.scroll,t=calm?0:view.t;
      const cave=zone.id==='lightless',warm=zone.id==='geode';
      const lift=calm?0:(view.heroY/H-.5)*31;
      const stride=cave?310:376;
      for(let i=0;i<6;i++){
        const x=((i*stride+152-d*.81)%(stride*6)+stride*6)%(stride*6)-136;
        if(x< -145||x>W+145)continue;
        const n=hash(i,23),w=(cave?184:warm?156:100)+86*n;
        c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.translate(x,(cave?-24:H+25)-lift);c.scale(i%2?-1:1,1);
        if(cave){
          c.globalAlpha=.89;c.drawImage(vesper.relics,0,360,356,332,-w/2,-12,w,w*.69);
          spill(c,'#48ffc7',w*.088,w*.43-12,20,46,.43+.15*Math.cos(i+2*t))
        }else{
          const h=w*(warm?.55:.82);
          c.globalAlpha=view.fight?.63:.87;
          if(warm)c.drawImage(vesper.relics,360,0,356,260,-w*.5,-h,w,h);
          else c.drawImage(vesper.relics,0,0,312,356,-w*.5,-h,w,h);
          const p=Math.pow(.5+.5*Math.sin(t*1.9+i),5);
          spill(c,warm?'#ffac80':'#b2edff',w*(warm?.277:.067),-h*.78,36,5,.75*p)
        }
        c.restore()
      }
      return true
    }
    function crystalThreshold(view,x){
      const {ctx:c}=view,geo=current.id==='geode',t=view.calm?0:view.t;
      c.save();c.translate(x,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      c.fillStyle='#0a0913';c.fillRect(-37,0,74,H);
      for(const side of [-1,1]){
        c.save();if(side<0){c.translate(0,H);c.scale(-1,-1)}
        c.drawImage(vesper.hazards,96,0,116,472,-58,-50,116,442);
        if(geo){c.scale(1,-1);c.drawImage(vesper.relics,360,0,356,260,-114,-134,228,173)}
        else c.drawImage(vesper.relics,0,360,356,332,-121,-36,242,202);
        c.restore()
      }
      astrolabe(c,0,H*.5,70,t*.25,.73);c.restore()
    }
    function vesperGlow(view,zone){
      if(!vesperArt(zone)||zone.id==='cathedral')return;
      const {ctx:c}=view,{x,y,w,h,t}=vaultFrame(view,zone);
      if(zone.id==='geode'){
        const p=view.calm?.4:breath(t,zone.breath);
        if(!view.clear)spill(c,'#ffc684',x+w*.478,y+h*.785,52,8,.31*p)
      }else if(!view.clear){
        for(let j=0;j<13;j++){
          const u=hash(j,31);
          spill(c,'#58efff',x+w*u,y+h*(.108+hash(j,37)*.125),5,13,.29+.25*Math.sin(t*1.7+u*28))
        }
      }
    }
    // Local y=0 is the edge of the safe gap. Full-width lit caps show
    // exactly where the stone stops, even with the player's lamp turned away.
    function caveTooth(c,h,length,beam,calm,clear){
      if(!vesper?.hazards||h.variant!=='cavern'||length<=0)return false;
      const r=h.width*.55,seen=lit(beam,h.x,h.gapY),p=calm?.7:.67+.15*Math.sin(h.phase*3);
      c.save();c.beginPath();c.rect(-r,0,2*r,length);c.clip();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      c.fillStyle='#0c1828';c.fillRect(-r,0,r*2,length);
      c.save();c.globalAlpha*=.67+.33*seen;
      c.drawImage(vesper.hazards,96,95,116,375,-r,0,2*r,Math.max(length,145));c.restore();
      if(vesper.relics)c.drawImage(vesper.relics,0,369,356,104,-r,0,2*r,37);
      c.fillStyle='#89fff1';c.fillRect(-r,0,r*2,2.6);
      for(const s of [-1,1]){
        c.fillStyle='#eaffff';c.fillRect(s*r-4,0,8,5);
        if(!clear)spill(c,'#56ffda',s*r*.63,6,23,28,p)
      }
      c.restore();return true
    }
    function vesperFall(c,h,calm,clear){
      if(!vesper?.hazards||!['crystal','rock'].includes(h.variant))return false;
      const r=h.r,a=vesper.hazards;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      if(h.variant==='crystal'){
        if(h.warn<=0&&!calm&&!clear)spill(c,'#d484ff',0,-r*1.55,r*.65,r*2.65,.69);
        // Dark keyline against the rose window, white bevel in the nave.
        c.lineJoin='round';c.beginPath();c.moveTo(0,-r*1.26);c.lineTo(.8*r,-r*.16);
        c.lineTo(0,1.49*r);c.lineTo(-.8*r,-.16*r);c.closePath();
        c.strokeStyle='#16092c';c.lineWidth=5;c.stroke();
        c.strokeStyle='#f6eaff';c.lineWidth=2.5;c.stroke();
        c.drawImage(a,220,0,152,264,-r*.82,-r*1.29,r*1.64,r*2.8);
        spill(c,'#ffe2ff',0,-r*.15,r*.76,r*.6,calm?.63:.54+.24*Math.sin(h.phase*8))
      }else{
        if(!clear)spill(c,'#55ffdd',0,0,r*1.6,r*1.6,.54);
        c.rotate(calm?0:h.rot);c.drawImage(a,380,0,232,230,-r*1.07,-r*1.07,r*2.14,r*2.14)
      }
      c.restore();return true
    }
    function vesperSpear(c,h,calm,clear){
      if(!vesper?.hazards||h.variant!=='crystal'||h.warn>0)return false;
      const len=h.reach*h.grow;if(len<=0)return true;
      const w=h.width,tip=Math.min(len,1.1*w),stem=len-tip;
      // The point travels with the collision line. Reveal the shaft behind
      // it without stretching the facets on the tip during extension.
      c.save();c.transform(1,0,h.lean/h.reach,1,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      if(stem>0)c.drawImage(vesper.hazards,4,348-stem*1.25,80,stem*1.25,-w/2,0,w,stem+.5);
      c.drawImage(vesper.hazards,4,348,80,124,-w/2,stem,w,tip);
      if(!clear)spill(c,'#f496ff',0,len-4,21,22,calm?.65:.67+.23*Math.cos(h.phase*7));
      c.restore();return true
    }
    // The stage lance follows one frozen line. Keep both rails in place
    // throughout the countdown and limit the white core to the firing time.
    function prismLine(c,h,warning,calm,clear,duration){
      if(!vesper||h.variant!=='prism')return false;
      c.save();c.translate(h.x,h.y);c.rotate(h.angle);
      const line=(y,width,color)=>{
        c.strokeStyle=color;c.lineWidth=width;
        c.beginPath();c.moveTo(-1250,y);c.lineTo(1250,y);c.stroke()
      };
      if(warning){
        const heat=1-clamp(h.warn/duration,0,1);
        c.fillStyle='#110b2bb8';c.fillRect(-1250,-15,2500,30);
        for(const s of [-1,1]){
          line(s*13,4,'#110f28');line(s*13,1.6,'#d4fcff')
        }
        c.setLineDash([13,14]);c.lineDashOffset=calm?0:-heat*81;
        line(0,2,'#ffaceb');c.setLineDash([]);
        const n=calm?5:9-heat*6;
        c.fillStyle='#fff6ff';
        for(let i=-2;i<=8;i++)for(const sign of [-1,1]){
          const x=i*136;c.beginPath();c.moveTo(x-5,11*sign);c.lineTo(x+5,11*sign);c.lineTo(x,n*sign);c.fill()
        }
      }else{
        line(0,30,'#14092c');line(0,26,'#af6afe');line(0,21,'#79e5ff');line(0,14,'#ffffff');
        if(!clear){
          c.globalCompositeOperation='lighter';line(-17,6,'#da93ff40');line(17,6,'#70deff40')
        }
      }
      c.restore();return true
    }
    // Iron Orchard. The seed cases in the morning light keep time with the sleepers.
    let orchard=null;
    function loadOrchard(active){
      if(orchard)orchard.disposed=true;
      const kit=orchard=active?{}:null;if(!kit)return;
      for(const slot of ['canopy','bloom','harvest','gear','mill','clearing']){
        const path='assets/field/orchard/'+slot+'-v319.webp';
        const cover=slot==='canopy'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,path,pic=>{
          kit[slot]=pic;
          if(slot==='gear'){
            // Bake the unlit bank once. It must read as solid steel behind the passing legs.
            const far=canvasOf(412,320),b=far.getContext('2d');
            b.drawImage(pic,0,0);b.globalCompositeOperation='source-atop';
            b.fillStyle='#102737ce';b.fillRect(0,0,412,320);kit.farGear=far
          }
        })
      }
    }
    function orchardArt(zone){
      if(!orchard||!zone)return null;
      return zone.id==='canopy'&&orchard.cover?.ready?orchard.cover:orchard[zone.id]
    }
    const lanterns={
      canopy:[[.068,.13],[.088,.19],[.372,.173],[.489,.228],[.663,.223],[.907,.107],[.935,.183]],
      harvest:[[.055,.76],[.21,.76],[.413,.76],[.6,.76],[.78,.76],[.957,.76]],
      clearing:[[.03,.18],[.114,.303],[.256,.18],[.433,.06],[.596,.186],[.729,.242]]
    };
    function paintOrchard(view,zone){
      const {ctx:c,calm,clear}=view,pic=orchardArt(zone),t=calm?0:view.t;
      const mill=zone.id==='harvest',gold=zone.id==='clearing',beat=pulseOf(zone,view);
      const h=H*1.05,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=gold?.51+.26*Math.sin(.083*t):mill?.5+.4*Math.sin(.101*t+2.9):.08+.78*smooth(t/22);
      const x=(W-w)*pan,y=(H-h)*.5-(calm?0:clamp(view.heroY/H-.5,-.5,.5)*21);
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
      c.drawImage(pic,x,y,w,h);
      if(!clear){
        const sun=x+w*(gold?.816:mill?.62:.15),sky=y+h*(gold?.092:mill?.11:.02);
        const color=gold?'#ffad45':'#9ce6ff',lean=gold?.77:mill?.46:-.48;
        skylight(c,color,sun,sky,272,388,lean+.035*Math.sin(t*.36),gold?.38:.21);
        spill(c,color,sun,sky,204,134,.15+.04*Math.sin(t*.87));
        for(const [u,v] of lanterns[zone.id]){
          const px=x+w*u,py=y+h*v,p=.29+.11*Math.sin(t*1.8+19*u)+beat*.47;
          spill(c,'#ff921f',px,py,mill?57:52,mill?11:60,p);
          if(!mill){
            // Shivering reflections break up in the rain and lengthen as it clears.
            const shore=y+h*(gold?.916:.933);
            c.save();c.fillStyle='#ffd695';
            for(let k=0;k<9;k++){
              const wave=Math.sin(4*t+k*7.5+u*44);
              c.globalAlpha=p*(.44+.32*wave);
              c.fillRect(px+wave*(4+k)-6,shore+k*4,6+k+wave*5,1)
            }
            c.restore()
          }
        }
        if(mill){
          for(let i=0;i<7;i++)spill(c,'#ff6413',x+w*(i+.5)/7,y+h*.968,158,52,.34+.13*Math.sin(t*4+i*7));
          for(const u of [.258,.308,.354])for(let j=0;j<4;j++){
            const age=(t*.33+j*.25+u)%1;
            spill(c,'#92b5bf',x+w*(u-age*.078),y+h*((u===.354?.09:.16)-age*.16),20+age*45,24+age*15,.13*(1-age))
          }
        }
      }
      c.restore();
      if(zone.storm)paintStorm(view,zone.storm)
    }
    function leafFan(c,x,y,size,turn){
      c.save();c.translate(x,y);c.rotate(turn);
      c.drawImage(orchard.bloom,0,304,300,300,-size*.5,-size,size,size);c.restore()
    }
    function orchardPass(view,zone){
      if(!orchardArt(zone))return false;
      if(view.clear||!orchard.bloom)return true;
      const {ctx:c}=view,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      if(zone.id==='harvest'){
        // A second line on the far viaduct, lost in the steam.
        if(orchard.mill){
          const x=1210-(scroll*.51)%1640;
          const rail=H*.773-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*21);
          c.globalAlpha=.49;c.drawImage(orchard.mill,x,rail-49,268,50);
          spill(c,'#ff9f22',x+13,rail-11,47,9,.8)
        }
      }else{
        const gold=zone.id==='clearing',beat=pulseOf(zone,view);
        for(let i=0;i<5;i++){
          const x=((i*311+115-scroll*.34)%1555+1555)%1555-100;
          if(x>W+70)continue;
          const len=82+hash(i,12)*71,sway=.068*Math.sin(t*1.17+i*1.65);
          c.save();c.globalAlpha=.82;c.translate(x,-12);c.rotate(sway);
          if(i%2===0){
            const open=gold&&i!==2,size=open?78:58;
            c.drawImage(orchard.bloom,0,0,94,300,-12,-21,24,len-size+34);
            if(open)c.drawImage(orchard.bloom,304,304,300,300,-39,len-size,78,78);
            else c.drawImage(orchard.bloom,304,0,170,300,-18,len-size,36,58);
            spill(c,open?'#62ffe0':'#ffa423',0,len-size*(open?.48:.33),40,39,.29+beat*.43)
          }else{
            c.strokeStyle='#151c16';c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.lineTo(0,len-52);c.stroke();
            poseAt(c,0,len-40,108,0,t*2.6+6*i,.93)
          }
          c.restore()
        }
      }
      c.restore();return true
    }
    function orchardLedge(view,zone){
      if(!orchardArt(zone))return false;
      const {ctx:c}=view,scroll=view.calm?0:view.scroll,t=view.calm?0:view.t;
      if(!view.clear&&orchard.bloom){
        c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
        const mill=zone.id==='harvest';
        for(let i=0;i<6;i++){
          const x=((i*247+156-scroll*.96)%1482+1482)%1482-146;
          if(x>W+140)continue;
          const size=96+hash(i,7)*96;
          c.globalAlpha=mill?.74:.93;
          leafFan(c,x,H+size*(mill?.76:.47),size,.26+.036*Math.sin(t*1.6+i));
          if(!mill&&i%2===0)leafFan(c,x+80,-size*.53,size,3.05+.05*Math.sin(t+i))
        }
        c.restore()
      }
      if(zone.rain)paintRain(view,zone.rain);
      if(zone.motes)paintMotes(view,zone.motes);
      return true
    }
    function orchardJoin(view,x){
      const c=view.ctx;c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      c.fillStyle='#091618';c.fillRect(x-25,0,50,H);
      c.drawImage(orchard.bloom,0,0,94,300,x-72,-24,144,H+48);
      leafFan(c,x-28,H+41,232,-.38);leafFan(c,x+34,-41,206,2.77);
      c.restore()
    }
    // Gate arms are drawn from the edge of the safe gap, in the solid direction.
    function cableBloom(c,h,length,calm,clear){
      if(!orchard?.bloom||h.variant!=='vine')return false;
      const r=h.width*.55,t=calm?0:h.phase;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      for(let y=32;y<length;y+=195)c.drawImage(orchard.bloom,0,0,94,300,-r,y,r*2,214);
      c.drawImage(orchard.bloom,304,304,300,300,-r,0,2*r,2*r);
      // A reflected strip of light spans the full width of the collision edge.
      c.strokeStyle='#a8ffdf';c.lineWidth=1.6;c.beginPath();c.moveTo(-r,7);c.lineTo(-r+6,1);c.lineTo(r-6,1);c.lineTo(r,7);c.stroke();
      spill(c,'#55ffd4',0,r,clear?10:34,clear?10:28,.53+.26*Math.cos(t*3.6));
      c.restore();return true
    }
    function millCarriage(c,left,bob,phase,calm,clear){
      if(!orchard?.mill)return false;
      c.save();c.translate(left,bob-14);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
      c.drawImage(orchard.mill,0,0,960,176);
      c.textAlign='center';c.fillStyle='#dfc89d';c.font='900 23px Oxanium, sans-serif';
      c.fillText('KITE MILL',545,107,144);
      c.font='700 11px Oxanium, sans-serif';c.fillText('HARVESTER  07',545,124,130);
      const blink=calm?.6:.56+.35*Math.sin(phase*5);
      for(const x of [444,617,744])spill(c,'#ff8821',x,67,32,26,blink);
      if(!clear)for(const x of [46,164,290,463,648,772,893])spill(c,'#ffac34',x,x===46?134:146,68,12,.55);
      c.restore();return true
    }
    function millLeg(c,h,far){
      if(!orchard?.gear)return false;
      const gear=far&&orchard.farGear||orchard.gear,y=h.foot,r=far?28:h.width*.55;
      c.save();c.translate(h.x,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
      if(far)c.globalAlpha*=.92;
      else{
        const depth=clamp((y-150)/(H-162),0,1);
        c.fillStyle='rgba(3,9,12,'+(.2+.53*depth)+')';c.beginPath();c.ellipse(0,H-9,27+22*depth,7,0,0,Math.PI*2);c.fill()
      }
      // Only the polished rod changes length. The ram and the shoe slide over it.
      const chrome=c.createLinearGradient(-15,0,15,0);
      for(const [p,color] of [[0,'#0b0d10'],[.15,'#565961'],[.32,'#ffedd4'],[.45,'#848b91'],[.65,'#1d2732'],[.9,'#98b0bc'],[1,'#151319']])chrome.addColorStop(p,color);
      c.fillStyle=chrome;c.fillRect(-15,92,30,y-122);
      if(far){c.fillStyle='#102737ce';c.fillRect(-15,92,30,y-122)}
      c.save();c.beginPath();c.rect(-r,85,2*r,y-114);c.clip();
      c.drawImage(gear,0,0,90,300,-25,85,50,180);
      c.drawImage(gear,0,0,90,300,-22,y-148,44,126);c.restore();
      c.drawImage(gear,164,0,152,152,-r,y-2*r,r*2,r*2);
      c.drawImage(gear,96,164,152,152,-r,97-r,r*2,r*2);
      if(!far){
        c.fillStyle='#ffc650';c.fillRect(-r+6,y-5,10,2);c.fillRect(r-16,y-5,10,2);
        spill(c,'#ff9f23',0,97,29,29,.32)
      }
      c.restore();return true
    }
    function millBlade(c,h,ready,clear){
      if(!orchard?.gear)return false;
      const r=h.r*1.06;
      if(ready&&!clear)spill(c,'#ff901f',0,0,r*1.65,r*1.65,.66);
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';c.drawImage(orchard.gear,254,164,152,152,-r,-r,2*r,2*r);
      c.strokeStyle=ready?'#ffca60':'#ffede0';c.lineWidth=2;
      c.beginPath();c.arc(0,0,r*.83,0,Math.PI*2);c.stroke();
      spill(c,'#ff8722',0,0,r*.46,r*.46,.9);return true
    }
    function seedCase(c,h,beat,calm){
      if(!orchard?.bloom)return false;
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      c.drawImage(orchard.bloom,304,0,170,300,-32,-74,64,124);
      const who=asleep(),size=h.grown||1;
      if(who){
        c.save();c.scale((h.way||1)*size,size);c.globalAlpha=.86;
        c.drawImage(who,-20,-24+(calm?0:beat*1.5),40,64);c.restore();
        c.fillStyle='#ffb44630';c.beginPath();c.ellipse(0,7,17,24,0,0,Math.PI*2);c.fill();
        c.strokeStyle='#fff4c6b0';c.lineWidth=1.2;c.beginPath();c.ellipse(0,8,16,23,.17,3.25,4.06);c.stroke()
      }
      spill(c,'#ff9e27',0,9,25,44,h.stir>0?.57:.08+.26*beat);return true
    }
    // Hollow Engine. Keep the original sky, jaw and heart available until each layer decodes.
    let hollow=null;
    function loadHollow(active){
      if(hollow)hollow.disposed=true;
      const kit=hollow=active?{}:null;if(!kit)return;
      for(const name of ['orbit','leviathan','relics','jaws','throat','chamber']){
        const path='assets/field/hollow/'+name+'-v320.webp',cover=name==='orbit'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.();continue}
        loadPlate(kit,path,pic=>{
          kit[name]=pic;
          if(name==='relics'){
            const still=canvasOf(226,396),b=still.getContext('2d');
            b.drawImage(pic,0,0,226,396,0,0,226,396);b.globalCompositeOperation='source-atop';
            b.fillStyle='#031714d9';b.fillRect(0,0,226,396);kit.still=still
          }
        })
      }
    }
    function hollowArt(zone){
      if(!hollow||!zone)return null;
      if(zone.id==='shape')return hollow.leviathan&&(hollow.cover?.ready?hollow.cover:hollow.orbit);
      if(zone.id==='chamber'&&!hollow.still)return null;
      return hollow[zone.id]
    }
    // Approach the jaws on the authored clock. The moon and stars sit behind the hull.
    function eclipse(view,zone,x,y,w,h){
      const c=view.ctx,look=zone.space.shape,t=view.calm?0:view.t;
      const u=view.calm?.52:clamp((t-look.from)/look.over,0,1);
      const sx=W+30-u*(W+30+654),sy=-56+(.5-view.heroY/H)*(view.calm?0:16);
      const size=1932,eye=sx+size*.496,ey=sy+644*.262;
      if(!view.clear){
        const sun=x+w*.698;
        spill(c,'#a3eeff',sun,y+h*.144,182,29,.35);
        for(let i=0;i<66;i++){
          const depth=hash(i,39),px=((hash(i,41)*(W+8)-t*(2+depth*6))%(W+8)+W+8)%(W+8);
          c.fillStyle=i%4?'#9cdcff':'#ffdeca';c.globalAlpha=.44+.3*Math.sin(t*1.9+i);
          c.fillRect(px,hash(i,18)*H,depth+1,depth+1)
        }
        c.globalAlpha=1
      }
      if(sx>=W)return;
      c.drawImage(hollow.leviathan,sx,sy,size,644);
      c.fillStyle='#100820';c.globalAlpha=(view.clear?.36:.19)*smooth(u*3);c.fillRect(0,0,W,H);c.globalAlpha=1;
      if(view.clear)return;
      const p=.52+.35*Math.sin(1.65*t);
      spill(c,look.heart,eye,ey,151,61,p);
      for(let i=0;i<5;i++)spill(c,'#ff4689',sx+1284+i*47,sy+379-i*3,36,68,.16+.11*Math.sin(t*2-i*.84))
    }
    function listeningHeart(view,zone){
      const c=view.ctx,quiet=view.alarm>=0&&view.alarm<HUSH,p=view.calm?.34:pulseOf(zone,view);
      const x=zone.core.x*W-(view.calm?0:Math.sin(view.scroll*.0016)*18);
      const y=-43+(view.calm?0:(.5-view.heroY/H)*8),w=153+11*p,h=272+8*p;
      c.save();c.translate(x,y);c.imageSmoothingQuality='medium';
      c.drawImage(hollow.still,-w/2,0,w,h);
      if(!quiet){
        c.globalAlpha=(view.clear?.41:.66)+.29*p;
        c.drawImage(hollow.relics,0,0,226,396,-w/2,0,w,h);
        if(!view.clear){
          spill(c,zone.core.glow,0,h*.62,124+p*52,113+p*45,.27+.63*p);
          skylight(c,zone.core.glow,0,h*.76,183,189,0,.09+.29*p)
        }
      }
      c.restore()
    }
    function hollowSky(view,zone){
      const c=view.ctx,pic=hollowArt(zone),t=view.calm?0:view.t;
      const outer=zone.id==='shape',throat=zone.id==='throat';
      const h=H*1.05,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=outer?.55+.21*smooth(t/19):throat?.5+.45*Math.sin(.098*t+3):.47+.31*Math.sin(.091*t);
      const x=(W-w)*pan,y=(H-h)*.5-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*20);
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';c.drawImage(pic,x,y,w,h);
      if(outer)eclipse(view,zone,x,y,w,h);
      else if(throat&&!view.clear){
        // A pressure wave passes through the sacs above the lane.
        for(const [u,v] of [[.031,.269],[.29,.185],[.624,.243],[.836,.237],[.98,.266]]){
          const p=view.calm?.28:breath(t+(1-u)*1.55,zone.breath);
          spill(c,'#ff6123',x+w*u,y+h*v,97,68,.19+.49*p);
          skylight(c,'#fa4825',x+w*u,y+h*v,155,194,.14,.09+.12*p)
        }
        for(const [u,v] of [[.21,.801],[.58,.77],[.507,.953],[.787,.943]]){
          spill(c,'#b5eb34',x+w*u,y+h*v,116,34,.29+.12*Math.sin(t*3+u*25));
          for(let i=0;i<3;i++){
            const age=(i/3+t*.39+u)%1;
            spill(c,'#b4d944',x+w*u+18*Math.sin(5*age+u),y+h*v-67*age,23+16*age,29,.17*(1-age))
          }
        }
      }else if(!throat){
        if(!view.clear){
          const power=view.alarm>=0&&view.alarm<HUSH?.065:.19+.24*pulseOf(zone,view);
          for(const u of [.286,.79])skylight(c,'#bbffc0',x+w*u,y+4,226,350,.49,power)
        }
        listeningHeart(view,zone)
      }
      c.restore()
    }
    function ribBed(c,x,y,width,top){
      c.save();c.translate(x,y);c.scale(1,top?-1:1);
      c.drawImage(hollow.relics,252,400,388,184,-width*.5,-width*.47,width,width*.48);c.restore()
    }
    function hollowPass(view,zone){
      if(!hollowArt(zone))return false;
      if(view.clear||!hollow.relics)return true;
      const c=view.ctx,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality=zone.id==='throat'?'low':'medium';
      if(zone.id==='shape'){
        for(let i=0;i<9;i++){
          const x=((i*157+114-scroll*.24)%1413+1413)%1413-97;
          if(x>W+60)continue;
          const y=hash(i,21)*126;
          c.save();c.translate(x,i%3?H-y:y);c.rotate(i*2.7+t*.08);c.globalAlpha=.31;
          const r=10+hash(i,31)*18;c.drawImage(hollow.relics,0,400,246,248,-r,-r,r*2,r*2);c.restore()
        }
      }else if(zone.id==='throat'){
        const b=view.calm?.5:breath(t,zone.breath);
        for(let i=0;i<5;i++){
          const x=((315*i+122-scroll*.39)%1575+1575)%1575-120;
          if(x>W+103)continue;
          const upper=i%2===1,size=112+54*hash(i,7);
          poseAt(c,x,upper?15+23*b:H-20-23*b,size,upper?3.1:.04,5*i+t*1.9,.68)
        }
      }else{
        // The beacons fall silent together, then answer one after another.
        const quiet=view.alarm>=0&&view.alarm<HUSH;
        for(let i=0;i<5;i++){
          const x=((349*i+180-scroll*.38)%1745+1745)%1745-150;
          if(x>W+134)continue;
          const r=[158,95,208,121,88][i];
          c.save();c.translate(x,H+17);c.scale(i%2?-1:1,1);c.globalAlpha=view.fight?.56:.79;
          c.drawImage(hollow.relics,232,0,376,396,-r*.5,-r,r,r);
          if(!quiet){
            const p=view.calm?.48:heart(t+i*.26,view.alarm>=0?zone.heart*.55:zone.heart);
            spill(c,'#ffb22c',r*.375,-r*.87,33,20,.38+.56*p)
          }
          c.restore()
        }
      }
      c.restore();return true
    }
    function hollowLedge(view,zone){
      if(!hollowArt(zone))return false;
      if(zone.motes)paintMotes(view,zone.motes);
      if(view.clear||!hollow.relics)return true;
      const c=view.ctx,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll;
      c.save();c.imageSmoothingEnabled=true;
      for(let i=0;i<7;i++){
        const x=((i*258+114-scroll*.94)%1806+1806)%1806-174;
        if(x>W+173)continue;
        const top=i%3===2;
        if(zone.id==='shape'){
          const r=36+49*hash(i,12);
          c.save();c.translate(x,top?-18:H+19);c.rotate(t*.16+i);c.globalAlpha=.83;
          c.drawImage(hollow.relics,0,400,246,248,-r,-r,2*r,2*r);c.restore()
        }else{
          const width=217+hash(i,4)*128;
          const pulse=zone.id==='throat'?breath(t+i*.23,zone.breath):pulseOf(zone,view)*.38;
          const offset=width*.36-zone.swell*pulse;
          c.globalAlpha=zone.id==='throat'?.94:.61;ribBed(c,x,top?-offset:H+offset,width,top)
        }
      }
      c.restore();return true
    }
    function hollowJoin(view,x){
      const c=view.ctx,closing=!!current.mouth;
      c.save();c.imageSmoothingEnabled=true;c.translate(x,0);
      const shade=c.createLinearGradient(-174,0,174,0);
      shade.addColorStop(0,'#0d040b00');shade.addColorStop(.38,'#0d040b');shade.addColorStop(.62,'#0d040b');shade.addColorStop(1,'#0d040b00');
      c.fillStyle=shade;c.fillRect(-174,0,348,H);
      if(closing){
        // This is a passage behind the ship, distinct from the gates that can hit it.
        const shut=smooth(((view.heroX??170)-70-x)/120),len=169+151*shut;
        for(const side of [-1,1]){
          c.save();c.translate(side*18,side===1?H:0);c.scale(1,-side);
          c.drawImage(hollow.jaws,108,0,416,268,-180,len-264,360,264);c.restore()
        }
      }else{
        c.globalAlpha=.51;c.drawImage(hollow.jaws,0,0,100,400,-68,-29,136,H+58);
        c.globalAlpha=.97;
        ribBed(c,0,H+27,314,false);ribBed(c,-8,-26,306,true)
      }
      c.restore()
    }
    function orbitalWreck(c,h,calm){
      if(!hollow?.relics||h.mine)return false;
      const r=h.r*1.08;
      c.save();c.translate(h.x,h.y);c.rotate(calm?0:h.rot);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      c.drawImage(hollow.relics,0,400,246,248,-r,-r,r*2,r*2);
      // Two bright arcs mark the actual radius. Distant ice has no markings.
      c.lineWidth=1.75;c.strokeStyle=h.color||'#92f6ff';
      for(const a of [.35,3.49]){c.beginPath();c.arc(0,0,h.r,a,a+1.58);c.stroke()}
      spill(c,'#72eaff',-r*.29,r*.09,r*.58,r*.56,.67);c.restore();return true
    }
    function bite(c,h,length,calm,clear){
      if(!hollow?.jaws||h.variant!=='organic')return false;
      const r=h.width*.55,t=calm?0:h.phase;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      for(let y=31;y<length;y+=264){
        c.drawImage(hollow.jaws,0,0,100,400,-r,y,r*2,284);
        if(!clear)for(let k=0;k<8;k++)spill(c,'#ff3a75',0,y+31+k*31,28,12,.29+.26*Math.sin(5*t-k*.83))
      }
      c.scale(1,-1);
      c.drawImage(hollow.jaws,108,0,416,268,-r,-57,r*2,58);
      c.strokeStyle='#ffc09b';c.lineWidth=1.5;c.beginPath();c.moveTo(-r,6);c.lineTo(-r+7,0);c.lineTo(r-7,0);c.lineTo(r,6);c.stroke();
      c.restore();return true
    }
    // The game supplies the exact collision profile as a clip, including the hooked tip.
    function clawScales(c,h,tip,calm,clear){
      if(!hollow?.jaws)return;
      c.save();c.translate(tip,h.y);c.rotate(-Math.PI/2);c.imageSmoothingEnabled=true;
      for(let y=17;y<W-tip;y+=342)c.drawImage(hollow.jaws,0,0,100,400,-53,y,106,371);
      if(!clear)for(let i=0;i<15;i++)spill(c,'#ff58ba',0,38+65*i,50,35,.22+.14*Math.sin((calm?0:h.phase*5)+i*.67));
      c.restore()
    }
    function engineEgg(c,h,due,beat){
      if(!hollow?.jaws)return false;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      const w=47+due*3,ht=60+beat*1.5;
      c.drawImage(hollow.jaws,0,0,100,400,-17,15,34,86);
      for(const side of [-1,1]){
        c.save();c.translate(11*side,16);c.rotate(-side*.28);
        c.drawImage(hollow.jaws,0,0,100,400,-6,0,12,64);c.restore()
      }
      c.drawImage(hollow.jaws,108,272,106,128,-w/2,-28,w,ht);
      spill(c,h.jolt>0?'#ffffff':'#c7ff52',0,-4,21,25,h.jolt>0?.91:.08+.13*beat+.29*due);
      if(due>0||h.hp<3){
        c.lineWidth=2;c.strokeStyle='#faffde';c.beginPath();c.moveTo(-3,-26);c.lineTo(4,-16);c.lineTo(-3,-8);
        if(due>.34||h.hp<2){c.lineTo(4,0);c.lineTo(-4,10)}
        c.stroke()
      }
      c.strokeStyle='#edffac';c.lineWidth=1.5;c.beginPath();c.ellipse(0,-4,20,24,0,3.47,5.95);c.stroke();
      c.restore();return true
    }
    function antibody(c,h,calm,clear){
      if(!hollow?.jaws)return false;
      const t=calm?0:h.phase,d=calm?0:.044*Math.sin(5*t+h.seed),r=h.r*1.17;
      c.save();c.translate(h.x,h.y);c.rotate(h.seed+t*.68);c.scale(1+d,1-d);
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      if(!clear)spill(c,'#ffe8ca',0,0,r*1.8,r*1.8,.42);
      c.drawImage(hollow.jaws,220,272,134,128,-r,-r,r*2,r*2);c.restore();return true
    }
    // Segments follow the feeler's live reach. Keep the warning cone and its endpoints fixed.
    function senseSpine(c,h,calm,clear){
      if(!hollow?.jaws||h.variant!=='feeler'||h.warn>0)return false;
      const length=h.reach*h.grow;if(length<4)return true;
      const t=calm?0:h.phase,w=h.width*.5,tip=h.lean*h.grow;
      const axis=u=>tip*u+Math.sin(7*u+h.seed+4*t)*5*u*(1-u);
      const radius=u=>w*Math.pow(1-u,.62);
      c.save();c.lineCap=c.lineJoin='round';
      const shine=c.createLinearGradient(0,0,0,length);
      shine.addColorStop(0,'#101917');shine.addColorStop(.76,'#1d503b');shine.addColorStop(1,'#a2ffba');
      c.fillStyle=shine;c.strokeStyle='#a7f6cb';c.lineWidth=1.7;c.beginPath();
      for(const side of [-1,1])for(let j=0;j<=20;j++){
        const u=side<0?j/20:1-j/20;c.lineTo(axis(u)+side*radius(u),length*u)
      }
      c.closePath();c.fill();c.stroke();c.clip();
      c.imageSmoothingEnabled=true;c.globalAlpha=.47;c.drawImage(hollow.jaws,0,0,100,400,-w+Math.min(0,tip),length-258,w*2+Math.abs(tip),258);
      c.globalAlpha=1;c.strokeStyle='#87ffb6';c.lineWidth=1.7;c.beginPath();
      for(let i=0;i<=24;i++){
        const u=i/24;c.lineTo(axis(u)+.56*radius(u)*Math.sin(u*15+t*2),length*u)
      }
      c.stroke();c.restore();
      const y=Math.max(0,length-5);
      if(!clear)spill(c,'#7dffa3',tip,y,25,26,.72);
      c.fillStyle='#e3ffe6';c.beginPath();c.arc(tip,y,5,0,Math.PI*2);c.fill();return true
    }
    function acidLight(c,h,top,calm,clear,wave){
      if(!hollow||clear||H-top<24)return;
      // Pin the light just below each crest using the same wave as the surface.
      c.save();const t=calm?0:h.phase;
      for(let i=0;i<11;i++){
        const x=i*98+24*Math.sin(1.4*t+i)+13*Math.sin(i*38);
        const crest=top+wave(x);
        spill(c,'#d2ff51',x,crest+11,93,16,.38);
        skylight(c,'#dcff88',x,crest+4,73+35*hash(i,2),94+72*hash(i,13),.32*Math.sin(t+i),.14+.16*hash(i,11))
      }
      c.lineWidth=1.4;c.strokeStyle='#caff71';
      for(let i=0;i<6;i++){
        c.globalAlpha=.29-i*.039;c.beginPath();
        for(let x=0;x<W+16;x+=14)c.lineTo(x,top+18+i*16+6*Math.sin(.04*x+2*t+i)+5*Math.sin(.019*x-3*t+i*2));
        c.stroke()
      }
      c.restore()
    }
    // Necropolis Relay. Only the live signal can clear the fog or power the last row.
    let relayKit=null;
    function loadRelay(active){
      if(relayKit)relayKit.disposed=true;
      const kit=relayKit=active?{}:null;if(!kit)return;
      for(const name of ['dead','array','hardware','calls','cloudbank','shield']){
        const path='assets/field/relay/'+name+'-v321.webp',cover=name==='dead'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,path,pic=>{kit[name]=pic})
      }
    }
    function relayArt(zone){
      if(!zone?.relay||!relayKit)return null;
      return zone.id==='dead'&&relayKit.cover?.ready?relayKit.cover:relayKit[zone.id]
    }
    const relayFeeds={
      dead:[[.192,.54],[.418,.75],[.541,.793]],
      shield:[[.075,.631],[.198,.74],[.298,.784],[.365,.81],[.418,.832],[.456,.846],[.488,.86],[.525,.87],[.884,.55]]
    };
    function uplink(c,x,y,power,clear){
      if(power<.01||x<-44||x>W+44)return;
      spill(c,'#92ffff',x,y,34,28,.91*power);
      if(!clear)skylight(c,'#4bdcff',x,y,84,y+50,Math.PI,.55*power)
    }
    function relaySky(view,zone){
      const c=view.ctx,t=view.calm?0:view.t,pic=relayArt(zone);
      const frost=zone.id==='dead',moon=zone.id==='calls',h=H*1.05,w=h*pic.naturalWidth/pic.naturalHeight;
      const pan=frost?.055+.91*smooth(t/20):moon?.46+.39*Math.sin(.081*t-2.9):.49+.41*Math.sin(.072*t+1.15);
      const x=(W-w)*pan,y=(H-h)*.5-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*20);
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';c.drawImage(pic,x,y,w,h);
      if(frost&&!view.clear){
        // Keep the distant storm inside the clouds, well away from real strike warnings.
        const blink=view.calm?.2:Math.pow(.5+.5*Math.sin(t*1.27+.72),10);
        spill(c,'#adacff',x+w*.165,y+h*.117,218,139,.11+.36*blink);
        spill(c,'#ffad48',x+w*.943,y+h*.795,87,21,.42+.08*Math.sin(t*3.8))
      }
      if(moon&&!view.clear){
        spill(c,'#93eaff',x+w*.233,y+h*.152,161,91,.23);
        spill(c,'#ff929a',x+w*.51,y+h*.802,264,40,.13+.04*Math.sin(t*.7))
      }
      if(zone.aurora)paintAurora(view,zone.aurora);
      const row=relayFeeds[zone.id];
      if(row)for(let i=0;i<row.length;i++){
        const [u,v]=row[i],px=x+w*u,py=y+h*v,on=signalOn(view,i,row.length);
        uplink(c,px,py,on*(view.clear?.45:.8),view.clear);
        if(zone.aurora&&on>.02&&!view.clear){
          const water=y+h*.917;
          spill(c,'#65ffe9',px,water,31,12,.48*on);
          c.fillStyle='#a7ffec';
          for(let j=0;j<8;j++){
            const ripple=Math.sin(j*4.3+u*51+t*3);
            c.globalAlpha=on*(.26+.17*ripple);c.fillRect(px-6+ripple*7,water+j*4,12+ripple*6,1.2)
          }
          c.globalAlpha=1
        }
      }
      c.restore();
      paintKite(view,zone.kite)
    }
    function cloudLayer(view,near){
      const pic=relayKit.cloudbank;if(!pic)return;
      const c=view.ctx,go=view.calm?0:view.scroll*(near?.81:.28),w=near?835:671;
      const y=near?431:383,h=near?222:182;
      c.save();c.globalAlpha=near?.87:.53;
      for(let i=Math.floor(go/w);i*w-go<W;i++){
        c.save();c.translate(i*w-go+(i%2?w:0),y);c.scale(i%2?-1:1,1);
        c.drawImage(pic,0,0,w+1,h);c.restore()
      }
      c.restore()
    }
    // The bowl swivels around its physical bearing. The beacon follows its feed.
    function aimDish(c,x,y,w,angle,side,lit){
      c.save();c.translate(x,y);c.scale(side,1);c.rotate(angle);
      c.drawImage(relayKit.array,0,0,306,264,-.445*w,-.785*w,w,w*.863);
      if(lit>.01)spill(c,'#75f4ff',.04*w,-.365*w,w*.48,w*.32,lit*.65);
      c.restore();
      return {x:x+side*w*(.23*Math.cos(angle)+.63*Math.sin(angle)),y:y+w*(.23*Math.sin(angle)-.63*Math.cos(angle))}
    }
    function relayPass(view,zone){
      if(!relayArt(zone))return false;
      const c=view.ctx,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll;
      c.save();c.imageSmoothingEnabled=true;
      if(!view.clear&&zone.id==='calls')cloudLayer(view,false);
      if(!view.clear&&relayKit.array){
        for(const layer of zone.layers)if(layer.scene==='dishes'){
          const dishes=layer.dishes;
          for(let i=0;i<dishes.length;i++){
            const d=dishes[i],x=((d.x*STRIP-scroll*layer.speed+162)%STRIP+STRIP)%STRIP-162;
            if(x>W+133)continue;
            const on=signalOn(view,i,dishes.length),side=d.x<.54?1:-1;
            const w=d.r*(zone.id==='shield'?1.41:1.57);
            const y=H*(.72+d.y*.22)-w*.18+(view.calm?0:(.5-view.heroY/H)*layer.lift);
            const angle=(d.broken?.23:.08)-.26*on+(view.calm?0:.027*Math.sin(t*.82+i));
            c.save();c.globalAlpha=(view.fight?.37:.5)+on*.13;
            const mw=Math.max(8,w*.165);
            c.drawImage(relayKit.array,542,0,54,384,x-mw*.5,y-5,mw,H-y+28);
            const feed=aimDish(c,x,y,w,angle,side,on);
            uplink(c,feed.x,feed.y,on,false);c.restore()
          }
        }
      }
      if(zone.fog){
        const a=clamp(1-(view.relay||0)*zone.fog.clears,0,1),fog=fogTile(zone.fog.tint);
        if(fog&&a>.01)for(let i=0;i<2;i++){
          const width=880+i*330,top=H*(.31+i*.24+.41*(1-a));
          c.globalAlpha=a*(view.clear?.09:.26);
          for(let x=-((scroll*(.26+i*.24)+t*7)%width);x<W;x+=width)c.drawImage(fog,x,top,width+1,275)
        }
      }
      c.restore();return true
    }
    function relayFront(view,zone){
      if(!relayArt(zone))return false;
      if(view.clear)return true;
      const c=view.ctx,scroll=view.calm?0:view.scroll,t=view.calm?0:view.t;
      c.save();c.imageSmoothingEnabled=true;
      if(zone.id==='calls')cloudLayer(view,true);
      else{
        if(relayKit.array)for(let i=0;i<4;i++){
          const x=((i*448+113-scroll*.93)%1792+1792)%1792-182,w=264+hash(i,88)*107;
          c.globalAlpha=.88;c.drawImage(relayKit.array,0,278,528,160,x-w*.5,H-w*.145,w,w*.303);
          if(zone.id==='dead'&&relayKit.hardware&&i%2===0){
            c.globalAlpha=.83;c.drawImage(relayKit.hardware,100,188,360,190,x-54,-65,221,121)
          }
        }
        // Fine, wind-driven snow; a quieter sky as the station becomes hidden.
        c.strokeStyle='#c4ecff';c.lineWidth=1.1;c.globalAlpha=.28*(1-(view.hidden||0));c.beginPath();
        for(let i=0;i<64;i++){
          const depth=hash(i,77),y=(hash(i,13)*H+t*(32+depth*60))%(H+18)-9;
          const x=((i*83-scroll*(.5+depth*.65)-y*.37)%(W+36)+W+36)%(W+36)-17;
          c.moveTo(x,y);c.lineTo(x-1-depth*2,y+1+depth*3)
        }
        c.stroke()
      }
      c.restore();
      if(zone.motes)paintMotes(view,zone.motes);return true
    }
    function relayJoin(view,x){
      const c=view.ctx;c.save();c.translate(x,0);c.imageSmoothingEnabled=true;
      const curtain=c.createLinearGradient(-130,0,130,0);
      for(const [p,color] of [[0,'#09132400'],[.39,'#091324'],[.61,'#091324'],[1,'#09132400']])curtain.addColorStop(p,color);
      c.fillStyle=curtain;c.fillRect(-130,0,260,H);
      c.drawImage(relayKit.array,542,0,54,384,-48,-36,96,H+72);
      c.drawImage(relayKit.hardware,100,188,360,190,-162,-46,324,163);
      c.drawImage(relayKit.array,0,278,528,160,-217,H-96,434,132);
      c.restore()
    }
    function receiver(c,h,calm,clear){
      if(!relayKit?.array)return null;
      const wake=smooth(h.on/.35),x=h.x,y=h.y,r=h.r+4;
      const jolt=h.jolt>0&&!calm?Math.sin(h.jolt*70)*1.6:0;
      const tilt=calm?-.08:.025-.32*wake+.026*Math.sin(h.phase*1.6);
      const pivot=y+r*.69;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      c.globalAlpha=.75;
      for(let top=pivot-6;top<H;top+=144)c.drawImage(relayKit.array,542,0,54,384,x-10,top,20,151);
      c.globalAlpha=1;
      const feed=aimDish(c,x+jolt,pivot,r*1.96,tilt,1,wake);
      if(h.on>0){
        const power=calm?.9:.82+.15*Math.sin(h.phase*7);
        uplink(c,feed.x,feed.y,wake*power,clear);
        c.globalAlpha=wake*(clear?.32:.72);
        const beam=c.createLinearGradient(feed.x-10,0,feed.x+10,0);
        beam.addColorStop(0,'#53dfff00');beam.addColorStop(.5,'#c9ffff');beam.addColorStop(1,'#53dfff00');
        c.fillStyle=beam;c.fillRect(feed.x-10,0,20,feed.y)
      }else spill(c,'#ff9e21',feed.x,feed.y,26,23,calm?.55:.6+.31*Math.sin(h.phase*3.4));
      c.restore();return feed
    }
    function arrayMast(c,h,length,calm){
      if(!relayKit?.array)return false;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      c.drawImage(relayKit.array,542,0,54,384,-16,-length+22,32,length-18);
      const feed=aimDish(c,0,-length+29,42,-.27,h.side,0);
      const blink=calm?.74:.75+.23*Math.cos(h.phase*10);
      spill(c,'#ff9a2a',feed.x,feed.y,36,36,blink);
      c.fillStyle='#ffe0a1';c.beginPath();c.arc(feed.x,feed.y,3.5,0,Math.PI*2);c.fill();
      c.restore();return true
    }
    function relayGate(c,h,length,calm,clear){
      if(!relayKit?.hardware||h.variant!=='emp')return false;
      const r=h.width*.55;
      c.save();c.imageSmoothingEnabled=true;
      for(let y=22;y<length;y+=202)c.drawImage(relayKit.hardware,0,0,94,376,-r,y,r*2,210);
      c.drawImage(relayKit.hardware,100,0,264,120,-r,-1,r*2,29);
      const phase=calm?0:h.phase;
      spill(c,'#7effed',0,2,r*1.42,9,.67+.26*Math.sin(phase*4));
      if(!clear&&!calm)for(let y=length-(phase*112%121);y>21;y-=121)spill(c,'#64dfff',0,y,11,33,.72);
      c.restore();return true
    }
    function relayIce(c,h,calm,clear){
      if(!relayKit?.hardware||h.variant!=='icicle')return false;
      const r=h.r;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      if(h.warn<=0&&!calm&&!clear)skylight(c,'#8bdeff',0,-r,r*1.33,r*6,Math.PI,.55);
      c.drawImage(relayKit.hardware,384,0,60,174,-r*.8,-r*1.25,r*1.6,r*2.8);
      spill(c,'#65e6ff',0,-r*.28,r*1.13,r*.87,.36);
      c.restore();return true
    }
    function relayBeacon(c,h,calm){
      if(!relayKit?.hardware||h.variant!=='tower')return;
      const w=h.width+12;
      c.save();c.imageSmoothingEnabled=true;
      c.drawImage(relayKit.hardware,100,0,264,120,h.x-w/2,H-22,w,25);
      spill(c,'#ffb038',h.x,H-19,55,25,calm?.73:.7+.22*Math.cos(h.phase*13));c.restore()
    }
    // Travelling wavelets hug the live arc, stopping short of the safe corridor.
    function wavelets(c,h,side,a,b,fade,calm,clear){
      if(!relayKit||clear||h.radius<h.gap*.5+26)return;
      c.save();c.translate(h.ox,h.oy);c.globalAlpha=.62*fade;c.strokeStyle='#a4eaff';c.lineWidth=1.45;c.beginPath();
      const radius=h.radius,span=Math.abs(b-a)*radius;
      for(let i=23;i<span&&i<1200;i+=17){
        const angle=a+side*i/radius,crest=calm?.5:.5+.5*Math.sin(i*.056-h.phase*6);
        const x=Math.cos(angle),y=Math.sin(angle),r=radius-8-crest*11;
        if(Math.abs(y*h.ux-x*h.uy)*r<h.gap*.5+5)continue;
        c.moveTo((radius-5)*x,(radius-5)*y);c.lineTo(r*x,r*y)
      }
      c.stroke();c.restore()
    }
    // Helios Scar. Reuse the stage cover and leave the procedural strips available
    // until the corresponding plate has decoded.
    let helios=null;
    function loadHelios(active){
      if(helios)helios.disposed=true;
      const kit=helios=active?{}:null;if(!kit)return;
      for(const name of ['mirrors','scar','bell','panels','chime']){
        const path='assets/field/helios/'+name+'-v324.webp',cover=name==='mirrors'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,path,pic=>{kit[name]=pic})
      }
    }
    function heliosArt(zone){
      if(!zone?.sunlight||!helios)return null;
      return zone.id==='mirrors'&&helios.cover?.ready?helios.cover:helios[zone.id]
    }
    function heliosSky(view,zone){
      const c=view.ctx,pic=heliosArt(zone),t=view.calm?0:view.t;
      const h=H*1.05,w=Math.max(W,h*pic.naturalWidth/pic.naturalHeight);
      const pan=zone.bell?.08+.2*smooth(view.post/32):zone.melt?.48+.46*Math.sin(.096*t-3):.05+.85*smooth(t/21);
      const x=(W-w)*pan,y=(H-h)*.5-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*21);
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';c.drawImage(pic,x,y,w,h);
      if(zone.melt&&!view.clear){
        // Moving highlights stay on the photosphere, below the playable plasma arcs.
        for(let i=0;i<7;i++){
          const u=(.11+i*.15+.012*t)%1,px=x+w*u,py=y+h*(.866+.28*(u-.5)**2);
          if(px>-112&&px<W+112)spill(c,'#ff7a2a',px,py,112,41,.24+.17*Math.sin(i*5+t*1.8))
        }
        c.fillStyle='#ffcc74';
        for(let i=0;i<34;i++){
          const life=(i*.382+t*(.24+i%4*.034))%1;
          c.globalAlpha=.7*Math.sin(life*Math.PI);
          c.fillRect((i*173-48*life+W)%W,H-46-life*(55+i%6*16),1.5,1+3*life)
        }
      }
      if(zone.bell)spill(c,'#bd98ff',x+.056*w,y+h*.625,80,155,.21+.08*Math.sin(t));
      if(zone.star)paintStar(view,zone);
      c.restore()
    }
    function chimePart(c,index,x,y,w,h){
      c.drawImage(helios.chime,(index%2)*352,(index>>1)*320,352,320,x-w/2,y,w,h)
    }
    function bellCasting(view,center,sun){
      const c=view.ctx,t=view.calm?0:view.t,impact=view.calm?0:Math.exp(-sun.toll*1.6);
      const swing=.025*Math.sin(t*.8)+.39*impact*Math.sin(sun.toll*7);
      c.save();c.translate(0,center);
      chimePart(c,1,0,-335,49,208);
      c.save();c.rotate(-swing);chimePart(c,1,0,42,21,86);
      chimePart(c,2,0,121,53,59);c.restore();
      chimePart(c,0,0,-145,281,269);
      spill(c,'#bd98ff',0,-18,114,124,.11+.52*impact+.24*(sun.lit||0));
      if(!view.clear)spill(c,'#ffcf8a',0,92,158,27,.18+.43*impact);
      c.restore()
    }
    // Foreshorten the array around the vertical hinge. The thick, unlit
    // return edge changes sides as the mirrored surface turns.
    function mirror(c,x,y,r,tilt,turn,torn,live){
      const face=Math.cos(turn),depth=Math.sin(turn),width=r*((live?1.51:1.36)+(live?.53:.66)*Math.abs(face));
      const shine=Math.max(0,face)**8,lip=r*.112*depth;
      c.save();c.translate(x,y);c.rotate(tilt);
      c.transform(1,.105*depth,0,1,0,0);
      c.fillStyle=live?'#623717':'#241421';c.fillRect(-width*.43+lip,-r*.87,width*.86,r*1.75);
      c.drawImage(helios.panels,torn?330:0,0,330,228,-width*.5,-r,width,r*2.27);
      if(live||shine>.15){
        const sx=width*(torn?-.19:.27*depth),sy=r*(.14-.32*depth);
        spill(c,'#ffd184',sx,sy,width*.39,r*.66,.08+shine*.59);
        if(live)spill(c,'#fff0bc',sx,sy,r*1.32,3,.38+.53*shine)
      }
      c.restore()
    }
    function heliosPass(view,zone){
      if(!heliosArt(zone))return false;
      if(view.clear)return true;
      const c=view.ctx,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll,lift=view.calm?0:.5-view.heroY/H;
      c.save();c.imageSmoothingEnabled=true;
      for(const layer of zone.layers){
        if(layer.sails&&helios.panels){
          for(const d of layer.sails){
            const x=((d.x*STRIP-scroll*layer.speed+205)%STRIP+STRIP)%STRIP-205;
            if(x<-d.r*1.7||x>W+d.r*1.7)continue;
            const far=layer.speed<.3,turn=d.x*32+t*(far?.27:.48);
            c.globalAlpha=(far?.31:zone.melt?.38:.63)*(.81+.19*Math.cos(turn));
            mirror(c,x,d.y*H+lift*layer.lift,d.r*(far?.64:.82),d.tilt+.06*Math.sin(turn),turn,!!d.torn,false)
          }
        }else if(layer.scene==='chains'&&helios.chime){
          for(let i=0;i<layer.count;i++){
            const x=((i*STRIP/layer.count-scroll*layer.speed+80)%STRIP+STRIP)%STRIP-80;
            if(x>W+80||x<-80)continue;
            const w=layer.size*.46,len=layer.drop*(.21+.65*(i*.618%1));
            c.save();c.translate(x,-8);c.rotate(.07*Math.sin(t*.72+i*4));c.globalAlpha=w>15?.6:.31;
            for(let y=len;y>0;y-=w*3.17)chimePart(c,1,0,y-w*3.5,w,w*3.5);
            c.restore()
          }
        }
      }
      c.restore();return true
    }
    function heliosFront(view,zone){
      if(!heliosArt(zone))return false;
      const c=view.ctx,scroll=view.calm?0:view.scroll;
      c.save();c.imageSmoothingEnabled=true;
      for(let i=0;i<3;i++){
        const x=((i*540-scroll*.93+310)%1620+1620)%1620-310;
        if(x>W+18)continue;
        if(zone.bell&&helios.chime){
          c.globalAlpha=.78;chimePart(c,3,x+117,-74,234,135)
        }else if(!zone.bell&&helios.panels){
          c.globalAlpha=.72;c.drawImage(helios.panels,330,228,330,228,x,i===1||zone.melt?-63:H-34,286,102)
        }
      }
      c.restore();if(zone.motes)paintMotes(view,zone.motes);return true
    }
    function heliosJoin(view,x){
      const c=view.ctx;c.save();c.translate(x,H/2);c.rotate(Math.PI/2);c.imageSmoothingEnabled=true;
      c.fillStyle='#160e19';c.fillRect(-H/2,-33,H,66);
      c.drawImage(helios.panels,330,228,330,228,-H/2-61,-76,H+130,191);
      c.rotate(-Math.PI/2);
      for(const side of [-1,1])mirror(c,0,side*H*.51,92,.22*side,1.1,true,false);
      c.restore()
    }
    function solarShield(c,x,y,half,heat){
      if(!helios?.panels)return false;
      c.save();c.globalAlpha=1;c.imageSmoothingEnabled=true;
      c.drawImage(helios.panels,0,228,330,228,x-25,y-half-7,52,2*half+14);
      spill(c,'#ff8a24',x+17,y,46,half*1.38,.23+heat*.67);
      spill(c,'#fff0bc',x+23,y,5,half*1.21,heat*.95);
      c.restore();return true
    }
    function solarFoil(c,h,calm){
      if(!helios?.panels)return false;
      c.save();c.imageSmoothingEnabled=true;
      const a=calm?.45:h.rot;
      spill(c,'#ff6a1c',h.x,h.y,h.r*1.66,h.r*1.66,.47);
      mirror(c,h.x,h.y,h.r*1.09,.3+.5*Math.sin(a*.8+h.seed),a*1.3+h.seed,true,true);
      c.restore();return true
    }
    function solarWeight(c,h){
      if(!helios?.chime)return false;
      const length=h.reach*h.grow,dx=h.lean*h.grow;
      if(length<4)return true;
      const span=Math.hypot(dx,length),size=Math.min(span,h.width*1.14);
      c.save();c.imageSmoothingEnabled=true;c.rotate(-Math.atan2(dx,length));
      for(let y=span-size+4;y>0;y-=49)chimePart(c,1,0,y-54,15,54);
      chimePart(c,2,0,span-size,size*.9,size);
      spill(c,'#bd98ff',0,span-size*.42,size*.48,size*.42,.63);
      c.restore();return true
    }
    // Eventide Engine. One cover and two plates, with two sheets shared by
    // the scenery and hazards. Each zone can fall back independently.
    let eventide=null;
    function loadEventide(active){
      if(eventide)eventide.disposed=true;
      const kit=eventide=active?{}:null;if(!kit)return;
      for(const name of ['clockwork','slow','edge','orrery','relics']){
        const path='assets/field/eventide/'+name+'-v325.webp',cover=name==='clockwork'&&image?.(path);
        if(cover){kit.cover=cover;cover.preload?.()}
        else loadPlate(kit,path,pic=>{kit[name]=pic})
      }
    }
    function eventideArt(zone){
      if(!zone?.clock||!eventide)return null;
      return zone.id==='clockwork'&&eventide.cover?.ready?eventide.cover:eventide[zone.id]
    }
    function dialPart(c,i,x,y,w,h=w){
      c.drawImage(eventide.orrery,i%2*372,(i>>1)*372,372,372,x-w/2,y-h/2,w,h)
    }
    function relic(c,i,x,y,w,h){
      c.drawImage(eventide.relics,i%2*384,(i>>1)*300,384,300,x-w/2,y-h/2,w,h)
    }
    function eventideSky(view,zone){
      const c=view.ctx,pic=eventideArt(zone),t=view.calm?0:view.t;
      const h=H*1.045,w=Math.max(W,h*pic.naturalWidth/pic.naturalHeight);
      const pan=zone.gears?.04+.92*smooth((t-18)/30):zone.swarm?.04+.31*smooth((view.post||0)/34):.015+.57*smooth(t/19);
      const x=(W-w)*pan,y=(H-h)*.5-(view.calm?0:clamp(view.heroY/H-.5,-.5,.5)*20);
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';c.drawImage(pic,x,y,w,h);
      if(zone.gears){
        const light=view.night?.race||0;
        for(const [a,b] of [[.138,.21],[.872,.25]]){
          spill(c,'#ffb152',x+w*a,y+h*b,52,64,.38+.15*Math.sin(t*2+a*5)+.35*light);
          if(!view.clear)skylight(c,'#b6a5ff',x+w*(a<.5?.174:.834),y+32,155,H,a<.5?-.57:.57,.19+.1*light)
        }
        spill(c,'#947bff',W*.49,H,W*.54,H*.37,.14+.13*light)
      }else{
        if(!zone.swarm)spill(c,'#69baff',x+w*.44,y+h*.837,186,42,.19);
        paintHole(view,zone);
        if(zone.swarm){
          // Keep Sunfang's silhouette distinct from the background disc.
          if(view.fight){c.fillStyle='#0c0417';c.globalAlpha=.49*(1-(view.night?.parted||0));c.fillRect(0,0,W,H);c.globalAlpha=1}
          paintSwarm(view,zone)
        }
      }
      c.restore()
    }
    function armillary(c,d,x,y,t){
      const a=t*.19+d.x*13,r=d.r,broken=d.broken&&eventide.relics;
      c.save();c.translate(x,y);c.rotate(d.x*5+.18*Math.sin(a));
      // A pair of brass hoops rotating about different axes. Draw the
      // shaded return edge first and let the inner moon cross the plane.
      for(let j=0;j<2;j++){
        const phase=a+j*1.67,turn=Math.cos(phase),width=.16+.84*Math.abs(turn);
        c.save();c.rotate(j*1.08);c.scale(width,1);c.rotate(phase*.37);
        const size=r*(j?1.46:2);
        if(broken&&!j)relic(c,0,-size*.155,0,size*.72,size);
        else dialPart(c,0,0,0,size);
        c.restore()
      }
      const angle=a*1.27,z=Math.sin(angle),moon=r*(.14+.05*z);
      dialPart(c,3,0,0,r*.29);
      dialPart(c,2,Math.cos(angle)*r*.82,z*r*.23,moon);
      spill(c,'#ffb35c',0,0,r*.54,r*.45,.3);
      c.restore()
    }
    function eventidePass(view,zone){
      if(!eventideArt(zone))return false;
      if(view.clear)return true;
      const c=view.ctx,t=view.calm?0:view.t,scroll=view.calm?0:view.scroll,lift=view.calm?0:.5-view.heroY/H;
      const wrap=(f,s)=>((f*STRIP-scroll*s+235)%STRIP+STRIP)%STRIP-235;
      c.save();c.imageSmoothingEnabled=true;
      for(const layer of zone.layers){
        if(layer.rings&&eventide.orrery)for(const d of layer.rings){
          const x=wrap(d.x,layer.speed);if(x<-d.r||x>W+d.r)continue;
          c.globalAlpha=d.broken?.63:.28;
          armillary(c,d,x,H*d.y+lift*layer.lift,t)
        }
        if(layer.wrecks&&eventide.relics)for(const d of layer.wrecks){
          const x=wrap(d.x,layer.speed);if(x<-d.long||x>W+d.long)continue;
          const p=view.night?.parted||0;
          c.save();c.translate(x,d.y*H+lift*layer.lift);c.rotate(d.lean);
          c.globalAlpha=(1-p)*(view.fight?.18:.43);
          relic(c,3,0,0,d.long,d.h*2.1);
          spill(c,'#ff7a2a',d.long*.38,0,77,13,.38+.12*Math.sin(t*2+d.x*12));c.restore()
        }
      }
      if(zone.gears&&eventide.orrery){
        const cycle=t/TICK,step=Math.floor(cycle),turn=step+smooth((cycle-step)/.63);
        for(const g of zone.gears.wheels){
          const x=wrap(g.x,zone.gears.speed);if(x<-g.r||x>W+g.r)continue;
          c.save();c.translate(x,g.y*H+lift*12);c.rotate(g.way*turn*6.283/g.teeth);
          c.globalAlpha=view.pressure?.24:.43;dialPart(c,1,0,0,g.r*2);
          c.rotate(-g.way*turn*.57);dialPart(c,0,0,0,g.r*1.32);c.restore()
        }
      }
      c.restore();return true
    }
    function eventideFront(view,zone){
      if(!eventideArt(zone))return false;
      const c=view.ctx,s=view.calm?0:view.scroll;
      if(eventide.relics&&!view.clear){
        c.save();c.imageSmoothingEnabled=true;
        c.globalAlpha=zone.swarm?.52*(1-(view.night?.parted||0)):.76;
        for(let i=0;i<3;i++){
          const x=((i*566-s*.91+210)%1698+1698)%1698-210;
          if(x>W+210)continue;
          c.save();c.translate(x,i===1?-69:H+65);c.rotate(zone.swarm?-.12:i===1?-Math.PI/2:Math.PI/2);
          if(zone.swarm)relic(c,3,0,i===1?46:-46,273,86);
          else relic(c,0,0,0,212,294);
          c.restore()
        }
        c.restore()
      }
      if(zone.motes)paintMotes(view,zone.motes);return true
    }
    function eventideJoin(view,x){
      const c=view.ctx;c.save();c.imageSmoothingEnabled=true;c.translate(x,H*.5);
      const shade=c.createLinearGradient(-106,0,106,0);
      for(const [p,color] of [[0,'#09051800'],[.34,'#090518'],[.66,'#090518'],[1,'#09051800']])shade.addColorStop(p,color);
      c.fillStyle=shade;c.fillRect(-106,-H/2,212,H);c.rotate(Math.PI/2);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);relic(c,3,-180,0,352,127);c.restore()
      }
      c.rotate(view.calm?0:view.t*.55);dialPart(c,1,0,0,195);dialPart(c,3,0,0,90);
      spill(c,'#649cff',0,0,72,72,.44);c.restore()
    }
    function watchGlass(c,h,held,still){
      if(!eventide?.orrery||!eventide.relics)return false;
      c.save();c.imageSmoothingEnabled=true;
      const t=still?0:h.phase,angle=h.seed+t*.16;
      c.globalAlpha=.91;dialPart(c,0,0,0,h.r*2.04);
      for(const [a,len] of [[angle,.75],[angle/12+1,.53]]){
        c.save();c.rotate(a-Math.PI/2);relic(c,2,len*h.r*.39,0,len*h.r*1.22,26);c.restore()
      }
      dialPart(c,3,0,0,22);
      spill(c,'#a0caff',0,0,h.r,h.r,held?.29:.08);
      c.restore();return true
    }
    function clockWheel(c,r){
      if(!eventide?.orrery)return false;
      c.save();c.imageSmoothingEnabled=true;
      // The spaces between the spokes are solid to ships and shots.
      c.beginPath();c.arc(0,0,r-5,0,Math.PI*2);c.fillStyle='#130c20';c.fill();
      dialPart(c,1,0,0,r*2.04);dialPart(c,3,0,0,r*.52);
      c.lineWidth=2.5;c.strokeStyle='#ffe9a2';c.stroke();
      spill(c,'#84a2ff',0,0,r*.41,r*.41,.56);c.restore();return true
    }
    function crackedMoon(c,h,still){
      if(!eventide?.orrery)return false;
      c.save();c.imageSmoothingEnabled=true;c.translate(h.x,h.y);c.rotate(still?0:h.rot);
      dialPart(c,2,0,0,h.r*2.05);
      c.beginPath();c.arc(0,0,h.r,0,Math.PI*2);c.strokeStyle='#fce1ff';c.lineWidth=1.3;c.stroke();
      spill(c,'#ff9345',-h.r*.7,0,h.r,h.r,1-h.hp/4);c.restore();return true
    }
    function looseWreck(c,h){
      if(!eventide?.relics)return false;
      c.save();c.imageSmoothingEnabled=true;
      // Keep the dense end on the hit circle. The trailing struts are dim.
      c.globalAlpha=.71;relic(c,3,-35,0,103,h.r*2.15);
      if(eventide.orrery)dialPart(c,3,0,0,h.r*1.62);
      c.globalAlpha=1;c.beginPath();c.arc(0,0,h.r*.8,0,Math.PI*2);
      c.lineWidth=2;c.strokeStyle='#c4f6ff';c.stroke();
      spill(c,'#92dbff',4,0,h.r,h.r,.65);c.restore();return true
    }
    // Mask the low resolution inner edge with two smooth arcs. The near
    // half of the orbit crosses the aperture, so leave that strip untouched.
    function photonRing(view,x,y,r){
      if(r<15)return;
      const c=view.ctx;c.save();c.translate(x,y);c.rotate(-.2);
      for(const [a,b] of [[Math.PI-.2,Math.PI*2+.2],[.64,Math.PI-.64]]){
        c.beginPath();c.arc(0,0,r,a,b);
        c.fillStyle='#030107';c.fill();
        c.globalCompositeOperation='lighter';c.strokeStyle='#ff7531';c.globalAlpha=.32;c.lineWidth=r*.09;c.stroke();
        c.globalCompositeOperation='source-over';c.globalAlpha=.94;
        c.strokeStyle='#ffedb8';c.lineWidth=Math.max(1,r*.034);c.stroke()
      }
      if(!view.clear){
        c.globalCompositeOperation='lighter';
        for(let i=0;i<9;i++){
          const a=.27+i*.023,phase=view.calm?0:view.t*.53;
          c.globalAlpha=.08+.07*Math.sin(i*3+phase);
          c.strokeStyle=i%2?'#ff9840':'#fff2b4';c.lineWidth=.6+i%3*.42;
          c.beginPath();c.ellipse(0,0,r*a/.16,r*a,0,.36,Math.PI-.31);c.stroke()
        }
      }
      c.restore()
    }
    // Last Signal. The fleet that turned at the end of Tether Line is now
    // facing the player. Its light follows the Conductor's row clock.
    let signal=null;
    function loadSignal(active){
      if(signal)signal.disposed=true;
      const kit=signal=active?{}:null;if(!kit)return;
      loadPlate(kit,'assets/field/signal/mechanism-v328.webp',pic=>{kit.mechanism=pic});
      loadPlate(kit,'assets/story/tether/ships.webp',pic=>{kit.fleet=pic});
      loadPlate(kit,'assets/story/tether/kite-v327.webp',pic=>{kit.globe=pic})
    }
    function signalArt(zone){
      if(!signal||!zone?.conducted)return null;
      return signal[zone.id]
    }
    function signalPart(c,i,x,y,w,h=w){
      c.drawImage(signal.mechanism,i%2*504,(i>>1)*504,504,504,x-w/2,y-h/2,w,h)
    }
    function signalArc(c,h,calm){
      if(!signal?.mechanism)return false;
      const r=h.r;
      c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      c.translate(h.x,h.y);c.rotate(h.rot);
      // A narrow hot edge on the real broken ring separates it from the fleet.
      c.strokeStyle='#100a1c';c.lineWidth=5;
      const rim=()=>{c.beginPath();c.ellipse(0,.91*r,1.38*r,1.8*r,0,-3.03,-.11);c.stroke()};
      rim();c.lineWidth=2.4;c.strokeStyle='#fcd3ff';rim();
      signalPart(c,2,0,0,2.86*r,1.86*r);
      spill(c,'#ffa745',0,-.6*r,r*1.27,r*.57,.48);
      for(const d of [-1,1]){
        const glow=calm?.56:.56+.22*Math.sin(h.phase*5+d+h.seed);
        spill(c,'#ffba60',d*1.14*r,.64*r,r*.78,r*.78,glow)
      }
      c.restore();return true
    }
    function signalSky(view,zone,pic){
      const c=view.ctx,s=view.calm?0:view.scroll,lift=view.calm?0:clamp(view.heroY/H-.5,-.5,.5);
      const inner=!!zone.lantern,hang=zone.watchers.hang;
      const k=1.13+.035*Math.sin(s*.00067),x=-W*(k-1)*(.5+.45*Math.sin(s*.00057-1)),y=-H*(k-1)*.5-lift*20;
      c.save();c.imageSmoothingEnabled=true;
      c.drawImage(pic,x,y,W*k,H*k);
      if(hang){
        if(!view.clear)skylight(c,'#c9adff',x+W*k*.914,y+H*k*.073,177,465,.59,.24)
      }else if(!inner){
        if(signal.globe){
          // Only the polar limb is on screen. Keep the planet on a slower
          // plane than the transmitter as the player crosses the outer rim.
          const r=840,px=350-s*.008,py=H-168-lift*16;
          c.drawImage(signal.globe,0,0,signal.globe.naturalWidth,signal.globe.naturalHeight*.125,px-r,py,r*2,r*.25);
          spill(c,'#ffd59b',px+312,py+120,183,63,.59)
        }else paintWorld(view,zone.world)
      }else{
        const opening=clamp(view.score?.open||0,0,1);
        spill(c,'#ffc48d',x+W*k*.276,y+H*k*.85,224,85,.2+.34*opening)
      }
      if(!view.clear){
        if(zone.id==='turned'&&signal.mechanism){
          // The distant crown is seen edge-on beyond the nearest broken ribs.
          const t=view.calm?0:view.t;
          c.save();c.translate(705-128*Math.sin(s*.00052),-50+lift*24);
          c.rotate(-.28);c.scale(1,.68);c.rotate(t*.062);
          c.globalAlpha=.61;signalPart(c,0,0,0,474);
          poseAt(c,0,0,351,.23,32*t/9,.88);c.restore()
        }else if(!inner)reliefPass(view,zone)
      }
      if(inner)paintLantern(view,zone);
      paintWatchers(view,zone);
      if(zone.tether)paintTether(view,zone);
      c.restore()
    }
    // A row of sleeping ships in the vault; elsewhere they face the pilot.
    // A lit cockpit is registered to its own hull, even through a bank.
    const sentries=[[170,50,6],[190,54,-22],[160,45,-5]];
    function sentry(c,view,i,size,up,gone){
      const kind=i%3,[body,ex,ey]=sentries[kind],k=56*size/body;
      c.scale(-k,k);c.imageSmoothingQuality='medium';
      c.globalAlpha*=view.clear?.43:view.pressure?.49:.86;
      c.drawImage(signal.fleet,kind*192,0,192,126,-96,-63,192,126);
      if(up>0&&gone<.3){
        c.globalAlpha=up*(view.clear?.54:1);
        c.drawImage(signal.fleet,kind*192,126,192,126,-96,-63,192,126);
        spill(c,'#ffbb72',ex,ey,59,49,1)
      }
    }
    function signalFront(view,zone){
      if(!signalArt(zone))return false;
      const c=view.ctx,s=view.calm?0:view.scroll;
      if(signal.mechanism&&!view.clear){
        c.save();c.imageSmoothingEnabled=true;
        c.globalAlpha=(view.fight?.34:.72)*(1-.7*(view.score?.open||0));
        for(let i=0;i<5;i++){
          const x=((i*379-s*.82+176)%1895+1895)%1895-176;
          if(x>W+176)continue;
          const w=206+hash(i,2)*120;
          c.save();c.translate(x,i%2?H:0);c.scale(i%3?1:-1,i%2?-1:1);
          signalPart(c,3,0,-w*.118,w,w*.55);c.restore()
        }
        c.restore()
      }
      if(zone.motes)paintMotes(view,zone.motes);
      return true
    }
    function signalJoin(view,x){
      const c=view.ctx;c.save();c.translate(x,H/2);
      const shade=c.createLinearGradient(-118,0,118,0);
      for(const [u,color] of [[0,'#08051800'],[.4,'#080518'],[.6,'#080518'],[1,'#08051800']])shade.addColorStop(u,color);
      c.fillStyle=shade;c.fillRect(-118,-H/2,236,H);
      c.imageSmoothingEnabled=true;
      for(const side of [-1,1]){
        c.save();c.scale(side,side);c.rotate(Math.PI/2);
        signalPart(c,3,0,-52,602,184);c.restore()
      }
      c.restore()
    }
    function dressZone(kit,zone,legacy=false){
      if(!fieldZones.has(zone.id))return;
      // Keep the original plates off the network unless an individual WebP fails.
      if(zone.conducted&&signal&&!legacy){
        const active=signal;
        loadPlate(kit,'assets/field/signal/'+zone.id+'-v328.webp',
          pic=>{active[zone.id]=pic},()=>dressZone(kit,zone,true));
        return
      }
      const wall=zone.layers?.[0],panel=kit.strips[0];
      loadPlate(kit,'assets/field/scenery/'+zone.id+'.jpg',pic=>{
        if(wall?.fill&&panel){
          // Leave the queued raster alone. It can finish in either order.
          let art=pic;
          if(wall.marks){
            art=canvasOf(pic.naturalWidth,pic.naturalHeight);
            const brush=art.getContext('2d');brush.drawImage(pic,0,0);
            brush.scale(art.width*GRAIN/STRIP,art.height*GRAIN/H);
            brush.shadowColor='#070912';brush.shadowBlur=3;stencil(brush,wall,null)
          }
          panel.plate=art
        }else kit.plate=pic
      });
      const piece=(name,slot=name,frame=false)=>loadPlate(kit,'assets/field/set-pieces/'+name+'.webp',pic=>{
        kit[slot]=frame?{ready:true,canvas:pic}:pic
      });
      if(zone.space?.shape)piece('shape','shape',true);
      if(zone.star||zone.melt)loadPlate(kit,'assets/field/set-pieces/star-v305.webp',pic=>{
        if(zone.star){if(kit.star)kit.star.cancelled=true;kit.star={ready:true,canvas:pic,painted:true}}
        if(zone.melt)kit.meltArt=pic
      });
      if(zone.bell)piece('bell','bell',true);
      if(zone.lantern)piece('petal');
      if(zone.swarm)piece('watcher','swarm');
      if(zone.watchers){piece('watcher');piece('asleep')}
      if(zone.id==='calls')loadPlate(kit,'assets/story/tether/moon.webp',pic=>{kit.moon=pic})
    }
    function paintPlate(view,zone){
      const plate=stripsOf(view.stage,zone).plate;if(!plate)return;
      // Slow, bounded camera travel keeps unique landmarks from repeating.
      const {ctx}=view,k=Math.max(W/plate.naturalWidth,H/plate.naturalHeight)*1.04;
      const w=k*plate.naturalWidth,h=k*plate.naturalHeight;
      const pan=view.calm?.5:.5+.46*Math.sin(view.scroll*.00043);
      const lift=view.calm?.5:clamp(.5+(view.heroY/H-.5)*.34,0,1);
      ctx.save();ctx.imageSmoothingEnabled=true;
      ctx.globalAlpha=zone.space?.80:.96;
      ctx.drawImage(plate,(W-w)*pan,(H-h)*lift,w,h);ctx.restore()
    }
    function stripsOf(stage,zone){
      const key=stage.id+'/'+zone.id;let kit=built.get(key);
      if(!kit){
        kit={strips:[],curtain:null};built.set(key,kit);
        const seed=stage.id*17+zone.id.length*5+zone.id.charCodeAt(0);
        try{
          if(zone.machine)kit.machine=buildMachine(zone.machine,seed);
          if(zone.core)kit.core=buildCore(zone.core,seed+3);
          if(zone.space?.shape)kit.shape=buildShape(zone.space.shape,seed);
          if(zone.star){kit.star=buildStar(zone.star,seed+7);kit.corona=buildCorona(zone.star,seed+9)}
          if(zone.bell)kit.bell=buildBell(zone.bell,seed+11);
          if(zone.hole)kit.hole=buildHole(zone.hole,seed+13);
          if(zone.gears)kit.gears=zone.gears.wheels.map((g,i)=>buildGear(zone.gears,g,seed+i*19));
          if(zone.swarm)kit.swarm=buildSwarm(zone.swarm);
          if(zone.watchers){kit.watcher=buildSwarm(zone.watchers);kit.asleep=buildSwarm({...zone.watchers,eye:zone.watchers.colors[1]})}
          if(zone.lantern){kit.petal=buildPetal(zone.lantern,seed+17);kit.rim=buildGear({colors:zone.lantern.colors},{r:210,teeth:36,spokes:0},seed+23)}
          kit.strips=(zone.layers||[]).map((layer,index)=>buildStrip(layer,seed+index*97,H)).filter(Boolean);
          const front=zone.layers?.[zone.layers.length-1];if(front)kit.curtain=buildCurtain(front,seed+5,H)
        }catch{kit.strips=[]}
        dressZone(kit,zone);if(fieldZones.has(zone.id)&&!zone.conducted)dressProps(kit,stage,zone,seed)
      }
      return kit
    }
    // One cropped Blender animation per sector. Keep only the active model.
    // The environment owns its clock and never consumes a combat random number.
    const landmarks={
      // focal point, diameter, seconds per cycle, roll, depth of haze, key light
      fleet:     [710,128,298,10,-.30,.78,'#93bfff'],
      carrier:   [190, 20,185,12, .05,  0,'#ffc781'],
      feeding:   [284,400,220,15, .73,.43,'#fc7e73'],
      trains:    [710,466,252, 5,-.16,.88,'#ff8034'],
      glassworks:[225, 21,188, 7, .40,.79,'#93dcff'],
      furnace:   [760, 57,296, 4,-.30,.86,'#ff8831'],
      shelf:     [676,168,224, 4,-.15,.64,'#79fae5'],
      drop:      [392,135,188, 5,-.48,.52,'#58bdfc'],
      bridge:    [728,108,135, 6, .10,.29,'#7dd0fa'],
      cathedral: [642,110,308, 9,-.47,.78,'#b0acff'],
      lightless: [287,452,243,10, .25,.53,'#6be0ff'],
      geode:     [742,394,312, 8, .77,.73,'#c28aff'],
      canopy:    [668,142,214, 7, .38,.76,'#f2d781'],
      harvest:   [260,104,168, 6,-.17,.63,'#70e9be'],
      clearing:  [723,153,208, 9,-.38,.67,'#ffdf93'],
      shape:     [726,118,286, 6, .74,.45,'#a379e5'],
      throat:    [345, 46,322, 4,-.38,.78,'#ff6472'],
      chamber:   [730,446,295, 6, .72,.50,'#6df8ae'],
      dead:      [633,370,234,11,-.31,.95,'#9cdcff'],
      calls:     [740,387,185, 7, .38,.93,'#81c2ff'],
      shield:    [238,374,252, 8,-.48,.93,'#7cffe6'],
      mirrors:   [261,128,257, 8, .21,.73,'#ffdd79'],
      scar:      [775,116,196, 6,-.38,.57,'#ff8543'],
      bell:      [143, 66,154,10, .38,  0,'#cb9cf8'],
      clockwork: [433,143,224, 8,-.37,.85,'#ffcf78'],
      slow:      [288,285,235,13, .34,.78,'#b199ff'],
      edge:      [252,119,156, 6,-.68,  0,'#ff9d63'],
      turned:    [692,144,279, 8, .21,.74,'#9d9dff'],
      quiet:     [308,386,168,12, .52,  0,'#c69af2'],
      inside:    [735,222,264,10, .12,.54,'#ffbeed']
    };
    let relief=null,sector=0;
    function loadRelief(stage){
      const id=stage.story?0:stage.id;
      if(sector===id)return;
      sector=id;relief=null;loadMeridian(id===1);loadCinder(id===2);loadSea(id===3);loadVesper(id===4);loadOrchard(id===5);loadHollow(id===6);loadRelay(id===7);loadHelios(id===8);loadEventide(id===9);loadSignal(id===10);
      if(id>=1&&id<=10&&root.Image){
        relief=new root.Image();relief.decoding='async';
        relief.src='assets/field/depth-'+id+'-v312.webp'
      }
    }
    function spill(c,color,x,y,w,h,power){
      const lamp=dot(color);if(!lamp||power<=.001)return;
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=power;
      c.drawImage(lamp,x-w,y-h,2*w,2*h);c.restore()
    }
    function skylight(c,color,x,y,w,h,lean,power){
      const ray=shaft(color);if(!ray||power<.001)return;
      c.save();c.globalAlpha*=power;c.globalCompositeOperation='lighter';
      c.translate(x,y);c.rotate(lean);c.drawImage(ray,-w/2,0,w,h);
      c.globalAlpha*=.55;c.drawImage(ray,-w*.045,0,w*.18,h*.86);c.restore()
    }
    // Structures connect to the same moving plane as their supports.
    function anchor(c,id,x,y,r,key){
      c.save();c.translate(x,y);c.scale(r/260,r/260);c.globalAlpha*=.92;
      function beam(ax,ay,bx,by,w,color){
        c.strokeStyle='#070e18';c.lineWidth=w+3;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
        c.strokeStyle=color;c.lineWidth=w;c.stroke()
      }
      if(id===7){
        for(let j=0;j<6;j++){
          const a=7+j*35,w=10+5*j;
          for(const s of [-1,1]){
            beam(s*w,a,s*(w+5),a+35,4,'#576678');
            beam(s*w,a,-s*(w+5),a+35,1.5,'#4e5864')
          }
          beam(-w-2,a,w+2,a,4,'#73858e')
        }
        beam(0,0,0,49,18,'#253240');beam(-22,30,22,30,8,'#455262')
      }else{
        const up=y<270?-1:1;
        for(const sign of [-1,1]){
          beam(sign*42,up*14,sign*122,up*183,13,'#48302f');
          beam(sign*26,up*25,sign*50,up*200,24,'#352533');
          beam(sign*20,up*25,sign*43,up*200,4,'#945039')
        }
        c.beginPath();c.arc(0,0,106,0,Math.PI*2);c.fillStyle='#140f1c';c.fill();
        c.strokeStyle='#744731';c.lineWidth=8;c.stroke();
        spill(c,key,-16,-9,152,132,.55)
      }
      c.restore()
    }
    // A shallow disc of dust bends around the projected event horizon. Split
    // the front and back at the equator so the far side disappears behind it.
    function accretion(view,x,y,r){
      if(view.clear||r<56)return;
      const c=view.ctx,t=view.calm?0:view.t;
      c.save();c.translate(x,y);c.rotate(-.16);c.globalCompositeOperation='lighter';c.lineCap='round';
      for(let i=0;i<38;i++){
        const orbit=1.58+hash(i,36)*1.4;
        const a=hash(i,15)*6.283+t*1.55/Math.pow(orbit,1.5),depth=Math.sin(a);
        if(depth<0&&Math.abs(Math.cos(a)*orbit)<1.09)continue;
        const k=1/(1-depth*.14),len=.013+.1*hash(i,25);
        c.strokeStyle=depth<0?'#ffa254':'#ffe8a4';
        c.globalAlpha=(.24+.21*depth+.09*hash(i,12))*smooth((orbit-1.5)*2);
        c.lineWidth=.65+hash(i,31)*1.45;c.beginPath();
        for(let j=0;j<=3;j++){
          const b=a+j*len/3;c.lineTo(r*orbit*Math.cos(b)*k,r*orbit*Math.sin(b)*k*.19+(hash(i,9)-.5)*r*.094)
        }
        c.stroke()
      }
      c.restore()
    }
    // The same broad light also catches the edge of the surface on the
    // opposite side of the flight lane. Cache the falloff instead of filtering.
    function wash(c,key,x,y,w,h,power){
      if(power<=.002)return;
      const id='mist'+key;
      if(!dots.has(id)){
        const pic=canvasOf(128,128),brush=pic.getContext('2d');if(!brush)return;
        const fade=brush.createRadialGradient(64,64,0,64,64,64);
        fade.addColorStop(0,key);fade.addColorStop(.34,key+'ac');fade.addColorStop(.72,key+'30');fade.addColorStop(1,key+'00');
        brush.fillStyle=fade;brush.fillRect(0,0,128,128);dots.set(id,pic)
      }
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=power;c.imageSmoothingEnabled=true;
      c.drawImage(dots.get(id),x-w,y-h,w*2,h*2);c.restore()
    }
    function poseAt(c,x,y,size,roll,frame,alpha){
      if(!relief?.complete||relief.naturalWidth!==1536||relief.naturalHeight!==768||alpha<.01)return;
      const f=Math.floor(frame),frac=frame-f;
      c.save();c.translate(x,y);c.rotate(roll);c.imageSmoothingEnabled=true;
      const stamp=i=>c.drawImage(relief,i%8*192+2,(i>>3)*192+2,188,188,-size/2,-size/2,size,size);
      // Interpolate through wraparound without doubling translucent silhouettes.
      const strength=c.globalAlpha*alpha;
      c.globalAlpha=strength*(1-frac)/(1-strength*frac);stamp(f&31);
      if(frac>.001){c.globalAlpha=strength*frac;stamp((f+1)&31)}
      c.restore()
    }
    // Backlit material in a perspective volume. Downstage fragments are larger
    // and cross the frame faster. Only the outer banks carry substantial pieces.
    function drift(c,view,key,kind,time,travel,gain){
      const wind=kind==='leaf',hot=kind==='ember',foil=kind==='plate',air=kind==='air';
      const count=foil?13:wind?21:air?19:31,seed=view.stage.id*19+view.zone;
      c.save();c.fillStyle=key;
      for(let i=0;i<count;i++){
        const q=i+seed,depth=.47+1.34*hash(q,42),z=1/depth;
        const x=((hash(q,41)*1150-travel*z*(foil?.47:air?.09:.24))%1150+1150)%1150-90;
        const phase=hash(q,43)*6.283+time*(.34+z*.35);
        let y=hash(q,44)*H;
        if(foil)y=(i%2?H:0)+(i%2?-1:1)*(14+106*hash(i,33)+Math.sin(phase)*14);
        if(wind)y=(y+time*25*z)%(H+40)-20;
        if(hot)y=H-((y+time*46*z)%285);
        if(air)y=H-((y+time*9*z)%H);
        const edge=smooth((Math.abs(y-H/2)-60)/185);
        const a=gain*(.09+.43*edge)*(.64+.36*Math.sin(phase));
        const r=z*(foil?5+hash(q,5)*9:wind?4.6:hot?1.8:1.12);
        if(foil||wind){
          c.save();c.translate(x,y);c.rotate(phase*.72);
          const f=Math.cos(phase)*r*.46;
          c.globalAlpha=a;c.fillStyle=key;c.beginPath();c.moveTo(-r,0);c.lineTo(r*.25,f);c.lineTo(r,0);c.closePath();c.fill();
          c.globalAlpha=Math.min(.84,a*1.24);c.fillStyle=wind?'#315344':'#090e21';c.beginPath();c.moveTo(-r,0);c.lineTo(r*.18,-f*.76);c.lineTo(r,0);c.closePath();c.fill();c.restore()
        }else{
          c.globalAlpha=a*(hot?smooth((y-H+270)/180):1);c.fillRect(x,y,r*.86,hot?r*2:r*.72)
        }
      }
      c.restore()
    }
    // Two planes of small ice crystals turn at different depths on the
    // climb. Project each orbit separately, keeping all of it behind the line.
    function skyBand(c,t,weight,edge){
      c.save();c.translate(edge-96,153);c.rotate(-.23);
      for(let j=0;j<52;j++){
        const r=218+hash(j,109)*146,a=hash(j,48)*6.283+t*(.077+6500/(r*r));
        const z=Math.sin(a),k=740/(740-z*r),x=Math.cos(a)*r*k,y=z*r*.27*k;
        const length=(2+8*hash(j,73))*k;
        c.globalAlpha=weight*(.29+.17*z);c.fillStyle=z>.1?'#d6f1ff':'#7597c2';
        c.beginPath();c.moveTo(x-length,y);c.lineTo(x+.22*length,y-length*.28);
        c.lineTo(x+length,y+.13*length);c.lineTo(x,y+.22*length);c.closePath();c.fill()
      }
      c.restore()
    }
    // The recording room is dusty, and the door at the far end is brighter
    // than the near one. Draw narrow fans under the real ceiling lights.
    function louvers(c,key,x,angle,amount){
      c.save();c.translate(x,-22);c.rotate(angle);c.globalCompositeOperation='lighter';
      const light=c.createLinearGradient(0,0,0,352);
      light.addColorStop(0,key+'60');light.addColorStop(.44,key+'22');light.addColorStop(1,key+'00');
      c.fillStyle=light;c.globalAlpha*=amount;
      for(let j=-2;j<=2;j++){
        const a=j*12;c.beginPath();c.moveTo(a-3,0);c.lineTo(a+2,0);
        c.lineTo(a*2+6,352);c.lineTo(a*2-6,352);c.closePath();c.fill()
      }
      c.restore()
    }
    function storyDepth(view,zone){
      const {ctx:c,stage,story:s,calm}=view;
      if(s.fade>=1||s.climb>0)return;
      const time=calm?0:view.t,slide=calm?0:view.scroll,zoom=calm?0:(view.heroY-H*.5)*.027;
      const i=stage.zones.indexOf(zone),id=stage.story;
      const weight=((s.duel||view.fight) ? .38 : 1)*(1-(s.fade||0)),beat=.5+.5*Math.sin(time*.68);
      const main=STORY_LIGHT[id];if(!main)return;
      let key=main[0],kind='air';
      c.save();c.globalAlpha=weight;
      if(id==='exodus'){
        wash(c,main[0],228,520,556,218,.17);
        key=i===1?'#ff965a':'#ffd3a2';kind=i===1?'ember':'plate';
        // Navigation lights in the distant departure lanes.
        for(let j=0;j<3;j++){
          const x=((1240+j*413+slide*(.24+j*.09))%1240)-90,y=64+((j*365)%438)+zoom;
          spill(c,key,x,y,102,6,.54);spill(c,key,x,y,18,10,.42)
        }
        spill(c,key,102,H-12,490,200,.31)
      }else if(id==='vigil'){
        if(i===0){key='#6fcef5';kind='plate';wash(c,key,670,188,408,294,.13);spill(c,key,689,184,373,245,.24)}
        else{
          key=i===1?'#a1d9ff':'#9effb4';
          for(const l of s.lamps||[]){
            const x=l.at-(s.pan||0);if(x< -140||x>W+140||!l.level)continue;
            const lip=134-H*.025-(calm?0:clamp(view.heroY/H-.5,-.5,.5)*H*.04);
            skylight(c,key,x,lip,208,301,.06,.41*l.level);
            spill(c,key,x,lip,109,39,.64*l.level);
            wash(c,key,x-12,lip+296,102,19,.25*l.level)
          }
        }
      }else if(id==='embassy'){
        key=i===2?'#ffbe98':'#c6a9ff';
        // House lights dim while the conductor gives an order.
        wash(c,key,442,12,477,286,.14);
        const flicker=s.order?.warn<=0?.24:.64+.19*beat;
        if(i===2)louvers(c,key,488,.06,.7*flicker);
        for(let j=0;j<3;j++)skylight(c,key,240+j*250,-30,180,494,(j-1)*.23,.43*flicker);
        spill(c,key,485,33,470,120,.38*flicker)
      }else if(id==='kite'){
        key=i===3?'#ffbb65':'#fcc78c';
        if(i===3){
          wash(c,key,357,271,310,260,.19*(s.dawn||0));
          const dawn=s.dawn||0;
          spill(c,key,357,271,394,124,dawn*.27);
          skylight(c,key,357,271,205,319,-2.72,dawn*.39)
        }else if(i===0){
          const station=s.art;
          if(station?.panOf)spill(c,key,1063-station.panOf(view,'home'),350+station.place(view).y,248,106,.25*s.lamp)
        }
        else{
          const x=710-(s.pans?.[zone.id]||0)*410;
          louvers(c,key,x,.25,.62);
          skylight(c,key,x,0,230,492,.25,i===1?.31:.2)
        }
      }else if(id==='tether'){
        key='#9fdaff';wash(c,key,262,89,420,220,.115);
        // The climb reveals a band of ice far beyond the tether.
        if(i!==2){
          const fraction=clamp(s.now/34,0,1);
          const edge=i===0?318-130*fraction:188-114*clamp((s.now-34)/44,0,1);
          skyBand(c,time,weight*(i===0?.96:.6),edge);
          wash(c,key,edge-22,117,103,273,.17);
          spill(c,key,edge-20,104+zoom,327,42,.19+.11*beat)
        }else spill(c,'#ffb8cd',813,124,292,292,s.hold?.04:.19)
      }
      c.restore();
      drift(c,view,key,kind,time,slide,weight*.72)
    }
    function reliefPass(view,zone){
      if(view.clear)return;
      if(view.story){storyDepth(view,zone);return}
      const profile=landmarks[zone.id];if(!profile)return;
      const [cx,cy,size,period,roll,opacity,key]=profile;
      const {ctx:c,calm,stage}=view,id=stage.id;
      const time=calm?0:view.t,travel=calm?0:view.scroll,z=stage.zones.indexOf(zone);
      const pilot=calm?0:clamp(view.heroY/H-.5,-.5,.5);
      const phase=time*.31+id*.87+z*1.3,beat=.5+.5*Math.cos(phase*1.8);
      const gain=view.fight?.34:view.pressure?.52:1;
      // The camera moves a little with the pilot. Use a limited orbit for the
      // structure and an independent, unbounded flight for the current riders.
      const fixed=id===2||id===7;
      const depth=fixed?1:1+.084*Math.cos(phase);
      let x=cx+Math.sin(travel*.0016+id)*82,y=cy-pilot*36+Math.sin(phase)*12;
      if(fixed){
        x=cx+Math.sin(travel*.00055+id)*57;y=cy-pilot*24
      }
      if(id===9&&z===0)x=391+Math.sin(phase)*72;
      if(id===3)x=1140-((travel*.45+[136,440,990][z])%1340);
      const r=size*depth,pose=32*(time/period+z*.24),u=roll+.068*Math.cos(phase*.78);
      c.save();c.globalAlpha=gain;
      if(fixed&&relief?.complete&&relief.naturalWidth===1536)anchor(c,id,x,y,r,key);
      if(id===6)y=(cy<200?58:H-52)-pilot*26;
      if(id===5)y=cy+Math.sin(phase)*27-pilot*26;
      if(zone.lantern){x=W*zone.lantern.x;y=H*zone.lantern.y-pilot*10}
      if(id===4&&z!==0)y=H-51;
      if(id===4&&z===0)y=68;
      if(id===8&&z===0)x=388+Math.sin(phase)*92;
      if(id===3||id===5){
        for(let j=1;j<=2;j++){
          const k=j*.28+.04,X=x+(j===1?-1:1)*(95+48*j),Y=y+(j===1?67:-83)+Math.cos(phase+j)*24;
          poseAt(c,X,Y,r*k,u+.16*j,pose+j*8,opacity*.62)
        }
      }
      if(id===2&&z===1)louvers(c,key,615,.13,.65);
      if(id===3&&z===2)louvers(c,key,535,.27,.47);
      if(id===4)skylight(c,key,x-72,-12,253,535,-.34,.44+.15*beat);
      if(id===7&&z!==0)skylight(c,key,x-77,y-44,205,352,Math.PI+.53*Math.cos(time*.58),.23);
      if(id===1&&z===1)louvers(c,key,475,.19,.54);
      if(id===1&&z===1)for(let j=0;j<3;j++)skylight(c,key,142+337*j,-25,205,412,.19,.3+.17*beat);
      if(id===2&&z===0)spill(c,'#ff5a16',x,y-87,328,199,.49);
      if(id===6)spill(c,key,x,y,r,r,.19+.22*beat);
      if(id===9&&z===2)wash(c,key,670,244,435,44,.09);
      if(id===5&&relief?.complete&&relief.naturalWidth===1536){
        // A suspended seed follows the movement of its stem.
        c.strokeStyle='#283831';c.lineWidth=3;c.beginPath();c.moveTo(x-38,0);c.quadraticCurveTo(x-15,24,x,y-27);c.stroke()
      }
      // Fold the crown out with the authored beacon petals. Its central
      // aperture must still show the knock and the final transmission.
      const cover=zone.lantern?1-clamp(view.score?.open||0,0,1):1;
      poseAt(c,x,y,r,u,pose,opacity*cover);
      if(fixed)wash(c,key,x,y+r*.28,r*.92,r*.72,.17);
      if(id===6)wash(c,key,x,y,r*.78,r*.68,.19+.06*beat);
      if(id===3||id===4||id===5)wash(c,key,263+z*201,-38,397,270,.20+.08*beat);
      if(id===1)wash(c,key,586+Math.sin(phase)*163,0,542,192,.13);
      if(id===8&&z===2)wash(c,key,654,46,362,399,.13*(view.sun?.awake??1));
      if(id===10)wash(c,key,x,y,r*1.17,r*.8,(.13+.06*beat)*cover);
      if(id===2)wash(c,key,347+160*beat,H+30,629,187,.2);
      if(id===4||id===8||id===9||id===10||id===1){
        const a=opacity*(.13+.58*Math.pow(beat,4)),X=x+r*.21*Math.sin(phase),Y=y-r*.178;
        spill(c,key,X,Y,r*.89,r*.045,a);spill(c,key,X,Y,r*.27,r*.26,a)
      }
      if(id===5||id===3||id===7)skylight(c,key,267+214*z,-34,349,481,.28,.24+.28*beat);
      if(id===2||id===8)spill(c,key,476,H+8,715,135,.23+beat*.14);
      if(id===10)spill(c,key,x,y,r*.78,r*.78,.35);
      c.restore();
      const kind=id===5?'leaf':id===2||id===8&&z===1?'ember':id===1||id===9?'plate':'air';
      drift(c,view,key,kind,time,travel,gain)
    }
    function prepare(stage){
      loadRelief(stage);
      for(const [key,kit] of built)if(!key.startsWith(stage.id+'/')){kit.disposed=true;for(const strip of kit.strips)strip.painting.cancelled=true;if(kit.curtain)kit.curtain.cancelled=true;for(const part of ['shape','star','corona','bell'])if(kit[part])kit[part].cancelled=true;if(kit.core)kit.core.live.cancelled=kit.core.still.cancelled=true;for(const part of ['body','leg','farLeg'])if(kit.machine?.[part])kit.machine[part].cancelled=true;built.delete(key)}
      if(!stage.zones?.length)return;
      tools();for(const zone of stage.zones){if(zone.art)image(zone.art)?.preload?.();stripsOf(stage,zone);if(zone.fog)fogTile(zone.fog.tint)}
    }
    // Follow the mission. A new mission starts in place; a new zone slides in.
    function follow(view){
      const zone=view.stage.zones[view.zone];
      if(stageId!==view.stage.id||view.scroll<entered){stageId=view.stage.id;current=zone;previous=null;entered=view.scroll}
      else if(zone!==current){previous=zone.cut||!view.zone?null:current;current=zone;entered=view.scroll}
      if(previous&&seam(view)<-190)previous=null
    }
    const seam=view=>previous?W+190-(view.scroll-entered)*SEAM_SPEED:-1e4;
    // How dark the place is at one spot. The dark starts at the cave mouth.
    function darkness(view,x){
      const now=Math.max(current?.dark||0,view.out*.93||0),before=Math.max(previous?.dark||0,view.out*.93||0);
      if(!previous)return now;
      return before+(now-before)*smooth((x-seam(view))/170+.5)
    }
    function regions(view,paint){
      const x=clamp(seam(view),0,W),{ctx}=view;
      for(const [zone,left,right] of [[previous,0,x],[current,previous?x:0,W]]){
        if(!zone||right<=left)continue;
        ctx.save();ctx.beginPath();ctx.rect(left,0,right-left,H);ctx.clip();paint(zone);ctx.restore()
      }
    }
    function paintFar(view,zone){
      if(view.story&&story?.far(view,zone))return;
      const signalPlate=signalArt(zone);
      if(signalPlate){signalSky(view,zone,signalPlate);return}
      if(eventideArt(zone)){eventideSky(view,zone);return}
      if(heliosArt(zone)){heliosSky(view,zone);return}
      if(relayArt(zone)){relaySky(view,zone);return}
      if(hollowArt(zone)){hollowSky(view,zone);return}
      if(orchardArt(zone)){paintOrchard(view,zone);return}
      if(vesperArt(zone)){vault(view,zone);return}
      if(seaPlate(zone)){ocean(view,zone);return}
      if(hasMeridian(zone)){orbitalSky(view,zone);return}
      const foundry=cinderSky(zone);if(foundry){paintFoundry(view,zone,foundry);return}
      const wall=stripsOf(view.stage,zone).strips[0];if(wall?.fill&&(wall.ready||wall.plate))return;
      if(zone.space){paintSpace(view,zone);if(zone.star)paintStar(view,zone);if(zone.hole)paintHole(view,zone);if(zone.swarm)paintSwarm(view,zone);if(zone.world)paintWorld(view,zone.world);if(zone.tether)paintTether(view,zone);if(zone.lantern)paintLantern(view,zone);if(zone.watchers)paintWatchers(view,zone);if(zone.aurora)paintAurora(view,zone.aurora);if(zone.kite)paintKite(view,zone.kite);return}
      const {ctx,stage}=view,art=image(zone.art||stage.art);
      if(stripsOf(view.stage,zone).plate)paintPlate(view,zone);
      else if(!art?.ready||!art.naturalWidth){const sky=ctx.createLinearGradient(0,0,0,H);stage.sky.forEach((color,i)=>sky.addColorStop(i/2,color));ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);return}
      else {
      // Every second copy is mirrored, so any painting scrolls without a visible join.
      const tall=H*1.05,wide=art.naturalWidth*tall/art.naturalHeight,travel=view.calm?0:view.scroll*FAR_SPEED*(zone.drift??1);
      const lift=view.calm?-H*.025:-H*.025-clamp((view.heroY-H/2)/H,-.5,.5)*H*.04;
      const start=(zone.start||0)*wide+travel;
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      for(let i=Math.floor(start/wide);i*wide-start<W;i++){
        const x=i*wide-start;ctx.save();ctx.translate(x,lift);
        if(i%2){ctx.translate(wide,0);ctx.scale(-1,1)}
        ctx.drawImage(art,0,0,wide+1,tall);ctx.restore()
      }
      for(const [color,alpha,mode] of zone.grade||[]){
        ctx.save();ctx.globalCompositeOperation=mode;ctx.globalAlpha=alpha;
        if(Array.isArray(color)){const wash=ctx.createLinearGradient(0,0,0,H);color.forEach((c,i)=>wash.addColorStop(i/(color.length-1),c));ctx.fillStyle=wash}else ctx.fillStyle=color;
        ctx.fillRect(0,0,W,H);ctx.restore()
      }
      }
      if(zone.storm)paintStorm(view,zone.storm);
      if(zone.aurora)paintAurora(view,zone.aurora);if(zone.kite)paintKite(view,zone.kite);
      if(zone.core)paintCore(view,zone);
      if(zone.watchers)paintWatchers(view,zone)
    }
    // How far one dish of a row has come on. They wake one after another, and go out the same way.
    const signalOn=(view,i,count)=>smooth((view.relay||0)*(count+.6)-i*.98);
    // Home, right underneath. The night on it is nearly over.
    function paintWorld(view,look){
      const {ctx}=view,clock=view.post>=0?view.post:view.t,dawn=view.fight&&look.fight?look.fight:look.dawn[0]+(look.dawn[1]-look.dawn[0])*smooth(clock/look.over),r=look.r,x=look.x*W-(view.calm?0:view.scroll*.004),y=H+r-look.rise-(view.calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*7),sunAt=-1.18,sx=x+Math.cos(sunAt)*r,sy=y+Math.sin(sunAt)*r,glow=dot(look.sun);
      ctx.save();
      if(glow&&dawn>.02){ctx.globalCompositeOperation='lighter';ctx.imageSmoothingEnabled=true;const g=90+360*dawn;ctx.globalAlpha=(view.clear?.5:.95)*Math.min(1,dawn*1.4);ctx.drawImage(glow,sx-g*1.5,sy-g*.72,g*3,g*1.44);ctx.globalCompositeOperation='source-over'}
      const ball=ctx.createRadialGradient(sx,sy,10,sx,sy,r*.9);ball.addColorStop(0,mix(look.colors[1],look.sun,dawn*.5));ball.addColorStop(.16,look.colors[1]);ball.addColorStop(.6,look.colors[0]);ball.addColorStop(1,look.colors[0]);
      ctx.globalAlpha=1;ctx.fillStyle=ball;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      ctx.save();ctx.clip();ctx.fillStyle=look.colors[2];for(let i=0;i<14;i++){const a=-2.3+i*.12+hash(i,2)*.06,q=r-16-hash(i,3)*70;ctx.globalAlpha=.1+.14*hash(i,4);ctx.save();ctx.translate(x+Math.cos(a)*q,y+Math.sin(a)*q);ctx.rotate(a+Math.PI/2);ctx.beginPath();ctx.ellipse(0,0,60+90*hash(i,5),3+6*hash(i,6),0,0,Math.PI*2);ctx.fill();ctx.restore()}ctx.restore();
      // The air over it catches the light first.
      ctx.globalCompositeOperation='lighter';
      for(const [wide,alpha] of [[16,.16],[7,.3],[2.4,.95]]){const rim=ctx.createLinearGradient(sx-620,0,sx+420,0);for(const [at,k] of [[0,.1],[.36,.24],[.6,1],[.8,.4],[1,.12]])rim.addColorStop(at,(k>.9?look.sun:look.air)+Math.round(255*clamp(k*(.4+.75*dawn),0,1)).toString(16).padStart(2,'0'));ctx.globalAlpha=alpha*(view.clear?.6:1);ctx.strokeStyle=rim;ctx.lineWidth=wide;ctx.beginPath();ctx.arc(x,y,r+wide*.4,-2.5,-.6);ctx.stroke()}
      ctx.restore()
    }
    // The cable from Mara's window. It goes all the way up.
    function paintTether(view,zone){
      const {ctx}=view,c=zone.tether,sway=view.calm?0:5*Math.sin(view.t*.5),[x0,y0,x1,y1]=[c.from[0]*W,c.from[1]*H,c.to[0]*W,c.to[1]*H],mx=x0+(x1-x0)*.25+sway,my=y1+(y0-y1)*.3,at=u=>{const v=1-u;return[v*v*x0+2*v*u*mx+u*u*x1,v*v*y0+2*v*u*my+u*u*y1]},spark=dot(c.color);
      ctx.save();ctx.lineCap='round';
      for(const [wide,color,a] of [[6,'#05030c',.85],[3,c.line,.91],[1,'#ffb2db',.65]]){ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(mx,my,x1,y1);ctx.stroke()}
      if(signalArt(zone)){
        // Hot braid and cool crimp bands follow the same quadratic as the cable.
        const t=view.calm?0:view.t;
        ctx.lineWidth=.86;
        for(const side of [-1,1]){
          ctx.strokeStyle=side===1?'#ff79b1':'#e2b6ff';ctx.globalAlpha=.77;
          ctx.beginPath();
          for(let j=0;j<=96;j++){
            const u=j/96,[x,y]=at(u),offset=side*Math.sin(65*u-t*1.7)*(1.8-1.2*u);
            ctx.lineTo(x+offset*.6,y+offset)
          }
          ctx.stroke()
        }
        for(let n=0;n<6;n++){
          const u=.04+.16*n,[x,y]=at(u),[nx,ny]=at(u+.002);
          ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(ny-y,nx-x));
          ctx.fillStyle='#22122b';ctx.fillRect(-4,-4,8,8);ctx.fillStyle='#b898a5';
          ctx.fillRect(-3,-3,6,1.5);ctx.fillStyle='#ff759e';ctx.fillRect(-2,0,4,1.2);ctx.restore()
        }
        if(zone.lantern){
          const on=view.fight?.27+.73*(view.score?.open||0):1;
          const r=view.clear?21:37;
          ctx.globalAlpha=on;
          const core=ctx.createRadialGradient(x1,y1,0,x1,y1,r);
          core.addColorStop(0,'#ffffeb');core.addColorStop(.16,'#fff7c9');
          core.addColorStop(.4,'#ffac31eb');core.addColorStop(1,'#fc6b0000');
          ctx.fillStyle=core;ctx.fillRect(x1-r,y1-r,r*2,r*2);
          spill(ctx,'#ffc348',x1,y1,82,8,.82);
          spill(ctx,'#fffbc5',x1,y1,12,12,1)
        }
      }
      if(spark){ctx.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const u=view.calm?i/4+.1:(view.t*.13+i/4)%1,[x,y]=at(u),r=9;ctx.globalAlpha=.8*Math.sin(u*Math.PI);ctx.drawImage(spark,x-r,y-r,r*2,r*2)}}
      ctx.restore()
    }
    const mix=(a,c,k)=>{const p=rgb(a),q=rgb(c);k=clamp(k,0,1);return'#'+p.map((v,i)=>Math.round(v+(q[i]-v)*k).toString(16).padStart(2,'0')).join('')};
    // Row on row of ships that have stopped whatever they were doing. All of them face the player.
    function watcherAt(view,look,i){
      const depth=.35+.65*hash(i,11),across=(i*.6180339+hash(i,12)*.04)%1,span=W+120,x=look.hang?((across*span-(view.calm?0:view.scroll*.05*depth))%span+span)%span-60:across*(W*(1-look.from))+W*look.from+(view.calm?0:4*Math.sin(view.t*.5+i)),row=i%3;
      const base=look.hang?(i%2?H-34-hash(i,13)*74:34+hash(i,13)*74):[95,H/2,H-95][row]+(hash(i,13)-.5)*150,y=base+(view.calm?0:(look.hang?1.5:6)*Math.sin(view.t*1.15-x*.012));return{x,y,depth,row}
    }
    function paintWatchers(view,zone){
      const {ctx}=view,look=zone.watchers,kit=stripsOf(view.stage,zone);if(!kit.watcher)return;
      const score=view.score||{row:-1,level:0,wave:-1},reach=score.wave>=0?score.wave*820:-1,eye=dot(look.eye);
      ctx.save();ctx.imageSmoothingEnabled=true;
      for(let i=0;i<look.count;i++){
        const {x,y,depth,row}=watcherAt(view,look,i);if(zone.lantern&&Math.hypot(x-zone.lantern.x*W,y-zone.lantern.y*H)<(signalArt(zone)?191:128))continue;const gone=reach>0?clamp((reach-Math.hypot(x-score.waveX,y-score.waveY))/160,0,1):0,size=(look.size||.8)*(.5+.75*depth),up=score.row===row&&!look.hang?score.level:0;
        ctx.save();ctx.translate(x,y+gone*gone*46);
        const turn=look.hang?(i%2?0:Math.PI):Math.atan2(view.heroY-y,(view.heroX??170)-x)-Math.PI;ctx.rotate(look.hang?turn+(i%2?-1:1)*.9:Math.atan2(Math.sin(turn),Math.cos(turn))*.8+gone*.7*(i%2?1:-1));
        ctx.globalAlpha=(look.alpha??.9)*(.45+.55*depth)*(view.fight&&!view.score?.open?.55:1);
        if(signal?.fleet&&signalArt(zone)){
          sentry(ctx,view,i,size,up,gone);ctx.restore();continue
        }
        ctx.drawImage(look.hang||gone>.3?kit.asleep:kit.watcher,-SWARM.w*size/2,-SWARM.h*size/2,SWARM.w*size,SWARM.h*size);
        if(up>0&&eye&&gone<.3){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=up*(view.clear?.5:.95);const r=12*size+16*up;ctx.drawImage(eye,-24*size-r,-r,r*2,r*2)}
        ctx.restore()
      }
      ctx.restore()
    }
    // With the lights out there is nothing left of them but this.
    function paintEyes(view,zone){
      const {ctx}=view,look=zone.watchers,eye=dot(look.wake||look.eye);if(!eye)return;
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<look.count;i++){const {x,y,depth}=watcherAt(view,look,i),blink=view.calm?1:Math.sin(view.t*.8+i*2.7)>.94?0:1,on=clamp((view.out-.55-.3*hash(i,14))/.15,0,1)*blink;if(!on)continue;if(signalArt(zone))spill(ctx,'#9973eb',x,y,25*depth,10*depth,.28*on);
        for(const side of [-1,1]){const r=(3+4*depth);ctx.globalAlpha=.72*on*(.4+.6*depth);ctx.drawImage(eye,x+side*4.5*depth-r,y-r*.8,r*2,r*1.6)}}
      ctx.restore()
    }
    // The heart of the beacon: a shell of black blades, and the one light they are closed around.
    function paintLantern(view,zone,only=false){
      const {ctx}=view,look=zone.lantern,kit=stripsOf(view.stage,zone);if(!kit.petal)return;
      const score=view.score||{open:0,hush:0,wave:-1},near=view.calm?.7:smooth((view.post??0)/34),size=look.size[0]+(look.size[1]-look.size[0])*near,x=look.x*W,y=look.y*H-(view.calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*10),time=view.calm?0:view.t;
      const awake=score.hush>0?1:0,quiet=view.fight?.5*(1-score.open):0,flicker=view.calm?.9:.8+.12*Math.sin(time*7.3)+.08*Math.sin(time*17.1),open=Math.max(score.open,.1+.12*near+.24*awake*Math.min(1,score.hush)),lit=(view.fight&&!score.open?.55:1)*flicker*(score.wave>=0?Math.max(0,1-score.wave*.6):1),glow=dot(look.light),warm=dot(look.warm),halo=dot(look.halo);
      ctx.save();ctx.translate(x,y);
      const metal=signal?.mechanism&&signalArt(zone),gain=(view.clear?.48:1)*(1-quiet);
      if(metal&&!only){
        ctx.rotate(-.22);ctx.scale(.92+.045*Math.sin(time*.28),1);
        ctx.imageSmoothingEnabled=true;
        if(!view.clear)poseAt(ctx,0,0,388*size,.21,32*time/10,.68*(1-score.open)*gain)
      }
      if(!only){
        if(halo){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(view.clear?.3:.6)*(1-score.open);const g=330*size;ctx.drawImage(halo,-g,-g,g*2,g*2);ctx.globalCompositeOperation='source-over'}
        if(metal){
          // Two counter-rotating races enclose the iris. They withdraw
          // with the transmission and never sit over the last light.
          ctx.save();ctx.imageSmoothingEnabled=true;
          const diameter=(436+58*open)*size;
          ctx.rotate(time*.036+open*.23);ctx.globalAlpha=gain*(1-score.open)*.81;
          signalPart(ctx,0,0,0,diameter);
          ctx.rotate(-time*.092-open*.7);ctx.globalAlpha*=.75;
          signalPart(ctx,0,0,0,diameter*.74);ctx.restore()
        }else if(kit.rim?.ready&&score.open<1){ctx.save();ctx.imageSmoothingEnabled=false;ctx.rotate(time*.05);ctx.globalAlpha=(1-score.open)*(1-quiet);const r=210*size;ctx.drawImage(kit.rim.canvas,-r,-r,r*2,r*2);ctx.restore()}
      }
      // The light is under the blades, so opening them is what lets it out.
      if(glow&&warm){ctx.imageSmoothingEnabled=true;for(const [sprite,r,a,mode] of [[warm,(90+190*open)*size,.8,'lighter'],[warm,(44+64*open)*size,.95,'source-over'],[glow,(20+22*open)*size,1,'source-over']]){ctx.globalCompositeOperation=mode;ctx.globalAlpha=lit*a;ctx.drawImage(sprite,-r,-r,r*2,r*2)}ctx.globalCompositeOperation='source-over'}
      if(!only){
        ctx.imageSmoothingEnabled=!!metal;const count=9,away=score.open;
        for(let i=0;i<count;i++){
          const a=i/count*Math.PI*2+time*.018,gap=(10+74*Math.min(open,.6))*size+away*(130+80*hash(i,21)+(view.calm?0:9*Math.sin(time*.4+i*2)));
          ctx.save();ctx.rotate(a);ctx.translate(0,-gap);ctx.rotate(away*(hash(i,22)-.5)*1.4+(1-open)*.13);ctx.globalAlpha=(1-away*.35)*gain;
          if(metal){
            const length=184*size;
            ctx.rotate((1-open)*.29);
            const width=(109-19*open)*size;
            signalPart(ctx,1,0,-length*.5,width,length);
            // Light from the aperture catches each bevel as it turns.
            const glint=.5+.5*Math.cos(a*2-time*.31);
            spill(ctx,'#ff913d',-size*3,-length*.11,18*size,57*size,.25+.44*glint)
          }else ctx.drawImage(kit.petal,-PETAL.w*size/2,-PETAL.h*size,PETAL.w*size,PETAL.h*size);
          ctx.restore()
        }
      }
      if(metal&&!only){
        const glowPower=gain*(1-score.open*.7)*lit;
        spill(ctx,'#ff8c21',0,0,86*size,83*size,.94*glowPower);
        spill(ctx,'#ffd590',0,0,140*size,10*size,.55*glowPower)
      }
      ctx.restore()
    }
    // Kite, a long way off: one small dark world, one dish, and one lit window.
    function paintKite(view,kite){
      const {ctx}=view,gone=clamp(view.hidden||0,0,1),lift=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5)*7,x=kite.x*W-(view.calm?0:view.scroll*.006),y=kite.y*H+lift,r=kite.r,relay=clamp(view.relay||0,0,1),shell=r*1.72;
      const there=gone<.35?1:clamp(1-(gone-.35)/.4,0,1);
      ctx.save();
      if(there>0&&relayKit?.array){
        ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
        ctx.globalAlpha=there*(kite.dim??1);
        ctx.drawImage(relayKit.array,312,0,222,238,x-r*1.11,y-r*1.38,r*2.22,r*2.4);
        spill(ctx,'#ffb24c',x+r*.53,y-r*.61,r*.64,r*.48,view.calm?.72:.7+.21*Math.sin(view.t*1.7));
        ctx.restore()
      }else if(there>0){
        ctx.globalAlpha=there*(kite.dim??1);
        const ball=ctx.createRadialGradient(x-r*.5,y-r*.55,r*.1,x,y,r*1.05);ball.addColorStop(0,'#8fb0be');ball.addColorStop(.45,'#4a6478');ball.addColorStop(1,'#121b2a');
        // The dish stands on its upper edge, exactly as it does in the story.
        ctx.strokeStyle='#5d7889';ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+r*.5,y-r*.84);ctx.lineTo(x+r*.62,y-r*1.16);ctx.stroke();
        ctx.fillStyle='#9db8c4';ctx.beginPath();ctx.ellipse(x+r*.66,y-r*1.22,r*.36,r*.13,.62,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=ball;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#0c1420';for(const [a,b,c] of [[-.3,.3,.2],[.32,.42,.13],[-.52,-.2,.12],[.1,.02,.09]]){ctx.globalAlpha=.3*there;ctx.beginPath();ctx.ellipse(x+a*r,y+b*r,c*r,c*r*.8,0,0,Math.PI*2);ctx.fill()}
        const lamp=dot('#ffc46a');if(lamp){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=there*(view.calm?.95:.82+.18*Math.sin(view.t*1.7));const g=r*.72;ctx.drawImage(lamp,x+r*.24-g,y-r*.36-g,g*2,g*2);ctx.globalCompositeOperation='source-over'}
        ctx.globalAlpha=there;ctx.fillStyle='#fff0bd';ctx.fillRect(x+r*.24-1.6,y-r*.36-1.6,3.2,3.2)
      }
      // The shield closes around it, a piece for every dish that is running.
      const pieces=18,done=relay*pieces,flash=gone>0?Math.sin(clamp(gone/.75,0,1)*Math.PI):0;
      if(gone<.8)for(let i=0;i<pieces;i++){
        const on=clamp(done-i,0,1),from=-Math.PI/2+i/pieces*Math.PI*2+.04,to=from+Math.PI*2/pieces-.08;
        ctx.globalAlpha=(on?.35+.6*on:.13)*clamp((.8-gone)/.2,0,1);ctx.strokeStyle=on?'#a8fff0':'#7f9db0';ctx.lineWidth=on?2.6:1.2;ctx.beginPath();ctx.arc(x,y,shell,from,to);ctx.stroke()
      }
      if(relay>.05||flash){
        const skin=ctx.createRadialGradient(x,y,shell*.55,x,y,shell);skin.addColorStop(0,'#8cffe600');skin.addColorStop(1,'#8cffe6');ctx.globalAlpha=clamp(.26*relay*(1-gone)+.95*flash,0,1);ctx.fillStyle=skin;ctx.beginPath();ctx.arc(x,y,shell,0,Math.PI*2);ctx.fill();
        if(flash){ctx.globalAlpha=.75*flash;ctx.fillStyle='#e9fffa';ctx.beginPath();ctx.arc(x,y,shell*(1-.72*clamp((gone-.3)/.5,0,1)),0,Math.PI*2);ctx.fill()}
      }
      ctx.restore()
    }
    // The shield seen from below: slow curtains, as bright as the dishes that feed it.
    function paintAurora(view,look){
      const power=clamp(view.relay||0,0,1)*(view.clear?.4:1);if(power<.04)return;
      const {ctx}=view,time=view.calm?0:view.t;ctx.save();ctx.globalCompositeOperation='lighter';ctx.imageSmoothingEnabled=true;
      look.colors.forEach((color,k)=>{
        const sprite=curtain(color);if(!sprite)return;
        for(let x=-10;x<W+12;x+=11){
          const at=x+view.scroll*(view.calm?0:.05+.03*k),foot=look.y+k*46+34*Math.sin(at*.0071+time*.21+k*2.1)+15*Math.sin(at*.019-time*.33+k),tall=190+70*Math.sin(at*.0113+time*.27+k*1.7),shine=.5+.32*Math.sin(at*.031+time*.6+k)+.18*Math.sin(at*.083-time*.9);
          ctx.globalAlpha=clamp(power*shine*(.5-k*.08),0,1);ctx.drawImage(sprite,x,foot-tall,12,tall)
        }
      });
      ctx.restore()
    }
    function curtain(color){
      const key='curtain'+color;let sprite=dots.get(key);if(sprite)return sprite;
      const [r,g,b]=rgb(color);sprite=raster(4,128,(data,w,h)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=1-y/(h-1),at=(y*w+x)*4,v=smooth(u/.07)*Math.pow(1-u,1.7);data[at]=r;data[at+1]=g;data[at+2]=b;data[at+3]=255*v}});
      if(sprite)dots.set(key,sprite);return sprite
    }
    // Fog that repeats every tile. The more of the relay is running, the lower it lies.
    function fogTile(color){
      const key='fog'+color;let sprite=dots.get(key);if(sprite)return sprite;
      const [r,g,b]=rgb(color),soft=(x,y,wide,seed)=>{const x0=Math.floor(x),y0=Math.floor(y),u=smooth(x-x0),v=smooth(y-y0),n=(cx,cy)=>chance((cx%wide+wide)%wide,cy,seed);return(n(x0,y0)*(1-u)+n(x0+1,y0)*u)*(1-v)+(n(x0,y0+1)*(1-u)+n(x0+1,y0+1)*u)*v};
      sprite=raster(320,96,(data,w,h)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let n=0;for(const [k,part] of [[5,.5],[11,.28],[23,.15],[47,.07]])n+=part*soft(x/w*k,y/h*k*.42,k,k);
        const at=(y*w+x)*4,v=smooth((n-.34)/.38)*Math.pow(Math.sin(y/(h-1)*Math.PI),.8);data[at]=r;data[at+1]=g;data[at+2]=b;data[at+3]=255*v}});
      if(sprite)dots.set(key,sprite);return sprite
    }
    function paintFog(view,fog){
      const thick=clamp(1-(view.relay||0)*(fog.clears??1.2),fog.least??0,1);if(thick<.02)return;
      const {ctx}=view,sink=1-thick,top=-60+sink*H*.72,veil=(view.clear?.55:1),hex=v=>Math.round(clamp(v*veil,0,1)*255).toString(16).padStart(2,'0');
      ctx.save();const wash=ctx.createLinearGradient(0,top,0,H);wash.addColorStop(0,fog.color+'00');wash.addColorStop(.42,fog.color+hex(.62*(.4+.6*thick)));wash.addColorStop(1,fog.color+hex(.93*(.35+.65*thick)));ctx.fillStyle=wash;ctx.fillRect(0,Math.max(0,top),W,H-Math.max(0,top));
      const tile=fogTile(fog.tint);
      if(tile){
        ctx.imageSmoothingEnabled=true;
        for(let k=0;k<3;k++){
          const wide=[1500,1150,860][k],tall=[300,250,210][k],y=top+40+k*(H-top)*.24,go=view.calm?k*300:view.scroll*[.16,.34,.62][k]+view.t*[5,9,14][k]+k*331;
          ctx.globalAlpha=[.42,.46,.4][k]*veil*(.3+.7*thick);for(let x=-(go%wide);x<W;x+=wide)ctx.drawImage(tile,x,y,wide+1,tall)
        }
      }
      ctx.restore()
    }
    // The heart of the thing, hung from the roof. It beats, and it can stop.
    function paintCore(view,zone){
      const {ctx}=view,c=zone.core,kit=stripsOf(view.stage,zone).core;if(!kit?.live.ready||!kit.still.ready)return;
      const quiet=view.alarm>=0&&view.alarm<HUSH,beat=quiet?0:view.calm?.45:pulseOf(zone,view),x=c.x*W-(view.calm?0:Math.sin(view.scroll*.0016)*18),y=-clamp((view.heroY-H/2)/H,-.5,.5)*8-14,size=1+.035*beat;
      ctx.save();ctx.translate(x,y);ctx.imageSmoothingEnabled=false;
      const glow=dot(c.glow);if(glow&&!view.clear&&!quiet){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.16+.4*beat;ctx.imageSmoothingEnabled=true;const g=190+50*beat;ctx.drawImage(glow,-g,CORE.cy-g,g*2,g*2);ctx.imageSmoothingEnabled=false;ctx.globalCompositeOperation='source-over'}
      const w=CORE.w*size,h=CORE.h*(1+.02*beat);ctx.globalAlpha=1;ctx.drawImage(kit.still.canvas,-w/2,0,w,h);
      if(!quiet){ctx.globalAlpha=.42+.58*beat;ctx.drawImage(kit.live.canvas,-w/2,0,w,h)}
      ctx.restore()
    }
    // Open space, until something slides in front of it and puts the stars out.
    function paintSpace(view,zone){
      const {ctx}=view,{space}=zone,shape=stripsOf(view.stage,zone).shape,lift=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5);
      const sky=ctx.createLinearGradient(0,0,W*.5,H);space.sky.forEach((c,i)=>sky.addColorStop(i/(space.sky.length-1),c));ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      paintPlate(view,zone);
      const drift=view.calm?0:view.scroll;ctx.save();
      for(let i=0;i<space.stars;i++){
        const depth=hash(i,3),wide=W+20,x=((hash(i,1)*wide-drift*(.015+depth*.05))%wide+wide)%wide-10,y=hash(i,2)*H+lift*8*depth,big=hash(i,4);
        ctx.globalAlpha=(.35+.65*big)*(view.calm?.85:.78+.22*Math.sin(view.t*(.6+depth)+i*2.4));ctx.fillStyle=big>.86?'#ffe9c8':big>.6?'#cfe0ff':'#9fb0e8';const r=big>.95?2.2:big>.7?1.6:1.1;ctx.fillRect(x,y,r,r)
      }
      ctx.restore();
      const m=space.moon;
      if(m){
        const x=m.x*W-drift*.012,y=m.y*H+lift*10,ring=front=>{
          ctx.save();ctx.translate(x,y);ctx.rotate(-.34);ctx.strokeStyle=m.ring;
          for(const [k,alpha,wide] of [[1.5,.5,3],[1.66,.75,5],[1.86,.35,3]]){ctx.globalAlpha=alpha;ctx.lineWidth=wide;ctx.beginPath();ctx.ellipse(0,0,m.r*k,m.r*k*.2,0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke()}ctx.restore()
        };
        const moon=stripsOf(view.stage,zone).moon;
        if(moon)ctx.drawImage(moon,x-m.r*1.9,y-m.r*1.9,3.8*m.r,3.8*m.r);
        else{ring(false);const ball=ctx.createRadialGradient(x-m.r*.45,y-m.r*.4,m.r*.1,x,y,m.r);m.colors.forEach((c,i)=>ball.addColorStop(i/(m.colors.length-1),c));ctx.fillStyle=ball;ctx.beginPath();ctx.arc(x,y,m.r,0,Math.PI*2);ctx.fill();
        ctx.save();ctx.beginPath();ctx.arc(x,y,m.r,0,Math.PI*2);ctx.clip();ctx.globalAlpha=.16;ctx.fillStyle=m.colors[m.colors.length-1];for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse(x+(hash(i,8)-.5)*m.r,y+(i-2.5)*m.r*.34,m.r*1.2,m.r*(.05+.06*hash(i,9)),-.3,0,Math.PI*2);ctx.fill()}ctx.restore();ring(true)}
      }
      if(shape?.ready){
        // It is never fast. It only never stops.
        const u=view.calm?.52:clamp((view.t-space.shape.from)/space.shape.over,0,1),x=W+30-u*(W+30+SHAPE.rim+60),y=-30+lift*22,breathe=view.calm?.5:.5+.5*Math.sin(view.t*1.1);
        ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(shape.canvas,x,y,SHAPE.w,SHAPE.h);
        const glow=dot(space.shape.heart);if(glow&&!view.clear){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.2+.16*breathe;const r=210+30*breathe;ctx.imageSmoothingEnabled=true;ctx.drawImage(glow,x+SHAPE.rim+330-r,y+290-r,r*2,r*2)}
        ctx.restore()
      }
    }
    // Turning a crown the size of the screen every frame costs more than the rest of the place together.
    // So it is kept as one small picture, turned five times a second and only stretched in between.
    const HALO=4.4,HALO_SIZE=400;
    function haloOf(kit,glow,view){
      if(!kit.corona?.ready||!glow)return null;
      const now=view.calm?0:Math.floor(view.t*5);let halo=kit.halo;
      if(!halo){const canvas=canvasOf(HALO_SIZE,HALO_SIZE);halo=kit.halo={canvas,ctx:canvas.getContext('2d'),at:null}}
      if(halo.at===now)return halo.canvas;halo.at=now;
      const c=halo.ctx,mid=HALO_SIZE/2,unit=mid/HALO,turn=view.calm?0:now/5;
      c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,HALO_SIZE,HALO_SIZE);c.globalCompositeOperation='lighter';
      const g=unit*3;c.globalAlpha=.5;c.drawImage(glow,mid-g,mid-g,g*2,g*2);
      for(const [way,size,alpha] of [[1,1,.95],[-1,1.24,.5]]){const w=unit*3.5*size;c.setTransform(1,0,0,1,mid,mid);c.rotate(way*(view.calm?.3:turn*.012)+way);c.globalAlpha=alpha;c.drawImage(kit.corona.canvas,-w,-w,w*2,w*2)}
      return halo.canvas
    }
    // The sun it is all about. It grows while the ship flies in, and shines again when the bell is gone.
    function paintStar(view,zone){
      const {ctx}=view,s=zone.star,kit=stripsOf(view.stage,zone),sun=view.sun||{awake:1,blaze:0,toll:9},lift=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5)*12,grown=s.over?view.calm?.6:smooth(view.t/s.over):1,hush=zone.bell?1-sun.awake:0,blaze=zone.bell?smooth(sun.blaze):0;
      const r=s.r[0]+(s.r[1]-s.r[0])*grown,x=s.x*W,y=s.y*H+lift,glow=dot(s.glow),breathe=view.calm?0:Math.sin(view.t*.7);
      ctx.save();
      // The eclipse follows the bell's departure. Restore the disc with the
      // existing victory blaze so the boss always reads against the night sky.
      const eclipse=zone.bell&&helios&&view.fight
        ?(view.calm?1:smooth((view.t-(helios.depart??view.t))/1.2))*(1-blaze):0;
      const halo=haloOf(kit,glow,view);
      if(halo){const c=r*HALO*(1+.012*breathe+.4*blaze);ctx.globalCompositeOperation='lighter';ctx.imageSmoothingEnabled=true;ctx.globalAlpha=(view.clear?.55:1)*(1-.62*hush)*(1-.69*eclipse);ctx.drawImage(halo,x-c,y-c,c*2,c*2)}
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1-.79*eclipse;
      if(kit.star?.ready){
        if(kit.star.painted){ctx.save();ctx.imageSmoothingEnabled=true;ctx.translate(x,y);ctx.rotate(view.calm?0:view.t*.002);ctx.drawImage(kit.star.canvas,-r,-r,r*2,r*2);ctx.restore()}
        else{ctx.imageSmoothingEnabled=false;ctx.drawImage(kit.star.canvas,x-r*1.067,y-r*1.067,r*2.133,r*2.133)}
      }
      ctx.globalAlpha=1;
      const bell=kit.bell;
      if(bell?.ready||zone.bell&&helios?.chime){
        // It hangs where the sun should be. When the fight starts, it is no longer hanging.
        const post=view.post??0,near=view.calm?.7:smooth((post-1)/28),gone=view.fight?1:0;
        if(helios){
          if(!view.fight)helios.depart=null;
          else helios.depart??=view.t;
          bellAway=view.calm?gone:view.fight?smooth((view.t-helios.depart)/1.2):0
        }else{bellAway+=clamp(gone-bellAway,-.05,.012);if(!view.fight)bellAway=0}
        const size=(.84+.3*near)*(1+.5*bellAway),toll=view.calm?0:.13*Math.sin(sun.toll*4.4)*Math.exp(-sun.toll*.85)+.012*Math.sin(view.t*.8);
        if(bellAway<1){ctx.translate(x-6,-40-bellAway*330);ctx.rotate(toll);ctx.scale(size,size);ctx.globalAlpha=1-smooth(bellAway*1.2-.2);ctx.imageSmoothingEnabled=true;
          if(helios?.chime)bellCasting(view,(y+40)/size,sun);
          else ctx.drawImage(bell.canvas,-BELL.w/2,y/size-189+40/size,BELL.w,BELL.h)
        }
      }
      ctx.restore();
      if(zone.bell){
        // What she can still hear of the light.
        if(hush>.02){ctx.save();ctx.globalAlpha=hush*.5;ctx.fillStyle=s.hush;ctx.fillRect(0,0,W,H);ctx.restore()}
        if(!view.calm&&sun.toll<1.5){const u=sun.toll/1.5;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#cbbcff';for(let i=0;i<3;i++){const rr=90+(u*620-i*54);if(rr<92)continue;ctx.globalAlpha=(view.clear?.12:.3)*(1-u)*(1-i*.25);ctx.lineWidth=3-i*.7;ctx.beginPath();ctx.arc(x,y,rr,0,Math.PI*2);ctx.stroke()}ctx.restore()}
        if(blaze>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(view.calm||view.clear?.18:.42)*blaze;ctx.fillStyle=s.glow;ctx.fillRect(0,0,W,H);ctx.restore()}
      }
    }
    let bellAway=0;
    // Where everything is going. It grows, because the ship is falling too.
    function paintHole(view,zone){
      const {ctx}=view,look=zone.hole,hole=stripsOf(view.stage,zone).hole;if(!hole)return;
      const night=view.night||{parted:0},clock=view.post>=0?view.post:view.t,grown=view.calm?.6:smooth((clock-(look.from||0))/look.over),r=(look.r[0]+(look.r[1]-look.r[0])*grown)*(1-.5*smooth((night.parted-.22)/.7)),size=r/HOLE.r,lift=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5)*(6+r*.05),x=look.x*W-(look.x*W+r*1.6)*smooth((night.parted-.22)/.72),y=look.y*H+lift,glow=dot(look.glow);
      turnHole(hole,view.calm?3:view.t);ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
      if(glow){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=view.clear?.3:.62;const g=r*4.1;ctx.drawImage(glow,x-g,y-g*.72,g*2,g*1.44);ctx.globalCompositeOperation='source-over'}
      if(look.drain){
        // Dust and light on their way down, faster the nearer they are.
        ctx.strokeStyle=look.drain.color;ctx.lineCap='round';
        for(let i=0;i<look.drain.count*(view.clear?.5:1);i++){
          const u=view.calm?hash(i,4):(view.t*(.1+hash(i,3)*.09)+hash(i,4))%1,far=r*1.7+(620-r)*Math.pow(1-u,1.5),way=hash(i,5)*6.283+u*u*1.9,long=.05+.16*u,at=(a,q)=>[x+Math.cos(a)*q,y+Math.sin(a)*q*.62],[x1,y1]=at(way,far),[x2,y2]=at(way-long,far*(1.03+.1*u));
          ctx.globalAlpha=(.12+.5*u)*Math.min(1,(1-u)*8);ctx.lineWidth=.9+1.1*hash(i,6);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()
        }
      }
      ctx.globalAlpha=1;ctx.imageSmoothingEnabled=true;ctx.drawImage(hole.canvas,x-HOLE.w*size/2,y-HOLE.h*size/2,HOLE.w*size,HOLE.h*size);ctx.restore();photonRing(view,x,y,r);accretion(view,x,y,r)
    }
    // The swarm. It closes in from both sides until there is no way left. Then every ship turns at once.
    function paintSwarm(view,zone){
      const {ctx}=view,look=zone.swarm,kit=stripsOf(view.stage,zone),sprite=kit.polishedSwarm||kit.swarm;if(!sprite)return;
      const p=view.night?.parted||0,near=view.fight?1:smooth(((view.post??0)-look.from)/look.over),turned=smooth(p/.26),open=smooth((p-.2)/.55),face=Math.cos(turned*Math.PI),mid=look.y*H;
      ctx.save();
      if(open>0){
        // A straight, empty road, all the way out.
        const tall=150*open,road=ctx.createLinearGradient(0,mid-tall,0,mid+tall);for(const [at,a] of [[0,'00'],[.3,'30'],[.5,'d0'],[.7,'30'],[1,'00']])road.addColorStop(at,look.road+a);
        ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(view.clear?.4:.85)*open;ctx.fillStyle=road;ctx.fillRect(0,mid-tall,W,tall*2);
        const light=dot(look.road);if(light){ctx.globalAlpha=(view.clear?.4:1)*open;const g=250+260*open;ctx.drawImage(light,W-g*.8,mid-g*.62,g*2,g*1.24);ctx.drawImage(light,W-g*.4,mid-g*.3,g,g*.6)}
        ctx.fillStyle='#ffffff';for(let i=0;i<30;i++){const run=W+200,x=run-((hash(i,1)*run+(view.calm?0:view.t*(500+hash(i,2)*600)))%run)-120;ctx.globalAlpha=open*(.2+.5*hash(i,3));ctx.fillRect(x,mid+(hash(i,4)-.5)*tall*.9,40+80*hash(i,5),1.6)}
        ctx.globalCompositeOperation='source-over'
      }
      ctx.imageSmoothingEnabled=true;
      for(let i=0;i<look.count;i++){
        const depth=hash(i,1),block=i%6===0,side=i%2?1:-1,late=smooth(near*1.6-hash(i,2)*.6),x=((i*.6180339+hash(i,3)*.05)%1)*(W+40)-20+(view.calm?0:7*Math.sin(view.t*.6+i*1.9)),size=(.55+.75*depth)*(1+.18*open);
        // A few come all the way in and shut the middle.
        const hold=block?(hash(i,4)-.5)*120:side*(118+150*depth),from=side*(330+60*depth),out=side*(150+165*depth),y=mid+(from+(hold-from)*late)*(1-open)+out*open+(view.calm?0:5*Math.sin(view.t*.9+i));
        if(late<.02&&!open||block&&x<W*.36&&!open)continue;
        const wide=SWARM.w*size*face,tall=SWARM.h*size;ctx.globalAlpha=(.62+.38*depth)*late*(view.fight&&!open?.8:1);ctx.save();ctx.translate(x,y);ctx.rotate(side*-.5*open*(1-open)*4*.3);if(Math.abs(wide)>.8){ctx.scale(Math.sign(wide),1);if(eventide?.relics)relic(ctx,1,0,0,Math.abs(wide),tall);
          else ctx.drawImage(sprite,-Math.abs(wide)/2,-tall/2,Math.abs(wide),tall)}ctx.restore()
      }
      ctx.restore()
    }
    // All the wheels move on the same tick, and stand still in between.
    const TICK=.56;
    function paintGears(view,zone){
      const {ctx}=view,look=zone.gears,wheels=stripsOf(view.stage,zone).gears;if(!wheels)return;
      const time=view.calm?0:view.t/TICK,n=Math.floor(time),at=n+smooth((time-n)/.24);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.globalAlpha=look.alpha??1;
      look.wheels.forEach((g,i)=>{
        const art=wheels[i];if(!art?.ready)return;let x=((g.x*STRIP-(view.calm?0:view.scroll*look.speed))%STRIP+STRIP)%STRIP;if(x>W+g.r)x-=STRIP;if(x<-g.r)return;
        ctx.save();ctx.translate(x,g.y*H-(view.calm?0:clamp((view.heroY-H/2)/H,-.5,.5)*(look.lift||10)));ctx.rotate((g.way||1)*at/(g.teeth||22)*6.28318);ctx.drawImage(art.canvas,-g.r,-g.r,g.r*2,g.r*2);ctx.restore()
      });
      ctx.restore()
    }
    // Its mouth: the ship flies in between the teeth, and they meet behind it.
    function paintMouth(view,look,x){
      const {ctx}=view,near=smooth((W*.8-x)/(W*.68)),span=190;ctx.save();
      const dark=ctx.createLinearGradient(x-span,0,x+span,0);dark.addColorStop(0,look.gullet+'00');dark.addColorStop(.3,look.gullet);dark.addColorStop(.7,look.gullet);dark.addColorStop(1,look.gullet+'00');ctx.fillStyle=dark;ctx.fillRect(x-span,0,span*2,H);
      ctx.lineJoin='round';
      for(const side of [-1,1]){
        ctx.save();if(side>0){ctx.translate(0,H);ctx.scale(1,-1)}
        const lip=46+30*near,teeth=5;
        for(let i=0;i<teeth;i++){
          const at=x-span+44+(i+(side>0?.5:0))*72,wide=30,long=lip+(H*.5-lip+16)*(.34+.66*near)*(1-.18*Math.abs(i-2)*(1-near)),lean=side*4+8;
          const bone=ctx.createLinearGradient(at-wide,0,at+wide,0);look.bone.forEach((c,k)=>bone.addColorStop(k/(look.bone.length-1),c));
          ctx.fillStyle=bone;ctx.strokeStyle=look.gullet;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(at-wide,lip-26);ctx.quadraticCurveTo(at-wide*.7+lean,long*.62,at+lean,long);ctx.quadraticCurveTo(at+wide*.9+lean,long*.55,at+wide,lip-26);ctx.closePath();ctx.stroke();ctx.fill();
          ctx.globalAlpha=.5;ctx.strokeStyle=look.bone[look.bone.length-1];ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(at-wide*.5,lip);ctx.quadraticCurveTo(at-wide*.4+lean,long*.55,at+lean-2,long*.92);ctx.stroke();ctx.globalAlpha=1
        }
        const gum=ctx.createLinearGradient(0,0,0,lip+16);gum.addColorStop(0,look.gum[0]);gum.addColorStop(1,look.gum[1]);ctx.fillStyle=gum;ctx.strokeStyle=look.gum[2];ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x-span-30,-6);
        for(let i=0;i<=20;i++){const u=i/20;ctx.lineTo(x-span-30+u*(span*2+60),(lip+6*Math.sin(i*1.9))*Math.pow(Math.sin(u*Math.PI),.45))}
        ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
      }
      ctx.restore()
    }
    // One slow flash behind the towers, then a long dark. Never a strobe.
    function paintStorm(view,storm){
      if(view.calm)return;
      const n=Math.floor(view.t/storm.every),age=view.t-n*storm.every-hash(n,1)*storm.every*.4;if(age<0||age>1)return;
      const {ctx}=view,power=age<.09?age/.09:Math.pow(1-(age-.09)/.91,2),x=120+hash(n,2)*(W-240);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(view.clear?.08:.2)*power;ctx.fillStyle=storm.color;ctx.fillRect(0,0,W,H);
      if(age<.42&&!view.clear){
        ctx.lineJoin='round';ctx.strokeStyle='#e4f4ff';
        for(const [wide,alpha] of [[7,.16],[2,.75]]){
          ctx.lineWidth=wide;ctx.globalAlpha=alpha*power;ctx.beginPath();let at=x;
          for(let i=0;i<=11;i++){ctx.lineTo(at,i*30-8);at+=(hash(n*13+i,3)-.5)*46}ctx.stroke()
        }
      }
      ctx.restore()
    }
    // Rain in three depths. It leans back with the speed of the ship.
    function paintRain(view,rain){
      const {ctx}=view,count=Math.round(rain.count*(view.clear?.4:1));ctx.save();ctx.strokeStyle=rain.color;ctx.lineCap='butt';
      for(let depth=0;depth<3;depth++){
        const long=15+depth*13,fall=520+depth*250,lean=rain.lean*(.7+depth*.3);ctx.globalAlpha=.16+depth*.09;ctx.lineWidth=.8+depth*.35;ctx.beginPath();
        for(let i=depth;i<count;i+=3){
          const run=H+120,y=((hash(i,1)*run+(view.calm?0:view.t*fall))%run)-60,wide=W+260,x=((hash(i,2)*wide-(view.calm?0:view.scroll*(.5+depth*.35))-y*lean)%wide+wide)%wide-60;
          ctx.moveTo(x,y);ctx.lineTo(x-long*lean,y+long)
        }
        ctx.stroke()
      }
      ctx.restore()
    }
    // Dust in clear morning air: pale, still and far too small to be a shot.
    function paintMotes(view,motes){
      const {ctx}=view;ctx.save();ctx.fillStyle=motes.color;
      for(let i=0;i<motes.count;i++){
        const wide=W+80,x=((hash(i,1)*wide-(view.calm?0:view.scroll*(.2+hash(i,3)*.5)))%wide+wide)%wide-40,y=hash(i,2)*H+(view.calm?0:14*Math.sin(view.t*(.3+hash(i,4)*.4)+i)),r=.8+hash(i,5)*1.1;
        ctx.globalAlpha=(.16+.3*hash(i,6))*(view.calm?.7:.6+.4*Math.sin(view.t*.8+i*1.7));ctx.fillRect(x,y,r,r)
      }
      ctx.restore()
    }
    function far(view){follow(view);regions(view,zone=>paintFar(view,zone))}
    // An anchored strip starts at its own left edge, so its landmark arrives on time.
    function stripAt(view,strip){return view.calm?0:-(((strip.anchored&&current?view.scroll-entered:view.scroll)*strip.speed)%STRIP)}
    function paintStrip(view,strip,swell=0){
      if(!strip.ready&&!strip.plate)return;
      const {ctx}=view;ctx.save();ctx.globalAlpha=strip.alpha;ctx.imageSmoothingEnabled=true;
      const y=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5)*strip.lift;
      for(let x=stripAt(view,strip);x<W;x+=STRIP){
        if(!strip.sway||view.calm){ctx.drawImage(strip.plate||strip.canvas,x,y-strip.lift/2-swell,STRIP+(strip.plate?1:0),H+strip.lift+swell*2);continue}
        // Weed leans with the water: a band at a time, further toward the tips.
        const art=strip.plate||strip.canvas,rows=art.height,band=Math.max(12,Math.round(rows/Math.ceil(H/GRAIN/12))),scale=(H+strip.lift)/rows,left=Math.max(0,Math.floor((-x-60)/STRIP*art.width)),wide=Math.min(art.width-left,Math.ceil((W+120)/STRIP*art.width));if(wide<=0)continue;
        for(let r=0;r<rows;r+=band){
          const deep=Math.min(band,rows-r),up=1-r/rows,lean=strip.sway*up*Math.sin(view.t*1.1-up*2.6)+strip.sway*.3*up*Math.sin(view.t*2.3+up*5);
          ctx.drawImage(art,left,r,wide,deep,x+left/art.width*STRIP+lean,y-strip.lift/2+r*scale,wide/art.width*STRIP,deep*scale+.6)
        }
      }
      ctx.restore()
    }
    // All layers but the last sit in the middle distance.
    function middle(view){
      if(!current?.layers)return false;
      regions(view,zone=>{
        if(meridianPass(view,zone)||cinderMiddle(view,zone)||seaPass(view,zone)||vesperPass(view,zone)||orchardPass(view,zone)||hollowPass(view,zone)||relayPass(view,zone)||heliosPass(view,zone)||eventidePass(view,zone)||signalArt(zone))return;
        const {strips}=stripsOf(view.stage,zone);if(zone.rays)paintRays(view,zone.rays);if(zone.gears)paintGears(view,zone);for(let i=0;i<strips.length-1;i++){if(zone.fog&&i===strips.length-2)paintFog(view,zone.fog);paintStrip(view,strips[i])}reliefPass(view,zone)});
      // Lower the scenery contrast behind the ship and ordnance only.
      if(!view.story&&fieldZones.has(current.id)){
        const c=view.ctx;c.save();
        const shade=c.createLinearGradient(0,0,0,H);
        shade.addColorStop(0,'#03071608');shade.addColorStop(.24,'#030716b0');
        shade.addColorStop(.76,'#030716b0');shade.addColorStop(1,'#03071608');
        c.globalAlpha=view.clear?.69:view.fight?.53:.38;c.fillStyle=shade;c.fillRect(0,0,W,H);c.restore()
      }
      // Clear combat never draws the foreground, so there the join is hidden from behind the fight.
      if(view.clear)paintJoin(view);
      return true
    }
    // Daylight that still reaches down through the water.
    function paintRays(view,rays){
      const {ctx}=view,sprite=shaft(rays.color);if(!sprite)return;
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.imageSmoothingEnabled=true;
      for(let i=0;i<rays.count;i++){
        const wide=170+hash(i,2)*210,run=W+500,x=((hash(i,1)*run-(view.calm?0:view.scroll*.1))%run+run)%run-190,wave=view.calm?.6:.55+.45*Math.sin(view.t*(.35+hash(i,3)*.4)+i*2.1);
        ctx.save();ctx.globalAlpha=(view.clear?.4:1)*rays.power*wave;ctx.translate(x+120,-60);ctx.rotate(.36);ctx.drawImage(sprite,-wide/2,0,wide,H*(1.05+hash(i,4)*.4));ctx.restore()
      }
      ctx.restore()
    }
    // Strings of bubbles from the floor. Outlines only, so nobody mistakes one for a shot.
    function paintBubbles(view,bubbles){
      if(view.calm)return;
      const {ctx}=view;ctx.save();ctx.strokeStyle=bubbles.color;ctx.lineWidth=1.1;
      for(let i=0;i<bubbles.count;i++){
        const string=i%6,u=(view.t*(.1+hash(string,3)*.05)+i*.137)%1,x=((hash(string,1)*1240-view.scroll*.7)%1240+1240)%1240-140+7*Math.sin(u*19+i),r=1.3+3.2*u*(.5+hash(i,4)*.5);
        ctx.globalAlpha=.42*Math.sin(u*Math.PI);ctx.beginPath();ctx.arc(x,H+10-u*(H+30),r,0,Math.PI*2);ctx.stroke()
      }
      ctx.restore()
    }
    // Molten glass along the floor. It is drawn live because it has to move.
    function paintMelt(view,melt,art){
      const {ctx}=view,time=view.calm?0:view.t,travel=view.calm?0:view.scroll*.94,level=x=>melt.y+5*Math.sin((x+travel)*.017+time*.9)+3*Math.sin((x+travel)*.043-time*1.6);
      const shine=ctx.createLinearGradient(0,melt.y-120,0,melt.y);shine.addColorStop(0,melt.colors[1]+'00');shine.addColorStop(1,melt.colors[1]+'70');
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=shine;ctx.fillRect(0,melt.y-120,W,126);ctx.restore();
      const body=ctx.createLinearGradient(0,melt.y-8,0,H);body.addColorStop(0,melt.colors[2]);body.addColorStop(.25,melt.colors[1]);body.addColorStop(1,melt.colors[0]);
      const crest=()=>{ctx.beginPath();for(let x=-12;x<=W+12;x+=12)ctx.lineTo(x,level(x))};
      ctx.fillStyle=body;crest();ctx.lineTo(W+12,H+4);ctx.lineTo(-12,H+4);ctx.closePath();ctx.fill();
      // The advancing lava edge owns the original outline and timing. The
      // moving, illuminated surface texture is scenery only, clipped within it.
      if(art){ctx.save();ctx.clip();ctx.globalAlpha=.56;ctx.imageSmoothingEnabled=true;
        const step=480,offset=-((travel*.33)%step+step)%step;
        for(let x=offset;x<W;x+=step)ctx.drawImage(art,112,164,416,312,x,melt.y-20,step,Math.max(86,H-melt.y+35));
        ctx.restore()
      }
      ctx.lineJoin='round';ctx.strokeStyle=melt.colors[3];ctx.lineWidth=2.6;crest();ctx.stroke();
      ctx.globalAlpha=.6;ctx.fillStyle=melt.colors[0];
      for(let i=0;i<9;i++){const x=((hash(i,5)*1100-travel)%1100+1100)%1100-70;ctx.beginPath();ctx.ellipse(x,melt.y+15+hash(i,6)*16,24+hash(i,7)*34,2.6+hash(i,8)*2.4,0,0,Math.PI*2);ctx.fill()}
      ctx.globalAlpha=1;ctx.fillStyle=melt.colors[3];
      for(let i=0;i<7;i++){
        const x=((hash(i,1)*1080-travel)%1080+1080)%1080-60,u=((time*.55+hash(i,2))%1),r=2+5*u;
        if(view.calm||u>.93)continue;ctx.beginPath();ctx.arc(x,level(x)-r*.3,r,Math.PI,0);ctx.fill()
      }
    }
    function near(view){
      if(!current?.layers)return false;
      regions(view,zone=>{
        if(reefEdge(view,zone)||vesperLedge(view,zone)||orchardLedge(view,zone)||hollowLedge(view,zone)||relayFront(view,zone)||heliosFront(view,zone)||eventideFront(view,zone)||signalFront(view,zone))return;
        if(zone.id==='feeding'&&meridian?.briar){brambles(view);return}
        if(zone.melt)paintMelt(view,zone.melt,stripsOf(view.stage,zone).meltArt);const {strips}=stripsOf(view.stage,zone);if(strips.length)paintStrip(view,strips[strips.length-1],zone.swell&&!view.calm?zone.swell*(1-pulseOf(zone,view)):0);if(zone.bubbles)paintBubbles(view,zone.bubbles);if(zone.motes)paintMotes(view,zone.motes);if(zone.rain)paintRain(view,zone.rain)});
      paintJoin(view);
      return true
    }
    // Whatever hides the join between two places while the next one slides in.
    function grade(view){
      if(!current)return false;
      const {ctx}=view;
      regions(view,zone=>{
        const kit=stripsOf(view.stage,zone),look=PLACE_LIGHT[zone.id]||STORY_LIGHT[view.stage.story];if(!look)return;
        if(!kit.grade){
          const w=480,h=270,canvas=canvasOf(w,h),c=canvas.getContext('2d'),edge=c.createLinearGradient(0,0,0,h);
          edge.addColorStop(0,look[0]+'14');edge.addColorStop(.18,look[1]+'11');edge.addColorStop(.5,look[1]+'36');edge.addColorStop(.82,look[1]+'14');edge.addColorStop(1,look[1]+'50');
          c.fillStyle=edge;c.fillRect(0,0,w,h);
          const vignette=c.createRadialGradient(w*.49,h*.48,h*.42,w*.49,h*.48,w*.56);
          vignette.addColorStop(0,'#01051100');vignette.addColorStop(.7,'#01051108');vignette.addColorStop(1,'#01051153');c.fillStyle=vignette;c.fillRect(0,0,w,h);kit.grade=canvas
        }
        ctx.save();ctx.globalAlpha=view.story?.55:view.fight?.85:1;ctx.imageSmoothingEnabled=true;ctx.drawImage(kit.grade,0,0,W,H);ctx.restore()
      });
      return true
    }
    function paintJoin(view){
      if(!previous)return;
      if(signal?.mechanism&&signalArt(current)){signalJoin(view,seam(view));return}
      if(eventide?.orrery&&eventide.relics&&eventideArt(current)){eventideJoin(view,seam(view));return}
      if(helios?.panels&&heliosArt(current)){heliosJoin(view,seam(view));return}
      if(relayKit?.array&&relayKit.hardware&&relayArt(current)){relayJoin(view,seam(view));return}
      if(hollow?.jaws&&hollow.relics&&hollowArt(current)){hollowJoin(view,seam(view));return}
      if(current.mouth){paintMouth(view,current.mouth,seam(view));return}
      if(meridian?.rib&&hasMeridian(current)){threshold(view,seam(view));return}
      if(cinder?.foundry&&cinderSky(current)){cinderJoin(view,seam(view));return}
      if(sea?.pressure&&sea.reef&&seaPlate(current)){seaJoin(view,seam(view));return}
      if(vesper?.hazards&&vesper.relics&&vesperArt(current)){crystalThreshold(view,seam(view));return}
      if(orchard?.bloom&&orchardArt(current)){orchardJoin(view,seam(view));return}
      const curtain=stripsOf(view.stage,current).curtain;
      if(curtain?.ready){const {ctx}=view;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(curtain.canvas,seam(view)-165,0,330,H);ctx.restore()}
    }
    const y0=(g,lift)=>g.y+lift;
    function dot(color){
      let sprite=dots.get(color);if(sprite)return sprite;
      const [r,g,b]=rgb(color);
      sprite=raster(48,48,data=>{for(let y=0;y<48;y++)for(let x=0;x<48;x++){const d=Math.hypot(x-23.5,y-23.5)/24,at=(y*48+x)*4,core=smooth(1-d*3.4);data[at]=r+(255-r)*core;data[at+1]=g+(255-g)*core;data[at+2]=b+(255-b)*core;data[at+3]=255*Math.min(1,core+.55*Math.pow(Math.max(0,1-d),2.2))}});
      if(sprite)dots.set(color,sprite);return sprite
    }
    // Light falling from a ceiling lamp, soft at the sides and spent before the floor.
    function shaft(color){
      const key='shaft'+color;let sprite=dots.get(key);if(sprite)return sprite;
      const [r,g,b]=rgb(color);
      sprite=raster(96,128,(data,w,h)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=y/h,half=7+u*39,side=Math.abs(x-w/2+.5)/half,v=smooth(1.05-side)*Math.pow(1-u,1.25)*Math.min(1,.35+y/14),core=smooth(1-Math.hypot((x-w/2+.5)/13,(y-2)/5)),at=(y*w+x)*4;data[at]=r+(255-r)*core;data[at+1]=g+(255-g)*core;data[at+2]=b+(255-b)*core;data[at+3]=255*Math.min(1,v*.62+core)}});
      if(sprite)dots.set(key,sprite);return sprite
    }
    // Lights that survive the dark: glow-worms, crystal hearts, embers.
    function paintGlows(view,lamps=null){
      if(vesper)regions(view,zone=>vesperGlow(view,zone));
      if(sea)regions(view,zone=>beaconGlow(view,zone));
      if(meridian?.ward&&meridian.fracture&&(current?.id==='carrier'||previous?.id==='carrier'))
        regions(view,zone=>{if(zone.id==='carrier')wardPass(view,zone,true)});
      const {ctx}=view,x0=seam(view);ctx.save();ctx.globalCompositeOperation='lighter';
      for(const zone of [previous,current]){
        if(!zone)continue;
        const beat=pulseOf(zone,view);
        if(seaPlate(zone)||vesperArt(zone)||orchardArt(zone)||hollowArt(zone)||relayArt(zone)||heliosArt(zone)||eventideArt(zone)||signalArt(zone))continue;
        const layers=stripsOf(view.stage,zone).strips;
        for(const strip of layers){
          if(cinderSky(zone)&&cinder.foundry&&cinder['rolling-stock']&&strip!==layers[layers.length-1])continue;
          if(zone.id==='feeding'&&meridian?.briar&&strip===layers[1])continue;
          if(strip===layers[0]&&hasMeridian(zone)&&(zone.id==='carrier'||meridian.wrecks))continue;
          const base=stripAt(view,strip),lift=view.calm?0:-clamp((view.heroY-H/2)/H,-.5,.5)*strip.lift;
          if(strip.ready||strip.plate)for(const beam of strip.beams){
            let x=beam.x+base;if(x<-150)x+=STRIP;if(x>W+150||previous&&(zone===current?x<x0:x>x0))continue;
            const sprite=shaft(beam.color);if(!sprite)continue;
            ctx.globalAlpha=(view.clear?.5:.92)*(view.calm?.7:.12+1.1*failing(view.t+beam.phase));ctx.drawImage(sprite,x-beam.w/2,beam.y+lift,beam.w,beam.h)
          }
          const lamp=strip.beacon;
          if(lamp&&(strip.ready||strip.plate)){
            // The one thing down here that still has power.
            let x=lamp.x*STRIP+base;if(x<-240)x+=STRIP;const sprite=dot(lamp.color);
            if(sprite&&x<W+240&&!(previous&&(zone===current?x<x0:x>x0))){
              const u=view.calm?.15:view.t%lamp.every/lamp.every,flash=view.calm?.7:Math.pow(1-Math.min(1,u*2.1),2),r=22+58*flash,y=lamp.y+lift;
              ctx.globalAlpha=.3+.7*flash;ctx.drawImage(sprite,x-r,y-r,r*2,r*2);
              if(!view.calm&&u<.6){ctx.globalAlpha=.34*(1-u/.6);ctx.strokeStyle=lamp.color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,20+u*560,0,Math.PI*2);ctx.stroke()}
            }
          }
          if(strip.signal&&(strip.ready||strip.plate))strip.glows.forEach((g,i)=>{
            // A dish that is running sends one clean line straight up.
            let x=g.x+base;if(x<-60)x+=STRIP;const on=signalOn(view,i,strip.glows.length);if(on<.02||x>W+60||previous&&(zone===current?x<x0:x>x0))return;
            const beam=shaft(strip.signal),spark=dot(strip.signal),y=g.y+lift;if(!beam||!spark)return;
            ctx.save();ctx.translate(x,y);ctx.scale(1,-1);ctx.globalAlpha=(view.clear?.3:.62)*on;ctx.drawImage(beam,-g.r*7,0,g.r*14,y+70);ctx.restore();
            const r=g.r*9*on;ctx.globalAlpha=.9*on;ctx.drawImage(spark,x-r,y-r,r*2,r*2)
          });
          else for(const g of strip.glows){
            let x=g.x+base;if(x<-30)x+=STRIP;if(x>W+30||previous&&(zone===current?x<x0:x>x0))continue;
            const sprite=dot(g.color);if(!sprite)continue;
            let pulse=view.calm?.8:zone.heart?view.alarm>=0&&view.alarm<HUSH?.16:.74:.62+.38*Math.sin(view.t*1.3+g.phase);
            if(g.glint){const seen=lit(lamps,x,y0(g,lift));if(seen<.12)continue;pulse=seen*(view.calm?.7:.35+.9*Math.pow(.5+.5*Math.sin(x*.09+g.phase*5),3))}
            const r=g.r*(6+beat*7)*(strip.alpha<1?.75:1),y=g.y+lift;
            if(g.thread){ctx.globalAlpha=.16*pulse;ctx.fillStyle=g.color;ctx.fillRect(x-.4,y-g.thread,.8,g.thread)}
            ctx.globalAlpha=clamp((.5+beat*.6)*pulse,0,1);ctx.drawImage(sprite,x-r,y-r,r*2,r*2)
          }
        }
      }
      ctx.restore()
    }
    // Three quick beats, then a rest. Mara's knock, carried by the place itself.
    function knock(t,every){
      const at=t%every;let sum=0;
      for(let i=0;i<3;i++){const u=at-i*.34;if(u>=0&&u<.5)sum=Math.max(sum,Math.pow(1-u/.5,2))}
      return sum
    }
    // Something large asleep inside the walls: a slow breath in, a longer one out.
    function breath(t,every){const u=t%every/every;return u<.42?smooth(u/.42):1-smooth((u-.42)/.5)}
    // Two soft beats and a rest: a heart, and every pod keeps the same one.
    function heart(t,every){const u=t%every,beat=(at,long)=>u>=at&&u<at+long?Math.pow(1-(u-at)/long,2):0;return Math.max(beat(0,.62),.68*beat(.32,.7))}
    // When it notices somebody, the heart misses its beats. Then it runs.
    const HUSH=1.9;
    // Failing deck lights: mostly on, with slow sags. Never a strobe.
    function failing(t){const a=.5+.5*Math.sin(t*.83),b=.5+.5*Math.sin(t*2.1+1.3),dip=smooth((a*b-.42)/.3);return .7-dip*.66}
    function pulseOf(zone,view){return zone.failing?view.calm?.4:failing(view.t)*.5:view.calm?0:zone.heart?view.alarm>=0?view.alarm<HUSH?0:heart(view.t,zone.heart*.55):heart(view.t,zone.heart):zone.knock?knock(view.t,zone.knock):zone.breath?breath(view.t,zone.breath):0}
    // `lights` are {x,y,r,power}. `lamps` is null while the headlights are off.
    function light(view,{lights,lamps,flash=0}){
      const out=(view.out||0)*.93,worst=Math.max(current?.dark||0,previous?.dark||0,out);
      const extra=beam=>{if(view.story&&story)story.glow({...view,edge:seam(view)},{lit:(x,y)=>Math.max(1-darkness(view,x),lit(beam,x,y))})};
      if(view.story&&story)story.lights(view,(x,y,r,power)=>lights.push({x,y,r,power}));
      if(worst<=0||!tools()){if(current?.layers)paintGlows(view);extra(null);return false}
      const {ctx}=view,b=shadeBrush,k=LW/W,beat=pulseOf(current,view)*.62,ease=clamp((view.clear?.68:1)*(1-flash*.75)*(1-beat),0,1);
      b.globalCompositeOperation='source-over';b.globalAlpha=1;b.clearRect(0,0,LW,LH);
      const night=zone=>zone?.night||'#02040b',tint=night(current.dark||!previous||out?current:previous);
      if(previous){
        const wash=b.createLinearGradient(0,0,LW,0),edge=seam(view),code=(v,x)=>night(out?current:x<edge&&previous.dark||!current.dark?previous:current)+Math.round(clamp(v*ease,0,1)*255).toString(16).padStart(2,'0');
        for(let i=0;i<=12;i++)wash.addColorStop(i/12,code(darkness(view,i/12*W),i/12*W));
        b.fillStyle=wash;b.fillRect(0,0,LW,LH)
      }else{b.globalAlpha=Math.max(current.dark||0,out)*ease;b.fillStyle=tint;b.fillRect(0,0,LW,LH)}
      b.globalCompositeOperation='destination-out';
      for(const l of lights){const r=l.r*k;b.globalAlpha=clamp(l.power,0,1);b.drawImage(ball,l.x*k-r,l.y*k-r,r*2,r*2)}
      if(lamps){
        b.globalAlpha=lamps.power;b.save();b.translate(lamps.x*k,lamps.y*k);b.rotate(lamps.angle);
        // Keep the source at the local origin. Some canvas backends clip
        // negative destination offsets in destination-out mode.
        b.translate(0,-LAMP_HALF*k);b.drawImage(cone,0,0,LAMP_REACH*k,LAMP_HALF*2*k);b.restore()
      }
      // Reveal the painted pearl from within without blowing out its facets.
      if(vesper?.geode&&current.id==='geode'){
        const {x,y,w,h}=vaultFrame(view,current),p=view.calm?.42:breath(view.t,current.breath);
        b.save();
        if(previous){const edge=clamp(seam(view)*k,0,LW);b.beginPath();b.rect(edge,0,LW-edge,LH);b.clip()}
        b.globalAlpha=.3+.64*p;b.drawImage(ball,(x+w*.5-245)*k,(y+h*.835-160)*k,490*k,320*k);
        b.restore()
      }
      // Keep a rim of ambient light above and below the dark cave.
      if(vesper?.lightless&&(current.id==='lightless'||previous?.id==='lightless')){
        b.save();
        if(previous){
          const edge=clamp(seam(view)*k,0,LW),entering=current.id==='lightless';
          b.beginPath();b.rect(entering?edge:0,0,entering?LW-edge:edge,LH);b.clip()
        }
        b.globalAlpha=.73;
        for(const y of [0,LH])b.drawImage(ball,-.51*LW,y-.45*LH,2.02*LW,.9*LH);
        b.restore()
      }
      // Cool ambient light on the distant walls only. This mask never
      // changes the gameplay darkness sampled by the headlights.
      const entering=current.id==='drop',trench=entering?current:previous?.id==='drop'?previous:null;
      const sounder=trench&&seaPlate(trench)?seaFrame(view,trench):null;
      if(sounder){
        b.save();
        if(previous){
          const edge=clamp(seam(view)*k,0,LW);
          b.beginPath();b.rect(entering?edge:0,0,entering?LW-edge:edge,LH);b.clip()
        }
        b.globalAlpha=.72;
        for(const y of [-32,H+20])b.drawImage(ball,-.25*LW,y*k-.58*LH,1.5*LW,1.16*LH);
        b.globalAlpha=.85;b.drawImage(ball,(sounder.bx-200)*k,(sounder.by-202)*k,400*k,500*k);b.restore()
      }
      const sx=sounder?sounder.bx:W+330,sy=sounder?sounder.by:H*.62;
      // A far beacon calls. Each call shows the walls for a moment as it goes by.
      const ping=!view.calm&&!previous&&current.ping,call=ping?view.t%ping.every/1.7:2,radius=sounder?call*1040:260+call*1220;
      if(call<1)for(const [wide,power] of [[260,.1],[200,.13],[140,.17],[84,.2],[38,.2]]){b.globalAlpha=power*(1-call*.55);b.strokeStyle='#fff';b.lineWidth=wide*k;b.beginPath();b.arc(sx*k,sy*k,radius*k,0,Math.PI*2);b.stroke()}
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(shade,0,0,W,H);ctx.restore();
      if(call<1){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(view.clear?.16:.34)*(1-call);ctx.strokeStyle=ping.color;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(sx,sy,radius,0,Math.PI*2);ctx.stroke();ctx.restore()}
      paintGlows(view,lamps);if(out>.05){if(current.watchers)paintEyes(view,current);if(current.lantern)paintLantern(view,current,true)}
      extra(lamps);if(lamps)paintLamps(view,lamps);
      return true
    }
    function paintLamps(view,lamps){
      const {ctx}=view,here=darkness(view,lamps.x+120);if(here<.05)return;
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(lamps.x,lamps.y);ctx.rotate(lamps.angle);
      ctx.globalAlpha=(view.clear?.05:.11)*lamps.power*here;ctx.save();ctx.translate(0,-LAMP_HALF);ctx.drawImage(glass,0,0,LAMP_REACH,LAMP_HALF*2);ctx.restore();
      if(!view.clear){
        // Dust hangs in the place, not on the beam, so it streams past the ship.
        ctx.fillStyle='#dff4ff';
        for(let i=0;i<54;i++){
          const depth=.55+hash(i,3)*.9,x=((hash(i,1)*760-(view.calm?0:view.scroll*depth))%760+760)%760,y=(hash(i,2)-.5)*520+(view.calm?0:Math.sin(view.t*.7+i)*7);
          const v=lamp(x,y);if(v<.05)continue;
          ctx.globalAlpha=v*.62*here*lamps.power*(.4+.6*hash(i,4));const s=.7+depth*.9;ctx.fillRect(x,y,s*(view.calm?1:1.8),s)
        }
      }
      ctx.restore()
    }
    const lit=(lamps,x,y)=>{
      if(!lamps)return 0;
      const dx=x-lamps.x,dy=y-lamps.y,c=Math.cos(-lamps.angle),s=Math.sin(-lamps.angle);
      return clamp(lamp(dx*c-dy*s,dx*s+dy*c)*1.12,0,1)*lamps.power
    };
    // One rock tooth for hazards, tip upward, in the place's own stone.
    function pillar(stage,zone){
      if(!zone?.layers)return null;
      const kit=stripsOf(stage,zone);if(kit.pillar!==undefined)return kit.pillar;
      const layer=zone.layers[zone.layers.length-1],ramp=layer.colors.map(rgb),texture=(textures[layer.texture]||textures.rock)(53),w=72,h=300;
      const shape=black=>raster(w,h,data=>{
        for(let y=0;y<h;y++){
          const half=19+Math.min(14,y*.16)+(hash(Math.floor(y/5),9)-.5)*3+2*Math.sin(y*.09);
          for(let x=0;x<w;x++){
            const dx=x-w/2;if(Math.abs(dx)>half)continue;
            const v=texture(x*1.5+300,y*1.5)+clamp(1-(dx+half)/7,0,1)*.34-clamp((dx+half)/(half*2),0,1)*.26,step=clamp(v,0,.999)*(ramp.length-1),low=Math.floor(step),c=black?[3,6,12]:ramp[Math.min(ramp.length-1,low+(step-low>.5?1:0))],at=(y*w+x)*4;
            data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
          }
        }
      });
      try{const stone=shape(false),shadow=shape(true);kit.pillar=stone&&shadow?{stone,shadow}:null}catch{kit.pillar=null}
      return kit.pillar
    }
    // Loose stones for rockfalls: lit from the upper left, rimmed so they read in the dark.
    function boulder(stage,zone,index=0){
      if(!zone?.layers)return null;
      const kit=stripsOf(stage,zone);kit.stones=kit.stones||[];if(kit.stones[index]!==undefined)return kit.stones[index];
      const layer=zone.layers[zone.layers.length-1],ramp=layer.colors.map(rgb),texture=textures.rock(71+index),size=36;
      try{
        kit.stones[index]=raster(size,size,data=>{
          for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            const dx=x-size/2+.5,dy=y-size/2+.5,a=Math.atan2(dy,dx),edge=14.2+1.7*Math.sin(a*3+index*2)+1.3*Math.sin(a*5+index)+.8*Math.sin(a*9),d=Math.hypot(dx,dy);
            if(d>edge)continue;
            const at=(y*size+x)*4,rim=d>edge-1.5,v=texture(x*2.1+index*90,y*2.1)-.02*(dx+dy)+.12,step=clamp(v,0,.999)*(ramp.length-1),low=Math.floor(step),c=rim?[255,206,150]:ramp[Math.min(ramp.length-1,low+(step-low>.5?1:0))];
            data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255
          }
        })
      }catch{kit.stones[index]=null}
      return kit.stones[index]
    }
    const machine=(stage,zone)=>zone?.machine?stripsOf(stage,zone).machine||null:null;
    const pulse=view=>current?pulseOf(current,view):0;
    // The person inside, for pods that hang in the flight lane. Drawn once, crisp at any size.
    let someone;
    function asleep(){
      if(someone!==undefined)return someone;
      try{someone=raster(76,136,(data,w,h)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const who=sleeper((x-w/2)/2.1,(y-h/2)/2.1);if(who<0)continue;const at=(y*w+x)*4,c=[[42,24,34],[70,104,128],[124,166,182],[255,222,184]][who];data[at]=c[0];data[at+1]=c[1];data[at+2]=c[2];data[at+3]=255}})}catch{someone=null}
      return someone
    }
    return{prepare,work:workArt,salvage,crusher,ladle,seaDebris,seaDoor,caveTooth,vesperFall,vesperSpear,prismLine,cableBloom,millLeg,millCarriage,millBlade,seedCase,orbitalWreck,bite,clawScales,engineEgg,antibody,senseSpine,acidLight,receiver,arrayMast,relayGate,relayIce,relayBeacon,wavelets,solarFoil,solarShield,solarWeight,crackedMoon,clockWheel,watchGlass,looseWreck,signalArc,boulder,machine,pulse,asleep,far,middle,near,grade,light,darkness,lit,pillar,get moving(){return !!previous}}
  }
  root.StarfighterBiomes={create}
})(window);
