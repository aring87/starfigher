"""Blender 4.3. blender -b -t 8 -P tools/build-depth.py -- /tmp/depth [sample]"""
import sys,runpy
from pathlib import Path
folder=Path(sys.argv[sys.argv.index('--')+1]).resolve()
sample='sample' in sys.argv
sys.argv=sys.argv[:sys.argv.index('--')+1]+[str(folder),'-']
lib=runpy.run_path(str(Path(__file__).with_name('build-enemy-fleet.py')))
globals().update({k:v for k,v in lib.items() if not k.startswith('_')})
scene.cycles.samples=9
camera.data.ortho_scale=8.25
scene.render.resolution_x=scene.render.resolution_y=248
T=2*pi
def arc(m,r,w,z,h,a=0,b=T,n=64):
    v=[];f=[]
    for i in range(n+1):
        t=a+(b-a)*i/n
        for u,d in [(r-w/2,z),(r+w/2,z),(r+w/2,z+h),(r-w/2,z+h)]:v.append((u*cos(t),u*sin(t),d))
        if i:
            for j in range(4):
                l=(i-1)*4+j;k=(i-1)*4+(j+1)%4
                f.append((l,k,k+4,l+4))
    f.extend([(3,2,1,0),tuple(range(n*4,n*4+4))])
    mesh('Race',v,f,m,min(w,h)*.09)
def polar(m,pts,a,z,h):
    return panel(m,[(x*cos(a)-y*sin(a),y*cos(a)+x*sin(a)) for x,y in pts],z,h)
def rail(m,a,b,w,t,z,h):polar(m,[(a,-w),(b,-w),(b,w),(a,w)],t,z,h)
def cable(m,p,r):tube(m,p,[r]*len(p))
def station():
    # Broken habitation torus, lit windows grouped by deck.
    with joint('Drifting spar',(0,0,0),lambda a,u:spin(.91+.12*cos(a),.34+.23*sin(a),.18*cos(a))):
        for r in [2.42,3.04]:arc(iron,r,.12,0,.23,.16,5.32)
        for j in range(21):
            t=.18+j*.244
            rail(alloy,2.28,3.18,.065,t,0,.35)
            if j in (2,15,16):continue
            arc(graphite,2.72,.71,.12,.31,t+.02,t+.225,6)
            arc(silver if j%4 else bronze,2.67,.47,.43,.13,t+.019,t+.209,6)
            for k in range(4):arc(inlay,3.01,.065,.43,.044,t+.027+k*.048,t+.059+k*.048,3)
            if j%5==1:rail(iron,.2,2.64,.105,t,.06,.26);rail(bronze,.6,2.62,.034,t,.34,.05)
        for j in range(3):arc([bronze,graphite,silver][j],.48-j*.11,.15,j*.2,.22)
        for j in range(5):cable(alloy,[(2.4+j*.13,.6,.1),(2.4+j*.1,-.4,.2),(2.7-j*.26,-.9-j*.18,.2)],.02)
def kiln():
    with joint('Blast turbine',(0,0,0),lambda a,u:spin(.43,.46+.13*sin(a),-.5)):
        for r,w,z,h,m in [(3,.52,-.2,.4,iron),(3.2,.12,.21,.14,bronze),(2.82,.1,.21,.14,alloy),(2.64,.15,-.12,.26,core),(.8,.4,.1,.47,bronze),(.54,.12,.12,.48,iron),(.35,.42,0,.46,core)]:arc(m,r,w,z,h)
        for j in range(16):
            t=j*T/16;rail(graphite,2.73,3.38,.15,t,.2,.3)
            rail(stripe,2.79,3.28,.045,t,.51,.04)
        with joint('Impeller',(0,0,0),lambda a,u:spin(c=a/4)):
            for j in range(16):
                t=j*T/16
                polar(bronze if j%2 else iron,[(.78,0),(1.53,.14),(2.39,.85),(2.16,1.37),(1.54,.67),(.76,.23)],t,-.21,.4)
                polar(silver,[(.78,0),(1.53,.14),(2.39,.85),(2.34,1),(1.49,.24)],t,.19,.04)
