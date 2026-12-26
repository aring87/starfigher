"""Checks the tablet sharing tool on this computer only: what it hands out, to whom, and which address it opens."""
import gzip,importlib.util,json,subprocess,sys,tempfile,threading,types,urllib.error,urllib.request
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
server=share.Server(('127.0.0.1',0),Quiet);threading.Thread(target=server.serve_forever,daemon=True).start()
def ask(path,send=None,**headers):
    request=urllib.request.Request(f'http://127.0.0.1:{server.server_port}{path}',data=send,headers={k.replace('_','-'):v for k,v in headers.items()})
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
def reports():
    good=json.dumps({'kind':'starfighter-tablet-report','touch':{}}).encode();here=f'http://127.0.0.1:{server.server_port}';fine={'Origin':here,'Content_Type':'application/json'}
    with tempfile.TemporaryDirectory() as folder:
        real,share.REPORTS=share.REPORTS,Path(folder)/'reports';got=lambda:sorted(share.REPORTS.glob('**/*')) if share.REPORTS.exists() else []
        try:
            for path,body,headers,answer in [('/__tablet-report',good,{**fine,'Origin':'http://example.com'},403),('/__tablet-report',good,{'Content_Type':'application/json'},403),('/__tablet-report',good,{**fine,'Content_Type':'text/plain'},403),
                    ('/__tablet-report',b'{}',fine,400),('/__tablet-report',b'not json',fine,400),('/__tablet-report',b'[1]',fine,400),('/game.js',good,fine,404),('/../game.js',good,fine,404)]:
                assert ask(path,body,**headers)[0]==answer,(path,headers,body)
            assert not got();most,share.MOST=share.MOST,20
            try:assert ask('/__tablet-report',good,**fine)[0]==413
            finally:share.MOST=most
            assert ask('/__tablet-report',good,**fine)[0]==204 and len(got())==1 and json.loads(got()[0].read_text())['kind']=='starfighter-tablet-report'
            keep,share.KEEP=share.KEEP,1
            try:assert ask('/__tablet-report',good,**fine)[0]==507 and len(got())==1
            finally:share.KEEP=keep
            Quiet.private_link,Quiet.pretend=True,'192.168.1.20';assert ask('/__tablet-report',good,**fine)[0]==403
        finally:Quiet.private_link,Quiet.pretend=False,None;share.REPORTS=real
