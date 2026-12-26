"""Blender 4.3: blender -b -t 8 -P tools/build-fighter.py -- /tmp/frames [sample]"""
import bpy, sys, math, os
from mathutils import Vector
from math import pi, sin, cos
args=sys.argv[sys.argv.index('--')+1:]
out=os.path.abspath(args[0])
os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.max_bounces=2
scene.cycles.use_denoising=False
scene.render.resolution_x=480
scene.render.resolution_y=336
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.use_persistent_data=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
world=bpy.data.worlds.new('Sky')
scene.world=world
world.color=(.24,.32,.52)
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
# Centre spine and protective nose.
body(graphite,[(-2.64,.39,.37),(-1.85,.6,.48),(-.42,.63,.43),(1.45,.49,.32),(3.19,.115,.09),(3.37,.025,.04)],n=10,b=.05)
body(paint,[(-1.68,.42,.43),(-.38,.61,.5),(1.76,.46,.33),(3.13,.13,.13),(3.26,.024,.065)],z=.065,n=10,b=.03)
body(alloy,[(2.81,.205,.174),(3.42,.015,.04)],z=.04,n=10)
body(dark,[(-.21,.35,.15),(.35,.48,.36),(1.52,.4,.325),(2.42,.16,.055)],z=.35,n=12)
body(glass,[(-.11,.18,.035),(.23,.38,.26,.11),(.66,.423,.32,.13),(1.28,.37,.3,.09),(1.93,.235,.17),(2.31,.10,.025,-.1)],z=.417,n=20,b=0,smooth=True)
body(ceramic,[(-1.75,.31,.22),(-.84,.34,.26),(-.09,.32,.19),(.20,.33,.09)],z=.42,n=10)
body(paint,[(-1.71,.28,.18),(-.55,.288,.184),(.08,.079,.08)],z=.533,n=10)
panel(glow,[(-1.58,-.04),(-.56,-.04),(-.44,0),(-.56,.04),(-1.58,.04)],.71,.018,b=.005)
# Central reactor.
for m,x1,x2,r in [(dark,-3.03,-2.19,.435),(alloy,-2.82,-2.44,.47),(glow,-2.91,-2.82,.447),(graphite,-2.61,-2.52,.484),(stripe,-2.48,-2.42,.485),(glow,-3.11,-3.01,.345),(white,-3.15,-3.09,.238)]:
    collar(m,x1,x2,r)
