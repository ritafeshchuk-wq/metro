const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const data=(name)=>JSON.parse(readFileSync(name,'utf8').trim().replace(/^window\.\w+\s*=\s*/,'').replace(/;$/,''));
const local={'new-york':'en-US',beijing:'zh-CN',seoul:'ko-KR',london:'en-GB'};
const narration=data(join(root,'..','content','exhibition-local-narration.json'));
const expected={moscow:5,'new-york':3,beijing:3,seoul:3,london:3};
for(const [city,count] of Object.entries(expected))test(city+' exhibition venues have checked map access and recorded guides',()=>{
  const base=join(root,'cities',city);
  const {places,voices}=data(join(base,'exhibition-data.js'));
  const transit=data(join(base,'data.js'));
  const ids=new Set(transit.stops.map(x=>x[0]));
  const html=readFileSync(join(base,'index.html'),'utf8');
  assert.equal(places.length,count);
  assert.equal(new Set(places.map(x=>x.id)).size,count);
  assert.equal(Object.keys(voices).length,count);
  assert.ok(html.indexOf('exhibition-data.js')<html.indexOf('park-voice.js'));
  assert.ok(statSync(join(base,'exhibition-ru.mp3')).size>1000);
  if(local[city]) assert.ok(statSync(join(base,'exhibition-local.mp3')).size>1000);
  let prev=0,localPrev=0;
  for(const p of places){
    assert.equal(p.kind,'exhibition');
    assert.match(p.url,/^https:\/\//);
    if(p.events)assert.match(p.events,/^https:\/\//);
    assert.ok(p.stations.length&&p.stations.every(id=>ids.has(id)));
    const [file,start,end]=voices[p.id].clips['ru-RU'];
    assert.equal(file,'exhibition-ru.mp3');
    assert.ok(start>=prev&&end-start>4&&end-start<32);
    prev=end;
    assert.ok(voices[p.id].texts['ru-RU']);
    if(local[city]){
      const lang=local[city], [bank,a,b]=voices[p.id].clips[lang];
      assert.equal(bank,'exhibition-local.mp3');
      assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&a>=localPrev&&b-a>3&&b-a<40,p.id);
      assert.equal(voices[p.id].texts[lang],narration[city][p.id]);
      localPrev=b;
    }else{
      assert.deepEqual(Object.keys(voices[p.id].clips),['ru-RU']);
    }
  }
  if(city==='moscow'){
    const crocus=places.find(x=>x.id==='crocus-expo');
    assert.deepEqual(crocus.stations,['55']);
    assert.match(crocus.events,/crocus-expo.ru\/exhibition/);
  }
  if(city==='london'){
    const excel=places.find(x=>x.id==='excel-london');
    assert.equal(excel.mode,'DLR');
    assert.deepEqual(excel.stations,['940GZZLUCGT']);
    assert.match(excel.hint,/Custom House.*Prince Regent/);
  }
});
