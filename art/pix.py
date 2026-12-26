from PIL import Image
import numpy as np,math
N=40
C=dict(o='2a1518',a='8d5638',b='a96b45',c='c68a5c',d='6b3d2c',m='f4d9b2',M='d9ae84',k='1f0f12',w='ffffff',e='6d3428',p='ff97c0',P='d95c8e',q='ffd0e2',i='e98fa4',s='fbead8',S='dbb8a0',r='c23a55',t='ff8fa8',x='ff7f98',y='ffd45c',g='78b066',u='a8e0ff',U='5fa9e0',v='6b5a80',V='4a3b5c',n='e0a45c',N='a9672f',f='4a231c')
RGB={k:tuple(int(v[i:i+2],16) for i in(0,2,4)) for k,v in C.items()}
class G:
    def __init__(s): s.g=np.full((N,N),'',object)
    def put(s,x,y,c):
        if 0<=x<N and 0<=y<N: s.g[int(y),int(x)]=c
    def ell(s,cx,cy,rx,ry,c,e=2.2,clip=None):
        for y in range(N):
            for x in range(N):
                if abs((x-cx)/rx)**e+abs((y-cy)/ry)**e<=1 and (clip is None or s.g[y,x] in clip): s.g[y,x]=c
    def art(s,x,y,rows,flip=False):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r[::-1] if flip else r):
                if ch not in' .': s.put(x+i,y+j,ch)
    def out(s,c='o'):
        m=s.g!=''; l=[(x,y) for y in range(N) for x in range(N) if not m[y,x] and any(0<=x+a<N and 0<=y+b<N and m[y+b,x+a] for a,b in((1,0),(-1,0),(0,1),(0,-1)))]
        for x,y in l: s.g[y,x]=c
        return s
    def over(s,o,dx=0,dy=0):
        for y in range(N):
            for x in range(N):
                if o.g[y,x]!='': s.put(x+dx,y+dy,o.g[y,x])
        return s
    def img(s,k=6):
        a=np.zeros((N,N,4),np.uint8)
        for y in range(N):
            for x in range(N):
                if s.g[y,x]!='': a[y,x]=(*RGB[s.g[y,x]],255)
        return Image.fromarray(a).resize((N*k,N*k),0)
def it(rows,x,y,flip=False): q=G(); q.art(x,y,rows,flip); return q.out()
def body():
    q=G(); q.ell(19.5,41,11,9.5,'d',2.8); q.ell(19.2,41.4,10.5,9.2,'a',2.8); q.ell(18,41,9,8,'b',2.8); q.ell(19.5,41.5,5.5,6,'M'); q.ell(19.2,41.5,5,5.6,'m')
    return q.out()
def head(dx=0,dy=0):
    q=G(); q.ell(19.5,20.5,13,11.2,'d',2.5); q.ell(19.2,20,12.6,10.8,'a',2.5); q.ell(18.4,19,11.4,9.4,'b',2.5); q.ell(15,14,5.5,3,'c',2)
    q.out(); 
    b=G()                                    # headband
    for k in range(-90,91,2):
        t=math.radians(k); 
        for r,c in((0,'P'),(1,'p')): b.put(round(19.5+math.sin(t)*(13.6+r)),round(20.5-math.cos(t)*(14+r)),c)
    for x,y in((14,7),(15,6),(16,6)): b.put(x,y,'q')
    b.out(); 
    for y in range(20,N): b.g[y]=''
    q.over(b)
    for s in(-1,1):
        e=G(); x=19.5+s*11.8; e.ell(x,10.3,3.9,3.9,'a' if s>0 else 'b'); e.ell(x,11,2,2.1,'i')
        if s>0: 
            for a,bb in((33,6),(34,6),(34,7),(35,8),(35,7)): e.g[bb,a]=''
        else: e.put(5,9,'c'); e.put(6,8,'c')
        e.out(); q.over(e)
    for s in(-1,1): 
        R=['.qpp','qqpp','qppp','qppp','pppP','ppPP','ppPP','.PPP']; c=it(R,3 if s<0 else 33,17); q.over(c); 
        for y in range(18,24): q.put(7 if s<0 else 32,y,'q' if y<22 else 'i')
    q.over(it(['...c...','c..bc..','cb.bb.c','.bbbbbb','..bbbb.'],16,3)); q.art(17,8,['bbbbbb','bbbbbb','bbbbbb'])
    z=G(); z.over(q,dx,dy); return z
def muz(q,m,dx=0,dy=0):
    r=G(); r.ell(19.5,26,6.4,4.6,'M',2.2); r.ell(19.2,25.5,6,4.1,'m',2.2); r.art(17,22,['kkkkkk','kwkkkk','.kkkk.','..kk..'])
    A={'cat':(16,26,['k..kk..k','kk.kk.kk','.kk..kk.']),'sing':(16,26,['kkkkkkkk','kwrrrrrk','.krttrk.','..kkkk..']),'chew':(17,27,['.kk.k.','k..k.k']),'flat':(17,27,['kkkkkk']),'tongue':(16,26,['kkkkkkkk','...kttk.','...kttk.','....kk..']),'big':(15,26,['kkkkkkkkkk','kwrrrrrrwk','krrttttrrk','.krttttrk.','..kkkkkk..'])}
    if m: r.art(*A[m][:2],A[m][2])
    q.over(r,dx,dy)
