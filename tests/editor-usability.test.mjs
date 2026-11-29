import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {packMedia} from '../public/studio/media-pack.js';
const image={src:'data:image/png;base64,aGVsbG8=',alt:'Test image'};
test('per-slide logo hiding survives validation and media packing without removing other slide logos',()=>{
 const d=createDeck('Test',[makeSlide('One',''),makeSlide('Two','')]);d.brand={logo:image};d.slides[0].hideLogo=true;
 const restored=validateDeck(packMedia(d));assert.equal(restored.slides[0].hideLogo,true);assert.equal(restored.brand.logo.src,image.src);
 assert.doesNotMatch(renderSlide(restored.slides[0],'editorial',0,2,{brand:restored.brand}),/class="brand-logo"/);
 assert.match(renderSlide(restored.slides[1],'editorial',1,2,{brand:restored.brand}),/class="brand-logo"/);
 const html=exportHTML(restored,'');assert.equal((html.match(/class="brand-logo"/g)||[]).length,1);assert.doesNotMatch(html,/data-media=/);
});
test('only editable unlocked slide artwork exposes image selection controls',()=>{
 const s=makeSlide('One','');s.layout='gallery';s.images=[image,image];
 assert.match(renderSlide(s,'editorial',0,1,{editable:true}),/data-media-index="1"/);
 s.locked=true;assert.doesNotMatch(renderSlide(s,'editorial',0,1,{editable:true}),/data-media=/);
});
