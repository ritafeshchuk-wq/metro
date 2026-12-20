from pathlib import Path
dist=Path(__file__).resolve().parents[1]/'dist'
for folder in (dist/'cities').iterdir():
    if not folder.is_dir():continue
    index=folder/'index.html';s=index.read_text()
    if 'station-history.css' not in s:
        s=s.replace('</head>','<link rel="stylesheet" href="/station-history.css?v=1"></head>')
        s=s.replace('<script src="map.js?v=voice1">','<script src="station-history-data.js?v=1"></script><script src="/station-history.js?v=1"></script><script src="map.js?v=history1">')
        s=s.replace('voice.js?v=stress2','voice.js?v=history1').replace('voice.js?v=1','voice.js?v=history1')
        index.write_text(s)
    f=folder/'map.js';s=f.read_text()
    if 'MetroStationHistory' not in s:
        s=s.replace(' window.MetroPhotoVoice?.stop();',' window.MetroStationHistory?.stop();\n window.MetroPhotoVoice?.stop();',1)
        s=s.replace(' window.MetroVoice?.mount(info,s);',' window.MetroVoice?.mount(info,s);\n window.MetroStationHistory?.mount(info,s[0]);',1)
        f.write_text(s)
    f=folder/'voice.js';s=f.read_text()
    if 'MetroStationHistory' not in s:
        s=s.replace('button.onclick=()=>{','button.onclick=()=>{\n    window.MetroStationHistory?.stop();',1)
        f.write_text(s)
