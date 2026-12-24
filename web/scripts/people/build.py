"""Turns CC0 MakeHuman data into one small .glb per person: body shape, clothes, hair, skeleton. Used by cast.py."""
import io,sys,os
from PIL import Image,ImageFilter
from mhp import *
CAT=json.load(open(A+'catalog.json')); by=lambda k,i:next(x for x in CAT[k] if x['id']==i)
BM,BA,_=load('base.pack'); TM,TA,_=load('targets.pack'); BASE=BA['positions'].reshape(-1,3).astype('f8')
TD=os.environ['MAKEHUMAN_TARGETS']+'/'  # .../makehuman/makehuman/data/targets
def target(n):
    x=np.array([l.split()[:4] for l in open(TD+n+'.target') if l.strip() and l[0]!='#' and len(l.split())>3],'f8').reshape(-1,4); return x[:,0].astype('i8'),x[:,1:]
def shape(sp):
    v=BASE.copy(); g=sp['sex']; ag=sp.get('age',0.0); ages={'young':1-ag,'old':ag}; mu=sp.get('muscle',0.0); we=sp.get('weight',0.0); he=sp.get('height',0.0)
    M={'averagemuscle':1-abs(mu),('maxmuscle' if mu>0 else 'minmuscle'):abs(mu)}; W={'averageweight':1-abs(we),('maxweight' if we>0 else 'minweight'):abs(we)}
    def add(n,w):
        if abs(w)<1e-4:return
        if not os.path.exists(TD+n+'.target'): miss.add(n);return
        i,d=target(n); np.add.at(v,i,d*w)
    for a,aw in ages.items():
        for r,rw in sp['race'].items(): add(f'macrodetails/{r}-{g}-{a}',aw*rw)
        for m,mw in M.items():
            for w,ww in W.items():
                add(f'macrodetails/universal-{g}-{a}-{m}-{w}',aw*mw*ww); add(f'macrodetails/height/{g}-{a}-{m}-{w}-'+('maxheight' if he>0 else 'minheight'),aw*mw*ww*abs(he)); add(f'macrodetails/proportions/{g}-{a}-{m}-{w}-idealproportions',aw*mw*ww*sp.get('ideal',.5))
                if g=='female': add(f'breast/{g}-{a}-{m}-{w}-'+('maxcup' if sp.get('cup',0)>0 else 'mincup')+'-averagefirmness',aw*mw*ww*abs(sp.get('cup',0)))
    for n,w in sp.get('morph',{}).items(): add(n,w)
    return v
miss=set()
KEEP=['root','spine05','spine03','spine01','neck01','head']+[f'{b}.{s}' for s in 'LR' for b in ['clavicle','upperarm01','lowerarm01','lowerarm02','wrist','upperleg01','lowerleg01','foot','toe1-1','eye']+[f'finger{f}-{k}' for f in range(1,6) for k in (1,2,3)]]
PAR={b['name']:b['parent'] for b in BM['bones']}; HEAD={b['name']:b['head'] for b in BM['bones']}; BN=[b['name'] for b in BM['bones']]
def up(n):
    if n.startswith('toe'): return 'toe1-1.'+n[-1]
    while n not in KEEP: n=PAR[n]
    return n
ORDER=[]; 
def visit(n):
    if n in KEEP: ORDER.append(n)
    for c in BN:
        if PAR[c]==n: visit(c)
visit([b for b in BN if not PAR[b]][0]); IDX={n:i for i,n in enumerate(ORDER)}; MAP=np.array([IDX[up(n)] for n in BN])
# weights as a dense matrix over kept bones
NV=len(BASE); WT=np.zeros((NV,len(ORDER)),'f4'); vi=np.repeat(np.arange(NV),np.diff(BA['wOff'].astype('i8'))); np.add.at(WT,(vi,MAP[BA['wBone']]),BA['wVal'])
def fit(f,v):
    m,a,_=load(f); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3); off=a['offsets'].reshape(-1,3); sc=np.array([abs(v[p][k]-v[q][k])/d for k,(p,q,d) in enumerate([x or (0,1,abs(v[0][K]-v[1][K]) or 1) for K,x in enumerate(m['scale'])])]) if m.get('scale') else np.ones(3)
    return (v[r]*w[...,None]).sum(1)+off*sc,np.einsum('ijk,ij->ik',WT[r],w),a
def quads(a):
    fv,fu=a['faceVerts'],a['faceUVs']
    if 'faceSizes' in a:
        s=a['faceSizes'].astype('i4'); assert s.min()>=3 and s.max()<=4; o=np.r_[0,np.cumsum(s)]
        if len(fv)==4*len(s): return fv.reshape(-1,4),fu.reshape(-1,4)
        I=np.stack([o[:-1],o[:-1]+1,o[:-1]+2,o[:-1]+s-1],1); return fv[I],fu[I]
    return fv.reshape(-1,4),fu.reshape(-1,4)
