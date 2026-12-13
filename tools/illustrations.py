"""Generate Briqéo's original miniature illustrations. Blender 4.3+, CPU.
Run from project root: blender -b -t 4 -P tools/illustrations.py -- shop car ...
No marketplace assets, branded images or set models are used.
"""
import bpy, math, sys, os
from mathutils import Vector
from math import radians
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
C = {'ivory':'fff7df','white':'f9fcff','mustard':'f7ae14','lemon':'ffdc29','orange':'ff711e','tangerine':'f74419','red':'da2727','darkred':'9b2016','pink':'ff7799','peach':'ffc5a4','blue':'1375df','sky':'76c4ff','ice':'c1e9fa','marine':'0743a2','dark':'0f2a4c','win':'216287','glass':'55bbd5','black':'172436','tire':'182132','brown':'ad6035','wood':'de9059','tan':'f5c99c','sand':'e4b46c','grey':'aab9cf','slate':'5a7287','green':'179668','leaf':'73cd3e','lime':'b1e44e','forest':'006857','menthe':'55deba','violet':'7d4fde','lavender':'bbaaff','fuchsia':'de369a'}
def linear(c): c=c/255; return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def rgb(v): return tuple(linear(int(v[i:i+2],16)) for i in [0,2,4])
def material(v):
    mat=bpy.data.materials.get(v)
    if mat: return mat
    mat=bpy.data.materials.new(v); mat.use_nodes=True; sh=mat.node_tree.nodes.get('Principled BSDF')
    sh.inputs['Base Color'].default_value=(*rgb(C.get(v,v)),1)
    sh.inputs['Roughness'].default_value=.31
    sh.inputs['Specular IOR Level'].default_value=.32
    return mat
geom={}
def shape(kind,x,y,z,w,d,h,c,b=.05,r=(0,0,0)):
    key=(kind,w,d,h,c,b)
    if key not in geom:
        if kind=='cube': bpy.ops.mesh.primitive_cube_add(size=1)
        elif kind=='cone': bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.5,radius2=.2,depth=1)
        else: bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.5,depth=1)
        ob=bpy.context.object; ob.scale=(w,d,h)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        if b:
            bev=ob.modifiers.new('Edges','BEVEL');bev.width=min(w*.24,d*.24,h*.24,b);bev.segments=3
            nm=ob.modifiers.new('Normals','WEIGHTED_NORMAL');nm.keep_sharp=True
        ob.data.materials.append(material(c));geom[key]=ob
    else:
        ob=geom[key].copy()
        bpy.context.collection.objects.link(ob)
    ob.location=(x,y,z);ob.rotation_euler=tuple(radians(a) for a in r)
    return ob
def block(x,y,z,w,d,h,c,b=.055,r=(0,0,0)): return shape('cube',x,y,z+h/2,w,d,h,c,b,r)
def cyl(x,y,z,diam,h,c,b=.04,r=(0,0,0)): return shape('cyl',x,y,z+h/2,diam,diam,h,c,b,r)
def brick(x,y,z,w,d,h,c,stud=True):
    block(x,y,z,w-.025,d-.025,h-.015,c)
    if stud:
        for i in range(w):
            for j in range(d):
                cyl(x+i-(w-1)/2,y+j-(d-1)/2,z+h-.02,.61,.2,c,b=.032)
def plant(x,y,z,scale=1,pl='tangerine'):
    cyl(x,y,z,.93*scale,.72*scale,pl);cyl(x,y,z+.55*scale,1.08*scale,.26*scale,pl)
    for dx,dy,dz,cl in [(-.33,.07,.87,'green'),(.29,-.06,1.02,'leaf'),(0,.15,1.52,'green')]:
        xx,yy,zz=x+dx*scale,y+dy*scale,z+dz*scale
        cyl(xx,yy,zz,.78*scale,.68*scale,cl);cyl(xx,yy,zz+.65*scale,.46*scale,.16*scale,cl)
def parcel(x,y,z,s=1):
    block(x,y,z,1.7*s,1.45*s,1.36*s,'wood');block(x,y,z+1.12*s,1.74*s,1.49*s,.26*s,'sand')
    block(x-.16*s,y,z+.88*s,.29*s,1.51*s,.53*s,'ivory',.014)
    block(x+.28*s,y-.731*s,z+.26*s,.59*s,.05,.38*s,'white',.015)
