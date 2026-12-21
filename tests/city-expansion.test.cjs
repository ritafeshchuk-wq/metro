const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const reg=JSON.parse(readFileSync(join(__dirname,'..','content','atlas-city-registry.json'),'utf8'));
const get=(p)=>readFileSync(p,'utf8');
const read=(dir,f)=>JSON.parse(get(join(dir,f)).trim().replace(/^window\.\w+\s*=\s*/,'').replace(/;$/,''));
const newCities=['paris','istanbul','dubai'];
test('all eight cities are in every web city picker, including the home page',()=>{
  const pages=[join(root,'index.html'),...Object.keys(reg).map(c=>join(root,'cities',c,'index.html'))];
  for(const path of pages){
    const nav=get(path).match(/<nav aria-label="Город"[^>]*>.*?<\/nav>/s)[0];
    assert.equal((nav.match(/ aria-current="page"/g)||[]).length,1);
    for(const entry of Object.values(reg))assert.ok(nav.includes('>'+entry.label+'</a>'),path+entry.label);
  }
});
for(const city of newCities)test(city+' has working station, place and guide lookup inputs',()=>{
  const dir=join(root,'cities',city);
  const m=read(dir,'data.js'),h=read(dir,'station-history-data.js'),r=read(dir,'guide-recordings.js');
  const short=read(dir,'short-guide-data.js'),places=read(dir,'landmark-data.js'),d=read(dir,'station-depth-data.js');
  const pv=read(dir,'park-voice-data.js'),help=read(dir,'help-data.js'),water=read(dir,'water-data.js');
  const stops=new Set(m.stops.map(s=>s[0])),locs=['ru-RU',...reg[city].languages.map(x=>x[0])];
  assert.ok(m.stops.length>=({paris:320,istanbul:160,dubai:53}[city]));
  assert.equal(Object.keys(h).length,stops.size);
  assert.ok(Object.keys(m.tracks).length>1);
  function cue(t,desc,isTower=false){
    assert.ok(Array.isArray(t)&&(t[0].startsWith('expansion-audio/')||(isTower&&t[0].startsWith('tower-audio-')))&&t[1]>=0&&t[2]>t[1],desc);
    assert.ok(statSync(join(dir,t[0])).size>1000);
  }
  for(const [id,x,y,ru,local,lines] of m.stops){
    assert.ok(Number.isFinite(x+y)&&ru&&local&&lines.length,id);
    for(const [rid,next] of m.directions[id]??[])assert.ok(lines.includes(rid)&&stops.has(next),id);
    for(const l of locs){
      cue(r.station[l][id],id+' '+l);
      assert.ok(h[id].texts[l],id+' '+l);
      if(r.history?.[l]?.[id])cue(r.history[l][id],id+' story '+l);
      else {
        assert.ok(short[id]?.length>1,id);
        for(const [type,tag] of short[id])cue(r[type][l][tag],id+' '+type+' '+tag);
      }
    }
  }
  assert.equal(help.places.length,3,city);
  assert.ok(water.routes.length>0,city);
  const pids=new Set();
  for(const p of [...places,...help.places]){
    assert.ok(!pids.has(p.id)&&p.stations.every(id=>stops.has(id)),p.id);
    pids.add(p.id);
    for(const l of locs)cue(pv[p.id]?.clips[l],p.id+' '+l,p.kind==='tower');
  }
  assert.ok(Object.keys(d.stations).every(id=>stops.has(id)));
});