def mesh(v,w,a,gone=None):
    q,u=quads(a); q=q.astype('i8');u=u.astype('i8'); T3=np.r_[q[:,[0,1,2]],q[:,[0,2,3]]]; U3=np.r_[u[:,[0,1,2]],u[:,[0,2,3]]]; ok=(T3[:,0]!=T3[:,1])&(T3[:,1]!=T3[:,2])&(T3[:,0]!=T3[:,2]); T3,U3=T3[ok],U3[ok]
    fn=np.cross(v[T3[:,1]]-v[T3[:,0]],v[T3[:,2]]-v[T3[:,0]]); n=np.zeros_like(v); [np.add.at(n,T3[:,k],fn) for k in range(3)]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    if gone is not None: k=~gone[T3].all(1); T3,U3=T3[k],U3[k]
    key=T3.ravel()*200000+U3.ravel(); uq,inv=np.unique(key,return_inverse=True); vv=uq//200000; uu=uq%200000; uv=a['uvs'].reshape(-1,2)[uu].copy(); uv[:,1]=1-uv[:,1]
    W=w[vv]; j=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,j,1); ww/=ww.sum(1,keepdims=True)+1e-9
    return dict(p=v[vv],n=n[vv],uv=uv,j=j.astype('u1'),w=ww,i=inv.reshape(-1,3))
