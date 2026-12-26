"""Render articulated armor inserts. blender -b -t 8 -P tools/build-core-armor.py -- /tmp/cores [sample]"""
import bpy, sys, math, os
from mathutils import Vector
from math import pi, sin, cos
args=sys.argv[sys.argv.index('--')+1:]
out=os.path.abspath(args[0])
os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=9
scene.cycles.max_bounces=2
scene.cycles.use_denoising=False
scene.render.resolution_x=144
scene.render.resolution_y=144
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
area((-3,4,6),(1,.94,.84),455,3.8)
area((-3,-4,3),(.42,.68,1),145,3)
area((-2,3,-2),(.32,.58,1),965,3)
area((4,-2,5),(.86,.94,1),142,1.1)
bpy.ops.object.camera_add()
camera=scene.camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=8.32
point(camera,(0,-.74,13))
from mathutils import Matrix
from contextlib import contextmanager
bronze=material('Cut brass','ed9950',.68,.22)
silver=material('Pearl alloy','c9d8f4',.55,.245)
iron=material('Blue steel','475271',.55,.24)
shell=material('Anodized shell','981158',.49,.245,.075)
from contextlib import contextmanager
# Each set has a separate material and a mechanical opening travel.
# First 16 poses are cold. The next 16 have an energized core at the same travel.
schemes=[
 ('piston','36577d','09dbff'), ('piston','734433','ff7205'),
 ('fang','75102d','ff0b35'), ('prism','522889','aa39ff'),
 ('gill','165243','13fd99'), ('fang','702f17','ff5503'),
 ('prism','114f8c','04beff'), ('gill','55174c','ff108b'),
 ('piston','38224e','b444ff'), ('fang','224642','48ef72'),
 ('gill','352372','776aff'), ('prism','176356','12fdda')
]
seam=material('Inset trace','f00040',.13,.21,1)
lens=material('Crystal heart','f00040',.2,.18,3)
filament=material('White heat','fffcfa',.12,.21,6)
joints=[]
@contextmanager
def hinge(pivot,pose):
    old=set(root.children)
    yield
    parts=set(root.children)-old
    o=bpy.data.objects.new('Slide',None);scene.collection.objects.link(o)
    o.parent=root;o.location=pivot
    for item in parts:
        item.parent=o;item.location-=Vector(pivot)
    joints.append((o,Vector(pivot),pose))
def slab(m,points,z,h=.12,s=1,b=.038):
    return panel(m,points,z,h,s,b)
def diamond(m,x,y,z,w,h,r):
    body(m,[(x-w,.012,.015),(x-w*.38,h,r),(x+w*.38,h,r),(x+w,.012,.015)],y,z,8,.015)
def bed():
    diamond(dark,0,0,-.26,3.24,1.831,.365)
    diamond(shell,0,0,.043,2.984,1.47,.167)
    diamond(dark,0,0,.19,2.67,1.321,.197)
    diamond(lens,0,0,.357,2.46,1.034,.237)
    diamond(filament,0,0,.554,1.61,.526,.126)
    for s in [-1,1]:
        for m,k,r in [(graphite,2.745,.446),(iron,2.788,.345),(bronze,2.83,.201)]:
            collar(m,s*k-.216,s*k+.216,r,0,.127)
def piston():
    for s in [-1,1]:
        with hinge((0,1.13*s,.7),lambda p,s=s:((-s*.59*p,0,.064*s*p),(.46*p,s*1.1*p,.165*p))):
            slab(graphite,[(-3.306,0),(-2.19,1.54),(.396,1.921),(2.846,.958),(3.16,0)],.689,.403,s,.118)
            slab(iron,[(-3.07,.13),(-2.12,1.427),(.413,1.819),(2.674,.94),(2.986,.132)],1.078,.222,s,.065)
            slab(shell,[(-2.48,.174),(-1.758,1.24),(.393,1.48),(2.241,.815),(1.69,.174)],1.31,.183,s)
            slab(dark,[(-1.87,.353),(-1.278,.927),(.727,1.065),(1.657,.359)],1.505,.117,s)
            slab(seam,[(-1.565,.446),(-1.183,.705),(.794,.795),(1.187,.45)],1.635,.065,s)
            slab(silver,[(-3.082,.162),(-2.109,1.414),(.302,1.802),(-1.966,1.056)],1.32,.122,s)
            for x in [1.616,2.148]:
                slab(bronze,[(x,.112),(x+.213,.59),(x+.475,.61),(x+.244,.13)],1.323,.086,s)
