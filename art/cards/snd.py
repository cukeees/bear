# sounds, made from nothing: numbers → waves
import numpy as np, subprocess, os
R=44100; O='/home/claude/cards/snd/'; os.makedirs(O,exist_ok=True); rng=np.random.default_rng(3)
def t(d): return np.arange(int(R*d))/R
def env(n,a=.004,d=.2,s=0,r=.02): x=np.arange(n)/R; e=np.minimum(1,x/a)*(s+(1-s)*np.exp(-x/d)); k=int(r*R); e[-k:]*=np.linspace(1,0,k); return e
def mix(L,*ps):  # (when, wave, loudness)
    o=np.zeros(int(L*R)); 
    for w,x,g in ps: i=int(w*R); x=x[:max(0,len(o)-i)]; o[i:i+len(x)]+=x*g
    return o
def bell(f,d=1.6,parts=((1,1,1),(2.76,.5,.6),(5.4,.25,.35),(8.93,.12,.2))): x=t(d); return sum(a*np.sin(2*np.pi*f*r*x)*np.exp(-x/(d*.3*k)) for r,a,k in parts)*env(len(x),.002,9,1)
def box(f,d=1.1): x=t(d); return (np.sin(2*np.pi*f*x)*np.exp(-x/.35)+.35*np.sin(2*np.pi*f*3.99*x)*np.exp(-x/.09)+.12*np.sin(2*np.pi*f*9.2*x)*np.exp(-x/.03))*env(len(x),.002,9,1)
def filt(x,lo,hi): F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/R); g=1/(1+(f/hi)**6)*(1-1/(1+(f/max(lo,1))**6)); return np.fft.irfft(F*g,len(x))
def noise(d,lo,hi): x=filt(rng.standard_normal(int(R*d)),lo,hi); return x/np.abs(x).max()
def sweep(f0,f1,d,shape=1.,wave='sin'): x=t(d); p=(x/d)**shape; f=f0*(f1/f0)**p; ph=2*np.pi*np.cumsum(f)/R; return np.sin(ph) if wave=='sin' else np.tanh(3*np.sin(ph)) if wave=='sq' else 2*((ph/2/np.pi)%1)-1
def brass(f,d,vib=0,bend=0): x=t(d); fr=f*(1+vib*np.sin(2*np.pi*5.5*x)*np.minimum(1,x/.25))*2**(bend*(x/d)**2/12); ph=2*np.pi*np.cumsum(fr)/R; b=np.minimum(1,x/.05)*(0.75+.25*np.exp(-x/.15)); return sum(np.sin(k*ph)/k**(1.1+.9*(1-b)) for k in range(1,12))*env(len(x),.02,9,1,.08)
def room(x,wet=.18,d=.35): n=int(R*d); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/R/(d*.28)); ir=filt(ir,200,5000); ir/=np.sqrt((ir**2).sum()); N=len(x)+n; y=np.fft.irfft(np.fft.rfft(x,N)*np.fft.rfft(ir,N),N); y=y[:len(x)+n]; o=np.zeros(N); o[:len(x)]=x; return o*(1-wet*.4)+y*wet
N=lambda k: 440*2**((k-69)/12)
S={}
S['cafe-bell']=room(mix(1.7,(0,bell(2093,1.5),.7),(.02,bell(2637,1.4),.4),(.21,bell(2093,1.3),.45),(.23,bell(2637,1.2),.3),(.36,bell(2093,1.2),.2)),.2)
cr=[]
for k in range(3):
    b=.02+k*.27; cr.append((b,noise(.05,900,9000)*env(int(R*.05),.001,.012),1.))
    for j in range(16): q=.012+.01*rng.random(); cr.append((b+.012+.15*rng.random()**1.6,noise(q,1500+2500*rng.random(),11000)*env(int(R*q),.0005,.004,0,.002),.35+.5*rng.random()))
    cr.append((b,noise(.09,120,500)*env(int(R*.09),.001,.03),.5))
