import test from 'node:test';
import assert from 'node:assert/strict';
import {assetCatalog,attachDesignAssets,designDirection} from '../public/studio/ai-design.js';
import {createDeck,makeSlide} from '../public/studio/core.js';
const assets=[{id:'asset-0',description:'Product screenshot',src:'data:image/png;base64,AAAA',privateNotes:'Never send'}];
test('asset catalog sends descriptions only and rejects malformed or duplicate references',()=>{
 assert.deepEqual(assetCatalog(assets),[{id:'asset-0',description:'Product screenshot'}]);
 for(const value of [[...assets,...assets],[{id:'https://example.com',description:'Remote'}],[{id:'asset-0',description:''}],Array(9).fill(assets[0])])assert.throws(()=>assetCatalog(value));
});
test('image binding preserves user brand and AI composition without changing the source deck',()=>{
 const deck=createDeck('Test',[makeSlide('Screenshot','','cover'),makeSlide('End','','closing')]);deck.brand={composition:'bold'};
 const result=attachDesignAssets(deck,['asset-0',null],assets,{name:'User brand',accent:'#123456',composition:'minimal'});
 assert.equal(result.slides[0].images[0].src,assets[0].src);assert.equal(result.slides[0].images[0].alt,'Product screenshot');assert.equal(result.brand.composition,'bold');assert.equal(result.brand.accent,'#123456');assert.equal(result.schemaVersion,2);assert.equal(deck.slides[0].images,undefined);
 assert.throws(()=>attachDesignAssets(deck,['asset-7',null],assets));assert.throws(()=>attachDesignAssets(deck,[],assets));
});
test('three design alternatives preserve content and brand while changing composition',()=>{
 const deck=createDeck('Test',[makeSlide('Keep words','Keep facts','cover')]);deck.brand={name:'Brand',accent:'#123456'};
 assert.deepEqual(['editorial','midnight','signal'].map(theme=>designDirection(deck,theme).brand.composition),['classic','bold','minimal']);
 const copy=designDirection(deck,'midnight');assert.deepEqual(copy.slides,deck.slides);assert.equal(copy.brand.accent,deck.brand.accent);assert.equal(deck.brand.composition,undefined);
});
