import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanCompanyFont,companyFontCSS,companyFontFamily,MAX_FONT_BYTES} from '../public/studio/company-font.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {packMedia} from '../public/studio/media-pack.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
const font={family:'Company Sans',src:'data:font/ttf;base64,'+Buffer.from([0,1,0,0,...Array(20).fill(0)]).toString('base64')};
test('company fonts reject external URLs, CSS injection, mismatched formats and oversized data',()=>{
 assert.throws(()=>cleanCompanyFont({...font,src:'https://example.com/font.ttf'}));
 assert.throws(()=>cleanCompanyFont({...font,family:'Bad";color:red'}));
 assert.throws(()=>cleanCompanyFont({...font,src:font.src.replace('/ttf','/woff2')}));
 assert.throws(()=>cleanCompanyFont({...font,src:'data:font/ttf;base64,'+Buffer.alloc(MAX_FONT_BYTES+1).toString('base64')}));
 assert.match(companyFontFamily(font),/^StudioFont_[a-f0-9]+$/);
 assert.match(companyFontCSS(font),/@font-face/);
});
test('text frames and company fonts survive project packing and validation',()=>{
 const d=createDeck('Brand test',[makeSlide('Title','Body')]);d.brand={fontAsset:font};
 d.slides[0].titleFrame={x:10,y:15,w:60,h:20};d.slides[0].bodyFrame={x:20,y:50,w:65,h:30};
 const restored=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));
 assert.deepEqual(restored.brand.fontAsset,font);assert.deepEqual(restored.slides[0].titleFrame,d.slides[0].titleFrame);assert.deepEqual(restored.slides[0].bodyFrame,d.slides[0].bodyFrame);
 const html=exportHTML(restored,'');assert.ok(html.includes(font.src));assert.match(html,/left:10%;top:15%;width:60%;height:20%/);assert.match(html,/left:20%;top:50%;width:65%;height:30%/);assert.doesNotMatch(html,/data-text-box=/);
});
test('each layout exposes independent title/body positioning without duplicate editable placeholders',()=>{
 for(const layout of ['cover','statement','split','cards','comparison','timeline','metrics','gallery']){
  const s=makeSlide('Title','First | Details\nSecond | Details');s.layout=layout;s.titleFrame={x:10,y:10,w:70,h:20};s.bodyFrame={x:10,y:40,w:80,h:40};
  const html=renderSlide(s,'editorial',0,1,{editable:true});
  assert.equal((html.match(/data-text-box="title"/g)||[]).length,1,layout);assert.equal((html.match(/data-text-box="body"/g)||[]).length,1,layout);
  assert.doesNotMatch(html,/<div class="text-placeholder"[^>]*>(?:(?!<\/div>)[\s\S])*?data-edit=/);
  s.locked=true;assert.doesNotMatch(renderSlide(s,'editorial',0,1,{editable:true}),/data-text-box=/);
 }
});
