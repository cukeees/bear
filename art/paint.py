try: import cairo
except ImportError: import cairocffi as cairo
import math,numpy as np
from PIL import Image
S=512
def h(c,a=1): return tuple(int(c[i:i+2],16)/255 for i in(0,2,4))+(a,)
LINE='4a2a22'; FUR='a9714b'; FURL='c98f63'; FURD='7d4a35'; CREAM='f6dfc0'; CREAMD='dcb48c'; PINK='ff9ec4'; PINKL='ffd3e4'; PINKD='d9628f'; INK='2c1716'
class Pic:
    def __init__(s): s.sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,S,S); s.c=cairo.Context(s.sf); s.c.set_line_cap(cairo.LINE_CAP_ROUND); s.c.set_line_join(cairo.LINE_JOIN_ROUND)
    def path(s,pts,close=True):
        """smooth curve through the points"""
        c=s.c; n=len(pts); c.new_path(); c.move_to(*pts[0]); r=range(n if close else n-1)
        for i in r:
            g=lambda k: pts[k%n] if close else pts[max(0,min(n-1,k))]
            p0,p1,p2,p3=g(i-1),g(i),g(i+1),g(i+2); t=1/6
            c.curve_to(p1[0]+(p2[0]-p0[0])*t,p1[1]+(p2[1]-p0[1])*t,p2[0]-(p3[0]-p1[0])*t,p2[1]-(p3[1]-p1[1])*t,*p2)
        if close: c.close_path()
    def ell(s,x,y,rx,ry,rot=0,a0=0,a1=2*math.pi):
        c=s.c; c.new_path(); c.save(); c.translate(x,y); c.rotate(rot); c.scale(rx,ry); c.arc(0,0,1,a0,a1); c.restore()
    def rr(s,x,y,w,hh,r):
        c=s.c; c.new_path(); c.arc(x+w-r,y+r,r,-math.pi/2,0); c.arc(x+w-r,y+hh-r,r,0,math.pi/2); c.arc(x+r,y+hh-r,r,math.pi/2,math.pi); c.arc(x+r,y+r,r,math.pi,1.5*math.pi); c.close_path()
    def paint(s,fill,blobs=(),line=LINE,w=12):
        """flat colour, soft airbrush blobs inside, then the line on top"""
        c=s.c; p=c.copy_path(); c.set_source_rgba(*h(fill)); c.fill(); c.append_path(p); c.save(); c.clip()
        for x,y,rx,ry,col,a in blobs:
            c.save(); c.translate(x,y); c.scale(rx,ry); g=cairo.RadialGradient(0,0,0,0,0,1)
            for t in(0,.25,.5,.75,1): g.add_color_stop_rgba(t,*h(col,a*(.5+.5*math.cos(math.pi*t))))
            c.set_source(g); c.arc(0,0,1,0,7); c.fill(); c.restore()
        c.restore()
        if w: c.new_path(); c.append_path(p); c.set_source_rgba(*h(line)); c.set_line_width(w); c.stroke()
        c.new_path()
    def line(s,pts,w=9,col=INK):
        s.path(pts,False); s.c.set_source_rgba(*h(col)); s.c.set_line_width(w); s.c.stroke()
    def img(s,out=256):
        a=np.ndarray((S,S,4),np.uint8,bytes(s.sf.get_data())).astype(float)
        al=a[...,3:4]; rgb=np.where(al>0,a[...,2::-1]*255/np.maximum(al,1),0)
        r=np.random.default_rng(3); n=np.array(Image.fromarray((r.random((90,90))*255).astype(np.uint8)).resize((S,S),3)).astype(float)/255+r.random((S,S))*.5   # paper grain
        rgb*=(1+(n[...,None]-.75)*.09); im=Image.fromarray(np.concatenate([rgb.clip(0,255),al],-1).astype(np.uint8),'RGBA'); return im.resize((out,out),1)
