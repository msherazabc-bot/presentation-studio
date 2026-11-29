import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDeck,makeSlide,sampleDeck,validateDeck,outlineFromText,moveSlide,THEMES,LAYOUTS,contentIssues} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';

test('editable project round trip preserves sample content, notes, locks, and embedded images',()=>{
 const d=sampleDeck();d.slides[0].locked=true;d.slides[0].image={src:'data:image/png;base64,YQ==',alt:'An example'};
 const restored=validateDeck(JSON.parse(JSON.stringify(d)));
 assert.deepEqual(restored.slides,d.slides);assert.equal(restored.theme,d.theme);
});
test('outline assembly retains every supplied paragraph and respects target size',()=>{
 const paragraphs=Array.from({length:12},(_,i)=>`Unique idea ${i}: detail ${i}.`);
 const slides=outlineFromText('A story',paragraphs.join('\n\n'),5);
 assert.equal(slides.length,5);
 const text=slides.map(s=>s.title+'\n'+s.body).join('\n');
 for(const p of paragraphs)assert.ok(text.includes(p));
});
test('outline promotes markdown heading without losing body',()=>{
 const slides=outlineFromText('Story','# My heading\nMy explanation.',4);
 assert.ok(slides.some(s=>s.title==='My heading'));assert.ok(slides.some(s=>s.body.includes('My explanation.')));
});
test('untrusted imports reject wrong schema and active or remote image sources',()=>{
 assert.throws(()=>validateDeck({schemaVersion:2,slides:[]}));
 for(const src of ['https://tracker.example/pixel.png','javascript:alert(1)','data:image/svg+xml;base64,YQ==']){
  const d=sampleDeck();d.slides[0].image={src,alt:''};assert.throws(()=>validateDeck(d));
 }
});
test('oversized imported text is rejected rather than silently truncated',()=>{
 const d=sampleDeck();d.slides[0].body='x'.repeat(6001);assert.throws(()=>validateDeck(d),/exceeds the supported length/);
});
test('schema normalizes unknown layouts and duplicate identifiers and strips extra properties',()=>{
 const d=sampleDeck();d.theme='unknown';d.slides[0].layout='bad';d.slides[1].id=d.slides[0].id;d.secret='private';
 const clean=validateDeck(d);assert.equal(clean.theme,'editorial');assert.equal(clean.slides[0].layout,'split');
 assert.notEqual(clean.slides[0].id,clean.slides[1].id);assert.ok(!('secret' in clean));
});
test('reordering preserves content and invalid moves do nothing',()=>{
 const d=sampleDeck(),first=d.slides[0];moveSlide(d,0,7);assert.deepEqual(d.slides[7],first);
 const before=JSON.stringify(d);moveSlide(d,-1,0);moveSlide(d,0,100);assert.equal(JSON.stringify(d),before);
});
test('every theme and layout renders escaped content and all body rows',()=>{
 for(const theme of THEMES)for(const layout of LAYOUTS){
  const s=makeSlide('<script>alert(1)</script>','Alpha: detail A\nBeta: detail B\nGamma: detail C\nDelta: detail D',layout.id);
  const html=renderSlide(s,theme.id);assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));
  for(const word of ['Alpha','Beta','Gamma','Delta','detail A','detail D'])assert.ok(html.includes(word),layout.id+' '+word);
 }
});
test('content lock removes direct editing attributes',()=>{
 const s=makeSlide();assert.ok(renderSlide(s,'editorial',0,1,{editable:true}).includes('contenteditable'));
 s.locked=true;assert.ok(!renderSlide(s,'editorial',0,1,{editable:true}).includes('contenteditable'));
});
test('HTML export excludes private notes and has no external runtime dependencies',async()=>{
 const d=createDeck('Safe <title>',[makeSlide('Hello','Visible text')]);d.slides[0].notes='SECRET_SPEAKER_NOTES';
 const css=await readFile(new URL('../public/studio/slides.css',import.meta.url),'utf8');const html=exportHTML(d,css);
 assert.ok(!html.includes('SECRET_SPEAKER_NOTES'));assert.ok(html.includes('Visible text'));
 assert.ok(html.includes('Safe &lt;title&gt;'));assert.ok(!/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i.test(html));
 assert.ok(!/@import|url\(\s*["']?https?:/i.test(html));assert.ok(html.endsWith('</script></body></html>'));
});
test('quality checks flag missing image descriptions and excessive text',()=>{
 const d=createDeck('Review',[makeSlide('', 'x'.repeat(801))]);d.slides[0].image={src:'data:image/png;base64,YQ==',alt:''};
 assert.equal(contentIssues(d).length,3);
});
test('quality density guidance follows the layout and catches hidden stored images',()=>{
 const d=createDeck('Review',[makeSlide('Headline','a'.repeat(300),'statement'),makeSlide('Same text','a'.repeat(300),'split')]);
 d.slides[1].image={src:'data:image/png;base64,YQ==',alt:'Example image'};d.slides[1].layout='cards';
 const issues=contentIssues(d);assert.equal(issues.filter(i=>i.code==='dense-body').length,1);assert.equal(issues.find(i=>i.code==='dense-body').slide,0);assert.equal(issues.find(i=>i.code==='hidden-image').slide,1);
});
test('structured layout checks count nonempty blocks and distinguish comparison guidance',()=>{
 const d=createDeck('Review',[makeSlide('Compare','A\nB\n\nC\nD\nE','comparison'),makeSlide('Cards','A\nB\nC\nD\nE','cards')]);
 assert.deepEqual(contentIssues(d).filter(i=>i.code==='many-blocks').map(i=>i.slide),[0]);
 d.slides[1].body+='\nF\nG';assert.equal(contentIssues(d).filter(i=>i.code==='many-blocks').length,2);
});
test('quality checks preserve locked content and provide actionable targets without exposing notes',()=>{
 const d=createDeck('Review',[makeSlide('a'.repeat(111),'b'.repeat(801))]);d.slides[0].locked=true;d.slides[0].notes='PRIVATE_NOTES';const before=JSON.stringify(d),issues=contentIssues(d);
 assert.equal(JSON.stringify(d),before);assert.deepEqual(issues.map(i=>i.field),['title','body']);assert.ok(issues.every(i=>i.hint&&i.category&&i.code));assert.ok(!JSON.stringify(issues).includes('PRIVATE_NOTES'));
});
