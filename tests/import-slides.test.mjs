import test from 'node:test';
import assert from 'node:assert/strict';
import {appendImportedSlides} from '../public/studio/import-slides.js';
import {createDeck,makeSlide} from '../public/studio/core.js';
test('append preserves existing slides, adds unique IDs and leaves inputs untouched',()=>{
 const deck=createDeck('Existing',[makeSlide('Keep','Body')],'midnight'),source=createDeck('Import',[makeSlide('New','Imported')]);
 source.slides[0].transition='slide';const before=JSON.stringify(deck),result=appendImportedSlides(deck,source);
 assert.equal(JSON.stringify(deck),before);assert.equal(result.title,'Existing');assert.equal(result.theme,'midnight');assert.equal(result.slides[0].id,deck.slides[0].id);assert.notEqual(result.slides[1].id,source.slides[0].id);assert.equal(result.slides[1].transition,'slide');assert.equal(result.slides[1].body,'Imported');
});
test('append rejects slide limit without mutating current presentation',()=>{
 const deck=createDeck('Full',Array.from({length:60},()=>makeSlide('Keep','Body'))),before=JSON.stringify(deck);
 assert.throws(()=>appendImportedSlides(deck,createDeck('Import',[makeSlide()])),/60-slide limit/);assert.equal(JSON.stringify(deck),before);
});
