"""Share the game with a tablet. Game files only, and nothing in the game can be changed. Stops when the window closes.
With Tailscale signed in on this computer, only the owner's own signed-in devices can reach it, from anywhere.
Without it, only devices on the same home network can.
The tablet's pause screen gets a SEND REPORT button and a RECORD PLAYTHROUGH switch. Its reports, and the small pictures
of a recorded playthrough, are the only things this accepts. They go to artifacts/tablet-reports."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote,urlsplit
import gzip,hashlib,ipaddress,json,os,re,shutil,socket,subprocess,sys,threading,time
ROOT=Path(__file__).resolve().parent.parent
PORT=8770
LINK=ipaddress.ip_network('100.64.0.0/10')   # The addresses Tailscale gives to one person's devices.
PAGE={'.html','.js','.css'}
MEDIA={'.png','.jpg','.jpeg','.webp','.svg','.gif','.json','.js','.css','.ttf','.woff2','.mp3','.ogg','.wav','.txt'}

def allowed(url):
    """The game file behind an address, or None. Videos, notes, tools, saves and the project history stay here."""
    path=unquote(urlsplit(url).path).replace('\\','/').lstrip('/') or 'index.html'
    parts=path.split('/')
    if any(p in('','.','..') or p.startswith('.') or ':' in p for p in parts):return None
    kind=os.path.splitext(path)[1].lower()
    if not(len(parts)==1 and kind in PAGE or parts[0] in('assets','music') and kind in MEDIA):return None
    file=(ROOT/path).resolve()
    return file if ROOT in file.parents and file.is_file() else None

HELPER=ROOT/'tools/tablet-link.js';REPORTS=ROOT/'artifacts/tablet-reports'
MOST=3_000_000;KEEP=60                         # Largest report, and how many may lie there.
# A recorded playthrough: a folder of its own, with its own limits. The tablet numbers each piece, so one sent twice is kept once.
PIECE=re.compile(r'/__tablet-playthrough/(\d{8}-\d{6}-[a-z0-9]{4})/(\d{1,6})-([a-z0-9]+(?:-[a-z0-9]+)*)\.(json|jpg)')
PICTURE=400_000;PIECES=6000;FOLDER=300_000_000;FOLDERS=12;keeping=threading.Lock()
packed={}
def page(file):
    """A page or script as the tablet gets it. The front page also loads the report helper, right after the game's own log."""
    body=file.read_bytes()
    if file==ROOT/'index.html':body=re.sub(rb'(<script src="diagnostics\.js[^>]*></script>)',rb'\1\n  <script src="__tablet-link.js"></script>',body,count=1)
    return body
def small(file,tag):
    """Code and pages travel at about a quarter of their size. Pictures and sound are packed already."""
    if packed.get(file,('',))[0]!=tag:packed[file]=(tag,gzip.compress(page(file),6))
    return packed[file][1]

