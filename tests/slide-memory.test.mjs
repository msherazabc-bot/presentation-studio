import test from 'node:test';
import assert from 'node:assert/strict';
import {createSlideMemory,resumeSlideIndex} from '../public/studio/slide-memory.js';
const deck={id:'first',slides:[{id:'a'},{id:'b'},{id:'c'}]};
test('each presentation resumes independently after reloading browser preferences',()=>{
 let stored;const storage={getItem:()=>stored,setItem:(_key,value)=>stored=value};const memory=createSlideMemory(storage),other={...deck,id:'second'};
 memory.remember(deck,2);memory.remember(other,1);const restored=createSlideMemory(storage);assert.equal(restored.index(deck),2);assert.equal(restored.index(other),1);assert.equal(restored.index({...deck,id:'new'}),0);
});
test('resume follows slide identity after reordering and safely falls back after deletion',()=>{
 const entry={slideId:'c',index:2};assert.equal(resumeSlideIndex({...deck,slides:[deck.slides[2],deck.slides[0],deck.slides[1]]},entry),0);assert.equal(resumeSlideIndex({...deck,slides:deck.slides.slice(0,2)},entry),1);assert.equal(resumeSlideIndex(deck,{index:-50}),0);assert.equal(resumeSlideIndex(deck,{index:NaN}),0);
});
test('unavailable or malformed preference storage does not block opening or editing',()=>{
 const memory=createSlideMemory({getItem(){throw Error('Unavailable');},setItem(){throw Error('Unavailable');}});memory.remember(deck,1);assert.equal(memory.index(deck),1);assert.equal(createSlideMemory({getItem:()=>'{bad json'}).index(deck),0);
});
