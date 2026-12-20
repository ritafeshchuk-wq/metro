"""Generate the Atlas's own launcher mark and splash assets, no dependencies."""
from pathlib import Path
import struct
import sys
import zlib

NAVY = (25, 52, 80)
WHITE = (244, 250, 255)
CORAL = (255, 171, 158)
PATH = ((0.26, 0.73), (0.26, 0.28), (0.50, 0.51), (0.74, 0.28), (0.74, 0.73))
MOBILE = Path(__file__).resolve().parents[1]

def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

def icon(width, height, *, transparent=False, splash=False):
    channels = 4 if transparent else 3
    pixel = lambda c: bytes((*c, 255)) if transparent else bytes(c)
    background = bytes((0,0,0,0)) if transparent else pixel(NAVY)
    white, coral = pixel(WHITE), pixel(CORAL)
    scale = min(width, height) * (0.45 if splash else (0.85 if transparent else 1))
    ox, oy = (width-scale)/2, (height-scale)/2
    pts = [(ox+x*scale, oy+y*scale) for x,y in PATH]
    thickness, dot = scale*.040, scale*.057
    rows = bytearray((width*channels+1)*height)
    for y in range(height):
        i = y*(width*channels+1)+1
        rows[i:i+width*channels] = background*width
        if not (oy+.20*scale < y < oy+.81*scale):
            continue
        for x in range(max(0,int(ox+.18*scale)), min(width,int(ox+.82*scale)+1)):
            color=None
            if (x-pts[-1][0])**2+(y-pts[-1][1])**2 <= dot**2:
                color=coral
            else:
                for (ax,ay),(bx,by) in zip(pts,pts[1:]):
                    dx,dy=bx-ax,by-ay
                    t=min(1,max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
                    if (x-ax-t*dx)**2+(y-ay-t*dy)**2 <= thickness**2:
                        color=white
                        break
            if color:
                pos=i+x*channels
                rows[pos:pos+channels]=color
    header=struct.pack('>IIBBBBB',width,height,8,6 if transparent else 2,0,0,0)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)+chunk(b'IDAT',zlib.compress(rows,6))+chunk(b'IEND',b'')

def main(target):
    if target=='ios':
        base=MOBILE/'ios/App/App/Assets.xcassets'
        for p in (base/'AppIcon.appiconset').glob('*.png'):
            p.write_bytes(icon(1024,1024))
        blob=icon(1242,1242,splash=True)
        for p in (base/'Splash.imageset').glob('*.png'):
            p.write_bytes(blob)
    elif target=='android':
        base=MOBILE/'android/app/src/main/res'
        for p in base.glob('mipmap-*/*.png'):
            w,h=struct.unpack('>II',p.read_bytes()[16:24])
            p.write_bytes(icon(w,h,transparent='foreground' in p.name))
        for p in base.glob('drawable*/splash.png'):
            w,h=struct.unpack('>II',p.read_bytes()[16:24])
            p.write_bytes(icon(w,h,splash=True))
        fill=base/'values/ic_launcher_background.xml'
        fill.write_text(fill.read_text().replace('#FFFFFF','#193450'))
    else:
        raise ValueError(target)

if __name__=='__main__':
    main(sys.argv[1])
