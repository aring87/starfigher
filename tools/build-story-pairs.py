"""blender -b -t 8 -P tools/build-story-pairs.py -- /tmp/story [sample]"""
import os, sys, runpy
from pathlib import Path
folder=Path(sys.argv[sys.argv.index('--')+1]).resolve()
sample='sample' in sys.argv
sys.argv=sys.argv[:sys.argv.index('--')+1]+[str(folder),'-']
# Reuse the game's modeling and lighting library without selecting fleet exports.
lib=runpy.run_path(str(Path(__file__).with_name('build-enemy-fleet.py')))
globals().update({k:v for k,v in lib.items() if not k.startswith('_')})
camera.data.ortho_scale=8.6
scene.cycles.samples=7
scene.render.resolution_x=scene.render.resolution_y=240
def ring(m,x,y,z,r,t,flat=1,n=36):
    vs=[];faces=[]
    for i in range(n):
        a=i*2*pi/n
        for k in range(8):
            b=k*pi/4
            vs.append((x+cos(a)*(r+t*cos(b)),y+sin(a)*(r+t*cos(b))*flat,z+t*sin(b)))
            p=i*8+k;q=i*8+(k+1)%8
            faces.append((p,(p+8)%(n*8),(q+8)%(n*8),q))
    return mesh('Bezel',vs,faces,m,0,True)
def heart(r):
    gem(dark,0,0,.52,r*1.1,r*1.1,.32)
    for j,m in enumerate([alloy,dark,bronze,graphite,inlay]):
        ring(m,0,0,.62+j*.058,r*(1-.085*j),.081 if j<4 else .046)
    gem(glass,0,0,.79,.68*r,.68*r,.22)
    with joint('Iris lamp',(0,0,.975),lambda a,u:((0,0,0),(0,0,0),(.75+u*.25,)*3)):
        gem(core,0,0,.975,.52*r,.55*r,.14)
        gem(white,-.08,0,1.09,.23*r,.31*r,.077)
    for s in [-1,1]:
        with joint('Shutter',(0,s*r,1.12),lambda a,u,s=s:spin(a=s*u*.36,y=s*r*.38*u)):
            panel(shell,[(-.85*r,.54*r),(-.23*r,.09*r),(.42*r,.19*r),(.87*r,.54*r),(.19*r,.89*r),(-.42*r,.88*r)],1.118,.09,s,.035)
            panel(bronze,[(-.81*r,.55*r),(-.21*r,.08*r),(.53*r,.23*r),(-.23*r,.25*r)],1.217,.042,s)
def glasswing():
    body(graphite,[(-3.44,.03,.08),(-1.47,.85,.6),(.42,1.05,.62),(1.91,.51,.4),(2.53,.08,.12)])
    for i in range(5):
        x=-2.52+i*.32
        collar([silver,bronze,inlay,iron,alloy][i],x,x+.19,.45+i*.106)
    for s in [-1,1]:
        for j in range(3):
            m=.52*j
            with joint('Feather',(-.8+m,s*.57,.02),lambda a,u,j=j,s=s:spin(.18*s*sin(a-j*.4),.055*cos(a),s*(.06*sin(a-j*.45)+u*.11))):
                x=-1.94+j*.97;y=3.76-.48*j
                blade(graphite,[(x,.42),(x+.28,y*.68),(x+1.22,y),(x+2.8,y-.16),(x+1.52,1.09),(x+1.02,.35)],s,.07-j*.16,.2,.05)
                blade(shell,[(x+.08,.65),(x+.39,y*.68),(x+1.29,y-.09),(x+2.56,y-.2),(x+1.06,.8)],s,.29-j*.16,.15,.045)
                blade(glass,[(x+.38,1.15),(x+.52,y*.67),(x+1.39,y-.22),(x+2.26,y-.24),(x+1.07,1.12)],s,.45-j*.16,.086)
                blade(inlay,[(x+.52,1.36),(x+.58,y*.66),(x+1.4,y-.24),(x+1.93,y-.26),(x+1.36,y-.42)],s,.555-j*.16,.044)
                blade(bronze,[(x+.13,.69),(x+.31,y*.66),(x+1.19,y-.09),(x+.47,y*.64)],s,.49-j*.16,.068)
                eye(x+.72,s*1.62,.65-j*.16,.206)
        engine(2.34,s*.68,.05,.465,1.25,s)
        panel(alloy,[(-2.85,.2),(-1.11,1.02),(.97,.8),(1.99,.33),(-.71,.44)],.62,.11,s)
        panel(shell,[(-2.82,.17),(-1.29,.88),(-.21,.66),(-1.1,.43)],.75,.08,s)
        for j in range(4):gem(inlay,1.12+j*.24,s*(.67-.076*j),.69,.065,.154,.053)
    heart(.94)
