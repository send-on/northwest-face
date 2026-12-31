import numpy as np, tifffile, io, math, sys, concurrent.futures as cf, subprocess, os
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from pathlib import Path
D='/home/claude/dem/'; O=Path('/home/claude/bake'); O.mkdir(exist_ok=True)
S=np.array([276814.,4180665.]); r=np.radians
zv=np.array([np.sin(r(323)),np.cos(r(323))]); xv=np.array([np.sin(r(233)),np.cos(r(233))])
def utm2ll(E,N,zone=11):
    a=6378137;f=1/298.257222101;k0=.9996;e2=f*(2-f);ep=e2/(1-e2);M=N/k0;mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256))
    e1=(1-np.sqrt(1-e2))/(1+np.sqrt(1-e2))
    p=mu+(3*e1/2-27*e1**3/32)*np.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*np.sin(4*mu)+(151*e1**3/96)*np.sin(6*mu)
    C=ep*np.cos(p)**2;T=np.tan(p)**2;N1=a/np.sqrt(1-e2*np.sin(p)**2);R=a*(1-e2)/(1-e2*np.sin(p)**2)**1.5;d=(E-500000)/(N1*k0)
    lat=p-(N1*np.tan(p)/R)*(d*d/2-(5+3*T+10*C-4*C*C-9*ep)*d**4/24)
    lon=(d-(1+2*T+C)*d**3/6+(5-2*C+28*T-3*C*C+8*ep+24*T*T)*d**5/120)/np.cos(p)
    return np.degrees(lat),np.degrees(lon)+zone*6-183
Zt=11
def tile(xy):
    f=f'/home/claude/dem/t{Zt}_{xy[0]}_{xy[1]}.png'
    if not os.path.exists(f): subprocess.run(['curl','-sS','--retry','3','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Zt}/{xy[0]}/{xy[1]}.png'],check=True)
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); return xy,a[...,0]*256+a[...,1]+a[...,2]/256-32768
def merc(lat,lon):
    n=2**Zt*256; return (lon+180)/360*n,(1-np.arcsinh(np.tan(r(lat)))/np.pi)/2*n
def grid(cx,cz,size,n):
    c=(np.arange(n)+.5)/n*size-size/2; X,Z=np.meshgrid(cx+c,cz+c); P=S+X[...,None]*xv+Z[...,None]*zv; return P[...,0],P[...,1]
G=[(80,60,2560),(0,0,10240),(0,0,30720),(0,0,92160)]; n=1024
E,N=grid(*G[3][:2],G[3][2],n); mx,my=merc(*utm2ll(E,N)); 
tx0,tx1,ty0,ty1=[int(v//256) for v in (mx.min(),mx.max(),my.min(),my.max())]; print('tiles',tx1-tx0+1,ty1-ty0+1)
W=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256),np.float32)
with cf.ThreadPoolExecutor(8) as ex:
    for (x,y),a in ex.map(tile,[(x,y) for x in range(tx0,tx1+1) for y in range(ty0,ty1+1)]): W[(y-ty0)*256:(y-ty0+1)*256,(x-tx0)*256:(x-tx0+1)*256]=a
m2=np.load(D+'m2.npy'); hd=np.load(D+'hd1.npy')
px_levels={}
def far(E,N,sig=0):
    mx,my=merc(*utm2ll(E,N)); return map_coordinates(W,[my-ty0*256-.5,mx-tx0*256-.5],order=1,mode='nearest')
def mid(E,N,res):
    a=m2 if res<=2.5 else gaussian_filter(m2,res/2*.45)
    u=(E-260000)/2-.5;v=(4190000-N)/2-.5; h=map_coordinates(a,[v,u],order=1,mode='nearest')
    d=np.minimum(np.minimum(u,a.shape[1]-1-u),np.minimum(v,a.shape[0]-1-v))*2; return h,np.clip(d/400,0,1)
bands={b:tifffile.imread(f'/home/claude/s2/{b}.tif',key=0) for b in ('B02','B03','B04','B08')}
for i,(cx,cz,size) in enumerate(G):
    E,N=grid(cx,cz,size,n); res=size/n
    h=far(E,N)
    if i<3 or True:
        hm,w=mid(E,N,res); h=h*(1-w)+hm*w
    if i==0:
        g=gaussian_filter(hd,.7); h=map_coordinates(g,[4182200-N-.5,E-275200-.5],order=1,mode='nearest')
    np.save(O/f'h{i}.npy',h.astype(np.float32))
    # imagery
    u=(E-199980)/10-.5; v=(4200000-N)/10-.5; ok=(u>0)&(v>0)&(u<10979)&(v<10979)
    im=[]
    for b in ('B04','B03','B02','B08'):
        a=bands[b].astype(np.float32); 
        if res>10: a=gaussian_filter(a[max(0,int(v.min())-50):int(v.max())+50,max(0,int(u.min())-50):int(u.max())+50],res/10*.45); oy,ox=max(0,int(v.min())-50),max(0,int(u.min())-50)
        else: oy=ox=0
        im.append(map_coordinates(a,[v-oy,u-ox],order=3 if res<10 else 1,mode='nearest'))
    im=np.stack(im,-1)/10000.
    # terrain shading correction, sun az 131.2 el 68 in local frame
    hh=gaussian_filter(h,max(.6,10/res*.6)); gz,gx=np.gradient(hh,res); nn=np.dstack([-gx,np.ones_like(gx),-gz]); nn/=np.linalg.norm(nn,axis=2,keepdims=True)
    sd=np.array([np.sin(r(131.2)),np.cos(r(131.2))]); L=np.array([sd@xv*np.cos(r(68)),np.sin(r(68)),sd@zv*np.cos(r(68))])
    cosi=np.clip(nn@L,0,1); im=im/(.2+.8*cosi/np.sin(r(68)))[...,None]
    np.save(O/f'c{i}.npy',np.where(ok[...,None],im,-1).astype(np.float32)); print(i,res,h.min(),h.max(),np.percentile(im[...,:3],[5,50,95]),ok.mean())
