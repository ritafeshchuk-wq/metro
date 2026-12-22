const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const root=path.join(__dirname,'..','docs');
const dataCities=['moscow','new-york','beijing','seoul','london','paris','istanbul','dubai'];
const catalogue=JSON.parse(fs.readFileSync(path.join(__dirname,'..','content','landmark-facts.json'),'utf8'));
for(const city of dataCities)test(city+' dates cover every attraction, with a sourced height for towers',()=>{
 const dir=path.join(root,'cities',city);
 const sandbox=vm.createContext({window:{}});
 for(const name of ['landmark-data.js','landmark-facts.js'])vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),sandbox,{filename:name});
 const {ATLAS_PLACES,ATLAS_LANDMARK_FACTS}=sandbox.window;
 // These legacy cities keep dated shopping and exhibition venues in separate manifests.
 if(['moscow','london','new-york','beijing','seoul'].includes(city))for(const name of ['shopping-data.js','exhibition-data.js'])
  vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),sandbox,{filename:name});
 const {ATLAS_SHOPPING,ATLAS_EXHIBITIONS}=sandbox.window;
 const inScope=[...ATLAS_PLACES,...(ATLAS_SHOPPING?.places??[]),...(ATLAS_EXHIBITIONS?.places??[])]
  .filter(p=>!['airport','rail'].includes(p.kind));
 assert.deepEqual(Object.keys(ATLAS_LANDMARK_FACTS).sort(),[...inScope.map(p=>p.id)].sort());
 assert.equal(JSON.stringify(ATLAS_LANDMARK_FACTS),JSON.stringify(catalogue[city]));
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 assert.ok(html.indexOf('landmark-facts.js')>=0&&html.indexOf('landmark-facts.js')<html.indexOf('../../landmarks.js'));
 for(const p of inScope){
  const row=ATLAS_LANDMARK_FACTS[p.id];
  assert.ok(row.facts.some(x=>x.kind==='date'&&/\d|век/.test(x.value)),p.id);
  assert.ok(row.facts.every(x=>x.label&&x.value),p.id);
  assert.ok(row.sources.length&&row.sources.every(src=>new URL(src).protocol==='https:'),p.id);
  const height=row.facts.find(x=>x.kind==='height');
  if(['tower','sister'].includes(p.kind)||p.id==='ist-galata'){
   assert.ok(height&&Number.isFinite(height.meters)&&height.meters>5&&height.meters<1000,p.id);
   assert.match(height.value,/ м$/);
  }else assert.equal(height,undefined,p.id);
 }
});
