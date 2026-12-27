from paint import *
def new(a=0): p=Pic(); p.c.translate(256,262); p.c.scale(1.02,1.02); p.c.translate(-256,-282); return p
O={}
p=new(); body(p); tilt(p,-.12); head(p); cheeks(p); eye(p,-1,'rest'); eye(p,1,'rest'); brow(p,-1,-4); brow(p,1,-4); snout(p,'sing'); p.c.identity_matrix(); note(p,40,436,1.2,-.2); note(p,452,420,1.05,.2); O['vibe']=p
p=new(); body(p); head(p,puff=14); cheeks(p,.9); eye(p,-1,'joy'); eye(p,1,'joy'); snout(p,'chew'); cookie(p,256,436,62); paw(p,180,448,.4); paw(p,334,448,-.4); O['munch']=p
for x,y in((200,378),(322,372),(346,392)): p.ell(x,y,6,5); p.c.set_source_rgba(*h('e3a65f')); p.c.fill()
p=new(); body(p); head(p); cheeks(p,.5); eye(p,-1,'half',1.6); eye(p,1,'half',1.6); brow(p,-1,8); brow(p,1,-12); snout(p,None)
p.ell(340,420,38,34); p.c.set_source_rgba(*h(LINE)); p.c.set_line_width(26); p.c.stroke(); p.ell(340,420,38,34); p.c.set_source_rgba(*h('f2dfd6')); p.c.set_line_width(9); p.c.stroke(); p.path([(186,362),(256,368),(326,362),(320,430),(296,478),(216,478),(192,430)]); p.paint('fff6ec',[(220,392,60,50,'ffffff',.9),(306,470,80,70,'d9b8a8',.9)],w=11); p.path([(256,408),(270,398),(284,410),(274,430),(256,444),(238,430),(228,410),(242,398)]); p.paint(PINK,w=0); paw(p,178,430,.5); O['sip']=p
p=new(); body(p); head(p); cheeks(p); eye(p,-1,'bead',0,.9*2); eye(p,1,'bead',0,.9*2); brow(p,-1,6,-9); brow(p,1,6,-9); snout(p,'tongue')
p.path([(150,424),(196,404),(256,414),(316,404),(362,424),(380,490),(346,504),(312,470),(200,470),(166,504),(132,490)]); p.paint('5b4a6b',[(210,416,80,40,'9a86b4',.9),(256,500,140,40,'33283f',.8)],w=11)
p.line([(196,430),(196,454)],8,'fff0f5'); p.line([(184,442),(208,442)],8,'fff0f5')
for a,b,col in((314,432,PINK),(330,446,'9fd8ff'),(300,446,'ffe08a')): p.ell(a,b,7,7); p.c.set_source_rgba(*h(col)); p.c.fill()
paw(p,136,460,.5,36,36); paw(p,376,460,-.5,36,36); O['game']=p
p=new(); body(p); tilt(p,.07); head(p); cheeks(p,.4); eye(p,-1,'rest'); snout(p,'flat'); brow(p,-1,2,8); p.line([(330,520),(392,420),(366,300)],92,LINE); p.line([(330,520),(392,420),(366,300)],68,FUR); paw(p,336,256,-.3,60,58); O['facepalm']=p
p=new(); body(p); tilt(p,.16); head(p); cheeks(p,.95); eye(p,-1,'squeeze'); eye(p,1,'squeeze'); snout(p,'big')
for s in(-1,1): x=256+s*128; p.path([(x,232),(x+s*22,262),(x+s*8,282),(x-s*14,270)]); p.paint('a8e0ff',[(x+s*6,246,12,14,'ffffff',1)],w=8)
O['lol']=p
p=new(); body(p); head(p); cheeks(p,.35); eye(p,-1,'half',-.6); eye(p,1,'half',-.6); brow(p,-1,10,-7); brow(p,1,10,-7); snout(p,'flat'); p.line([(120,470),(200,436),(300,476)],78,LINE); p.line([(120,470),(200,436),(300,476)],54,FUR); p.line([(392,470),(312,436),(212,476)],78,LINE); p.line([(392,470),(312,436),(212,476)],54,FUR); paw(p,196,474,.3,30,28); O['nope']=p
p=new(); body(p); tilt(p,-.06); head(p); cheeks(p,1); eye(p,-1,'bead',.9,.3); eye(p,1,'bead',.9,.3); brow(p,-1,-10,-8*-1*-1) if 0 else brow(p,-1,-12,0); brow(p,1,-12,0); snout(p,'w'); p.c.identity_matrix()
p.line([(262,500),(256,440)],14,LINE); p.line([(262,500),(256,440)],7,'7fb36a')
for x,y,col in((210,420,'fff6ec'),(302,420,'ffc4d9'),(256,396,PINK)):
    for k in range(6): a=k*math.pi/3+.3; p.ell(x+17*math.cos(a),y+17*math.sin(a),14,14); p.paint(col,w=0) if 0 else (p.c.set_source_rgba(*h(LINE)),p.c.set_line_width(12),p.c.stroke())
    for k in range(6): a=k*math.pi/3+.3; p.ell(x+17*math.cos(a),y+17*math.sin(a),14,14); p.c.set_source_rgba(*h(col)); p.c.fill()
    p.ell(x,y,9,9); p.c.set_source_rgba(*h('ffcf5c')); p.c.fill()