S['cookie-crunch']=mix(1.0,*cr)
S['bonk']=room(mix(.6,(0,sweep(520,140,.16,.5)*env(int(R*.16),.001,.05),1.),(0,noise(.03,600,4000)*env(int(R*.03),.0005,.006),.5),(.05,sweep(700,1500,.13,.6)*env(int(R*.13),.01,.2),.38),(.18,sweep(1500,900,.12,1.)*env(int(R*.12),.005,.1),.28)),.12)
x=t(1.0); am=.55+.45*np.sign(np.sin(2*np.pi*(17+9*x)*x)); sl=noise(1.0,500,4200)*np.convolve(am,np.ones(300)/300,'same')*np.interp(x,[0,.08,.8,1],[0,1,.8,0]); S['slurp']=mix(1.9,(0,sl*(.6+.4*x),.9),(0,sweep(300,900,1.)*np.interp(x,[0,.1,.8,1],[0,.1,.16,0]),1),(1.18,noise(.6,300,1900)*env(int(R*.6),.07,.22),.55),(1.18,sum(sweep(210*k,150*k,.6)/k**1.4 for k in range(1,8))*env(int(R*.6),.08,.24),.35))
S['ta-da']=room(mix(1.7,(0,sum(brass(N(k),.13) for k in(60,64,67)),.25),(.17,sum(brass(N(k),1.25,.006) for k in(60,64,67,72,76)),.25),(.17,noise(1.2,4000,14000)*env(int(R*1.2),.002,.35),.35)),.22)
S['sad-trombone']=room(mix(2.9,(0,brass(N(58),.42,.004),.5),(.46,brass(N(57),.42,.004),.5),(.92,brass(N(56),.42,.004),.5),(1.38,brass(N(55),1.35,.03,-1.2),.55)),.18)
S['level-up']=room(mix(1.5,*[(k*.075,box(N(n),.9),.5) for k,n in enumerate((72,76,79,84,88,91,96))],(.55,sum(box(N(n),1.) for n in(84,88,91)),.35)),.25)
S['music-box']=room(mix(3.6,*[(k*.21,box(N(n),1.4),.5) for k,n in enumerate((79,76,84,83,79,81,76,79,74,77,81,84))],*[(k*.84,box(N(n),1.6),.35) for k,n in enumerate((60,57,62,55))]),.28)
S['boing']=mix(.95,(0,np.sin(2*np.pi*np.cumsum(190+150*np.exp(-t(.9)/.5)*np.sin(2*np.pi*(9+6*t(.9))*t(.9)))/R)*env(int(R*.9),.002,.3),.9),(0,np.sin(4*np.pi*np.cumsum(190+150*np.exp(-t(.9)/.5)*np.sin(2*np.pi*(9+6*t(.9))*t(.9)))/R)*env(int(R*.9),.002,.18),.3))
S['magic']=room(mix(1.8,*[(.035*k,box(N(n),.7),.32) for k,n in enumerate((84,86,88,91,93,96,98,100,103,105,108,110,112,115))]),.35)
S['womp']=mix(1.0,(0,np.tanh(2.5*sweep(95,42,.85,.6))*env(int(R*.85),.004,.32),.9),(0,noise(.02,200,3000)*env(int(R*.02),.0005,.006),.4))
sc=[]
for b in(0,.17,.29): sc.append((b,noise(.11,700,5200)*np.interp(t(.11),[0,.03,.07,.11],[0,1,.4,0])*(.6+.4*np.sin(2*np.pi*np.cumsum(np.linspace(300,2400,int(R*.11)))/R)),.9))
S['record-scratch']=mix(.6,*sc,(.40,sweep(900,120,.16,.7,'saw')*env(int(R*.16),.002,.07),.4))
S['drum-roll']=room(mix(2.3,*[(k*.028,noise(.07,250,7000)*env(int(R*.07),.0008,.022),.22+.5*(k/60)) for k in range(60)],(1.72,noise(.5,300,12000)*env(int(R*.5),.001,.14),1.1),(1.72,sweep(140,60,.3)*env(int(R*.3),.001,.09),1.)),.15)
S['pop']=mix(.22,(0,sweep(300,1250,.055,.6)*env(int(R*.055),.001,.05,0,.01),1),(.0,noise(.012,1000,8000)*env(int(R*.012),.0003,.003,0,.002),.4))
for n,x in S.items():
    x=np.asarray(x,float); x=x-x.mean(); x=np.tanh(x/np.abs(x).max()*1.25); x*=.82/np.abs(x).max(); loud=np.sqrt(np.mean(np.sort(x**2)[len(x)//2:])); x*=min(1,.24/loud); k=int(.01*R); x[-k:]*=np.linspace(1,0,k)
    p=subprocess.run(['/home/claude/bt/up/node_modules/ffmpeg-static/ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','128k',O+n+'.mp3'],input=(x*32767).astype('<i2').tobytes()); np.save(O+'_'+n,x)
    F=np.abs(np.fft.rfft(x)); f=np.fft.rfftfreq(len(x),1/R); rms=20*np.log10(np.sqrt((x**2).mean())); print(f'{n:15} {len(x)/R:.2f}s peak {np.abs(x).max():.2f} rms {rms:.0f} dB centre {int((F*f).sum()/F.sum())} Hz {os.path.getsize(O+n+".mp3")//1024} KB')
