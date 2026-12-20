"""Generate compact, local geographic background vectors from OpenFreeMap/OpenMapTiles.
Data © OpenStreetMap contributors (ODbL); never loads remote tiles on the user's device.
Usage: PYTHONPATH=<mapbox-vector-tile deps> python content/build-basemap.py <TileJSON file> <cache-dir>
"""
import pathlib, json, math, sys, runpy, subprocess, gzip
from concurrent.futures import ThreadPoolExecutor
from mapbox_vector_tile import decode
from shapely.geometry import shape, box
root=pathlib.Path(__file__).resolve().parents[1]
proj=runpy.run_path(str(root/'content/build-landmarks.py'))['position']
z=13
n=2**z
meta=json.loads(pathlib.Path(sys.argv[1]).read_text())
cache=pathlib.Path(sys.argv[2]); cache.mkdir(exist_ok=True,parents=True)
regions={'moscow':(55.678,37.491,55.849,37.692),'new-york':(40.673,-74.087,40.851,-73.912),'beijing':(39.849,116.233,40.066,116.550)}
keys=('road','minorRoad','water','river','park','building','bounds','labels')
def tile(lat,lon):
    return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def merc(x,y):
    return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n)))),x/n*360-180
def fetch(pair):
    x,y=pair; f=cache/f'{z}-{x}-{y}.pbf'
    if not f.exists() or not f.stat().st_size:
        subprocess.run(['curl','-fsSL','--retry','1','--max-time','20',meta['tiles'][0].format(z=z,x=x,y=y),'-o',str(f)],check=True)
    b=f.read_bytes();return x,y,decode(gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b,default_options={'y_coord_down':True})
def geom_points(g,kind):
    if g.geom_type in ('MultiPolygon','GeometryCollection','MultiLineString'):
        for sub in g.geoms:yield from geom_points(sub,kind)
    elif g.geom_type=='Polygon' and kind in ('water','park','building'):
        if g.area>200:yield [g.exterior.coords,*[r.coords for r in g.interiors]]
    elif g.geom_type=='LineString' and kind not in ('water','park','building') and g.length>65:
        yield g.coords
def data(city,bbox):
    N,W=tile(bbox[2],bbox[1])[::-1]; S,E=tile(bbox[0],bbox[3])[::-1]
    result={k:[] for k in keys}; labels=set()
    pairs=[(x,y) for x in range(W,E+1) for y in range(N,S+1)]
    with ThreadPoolExecutor(max_workers=5) as pool:
      for x,y,layers in pool.map(fetch,pairs):
        for layer in ('water','waterway','park','landcover','transportation','transportation_name','building'):
          if layer not in layers:continue
          desc=layers[layer];ext=desc['extent']
          mapper=lambda a,b:tuple(round(q,2) for q in proj(city,*merc(x+a/ext,y+b/ext)))
          for feature in desc['features']:
            prop=feature['properties']; c=prop.get('class')
            if layer=='water':kind='water'
            elif layer=='waterway' and c in ('river','canal'):kind='river'
            elif layer=='park' or (layer=='landcover' and c in ('wood','grass')):kind='park'
            elif layer=='transportation' and c in ('motorway','trunk','primary','secondary','tertiary','minor'):kind='road' if c in ('motorway','trunk','primary','secondary') else 'minorRoad'
            elif layer=='building' and city=='moscow':kind='building'
            elif layer=='transportation_name' and c in ('primary','secondary'):
                name=prop.get('name:ru') or prop.get('name')
                if not name or name in labels or len(result['labels'])>140:continue
                g=shape(feature['geometry'])
                if g.geom_type!='LineString' or g.length<600:continue
                pt=g.interpolate(.5, normalized=True)
                if not(200<pt.x<ext-200 and 200<pt.y<ext-200):continue
                labels.add(name);result['labels'].append([name,*mapper(pt.x,pt.y)]);continue
            else:continue
            geom=shape(feature['geometry'])
            if geom.is_empty:continue
            if kind=='building':
                lat,lon=merc(x+geom.centroid.x/ext,y+geom.centroid.y/ext)
                if not (55.7435<lat<55.754 and 37.526<lon<37.551):continue
            try:g=geom.intersection(box(0,0,ext,ext)).simplify(10 if kind in ('water','park') else 6)
            except Exception:continue
            for record in geom_points(g,kind):
                if kind in ('water','park','building'):
                    result[kind].append([[mapper(a,b) for a,b,*_ in ring] for ring in record])
                else:result[kind].append([mapper(a,b) for a,b,*_ in record])
        ext=4096
        result['bounds'].append([mapper(a,b) for a,b in [(0,0),(ext,0),(ext,ext),(0,ext)]])
    print(city,len(pairs),{key:len(v) for key,v in result.items()})
    return result
for city,bbox in regions.items():
    vectors=data(city,bbox)
    assert vectors['road'] and vectors['water']
    (root/'dist/cities'/city/'basemap-data.js').write_text('window.ATLAS_BASE='+json.dumps(vectors,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')
