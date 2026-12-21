const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../docs/cities');
const places=['beijing','dubai','istanbul','london','moscow','new-york','paris','seoul'];
const excluded=new Set(['rail','airport','exhibition','medical','police','consular','park']);

for(const city of places)test(`${city}: every landmark, stadium and mall has a local credited photo`,()=>{
 const dir=path.join(root,city);
 const sandbox=vm.createContext({window:{}});
 for(const name of ['landmark-data.js','shopping-data.js','photos-data.js']){
  const file=path.join(dir,name);
  if(name==='shopping-data.js'&&!fs.existsSync(file))continue;
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
 }
 const {ATLAS_PLACES,ATLAS_SHOPPING,ATLAS_PHOTOS}=sandbox.window;
 const targets=[...ATLAS_PLACES,...(ATLAS_SHOPPING?.places??[])].filter(p=>!excluded.has(p.kind));
 assert.ok(targets.length>0);
 for(const p of targets){
  const photo=ATLAS_PHOTOS[p.id];
  assert.ok(photo?.alt&&photo?.license, p.id);
  assert.ok(photo.author||/^CC0|^Public domain/.test(photo.license),p.id);
  assert.equal(new URL(photo.source).protocol,'https:',p.id);
  assert.match(photo.file,/^photos\/[^/]+\.webp$/);
  const bytes=fs.readFileSync(path.join(dir,photo.file));
  assert.equal(bytes.subarray(0,4).toString(),'RIFF',p.id);
  assert.equal(bytes.subarray(8,12).toString(),'WEBP',p.id);
 }
});
