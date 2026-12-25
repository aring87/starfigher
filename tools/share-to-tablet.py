"""Share the game with a tablet. Read only, game files only, stops when the window closes.
With Tailscale signed in on this computer, only the owner's own signed-in devices can reach it, from anywhere.
Without it, only devices on the same home network can."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote,urlsplit
import gzip,ipaddress,os,re,shutil,socket,subprocess,sys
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

packed={}
def small(file,tag):
    """Code and pages travel at about a quarter of their size. Pictures and sound are packed already."""
    if packed.get(file,('',))[0]!=tag:packed[file]=(tag,gzip.compress(file.read_bytes(),6))
    return packed[file][1]

class Game(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1';private_link=False
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.mp3':'audio/mpeg','.webp':'image/webp','.woff2':'font/woff2'}
    def refuse(self,code):
        self.send_response(code);self.send_header('Content-Length','0');self.end_headers()
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        who=ipaddress.ip_address(self.client_address[0])
        if not(who.is_loopback or(who in LINK if self.private_link else who.is_private)):return self.refuse(403)
        file=allowed(self.path)
        if not file:return self.refuse(404)
        info=file.stat();size=info.st_size;tag=f'"{info.st_mtime_ns:x}-{size:x}"'
        if self.headers.get('If-None-Match')==tag:
            self.send_response(304);self.send_header('ETag',tag);self.end_headers();return
        if file.suffix in PAGE|{'.json'} and 'gzip' in(self.headers.get('Accept-Encoding') or ''):
            body=small(file,tag);self.send_response(200);self.send_header('Content-Type',self.guess_type(str(file)));self.send_header('Content-Encoding','gzip')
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
    try:server=ThreadingHTTPServer((host,PORT),Game)
    except OSError:raise SystemExit('The game is already being shared in another window. Use that one, or close it first.')
    server.daemon_threads=True
    where='Works at home and away. Tailscale must be on, on the tablet too.' if link else 'Works on this computer only.' if only_here else 'Works at home only.'
    print(f'\n  STARFIGHTER: LAST SIGNAL\n\n  On the tablet, open Chrome and type:\n\n      http://{host}:{PORT}\n\n  {where}\n  Leave this window open while you play. Close it to stop sharing.\n',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
