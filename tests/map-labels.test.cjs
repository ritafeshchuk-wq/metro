const test=require('node:test');
const assert=require('node:assert/strict');
const space=require('../docs/map-labels.js');
test('station, zoo and right-side buttons cannot overlap',()=>{
 const s=space(330,410);
 s.block(265,45,55,142,4); // zoom rail
 s.block(153,144,90,16,2); // Barrikadnaya
 s.block(143,161,20,20,2); // zoo icon
 assert.deepEqual(s.place([[170,149],[170,173],[27,173]],104,17),[27,173]);
});
test('narrow viewport hides impossible labels rather than clipping',()=>{
 const s=space(290,350,{left:50,right:245,top:20,bottom:280});
 assert.equal(s.place([[12,100],[180,100],[110,269]],75,16),null);
 assert.deepEqual(s.place([[58,70]],75,16),[58,70]);
});
test('shared reservations work across grid boundaries',()=>{
 const s=space(120,100);
 s.block(46,45,8,7,0);
 assert.equal(s.fits(52,46,16,8),false);
 assert.equal(s.fits(55,46,16,8),true);
 assert.deepEqual(s.place([[54,46]],16,8,3),[54,46]);
 assert.equal(s.fits(70,46,16,8),false);
});
