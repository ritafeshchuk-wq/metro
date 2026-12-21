const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=join(__dirname,'..','docs');
const official={moscow:'moscow','new-york':'new-york',beijing:'beijing',seoul:'seoul',paris:'paris',istanbul:'metro-istanbul'};
const read=(...p)=>readFileSync(join(root,...p),'utf8');
test('metro headings use available vector marks, not photos or stand-in initials',()=>{
 for(const [city,mark] of Object.entries(official)){
  assert.ok(read('cities',city,'index.html').includes('metro-signs/'+mark+'.svg'),city);
  assert.match(read('metro-signs',mark+'.svg'),/<svg[\s>]/,city);
 }
 for(const city of ['london','dubai']){
  const html=read('cities',city,'index.html');
  assert.doesNotMatch(html,/<a class="icon metro-sign"/,city);
  assert.match(html,/Официальная схема/,city);
 }
});