def head(p,dx=0,dy=0,puff=0,band=True):
    c=p.c; c.save(); c.translate(dx,dy)
    p.path([(256,112),(338,124),(402,178),(424,256),(412+puff,332),(350,392),(256,406),(162,392),(100-puff,332),(88,256),(110,178),(174,124)])
    p.paint(FUR,[(206,166,150,90,FURL,.95),(256,410,220,76,FURD,.75),(424,300,80,150,FURD,.6),(256,150,60,40,FURL,.4)])
    if band:
        for col,w in((LINE,50),(PINKD,28),(PINK,20)): 
            p.path([(92,232),(112,162),(172,108),(256,90),(340,108),(400,162),(420,232)],False); c.set_source_rgba(*h(col)); c.set_line_width(w); c.stroke()
        p.path([(150,122),(192,100),(240,90)],False); c.set_source_rgba(*h(PINKL)); c.set_line_width(7); c.stroke()
        for s in(-1,1):
            x=256+s*172; p.rr(x-25,216,50,104,24); p.paint('fff0f5',[(x,310,40,50,PINKD,.5)]); x+=s*22; p.path([(x-s*16,206),(x+s*20,218),(x+s*32,268),(x+s*20,318),(x-s*16,330)]); p.paint(PINK,[(x-6,232,34,36,PINKL,.95),(x+4,326,44,50,PINKD,.9)])
            for a,b,r in((0,10,7),(-9,-3,3.6),(0,-7,3.6),(9,-3,3.6)): p.ell(x+s*8+a,266+b,r,r*.9); c.set_source_rgba(*h('fff0f5')); c.fill()
    for s in(-1,1):
        x,y=256+s*134,122
        if s<0: p.path([(x-50,y+8),(x-36,y-38),(x+4,y-50),(x+44,y-26),(x+52,y+24),(x+10,y+56),(x-34,y+48)])
        else: p.path([(x-48,y+20),(x-42,y-28),(x-6,y-50),(x+14,y-46),(x+20,y-26),(x+36,y-32),(x+50,y+4),(x+36,y+44),(x-8,y+56)])   # the nibbled ear
        p.paint(FUR,[(x-14,y-26,54,44,FURL,.8),(x+22,y+34,50,46,FURD,.7)]); p.ell(x+s*1,y+2,27,27,s*.2); p.paint('f0a3ae',[(x,y+28,30,24,'b8607a',.8)],w=0)
    # a messy tuft over the band
    p.path([(222,122),(214,86),(238,98),(250,52),(268,92),(300,74),(288,124),(254,134)]); p.paint(FUR,[(244,80,34,40,FURL,.9),(280,120,34,24,FURD,.5)],w=10)
    p.path([(226,128),(256,122),(284,130),(256,150)]); p.paint(FUR,[(244,136,40,20,FURL,.7)],w=0)
    c.restore()
def snout(p,mouth='smile',dy=0):
    c=p.c; c.save(); c.translate(0,dy)
    p.path([(256,268),(296,270),(334,302),(328,350),(286,374),(256,372),(226,374),(184,350),(178,302),(216,270)]); p.paint(CREAM,[(236,296,70,44,'fffaf0',.9),(256,384,100,42,CREAMD,.95)],w=0)
    if mouth=='smile': p.line([(212,326),(228,344),(256,328),(284,344),(300,326)])
    if mouth=='w': p.line([(216,324),(226,340),(242,341),(256,326),(270,341),(286,340),(296,324)])
    if mouth=='flat': p.line([(222,340),(256,335),(292,342)])
    if mouth=='smirk': p.line([(224,340),(262,344),(302,322)]); p.path([(276,341),(288,335),(285,352)]); p.paint('fffaf0',w=4)
    if mouth in('big','sing'):
        k=1 if mouth=='big' else .72; X=lambda x:256+(x-256)*k
        p.path([(X(206),322),(256,328),(X(306),322),(X(298),362),(256,388),(X(214),362)]); p.paint('7a2436',[(256,392,46,30,'ff8fa8',1.4)],w=9,line=INK); p.path([(X(222),328),(X(240),331),(X(232),345)]); p.paint('fffaf0',w=0)
    if mouth=='tongue': p.line([(214,330),(256,338),(298,330)]); p.path([(258,338),(292,334),(292,362),(276,370),(260,360)]); p.paint('ff9ab0',[(276,366,24,16,'d9628f',.8)],w=7,line=INK)
    if mouth=='chew': p.line([(234,342),(248,336),(262,344),(280,338)])
    if mouth=='o': p.ell(256,340,13,15); p.paint('7a2436',w=8,line=INK)
    p.path([(256,280),(278,284),(284,298),(268,314),(256,318),(244,314),(228,298),(234,284)]); p.paint(INK,[(248,290,16,9,'9a7470',1.2)],w=0)
    c.restore()
def cheeks(p,a=.75):
    for s in(-1,1): p.ell(256+s*122,312,38,24); p.paint(FUR,[(256+s*122,312,38,24,'ff7f96',a)],w=0) if 0 else blush(p,256+s*120,310,a)
