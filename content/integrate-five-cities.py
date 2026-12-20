from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'docs'
cities={"moscow":"Москва","new-york":"Нью-Йорк","beijing":"Пекин","seoul":"Сеул","london":"Лондон"}
for city in cities:
    paths=[root/'cities'/city/'index.html']
    if city=='moscow': paths.append(root/'index.html')
    for p in paths:
        if not p.exists(): continue
        s=p.read_text()
        nav='<nav aria-label="Город">'+''.join(
            f'<a href="{"../../" if key=="moscow" else "../../cities/"+key+"/index.html"}"'+
            (' aria-current="page"' if key==city else '')+f'>{name}</a>' for key,name in cities.items())+'</nav>'
        s,n=re.subn(r'<nav aria-label="Город">.*?</nav>', lambda _:nav,s,count=1,flags=re.S)
        if n!=1: raise ValueError(f'{p} has no city nav')
        s=re.sub(r'atlas\.css\?v=[a-zA-Z0-9_-]+','atlas.css?v=five1',s)
        s=re.sub(r'live-basemap\.js\?v=[a-zA-Z0-9_-]+','live-basemap.js?v=five1',s)
        if p==root/'index.html':
            # Run after the base URL is available.
            s=re.sub(r'<script src="../../atlas\.js\?v=[^"]+"></script>','<script defer src="../../atlas.js?v=five1"></script>',s)
        p.write_text(s)
