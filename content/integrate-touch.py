from pathlib import Path
import re
dist=Path(__file__).resolve().parents[1]/'dist'
cities={'moscow': ('Москва','/'),'new-york':('Нью-Йорк','/cities/new-york/index.html'),'beijing':('Пекин','/cities/beijing/index.html')}
for city in cities:
    folder=dist/'cities'/city
    page=folder/'index.html'
    html=page.read_text()
    if 'atlas-app' not in html:
        nav=''.join(f'<a href="{url}"'+(' aria-current="page"' if k==city else '')+f'>{title}</a>' for k,(title,url) in cities.items())
        bar='<header class="atlas-bar"><div class="atlas-brand"><svg aria-hidden="true" width="30" height="30" viewBox="0 0 30 30" fill="none"><path d="M5 22V8h4l6 8 6-8h4v14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="24" r="2" fill="#ffb5ab"/><circle cx="25" cy="24" r="2" fill="#ffb5ab"/></svg>Атлас метро</div><nav aria-label="Город">'+nav+'</nav></header>'
        html=html.replace('</head>','<meta name="theme-color" content="#193450"><link rel="stylesheet" href="/atlas.css?v=touch1"></head>')
        html=html.replace('<body><main>','<body class="atlas-app">'+bar+'<main>')
        html=html.replace('<script src="map.js?v=tour1">','<script src="/map-touch.js?v=1"></script><script src="map.js?v=touch1">')
        page.write_text(html)
    file=folder/'map.js';js=file.read_text()
    if 'window.bindMapTouch' not in js:
        a=js.index('const points=new Map();let start=null,moved=false,origin=null;')
        b=js.index("cv.addEventListener('wheel'",a)
        js=js[:a]+'''const touch=window.bindMapTouch(cv,{
 clamp, tap, read:()=>({z,tx,ty}), start:()=>{out.hidden=true;},
 write:v=>{({z,tx,ty}=v);redraw();}
});
let drag=null;
cv.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'||e.button!==0||drag)return;
 const q=get(e);
 drag={id:e.pointerId,x:q.x,y:q.y,tx,ty,moved:false};
 cv.setPointerCapture(e.pointerId);out.hidden=true;
});
cv.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 const q=get(e),dx=q.x-drag.x,dy=q.y-drag.y;
 if(!drag.moved && Math.hypot(dx,dy)<6)return;
 drag.moved=true;tx=drag.tx+dx;ty=drag.ty+dy;redraw();
});
function end(e){
 if(drag?.id!==e.pointerId)return;
 const previous=drag;drag=null;
 const q=get(e);
 if(e.type==='pointerup'&&!previous.moved&&Math.hypot(q.x-previous.x,q.y-previous.y)<6)tap(q.x,q.y);
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,end);
'''+js[b:]
        js=js.replace("window.addEventListener('blur',()=>{points.clear();origin=null;});", "window.addEventListener('blur',()=>{drag=null;});")
        assert 'points.clear' not in js
        js=js.replace('const touch=window.bindMapTouch','window.bindMapTouch')
        file.write_text(js)
# Keep Moscow on the original URL; use the same city assets without an iframe.
html=(dist/'cities/moscow/index.html').read_text()
html=re.sub(r'<head>', '<head><base href="/cities/moscow/"><script src="/atlas.js?v=touch1"></script>',html, count=1)
html=html.replace('<title>Метро Москвы | Интерактивная карта</title>','<title>Атлас метро · Москва</title>')
(dist/'index.html').write_text(html)
