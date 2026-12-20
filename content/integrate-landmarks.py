from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
for city in ('moscow','new-york','beijing'):
    folder=root/'dist/cities'/city
    page=folder/'index.html'
    html=page.read_text()
    if 'landmarks.js' not in html:
        html=html.replace('</head>','<link rel="stylesheet" href="../../landmarks.css?v=1"></head>')
        html=html.replace('<script src="map.js?v=audio1">','<script src="landmark-data.js?v=1"></script><script src="../../landmarks.js?v=1"></script><script src="map.js?v=tour1">')
        assert 'landmarks.js' in html
        page.write_text(html)
    file=folder/'map.js'
    js=file.read_text()
    if 'window.MetroLandmarks' in js: continue
    filtered=city!='new-york'
    open_station=("if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}" if filtered else '')+'card(s,true);'
    js=js.replace('function draw(){', '''const landmarks=window.MetroLandmarks({
 stops:P,routes:D.routes,ctx,info,hint:by('hint'),stopVoice:()=>window.MetroVoice?.stop(),
 clearStation:()=>card(null),openStation:s=>{'''+open_station+'''},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
function draw(){''')
    js=js.replace('\n}\nfunction node(', '\n landmarks.paint(z,tx,ty,w,h);\n}\nfunction node(',1)
    assert 'landmarks.paint' in js
    js=js.replace('function card(s,recenter=false){','function card(s,recenter=false){\n landmarks.reset();')
    js=js.replace(' if(recenter){',' landmarks.addStationLinks(s);\n if(recenter){',1)
    js=js.replace(' card(best);',' if(!landmarks.pick(x,y,dd))card(best);',1)
    tag=" if(!matches.length){"
    assert tag in js
    js=js.replace(tag," const tourMatches=landmarks.search(words,normalize,out,p=>{out.hidden=true;input.value=p.name;input.blur();landmarks.show(p,true);});\n if(!matches.length&&!tourMatches){",1)
    file.write_text(js)