def fang():
    for s in [-1,1]:
        with hinge((1.63,.55*s,.72),lambda p,s=s:((s*.352*p,.129*p,-s*.353*p),(.197*p,s*.57*p,.068*p))):
            slab(dark,[(-3.522,0),(-1.31,1.763),(1.41,1.578),(3.199,.571),(2.681,.025)],.684,.312,s,.099)
            for i in range(3):
                x=-3.424+1.278*i;y=[1.644,1.906,1.537][i];z=1.017+.26*i
                slab(shell,[(x,.065),(x+1.863,y),(x+3.398,.671),(x+2.679,.059)],z,.242,s,.076)
                slab(iron,[(x+.144,.128),(x+1.894,y),(x+3.304,.667),(x+1.709,y*.647)],z+.237,.096,s)
                slab(seam,[(x+.267,.104),(x+1.778,y*.566),(x+1.485,.258)],z+.265,.069,s,.012)
                slab(silver,[(x+.039,.076),(x+1.855,y),(x+1.62,y*.678)],z+.352,.049,s,.011)
def prism():
    for s in [-1,1]:
        for j in [-1,1]:
            def pose(p,s=s,j=j):
                return (s*p*.438,-j*p*.38,s*j*p*.48),(j*.364*p,s*.585*p,.038*p)
            with hinge((j*1.465,s*.728,.746),pose):
                v=[(x*j,y*s,z) for x,y,z in [(0,0,.73),(3.215,.08,.723),(2.06,1.347,.78),(.32,1.894,.742),(1.29,.756,1.907)]]
                for m,f in [(shell,(0,1,4)),(alloy,(1,2,4)),(iron,(2,3,4)),(shell,(3,0,4)),(dark,(3,2,1,0))]:
                    mesh('Facet',v,[f if s*j>0 else f[::-1]],m,0)
                slab(seam,[(j*.12,.08),(2.832*j,.117),(1.52*j,.346)],1.172,.047,s,.012)
                slab(silver,[(j*.207,1.817),(j*1.074,.878),(j*1.752,1.286)],1.261,.093,s)
def gill():
    for s in [-1,1]:
        for i in range(4):
            x=-2.79+1.524*i;y=[1.021,1.907,1.854,1.151][i]
            def pose(p,s=s,i=i):
                v=max(0,min(1,p*1.18-i*.06))
                return (s*.456*v,.268*v,s*.29*v),(.326*v,s*(.98+.044*i)*v,.29*v)
            with hinge((x,y*.53*s,.715),pose):
                z=.718+.189*i
                slab(graphite,[(x-.574,0),(x+.19,y*.887),(x+1.591,y),(x+1.24,.116)],z,.322,s,.095)
                slab(shell,[(x-.48,.107),(x+.292,y*.866),(x+1.478,y*.968),(x+1.115,.16)],z+.33,.157,s)
                slab(silver,[(x-.29,.254),(x+.26,y*.941),(x+1.497,y),(x+.499,y*.736)],z+.493,.095,s)
                slab(seam,[(x-.287,.127),(x+.704,y*.625),(x+.462,.166)],z+.5,.087,s,.023)
for i,(family,steel,energy) in enumerate(schemes):
    if 'sample' in args and i not in [0,2,3,4]:continue
    for obj in list(root.children_recursive)[::-1]:bpy.data.objects.remove(obj,do_unlink=True)
    joints.clear()
    tint(shell,steel);tint(lens,energy);tint(seam,energy)
    bed();globals()[family]()
    for f in ([0,8,31] if 'sample' in args else range(32)):
        p=(f%16)/15;live=f>=16
        for o,pivot,fn in joints:
            rot,move=fn(p);o.location=pivot+Vector(move);o.rotation_euler=rot
        for m,power in [(seam,.36+p*2),(lens,3.9 if live else .04),(filament,8 if live else 0)]:
            m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=power
        tint(lens,energy if live else '250f24')
        tint(filament,'edffff' if live else '110b19')
        scene.render.filepath=os.path.join(out,'%02d-%02d.png'%(i,f))
        if not os.path.exists(scene.render.filepath):bpy.ops.render.render(write_still=True)
