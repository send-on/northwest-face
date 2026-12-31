import numpy as np, zlib, json, struct
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, zoom, median_filter
from pathlib import Path
O=Path('/home/claude/bake'); P=Path('/home/claude/northwest-face/public/world'); P.mkdir(parents=True,exist_ok=True)
r=np.radians; S=np.array([276814.,4180665.]); zv=np.array([np.sin(r(323)),np.cos(r(323))]); xv=np.array([np.sin(r(233)),np.cos(r(233))]); Y0=2100.
G=[(80,60,2560),(0,0,10240),(0,0,30720),(0,0,92160)]; Q=[.125,.25,.5,1.]
hdr={'levels':[],'y0':Y0}; blob=b''
def pack(a,q,name):
    global blob
    i=np.round(a/q).astype(np.int32); b=int(i.min()); v=i-b; assert v.max()<65536,(name,v.max())
    p=v.copy(); p[1:]-=v[:-1]; p[:,1:]-=v[:,:-1]; p[1:,1:]+=v[:-1,:-1]
    p=((p+32768)&0xffff)-32768; p=((p<<1)^(p>>31)).astype(np.uint32)&0xffff
    c=zlib.compressobj(9,zlib.DEFLATED,-15); raw=(p&255).astype('u1').tobytes()+(p>>8).astype('u1').tobytes(); z=c.compress(raw)+c.flush()
    e={'name':name,'w':a.shape[1],'h':a.shape[0],'q':q,'base':b*q,'off':len(blob),'len':len(z)}; blob+=z; print(name,a.shape,len(z)); return e
arr=[]
for i,(cx,cz,size) in enumerate(G):
    h=np.load(O/f'h{i}.npy')-Y0; e=pack(h,Q[i],f'h{i}'); e.update(cx=cx,cz=cz,size=size); arr.append(e)
    c=np.load(O/f'c{i}.npy'); res=size/1024; bad=c[...,0]<0
    nd=(c[...,3]-c[...,0])/(c[...,3]+c[...,0]+1e-3); rgb=np.clip(c[...,:3],0,2)
    hh=gaussian_filter(h,max(.8,8/res*.6)); gz,gx=np.gradient(hh,res); sl=np.degrees(np.arctan(np.hypot(gx,gz)))
    # cliffs the satellite only saw in shadow or edge-on get a neutral granite
    L=rgb.mean(-1); gran=np.array([.36,.335,.30]); ns=np.stack([gaussian_filter(np.random.default_rng(i).normal(size=h.shape),s)*s*3 for s in (1,3,9)]).sum(0)*.05
    k=np.clip((sl-44)/12,0,1)*np.clip((.42-nd)/.12,0,1); k=np.maximum(k,np.clip((L-.42)/.1,0,1)); k=np.maximum(k,np.clip((rgb[...,2]/(rgb[...,0]+1e-3)-1.02)/.1,0,1)*np.clip((sl-35)/10,0,1))[...,None]
    rgb=rgb*(1-k)+gran*(1+ns[...,None])*k
    if bad.any():
        el=h+Y0; fb=np.where((el>3000)[...,None],np.array([.30,.27,.24]),np.where((el>1500)[...,None],np.array([.07,.085,.05]),np.array([.2,.17,.1])))*(1+ns[...,None]*2)
        b=gaussian_filter(bad.astype(float),6)[...,None]; rgb=np.where(bad[...,None],fb,rgb*(1-np.clip(b*2,0,1))+fb*np.clip(b*2,0,1))
    veg=np.clip((nd-.32)/.25,0,1)*np.clip((.2-L)/.08,0,1); veg[bad]=.6*(np.abs(h[bad]+Y0-2000)<800)
    rgb=np.clip(rgb,0,.6)/.6
    n=512 if i==0 else 1024
    im=Image.fromarray((np.sqrt(rgb)*255).astype('u1')).resize((n,n),1); im.save(P/f'c{i}.jpg',quality=86,subsampling=0)
    Image.fromarray((veg*255).astype('u1')).resize((512,512),1).save(P/f'v{i}.jpg',quality=80)
# the face, seen square on
hd=gaussian_filter(np.load('/home/claude/dem/hd1.npy'),.5)
xs=np.arange(-320,660,1.); zs=np.arange(420,-260,-.5); X,Z=np.meshgrid(xs,zs); U=S+X[...,None]*xv+Z[...,None]*zv
H=map_coordinates(hd,[4182200-U[...,1]-.5,U[...,0]-275200-.5],order=1)-Y0
cm=np.maximum.accumulate(H,0); ys=np.arange(-120,598,1.); F=np.full((len(ys),len(xs)),np.nan)
for i,y in enumerate(ys):
    m=cm>=y; k=m.argmax(0); ok=m.any(0); k1=np.clip(k,1,None); a=np.take_along_axis(cm,k1[None]-1,0)[0]; b=np.take_along_axis(cm,k1[None],0)[0]
    t=np.clip((y-a)/np.maximum(b-a,1e-3),0,1); F[i]=np.where(ok,np.where(k==0,420,zs[k1-1]+(zs[k1]-zs[k1-1])*t),np.nan)
rim=np.where(np.isnan(F),-200,ys[:,None]).max(0)
fill=np.isnan(F)
for i in range(1,len(ys)): F[i]=np.where(np.isnan(F[i]),np.maximum(F[i-1]-1.2,-400),F[i])
F=gaussian_filter(median_filter(F,3),.9)
e=pack(F,1/64 if F.max()-F.min()<1000 else 1/64,'face'); e.update(x0=float(xs[0]),y0=float(ys[0]),step=1); arr.append(e)
e=pack(rim[None].repeat(2,0),.25,'rim'); arr.append(e)
np.save(O/'F.npy',F); np.save(O/'rim.npy',rim)
hdr['levels']=arr; j=json.dumps(hdr,separators=(',',':')).encode(); (P/'world.bin').write_bytes(struct.pack('<I',len(j))+j+blob)
print(len(blob)); import subprocess; print(subprocess.run(['ls','-la',str(P)],capture_output=True,text=True).stdout)
g=np.gradient(F); n=np.dstack([-g[1],-g[0],np.ones_like(F)]);n/=np.linalg.norm(n,axis=2,keepdims=True); l=np.array([.55,.35,.5]);l/=np.linalg.norm(l); s=(np.clip(n@l,0,1)*255); s[fill]*=.3; Image.fromarray(s[::-1].astype('u1')).save('/tmp/face.png')