def eyes(q,k,dx=0,dy=0,only=None):
    L={'bead':['.kkk.','kwwkk','kwwkk','kkkkk','kkkwk','.eee.'],'rest':['k...k','kk.kk','.kkk.'],'joy':['.kkk.','kk.kk','k...k'],'gt':['kk...','.kkk.','...kk','.kkk.','kk...'],'half':['ddddd','kkkkk','kkwwk','kkwwk','.eee.'],'halfl':['ddddd','kkkkk','kwwkk','kwwkk','.eee.']}[k]
    y=20-len(L)//2
    if only!=1: q.art(10+dx,y+dy,L)
    if only!=-1: q.art(25+dx,y+dy,L,flip=k=='gt')
def cheek(q,dx=0,dy=0):
    for x in(9,10,11,28,29,30): q.put(x+dx,25+dy,'x')
    for x in(10,29): q.put(x+dx,26+dy,'x')
def brow(q,k,dy=0):
    for s,x in((-1,10),(1,26)): q.art(x,14+dy,{'flat':['dddd'],'mad':['dd..','..dd'],'up':['.ddd','d...']}[k],s>0)
PAW=['.bccb.','bbbbbb','abbbba','adbdba','.aaaa.']
paw=lambda x,y: it(PAW,x,y)
NOTE=['..pp','..pP','..p.','.pp.','ppp.','.p..']
O={}
def mk(n,e,m,b=None,dx=0,ch=True):
    q=body(); q.over(head(dx)); 
    if ch: cheek(q,dx)
    muz(q,m,dx); 
    if e: eyes(q,e,dx)
    if b: brow(q,b)
    O[n]=q; return q
q=mk('vibe','rest','sing',dx=0); q.over(it(NOTE,0,3)); q.over(it(NOTE,35,1))
q=mk('munch','joy','chew'); q.over(it(['..nnn...','.nnnnn..','nnfnn...','nnnnnfn.','nfnnnnnN','nnnfnnNN','.NnnnfN.','..NNNN..'],16,32)); q.over(paw(10,33)); q.over(paw(24,33)); q.put(25,29,'n'); q.put(13,30,'n')
q=mk('sip','half',None,'flat'); q.over(it(['sssssssss..','ssppsppssss','sppppppss.s','sspppppsS.s','sssppppsSss','ssssppsSS..','.SSSSSSS...'],15,28)); q.over(paw(10,32)); q.over(paw(24,32))
q=mk('game','bead','tongue','flat',dx=0); q.over(it(['.vvv......vvv.','vvvvvvvvvvvvvv','vvwvvvvvvvpvvv','vwwwvvvvvyvuvV','vvwvvvvvvvgvVV','vvvvVVVVVVvvVV','vVV........VVV'],13,32)); q.over(paw(8,34)); q.over(paw(26,34))
q=mk('facepalm',None,'flat',ch=False); eyes(q,'rest',only=-1); z=G(); 
for t in range(24): z.ell(33-t*.18,40-t*.62,2.8,2.8,'b')
z.out(); q.over(z); q.over(it(['..cbbb..','.cbbbbb.','cbbbbbba','bbbbbbba','bbdbdbba','abdbdbaa','.aaaaaa.'],24,18))
q=mk('lol','gt','big'); T=['..u..','.uwu.','uwuuU','.uUU.']; q.over(it(T,6,20)); q.over(it(T,29,20))
q=mk('nope','halfl','flat','mad',ch=False); q.over(it(['.bbbbbbbb.....','bbbbbbbbbbbb..','aaaaaaabbbbbb.'],8,33)); q.over(it(['....bbbbbbbb.','..bbbbbbbbbbb','.bbbbbbbbaaaa'],17,35)); q.over(it(['ccb','bbbb','ada'],16,35))
q=mk('flowers','bead','cat','up'); F=lambda c: ['.%s.%s.'%(c,c),'%sy%s'%(c*2,c*2),'.yyy.','%sy%s'%(c*2,c*2),'.%s.%s.'%(c,c)]
for x in(15,19,23): q.over(it(['g']*4,x+1,34))
q.over(it(F('w'),12,31)); q.over(it(F('q'),23,31)); q.over(it(F('p'),17,31)); q.over(paw(11,35)); q.over(paw(23,35))
def vibe(k):
    d=[0,1,2,1][k%4]; dx=[-1,-1,0,1,1,1,0,-1][k]; q=body(); q.over(head(dx,d)); cheek(q,dx,d); muz(q,'sing' if k%4<2 else 'cat',dx,d); eyes(q,'joy' if k%4==2 else 'rest',dx,d); q.over(it(NOTE,0,29-k%4)); q.over(it(NOTE,35,26+k%4)); return q
def lol(k):
    d=k%2; q=body(); q.over(head(0,d)); cheek(q,0,d); muz(q,'big',0,d); eyes(q,'gt',0,d); T=['..u..','.uwu.','uwuuU','.uUU.']; q.over(it(T,6,20+d+k%4//2)); q.over(it(T,29,20+d+(k+1)%4//2)); return q
IM={k:v.img() for k,v in O.items()}
if __name__=='__main__':
    W=Image.new('RGB',(4*270,2*270),(49,51,56))
    for i,(k,im) in enumerate(IM.items()): W.paste(im,(i%4*270+15,i//4*270+15),im)
    W.save('s2.png')