paw(p,206,472,.3); paw(p,312,472,-.3); O['flowers']=p
def tear(p,x,y,k=1): p.path([(x,y-24*k),(x+15*k,y+4*k),(x,y+18*k),(x-15*k,y+4*k)]); p.paint('a8e0ff',[(x-3,y,9,11,'ffffff',1)],w=8)
p=new(); body(p); tilt(p,-.08); head(p); cheeks(p); eye(p,-1,'bead'); eye(p,1,'joy'); brow(p,-1,-8); snout(p,'smirk'); p.c.identity_matrix()
p.line([(400,520),(424,440)],74,LINE); p.line([(400,520),(424,440)],50,FUR)
for a,b in((404,350),(452,356)): p.line([(426,410),(a,b)],44,LINE)
for a,b in((404,350),(452,356)): p.line([(426,410),(a,b)],22,FUR)
paw(p,426,424,.05,38,34); O['peace']=p
p=new(); body(p); head(p); cheeks(p,.6); eye(p,-1,'bead',0,1.8); eye(p,1,'bead',0,1.8); brow(p,-1,4,-6); brow(p,1,4,-6); snout(p,'flat'); paw(p,150,470,.2,36,30); paw(p,362,470,-.2,36,30)
p.path([(150,400),(362,400),(378,510),(134,510)]); p.rr(144,400,224,120,16); p.paint('ffc4d9',[(200,420,120,50,'fff0f5',.9),(330,520,120,70,PINKD,.7)]); p.path([(256,470),(242,452),(250,444),(256,450),(262,444),(270,452)]); p.paint('fff0f5',w=0); O['laptop']=p
p=new(); body(p); head(p,puff=10); cheeks(p,.8); eye(p,-1,'bead',-.3,.2); eye(p,1,'bead',-.3,.2); brow(p,-1,-14); brow(p,1,-14); snout(p,'o')
for x,y in((196,408),(226,392),(258,386),(290,394),(318,408),(240,410),(276,410)): p.ell(x,y,21,18); p.paint('fff3cf',[(x-5,y-6,12,10,'ffffff',1),(x+6,y+12,14,10,'e8b95a',.9)],w=8)
p.path([(176,412),(256,418),(336,412),(318,520),(194,520)]); p.paint('fff6ec',w=11)
p.c.save(); p.path([(176,412),(256,418),(336,412),(318,520),(194,520)]); p.c.clip()
for x in(196,256,316): p.line([(x,418),(256+(x-256)*.8,520)],24,PINK)
p.c.restore(); p.path([(176,412),(256,418),(336,412),(318,520),(194,520)]); p.c.set_source_rgba(*h(LINE)); p.c.set_line_width(11); p.c.stroke(); paw(p,172,470,.3); O['popcorn']=p
p=new(); body(p); head(p); cheeks(p,.3); eye(p,-1,'bead',.6,1); eye(p,1,'bead',.6,1); brow(p,-1,0,-9); brow(p,1,0,-9); snout(p,None); p.line([(228,344),(256,332),(284,344)]); tear(p,150,318,1.1)
for s,r in((-1,-.2),(1,.2)):
    p.c.save(); p.c.translate(256+s*46,452); p.c.rotate(r); X=-s*34; p.path([(X,-46),(X+s*14,-26),(X-s*2,-8),(X+s*14,12),(X,44),(s*20,46),(s*50,16),(s*48,-22),(s*16,-48)]); p.paint('e3a65f',[(0,-20,40,30,'ffd596',.9),(0,46,50,34,'a5622f',.8)],w=10)
    for a,b in((s*10,-16),(s*24,14),(s*2,24)): p.ell(a,b,7,6); p.c.set_source_rgba(*h('5a2c20')); p.c.fill()
    p.c.restore()
