import sys
from moves import A
from PIL import Image
def sheet(names,fn,k=3,C=14):
    rows=[]; 
    for n in names:
        f=A['bear_'+n][0]
        for i in range(0,len(f),C): rows.append(f[i:i+C])
    W=Image.new('RGB',(C*(40*k+4),len(rows)*(40*k+6)),(49,51,56))
    for j,r in enumerate(rows):
        for i,q in enumerate(r): g=q.img(k); W.paste(g,(i*(40*k+4),j*(40*k+6)),g)
    W.save(fn)
if __name__=='__main__':
    sheet(['spin','munch','sleep','faint','bonk','zoomies'],'q1.png'); sheet(['lol','sob','rage','love','type','game','dance','party','gasp'],'q2.png')
    W=Image.new('RGB',(25*54,4*54),(49,51,56))
    from PIL import ImageDraw
    d=ImageDraw.Draw(W); d.rectangle((0,108,W.width,216),fill=(255,255,255))
    for i,(f,m) in enumerate(A.values()):
        g=Image.new('RGBA',(128,128)); g.paste(f[len(f)//2 if len(f)>9 else 1].img(3),(4,4))
        for r,s in enumerate((48,22,48,22)): t=g.resize((s,s),1); W.paste(t,(i*54+3+(48-s)//2,r*54+3+(48-s)//2),t)
    W.save('q3.png')
