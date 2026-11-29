import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {deckFingerprint,accountSaveStatus} from '../public/studio/save-state.js';
import {exportHTML} from '../public/studio/renderer.js';
import {readFile} from 'node:fs/promises';
test('saved content fingerprint ignores copy identity and timestamps but detects editable changes',async()=>{
 const deck=createDeck('Saved',[makeSlide('One','Body')]),original=await deckFingerprint(deck);
 const copy={...structuredClone(deck),id:'other',createdAt:'other',updatedAt:'later'};
 assert.equal(await deckFingerprint(copy),original);
 for(const [key,value] of [['body','Edit'],['notes','Private'],['animation','fade'],['locked',true]]){
  const changed=structuredClone(deck);changed.slides[0][key]=value;
  assert.notEqual(await deckFingerprint(changed),original,key);
 }
 assert.notEqual(await deckFingerprint({...deck,theme:'signal'}),original);
});
test('account status distinguishes local-only, unknown, saved, dirty, missing, and stale copies',()=>{
 const link={revision:2,savedFingerprint:'abc'};
 assert.match(accountSaveStatus(null,'abc'),/not been saved/);
 assert.match(accountSaveStatus({revision:2},'abc',2),/confirm/);
 assert.match(accountSaveStatus(link,'abc',2),/Matches/);
 assert.match(accountSaveStatus(link,'def',2),/not saved/);
 assert.match(accountSaveStatus(link,'abc'),/unavailable/);
 assert.match(accountSaveStatus(link,'abc',3),/changed/);
});
test('editable-file round trip preserves motion/media/notes and HTML excludes notes',async()=>{
 const deck=createDeck('Round trip',[makeSlide('One','Visible'),makeSlide('Two','Second')]);
 deck.slides[0].animation='stagger';deck.slides[0].notes='PRIVATE_ROUND_TRIP';
 deck.slides[0].image={src:'data:image/png;base64,YQ==',alt:'Picture'};
 const restored=validateDeck(JSON.parse(JSON.stringify(deck)));
 assert.equal(await deckFingerprint(restored),await deckFingerprint(deck));
 const css=await readFile(new URL('../public/studio/slides.css',import.meta.url),'utf8');
 const html=exportHTML(restored,css);
 assert.ok(html.includes('motion-stagger'));assert.ok(html.includes('data:image/png;base64,YQ=='));
 assert.ok(!html.includes('PRIVATE_ROUND_TRIP'));
});
