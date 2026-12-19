"""Build a private, stepped boss-motion review page (v228 presentation pass).

The page runs the production game code with its own loop switched off, so a
script can launch any encounter, step the real simulation at the game's fixed
120 Hz rate, and read back or capture exactly what the production renderer
draws. It uses temporary in-memory storage and never touches a real pilot save.

  python tools/build-boss-polish-review.py                  -> artifacts/boss-polish-review.html (current game.js)
  python tools/build-boss-polish-review.py --git-ref=HEAD   -> same, but from the committed game.js ("before")
  python tools/build-boss-polish-review.py --out=after      -> artifacts/boss-polish-review-after.html

Open it from the local preview server (for example http://localhost:8771/artifacts/boss-polish-review.html).
Scripts drive it through window.__polish (launch, step, draw, sheet, ev).
"""
from pathlib import Path
import hashlib, json, re, subprocess, sys

ROOT = Path(__file__).resolve().parent.parent
args = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ref = args.get('git-ref')
out_name = args.get('out', '')
if ref:
    source = subprocess.run(['git', 'show', f'{ref}:game.js'], cwd=ROOT, check=True, capture_output=True).stdout.decode('utf-8')
else:
    source = (ROOT / 'game.js').read_text(encoding='utf-8')
source_hash = hashlib.sha256(source.encode('utf-8')).hexdigest()
index_html = (ROOT / 'index.html').read_text(encoding='utf-8')
version = int(re.search(r'game.js\?v=(\d+)', index_html)[1])

CONTROLLER = r'''
  const polishUpdate=update;update=()=>{};loop=()=>{};
  try{soundtrack.pause();muted=true;sfx.setMuted(true);playMusic=()=>{}}catch(error){}
  const polish=window.__polish={
    version:__POLISH_VERSION__,hash:__POLISH_HASH__,
    ev:code=>eval(code),
    family:'main',frames:0,
    live(){return this.family==='mini'?miniBoss:boss},
    launch(family,index,phase=1,options={}){
      this.family=family;this.frames=0;
      if(family==='mini')startMiniBossLab(index);else if(family==='epic')startEpicBossLab(index);else startBossLab(index);
      const e=this.live();player.inv=1e9;player.hp=player.maxHp=999;
      if(options.skipIntro){e.intro=0}
      if(phase>1&&family==='main'){e.hp=e.max*.5;this.step(1/120,{noScript:true})}
      if(phase>1&&family==='epic'){this.epicPhase(phase)}
      return this.info()
    },
    epicPhase(target){
      let guard=0;while(boss&&boss.phase<target&&guard++<4000){
        const e=boss;if(!e.ritual&&!e.hidden)e.hp=Math.min(e.hp,e.max*(1-e.phase*.25));
        if(e.ritual&&e.ritual.result===null){for(const h of epicHeavies){h.dead=true;h.active=false}e.ritual.remaining=0;finishEpicRitual(e,true)}
        this.step(1/120,{noScript:true});
        if(boss&&boss.intro>0&&boss.phase===target)break
      }
    },
    script(t){player.x=140+40*Math.sin(t*.7);player.y=270+150*Math.sin(t*.9+.5)},
    step(seconds,options={}){
      const n=Math.max(1,Math.round(seconds*120));
      for(let i=0;i<n;i++){
        if(!options.noScript)this.script(this.frames/120);player.inv=1e9;player.hp=player.maxHp;
        if(!options.keepShots){enemyShots.length=0;shots.length=0}
        if(state==='playing')polishUpdate(1/120);this.frames++
      }
      return this.info()
    },
    until(test,limit=20){let s=0;while(s<limit&&!test(this.live())){this.step(1/60);s+=1/60}return this.info()},
    draw(){shake=0;draw()},
    info(){const e=this.live();if(!e)return{gone:true};const pose=enemyRenderPose(e);return{name:e.def.name,phase:e.phase,x:+e.x.toFixed(2),y:+e.y.toFixed(2),poseX:+pose.x.toFixed(2),poseY:+pose.y.toFixed(2),clock:+e.clock.toFixed(3),intro:+(e.intro||0).toFixed(3),hidden:!!e.hidden,state}},
    canvas(){return canvas},
    // Copy a square around the live boss from the game canvas into a sheet tile.
    tile(sheetCtx,col,row,size,zoom=1){
      const e=this.live();if(!e)return;const pose=enemyRenderPose(e),half=size/2/zoom,sx=Math.round(pose.x-half),sy=Math.round(pose.y-half);
      sheetCtx.imageSmoothingEnabled=true;sheetCtx.drawImage(canvas,sx,sy,half*2,half*2,col*size,row*size,size,size)
    },
  };
  document.title='PRIVATE / BOSS POLISH REVIEW';
'''.replace('__POLISH_VERSION__', str(version)).replace('__POLISH_HASH__', json.dumps(source_hash))

end = source.rfind('})();')
assert end >= 0, 'Game IIFE closure must be present'
suffix = f'-{out_name}' if out_name else ''
game_name = f'boss-polish-review{suffix}-game.js'
(ROOT / 'artifacts' / game_name).write_text(source[:end] + CONTROLLER + source[end:], encoding='utf-8')
html = index_html.replace('<head>', '<head><base href="../">', 1)
html = re.sub(r'<script src="game.js\?v=\d+"></script>', f'<script src="artifacts/{game_name}?v={version}-{source_hash[:8]}"></script>', html)
memory = '''<script>const reviewMemory=new Map([['starfighterMuted','true']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>reviewMemory.get(String(k))??null,setItem:(k,v)=>reviewMemory.set(String(k),String(v)),removeItem:k=>reviewMemory.delete(String(k)),clear:()=>reviewMemory.clear(),key:n=>Array.from(reviewMemory.keys())[n]??null,get length(){return reviewMemory.size}}});</script>'''
helpers = '<script>' + (ROOT / 'tools' / 'boss-polish-review-helpers.js').read_text(encoding='utf-8') + '</script>'
html = html.replace('<body>', '<body>' + memory, 1)
html = html.replace('</body>', helpers + '</body>', 1)
(ROOT / 'artifacts' / f'boss-polish-review{suffix}.html').write_text(html, encoding='utf-8')
print(f'Built boss polish review{suffix} from {"git " + ref if ref else "working"} game.js v{version}, SHA256 {source_hash}.')