def manta():
    with joint('Swim',(0,0,0),lambda a,u:spin(-.62+.24*sin(a),.075*cos(a),-.07+.08*cos(a))):
        body(shell,[(-2,.1,.07),(-1.78,.77,.27),(-1.14,.99,.45),(-.1,.73,.37),(.84,.38,.14),(1.43,.09,.07)],smooth=True)
        for s in [-1,1]:
            with joint('Pectoral',(-.6,s*.66,0),lambda a,u,s=s:spin(.58*s*sin(a))):
                panel(shell,[(-1.66,.47),(-1.64,1.4),(-1,2.81),(-.33,3.56),(-.06,2.65),(.72,1.31),(1.21,.14)],0,.1,s,.035)
                for i in range(9):
                    y=.79+i*.265
                    cable(inlay,[(-1.22+i*.086,s*y,.113),(-.71+i*.056,s*(y+.19),.123),(.65-i*.112,s*(y-.07),.114)],.025)
            gem(glow,-1.57,s*.6,.21,.14,.09,.07)
            for i in range(4):gem(inlay,-1.1+i*.32,s*(.41-i*.04),.4-i*.025,.056,.08,.04)
        for i in range(2):
            with joint('Streamer',(1.28,0,0),lambda a,u:spin(0,.18*sin(a-.5),.16*cos(a))):
                tube(inlay if i else shell,[(1.21,0,0),(2.34,i*.088,.1),(3.53,i*.1,.37)],[.073,.043,.007])
