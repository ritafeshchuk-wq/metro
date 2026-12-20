from pathlib import Path
root=Path(__file__).resolve().parents[1]
for folder in (root/'dist/cities').iterdir():
    if not folder.is_dir():continue
    index=folder/'index.html';s=index.read_text()
    if 'photo-card.css' not in s:
        s=s.replace('</head>','<link rel="stylesheet" href="/photo-card.css?v=1"></head>')
        s=s.replace('<script src="../../landmarks.js?v=water1">','<script src="photos-data.js?v=1"></script><script src="/photo-card.js?v=1"></script><script src="../../landmarks.js?v=photos1">')
        index.write_text(s)
    f=folder/'map.js';s=f.read_text()
    if 'clearAtlasPhoto' not in s:
        s=s.replace(' landmarks.reset();water.hideMenu();',' window.clearAtlasPhoto?.(info);landmarks.reset();water.hideMenu();',1)
        f.write_text(s)
f=root/'dist/landmarks.js';s=f.read_text()
if 'addAtlasPhoto' not in s:
    s=s.replace("    info.append(make('p',p.hint,'tour-note'),links);","    info.append(make('p',p.hint,'tour-note'),links);\n    window.addAtlasPhoto?.(p,info);",1)
    f.write_text(s)