paw(p,160,470,.4,38,34); paw(p,352,470,-.4,38,34); O['cookie_broke']=p
p=new(); body(p); head(p); eye(p,-1,'squeeze'); eye(p,1,'squeeze'); snout(p,None); p.path([(212,326),(300,326),(304,352),(208,352)]); p.rr(212,324,88,32,12); p.paint('fffaf0',w=8,line=INK)
for x in(234,256,278): p.line([(x,328),(x,352)],5)
p.line([(218,340),(294,340)],5); p.c.save(); p.c.set_operator(cairo.OPERATOR_ATOP); g=cairo.LinearGradient(0,90,0,330); g.add_color_stop_rgba(0,*h('7fc4ff',.75)); g.add_color_stop_rgba(1,*h('7fc4ff',0)); p.c.set_source(g); p.c.paint(); p.c.restore()
for x in(196,232,280,316): p.path([(x-9,372),(x+9,372),(x,404)]); p.paint('dff4ff',w=6)
paw(p,186,462,.8); paw(p,326,462,-.8); O['cold']=p
p=new(); body(p); tilt(p,.05); head(p); cheeks(p,.9); eye(p,-1,'joy'); eye(p,1,'joy'); snout(p,'big'); p.c.identity_matrix()
for s in(-1,1): p.ell(256+s*56,424,20,22); p.c.set_source_rgba(*h(LINE)); p.c.set_line_width(24); p.c.stroke(); p.ell(256+s*56,424,20,22); p.c.set_source_rgba(*h('f0b840')); p.c.set_line_width(8); p.c.stroke()
p.path([(202,392),(256,398),(310,392),(300,444),(256,468),(212,444)]); p.paint('ffcf5c',[(230,410,30,40,'fff3b8',1),(300,456,40,50,'c97f22',.8)],w=11); p.rr(222,476,68,30,8); p.paint('6b5a80',w=10); p.path([(256,438),(240,418),(250,410),(256,416),(262,410),(272,418)]); p.paint('fff6ec',w=0); paw(p,192,476,.5,36,32); paw(p,320,476,-.5,36,32); O['win']=p
p=new(); body(p); tilt(p,.1); head(p); cheeks(p,.4); eye(p,-1,'side',1.5,-1.3); eye(p,1,'side',1.5,-1.3); brow(p,-1,4,-4); brow(p,1,-16); snout(p,'flat'); p.c.identity_matrix(); paw(p,214,414,.5,44,38)
for x,y,r in((452,92,9),(476,54,15)): p.ell(x,y,r,r); p.paint('fff0f5',w=8)
O['hmm']=p
p=new(); body(p); head(p,dy=8); cheeks(p,.8); eye(p,-1,'rest'); eye(p,1,'rest'); snout(p,'chew',8); p.path([(296,350),(312,372),(302,390),(288,374)]); p.paint('a8e0ff',w=7)
p.path([(60,470),(150,428),(256,418),(362,428),(452,470),(452,540),(60,540)]); p.paint(PINKL,[(160,450,110,40,'ffffff',.9),(400,530,160,70,PINKD,.6)]); p.c.identity_matrix()
for x,y,k in((440,56,1),(484,20,.6)): 
    for col,w in((LINE,24),('fff0f5',10)): p.line([(x-20*k,y-20*k),(x+20*k,y-20*k)],w*k,col); p.line([(x+20*k,y-20*k),(x-20*k,y+20*k)],w*k,col); p.line([(x-20*k,y+20*k),(x+20*k,y+20*k)],w*k,col)
O['nap']=p
def vibe(t):
    p=new(); body(p); tilt(p,.13*math.sin(t)); p.c.translate(0,6*math.sin(2*t)); head(p); cheeks(p); k='joy' if math.sin(t)>.3 else 'rest'; eye(p,-1,k); eye(p,1,k); snout(p,'sing' if math.sin(2*t)>0 else 'smile'); p.c.identity_matrix(); note(p,40,436-22*math.sin(t),1.2,-.2); note(p,452,420+22*math.sin(t),1.05,.2); return p
def lol(t):
    p=new(); body(p); tilt(p,.1+.1*math.sin(t)); p.c.translate(0,7*math.sin(2*t)); head(p); cheeks(p,.95); eye(p,-1,'squeeze'); eye(p,1,'squeeze'); snout(p,'big')
    for s in(-1,1): 
        x=256+s*128; y=5*math.sin(2*t+s); p.path([(x,232+y),(x+s*22,262+y),(x+s*8,282+y),(x-s*14,270+y)]); p.paint('a8e0ff',[(x+s*6,246,12,14,'ffffff',1)],w=8)
    return p
IM={k:v.img() for k,v in O.items()}
if __name__=='__main__':
    W=Image.new('RGB',(4*270,2*270),(49,51,56))
    for i,(k,im) in enumerate(IM.items()): W.paste(im,(i%4*270+7,i//4*270+7),im)
    W.save('s1.png')
