import bpy, math, random, sys
from mathutils import Vector
OUT='out/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def hexc(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(name,col,rough=.5,metal=0,sss=0,coat=0,bump=0,bscale=20,trans=0,spec=.5,var=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.05,.03,.02)
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['Specular IOR Level'].default_value=spec
    if bump or var:
        t=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=6
        nt.links.new(t.outputs['Object'],n.inputs['Vector'])
    if bump:
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.03
        nt.links.new(n.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    if var:
        r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.38; r.color_ramp.elements[1].position=.62
        r.color_ramp.elements[0].color=hexc(col); r.color_ramp.elements[1].color=hexc(var)
        nt.links.new(n.outputs['Fac'],r.inputs['Fac']); nt.links.new(r.outputs['Color'],b.inputs['Base Color'])
    return m
def add(ob,m,smooth=True):
    ob.data.materials.clear(); ob.data.materials.append(m)
    if smooth and hasattr(ob.data,'polygons'):
        for p in ob.data.polygons: p.use_smooth=True
    return ob
def mesh(name,v,f,m,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return add(o,m,smooth)
def lathe(prof,m,seg=128,wob=None,arc=(0,2*math.pi)):
    full=abs(arc[1]-arc[0]-2*math.pi)<1e-4; n=seg if full else seg+1; v=[];f=[]
    for i in range(n):
        a=arc[0]+(arc[1]-arc[0])*i/seg
        for j,(r,z) in enumerate(prof):
            rr=r+(wob(a,z,j) if wob else 0); v.append((rr*math.cos(a),rr*math.sin(a),z))
    k=len(prof)
    for i in range(seg):
        i2=(i+1)%n
        for j in range(k-1): f.append((i*k+j,i2*k+j,i2*k+j+1,i*k+j+1))
    return mesh('lathe',v,f,m)
def rounded(r,z0,h,b=.05,n=7):
    p=[(0,z0),(r-b*.4,z0),(r,z0+b*.4)]
    for i in range(n+1):
        a=i/n*math.pi/2; p.append((r-b+b*math.cos(a),z0+h-b+b*math.sin(a)))
    return p+[(0,z0+h)]
def tier(r,z0,h,m,b=.05,wob=None): return lathe(rounded(r,z0,h,b),m,seg=160,wob=wob)
def sphere(p,r,m,sc=(1,1,1),sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r,location=p); o=bpy.context.object; o.scale=sc; return add(o,m)
def inst(o,p,rot=(0,0,0),s=1):
    c=o.copy(); c.location=p; c.rotation_euler=rot; c.scale=(s,s,s); bpy.context.collection.objects.link(c); return c
def rose(m,R=.2,seed=0):
    rnd=random.Random(seed); v=[];f=[]
    def petal(ang,rad,h,w,open_,z):
        nu,nv=9,8; base=len(v)
        for j in range(nv+1):
            t=j/nv
            for i in range(nu+1):
                s=i/nu*2-1; ww=w*math.sin(math.pi*min(.98,(.18+.62*t)))**.8
                aa=ang+s*ww
                r=rad*(.25+.75*t**.7)+open_*t**3 + .012*math.sin(s*5+ang*3)*t
                zz=z+h*t*(1-.22*abs(s)**2.6) - open_*.75*t**5
                v.append((r*math.cos(aa),r*math.sin(aa),zz))
        for j in range(nv):
            for i in range(nu):
                a=base+j*(nu+1)+i; f.append((a,a+1,a+nu+2,a+nu+1))
    for k,(cnt,rad,h,w,op) in enumerate([(3,.045,.24,1.5,0),(3,.08,.25,1.25,.006),(5,.12,.245,.95,.02),(5,.165,.225,.85,.05),(6,.21,.19,.75,.085),(7,.25,.14,.68,.11)]):
        for i in range(cnt): petal(i/cnt*2*math.pi+k*.7+rnd.uniform(-.12,.12),rad*R/.2,h*R/.2,w,op*R/.2,-.01*k*R/.2)
    o=mesh('rose',v,f,m); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.008*R/.2; md2=o.modifiers.new('b','SUBSURF'); md2.levels=1; md2.render_levels=1; return o
def leaf(m,L=.25):
    v=[];f=[];n=10
    for i in range(n+1):
        t=i/n; w=.3*L*math.sin(math.pi*t**.8); z=.12*L*math.sin(math.pi*t)
        v+= [(L*t,-w,z+w*.4),(L*t,0,z),(L*t,w,z+w*.4)]
    for i in range(n):
        a=i*3; f+=[(a,a+3,a+4,a+1),(a+1,a+4,a+5,a+2)]
    return mesh('leaf',v,f,m)
def swirl(m,R=.12,H=.17,ridges=7):
    v=[];f=[];nz=26;na=84
    for j in range(nz+1):
        t=j/nz; r=R*(1-t**1.5)*(1+.10*math.sin(t*math.pi*5)); 
        for i in range(na):
            a=i/na*2*math.pi; rr=r*(1+.16*math.cos(ridges*(a+t*4.2))); v.append((rr*math.cos(a),rr*math.sin(a),H*t))
    for j in range(nz):
        for i in range(na): f.append((j*na+i,j*na+(i+1)%na,(j+1)*na+(i+1)%na,(j+1)*na+i))
    return mesh('swirl',v,f,m)
def drip(R,ztop,m,seed=1,b=.05,lo=.08,hi=.34,n=26):
    rnd=random.Random(seed); L=[rnd.uniform(lo,hi) for _ in range(n)]
    seg=n*16; v=[];f=[];rows=18
    top=[(0,ztop+.018),(R*.6,ztop+.02),(R-b,ztop+.018)]+[(R-b+(b+.014)*math.sin(k/6*math.pi/2),ztop-b+(b+.018)*math.cos(k/6*math.pi/2)) for k in range(1,7)]
    k0=len(top)
    for i in range(seg):
        a=i/seg*2*math.pi; x=i/16; idx=int(x)%n; fr=x-int(x); shape=max(0,math.sin(math.pi*fr))**2.2
        ln=.03+L[idx]*shape
        for r,z in top: v.append((r*math.cos(a),r*math.sin(a),z))
        for j in range(1,rows+1):
            t=j/rows; th=.014+.02*shape*t**2
            if j==rows: th=-.01
            r=R+th; z=ztop-b-ln*(t if j<rows else 1.0); v.append((r*math.cos(a),r*math.sin(a),z))
    K=k0+rows
    for i in range(seg):
        i2=(i+1)%seg
        for j in range(K-1): f.append((i*K+j,i*K+j+1,i2*K+j+1,i2*K+j))
    return mesh('drip',v,f,m)
def crown(m,mj,R=.34,H=.36,z=0,pts=8,loc=(0,0)):
    v=[];f=[];N=pts*24;rows=10
    for i in range(N):
        a=i/N*2*math.pi; fr=(i%24)/24; p=1-abs(2*fr-1); h=.32+.68*p**1.7
        for j in range(rows+1):
            t=j/rows; r=R*(1+.16*(t*h)**1.5); v.append((loc[0]+r*math.cos(a),loc[1]+r*math.sin(a),z+H*h*t))
    for i in range(N):
        for j in range(rows):
            a=i*(rows+1)+j; b=((i+1)%N)*(rows+1)+j; f.append((a,b,b+1,a+1))
    o=mesh('crown',v,f,m); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.022
    for zz,rr in ((.02,.024),(.1,.013)):
        bpy.ops.mesh.primitive_torus_add(major_radius=R*1.005,minor_radius=rr,major_segments=96,location=(loc[0],loc[1],z+zz)); add(bpy.context.object,m)
    for i in range(pts):
        a=(i+.5)/pts*2*math.pi; r=R*1.16; sphere((loc[0]+r*math.cos(a),loc[1]+r*math.sin(a),z+H+.02),.036,m)
        a=i/pts*2*math.pi; sphere((loc[0]+R*1.02*math.cos(a),loc[1]+R*1.02*math.sin(a),z+.062),.027,mj,(1,1,1.1))
def pearls(R,z,r,m,n=None,a0=0,a1=2*math.pi):
    n=n or int((a1-a0)*R/(r*2.02)); s=sphere((0,0,-50),r,m)
    for i in range(n):
        a=a0+(a1-a0)*i/n; inst(s,(R*math.cos(a),R*math.sin(a),z))
def stand(m,r=1.3,z=0,h=.55):
    lathe([(0,z-h),(r*.52,z-h),(r*.52,z-h+.03),(r*.40,z-h+.07),(.12,z-h+.14),(.09,z-h+.3),(.16,z-.1),(r*.6,z-.05),(r,z-.045),(r+.03,z-.02),(r+.02,z),(r-.03,z-.006),(0,z-.006)],m)
def plate(m,r=1.0,z=0): lathe([(0,z-.05),(r*.6,z-.05),(r,z-.015),(r+.02,z+.005),(r-.02,z+.008),(r*.7,z-.012),(0,z-.012)],m)
def straw(m,ms,p,s=1,rot=(0,0,0)):
    prof=[(0,0),(.05,.004),(.10,.045),(.118,.10),(.105,.16),(.07,.22),(.03,.262),(0,.272)]
    o=lathe([(r*s,z*s) for r,z in prof],m,seg=32); o.location=p;o.rotation_euler=rot
    global _sd
    k=bpy.data.materials.get('seed') or mat('seed','#e0b050',.4)
    from mathutils import Euler
    E_=Euler(rot).to_matrix()
    for i in range(46):
        t=.12+.8*(i/46); zz=.272*t; a=i*2.4
        r=0
        for (r0,z0),(r1,z1) in zip(prof,prof[1:]):
            if z0<=zz<=z1: r=r0+(r1-r0)*(zz-z0)/max(1e-6,z1-z0)
        q=E_@Vector((r*s*math.cos(a),r*s*math.sin(a),zz*s))+Vector(p); sphere(q,.0065*s,k,(1,1,1.5),1)
    return o
def scene(floor='#2B1A12',wall='#1d100b',zfloor=0,rx=.35,cam=(0,-6.2,2.2),tgt=(0,0,.75),lens=60,size=(900,1125),samples=26,key=520,rim=420,fill=60,kcol=(1,.86,.7),dof=None,world=(.02,.012,.008)):
    fm=mat('floor',floor,max(rx,.42),bump=.03,bscale=3,spec=.22)
    v=[];f=[];n=14
    prof=[(-9,zfloor),(3.2,zfloor)]+[(3.2+1.8*math.sin(i/n*math.pi/2),zfloor+1.8*(1-math.cos(i/n*math.pi/2))) for i in range(1,n+1)]+[(5,zfloor+12)]
    for y,z in prof: v+=[(-16,y,z),(16,y,z)]
    for i in range(len(prof)-1): f.append((i*2,i*2+1,i*2+3,i*2+2))
    mesh('cyc',v,f,fm)
    def area(p,t,e,sz,c):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=sz; l.color=c; o=bpy.data.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); o.visible_camera=False
    area((-4,-3.4,4.6),tgt,key,1.8,kcol); area((3.8,2.2,3.6),tgt,rim,1.4,(1,.72,.45)); area((4,-5,1.6),tgt,fill,3,(1,.8,.7)); area((-3.2,2.6,2.2),tgt,rim*.45,1,(1,.75,.5))
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*world,1)
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); o.location=cam; o.rotation_euler=(Vector(tgt)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; bpy.context.collection.objects.link(o)
    if dof: c.dof.use_dof=True; c.dof.focus_distance=(Vector(tgt)-Vector(cam)).length-dof[0]; c.dof.aperture_fstop=dof[1]
    s=bpy.context.scene; s.camera=o; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=6; s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False; s.cycles.sample_clamp_indirect=4
    s.render.resolution_x,s.render.resolution_y=size; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.file_format='PNG'
def render(n,scale=1):
    s=bpy.context.scene; s.render.resolution_percentage=int(100*scale)
    if scale<1: s.cycles.samples=20
    s.render.filepath=OUT+n+'.png'; bpy.ops.render.render(write_still=True)
def P():
    d=dict(gold=mat('gold','#D9A93A',.22,1),goldm=mat('goldm','#C9992F',.36,1,bump=.15,bscale=60),choc=mat('choc','#2a130b',.22,coat=.6),chocm=mat('chocm','#3a1d12',.55,bump=.12,bscale=9),
     cream=mat('cream','#FBF0DC',.45,sss=.25,bump=.1,bscale=5),ivory=mat('ivory','#F6E8D0',.4,sss=.25,bump=.05,bscale=6),bord=mat('bord','#6B1220',.35,sss=.05,coat=.25,bump=.05,bscale=6),glaze=mat('glaze','#5c0c19',.08,coat=1),
     rosem=mat('rosem','#7d1424',.5,sss=.12),rosec=mat('rosec','#F7E3CC',.5,sss=.3),roseb=mat('roseb','#D9988C',.5,sss=.25),leaf=mat('leaf','#3b4a25',.45),berry=mat('berry','#b0121f',.32,coat=.3,sss=.2,bump=.05),blue=mat('blue','#232846',.5,bump=.1),ruby=mat('ruby','#8a0a1c',.05,coat=1),
     sponge=mat('sponge','#C98B45',.85,bump=.7,bscale=26,var='#a9682c'),spchoc=mat('spchoc','#5a2c18',.85,bump=.7,bscale=26,var='#3b1a0e'),pist=mat('pist','#a3a86a',.85,bump=.6,bscale=24,var='#7f8649'),pistc=mat('pistc','#cdd0a0',.45,sss=.2),
     crumb=mat('crumb','#b9793a',.9,bump=.8,bscale=30,var='#8f5523'),white=mat('white','#fffaf0',.35,sss=.2),cara=mat('cara','#a85a16',.12,coat=1,sss=.1),puff=mat('puff','#d79a4c',.7,bump=.7,bscale=16,var='#b2702c'),marble=mat('marble','#efe6da',.18,coat=.4))
    return d
def crumbs(R0,R1,z0,z1,m,n,seed=0,top=False,s=(.008,.022),arc=(0,2*math.pi)):
    rnd=random.Random(seed); bases=[sphere((0,0,-50-i),1,m,sub=1) for i in range(3)]
    for b in bases:
        for vv in b.data.vertices: vv.co*=rnd.uniform(.65,1.15)
    for i in range(n):
        a=rnd.uniform(*arc)
        r=math.sqrt(rnd.uniform(R0*R0,R1*R1)) if top else rnd.uniform(R0,R1)
        inst(rnd.choice(bases),(r*math.cos(a),r*math.sin(a),rnd.uniform(z0,z1)),(rnd.random()*6,rnd.random()*6,0),rnd.uniform(*s))
def cluster(d,R,z,a0,a1,n,seed,mats,size=(.12,.2),tilt=.7,leafs=6):
    rnd=random.Random(seed); prot=[rose(d[m],.2,k) for k,m in enumerate(mats)]
    for p in prot: p.location=(0,0,-60)
    L=leaf(d['leaf']); L.location=(0,0,-60)
    for i in range(n):
        a=a0+(a1-a0)*(i+.5)/n+rnd.uniform(-.05,.05); s=rnd.uniform(*size)/.2; q=R+rnd.uniform(-.03,.04)
        inst(prot[i%len(prot)],(q*math.cos(a),q*math.sin(a),z+rnd.uniform(-.02,.05)),(0,tilt,a),s)
    for i in range(leafs):
        a=a0+(a1-a0)*rnd.random(); inst(L,(R*.98*math.cos(a),R*.98*math.sin(a),z-.02),(0,rnd.uniform(-.5,.7),a+rnd.uniform(-.9,.9)),rnd.uniform(.7,1.1))
F=-math.pi/2
def slab_cake(d,seq,R=1,r_in=0,arc=(0,2*math.pi)):
    z=0
    for m,h,dr in seq: 
        o=lathe(rounded(R+dr,z,h,min(.02,h*.4),3),d[m],seg=160,arc=arc,wob=lambda a,zz,j:.006*math.sin(a*23+zz*40)); z+=h
    return z
def wedge(d,seq,R=1.5,ang=.62,outer=None):
    # кусок торта: слои с плоскими срезами
    z=0;a0=-ang/2;a1=ang/2
    for m,h,dr in seq:
        v=[];f=[];n=24;b=min(.012,h*.3)
        ring=[(0,0)]+[((R+dr)*math.cos(a0+(a1-a0)*i/n),(R+dr)*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
        k=len(ring); v=[(x,y,z) for x,y in ring]+[(x,y,z+h) for x,y in ring]
        f=[tuple(range(k-1,-1,-1)),tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
        o=mesh('w',v,f,d[m],False); bv=o.modifiers.new('b','BEVEL'); bv.width=b; bv.segments=2; bv.limit_method='ANGLE'; z+=h
    return z
def hero(crop='m'):
    d=P(); stand(d['gold'],1.5)
    tier(1.2,0,.78,d['bord']); tier(.88,.78,.72,d['chocm']); tier(.57,1.5,.62,d['bord'])
    for R,z in((1.2,0),(.88,.78),(.57,1.5)):
        pearls(R+.025,z+.035,.034,d['gold'])
    drip(.57,2.12,d['gold'],4,lo=.05,hi=.24,n=16)
    lathe([(.885,.98),(.897,.985),(.897,1.02),(.885,1.025)],d['gold']); lathe([(.885,1.26),(.897,1.265),(.897,1.30),(.885,1.305)],d['gold'])
    for i in range(28):
        a=i/28*2*math.pi; sphere((.9*math.cos(a),.9*math.sin(a),1.142),.03,d['gold'],(.5,.5,1.7) )
    # королевские фестоны
    n=10
    for i in range(n):
        for j in range(15):
            t=j/14; a=(i+t)/n*2*math.pi; sphere((1.215*math.cos(a),1.215*math.sin(a),.6-.22*math.sin(math.pi*t)),.02,d['gold'],sub=2)
        a=i/n*2*math.pi; sphere((1.22*math.cos(a),1.22*math.sin(a),.61),.045,d['gold'])
    crown(d['gold'],d['ruby'],.33,.40,2.14)
    cluster(d,1.02,.86,F-1.05,F-.1,5,3,['rosec','rosem','rosec'],(.17,.24),.75,8)
    cluster(d,.72,1.55,F+.25,F+1.0,3,5,['rosem','rosec'],(.14,.19),.75,5)
    if crop=='m': scene(zfloor=-.55,cam=(0,-12,2.6),tgt=(0,0,1.02),lens=62,size=(900,1800),wall='#1d100b',rx=.16,key=900,rim=800,fill=60)
    else: scene(zfloor=-.55,cam=(-1.5,-10.6,2.1),tgt=(-1.5,0,1.0),lens=58,size=(2000,1150),rx=.16,key=900,rim=800,fill=60)
def c_medovik():
    d=P(); stand(d['gold'],1.35)
    seq=[]
    for i in range(8): seq+=[('sponge',.062,0),('white',.034,-.012)]
    z=slab_cake(d,seq,1.05); tier(1.05,z,.035,d['white'],.015)
    crumbs(0,1.02,z+.035,z+.06,d['crumb'],2600,2,True,(.012,.03))
    s=swirl(d['white'],.13,.18); s.location=(0,0,-60)
    for i in range(10):
        a=i/10*2*math.pi; inst(s,(.86*math.cos(a),.86*math.sin(a),z+.04),(0,0,a),1); sphere((.86*math.cos(a),.86*math.sin(a),z+.225),.035,d['cara'])
    scene(floor='#3b2115',zfloor=-.55,cam=(0,-7,2.6),tgt=(0,0,.28),lens=66,key=560,rim=420)
def c_choc():
    d=P(); stand(d['gold'],1.35); tier(1.05,0,.95,d['chocm']); drip(1.05,.95,d['choc'],8,lo=.1,hi=.42)
    pearls(1.07,.035,.036,d['gold']); s=swirl(d['chocm'],.14,.2); s.location=(0,0,-60)
    for i in range(9):
        a=i/9*2*math.pi+.2; inst(s,(.78*math.cos(a),.78*math.sin(a),.97),(0,0,a)); sphere((.78*math.cos(a),.78*math.sin(a),1.19),.045,d['gold'] if i%2 else d['berry'])
    crumbs(0,.5,.98,1.03,d['goldm'],160,3,True,(.008,.02)); cluster(d,.12,1.0,0,6.28,3,2,['rosem'],(.18,.22),.35,5)
    scene(floor='#4a1019',zfloor=-.55,cam=(0,-7,2.5),tgt=(0,0,.4),lens=62,key=640,rim=520)
def c_napoleon():
    d=P(); plate(d['gold'],1.4); seq=[]
    rnd=random.Random(4)
    for i in range(11): seq+=[('puff',.05,rnd.uniform(-.015,.03)),('cream',.036,rnd.uniform(-.03,-.01))]
    z=slab_cake(d,seq,1.05); crumbs(0,1.03,z,z+.07,d['puff'],3200,2,True,(.015,.045)); crumbs(1.03,1.1,0,z,d['puff'],900,5,False,(.012,.035))
    crumbs(1.1,1.35,0,.01,d['puff'],120,7,True,(.012,.03))
    scene(floor='#2B1A12',zfloor=-.06,cam=(0,-7,2.7),tgt=(0,0,.42),lens=66,key=560,rim=420)
def berries(d,z,R,n,seed):
    rnd=random.Random(seed); pts=[]
    for i in range(n*40):
        r=R*math.sqrt(rnd.random()); a=rnd.random()*6.28; p=(r*math.cos(a),r*math.sin(a)); k=rnd.choice([0,0,1,1,2]); rad=[.13,.065,.1][k]
        if all((p[0]-q[0])**2+(p[1]-q[1])**2>(rad+q[2])**2*.85 for q in pts): pts.append((*p,rad,k))
        if len(pts)>=n: break
    for x,y,rad,k in pts:
        if k==0: straw(d['berry'],None,(x,y,z),rnd.uniform(.95,1.2),(rnd.uniform(-.4,.4),rnd.uniform(-.4,.4),0))
        elif k==1: sphere((x,y,z+.055),.066,d['blue'])
        else:
            for j in range(26):
                t=j/26; ph=math.acos(1-1.7*t); th=j*2.4; sphere((x+.075*math.sin(ph)*math.cos(th),y+.075*math.sin(ph)*math.sin(th),z+.07+.075*math.cos(ph)),.024,d['berry'],sub=2)
def c_fruit():
    d=P(); stand(d['gold'],1.35); tier(1.05,0,.78,d['cream']); pearls(1.07,.035,.036,d['white'])
    berries(d,.78,.92,90,3); L=leaf(d['leaf'],.22); L.location=(0,0,-60)
    for i in range(9): inst(L,(.6*math.cos(i*2.1),.6*math.sin(i*2.1),.95),(0,-.4,i*1.7))
    scene(floor='#6B1D2A',zfloor=-.55,cam=(0,-7,2.7),tgt=(0,0,.38),lens=64,key=520,rim=380)
def c_pist():
    d=P(); stand(d['gold'],1.35); tier(1.05,0,.85,d['pistc'],wob=lambda a,z,j:.0 if j<2 else .008*math.sin(z*70))
    crumbs(1.05,1.075,.02,.3,d['pist'],1500,2,False,(.012,.03)); crumbs(.62,1.0,.85,.88,d['pist'],1100,3,True,(.012,.032))
    cluster(d,.3,.88,0,6.28,5,2,['rosec'],(.19,.24),.5,6); sphere((0,0,-60),.01,d['gold'])
    i0=rose(d['rosec'],.22,9); i0.location=(0,0,.95)
    scene(floor='#2B1A12',zfloor=-.55,cam=(0,-7,2.6),tgt=(0,0,.4),lens=64,key=520,rim=420)
def c_wed1():
    d=P(); stand(d['gold'],1.45)
    for R,z,h in((1.15,0,.75),(.85,.75,.7),(.56,1.45,.62)): tier(R,z,h,d['ivory']); pearls(R+.02,z+.03,.03,d['white'])
    for k in range(9): # спираль роз
        pass
    cluster(d,.98,.82,F-.95,F+.1,5,3,['rosec','roseb'],(.18,.25),.7,7); cluster(d,.7,1.5,F-.1,F+.95,4,6,['roseb','rosec'],(.15,.2),.7,6); cluster(d,.16,2.1,0,6.28,4,8,['rosec','roseb'],(.18,.23),.4,6)
    lathe([(.852,1.02),(.862,1.025),(.862,1.17),(.852,1.175)],d['gold'])
    scene(floor='#3b2115',zfloor=-.55,cam=(0,-8.8,2.4),tgt=(0,0,.98),lens=60,key=620,rim=560)
def c_wed2():
    d=P(); stand(d['gold'],1.45)
    rib=lambda a,z,j:0 if j<2 or j>8 else .014*abs(math.sin(a*34))
    tier(1.12,0,.9,d['white'],wob=rib); tier(.8,.9,.72,d['bord']); tier(.52,1.62,.6,d['white'],wob=rib)
    pearls(.82,.94,.034,d['gold']); pearls(1.14,.035,.036,d['gold']); pearls(.54,1.65,.03,d['gold'])
    crown(d['gold'],d['ruby'],.27,.3,2.23); cluster(d,.93,.98,F+.05,F+1.05,5,4,['rosem','rosec'],(.17,.23),.7,7)
    scene(floor='#2B1A12',zfloor=-.55,cam=(0,-9,2.4),tgt=(0,0,1.05),lens=60,key=560,rim=560)
def c_bday():
    d=P(); stand(d['gold'],1.35); tier(1.05,0,.9,d['cream']); drip(1.05,.9,d['gold'],3,lo=.06,hi=.3); pearls(1.07,.035,.036,d['gold'])
    crumbs(0,.95,.92,.95,d['goldm'],220,3,True,(.008,.022)); em=bpy.data.materials.new('fl'); em.use_nodes=True; b=em.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,.42,.08,1); b.inputs['Emission Strength'].default_value=14
    for i in range(9):
        a=i/9*6.283+.2; x,y=.55*math.cos(a),.55*math.sin(a); o=lathe([(0,0),(.022,0),(.022,.5),(0,.5)],d['bord'],24); o.location=(x,y,.9); o=lathe([(0,0),(.018,.03),(.026,.06),(.014,.11),(0,.15)],em,16); o.location=(x,y,1.42)
    s=swirl(d['white'],.12,.17); s.location=(0,0,-60)
    for i in range(12): a=i/12*6.283; inst(s,(.87*math.cos(a),.87*math.sin(a),.91))
    scene(floor='#6B1D2A',zfloor=-.55,cam=(0,-7.4,2.5),tgt=(0,0,.62),lens=62,key=420,rim=400)
def c_mirror():
    d=P(); stand(d['gold'],1.35); tier(1.02,0,.72,d['glaze'],.16); crumbs(1.0,1.05,.0,.1,d['choc'],500,2,False,(.015,.04))
    crown(d['gold'],d['ruby'],.28,.3,.72,loc=(0,.05)); 
    for i in range(5): a=F+.9+i*.24; sphere((.72*math.cos(a),.72*math.sin(a),.77),.05,d['gold'])
    scene(floor='#2B1A12',zfloor=-.55,cam=(0,-7,2.5),tgt=(0,0,.36),lens=64,key=520,rim=520,fill=90)
def c_mini():
    d=P(); plate(d['marble'],1.9)
    def tart(x,y,k):
        o=lathe([(0,0),(.26,0),(.34,.17),(.32,.17),(.28,.13),(0,.13)],d['puff'],64,wob=lambda a,z,j:.012*math.cos(a*22) if 0<j<3 else 0); o.location=(x,y,0)
        if k==0:
            s=swirl(d['cream'],.24,.28); s.location=(x,y,.12); sphere((x,y,.42),.06,d['berry'])
        elif k==1:
            for i in range(7):
                a=i/6*6.283; r=0 if i==6 else .165; sphere((x+r*math.cos(a),y+r*math.sin(a),.2),.082,d['blue'] if i%2 else d['berry'])
        else:
            o=lathe([(0,.1),(.29,.12),(.27,.19),(.15,.23),(0,.235)],d['choc'],64); o.location=(x,y,0); sphere((x,y,.27),.05,d['gold'])
    i=0
    for y in(-.8,0,.8):
        for x in(-.8,0,.8): tart(x+.0*y,y,(i+i//3)%3); i+=1
    scene(floor='#3b2115',zfloor=-.06,cam=(0,-6.6,4.4),tgt=(0,-.05,.05),lens=60,key=620,rim=380)
def c_eclair():
    d=P(); plate(d['gold'],1.75)
    def cap(L,r,m,z,x,sq=1,ang=0):
        v=[];f=[];n=30;k=28
        for i in range(n+1):
            t=-1+2*i/n; e=abs(t)**7; rr=r*math.sqrt(max(0,1-e))
            for j in range(k): a=j/k*6.283; v.append((rr*math.cos(a),t*L,rr*math.sin(a)*sq))
        for i in range(n):
            for j in range(k): f.append((i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j))
        o=mesh('e',v,f,m); o.location=(x,0,z); return o
    for i,x in enumerate((-1.1,-.55,0,.55,1.1)):
        cap(.86,.225,d['puff'],.2,x,.85); cap(.8,.2,[d['choc'],d['glaze'],d['cara'],d['choc'],d['glaze']][i],.29,x,.62)
        for y in range(5): sphere((x,-.56+y*.28,.42),.034,d['gold'])
    scene(floor='#2B1A12',zfloor=-.06,cam=(-2.6,-5.6,3.7),tgt=(0,0,.12),lens=58,key=560,rim=420)
SEQ={'medovik':[('sponge',.075,0),('white',.045,-.004)]*7+[('crumb',.03,.01)],'choc':[('spchoc',.2,0),('cream',.05,-.004)]*3+[('choc',.03,.01)],'napoleon':[('puff',.05,0),('cream',.04,-.01)]*9+[('puff',.04,.01)],'fruit':[('sponge',.19,0),('cream',.1,-.004)]*3,'pist':[('pist',.2,0),('pistc',.07,-.004),('pist',.2,0),('berry',.05,-.006),('pist',.2,0),('pistc',.07,.01)]}
def slice_(k):
    d=P(); plate(d['marble'],1.25); z=wedge(d,SEQ[k]); 
    for o in bpy.context.collection.objects:
        if o.name.startswith('w'): o.location=(-.78,0,0)
    if k in('fruit',): berries_l=[(.35,.1),(.1,-.02),(.52,-.2),(-.2,0)]; [straw(d['berry'],None,(x,y,z),1.1) for x,y in berries_l]
    elif k=='choc':
        s=swirl(d['chocm'],.16,.22); s.location=(.42,0,z); sphere((.42,0,z+.24),.05,d['gold'])
    elif k=='pist': crumbs(0,.3,z,z+.02,d['pist'],200,1,True,(.012,.03)); r=rose(d['rosec'],.17,3); r.location=(.38,0,z)
    elif k=='medovik':
        s=swirl(d['white'],.15,.2); s.location=(.42,0,z); sphere((.42,0,z+.22),.045,d['cara'])
    crumbs(.95,1.15,.0,.01,d['crumb'] if k!='choc' else d['spchoc'],40,2,True,(.01,.028))
    scene(floor='#3b2115' if k!='choc' else '#4a1019',zfloor=-.06,cam=(1.2,-4.6,2.0),tgt=(0,0,.32),lens=62,size=(900,900),key=330,rim=240,fill=45)
def kitchen():
    d=P(); 
    s=swirl(d['white'],.15,.2); s.location=(0,0,-60)
    for i in range(5):
        for j in range(4): inst(s,(-1.9+i*.42,-.2+j*.42,0),(0,0,i+j))
    # миска крема, венчик, скалка
    lathe([(0,.0),(.35,.0),(.62,.28),(.72,.62),(.74,.64),(.70,.63),(.58,.28),(0,.05)],d['gold']).location=(1.35,.7,0)
    o=lathe([(0,.52),(.3,.56),(.55,.5),(.655,.48)],d['cream'],wob=lambda a,z,j:0); o.location=(1.35,.7,0); s2=swirl(d['cream'],.4,.35,5); s2.location=(1.35,.7,.5)
    wood=mat('wood','#8a5a2e',.45,bump=.1,var='#744620',bscale=3)
    o=lathe([(0,-1),(.05,-1),(.06,-.82),(.045,-.74),(.12,-.7),(.12,.7),(.045,.74),(.06,.82),(.05,1),(0,1)],wood,48); o.rotation_euler=(math.pi/2,0,1.15); o.location=(.5,-.95,.12)
    for i in range(6): straw(d['berry'],None,(1.6+.2*(i%3),-.7+.24*(i//3),0),1.1,(1.2,0,i*1.3))
    crumbs(0,2.6,0,.005,d['goldm'],160,4,True,(.006,.016))
    scene(floor='#2B1A12',cam=(0,-5.4,4.0),tgt=(0,.1,.1),lens=48,size=(1400,1000),key=620,rim=420,rx=.3)
def macro_crown():
    hero('m'); c=bpy.context.scene.camera; c.location=(1.6,-4.8,3.2); c.rotation_euler=(Vector((0,0,2.12))-c.location).to_track_quat('-Z','Y').to_euler(); c.data.lens=72
    c.data.dof.use_dof=True; c.data.dof.focus_distance=4.85; c.data.dof.aperture_fstop=.9; bpy.context.scene.render.resolution_x=900; bpy.context.scene.render.resolution_y=900
CR={'cheese':'white','ganache':'chocm','velvet':'bord','pistachio':'pistc'}
def conf(c,dc):
    d=P(); stand(d['gold'],1.35); H=.95; tier(1.05,0,H,d[CR[c]]); pearls(1.07,.035,.036,d['gold'])
    if dc=='berries': berries(d,H,.92,85,3)
    elif dc=='roses': cluster(d,.62,H+.0,0,6.28,8,2,['rosec','roseb','rosem'],(.18,.24),.45,10); cluster(d,.12,H+.06,0,6.28,3,7,['rosem','rosec'],(.2,.24),.3,0)
    elif dc=='crown':
        drip(1.05,H,d['gold'],3,lo=.05,hi=.2); crown(d['gold'],d['ruby'],.4,.42,H+.02)
        for i in range(14): a=i/14*6.283; sphere((.82*math.cos(a),.82*math.sin(a),H+.05),.045,d['gold'])
    else: pearls(.93,H+.02,.036,d['gold'])
    scene(floor='#6B1D2A',zfloor=-.55,cam=(0,-7,2.3),tgt=(0,0,.42),lens=70,size=(800,800),key=560,rim=460)
    bpy.context.scene.render.film_transparent=True
    for o in bpy.data.objects:
        if o.name.startswith('cyc'): o.visible_camera=False
CONF={f'conf-{c}-{x}':(lambda c=c,x=x:conf(c,x)) for c in CR for x in('minimal','berries','roses','crown')}
J={**CONF,'hero-m':lambda:hero('m'),'hero-w':lambda:hero('w'),'medovik':c_medovik,'choc':c_choc,'napoleon':c_napoleon,'fruit':c_fruit,'pist':c_pist,'wed1':c_wed1,'wed2':c_wed2,'bday':c_bday,'mirror':c_mirror,'mini':c_mini,'eclair':c_eclair,'kitchen':kitchen,'crown':macro_crown,**{'cut-'+k:(lambda k=k:slice_(k)) for k in SEQ}}
if __name__=='__main__':
    import time
    sc=float(sys.argv[1]); names=sys.argv[2:] or list(J)
    for n in names:
        t=time.time(); reset(); J[n](); render(n,sc); print('DONE',n,round(time.time()-t,1),flush=True)
