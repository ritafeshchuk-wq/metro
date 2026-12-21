const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const data=(name)=>JSON.parse(readFileSync(name,'utf8').trim().replace(/^window\.\w+\s*=\s*/,'').replace(/;$/,''));
for(const [city,count] of [['new-york',496],['beijing',411]])test(city+' has a Russian name and preserved original audio for every station',()=>{
  const base=join(root,'cities',city);
  const {stops}=data(join(base,'data.js'));
  const local=data(join(base,'voices.js')).clips;
  const ru=data(join(base,'russian-name-data.js'));
  assert.equal(stops.length,count);
  assert.equal(Object.keys(ru).length,count);
  for(const [id] of stops){
    const [path,start,end]=ru[id];
    assert.match(path,/^russian-name-audio\/names-\d\d\.mp3$/);
    assert.ok(start>=0&&end>start&&end<42,JSON.stringify(ru[id]));
    assert.ok(statSync(join(base,path)).size>1000);
    assert.ok(statSync(join(base,'voice',local[id]+'.mp3')).size>100);
  }
  const html=readFileSync(join(base,'index.html'),'utf8');
  assert.ok(html.indexOf('russian-name-data.js')<html.indexOf('bilingual-station-voice.js'));
});
