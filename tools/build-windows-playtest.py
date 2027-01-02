"""Freeze the shipping browser game into one Windows executable; no dev tools or saves."""
from pathlib import Path
import hashlib,json,re,subprocess,zipfile,sys
from spotify_strip import strip as strip_spotify
r=Path(__file__).resolve().parent.parent
version=next((arg.split('=',1)[1] for arg in sys.argv if arg.startswith('--version=')),'v'+re.search(r'game.js\?v=(\d+)',(r/'index.html').read_text(encoding='utf-8'))[1])
if not re.fullmatch(r'v[0-9]+',version):raise SystemExit('Use a numeric version such as v159.')
release=r/'releases'/version;release.mkdir(parents=True,exist_ok=True)
exe=release/f'Starfighter-Playtest-{version}.exe'
if exe.exists():raise SystemExit('Frozen executable already exists; choose a new build rather than overwriting it.')
work=r/'artifacts'/f'windows-{version}-build';work.mkdir(parents=True,exist_ok=True)
# Spotify is optional and off the default build: Spotify's Developer Policy restricts games and commercial use (see SPOTIFY.md).
with_spotify='--with-spotify' in sys.argv
entry=['index.html','style.css','field-guide.js','field-guide.css','garage-build.css','core-exposure.js','beam-weapon.js','gun-parts.js','pod-parts.js','hull-parts.js','garage-parts.js','levels.js','biomes.js','kite-station.js','tether-line.js','long-vigil.js','silent-embassy.js','exodus-lane.js','systems.js','destruction.js','training.js','onboarding.js','input-bindings.js','gamepad.js','controls-ui.js','controls-ui.css','touch-controls.js','touch-controls.css','run-progression.js','run-rewards-ui.js','run-rewards-ui.css','encounter-tactics.js','stage-rhythm.js','combat-loss.js','flight-recorder.js','ui-text.js','ui-text.css','sfx-samples.js','diagnostics.js','studio-intro.js','game.js','flight-school.html','flight-school-boot.js']
entry.extend(['exodus-bestias.js','storyboards.html','ship-skins.css'])
if with_spotify:entry+=['spotify.js','spotify-callback.html']
files={p:(r/p).read_bytes() for p in entry}
for folder in ['assets','music']:
 for p in sorted((r/folder).rglob('*')):
  if p.is_file() and p.suffix.lower() in (['.mp3','.wav','.ogg'] if folder=='music' else ['.png','.jpg','.jpeg','.webp','.json','.js','.css','.ttf','.woff2','.mp3','.wav','.ogg','.txt','.svg']):
   if p.name=='google-fonts-source.css':continue
   if folder=='music' and p.suffix.lower()=='.wav':continue
   files[p.relative_to(r).as_posix()]=p.read_bytes()
sample_paths=re.findall(r"""['"](assets/audio/sfx/[^'"]+)['"]""",files['sfx-samples.js'].decode('utf-8'))
missing=sorted(set(sample_paths)-files.keys())
if not sample_paths or missing:raise SystemExit(f'Could not package the sound bank. Missing samples: {missing}')
for name in ['index.html','flight-school.html']:
 text=files[name].decode('utf-8').replace('SIGNAL ONLINE',f'PLAYTEST {version}')
 if not with_spotify:
  text,removed=strip_spotify(text);assert removed==2,'Spotify markers are missing from '+name
 if name=='index.html':
  # The web report helper switches the diagnostics log on by itself. In the EXE the log stays off until the player ticks it.
  text,removed=re.subn(r'\s*<script src="tablet-report-web\.js[^"]*"></script>','',text);assert removed==1,'The web report script tag moved.'
  lifecycle="""<script>(()=>{const key=new URLSearchParams(location.search).get('hostKey');if(!key)return;const root='/__playtest/'+encodeURIComponent(key)+'/';const ping=()=>fetch(root+'ping',{method:'POST',cache:'no-store'}).catch(()=>{});ping();setInterval(ping,2000);addEventListener('pagehide',()=>navigator.sendBeacon(root+'close',''));})();</script>"""
  text=text.replace('</head>',lifecycle+'</head>',1)
 files[name]=text.encode('utf-8')
for name in ['index.html','flight-school.html','storyboards.html']:
 linked={m for m in re.findall(r'<(?:script|link|img)[^>]*(?:src|href)="([^"?#:]+)',files[name].decode('utf-8'))}
 assert not linked-files.keys(),f'{name} needs files that are not packaged: {sorted(linked-files.keys())}'
hashes={name:hashlib.sha256(data).hexdigest() for name,data in sorted(files.items())}
files['content-manifest.json']=json.dumps(hashes,indent=2).encode('utf-8')
payload=work/'content.zip'
if '--relink' in sys.argv:
 with zipfile.ZipFile(payload) as z:assert json.loads(z.read('content-manifest.json'))==hashes,'Payload differs; rebuild fully.'
else:
 with zipfile.ZipFile(payload,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for name,data in sorted(files.items()):z.writestr(name,data)
launcher=work/'PlaytestLauncher.cs'
launcher.write_text((r/'tools/PlaytestLauncher.cs').read_text(encoding='utf-8').replace('v157',version),encoding='utf-8')
csc=Path('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe')
subprocess.run([str(csc),'/nologo','/optimize+','/target:winexe','/platform:anycpu','/out:'+str(exe),'/resource:'+str(payload)+',Starfighter.Content.zip','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/reference:System.Web.Extensions.dll',str(launcher)],check=True)
digest=hashlib.sha256(exe.read_bytes()).hexdigest()
(release/'SHA256.txt').write_text(digest+'  '+exe.name+'\n',encoding='utf-8')
manifest={'build':version,'executable':exe.name,'executableSha256':digest,'executableBytes':exe.stat().st_size,'files':len(hashes),'unpackedBytes':sum(map(len,files.values())),'contentHashes':hashes,'sourceHashes':{n:hashlib.sha256((r/n).read_bytes()).hexdigest() for n in entry},'launcherSourceSha256':hashlib.sha256(launcher.read_bytes()).hexdigest(),'runtime':'Windows 10/11, .NET Framework 4.7.2+ (included on current Windows), Microsoft Edge or Google Chrome. No Python/Node or network needed.','saveLocation':'%LOCALAPPDATA%/StarfighterLastSignal/Playtest/Browser','loopback':'127.0.0.1:18765','frozen':True}
(release/'build-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
# Launch and feedback guides ship beside the EXE.
for target,template in [('READ ME FIRST.txt','READ_ME_FIRST.template.txt'),('FEEDBACK.txt','FEEDBACK.template.txt')]:
 text=(r/'docs'/'playtest'/template).read_text(encoding='utf-8').replace('@VERSION@',version)
 (release/target).write_text(text,encoding='utf-8')
print(json.dumps({'exe':str(exe),'MiB':round(exe.stat().st_size/1024**2,1),'files':len(hashes),'sha256':digest}))
