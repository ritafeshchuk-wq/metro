const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const data=(name)=>JSON.parse(readFileSync(name,'utf8').trim().replace(/^window\.\w+\s*=\s*/,'').replace(/;$/,''));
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
  let prev=0;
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
