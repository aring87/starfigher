"""Checks the tablet sharing tool on this computer only: what it hands out, to whom, and which address it opens."""
import gzip,importlib.util,ipaddress,subprocess,sys,threading,types,urllib.error,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location('share',root/'tools/share-to-tablet.py');share=importlib.util.module_from_spec(spec);spec.loader.exec_module(share)
passed=failed=0
def test(name,fn):
    global passed,failed
    try:fn();passed+=1;print('PASS',name)
    except Exception as error:failed+=1;print('FAIL',name,repr(error))
class Quiet(share.Game):
    pretend=None
    def setup(self):
        super().setup()
        if self.pretend:self.client_address=(self.pretend,1)
    def log_message(self,*_):pass
server=share.ThreadingHTTPServer(('127.0.0.1',0),Quiet);server.daemon_threads=True;threading.Thread(target=server.serve_forever,daemon=True).start()
def ask(path,**headers):
    request=urllib.request.Request(f'http://127.0.0.1:{server.server_port}{path}',headers={k.replace('_','-'):v for k,v in headers.items()})
    try:
        with urllib.request.urlopen(request,timeout=10) as answer:return answer.status,answer.headers,answer.read()
    except urllib.error.HTTPError as error:return error.code,error.headers,b''

def files():
    for path in ['/','/index.html?nointro','/game.js?v=1','/touch-controls.css','/flight-school.html','/assets/story/theater.js']:assert ask(path)[0]==200,path
    for path in ['/.git/config','/README.md','/tools/verify-game.cjs','/releases/','/assets/','/artifacts/preview-server.log','/Start-Game.ps1','/assets/%2e%2e/tools/verify-game.cjs','/assets/..%5Ctools%5Cverify-game.cjs','/C:/Windows/win.ini']:assert ask(path)[0]==404,path
def whole():
    game=(root/'game.js').read_bytes();status,headers,body=ask('/game.js',Accept_Encoding='gzip')
    assert headers['Content-Encoding']=='gzip' and len(body)<len(game)/2 and gzip.decompress(body)==game
    assert ask('/game.js')[2]==game
    assert ask('/game.js',If_None_Match=headers['ETag'])[0]==304
    song=next((root/'music').glob('*.mp3'));status,headers,body=ask('/music/'+song.name,Range='bytes=100-199');assert status==206 and body==song.read_bytes()[100:200]
def who():
    try:
        for link,address,answer in [(True,'100.101.102.103',200),(True,'192.168.1.20',403),(True,'8.8.8.8',403),(False,'192.168.1.20',200),(False,'100.101.102.103',403),(False,'8.8.8.8',403)]:
            Quiet.private_link,Quiet.pretend=link,address;assert ask('/index.html')[0]==answer,(link,address)
    finally:Quiet.private_link,Quiet.pretend=False,None
def link():
    said=lambda out,code=0:lambda *_,**__:types.SimpleNamespace(returncode=code,stdout=out)
    assert share.link_address(said('100.101.102.103\n'))=='100.101.102.103'
    for run in [said(''),said('100.101.102.103',1),said('192.168.1.5\n'),said('not an address')]:assert share.link_address(run) is None
    def missing(*_,**__):raise FileNotFoundError
    assert share.link_address(missing) is None
def shortcut():
    text=(root/'Share-To-Tablet.cmd').read_text();assert '--private-link' in text
    source=(root/'tools/share-to-tablet.py').read_text(encoding='utf-8');assert "'0.0.0.0'" not in source and 'do_POST' not in source and 'do_PUT' not in source
test('only game files are handed out',files)
test('files arrive whole, small and in parts, and repeat visits cost nothing',whole)
test("the private link answers the owner's devices and nobody else",who)
test('the address comes from Tailscale itself, and nothing opens without it',link)
test('the shortcut uses the private link, and nothing can be written',shortcut)
server.shutdown();print(f'{passed} passed, {failed} failed');sys.exit(bool(failed))