def playthrough():
    good=json.dumps({'kind':'starfighter-playthrough','why':'defeat'}).encode();photo=b'\xff\xd8\xff'+b'x'*40+b'\xff\xd9';here=f'http://127.0.0.1:{server.server_port}'
    text={'Origin':here,'Content_Type':'application/json'};image={**text,'Content_Type':'image/jpeg'};run='/__tablet-playthrough/20261225-160000-ab12/'
    with tempfile.TemporaryDirectory() as folder:
        real,share.REPORTS=share.REPORTS,Path(folder)/'reports';got=lambda:sorted(f.relative_to(share.REPORTS).as_posix() for f in share.REPORTS.glob('**/*') if f.is_file()) if share.REPORTS.exists() else []
        try:
            for path,body,headers,answer in [(run+'1-defeat.json',good,{**text,'Origin':'http://example.com'},403),(run+'1-defeat.json',good,image,403),(run+'1-a.jpg',photo,text,403),(run+'1-a.jpg',b'GIF89a not a photo',image,400),(run+'1-a.jpg',photo[:-2],image,400),
                    (run+'1-defeat.json',b'{"kind":"starfighter-tablet-report"}',text,400),(run+'1-a.js',good,text,404),(run+'1-..json',good,text,404),(run+'../1-a.json',good,text,404),(run+'1-a%2fb.json',good,text,404),(run+'1-a.json:x.json',good,text,404),(run+'a.json',good,text,404),
                    ('/__tablet-playthrough/../../game/1-a.json',good,text,404),('/__tablet-playthrough/20261225-160000-ab12/1-'+'a'*150+'.json',good,text,404)]:
                assert ask(path,body,**headers)[0]==answer,(path,headers,body)
            assert not got();most,share.PICTURE=share.PICTURE,20
            try:assert ask(run+'1-a.jpg',photo,**image)[0]==413
            finally:share.PICTURE=most
            assert ask(run+'1-mission-02-boss.jpg',photo,**image)[0]==204 and ask(run+'2-mission-02-defeat.json',good,**text)[0]==204
            mine='playthrough-20261225-160000-ab12/';assert got()==[mine+'00001-mission-02-boss.jpg',mine+'00002-mission-02-defeat.json'] and (share.REPORTS/got()[0]).read_bytes()==photo
            assert ask(run+'1-other.jpg',photo+b'\xff\xd9',**image)[0]==204 and len(got())==2 and (share.REPORTS/got()[0]).read_bytes()==photo,'a piece sent twice is kept once'
            for limit,value in [('PIECES',2),('FOLDER',60)]:
                before=getattr(share,limit);setattr(share,limit,value)
                try:assert ask(run+'3-a.jpg',photo,**image)[0]==507 and len(got())==2,limit
                finally:setattr(share,limit,before)
            folders,share.FOLDERS=share.FOLDERS,1
            try:assert ask(run.replace('ab12','cd34')+'1-a.jpg',photo,**image)[0]==507 and ask(run+'3-a.jpg',photo,**image)[0]==204 and len(got())==3
            finally:share.FOLDERS=folders
            assert ask('/__tablet-report',json.dumps({'kind':'starfighter-tablet-report'}).encode(),**text)[0]==204,'the plain report still has its own room'
            Quiet.private_link,Quiet.pretend=True,'192.168.1.20';assert ask(run+'9-a.jpg',photo,**image)[0]==403
        finally:Quiet.private_link,Quiet.pretend=False,None;share.REPORTS=real
def switch():
    text=(share.HELPER).read_text(encoding='utf-8');assert "tape=null" in text and 'RECORD PLAYTHROUGH' in text and 'profile.name' not in text and '.name}`' in text
    assert text.count("fetch('/__tablet-")==2 and 'http://' not in text and 'https://' not in text,'it only ever sends to the computer it came from'
def helper():
    page=ask('/')[2].decode();assert page.index('diagnostics.js')<page.index('__tablet-link.js')<page.index('src="game.js');assert ask('/__tablet-link.js')[0]==200
    info=(root/'index.html').stat();assert ask('/',If_None_Match=f'"{info.st_mtime_ns:x}-{info.st_size:x}"')[0]==200,'a tablet with the plain page gets the new one'
    assert ask('/',If_None_Match=ask('/')[1]['ETag'])[0]==304
    assert gzip.decompress(ask('/',Accept_Encoding='gzip')[2]).decode()==page;assert ask('/tools/tablet-link.js')[0]==404
    for name in ['index.html','flight-school.html','tools/build-windows-playtest.py','tools/package-playtest.py']:assert 'tablet-link' not in (root/name).read_text(encoding='utf-8'),name
def shortcut():
    text=(root/'Share-To-Tablet.cmd').read_text();assert '--private-link' in text
    source=(root/'tools/share-to-tablet.py').read_text(encoding='utf-8');assert "'0.0.0.0'" not in source and 'do_PUT' not in source and 'do_DELETE' not in source
test('only game files are handed out',files)
test('files arrive whole, small and in parts, and repeat visits cost nothing',whole)
test("the private link answers the owner's devices and nobody else",who)
test('the address comes from Tailscale itself, and nothing opens without it',link)
test('only a report from the game itself is accepted, always as a new file',reports)
test('a playthrough gets its own folder with its own limits, and nothing in it is replaced',playthrough)
test('the recording switch starts off and sends only to this computer',switch)
test('the report helper is only on the shared copy',helper)
test('the shortcut uses the private link, and nothing else can be written',shortcut)
server.shutdown();print(f'{passed} passed, {failed} failed');sys.exit(bool(failed))
