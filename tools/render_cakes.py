import sys,time,math,random,bpy
sys.argv=[sys.argv[0]]+sys.argv[1:]
from cake_scene import *
import cake_scene as C
from mathutils import Vector,noise
H=.98;R=1.05
def cream(name,col,rough=.42,sss=.22,streak=.5,grain=0,coat=0,var=None):
    """Крем со следами шпателя: длинные горизонтальные штрихи плюс мелкая неровность."""
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];L=nt.links.new
    b.inputs['Base Color'].default_value=hexc(col);b.inputs['Roughness'].default_value=rough
    b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.08,.05,.03);b.inputs['Subsurface Scale'].default_value=.6
    b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.18;b.inputs['Specular IOR Level'].default_value=.4
    t=nt.nodes.new('ShaderNodeTexCoord');prev=None
    for scale,st,dist,det in (((1.1,1.1,9),streak,.05,3),((5,5,5),.22,.03,5),((60,60,60),grain,.01,2)):
        if not st: continue
        mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=scale;L(t.outputs['Object'],mp.inputs['Vector'])
        n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.6;n.inputs['Detail'].default_value=det;L(mp.outputs['Vector'],n.inputs['Vector'])
        bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=st;bp.inputs['Distance'].default_value=dist;L(n.outputs['Fac'],bp.inputs['Height'])
        if prev: L(prev.outputs['Normal'],bp.inputs['Normal'])
        prev=bp
    L(prev.outputs['Normal'],b.inputs['Normal'])
    return m
def body(m,amp=.012):
    """Коржи под кремом: чуть неровный бок и приподнятый край, как после шпателя."""
    pr=[(0,0),(R-.02,0),(R,.03)]+[(R,.03+(H-.12)*i/26) for i in range(1,27)]
    pr+=[(R-.07+.07*math.cos(a),H-.08+.08*math.sin(a)) for a in [i/9*math.pi/2 for i in range(1,10)]]
    pr+=[(R-.13,H-.006),(R-.2,H-.012)]+[((R-.2)*(1-i/14),H-.012) for i in range(1,15)]
    seg=256;v=[];k=len(pr)
    for i in range(seg):
        a=i/seg*2*math.pi
        for r,z in pr:
            q=Vector((math.cos(a)*1.3,math.sin(a)*1.3,z*7));e=noise.noise(q)*amp+noise.noise(q*.35)*amp*1.4 if r>R*.8 else noise.noise(Vector((r*math.cos(a)*2.2,r*math.sin(a)*5,3)))*amp*.45
            rr=r+(e if r>R*.8 else 0);zz=z+(noise.noise(Vector((math.cos(a)*2.4,math.sin(a)*2.4,9)))*amp*1.1 if z>H-.1 and r>R*.8 else (e if r<=R*.8 and z>.1 else 0))
            v.append((rr*math.cos(a),rr*math.sin(a),zz))
    f=[(i*k+j,((i+1)%seg)*k+j,((i+1)%seg)*k+j+1,i*k+j+1) for i in range(seg) for j in range(k-1)]
    o=mesh('cakebody',v,f,m);md=o.modifiers.new('s','SUBSURF');md.levels=md.render_levels=1;return o
def shells(m,rad,z,size,a0=0,a1=2*math.pi,seed=1):
    """Бортик, отсаженный звёздчатой насадкой."""
    rnd=random.Random(seed);p=[swirl(m,size,size*1.15,7) for _ in range(1)][0];p.location=(0,0,-60)
    n=int((a1-a0)*rad/(size*1.62))
    for i in range(n+(a1-a0<6.2)):
        a=a0+(a1-a0)*i/n;inst(p,(rad*math.cos(a)+rnd.uniform(-.006,.006),rad*math.sin(a)+rnd.uniform(-.006,.006),z),(rnd.uniform(-.1,.1),rnd.uniform(-.1,.1),rnd.random()*6),rnd.uniform(.93,1.06))
def ceramic():
    m=mat('ceramic','#efe7da',.16,coat=.7,bump=.02,bscale=3);g=mat('rim','#b98f45',.3,1)
    lathe([(0,-.62),(.62,-.62),(.64,-.6),(.5,-.55),(.2,-.46),(.14,-.34),(.18,-.16),(.5,-.075),(1.34,-.06),(1.4,-.035),(1.41,-.01),(1.39,.004),(1.34,-.004),(1.3,-.012),(0,-.012)],m,seg=192)
    lathe([(1.392,-.012),(1.416,-.012),(1.416,.002),(1.392,.008)],g,seg=192)
