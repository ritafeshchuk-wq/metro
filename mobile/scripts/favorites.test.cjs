const assert=require('node:assert/strict');
const {test}=require('node:test');
const {read,toggle}=require('../ui/metro-mobile.js');
const fake=initial=>{let value=initial;return {getItem:()=>value,setItem:(_,v)=>{value=v;}}};
test('favorites persist and distinguish stations in different cities',()=>{
 const db=fake();
 const a={city:'moscow',id:'181',name:'Серпуховская'},b={city:'new-york',id:'181',name:'Другая станция'};
 assert.equal(toggle(db,a),true);assert.equal(toggle(db,b),true);
 assert.deepEqual(read(db),[b,a]);
 assert.equal(toggle(db,a),false);assert.deepEqual(read(db),[b]);
});
test('favorite storage handles corrupt and unrelated values',()=>{
 assert.deepEqual(read(fake('{')),[]);
 assert.deepEqual(read(fake('[null,{"city":"other","id":"a","name":"wrong"}]')),[]);
});