def shop():
    brick(.35,.15,0,10,7,.38,'sky',False);brick(.35,.15,.38,10,7,.34,'ice',False)
    for y in [-2.84,-1.84]:
        for x in [-4.15,-3.15,-2.15,-1.15,-.15,.85,1.85,2.85,3.85,4.85]:
            if y<-2.5 or x>3: cyl(x,y,.71,.61,.16,'ice')
    for i in range(4): brick(-.3,1,.72+i*1.1,8,4,1.1,'ivory' if i>0 else 'orange',False)
    for i in range(4):
        for j in range(2): brick(3.69,j*2.0,.72+i*1.1,1,2,1.1,'orange' if i==0 else 'mustard',False)
    # Store window with a warm display counter, and a glazed door.
    block(-1.88,-1.1,1.64,4.05,.25,2.87,'dark')
    block(-1.88,-1.29,1.85,3.76,.18,2.49,'win')
    for a in [-2.8,-1.05]:
        block(a,-1.39,2.08,1.53,.1,2.17,'glass');block(a-.46,-1.45,3.0,.18,.06,1.04,'ice',.023,(0,29,0))
    block(-1.91,-1.43,1.85,.17,.13,2.48,'dark')
    block(-1.87,-1.49,1.55,4.33,.86,.27,'white')
    parcel(-2.76,-1.63,1.82,.58)
    brick(-1.26,-1.64,1.83,1,1,.71,'red')
    block(1.76,-1.17,.73,2.27,.23,3.86,'dark');block(1.76,-1.34,.83,1.9,.18,3.7,'blue')
    block(1.76,-1.49,1.95,1.48,.13,2.17,'glass');block(1.76,-1.51,1.08,1.49,.12,.59,'marine')
    cyl(1.08,-1.68,1.69,.29,.27,'lemon',.046,(90,0,0))
    block(1.66,-1.64,.72,2.62,1.04,.21,'white')
    brick(-.05,1,5.1,9,5,.53,'orange',False)
    brick(-.05,1,5.63,9,5,.44,'ivory',True)
    # Alternating awning slats, rounded valance.
    for i in range(9):
        x=-4.05+i;cl='tangerine' if i%2==0 else 'white'
        block(x,-1.91,4.74,.989,1.71,.31,cl,.05,(22,0,0))
        block(x,-2.67,4.11,.989,.33,.56,cl,.055)
        cyl(x,-2.69,4.0,.98,.35,cl,.05,(90,0,0))
    # Oversized shop sign: a two-by-three sunny brick.
    block(-.35,.17,6.15,3.6,.89,.34,'marine')
    brick(-.35,.16,6.49,4,2,1.35,'lemon');brick(2.84,1.86,6.1,2,2,.75,'orange')
    plant(4.32,-1.66,.72,1.16,'blue')
    parcel(-3.9,-2.13,.77,.94);parcel(-2.4,-2.36,.74,.72);plant(-4.83,1.9,.67,.91,'blue')
def wheel(x,y,z,s):
    for yy,rr,len1,col in [(0,1.5,.67,'tire'),(.03,1.00,.72,'grey'),(.05,.6,.77,'ivory')]:
        shape('cyl',x,y+yy*(1 if y>0 else -1),z,rr*s,rr*s,len1*s,col,.065,(90,0,0))
def car(col='tangerine',van=False):
    for xx in [-2.15,2.15]:
        for yy in [-1.52,1.52]:wheel(xx,yy,1,1.3)
    brick(0,0,.73,7,3,.57,'dark',False);brick(0,0,1.30,7,3,.96,col,False)
    if van:
        brick(-1,0,2.25,5,3,1.93,'white',False);brick(1.98,0,2.25,1,3,1.7,'glass',False)
        brick(-.52,0,4.14,6,3,.37,col)
        for i in [-2.57,-1.16,.25]:
            block(i,-1.54,2.61,1.15,.14,1.18,'win');block(i,-1.63,2.73,.92,.1,.94,'glass')
        brick(.69,0,4.64,3,2,.65,'lemon')
    else:
        brick(-.67,0,2.25,3,3,1.14,'win',False);brick(-.67,0,3.39,3,3,.38,col)
        for i in [-1.36,0]: block(i,-1.53,2.38,1.09,.1,.84,'glass')
        block(1,0,2.15,.48,2.9,1.3,'glass',.1,(0,-26,0));brick(2.44,0,2.22,2,3,.36,col)
    for yy in [-1,1]: block(3.48,yy,1.47,.15,.72,.56,'lemon')
    block(3.45,0,1.23,.25,1.34,.47,'dark'); block(3.48,0,.86,.37,3,.3,'white')
