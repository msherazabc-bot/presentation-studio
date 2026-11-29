import test from 'node:test';
import assert from 'node:assert/strict';
import {slideDropIndex} from '../public/studio/slide-reorder.js';
import {moveSlide} from '../public/studio/core.js';
test('drop slots reorder upwards and downwards without off-by-one changes',()=>{
 for(const [from,slot,want] of [[0,4,['b','c','d','a']],[3,0,['d','a','b','c']],[0,3,['b','c','a','d']],[2,1,['a','c','b','d']]]){
  const deck={slides:['a','b','c','d'].map(id=>({id,notes:id,locked:true}))};
  moveSlide(deck,from,slideDropIndex(from,slot,4));assert.deepEqual(deck.slides.map(s=>s.id),want);
  assert.ok(deck.slides.every(s=>s.notes===s.id&&s.locked));
 }
});
test('adjacent drops are no-ops and invalid destinations are rejected',()=>{
 for(const args of [[1,1,4],[1,2,4],[0,1,1],[-1,2,4],[4,0,4],[0,5,4],[0,0,0],[0,1.5,4]])assert.equal(slideDropIndex(...args),null);
});
