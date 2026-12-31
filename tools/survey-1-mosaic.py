import tifffile,numpy as np
D='/home/claude/dem/'
# mosaic 26-28 x 418-419 at 2 m, and 1 m crop round Half Dome
E0,N1=260000,4190000; W,H=30000,20000
out=np.full((H//2,W//2),np.nan,np.float32)
crop=None; cx0,cy1,cw,ch=275200,4182200,3400,3000   # E,N(top)
crop=np.full((ch,cw),np.nan,np.float32)
for tx in (26,27,28):
    for ty in (419,418):
        f=f'{D}x{tx}y{ty}.tif'
        a=tifffile.imread(f); a=np.where(a<-1000,np.nan,a)
        a=a[6:10006,6:10006]
        e=tx*10000-E0; n=N1-ty*10000 
        s=np.nanmean(np.stack([a[0::2,0::2],a[1::2,0::2],a[0::2,1::2],a[1::2,1::2]]),0)
        out[n//2:n//2+5000,e//2:e//2+5000]=s
        # crop
        x0=max(cx0,tx*10000);x1=min(cx0+cw,tx*10000+10000);y1=min(cy1,ty*10000);y0=max(cy1-ch,ty*10000-10000)
        if x1>x0 and y1>y0:
            crop[cy1-y1:cy1-y0,x0-cx0:x1-cx0]=a[ty*10000-y1:ty*10000-y0,x0-tx*10000:x1-tx*10000]
        print(tx,ty,np.nanmin(a),np.nanmax(a),np.isnan(a).mean())
np.save(D+'m2.npy',out); np.save(D+'hd1.npy',crop)
print(np.isnan(crop).mean(), np.nanmax(crop), np.unravel_index(np.nanargmax(crop),crop.shape))