def crystal():
    with joint('Prismatic fan',(0,0,0),lambda a,u:spin(.26*cos(a),.58*sin(a),.25)):
        for j in range(9):
            x=(j%3-1)*.77;z=(j//3-1)*.57;y=-.5+sin(j)*.4
            with joint('Spire',(x,y,z),lambda a,u,j=j:spin(.34*cos(j),.3*cos(a),.65*sin(j)+.06*cos(a+j))):
                r=.44+.22*(j==4);h=1.8+.65*sin(j*3)+.96*(j==4)
                v=[(x+r*cos(i*T/6),y+d,z+r*sin(i*T/6)) for d in [-1.5,h*.64] for i in range(6)]+[(x,y+h,z),(x,y-2.12,z)]
                for i in range(6):
                    k=(i+1)%6
                    mesh('Facet',v,[(i,i+6,k+6,k),(i+6,12,k+6),(k,13,i)],[glass,shell,inlay,iron,silver,shell][(i+j)%6],0)
                cable(inlay,[v[1],v[7],v[12]],.021)
def seed():
    with joint('Iron samara',(0,0,0),lambda a,u:spin(.52*cos(a),.55*sin(a),-.22)):
        gem(iron,0,0,0,.66,1.25,.6)
        for j in range(7):
            t=j*T/7
            with joint('Husk',(0,0,0),lambda a,u,t=t:spin(0,t+.24*sin(a),-.17*sin(a+t))):
                p=[(.14,-1.42,.13),(.92,-.42,.23),(1.15,.72,.22),(.42,1.61,.14),(.12,2.92,.12)]
                tube(bronze,p,[.042,.21,.23,.09,.009]);cable(inlay,p,.046)
                for i in range(5):gem(shell,.71-.122*i,-.7-i*.49,.12,.18-i*.026,.53,.07)
                gem(glow,.53,.24,.14,.07,.42,.088)
def spinegarden():
    with joint('Respiration',(0,0,0),lambda a,u:spin(.38,.35*sin(a),.4)):
        gem(shell,0,0,-.43,1.08,2.72,.57)
        for j in range(9):
            y=-2.4+j*.6;r=.56+1.6*cos(y*.56)
            gem(inlay,0,y,.23,.19,.42,.11)
            for s in [-1,1]:
                with joint('Rib',(0,y,0),lambda a,u,j=j,s=s:spin(0,s*(.32*sin(a-j*.54)-.32))):
                    p=[(0,y,0),(s*r*.76,y-.25,.21),(s*r,y+.28,.62),(s*r*.7,y+.65,.94),(s*r*.22,y+.48,1.1)]
                    tube(iron,p,[.18,.33,.22,.14,.012])
                    tube(inlay,[(x,b,c+.22) for x,b,c in p[:4]],[.01,.1,.05,.007])
def dish():
    with joint('Search',(0,0,0),lambda a,u:spin(-.78+.3*sin(a),.53*cos(a),-.28)):
        for j in range(3):
            arc([graphite,bronze,alloy][j],.63-j*.09,.24,-1.27+j*.36,.37)
        for i in range(18):
            t=i*T/18
            for j in range(4):arc((alloy if (i+j)%3 else silver),.87+j*.64,.63,j*j*.105-.27,.12,t+.008,t+.34,6)
            a=cos(t);b=sin(t)
            cable(iron,[(a*.6,b*.6,-.09),(a*1.88,b*1.88,.41),(a*3.18,b*3.18,.93)],.04)
            if i%6==0:cable(bronze,[(a*2.8,b*2.8,.8),(.03,.02,2.82)],.059)
        arc(iron,3.17,.13,.82,.19)
        gem(iron,0,0,2.78,.27,.27,.37);gem(core,0,0,3.08,.16,.16,.16)
def mirrors():
    with joint('Heliostat',(0,0,0),lambda a,u:spin(.63+.4*cos(a),.51*sin(a),-.38)):
        for j in range(7):
            t=j*T/6;x=cos(t)*2.14 if j<6 else 0;y=sin(t)*2.14 if j<6 else 0
            if j<6:rail(alloy,0,2.4,.087,t,-.33,.18)
            with joint('Tracking',(x,y,0),lambda a,u,j=j:spin(.23*sin(a-j*.65),.25*cos(a+j*.31))):
                for r,m,z in [(1.19,iron,-.14),(1.1,bronze,0),(1.01,stripe,.14)]:
                    panel(m,[(x+r*cos(i*T/6+pi/6),y+r*sin(i*T/6+pi/6)) for i in range(6)],z,.13)
                for i in range(6):
                    p=lambda a:(x+cos(a)*.95,y+sin(a)*.95,.284)
                    cable(bronze,[(x,y,.28),p(i*T/6+pi/6)],.021)
def astrolabe():
    with joint('Precession',(0,0,0),lambda a,u:spin(.56*cos(a),.48,-.45)):
        for j in range(3):
            r=3.24-.65*j
            with joint('Gimbal',(0,0,0),lambda a,u,j=j:spin(.97*sin(a+j*1.5),.69*cos(a+j*1.6),j*.86)):
                arc(bronze,r,.22,0,.16);arc(inlay,r-.17,.046,0,.08)
                for i in range(24):rail(silver if i%3 else bronze,r-.32,r+.14,.04 if i%3 else .11,i*T/24,.16,.09)
        gem(glass,0,0,0,1.15,1.15,1.15)
        arc(plasma,1.24,.052,0,.09)
def relic():
    with joint('Unravel',(0,0,0),lambda a,u:spin(.6*cos(a),.38*sin(a),.17)):
        for j in range(9):
            t=j*T/9
            with joint('Shard',(0,0,0),lambda a,u,t=t:spin(.25*sin(a+t),.38*cos(a+t),t,.15*cos(t+a),.15*sin(t+a))):
                polar(iron,[(.73,0),(2.42,-.66),(3.69,-.11),(2.65,.1),(2.21,.62)],0,0,.31)
                polar(shell,[(.71,0),(2.39,-.47),(3.42,-.14),(2.15,.25)],0,.3,.24)
                polar(inlay,[(1,0),(2.41,-.32),(3.09,-.14),(2.22,-.13)],0,.55,.028)
                gem(amber,2.1,.41,.34,.18,.061,.082)
amber=material('Firelight','ff9148',.23,.31,1.5)
for i,(fn,base,light) in enumerate(zip([station,kiln,manta,crystal,seed,spinegarden,dish,mirrors,astrolabe,relic],
'524069 532319 094757 7058bc 357060 802841 538994 f6ad43 5947ac 6654b3'.split(),
'ffd189 ff5609 3ce3d8 79b9ff b8e463 f25557 86fffb ffe477 98baff f7b7ff'.split())):
    for obj in list(root.children_recursive)[::-1]:bpy.data.objects.remove(obj,do_unlink=True)
    joints.clear();tint(shell,base)
    for m in (core,inlay,glow,plasma):tint(m,light)
    fn()
    for frame in ([2] if sample else range(32)):
        a=frame*T/32
        for obj,pivot,pose in joints:
            rot,offset,scale=pose(a,0);obj.location=pivot+Vector(offset);obj.rotation_euler=rot;obj.scale=scale
        scene.render.filepath=str(folder/('%d-%02d.png'%(i,frame)))
        if not os.path.exists(scene.render.filepath):bpy.ops.render.render(write_still=True)
