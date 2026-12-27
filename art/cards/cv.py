import sys,os; sys.path[:0]=[os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from rig import *; import cook; from cook import disc,limb,ck
import gzip,json,struct,math,random
from PIL import Image
OUT_=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../bot/assets/cards/')
def hx(s): return tuple(int(s[i:i+2],16) for i in(0,2,4))
def mix(a,b,t): return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
BAY=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
class Cv:
    def __init__(s,w=240,h=96,fill=None): s.w,s.h=w,h; s.a=np.full((h,w,3),-1,int); (fill and s.rect(0,0,w,h,fill))
    def copy(s): c=Cv(s.w,s.h); c.a=s.a.copy(); return c
    def put(s,x,y,c):
        x,y=int(x),int(y)
        if 0<=x<s.w and 0<=y<s.h: s.a[y,x]=hx(c) if isinstance(c,str) else c
    def rect(s,x,y,w,h,c):
        x,y,w,h=round(x),round(y),round(w),round(h); s.a[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]=hx(c) if isinstance(c,str) else c
    def grad(s,x,y,w,h,c1,c2,n=5,vert=True):
        """a few flat steps with a dithered edge between them"""
        a,b=hx(c1),hx(c2)
        for j in range(int(h)):
            for i in range(int(w)):
                t=(j/h if vert else i/w)*(n-1); k=int(t); f=t-k; k+= f>(BAY[(y+j)%4][(x+i)%4]+.5)/16; s.put(x+i,y+j,mix(a,b,k/(n-1)))
    def ell(s,cx,cy,rx,ry,c,e=2,clip=None):
        c=hx(c) if isinstance(c,str) else c
        for y in range(max(0,int(cy-ry-1)),min(s.h,int(cy+ry+2))):
            for x in range(max(0,int(cx-rx-1)),min(s.w,int(cx+rx+2))):
                if abs((x-cx)/rx)**e+abs((y-cy)/ry)**e<=1: s.a[y,x]=c
    def line(s,x0,y0,x1,y1,c,w=1):
        n=int(max(abs(x1-x0),abs(y1-y0),1))
        for k in range(n+1): s.rect(round(x0+(x1-x0)*k/n)-(w-1)//2,round(y0+(y1-y0)*k/n)-(w-1)//2,w,w,c)
    def art(s,x,y,rows,m):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch in m: s.put(x+i,y+j,m[ch])
    def spr(s,g,x,y,fl=False):
        a=g.g if hasattr(g,'g') else g
        for j in range(a.shape[0]):
            for i in range(a.shape[1]):
                v=a[j,a.shape[1]-1-i if fl else i]
                if v!='': s.put(x+i,y+j,RGB[v])
        return s
    def over(s,o,dx=0,dy=0):
        for y in range(o.h):
            for x in range(o.w):
                if o.a[y,x,0]>=0: s.put(x+dx,y+dy,tuple(o.a[y,x]))
        return s
    def outline(s,c='33191a'):
        m=s.a[...,0]>=0; e=np.zeros_like(m); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]; s.a[e&~m]=hx(c); return s
    def img(s,k=3,bg=(49,51,56)): a=s.a.copy(); a[a[...,0]<0]=bg; return Image.fromarray(a.astype(np.uint8)).resize((s.w*k,s.h*k),0)
def bake(name,back,front,ms,slots):
    w,h=back[0].w,back[0].h; cols={}; 
    def idx(c):
        a=c.a; o=np.zeros((h,w),np.uint8); f=a[...,0]*65536+a[...,1]*256+a[...,2]
        for v in np.unique(f[a[...,0]>=0]): cols.setdefault(int(v),len(cols)+1); o[(f==v)&(a[...,0]>=0)]=cols[int(v)]
        return o.tobytes()
    seen={}; data=[]
    def add(c):
        if c is None: return -1
        b=idx(c); 
        if b not in seen: seen[b]=len(data); data.append(b)
        return seen[b]
    B=[add(c) for c in back]; F=[add(c) for c in front]; assert len(cols)<=190,(name,len(cols))
    H=json.dumps(dict(w=w,h=h,ms=ms,colors=[[v>>16,v>>8&255,v&255] for v in cols],back=B,front=F,slots=slots),ensure_ascii=False).encode()
    z=gzip.compress(struct.pack('<I',len(H))+H+b''.join(data),9); open(OUT_+name+'.gz','wb').write(z); print(name,len(B),'frames',len(cols),'colours',len(z)//1024,'KB')
