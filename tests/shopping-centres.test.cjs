const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const data=(name)=>JSON.parse(readFileSync(name,'utf8').trim().replace(/^window\.\w+\s*=\s*/,'').replace(/;$/,''));
const local={'new-york':'en-US',beijing:'zh-CN',seoul:'ko-KR',london:'en-GB'};
const expected={moscow:6,'new-york':5,beijing:6,seoul:5,london:5};
for(const [city,count] of Object.entries(expected))test(city+' shopping pins resolve to stations, voice cues, and the city image',()=>{
  const base=join(root,'cities',city);
  const {places,voices}=data(join(base,'shopping-data.js'));
  const transit=data(join(base,'data.js'));
  const ids=new Set(transit.stops.map(x=>x[0]));
  const html=readFileSync(join(base,'index.html'),'utf8');
  assert.equal(places.length,count);
  assert.equal(new Set(places.map(x=>x.id)).size,count);
  assert.equal(Object.keys(voices).length,count);
  assert.ok(html.indexOf('shopping-data.js')<html.indexOf('park-voice.js'));
  const mark=city+(city==='london'?'.webp':'.svg');
  assert.ok(html.includes('metro-signs/'+mark));
  assert.ok(statSync(join(root,'metro-signs',mark)).size>200);
  assert.ok(statSync(join(base,'shopping-ru.mp3')).size>1000);
  let prev=0;
  for(const p of places){
    assert.equal(p.kind,'shopping');
    assert.match(p.url,/^https:\/\//);
    assert.ok(p.stations.length&&p.stations.every(id=>ids.has(id)));
    const [file,start,end]=voices[p.id].clips['ru-RU'];
    assert.equal(file,'shopping-ru.mp3');
    assert.ok(start>=prev&&end-start>4&&end-start<32);
    prev=end;
    assert.ok(voices[p.id].texts['ru-RU']);
    if(local[city]){
      const [path,a,b]=voices[p.id].clips[local[city]];
      assert.equal(path,'shopping-local.mp3');
      assert.ok(a>=0&&b-a>3&&b-a<40);
      assert.ok(statSync(join(base,path)).size>1000);
      assert.ok(voices[p.id].texts[local[city]]);
    }else{
      assert.deepEqual(Object.keys(voices[p.id].clips),['ru-RU']);
    }
  }
  if(city==='moscow')for(const id of ['europeisky','metropolis','columbus-moscow','tsum-moscow','cdm-lubyanka'])assert.ok(places.some(x=>x.id===id));
});
