import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck,slideImages,contentIssues} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {makeBackup,serializeBackup,parseBackup,restoreSelection} from '../public/studio/backup.js';
import {applyProposal} from '../public/studio/cloud.js';
const image=(alt='Picture')=>({src:'data:image/png;base64,YQ==',alt});
const gallery=()=>{const s=makeSlide('Gallery','Body','gallery');s.images=[image('First'),image('Second')];s.notes='PRIVATE_NOTES';return createDeck('Pictures',[s]);};
test('v1 images survive validation and v2 galleries survive backups and restore',()=>{
 const old=createDeck('Old',[makeSlide()]);old.slides[0].image=image();assert.equal(validateDeck(old).schemaVersion,1);assert.deepEqual(slideImages(validateDeck(old).slides[0]),[image()]);
 const d=gallery();assert.equal(d.schemaVersion,2);assert.deepEqual(validateDeck(d),d);const restored=restoreSelection(parseBackup(serializeBackup(makeBackup([d]))),[0],0);assert.deepEqual(restored[0].slides,d.slides);assert.equal(restored[0].schemaVersion,2);
});
test('gallery validation rejects remote/active images, conflicts and excessive counts',()=>{
 for(const src of ['https://tracker.example/a.png','javascript:alert(1)','data:image/svg+xml;base64,YQ==']){const d=gallery();d.slides[0].images[0].src=src;assert.throws(()=>validateDeck(d));}
 const d=gallery();d.slides[0].image=image();assert.throws(()=>validateDeck(d),/both/);d.slides[0].image=null;d.slides[0].images=Array.from({length:21},()=>image());assert.throws(()=>validateDeck(d),/20 images/);
});
test('gallery export retains every image and escaped descriptions without speaker notes',()=>{
 const d=gallery();d.slides[0].images[1].alt='<script>unsafe</script>';const html=exportHTML(d,'');assert.equal((html.match(/<img /g)||[]).length,2);assert.ok(html.includes('&lt;script&gt;unsafe&lt;/script&gt;'));assert.ok(!html.includes('PRIVATE_NOTES'));assert.ok(html.indexOf('alt="First"')<html.indexOf('alt="&lt;script&gt;'));
});
test('quality review catches hidden gallery content and missing descriptions',()=>{
 const d=gallery();d.slides[0].images[1].alt='';assert.ok(contentIssues(d).some(i=>i.code==='image-description'));assert.ok(!contentIssues(d).some(i=>i.code==='hidden-image'));d.slides[0].layout='split';assert.ok(contentIssues(d).some(i=>i.code==='hidden-image'));assert.equal((renderSlide(d.slides[0],d.theme).match(/<img /g)||[]).length,1);
});
test('reviewed text proposals preserve gallery data and locked slides remain protected',()=>{
 const d=gallery(),before=structuredClone(d.slides[0]);applyProposal(d,before,{title:'Revised',body:'New',eyebrow:'',layout:'gallery'});assert.deepEqual(d.slides[0].images,before.images);d.slides[0].locked=true;assert.throws(()=>applyProposal(d,structuredClone(d.slides[0]),{}));
});
