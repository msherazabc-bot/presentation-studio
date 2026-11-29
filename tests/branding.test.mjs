import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {cleanBrand,cleanPlacement} from '../public/studio/branding.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {deckFingerprint} from '../public/studio/save-state.js';
import {revisionInput} from '../public/studio/revisions.js';
const image={src:'data:image/png;base64,YQ==',alt:'Example'};
test('branding and placement survive project validation and affect account content status',async()=>{
 const d=createDeck('Brand',[makeSlide('Heading','Body')]),before=await deckFingerprint(d);
 d.brand={name:'Example',ink:'#123456',paper:'#ffffff',accent:'#abcdef',composition:'bold',logo:image};
 d.slides[0].image=image;d.slides[0].imagePlacement={position:'left',fit:'contain',x:30,y:70};
 const restored=validateDeck(JSON.parse(JSON.stringify(d)));
 assert.deepEqual(restored.brand,d.brand);assert.deepEqual(restored.slides[0].imagePlacement,d.slides[0].imagePlacement);
 assert.notEqual(await deckFingerprint(restored),before);
 assert.ok(!('imagePlacement' in revisionInput(restored.slides[0])));
});
test('untrusted brand and image style inputs cannot inject URLs or CSS',()=>{
 assert.throws(()=>cleanBrand({logo:{src:'https://tracker.example/logo'}}));
 assert.throws(()=>cleanBrand({logo:{src:'data:image/svg+xml;base64,YQ=='}}));
 assert.deepEqual(cleanBrand({ink:'red;background:url(https://bad)',composition:'bad',extra:'hidden'}),{});
 assert.deepEqual(cleanPlacement({position:'bad',fit:'url(bad)',x:999,y:-10}),{position:'right',fit:'cover',x:100,y:0});
});
test('branded preview and exported slide match with embedded logo and safe image positioning',()=>{
 const d=createDeck('Deck',[makeSlide('Headline','Body','cover')]);d.brand={name:'Example <brand>',accent:'#abcdef',composition:'minimal',logo:image};
 const s=d.slides[0];s.image=image;s.imagePlacement={position:'wide',fit:'contain',x:20,y:80};
 const preview=renderSlide(s,d.theme,0,1,{deckTitle:d.title,brand:d.brand,animate:true});
 assert.ok(exportHTML(d,'').includes(preview));assert.ok(preview.includes('Example &lt;brand&gt;'));
 assert.ok(preview.includes('composition-minimal'));assert.ok(preview.includes('image-wide'));assert.ok(preview.includes('--image-x:20%'));
 assert.ok(preview.includes('brand-logo'));
});
import {brandStyle} from '../public/studio/branding.js';
test('custom accent chooses readable black or white foreground',()=>{
 assert.match(brandStyle({accent:'#f4a261'}),/--contrast:#000000/);
 assert.match(brandStyle({accent:'#132b38'}),/--contrast:#ffffff/);
});