def train():
    brick(0,0,.62,8,3,.5,'dark',False);brick(0,0,1.12,8,3,.91,'green',False);brick(0,0,2.03,8,3,.39,'mustard',False)
    brick(-1,0,2.42,6,3,1.66,'green',False);brick(-1,0,4.08,6,3,.38,'grey')
    for xx in [-2.95,-1.2,.7]:block(xx,-1.54,2.67,1.32,.19,1.14,'glass')
    block(2.02,0,2.57,.14,2.53,1.28,'win');brick(2.95,0,2.4,2,3,.5,'green')
    for x in [-3,-1.6,1.6,3]:wheel(x,-1.38,.66,.85)
    for y in [-.89,.89]: block(4.0,y,1.64,.16,.71,.52,'lemon')
def castle():
    brick(0,0,0,8,5,.36,'leaf');brick(0,.35,.38,6,3,3.4,'tan')
    for x in [-2.6,2.6]:
        for j in range(5): brick(x,0,.37+.98*j,2,3,.98,'grey' if j%2==0 else 'ice',False)
        for y in [-1,1]:brick(x,y,5.25,2,1,.74,'slate')
        block(x,-1.55,3,.5,.18,1.33,'dark')
    block(0,-1.21,.38,2.2,.17,2.51,'brown');block(0,-1.41,.4,.14,.12,2.46,'wood')
    cyl(-2.6,.3,5.27,.15,2.98,'dark');block(-1.78,.27,7.16,1.58,.16,1.02,'tangerine')
