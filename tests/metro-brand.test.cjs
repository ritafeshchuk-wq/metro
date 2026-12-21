const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const official={moscow:'moscow','new-york':'new-york',beijing:'beijing',seoul:'seoul',paris:'paris',istanbul:'metro-istanbul'};
const read=(...p)=>readFileSync(join(root,...p),'utf8');
test('metro headings use available vector marks or explicitly credited documentary photos',()=>{
 for(const [city,mark] of Object.entries(official)){
  assert.ok(read('cities',city,'index.html').includes('metro-signs/'+mark+'.svg'),city);
  assert.match(read('metro-signs',mark+'.svg'),/<svg[\s>]/,city);
 }
 for(const city of ['london','dubai']){
  const html=read('cities',city,'index.html');
  assert.ok(html.includes('class="icon metro-sign sign-photo"'),city);
  assert.ok(html.includes(city+'-sign-photo.webp'),city);
  assert.ok(read('metro-signs','credits.html').includes('id="'+city+'-photo"'),city);
  const bytes=readFileSync(join(root,'metro-signs',city+'-sign-photo.webp'));
  assert.equal(bytes.subarray(8,12).toString(),'WEBP',city);
  assert.match(html,/Официальная схема/,city);
 }
});