def blush(p,x,y,a):
    c=p.c; c.save(); c.translate(x,y); c.scale(40,26); g=cairo.RadialGradient(0,0,0,0,0,1); g.add_color_stop_rgba(0,*h('ff7690',a)); g.add_color_stop_rgba(.5,*h('ff7690',a*.55)); g.add_color_stop_rgba(1,*h('ff7690',0)); c.set_source(g); c.arc(0,0,1,0,7); c.fill(); c.restore()
def eye(p,s,k='bead',lx=0,ly=0):
    x,y=256+s*80,254; c=p.c
    if k in('bead','side','half'):
        p.ell(x,y,25,31); p.paint(INK,[(x,y+20,26,20,'8a4a3a',1.3)],w=0)
        X=x-8+lx*9; Y=y-11+ly*8; p.ell(X,Y,9.5,11); c.set_source_rgba(1,1,1,1); c.fill(); p.ell(x+9+lx*4,y+13,4.5,4.5); c.set_source_rgba(1,.85,.9,1); c.fill()
        if k=='half': 
            c.save(); p.ell(x,y,27,33); c.clip(); c.rectangle(x-40,y-50,80,42); c.set_source_rgba(*h(FUR)); c.fill(); c.restore(); p.line([(x-30,y-9),(x,y-12),(x+30,y-8)],10)
    if k=='joy': p.line([(x-28,y+10),(x-14,y-10),(x,y-16),(x+14,y-10),(x+28,y+10)],11)
    if k=='rest': p.line([(x-28,y-4),(x-12,y+10),(x+4,y+12),(x+28,y-2)],11); p.line([(x+s*20,y+6),(x+s*33,y+12)],7)
    if k=='squeeze': p.line([(x-s*(-22),y-16),(x-s*20,y+2),(x-s*(-22),y+18)],11)
def brow(p,s,dy=0,tilt=0): x=256+s*80; p.line([(x-20,205+dy+s*tilt),(x,199+dy),(x+20,205+dy-s*tilt)],10,'5c3427')
def body(p):
    p.path([(152,524),(152,452),(184,404),(256,384),(328,404),(360,452),(360,524)]); p.paint(FUR,[(200,430,70,80,FURL,.8),(350,500,80,110,FURD,.8),(256,396,120,34,FURD,.8)])
    p.path([(202,530),(208,470),(256,440),(304,470),(310,530)]); p.paint(CREAM,[(240,480,50,40,'fffaf0',.8),(300,520,50,50,CREAMD,.9)],w=0)
def paw(p,x,y,r=0,w=44,hh=40):
    c=p.c; c.save(); c.translate(x,y); c.rotate(r); p.path([(-w,4),(-w*.7,-hh*.8),(0,-hh),(w*.7,-hh*.8),(w,4),(w*.6,hh*.9),(-w*.6,hh*.9)]); p.paint(FUR,[(-12,-18,40,30,FURL,.9),(10,34,50,30,FURD,.8)],w=11)
    for k in(-14,8): p.line([(k,-hh+14),(k+2,-hh+28)],6,LINE)
    c.restore()
def tilt(p,a): p.c.translate(256,330); p.c.rotate(a); p.c.translate(-256,-330)
def note(p,x,y,k=1,r=0):
    c=p.c; c.save(); c.translate(x,y); c.rotate(r); c.scale(k,k)
    for col,w,e in((LINE,22,7),(PINK,9,0)):
        p.line([(14,18),(14,-34),(38,-26),(40,-8)],w,col); p.ell(2,20,14+e,11+e,-.3); c.set_source_rgba(*h(col)); c.fill()
    c.restore()
def cookie(p,x,y,r=58):
    p.path([(x+r*.35,y-r*.9),(x+r*.3,y-r*.55),(x+r*.62,y-r*.5),(x+r*.62,y-r*.15),(x+r*.98,y-r*.05),(x+r*.8,y+r*.6),(x+r*.2,y+r),(x-r*.5,y+r*.86),(x-r,y+r*.2),(x-r*.85,y-r*.5),(x-r*.3,y-r*.95)]); p.paint('e3a65f',[(x-18,y-20,50,40,'ffd596',.9),(x+18,y+50,70,44,'a5622f',.8)],w=11)
    for a,b in((-26,-20),(8,8),(-18,24),(28,28),(2,-34)): p.ell(x+a,y+b,8.5,7.5,.4); c=p.c; c.set_source_rgba(*h('5a2c20')); c.fill()
