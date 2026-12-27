# every bear, every frame: is each ear cup as wide as it should be?
import rig, numpy as np
log=[]; R0=rig.rig
def spy(*a,**k):
    q=R0(*a,**k); q._want=[c for c in q._cups]; log.append(q); return q
import moves
from rig import *
bad=0
for hx in range(-6,7,2):
    for tilt in range(-8,9,2):
        for sq in(-3,0,3,7):
            for fr in((),((9.5,38,5,17,1,3,33),(29.5,38,34,17,1,36,33)),((9.5,38,5,27),(29.5,38,34,27))):
                q=R0(hx=hx,tilt=tilt,sq=sq,front=fr)
                for c in q._cups:
                    on=c.g!=''; cols=on.any(0).sum(); 
                    if cols!=6 or (q.g[on]!=c.g[on]).any(): bad+=1; print('bad',hx,tilt,sq,cols)
print('cups wrong:',bad)
