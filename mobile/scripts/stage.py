"""Bundle the existing Atlas in the app, without modifying GitHub Pages."""
import re
import shutil
from pathlib import Path

MOBILE = Path(__file__).resolve().parents[1]
OUT = MOBILE / "www"
APP = MOBILE / "ui"
CITIES = ("moscow", "new-york", "beijing", "seoul", "london")
HEAD = '<link rel="stylesheet" href="../../metro-mobile.css">'
SCRIPT = '<script src="../../metro-mobile.js"></script>'

def replace_once(data, start, end):
    if data.count(start) != 1:
        raise ValueError(f"Expected exactly one occurrence of {start!r}")
    return data.replace(start, end)

if OUT.is_symlink() or (OUT.exists() and not OUT.is_dir()):
    raise SystemExit("Unsafe staging destination")
if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(MOBILE.parent / "docs", OUT)
shutil.copyfile(APP / "metro-mobile.js", OUT / "metro-mobile.js")
shutil.copyfile(APP / "metro-mobile.css", OUT / "metro-mobile.css")
for city in CITIES:
    city_root = OUT / "cities" / city
    html_paths = (city_root / "index.html", OUT / "index.html") if city == "moscow" else (city_root / "index.html",)
    for path in html_paths:
        html = path.read_text()
        html = replace_once(html, '</head>', HEAD + '</head>')
        html = replace_once(html, 'class="atlas-app"', f'class="atlas-app metro-mobile" data-mobile-city="{city}"')
        m = re.search(r'<script src="map\.js(?:\?[^"]*)?"></script>', html)
        if not m:
            raise ValueError(f"{path}: missing main map script")
        html = html[:m.start()] + SCRIPT + html[m.start():]
        html = html.replace('href="../../"', 'href="../../cities/moscow/index.html"')
        path.write_text(html)
    path = city_root / "map.js"
    src = path.read_text()
    hook = " window.MetroStationDepth?.mount(info,s[0]);"
    src = replace_once(src, hook, hook + "\n window.MetroMobile.station(info,s);")
    start = src.rfind("})();")
    if start < 0:
        raise ValueError(f"{city}: no map closure")
    src = src[:start] + """
window.MetroMobile.ready(id=>{
 const station=P.get(String(id));
 if(!station)return false;
 card(station,true);
 return true;
});
""" + src[start:]
    path.write_text(src)
    if not (city_root / 'station-depth-data.js').exists():
        raise ValueError(f"{city}: missing depth data")

assets = sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file())
if not any(x.endswith('.mp3') for x in assets):
    raise ValueError("Offline bundle has no audio")
print(f"Staged {len(assets)} local assets across {len(CITIES)} city maps.")