def calyx(m,p,s,rot):
    for i in range(6):
        l=leaf(m,.12*s);l.location=p;l.rotation_euler=(rot[0],rot[1]-.35,rot[2]+i*1.047)
def fruit(d,z):
    rnd=random.Random(11);bl=mat('blue2','#2b3358',.55,bump=.25,bscale=14,var='#56618c');ra=mat('rasp','#a81430',.38,sss=.35,coat=.15);st=mat('strawb','#b5101c',.26,coat=.45,sss=.18);mat('seed','#c08236',.45);gr=mat('grn','#4c7029',.5,sss=.1)
    pts=[]
    for i in range(9000):
        a=rnd.uniform(.0,math.pi);r=rnd.uniform(.42,.88);x,y=r*math.cos(a),r*math.sin(a)
        if y<.22+.1*abs(x): continue
        k=0 if i<2500 else rnd.choice([1,1,2]);rad=[.15,.068,.092][k]
        if k==0 and len(pts)>=7: continue
        if all((x-q[0])**2+(y-q[1])**2>((rad+q[2])*.93)**2 for q in pts): pts.append((x,y,rad,k))
        if len(pts)>52: break
    for n,(x,y,rad,k) in enumerate(pts):
        if k==0:
            s=rnd.uniform(1.0,1.2);tl=rnd.uniform(.5,1.35);yaw=rnd.random()*6.28;straw(st,None,(x,y,z+.1*s*math.sin(min(tl,1.57))+.02),s,(tl,0,yaw))
            q=Vector((x,y,z+.1*s*math.sin(min(tl,1.57))+.02));calyx(gr,q,s*1.25,(tl+math.pi,0,yaw))
        elif k==1:
            o=sphere((x,y,z+.06),.068,bl);o.scale.z=.92
            c=lathe([(.012,0),(.03,.006),(.036,.018),(.026,.012),(.0,.002)],bl,20,wob=lambda a,zz,j:.006*math.cos(a*5) if j in(1,2,3) else 0);c.location=(x,y,z+.12);c.rotation_euler=(rnd.uniform(-.5,.5),rnd.uniform(-.5,.5),0)
        else:
            for j in range(44):
                t=j/44;ph=math.acos(1-1.55*t);th=j*2.4;w=.078*(1-.25*t) ;sphere((x+w*math.sin(ph)*math.cos(th),y+w*math.sin(ph)*math.sin(th),z+.065+.082*math.cos(ph)),.0175,ra,sub=2)
    ml=mat('mint','#3f7a35',.42,sss=.15,bump=.35,bscale=9)
    for x,y,rz in((-.52,.42,2.6),(.56,.44,.4),(.02,.52,1.5),(-.12,.44,3.6),(.3,.4,-.5)):
        for dr in(0,1.1): l=leaf(ml,.23);l.location=(x,y,z+.1);l.rotation_euler=(.1,-.45,rz+dr)
def flowers(d,z):
    ms=[cream('r1','#f3dccb',.5,.35,.12),cream('r2','#c9858a',.5,.3,.12),cream('r3','#7a1c2c',.5,.2,.12)]
    rnd=random.Random(5);pr=[rose(m,.2,k) for k,m in enumerate(ms)]
    for p in pr:p.location=(0,0,-60)
    for i,(x,y,s,k) in enumerate([(-.7,.28,.95,1),(-.44,.56,1.25,0),(-.06,.7,1.1,2),(.3,.6,1.3,0),(.62,.36,1.0,1),(-.16,.42,.85,1),(.12,.38,.72,2),(-.8,.02,.6,2),(.8,.08,.62,0)]):
        inst(pr[k],(x,y,z-.0),(rnd.uniform(-.1,.35),rnd.uniform(-.2,.2),rnd.random()*6),s*1.05)
    lf=cream('lf','#6d7f4c',.5,.15,.1)
    for x,y,a in((-.93,.2,2.9),(-.68,.66,2.2),(.12,.86,1.5),(.62,.68,.8),(.92,.24,.2),(-.3,.3,-1.9),(.38,.36,-1.1),(-.02,.27,-1.5)):
        l=leaf(lf,.24);l.location=(x*.93,y*.93,z+.04);l.rotation_euler=(0,-.3,a)
