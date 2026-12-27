from PIL import Image,ImageDraw,ImageFont
import glob,all as X
F=ImageFont.truetype('/home/claude/x/brew/Brew-Project/brew/Windows/fonts/Figtree_600SemiBold.ttf',11); L=[('25 bears, still',[n for n in X.S if n[0]=='b']),('25 bears, moving',[n for n in X.A if n[0]=='b']),('25 cookies, still',[n for n in X.S if n[0]=='c']),('25 cookies, moving',[n for n in X.A if n[0]=='c'])]
I={}
for f in glob.glob('out/*'):
    im=Image.open(f); l=[]
    for k in range(getattr(im,'n_frames',1)): im.seek(k); l.append((im.convert('RGBA').resize((96,96),0),im.info.get('duration',100) or 100))
    I[f[4:-4]]=l
C=10; W=C*110+10; fr=[]
for t in range(0,2880,80):
    B=Image.new('RGB',(W,4*(30+3*116)),(49,51,56)); d=ImageDraw.Draw(B)
    for j,(h,ns) in enumerate(L):
        y0=j*(30+3*116); d.text((12,y0+8),h,fill=(255,158,196),font=F.font_variant(size=18))
        for i,n in enumerate(ns):
            l=I[n]; u=t%sum(m for _,m in l)
            for a,m in l:
                if u<m: break
                u-=m
            x,y=8+i%C*110,y0+34+i//C*116; B.paste(a,(x+7,y),a); d.text((x+55,y+98),n.split('_',1)[1],fill=(205,206,212),font=F,anchor='ma')
    fr.append(B)
fr[5].save('p.png'); q=fr[5].quantize(255,dither=0); f=[x.quantize(palette=q,dither=0) for x in fr]; f[0].save('emotes-preview.gif',save_all=True,append_images=f[1:],duration=80,loop=0)