def tower():
    brick(0,0,0,5,5,.55,'sky');brick(-.35,-.3,.55,4,3,.83,'grey')
    for j in range(6):cyl(0,0,1.36+j,3-.23*j,1.0,'white' if j//2%2==0 else 'tangerine')
    cyl(0,0,7.31,2.8,.4,'dark');cyl(0,0,7.7,1.8,1.35,'lemon');cyl(0,0,9.05,2.42,.41,'red')
    cyl(0,0,9.44,1.38,.43,'red');cyl(0,0,9.85,.74,.4,'dark')
    plant(-1.55,-1.56,1.19,.67,'forest')
def flowers(tree=False):
    if tree:
        brick(0,0,.32,6,4,.78,'dark',False);brick(0,0,1.13,5,3,.42,'brown')
        for x,z in [(0,1.45),(-.49,2.55),(.24,3.64)]:brick(x,0,z,2,1,1.1,'brown',False)
        for x,y,z in [(-2,.53,3.35),(1.6,-.6,4.05),(-.9,-1,4.72),(1,.31,5.63),(-.87,.33,5.96)]:
            brick(x,y,z,3,2,1,'green');brick(x,y,z+1.1,2,2,.49,'leaf')
    else:
        cyl(0,0,.13,3.47,2.17,'sky');cyl(0,0,2.12,3.78,.54,'ice')
        for i in range(3):
            x=(i-1)*1.66; y=i*.35-.36; z=[5.62,7.17,5.04][i]
            block(x/2,y,2.51,.26,.26,z-2.37,'forest',.04,(0,(i-1)*27,0))
            for j in range(5):
                a=j*2*math.pi/5;shape('cyl',x+math.sin(a)*.75,y,z+math.cos(a)*.75,1.13,1.13,.64,'white' if i else 'pink',.06,(90,0,0))
            shape('cyl',x,y-.45,z,.93,.93,.67,'fuchsia' if i else 'mustard',.07,(90,0,0))
        for x in [-1.65,1.65]:block(x,-.25,2.92,2.24,1.05,.39,'green',.1,(0,-14*x,0))
def rocket():
    cyl(0,0,0,2.38,1.08,'black');cyl(0,0,1.06,2.72,1.15,'orange');cyl(0,0,2.22,2.75,4.16,'white')
    cyl(0,0,6.37,2.73,.61,'marine');shape('cone',0,0,8.05,2.79,2.79,2.18,'red');cyl(0,0,9.13,1.03,.47,'red')
    for x in [-1.61,1.61]:brick(x,0,.29,1,2,2.5,'blue');brick(x*.88,0,2.8,1,1,1.09,'blue')
    for yy,rr,c in [(-1.34,1.68,'marine'),(-1.5,1.17,'sky')]:shape('cyl',.15,yy,4.88,rr,rr,.31,c,.07,(90,0,0))
def lot():
    brick(-.21,-.1,.06,5,3,1.27,'blue');brick(-1.16,-.6,1.32,3,2,1.32,'red')
    brick(1.41,.26,1.32,2,3,1.25,'lemon');brick(-.5,-.4,2.63,3,2,1.24,'forest')
    brick(-.96,-.41,3.85,2,2,1.15,'orange')
def camera():
    brick(0,0,0,6,2,.49,'dark',False);brick(0,0,.49,6,2,2.65,'ivory',False)
    brick(0,0,3.11,6,2,.59,'dark');brick(-.65,0,3.69,2,2,.74,'black')
    for y,dm,cl in [(-1.21,3.1,'dark'),(-1.66,2.48,'slate'),(-1.96,2.08,'black'),(-2.22,1.53,'win')]:
        shape('cyl',.35,y,1.72,dm,dm,.55,cl,.065,(90,0,0))
    block(-2,-1.11,2.28,.93,.24,.63,'red');cyl(2.0,0,3.73,.92,.47,'orange')
def boat():
    brick(0,0,0,8,4,.38,'sky');brick(0,0,.37,6,2,1.25,'navy' if 'navy' in C else 'dark');brick(0,0,1.57,7,3,.52,'red')
    brick(-.52,0,2.1,4,2,.71,'white');brick(-.52,0,2.81,4,2,.85,'glass')
    brick(-.52,0,3.65,5,2,.31,'white');cyl(-1.4,0,4,.83,1.21,'orange');cyl(-1.4,0,5.17,.85,.42,'black')
    cyl(.46,0,4,.2,2.2,'dark');block(.96,0,5.3,1.02,.29,.8,'orange')
def house():
    brick(0,0,0,7,5,.49,'green');brick(0,0,.43,5,3,2.9,'ivory',False)
    for i in range(3): brick(0,0,3.32+i*.91,7-i*2,4,.91,'tangerine')
    block(-1.12,-1.51,.5,1.43,.25,2.31,'blue');block(1.11,-1.51,1.65,1.47,.25,1.22,'glass')
    plant(2.93,-1.37,.46,.99,'wood')
def logo():
    brick(0,0,0,3,2,1.1,'marine');brick(0,0,1.1,3,2,1.04,'orange');brick(-.49,0,2.14,2,2,1.11,'lemon')
def render(name,fn):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    geom.clear();fn();bpy.context.view_layer.update()
    sc=bpy.context.scene
    objs=[o for o in sc.objects if o.type=='MESH']
    pts=[o.matrix_world @ Vector(pt) for o in objs for pt in o.bound_box]
    camdata=bpy.data.cameras.new('I');camdata.type='ORTHO'
    cam=bpy.data.objects.new('Cam',camdata);sc.collection.objects.link(cam);sc.camera=cam
    direction=Vector((.56,-1,.64) if name=='shop' else (.57,-1,.62)).normalized();cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    rot=cam.rotation_euler.to_matrix();loc=[rot.inverted()@p for p in pts]
    a=Vector([min(p[k] for p in loc) for k in range(3)]);d=Vector([max(p[k] for p in loc) for k in range(3)])
    cam.location=rot@((a+d)/2)+direction*39
    camdata.ortho_scale=max(d[0]-a[0],d[1]-a[1])*1.04
    for p,s,e,col in [((-6,-9,16),7,2500,(1,.96,.91)),((9,-3,11),6,950,(.81,.9,1)),((0,8,13),5,1500,(.94,.97,1))]:
        l=bpy.data.lights.new('Softbox','AREA');l.energy=e;l.shape='DISK';l.size=s;l.color=col
        oo=bpy.data.objects.new('Softbox',l);sc.collection.objects.link(oo);oo.location=p;oo.rotation_euler=(Vector((0,0,2.5))-oo.location).to_track_quat('-Z','Y').to_euler()
    sc.world.use_nodes=True;bg=sc.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.82,.9,1,1);bg.inputs[1].default_value=.52
    sc.render.engine='CYCLES';sc.cycles.samples=80 if name=='shop' else 32;sc.cycles.use_denoising=False;sc.cycles.max_bounces=4
    sc.render.film_transparent=True;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=-.25
    sc.render.resolution_x=sc.render.resolution_y=900 if name=='shop' else 352;sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=93
    sc.render.filepath=os.path.abspath('dist/assets/'+name+'.webp');bpy.ops.render.render(write_still=True)
renders={'shop':shop,'car':car,'flowers':flowers,'train':train,'castle':castle,'van':lambda:car('menthe',True),'tree':lambda:flowers(True),'tower':tower,'rocket':rocket,'lot':lot,'camera':camera,'boat':boat,'house':house,'racer':lambda:car('lemon')}
for name,fn in renders.items():
    if not args or name in args: render(name,fn)