def spool():
    with joint('Loom',(0,0,0),lambda a,u:spin(c=a)):
        for r,m in [(2.55,graphite),(2.35,bronze),(1.98,core),(1.81,iron)]:ring(m,0,0,0,r,.094)
        for i in range(6):
            a=i*pi/3
            with joint('Spoke',(0,0,0),lambda b,u,a=a:spin(c=a)):
                body(shell,[(.43,.32,.226),(1.52,.464,.315),(2.7,.29,.26),(3.65,.035,.038)])
                gem(bronze,2.33,0,.29,.58,.379,.118)
                gem(core,2.39,0,.4,.35,.22,.07)
                gem(white,2.36,0,.47,.173,.096,.04)
    heart(1.2)
def lodestar():
    body(dark,[(-2.2,.31,.284),(-.63,1.55,.44),(1.71,1.26,.38),(2.82,.61,.32)])
    engine(2.64,0,.01,.71,1.12)
    for s in [-1,1]:
        for j in range(4):
            with joint('Pole',(.4,.94*s,.01),lambda a,u,j=j,s=s:spin(.158*s*sin(a+.51*j),0,s*(.065*cos(a+.72*j)-.131*u))):
                x=-3.49+.56*j;y=.91+j*.62;z=.16-.13*j
                blade(iron,[(x,y-.27),(x+.74,y+.51),(.32,y+.28),(2.74-j*.15,.77),(1.37,.47),(-.41,y-.31)],s,z,.26,.062)
                blade(shell,[(x+.11,y-.18),(x+.88,y+.36),(.26,y+.24),(2.53-j*.15,.77),(1.44,.668),(-.31,y-.16)],s,z+.28,.12,.041)
                blade(bronze,[(x,y-.23),(x+.82,y+.46),(x+1.12,y+.34),(x+.64,y+.15)],s,z+.42,.08)
                blade(core,[(x+.28,y-.129),(-.14,y-.09),(.61,y-.287),(x+.98,y+.058)],s,z+.431,.037)
                gem(iron,x+1.27,s*y,z+.72,.25,.242,.15)
                eye(x+1.27,s*y,z+.79,.15)
        for i in range(4):
            x=1.17+.327*i
            collar([alloy,shell,inlay,bronze][i],x,x+.214,.45,.63*s,.38)
        tube(bronze,[(1.76,.68*s,.26),(.84,1.58*s,.41),(-.125,1.488*s,.55),(-1.18,.55*s,.44)],[.194,.181,.163,.136])
        tube(inlay,[(1.76,.68*s,.46),(.84,1.58*s,.605),(-.125,1.488*s,.724),(-1.18,.55*s,.575)],[.038]*4)
    for i in range(3):collar([bronze,inlay,alloy][i],-2.097+i*.23,-1.92+i*.23,.46+.11*i)
    heart(1.195)
def coil():
    for s in [-1,1]:
        for i in range(3):
            x=-2.85+i*1.4
            with joint('Clamp',(x+.84,.56*s,0),lambda a,u,i=i,s=s:spin(c=.18*s*sin(a+.7*i),y=.32*s*u)):
                blade(graphite,[(x,.34),(x+.44,2.39),(x+1.56,3.12),(x+1.09,1.47),(x+1.8,.43)],s,.01,.34,.06)
                blade(shell,[(x+.11,.44),(x+.54,2.29),(x+1.51,3.04),(x+.966,1.41),(x+1.55,.53)],s,.38,.14)
                blade(core,[(x+.33,.76),(x+.62,2.23),(x+1.31,2.78),(x+.722,1.48)],s,.55,.075)
                eye(x+.63,s*1.12,.767,.29)
    for i in range(10):collar([bronze,shell,alloy,inlay,shell][i%5],-2.77+.55*i,-2.29+.55*i,.73)
    heart(1.05)
joints=lib['joints'];strands=lib['strands']
for i,fn in enumerate([glasswing,spool,lodestar,coil]):
    for obj in list(root.children_recursive)[::-1]:bpy.data.objects.remove(obj,do_unlink=True)
    joints.clear()
    tint(shell,['145677','176d80','6f1c3b','782343'][i])
    for m in [inlay,core,plasma]:tint(m,['00cbff','1bffb9','ff4626','ff22aa'][i])
    fn()
    for frame in ([0,12] if sample else range(24)):
        a=frame*pi/12;u=.5-.5*cos(a)
        for o,pivot,pose in joints:
            rot,offset,scale=pose(a,u);o.location=pivot+Vector(offset);o.rotation_euler=rot;o.scale=scale
        core.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.45+4*u
        scene.render.filepath=str(folder/('%d-%02d.png'%(i,frame)))
        if not os.path.exists(scene.render.filepath):bpy.ops.render.render(write_still=True)
