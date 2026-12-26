"""Blender 4.3: blender -b -t 8 -P tools/build-enemy-fleet.py -- /tmp/fleet 0123456 [sample]"""
import bpy, sys, math, os
from mathutils import Vector
from math import pi, sin, cos
args=sys.argv[sys.argv.index('--')+1:]
out=os.path.abspath(args[0])
os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=2
scene.cycles.use_denoising=False
scene.render.resolution_x=256
scene.render.resolution_y=256
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.use_persistent_data=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
world=bpy.data.worlds.new('Sky')
scene.world=world
world.color=(.15,.19,.31)
bpy.ops.object.empty_add()
root=bpy.context.object
def rgb(h):
    return [((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4)]+[1]
def material(name,color,metal=.5,rough=.3,power=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    inputs=m.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value=rgb(color)
    inputs['Metallic'].default_value=metal
    inputs['Roughness'].default_value=rough
    inputs['Emission Color'].default_value=rgb(color)
    inputs['Emission Strength'].default_value=power
    return m
def tint(m,h):
    inputs=m.node_tree.nodes.get('Principled BSDF').inputs
    for key in ('Base Color','Emission Color'):inputs[key].default_value=rgb(h)
graphite=material('Carbon','152034',.72)
dark=material('Seams','050b14',.36)
alloy=material('Titanium','78859e',.87,.24)
ceramic=material('Porcelain','edf6ff',.44,.26)
paint=material('Lacquer','247bed',.32,.23,.16)
stripe=material('Livery','ffba42',.33,.21,.09)
glow=material('Ion','14baff',.05,.26,5)
white=material('Arc','cffbff',.09,.23,9)
glass=material('Visor','0369bd',.8,.099,.075)
def mesh(name,v,f,m,b=.018,smooth=False):
    me=bpy.data.meshes.new(name)
    me.from_pydata(v,[],f)
    me.update()
    obj=bpy.data.objects.new(name,me)
    scene.collection.objects.link(obj)
    obj.parent=root
    me.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    if b:
        mod=obj.modifiers.new('Milled edge','BEVEL')
        mod.width=b
        mod.segments=2
        obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return obj
def body(m,sections,y=0,z=0,n=12,b=.014,smooth=False):
    v=[];f=[]
    for x,w,h,*offset in sections:
        for i in range(n):
            a=(i+.5)*2*pi/n
            v.append((x,y+w*cos(a),z+(offset[0] if offset else 0)+h*sin(a)))
    for i in range(len(sections)-1):
        for j in range(n):
            l=i*n+j;r=i*n+(j+1)%n
            f.append((l,r,r+n,l+n))
    f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
    return mesh('Chassis',v,f,m,b,smooth)
def panel(m,points,z,h=.06,s=1,b=.016,dihedral=0):
    points=[(x,y*s) for x,y in points]
    if sum(x*y1-x1*y for (x,y),(x1,y1) in zip(points,points[1:]+points[:1]))<0:points.reverse()
    n=len(points)
    v=[(x,y,z+k+dihedral*abs(y)) for k in [0,h] for x,y in points]
    return mesh('Panel',v,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m,b)
def blade(m,points,s,z,h=.06,b=.016):
    return panel(m,points,z,h,s,b,.09)
def collar(m,x1,x2,r,y=0,z=0):
    body(m,[(x1,r,r),(x2,r,r)],y,z,16,.009)
def point(obj,loc):
    obj.location=loc
    obj.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def area(loc,color,power,size):
    bpy.ops.object.light_add(type='AREA')
    o=bpy.context.object
    point(o,loc)
    o.data.energy=power
    o.data.color=color
    o.data.size=size
area((-3,4,6),(1,.94,.84),610,3.8)
area((-3,-4,3),(.42,.68,1),175,3)
area((-2,3,-2),(.32,.58,1),965,3)
area((4,-2,5),(.86,.94,1),142,1.1)
bpy.ops.object.camera_add()
camera=scene.camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=8.0
point(camera,(0,-2.2,13))
from mathutils import Matrix
from contextlib import contextmanager
bronze=material('Cut brass','ed9950',.68,.22)
silver=material('Pearl alloy','c9d8f4',.55,.245)
iron=material('Blue steel','475271',.55,.24)
shell=material('Anodized shell','981158',.49,.245,.075)
inlay=material('Luminous enamel','f51691',.34,.24,.75)
core=material('Emitter','f51691',.12,.22,3.9)
plasma=material('Plasma','f51691',.05,.35,1.75)
families=['wing','drone','turret','backbite','angler','echoshell','stitchwing']
palettes=[('97164f','ff0485'),('9a3a14','ff6b04'),('641a5b','ff0c94'),('961048','ff0088'),('9e4310','ff8504'),('155347','08f776'),('5924a5','ad44ff')]
def rig(name,pivot,pose):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o)
    o.parent=root;o.location=pivot
    joints.append((o,Vector(pivot),pose))
    return o
@contextmanager
def joint(name,pivot,pose):
    o=rig(name,pivot,pose)
    old=set(bpy.data.objects)
    start=len(joints)
    yield
    for child,loc,_ in joints[start:]:
        if child.parent==root:
            child.parent=o
            loc-=Vector(pivot)
    for item in set(bpy.data.objects)-old:
        if item.parent==root:
            item.parent=o
            item.location-=Vector(pivot)
def spin(a=0,b=0,c=0,x=0,y=0,z=0):
    return (a,b,c),(x,y,z),(1,1,1)
def gem(m,x,y,z,rx,ry,rz):
    return body(m,[(x+rx*cos(k*pi/10),max(.005,ry*sin(k*pi/10)),max(.005,rz*sin(k*pi/10))) for k in range(10,-1,-1)],y,z,16,0,True)
def tube(m,points,r,n=9):
    v=[];f=[]
    for i,p in enumerate(points):
        d=(Vector(points[min(i+1,len(points)-1)])-Vector(points[max(i-1,0)])).normalized()
        q=d.cross(Vector((0,0,1))).normalized()
        b=q.cross(d)
        for j in range(n):
            a=2*pi*j/n
            v.append(Vector(p)+r[i]*(cos(a)*q+sin(a)*b))
            if i:
                k=(i-1)*n+j;l=(i-1)*n+(j+1)%n
                f.append((k,l,l+n,k+n))
    return mesh('Filament',v,f,m,0,True)
def eye(x,y,z,r):
    for m,t,h in [(dark,1.22,0),(bronze,1.04,.16),(graphite,.92,.26),(core,.77,.36),(white,.39,.75)]:
        gem(m,x,y,z+r*h,r*t,r*t,r*.4)
def engine(x,y,z,r,reach,phase=0,flame=None):
    fuel=flame or core
    for m,start,end,w in [(dark,-1,.08,1.06),(alloy,-.73,-.42,1.13),(fuel,-.32,-.14,1.07),(graphite,-.11,.12,.95),(fuel,.11,.24,.74)]:
        collar(m,x+start*r,x+end*r,w*r,y,z)
    with joint('Exhaust',(x,y,z),lambda a,u:((0,0,0),(0,0,0),(.87+.085*sin(3*a+phase)+.045*sin(5*a)+.07*u,1,1))):
        body(plasma if not flame else flame,[(x+.21*r,.68*r,.68*r),(x+reach*.5,.405*r,.405*r),(x+reach,.01,.01)],y,z,12,0,True)
        body(white,[(x+.21*r,.4*r,.22*r,.53*r),(x+reach*.57,.01,.015,.27*r)],y,z,12,0,True)
def spine(x=-3.45,y=0,z=0):
    body(graphite,[(x,.018,.03),(-1.44,.56,.36),(-.2,.65,.51),(1.07,.46,.37),(1.76,.39,.35)],y,z,b=.04)
    body(silver,[(x+.05,.03,.03),(-1.39,.45,.3),(-.51,.31,.12)],y,z+.19,b=.025)
    body(shell,[(-2.83,.055,.04),(-1.46,.337,.24),(-.84,.25,.135)],y,z+.34)
    gem(core,-1.89,y,z+.552,.61,.117,.066)
    gem(white,-1.89,y,z+.6,.4,.044,.042)
    for i in range(3):
        x=.03+i*.49
        body([iron,alloy,iron][i],[(x-.6,.53-i*.043,.355),(x,.65-i*.04,.44),(x+.25,.42,.38)],y,z+.183+i*.012,b=.031)
        gem(inlay,x+.11,y,z+.61,.045,.329,.045)
def fighter():
    spine()
    engine(1.83,0,0,.47,1.73)
    eye(.1,0,.679,.292)
    for s in (-1,1):
        # Hinged delta foil, leading spar and separate inner blade.
        with joint('Outer foil',(-.88,s*.36,0),lambda a,u,s=s:spin(s*(.08+.19*sin(a)),.045*sin(a),s*.047*sin(a-.62))):
            panel(dark,[(-1.78,.22),(-.16,1.98),(2.31,2.96),(.53,.46)],-.23,.42,s,.075,.04)
            panel(iron,[(-1.49,.35),(-.15,1.93),(2.13,2.84),(.38,.49)],.19,.12,s,.045,.04)
            panel(shell,[(-1.09,.45),(-.24,1.65),(1.79,2.58),(.28,.54)],.31,.13,s,.037,.04)
            panel(silver,[(-1.62,.28),(-.12,1.93),(2.22,2.92),(.05,1.57)],.43,.095,s,.026,.04)
            panel(core,[(-.66,.73),(.11,1.51),(1.37,2.21),(.09,1.21)],.45,.075,s,.022,.04)
            panel(bronze,[(1.19,2.15),(1.65,2.6),(2.15,2.86)],.55,.055,s,.012,.04)
        with joint('Air brake',(.33,s*.48,0),lambda a,u,s=s:spin(c=s*(.055*sin(a-.94)))):
            panel(graphite,[(-.4,.39),(1.88,1.59),(2.88,1.51),(1.26,.48)],-.17,.46,s,.064)
            panel(inlay,[(.27,.56),(1.93,1.38),(2.47,1.45),(1.19,.68)],.31,.093,s,.017)
        body(iron,[(-1.53,.04,.048),(-.48,.215,.2),(.24,.23,.162),(1.29,.028,.04)],s*.46,.44)
        gem(inlay,.19,s*.46,.63,.46,.065,.041)
        gem(bronze,-.64,s*.53,.455,.206,.188,.13)
        gem(dark,-.64,s*.53,.55,.124,.116,.085)
def drone():
    engine(1.96,0,0,.63,1.57)
    body(graphite,[(-3.24,.14,.12),(-2.15,.92,.56),(-.84,1.03,.79),(1.49,.65,.52)],b=.055)
    body(silver,[(-3.02,.21,.095),(-2.11,.8,.41),(-1.57,.64,.275)],z=.31,b=.043)
    for i in range(3):
        x=-1.51+i*.68
        body([iron,shell,iron][i],[(x-.36,.66,.44),(x,.85,.58),(x+.39,.72,.5)],z=.32,b=.045)
        collar(inlay,x+.31,x+.405,.71,0,.17)
    eye(-1.01,0,.8,.37)
    gem(inlay,-2.54,0,.704,.136,.41,.052)
    for s in [-1,1]:
        with joint('Vector drive',(-.86,1.02*s,0),lambda a,u,s=s:spin(a=s*.17*cos(a),c=s*(.245+.07*sin(a)),y=s*.068*sin(a))):
            y=1.24*s
            body(dark,[(-2.23,.12,.19),(-1.09,.69,.64),(.27,.66,.49),(1.41,.39,.39)],y,0,b=.059)
            body(iron,[(-2.09,.12,.12),(-.98,.615,.535),(.3,.532,.42),(1.35,.31,.265)],y,.21,b=.051)
            body(silver,[(-2.02,.085,.08),(-.97,.49,.42),(-.46,.51,.31)],y,.425,b=.04)
            body(shell,[(-.45,.51,.31),(.26,.507,.33),(.99,.36,.17)],y,.45,b=.042)
            for j in range(3):
                gem(inlay,.13+j*.31,y,.797-.063*j,.071,.31-j*.026,.046)
            panel(bronze,[(-.77,1.7),(.19,2.02),(1.19,1.56),(.13,1.67)],.35,.167,s,.035)
            engine(1.47,y,0,.355,1.04)
            gem(core,-1.73,y,.75,.24,.139,.062)
def jelly():
    # A floating armored nautilus with flexible, tapered cilia.
    for j in range(7):
        s=j/6
        points=[]
        for k in range(21):
            f=k/20
            points.append((-.87+f*(2.96+1.17*s),.69-1.02*s-f*(3.5-3.04*s),-.25+.36*cos(j*1.34)*f))
        radii=[.227*(1-i/21)**.59 for i in range(21)]
        for mat,off,mul in [(iron,0,1),(inlay,.208,.33)]:
            pts=[(x,y,z+off*(1-i/21)**.59) for i,(x,y,z) in enumerate(points)]
            obj=tube(mat,pts,[r*mul for r in radii])
            strands.append((obj,[v.co.copy() for v in obj.data.vertices],j))
    gem(graphite,-.77,.67,0,1.93,1.68,1)
    for s in [-1,1]:
        for j in range(3):
            x=-1+j*.851;y=.65+s*(1.03-.253*j)
            gem(iron,x,y,.45,.79,.58,.51)
            eye(x+.2,y,.843,.226)
    with joint('Optic',(-1.48,.72,.09),lambda a,u:spin(c=.14*sin(a))):
        for i in range(3):
            x=-.52-i*.74;y=1.35-i*.32
            gem(dark,x,y,.593,1.25-i*.137,1.07-i*.095,.782)
            gem(silver,x-.064,y+.073,.689,1.09-i*.13,.949-i*.113,.736)
            gem(bronze,x+.029,y+.034,.872,.163,.86-i*.08,.588)
        eye(-2.28,.674,1.086,.685)
def predator():
    spine(-3.62)
    engine(1.97,0,0,.535,1.63)
    # Toothed double sickles. Tips meet the hook bolt origins at full extension.
    for s in (-1,1):
        gem(graphite,.86,s*.58,.22,.884,.473,.333)
        with joint('Sickle',(.94,s*.56,.15),lambda a,u,s=s:spin(s*(.19+.155*sin(a)-u*.29),.065*sin(a),s*(-.51*u+.052*sin(a)),x=-.32*u,y=s*.106*u)):
            panel(dark,[(-1.92,.84),(-.82,1.58),(.47,1.82),(1.54,1.4),(1.92,.35),(.62,.385),(.11,.914),(-.59,1.13)],.015,.406,s,.073)
            panel(shell,[(-1.81,.88),(-.78,1.54),(.47,1.766),(1.46,1.365),(1.78,.43),(.68,.415),(.109,1.01),(-.48,1.185)],.436,.145,s,.048)
            panel(silver,[(-1.51,1.1),(-.82,1.58),(.42,1.77),(1.46,1.36),(.94,1.20),(.27,1.471),(-.78,1.363)],.576,.102,s,.032)
            panel(iron,[(1.74,.41),(1.47,1.37),(.425,1.16),(.572,.643)],.568,.168,s,.05)
            panel(core,[(-1.82,.864),(-.75,1.327),(.098,1.341),(.416,1.13),(-.586,1.141)],.594,.066,s,.017)
            panel(bronze,[(-1.9,.84),(-1.06,1.44),(-.84,1.44),(-1.3,1.06)],.62,.046,s,.014)
            eye(.99,s*.864,.723,.273)
        body(iron,[(-2.22,.04,.024),(-.64,.258,.235),(.71,.211,.185)],s*.345,.39,b=.042)
        gem(inlay,-.66,s*.35,.61,.638,.072,.035)
    eye(-.326,0,.702,.33)
    for s in [-1,1]:
        gem(bronze,.665,s*.47,.563,.454,.072,.098)
def carrier():
    engine(1.95,0,0,.661,1.62)
    body(dark,[(-3.21,.11,.09),(-1.88,.81,.55),(-.12,1.12,.7),(1.62,.71,.45)],b=.064)
    body(iron,[(-3.14,.15,.14),(-1.78,.761,.5),(-.46,.84,.57),(1.16,.711,.421)],z=.259,b=.072)
    gem(silver,-1.7,0,.663,.84,.61,.272)
    gem(graphite,-1.634,0,.76,.638,.501,.244)
    gem(core,-1.63,0,.92,.483,.282,.162)
    gem(white,-1.74,0,1.05,.273,.085,.078)
    for s in (-1,1):
        gem(iron,-.21,s*.76,.711,.871,.254,.146)
        gem(inlay,-.36,s*.737,.82,.474,.066,.09)
    for j in range(3):
        x=-.516+.5*j
        body([bronze,silver,alloy][j],[(x-.163,.61,.434),(x,.682,.48),(x+.248,.67,.402)],z=.422,b=.046)
    # Roof vanes telescope backward as the winch pays out.
    for j in range(2):
        with joint('Counterweight',(0,1,0),lambda a,u,j=j:spin(x=(.25+.17*j)*u+.04*sin(a))):
            x=-.92+j*.923
            panel(graphite,[(x-1.12,.41),(x+.31,1.88),(x+1.466,1.85),(x+1.1,.416)],-.146,.576,b=.083)
            panel(silver,[(x-1.03,.57),(x+.33,1.826),(x+1.38,1.796),(x+.89,.85)],.438,.228,b=.044)
            panel(shell,[(x-.47,.86),(x+.43,1.637),(x+1.09,1.518),(x+.86,1.079)],.659,.115,b=.039)
            gem(inlay,x+.5,1.37,.796,.316,.073,.06)
    # Pincers open around the buoy, mounted below the fuselage.
    for s in (-1,1):
        with joint('Claw base',(s*.573,-.62,0),lambda a,u,s=s:spin(c=s*(.38*u+.045*sin(a)),y=-u*.48)):
            points=[(s*.57,-.57,.12),(s*1.24,-1.15,.16),(s*1.12,-1.75,.15)]
            tube(iron,points,[.283,.303,.221])
            eye(s*1.13,-1.53,.36,.261)
            with joint('Claw tip',(s*1.12,-1.52,.15),lambda a,u,s=s:spin(c=-s*.686*u)):
                panel(bronze,[(s*.995,-1.45),(s*1.32,-1.55),(s*.72,-2.21),(s*.155,-2.214),(s*.61,-1.99)],.211,.217,b=.042)
                panel(ceramic,[(s*1.24,-1.7),(s*.703,-2.23),(s*.182,-2.23),(s*.76,-2.051)],.416,.091,b=.02)
    eye(1.028,0,.78,.348)
    for j in range(3):
        x=-.7+j*.5
        gem(graphite,x,0,.891,.102,.409,.047)
        gem(inlay,x,0,.918,.048,.285,.039)
def scarab():
    flame=material('Scarab heat','ff7016',.15,.21,3.6)
    engine(1.94,0,0,.641,1.376,0,flame)
    gem(graphite,.122,0,.005,1.853,1.5,.822)
    for s in (-1,1):
        gem(shell,.621,s*.732,.292,1.36,.716,.567)
        gem(inlay,.651,s*.852,.855,.651,.193,.128)
    with joint('Piston',(-.31,0,0),lambda a,u:spin(x=-1.93*u+.038*sin(2*a)*u,z=-.541*(1-u))):
        body(iron,[(-.54,.52,.469),(.21,.593,.542),(1.49,.466,.441)],z=.661)
        for j in range(4):
            x=-.49+j*.454
            collar(graphite,x,x+.244,.558,0,.661)
            collar(bronze,x,x+.058,.579,0,.661)
            collar(flame,x-.078,x,.546,0,.661)
        eye(-.5,0,1.033,.387)
        gem(flame,-.626,0,1.103,.259,.292,.279)
    for s in [-1,1]:
        with joint('Armor petal',(1.18,s*.39,0),lambda a,u,s=s:spin(s*(.024*sin(a)+.31*u),.13*u,-s*(.284*u+.017*sin(a)),x=.276*u,y=s*.308*u)):
            panel(graphite,[(-3.06,0),(-2.216,1.419),(-.67,2.21),(.939,1.88),(1.9,.72),(.271,.749),(-.711,.015)],.796,.49,s,.088)
            panel(silver,[(-2.981,.033),(-2.186,1.38),(-.687,2.125),(.917,1.826),(1.748,.79),(.18,.863),(-.716,.074)],1.282,.185,s,.062)
            panel(iron,[(-2.56,.305),(-1.656,1.297),(-.513,1.878),(.94,1.632),(.346,1.097),(-.927,.344)],1.454,.117,s,.044)
            panel(shell,[(-1.924,.731),(-.36,1.763),(.661,1.547),(.10,1.128)],1.566,.118,s,.046)
            panel(core,[(-1.87,.765),(-.32,1.581),(.232,1.428),(-.47,1.297)],1.681,.066,s,.025)
            panel(bronze,[(-2.963,.054),(-2.246,1.27),(-1.25,.397),(-2.18,.795)],1.486,.075,s,.019)
            # Raised interlocking scales cast a shadow into the lower groove.
            body(iron,[(-2.37,.023,.021),(-1.76,.217,.195),(-1.12,.242,.248),(-.822,.041,.067)],s*.669,1.667,b=.04)
            gem(bronze,-1.581,s*.682,1.893,.238,.061,.041)
            eye(.84,s*1.22,1.537,.232)
def moth():
    spine(-3.174)
    engine(1.922,0,0,.463,1.623)
    for s in (-1,1):
        for j in range(2):
            with joint('Pinion',(-.644+j*.952,s*.332,0),lambda a,u,s=s,j=j:
                       spin(s*(.133+.54*sin(a-.63*j)*(1-.53*u)+.15*j),.065*sin(a),s*((.647-.163*j)*u+.101*sin(a-.34*j)),x=-.52*u,y=s*.145*u)):
                x=-.23+.98*j;y=.75-.26*j
                p=[(x-.79,.32),(x-.17,y+.659),(x+1.455,y+1.38),(x+2.019,y+1.424),(x+1.28,y+.381),(x+.32,.384)]
                panel(graphite,p,-.132+.31*j,.253,s,.047)
                panel(silver,[(x-.676,.414),(x-.125,y+.596),(x+1.838,y+1.36),(x+1.086,y+.475)],.131+.31*j,.104,s,.031)
                panel(shell,[(x-.443,.566),(x-.014,y+.433),(x+1.49,y+1.145),(x+.923,y+.478)],.241+.31*j,.099,s,.029)
                panel(core,[(x-.221,.785),(x+.21,y+.39),(x+1.28,y+1.036),(x+.606,y+.398)],.346+.31*j,.061,s,.015)
                eye(x+.23,s*(y+.138),.419+.31*j,.173)
        with joint('Probe',(-1.9,.26*s,0),lambda a,u,s=s:spin(c=-s*.35*u)):
            tube(iron,[(-1.09,s*.272,.236),(-2.19,s*.526,.197),(-3.269,s*.597,.179)],[.213,.176,.029])
            gem(inlay,-2.964,s*.58,.24,.256,.084,.074)
    gem(silver,-.639,0,.51,.843,.634,.381)
    eye(-.739,0,.805,.461)
    with joint('Repair orb',(-2.81,0,.377),lambda a,u:((0,0,0),(0,0,0),(.1+.91*u,)*3)):
        gem(core,-2.81,0,.377,.505,.518,.506)
        gem(white,-2.965,0,.77,.205,.265,.147)
def bake(i,fn):
    for obj in list(root.children_recursive)[::-1]:
        bpy.data.objects.remove(obj,do_unlink=True)
    joints.clear();strands.clear()
    tint(shell,palettes[i][0])
    for m in [inlay,core,plasma]:tint(m,palettes[i][1])
    fn()
    frames=range(32 if i<3 else 64)
    if 'sample' in args:frames=[0,8,24] if i<3 else [0,8,39,47,52]
    if i in [0,1] and 'sample' not in args:frames=range(64)
    for frame in frames:
        a=frame*pi/16 if frame<32 else (frame-48)*pi/8 if frame>=48 else 0
        p=max(0,min(1,(frame-32)/15));u=p*p*(3-2*p)
        # Two rows of foreshortened turns per craft. The central two
        # columns straddle level; only the simulation selects the bank.
        if i<2 and frame>=32:
            a=u=0
            bank=(frame-47.5)/15.5
            root.rotation_euler[0]=.86*bank
        else:
            root.rotation_euler[0]=0
        scene.render.filepath=os.path.join(out,'%d-%02d.png'%(i,frame))
        if os.path.isfile(scene.render.filepath):continue
        for o,pivot,pose in joints:
            rot,offset,scale=pose(a,u)
            o.location=pivot+Vector(offset);o.rotation_euler=rot;o.scale=scale
        for o,verts,j in strands:
            for k,v in enumerate(verts):
                f=(k//9)/20
                wave=a-6.3*f+.71*j
                o.data.vertices[k].co=v+Vector((.21*f*sin(wave),.27*f*sin(wave),.37*f*cos(wave)))
            o.data.update()
        core.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=3.4+1.1*sin(a*2)+2.5*u
        bpy.ops.render.render(write_still=True)
joints=[];strands=[]
for i,fn in enumerate([fighter,drone,jelly,predator,carrier,scarab,moth]):
    if str(i) in args[1]:bake(i,fn)
