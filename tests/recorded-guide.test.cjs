const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const source=fs.readFileSync('docs/atlas-guide.js','utf8');

class Element {
 constructor(){this.children=[];this.attrs={};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(key,value){this.attrs[key]=value;}
 addEventListener(){}
}
function setup(fetcher){
 let gesture=false,synthesized=0,resumed=0,decodes=0;
 const starts=[];
 const window={
  ATLAS_CITY_GUIDE:{languages:[{locale:'ru-RU',label:'Русский',column:3}]},
  ATLAS_GUIDE_CLIPS:{station:{'ru-RU':{A:['recordings/old.mp3',1,3]}}},
  ATLAS_NAME_OVERRIDES:{'ru-RU':{A:['names-xenia/new.mp3',22.968,24.618]}},
  ATLAS_STATION_HISTORY:{A:{fact:'Короткий рассказ.'}},
  ATLAS_SHORT_GUIDE:{A:[['station','A'],['phrase','year1907']]},
  ATLAS_GUIDE_BANK:{'ru-RU':{year1907:['../../guide-audio/date.mp3',12,15]}},
  addEventListener(){},
  speechSynthesis:{getVoices:()=>[{lang:'ru-RU'}],speak(){synthesized++;}},
  AudioContext:class {
   resume(){assert.ok(gesture,'must unlock directly from the user gesture');resumed++;return Promise.resolve();}
   decodeAudioData(bytes){decodes++;return Promise.resolve({duration:80,bytes});}
   get destination(){return {};}
   createBufferSource(){
    const node={connect(){},disconnect(){},stop(){},start(...time){
     starts.push({file:node.buffer.bytes,time});
     queueMicrotask(()=>node.onended?.());
    }};
    return node;
   }
  }
 };
 const ctx={window,document:{baseURI:'https://test/cities/london/',createElement:()=>new Element()},
  Audio:class{constructor(){throw Error('Muted HTMLAudio must not be used by the recorded player');}},
  URL,fetch:fetcher??((url)=>Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(url)}))};
 vm.runInNewContext(source,ctx);
 const panel=new Element();
 function click(button){gesture=true;button.onclick();gesture=false;}
 return {window,panel,starts,click,counts:()=>({resumed,synthesized}),decodes:()=>decodes};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('opens the audio context in the tap and seeks to the exact recorded name',async()=>{
 const x=setup();
 x.window.MetroVoice.mount(x.panel,['A',0,0,'Лестер-сквер','Leicester Square']);
 const b=x.panel.children[0].children[0];
 x.click(b);await settle();
 assert.deepEqual(x.counts(),{resumed:1,synthesized:0});
 assert.equal(x.starts.length,1);
 assert.match(x.starts[0].file,/names-xenia\/new\.mp3$/);
 assert.equal(x.starts[0].time[1],22.968);
 assert.ok(Math.abs(x.starts[0].time[2]-1.65)<1e-8);
 assert.equal(b.attrs['aria-pressed'],'false');
});
test('uses the consistent recorded voice for the short history, even with device speech installed',async()=>{
 const x=setup();
 x.window.MetroStationHistory.mount(x.panel,'A');
 const row=x.panel.children[0].children[2];
 x.click(row.children[0]);await settle();
 assert.deepEqual(x.counts(),{resumed:1,synthesized:0});
 assert.equal(x.starts.length,2);
 assert.match(x.starts[1].file,/guide-audio\/date\.mp3$/);
});

test('shares the cold name bank with the guide and keeps loading visible till it can play',async()=>{
 let release;
 const first=new Promise(ok=>{release=ok;});
 const requested=[];
 const x=setup(url=>{
  requested.push(url);
  const ready={ok:true,arrayBuffer:()=>Promise.resolve(url)};
  return url.includes('new.mp3')?first.then(()=>ready):Promise.resolve(ready);
 });
 x.window.MetroVoice.mount(x.panel,['A',0,0,'Лестер-сквер','Leicester Square']);
 x.window.MetroStationHistory.mount(x.panel,'A');
 const nameRow=x.panel.children[0],guideRow=x.panel.children[1].children[2];
 x.click(nameRow.children[0]);await settle();
 assert.match(nameRow.children[1].textContent,/Загружаю/);
 x.click(guideRow.children[0]);await settle();
 assert.equal(nameRow.children[1].textContent,'');
 assert.match(guideRow.children[1].textContent,/Загружаю/);
 assert.equal(requested.length,1);
 release();await settle();
 assert.equal(x.decodes(),2);
 assert.equal(x.starts.length,2);
 assert.match(x.starts[0].file,/new\.mp3$/);
 assert.match(x.starts[1].file,/date\.mp3$/);
});