def royal(d,z):
    g=mat('goldr','#c79a4a',.2,1,bump=.03,bscale=30);crown(g,mat('rb','#7a0a1a',.05,coat=1),.36,.36,z,loc=(0,.42))
    # сусальное золото и сахарный жемчуг
    rnd=random.Random(8)
    for i in range(46):
        a=rnd.uniform(-.15,math.pi+.15);r=rnd.uniform(.5,.86);x,y=r*math.cos(a),r*math.sin(a)
        if x*x+(y-.42)**2<.17 or y<.12: continue
        if i%3: sphere((x,y,z+.02),rnd.choice([.022,.03,.04]),d['ivory2'] if i%2 else g)
        else:
            n=6;v=[(0,0,0)]+[(rnd.uniform(.03,.07)*math.cos(k/n*6.28),rnd.uniform(.03,.07)*math.sin(k/n*6.28),rnd.uniform(-.005,.02)) for k in range(n)];o=mesh('leafg',v,[(0,k+1,(k+1)%n+1) for k in range(n)],g,False);o.location=(x,y,z+.012)
def conf(c,dc):
    d=P();d['ivory2']=mat('iv2','#f4ead8',.18,coat=.6)
    main={'cheese':cream('m','#f7e2bf',.42,.3,.75),'ganache':cream('m','#2f1810',.3,.06,.5,coat=.3),'velvet':cream('m','#6a1420',.8,.05,.18,grain=.8),'pistachio':cream('m','#b9bd84',.5,.25,.55)}[c]
    trim={'cheese':main,'ganache':cream('t','#4a2a1b',.36,.1,.1,coat=.15),'velvet':cream('t','#f0e2cf',.45,.3,.1),'pistachio':cream('t','#e9e6c9',.45,.3,.1)}[c]
    ceramic();body(main);shells(trim,R+.045,-.004,.088)
    if dc=='minimal': shells(trim,R-.125,H-.02,.082,seed=3)
    else: shells(trim,R-.125,H-.02,.075,seed=3)
    if dc=='berries': fruit(d,H-.015)
    elif dc=='roses': flowers(d,H-.015)
    elif dc=='crown': royal(d,H-.015)
    if c=='pistachio': crumbs(R+.0,R+.03,.1,.26,d['pist'],700,2,False,(.01,.026))
    if c=='ganache': crumbs(1.1,1.3,-.004,.004,d['choc'],50,4,True,(.008,.02))
    e=math.radians(47);D=8.4;t=(0,0,.36)
    scene(zfloor=-.62,cam=(0,-D*math.cos(e),t[2]+D*math.sin(e)),tgt=t,lens=93,size=(800,800),key=0,rim=0,fill=0,world=(.17,.17,.185))
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o)
        elif o.name.startswith('cyc'): bpy.data.objects.remove(o)
    def area(p,e,sz,col):
        l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=sz;l.color=col;o=bpy.data.objects.new('a',l);o.location=p;o.rotation_euler=(Vector((0,0,.5))-Vector(p)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);o.visible_camera=False
    area((-4.4,1.2,3.0),640,1.7,(1,.95,.86));area((4,-2.5,3.2),85,3.5,(1,.93,.88));area((1.5,4.5,2.4),150,1.6,(1,.9,.8))
    s=bpy.context.scene;s.render.film_transparent=True;s.cycles.samples=72;s.cycles.adaptive_threshold=.02;s.view_settings.look='AgX - Medium High Contrast'
def project():
    from bpy_extras.object_utils import world_to_camera_view as w
    s=bpy.context.scene;bpy.context.view_layer.update()
    for p in((0,0),(1,0),(0,-.5),(0,.5),(0,-1),(.5,-.5)):
        q=w(s,s.camera,Vector((*p,H)));print('PT',p,round(q.x*800,1),round((1-q.y)*800,1))
if __name__=='__main__':
    sc=float(sys.argv[1]);C.OUT='out/'
    for n in sys.argv[2:]:
        t=time.time();reset();conf(*n.split('-'));project();s=bpy.context.scene;s.render.resolution_percentage=int(100*sc);s.render.filepath=C.OUT+n+'.png';bpy.ops.render.render(write_still=True);print('DONE',n,round(time.time()-t,1),flush=True)
