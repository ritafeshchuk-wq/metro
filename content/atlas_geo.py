"""Shared geographic projection and distance for the five Atlas city canvases."""
import math

def gcj(lat,lon):
    x,y=lon-105,lat-35
    u=-100+2*x+3*y+.2*y*y+.1*x*y+.2*math.sqrt(abs(x))
    v=300+x+2*y+.1*x*x+.1*x*y+.1*math.sqrt(abs(x))
    add=(20*math.sin(6*x*math.pi)+20*math.sin(2*x*math.pi))*2/3
    u+=add+(20*math.sin(y*math.pi)+40*math.sin(y/3*math.pi))*2/3+(160*math.sin(y/12*math.pi)+320*math.sin(y*math.pi/30))*2/3
    v+=add+(20*math.sin(x*math.pi)+40*math.sin(x/3*math.pi))*2/3+(150*math.sin(x/12*math.pi)+300*math.sin(x/30*math.pi))*2/3
    a,ee,phi=6378245,.006693421622965943,math.radians(lat)
    k=1-ee*math.sin(phi)**2
    return lat+math.degrees(u/((a*(1-ee))/(k**1.5))),lon+math.degrees(v/((a/math.sqrt(k))*math.cos(phi)))
EXTRA={'paris':(1.95,49.12,2630,4000),'istanbul':(27.92,41.55,3020,4000),'dubai':(54.95,25.58,3630,4000)}
def pos(city,lat,lon):
    if city in EXTRA:
        w,n,sx,sy=EXTRA[city]
        return (lon-w)*sx,(n-lat)*sy
    if city=='moscow':return (lon-37.1)*2050,(56.02-lat)*3600
    if city=='london':return (lon+.64)*2500,(51.75-lat)*4000
    if city=='seoul':return (lon-126)*2600,(38.2-lat)*3300
    if city=='new-york':
        x,y,a=(lon+74)*.758,lat-40.70,.25
        return (x*math.cos(a)-y*math.sin(a)+.18)*4000,(.24-x*math.sin(a)-y*math.cos(a))*4000
    a,b=gcj(lat,lon)
    return (b-115.9)*2100,(40.36-a)*2700
def unpos(city,x,y):
    if city in EXTRA:
        w,n,sx,sy=EXTRA[city]
        return n-y/sy,w+x/sx
    if city=='moscow':return 56.02-y/3600,37.1+x/2050
    if city=='london':return 51.75-y/4000,x/2500-.64
    if city=='seoul':return 38.2-y/3300,126+x/2600
    if city=='new-york':
        u,v,a=x/4000-.18,.24-y/4000,.25
        return 40.7-u*math.sin(a)+v*math.cos(a),-74+(u*math.cos(a)+v*math.sin(a))/.758
    a,b=40.36-y/2700,115.9+x/2100;lat,lon=a,b
    for _ in range(3):
        q,r=gcj(lat,lon);lat+=a-q;lon+=b-r
    return lat,lon
def distance(lat,lon,a,b):
    return 111195*math.hypot(lat-a,(lon-b)*math.cos(math.radians((lat+a)/2)))