class Game(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1';private_link=False
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.mp3':'audio/mpeg','.webp':'image/webp','.woff2':'font/woff2'}
    def refuse(self,code):
        self.send_response(code);self.send_header('Content-Length','0');self.end_headers()
    def welcome(self):
        who=ipaddress.ip_address(self.client_address[0])
        return who.is_loopback or(who in LINK if self.private_link else who.is_private)
    def do_POST(self):
        """One tablet report, or one piece of a recorded playthrough, from the game's own page. Always a new file."""
        self.close_connection=True
        if not self.welcome():return self.refuse(403)
        piece=PIECE.fullmatch(self.path) if len(self.path)<140 else None;picture=bool(piece) and piece[4]=='jpg'
        if not piece and self.path!='/__tablet-report':return self.refuse(404)
        if self.headers.get('Origin')!='http://'+(self.headers.get('Host') or '') or self.headers.get('Content-Type')!=('image/jpeg' if picture else 'application/json'):return self.refuse(403)
        length=self.headers.get('Content-Length') or ''
        if not length.isdigit() or not 0<int(length)<=(PICTURE if picture else MOST):return self.refuse(413)
        self.connection.settimeout(90);body=self.rfile.read(int(length))
        if len(body)!=int(length):return               # The link broke halfway. The tablet sends it again.
        if picture:return self.keep(piece,body) if body[:3]==b'\xff\xd8\xff' and body[-2:]==b'\xff\xd9' else self.refuse(400)
        try:
            report=json.loads(body)
            if report['kind']!=('starfighter-playthrough' if piece else 'starfighter-tablet-report'):raise ValueError
        except(ValueError,KeyError,TypeError,RecursionError):return self.refuse(400)
        if piece:return self.keep(piece,json.dumps(report,indent=1).encode())
        REPORTS.mkdir(parents=True,exist_ok=True)
        if len(list(REPORTS.glob('*.json')))>=KEEP:return self.refuse(507)
        name=REPORTS/f"report-{time.strftime('%Y%m%d-%H%M%S')}-{time.time_ns()%1000000:06d}.json"
        with name.open('x',encoding='utf-8') as out:json.dump(report,out,indent=1)
        self.send_response(204);self.end_headers();print(f'  Report received: {name.name}',flush=True)
    def keep(self,piece,body):
        """Adds one piece to its playthrough's folder. Nothing there is ever replaced or removed."""
        folder=REPORTS/f'playthrough-{piece[1]}';number=f'{int(piece[2]):05d}-'
        with keeping:
            try:lying=[(f.name,f.stat().st_size) for f in folder.iterdir()]
            except FileNotFoundError:
                if len(list(REPORTS.glob('playthrough-*')))>=FOLDERS:return self.refuse(507)
                folder.mkdir(parents=True);lying=[]
            known=any(name.startswith(number) for name,_ in lying)
            if not known:
                if len(lying)>=PIECES or sum(size for _,size in lying)+len(body)>FOLDER:return self.refuse(507)
                with (folder/f'{number}{piece[3]}.{piece[4]}').open('xb') as out:out.write(body)
        self.send_response(204);self.end_headers()
        if not known and piece[4]=='json':print(f"  Playthrough: {piece[3].replace('-',' ')}",flush=True)
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        if not self.welcome():return self.refuse(403)
        file=HELPER if urlsplit(self.path).path=='/__tablet-link.js' else allowed(self.path)
        if not file:return self.refuse(404)
        info=file.stat();size=info.st_size;tag=f'"{info.st_mtime_ns:x}-{size:x}"'
        if file==ROOT/'index.html':tag=f'"{hashlib.sha256(page(file)).hexdigest()[:24]}"'   # The front page is not sent as it lies on disk.
        if self.headers.get('If-None-Match')==tag:
            self.send_response(304);self.send_header('ETag',tag);self.end_headers();return
        if file.suffix in PAGE|{'.json'}:
            pack='gzip' in(self.headers.get('Accept-Encoding') or '');body=small(file,tag) if pack else page(file)
            self.send_response(200);self.send_header('Content-Type',self.guess_type(str(file)))
            if pack:self.send_header('Content-Encoding','gzip')
            self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-cache');self.send_header('ETag',tag);self.end_headers()
            if self.command!='HEAD':
                try:self.wfile.write(body)
                except(ConnectionError,TimeoutError):self.close_connection=True
            return
        start,end,code=0,size-1,200
        part=re.fullmatch(r'bytes=(\d*)-(\d*)',self.headers.get('Range') or '')
        if part and size and(part[1] or part[2]):
            if part[1]:start=int(part[1]);end=min(end,int(part[2])) if part[2] else end
            else:start=max(0,size-int(part[2]))
            if start>end:return self.refuse(416)
            code=206
        self.send_response(code)
        self.send_header('Content-Type',self.guess_type(str(file)));self.send_header('Content-Length',str(end-start+1))
        self.send_header('Accept-Ranges','bytes');self.send_header('Cache-Control','no-cache');self.send_header('ETag',tag)
        if code==206:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.end_headers()
        if self.command=='HEAD':return
        left=end-start+1
        try:
            with file.open('rb') as source:
                source.seek(start)
                while left>0:
                    piece=source.read(min(262144,left))
                    if not piece:break
                    self.wfile.write(piece);left-=len(piece)
        except(ConnectionError,TimeoutError):self.close_connection=True   # The tablet moved on.
    seen=set()
    def log_message(self,*_):
        if self.client_address[0] not in self.seen:
            self.seen.add(self.client_address[0]);print(f'  Connected: {self.client_address[0]}',flush=True)

class Server(ThreadingHTTPServer):
    daemon_threads=True
    def handle_error(self,request,client_address):
        # A tablet that closes a page or changes networks drops its connections. That is not worth a page of text.
        if not isinstance(sys.exc_info()[1],(ConnectionError,TimeoutError)):super().handle_error(request,client_address)

def home_address():
    """This computer's own address on the home network. Nothing is sent."""
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as probe:
        try:probe.connect(('192.0.2.1',9));return probe.getsockname()[0]
        except OSError:return None

def link_address(run=subprocess.run):
    """This computer's address on the private link, asked from Tailscale itself. None when it is missing or signed out."""
    tool=shutil.which('tailscale') or os.path.join(os.environ.get('ProgramFiles',r'C:\Program Files'),'Tailscale','tailscale.exe')
    try:
        said=run([tool,'ip','-4'],capture_output=True,text=True,timeout=8)
        address=said.stdout.split()[0] if said.returncode==0 and said.stdout.split() else ''
        return address if address and ipaddress.ip_address(address) in LINK else None
    except(OSError,ValueError,subprocess.SubprocessError):return None

if __name__=='__main__':
    only_here='--only-this-computer' in sys.argv;away='--private-link' in sys.argv
    link=None if only_here else link_address()
    if away and not link:raise SystemExit('\n  The private link is not ready. Open Tailscale on this computer, sign in, and try again.\n')
    host='127.0.0.1' if only_here else link or home_address()
    if not host or not(only_here or link or ipaddress.ip_address(host).is_private):raise SystemExit('No home network was found. Connect this computer to your home network and try again.')
    Game.private_link=bool(link)
    try:server=Server((host,PORT),Game)
    except OSError:raise SystemExit('The game is already being shared in another window. Use that one, or close it first.')
    where='Works at home and away. Tailscale must be on, on the tablet too.' if link else 'Works on this computer only.' if only_here else 'Works at home only.'
    print(f'\n  STARFIGHTER: LAST SIGNAL\n\n  On the tablet, open Chrome and type:\n\n      http://{host}:{PORT}\n\n  {where}\n  Leave this window open while you play. Close it to stop sharing.\n',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
