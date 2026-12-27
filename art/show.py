import set1,pix,math
from PIL import Image,ImageDraw,ImageFont
F=lambda z:ImageFont.truetype('/home/claude/x/brew/Brew-Project/brew/Windows/fonts/Figtree_600SemiBold.ttf',z)
fr=[]; K=list(set1.IM); R=list(pix.IM)
for k in range(8):
    t=k*math.pi/4; A=dict(set1.IM); B=dict(pix.IM); A['vibe']=set1.vibe(t).img(); A['lol']=set1.lol(t).img(); B['vibe']=pix.vibe(k).img(); B['lol']=pix.lol(k).img()
    W=Image.new('RGB',(1096,1810),(49,51,56)); d=ImageDraw.Draw(W); y=0
    for n,S,E in(('1  painted',A,K),('2  pixel',B,R)):
        d.text((18,y+10),n,fill=(255,158,196),font=F(26))
        for i,e in enumerate(E): im=S[e]; W.paste(im,(i%4*270+8+(256-im.width)//2,y+46+i//4*266+(256-im.height)),im)
        y+=60+(len(E)+3)//4*266
        for i,e in enumerate(E): t2=S[e].resize((32,32),1); W.paste(t2,(18+i*42,y-6),t2)
        y+=40
    fr.append(W)
fr[1].save('show.png'); q=fr[1].quantize(255,dither=0); f=[x.quantize(palette=q,dither=0) for x in fr]; f[0].save('bear-own-prototypes.gif',save_all=True,append_images=f[1:],duration=100,loop=0)