for s in [-1,1]:
    # Swept main plane and separate leading edge. Thin stripes remain visible at play size.
    blade(graphite,[(-2.61,2.25),(-1.94,2.25),(1.64,.32),(-1.08,.33)],s,-.19,.19,.038)
    blade(paint,[(-2.4,2.17),(-1.92,2.17),(1.42,.385),(-.81,.46)],s,.015,.102,.026)
    blade(ceramic,[(-1.92,2.17),(-1.78,2.17),(1.55,.365),(1.21,.397)],s,.13,.047)
    blade(stripe,[(-2.34,2.1),(-1.91,2.1),(-1.02,1.62),(-1.88,1.62)],s,.124,.038)
    blade(graphite,[(-1.83,1.56),(-.934,1.56),(-.79,1.48),(-1.76,1.48)],s,.13,.046)
    blade(glow,[(-2.48,2.205),(-1.84,2.205),(-1.72,2.138),(-2.41,2.138)],s,.157,.04,.009)
    blade(dark,[(-1.63,1.35),(-1.16,1.35),(-.41,.82),(-1.24,.8)],s,.14,.055)
    for j in range(3):
        y=.95+j*.123;x=-1.28-j*.09
        blade(glow if j==2 else alloy,[(x,y),(x+.36,y),(x+.27,y+.056),(x-.048,y+.056)],s,.195,.02,.006)
    # Lower stabilizer and secondary motor.
    blade(graphite,[(-3.03,1.21),(-2.43,1.27),(-.69,.52),(-1.92,.37)],s,-.14,.146)
    blade(paint,[(-2.96,1.197),(-2.43,1.23),(-1.14,.68),(-2.04,.66)],s,.015,.097)
    y=.654*s
    body(graphite,[(-2.62,.226,.21),(-1.59,.344,.327),(-.62,.33,.289),(.91,.12,.14)],y,.13,b=.03)
    body(paint,[(-2.29,.215,.166),(-1.52,.306,.27),(-.38,.265,.24),(.83,.083,.068)],y,.259,b=.029)
    for m,x1,x2,r in [(alloy,-2.65,-2.35,.227),(dark,-2.73,-2.63,.227),(glow,-2.805,-2.73,.182),(white,-2.87,-2.79,.11),(stripe,-2.42,-2.34,.244)]:
        collar(m,x1,x2,r,y,.13)
    panel(ceramic,[(-2.03,.62),(-1.54,.764),(-.37,.70),(-.02,.61),(-1.44,.548)],.513,.047,s)
    panel(glow,[(-1.85,.643),(-1.55,.70),(-.62,.66),(-1.45,.607)],.56,.019,s,.009)
    # Twin nose rails and short dorsal fins.
    panel(paint,[(.14,.46),(.67,.616),(2.86,.173),(1.47,.39)],.256,.083,s)
    panel(stripe,[(.57,.576),(.67,.636),(2.78,.182),(2.4,.197)],.35,.03,s,.009)
    panel(glow,[(.81,.418),(1.54,.354),(1.29,.425),(.82,.46)],.527,.021,s,.005)
    panel(dark,[(-2.25,.46),(-1.65,.64),(-.5,.472),(-1.61,.307)],.411,.103,s)
    v=[(x,s*(y+k),z) for k in [-.046,.046] for x,y,z in [(-1.96,.476,.45),(-2.57,.804,1.04),(-2.07,.804,1.04),(-.79,.448,.47)]]
    mesh('Vane',v,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],paint,.028)
    panel(stripe,[(-2.53,.76),(-2.11,.76),(-2.06,.843),(-2.57,.843)],1.035,.032,s,.008)
    # Black intake cuts and wing-root fairings.
    panel(dark,[(-1.83,.49),(-1.41,.60),(-.18,.526),(.12,.43),(-1.28,.36)],.48,.053,s)
    panel(alloy,[(-1.67,.45),(-1.24,.535),(-.45,.481),(-1.21,.402)],.54,.027,s)
    for j in range(3):
        x=-1.46+j*.17
        panel(graphite,[(x,.41),(x+.094,.55),(x+.18,.533),(x+.088,.40)],.564,.024,s,.006)
    blade(graphite,[(.63,.742),(-.86,1.52),(-1.02,1.52),(.50,.74)],s,.16,.034,.006)
    blade(alloy,[(-1.15,1.577),(-1.87,1.95),(-1.84,1.97),(-1.06,1.59)],s,.185,.02,.005)
    blade(stripe,[(-.34,.84),(-.64,1.184),(-.43,1.092),(-.23,.88)],s,.143,.024,.005)
    panel(dark,[(1.01,.402),(1.42,.389),(2.33,.244),(1.33,.47)],.385,.028,s,.006)
    panel(glow,[(1.09,.421),(1.4,.392),(1.82,.327),(1.32,.444)],.417,.023,s,.004)
    panel(graphite,[(-1.8,.30),(-1.54,.39),(-.38,.295),(-1.54,.243)],.573,.039,s)
    panel(stripe,[(-1.34,.265),(-.57,.224),(-.47,.257),(-1.16,.311)],.60,.04,s)
# Distinct squadron bars, paired by paint scheme.
marks=[]
for j in range(3):
    x=-1.98+j*.19
    marks.append([blade(stripe,[(x,1.68),(x+.128,1.68),(x+.63,1.10),(x+.475,1.10)],s,.204,.028,.007) for s in (-1,1)])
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
area((3,4,6),(1,.94,.84),555,3.6)
area((-3,-4,3),(.42,.68,1),224,3)
area((-2,3,-2),(.29,.66,1),820,3)
area((4,-2,5),(.86,.94,1),142,1.1)
bpy.ops.object.camera_add()
camera=scene.camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=7.32
point(camera,(0,-3,13))
colors=[('055bea','fbb338','09cbff','043666'),('fe172b','fff1c3','ff3509','501224'),('00ca83','102735','11ff91','054749'),('ffc009','2c2034','ff8e00','672118'),('8520fe','ff4eb7','cb29ff','30068a'),('fbfbff','ef1b21','44bbff','123892'),('ff268a','26f9f7','ff1899','261266'),('101a31','ffc534','ffb70a','ff7712')]
for row,scheme in enumerate(colors):
    for j,mark in enumerate(marks):
        for obj in mark:obj.hide_render=j>=row%4
    for m,h in zip([paint,stripe,glow,glass],scheme):tint(m,h)
    for i in ([0,8,16] if len(args)>1 else range(17)):
        root.rotation_euler[0]=math.radians((i-8)*4.4)
        scene.render.filepath=os.path.join(out,'%d-%02d.png'%(row,i))
        if not os.path.exists(scene.render.filepath):bpy.ops.render.render(write_still=True)
    if len(args)>1:break