def img(f,size,color=None,gray=False,level=1.0):
    im=Image.open(A+'textures/'+f); im=im.convert('RGBA') if im.mode in('RGBA','LA','P') else im.convert('RGB')
    if max(im.size)>size: im=im.resize((size*im.width//max(im.size),size*im.height//max(im.size)),Image.LANCZOS)
    if color or level!=1.0:
        x=np.asarray(im).astype('f4')/255; c=np.array([int(color[k:k+2],16)/255 for k in(1,3,5)]) if color else np.ones(3); x[...,:3]=np.clip(x[...,:3]*c*level,0,1); im=Image.fromarray((x*255).astype('u1'),im.mode)
    return im
def clean(im): # paint plain cloth over the chest logo of the T-shirt
    s=im.width; r=int(.1*s); cx,cy=int(.795*s),int(.231*s); src=im.crop((cx-r-int(.165*s),cy-r,cx+r-int(.165*s),cy+r)); y,x=np.mgrid[-1:1:2*r*1j,-1:1:2*r*1j]; m=Image.fromarray((np.clip((1-np.hypot(x,y))*6,0,1)*255).astype('u1')); im=im.copy(); im.paste(src,(cx-r,cy-r),m); return im
def webp(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,exact=False); return b.getvalue()
class GLB:
    def __init__(s): s.b=bytearray(); s.v=[];s.a=[];s.im=[];s.mt=[];s.pr=[]
    def view(s,raw,t=None,stride=None):
        while len(s.b)%4:s.b.append(0)
        d=dict(buffer=0,byteOffset=len(s.b),byteLength=len(raw)); 
        if t:d['target']=t
        if stride:d['byteStride']=stride
        s.b+=raw; s.v.append(d); return len(s.v)-1
    def acc(s,x,ct,ty,norm=False,t=34962,mm=False,stride=None):
        d=dict(bufferView=s.view(x.tobytes(),t,stride),componentType=ct,count=len(x) if ty!='SCALAR' else x.size,type=ty)
        if norm:d['normalized']=True
        if mm:d['min']=x.min(0).tolist();d['max']=x.max(0).tolist()
        s.a.append(d);return len(s.a)-1
    def image(s,raw): s.im.append(dict(bufferView=s.view(raw),mimeType='image/webp')); return len(s.im)-1
    def add(s,m,mat):
        pad=lambda x:np.c_[x,np.zeros(len(x),x.dtype)]
        n=np.clip(np.round(m['n']*127),-127,127).astype('i1'); w=np.round(m['w']*255).astype('i4'); w[:,0]+=255-w.sum(1)
        at=dict(POSITION=s.acc(m['p'].astype('<f4'),5126,'VEC3',mm=True),NORMAL=s.acc(np.ascontiguousarray(pad(n)[:,:4]).astype('i1'),5120,'VEC3',True,stride=4),TEXCOORD_0=s.acc(m['uv'].astype('<f4'),5126,'VEC2'),JOINTS_0=s.acc(m['j'],5121,'VEC4'),WEIGHTS_0=s.acc(w.astype('u1'),5121,'VEC4',True))
        ix=m['i'].astype('<u2' if len(m['p'])<65535 else '<u4').ravel(); s.mt.append(mat); s.pr.append(dict(attributes=at,indices=s.acc(ix,5123 if ix.dtype=='<u2' else 5125,'SCALAR',t=34963),material=len(s.mt)-1))
    def save(s,path,joints):
        nodes=[dict(name=n) for n in ORDER]; kids={}
        for n in ORDER:
            p=PAR[n]; p=up(p) if p else None; par=joints[p] if p else np.zeros(3); nodes[IDX[n]]['translation']=(joints[n]-par).round(5).tolist()
            if p:kids.setdefault(p,[]).append(IDX[n])
        for p,k in kids.items():nodes[IDX[p]]['children']=k
        ib=np.stack([np.eye(4,dtype='f4') for _ in ORDER])
        for n in ORDER: ib[IDX[n]][3,:3]=-joints[n]
        ia=s.acc(ib.reshape(-1,16).astype('<f4'),5126,'MAT4',t=None); nodes.append(dict(name='body',mesh=0,skin=0))
        tex=[dict(extensions=dict(EXT_texture_webp=dict(source=k)),sampler=0) for k in range(len(s.im))]
        J=dict(asset=dict(version='2.0',generator='ViZKiD Cortex, from MakeHuman CC0 data'),extensionsUsed=['EXT_texture_webp','KHR_mesh_quantization'],extensionsRequired=['EXT_texture_webp','KHR_mesh_quantization'],scene=0,scenes=[dict(nodes=[0,len(nodes)-1])],nodes=nodes,meshes=[dict(primitives=s.pr)],skins=[dict(joints=list(range(len(ORDER))),inverseBindMatrices=ia,skeleton=0)],materials=s.mt,textures=tex,images=s.im,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],accessors=s.a,bufferViews=s.v,buffers=[dict(byteLength=len(s.b))])
        while len(s.b)%4:s.b.append(0)
        J['buffers'][0]['byteLength']=len(s.b); j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
        open(path,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(s.b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(s.b),b'BIN\0')+bytes(s.b)); return 28+len(j)+len(s.b)
def make(name,sp,out):
    v=shape(sp); parts=[]; gone=np.zeros(NV,bool); ten=0.1
    wear=[('outfits','outfit',sp['outfit'],sp.get('tint'))]+([('shoes','shoes',sp['shoes'],sp.get('shoetint'))] if sp.get('shoes') else [])
    for k,_,i,_ in wear: gone[load(by(k,i)['file'])[1]['deleteVerts']]=True
    G=GLB(); jt={n:v[BM['joints'][HEAD[n]]].mean(0) for n in ORDER}; foot=[]
    def tex(im,q=80): return dict(index=G.image(webp(im,q)))
    parts.append(('skin',mesh(v,WT,dict(faceVerts=BA['faceVerts'],faceUVs=BA['faceUVs'],uvs=BA['uvs']),gone),dict(t=img(by('skins',sp['skin'])['material']['diffuse'],1024,sp.get('skintint'),level=sp.get('skinlevel',1)),q=82,r=.5)))
    for k,kind,i,tint in wear:
        e=by(k,i);mm=e['material']; p,w,a=fit(e['file'],v); foot.append(p[:,1].min()); src=mm.get(sp.get('dyekey','dye')) if tint and mm.get('dye') else mm['diffuse']; pic=img(src,1024,tint,level=sp.get('level',1)); pic=clean(pic) if sp.get('nologo') and k=='outfits' else pic; parts.append((kind,mesh(p,w,a),dict(t=pic,n=mm.get('normal'),q=80,r=mm['roughness'],two=mm['doubleSided'],mask=mm['alpha']=='mask')))
    for k,f,c,sz in [('eyes',CAT['eyeMesh'],None,256),('eyebrows',None,sp['hairtint'],256),('eyelashes',None,'#201612',256),('hair',None,sp['hairtint'],1024)]:
        e=by(k,sp[k]); mm=e['material']; p,w,a=fit(f or e['file'],v); src=mm.get('dye',mm['diffuse']) if k=='hair' else mm['diffuse']; parts.append((k,mesh(p,w,a),dict(t=img(src,sz,c,level=sp.get('hairlevel',1) if k=='hair' else 1),q=84,r=.1 if k=='eyes' else .62,mask=True,two=k!='eyes')))
    y0=min(foot+[v[:13380,1].min()]); 
    for kind,m,o in parts:
        m['p']=(m['p']-[0,y0,0])*ten; mt=dict(name=kind,pbrMetallicRoughness=dict(baseColorTexture=tex(o['t'],o['q']),metallicFactor=0,roughnessFactor=o['r']))
        if o.get('n'): mt['normalTexture']=tex(img(o['n'],sp.get('nsize',512)).convert('RGB'),86)
        if o.get('mask'): mt['alphaMode']='MASK'; mt['alphaCutoff']=.42
        if o.get('two'): mt['doubleSided']=True
        G.add(m,mt)
    jt={n:(p-[0,y0,0])*ten for n,p in jt.items()}; size=G.save(f'{out}/{name}.glb',jt); print(name,round(size/1024),'KB','tris',sum(len(m['i']) for _,m,_ in parts),'verts',sum(len(m['p']) for _,m,_ in parts),'height',round(max(m['p'][:,1].max() for _,m,_ in parts),2),'hip',jt['upperleg01.L'].round(3),'knee',jt['lowerleg01.L'].round(3),'sh',jt['upperarm01.L'].round(3),'el',jt['lowerarm01.L'].round(3),'wr',jt['wrist.L'].round(3))
