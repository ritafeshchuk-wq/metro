const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const docs=(p)=>readFileSync(join(__dirname,'..','docs',p),'utf8');

class Element {
  children=[];
  attrs={};
  dataset={};
  style={};
  classList={toggle(){}};
  append(...c){this.children.push(...c);}
  prepend(...c){this.children.unshift(...c);}
  after(){}
  before(){}
  appendChild(e){this.append(e);return e;}
  replaceChildren(...c){this.children=c;}
  insertBefore(child){this.append(child);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(){}
  focus(){}
  get firstChild(){return this.children[0];}
  matches(s){return s.startsWith('.')&&this.className?.split(' ').includes(s.slice(1));}
  querySelector(s){
    for(const c of this.children){
      if(c.matches(s))return c;
      const match=c.querySelector(s);
      if(match)return match;
    }
  }
}

function launch(){
  const nav=new Element(),box=new Element(),info=new Element(),targets=[];
  const window={};
  const document={querySelector:()=>nav,getElementById:()=>box,createElement:()=>new Element()};
  const sandbox=vm.createContext({window,document});
  for(const path of ['cities/moscow/data.js','cities/moscow/help-data.js','landmarks.js'])vm.runInContext(docs(path),sandbox);
  const {stops,routes}=window.METRO;
  const indexed=new Map(stops.map(s=>[s[0],s]));
  const atlas=window.MetroLandmarks({stops:indexed,routes,ctx:{},info,hint:{},stopVoice(){},clearStation(){info.replaceChildren();},openStation:s=>targets.push(s[0]),center(){},fitAll(){},redraw(){}});
  return {atlas,info,targets,indexed,place:window.ATLAS_HELP.places.find(p=>p.id==='help-consular')};
}

test('the two Smolenskaya buttons show their own lines and distance, and open the correct station',()=>{
  const {atlas,info,targets,place}=launch();
  atlas.show(place);
  const choices=info.querySelector('.tour-stations').children;
  assert.equal(choices.length,2);
  assert.match(choices[0].attrs['aria-label'],/ · 3$/);
  assert.match(choices[1].attrs['aria-label'],/ · 4, 4А?A?$/i);
  assert.match(choices[0].querySelector('.tour-distance').textContent,/700/);
  assert.match(choices[1].querySelector('.tour-distance').textContent,/900/);
  choices.forEach(c=>c.onclick());
  assert.deepEqual(targets,['63','84']);
});
