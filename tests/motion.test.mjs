import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';

test('animation survives project round trips while legacy decks remain still',()=>{
 const deck=createDeck('Motion',[makeSlide('One'),makeSlide('Two')]);
 deck.slides[0].animation='stagger';
 const restored=validateDeck(JSON.parse(JSON.stringify(deck)));
 assert.equal(restored.slides[0].animation,'stagger');
 assert.equal(restored.slides[1].animation,undefined);
 deck.slides[0].animation='bad" onclick="alert(1)';
 assert.equal(validateDeck(deck).slides[0].animation,undefined);
 assert.ok(!renderSlide(deck.slides[0],'signal',0,1,{animate:true}).includes('motion-'));
});
test('presentation and export share motion while editor stays still',async()=>{
 const deck=createDeck('Motion',[makeSlide('One')]);
 const css=await readFile(new URL('../public/studio/slides.css',import.meta.url),'utf8');
 for(const animation of ['fade','rise','stagger']){
  deck.slides[0].animation=animation;
  const slide=deck.slides[0];
  assert.ok(!renderSlide(slide,'editorial',0,1,{editable:true}).includes('motion-'));
  const presented=renderSlide(slide,deck.theme,0,1,{deckTitle:deck.title,animate:true});
  assert.ok(presented.includes('motion-'+animation));
  assert.ok(exportHTML(deck,css).includes(presented));
 }
 assert.match(css,/@media\(prefers-reduced-motion:reduce\).*animation:none!important/);
 assert.match(css,/@media print.*animation:none!important/);
});
