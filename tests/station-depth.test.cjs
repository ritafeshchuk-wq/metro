const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync('docs/station-depth.js', 'utf8');
function cards(stations, sources=[]) {
  const element = tag => ({
    tag, children: [], attrs: {}, append(...children) {this.children.push(...children)},
    setAttribute(k,v) {this.attrs[k]=v}
  });
  const sandbox = {document: {createElement: element}, window: {ATLAS_STATION_DEPTH:{stations,sources}}};
  vm.runInNewContext(source,sandbox);
  return id => {
    const card = element('div');
    sandbox.window.MetroStationDepth.mount(card,id);
    assert.equal(card.children[0].children[0].textContent,'Глубина залегания');
    return card.children[0].children[1];
  };
}
test('shows source, numeric meters and explicit precision',() => {
  const row=cards({a:{kind:'underground',meters:43,approx:true,source:0},b:{kind:'underground',meters:33.5}},[{url:'https://example.com/data',label:'Справочник'}]);
  assert.equal(row('a').textContent,'Около 43 м');
  assert.equal(row('a').children[0].href,'https://example.com/data');
  assert.equal(row('a').children[0].rel,'noopener noreferrer');
  assert.equal(row('b').textContent,'33,5 м');
});
test('distinguishes unknown from underground and above street level',() => {
  const row=cards({a:{kind:'underground'},b:{kind:'elevated'},c:{kind:'at-grade'},d:{kind:'open-cut'}});
  assert.equal(row('a').textContent,'Подземная · глубина не подтверждена');
  assert.equal(row('b').textContent,'Надземная');
  assert.equal(row('c').textContent,'Наземная');
  assert.equal(row('d').textContent,'На открытом участке ниже уровня улицы');
  assert.equal(row('unknown').textContent,'Нет подтверждённых данных');
  assert.equal(row('constructor').textContent,'Нет подтверждённых данных');
});
test('does not convert elevated or mixed stations to numeric zero',() => {
  const row=cards({a:{kind:'mixed',note:'Платформы линии 1 над землёй.'},b:{kind:'underground',min:20,max:23}});
  assert.equal(row('a').textContent,'Платформы на разных уровнях');
  assert.equal(row('a').children[0].textContent,'Платформы линии 1 над землёй.');
  assert.equal(row('b').textContent,'20–23 м');
});
