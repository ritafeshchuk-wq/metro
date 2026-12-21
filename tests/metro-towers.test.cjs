const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const repo=path.join(__dirname,'..');
const catalogue=JSON.parse(fs.readFileSync(path.join(repo,'content','tower-catalogue.json'),'utf8'));
const cityLocales={
 'new-york':['en-US'],beijing:['zh-CN'],seoul:['ko-KR'],london:['en-GB'],
 paris:['fr-FR'],istanbul:['tr-TR'],dubai:['ar-AE','en-GB']
};
for(const [city,locales] of Object.entries(cityLocales)) test(city+' tower cards have metro access, photos and localized recordings',()=>{
 const dir=path.join(repo,'docs','cities',city);
 const sandbox=vm.createContext({window:{}});
 for(const f of ['data','park-voice-data','landmark-data','photos-data'])vm.runInContext(fs.readFileSync(path.join(dir,f+'.js'),'utf8'),sandbox);
 const {METRO,ATLAS_PLACES,ATLAS_PARK_VOICE,ATLAS_PHOTOS}=sandbox.window;
 const stationIds=new Set(METRO.stops.map(x=>x[0]));
 assert.equal(new Set(ATLAS_PLACES.map(p=>p.id)).size,ATLAS_PLACES.length);
 const rows=catalogue.filter(x=>x.city===city);
 assert.ok(rows.length>=2);
 for(const x of rows){
  const spot=ATLAS_PLACES.find(p=>p.id===x.id);
  assert.equal(spot.kind,'tower');
  assert.ok(spot.name&&spot.local&&spot.stations.length&&spot.stations.every(id=>stationIds.has(id)),x.id);
  assert.ok(spot.x>0&&spot.y>0, x.id);
  const photo=ATLAS_PHOTOS[x.id];
  assert.ok(photo.license&&new URL(photo.source).hostname==='commons.wikimedia.org');
  assert.equal(fs.readFileSync(path.join(dir,photo.file)).subarray(8,12).toString(),'WEBP',x.id);
  const voice=ATLAS_PARK_VOICE[x.id];
  for(const loc of ['ru-RU',...locales]){
   const [file,start,end]=voice.clips[loc];
   assert.ok(voice.texts[loc]&&!voice.texts[loc].includes('+'),x.id);
   assert.ok(Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end>start+1,x.id);
   assert.ok(fs.statSync(path.join(dir,file)).size>5000,x.id);
  }
  for(const f of ['landmark-data','photos-data','park-voice-data'])assert.match(fs.readFileSync(path.join(dir,'index.html'),'utf8'), new RegExp(f+'\\\\.js\\\\?v=towers[0-9]+'));
 }
 if(city==='dubai')assert.match(ATLAS_PLACES.find(p=>p.id==='al-yalayis').hint,/Expo 2020.*375/);
});
