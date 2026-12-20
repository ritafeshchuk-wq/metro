from pathlib import Path
dist=Path(__file__).resolve().parents[1]/'dist'
for city in ('moscow','new-york','beijing'):
    folder=dist/'cities'/city
    page=folder/'index.html';html=page.read_text()
    if 'basemap.js' not in html:
        html=html.replace('landmarks.css?v=1','landmarks.css?v=geo1')
        html=html.replace('landmark-data.js?v=1','landmark-data.js?v=geo1').replace('landmarks.js?v=1','landmarks.js?v=geo1').replace('map.js?v=touch1','map.js?v=geo1')
        html=html.replace('<script src="/map-touch.js?v=1">','<script src="basemap-data.js?v=1"></script><script src="/basemap.js?v=1"></script><script src="/map-touch.js?v=1">')
        attrib='<div class="geo-credit"><a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>'
        html=html.replace('<aside id="error"',attrib+'<aside id="error"')
        page.write_text(html)
    file=folder/'map.js';js=file.read_text()
    if 'window.drawAtlasBase' in js:continue
    pt="ctx.lineWidth=(z<.42?"
    assert pt in js
    js=js.replace(pt,"window.drawAtlasBase?.(ctx,z);\n if(landmarks.rails()){\n "+pt,1)
    js=js.replace(" ctx.restore();\n if(z", " }\n ctx.restore();\n if(z",1) if city!='new-york' else js.replace(" ctx.restore();\n ctx.font"," }\n ctx.restore();\n ctx.font",1)
    assert ' }\n ctx.restore();' in js
    js=js.replace(" const candidates=[];"," window.labelAtlasBase?.(ctx,z,tx,ty,w,h);\n const candidates=[];",1)
    js=js.replace(" center:p=>{"," fitAll:pins=>{markArea(null);"+("filter='';route.value='';" if city!='new-york' else "")+"""const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{""",1)
    file.write_text(js)
