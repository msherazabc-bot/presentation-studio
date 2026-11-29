import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {inspectPptx,resolvePart} from '../public/studio/pptx.js';
import {openPptxZip,ZIP_LIMITS} from '../public/studio/pptx-zip.js';
import {fixture,zipParts,shape,slide,pic,rels,png,P,A,R} from './pptx-fixture.mjs';
class Parser {parseFromString(text,type){return new DOMParser({onError:()=>{throw Error('XML parse error');}}).parseFromString(text,type);}}
const inspect=(parts=fixture(),opts={})=>inspectPptx(zipParts(parts),{Parser,filename:'Example.pptx',...opts});
test('PPTX import follows relationship order and preserves paragraphs, Unicode and escaped text',async()=>{
 const result=await inspect();assert.deepEqual(result.deck.slides.map(s=>s.title),['First source slide','Second source slide']);assert.equal(result.deck.slides[0].body,'First paragraph\nSecond paragraph');assert.equal(result.deck.slides[1].body,'Text & Unicode — مرحبا');assert.equal(result.deck.title,'Example');assert.equal(result.report.sourceSlides,2);
});
test('PPTX speaker notes exclude slide-number placeholders and remain private in reports',async()=>{
 const result=await inspect(fixture({'ppt/slides/_rels/slide2.xml.rels':rels([['notes','notesSlide','../notesSlides/notesSlide1.xml']]),'ppt/notesSlides/notesSlide1.xml':`<p:notes xmlns:p="${P}" xmlns:a="${A}"><p:cSld><p:spTree>${shape('PRIVATE_NOTES\nSecond line','body')}${shape('1','sldNum')}</p:spTree></p:cSld></p:notes>`}));assert.equal(result.deck.slides[0].notes,'PRIVATE_NOTES\nSecond line');assert.ok(!JSON.stringify(result.report).includes('PRIVATE_NOTES'));assert.equal(result.report.slides[0].notesCharacters,25);
});
test('multiple embedded pictures stay on their source slide with unchanged raster bytes',async()=>{
 const result=await inspect(fixture({'ppt/slides/slide2.xml':slide(shape('Pictures','title')+pic('im1')+pic('im2')),'ppt/slides/_rels/slide2.xml.rels':rels([['im1','image','../media/a.png'],['im2','image','../media/b.png']]),'ppt/media/a.png':png,'ppt/media/b.png':png}));assert.equal(result.deck.slides.length,2);assert.equal(result.deck.schemaVersion,2);assert.equal(result.deck.slides[0].layout,'gallery');assert.equal(result.deck.slides[0].images[0].src,'data:image/png;base64,'+png.toString('base64'));assert.equal(result.deck.slides[0].images[1].src,result.deck.slides[0].images[0].src);assert.deepEqual(result.report.slides[0].outputSlides,[1]);assert.equal(result.report.slides[0].picturesImported,2);assert.ok(!result.report.slides[0].warnings.some(w=>w.code==='continuations'));
});
test('long titles and bodies are preserved in continuation text rather than truncated',async()=>{
 const title='T'.repeat(301),body='A'.repeat(5999)+'😀'+'B'.repeat(6100);const result=await inspect(fixture({'ppt/slides/slide2.xml':slide(shape(title,'title')+shape(body))}));const generated=result.report.slides[0].outputSlides.map(i=>result.deck.slides[i-1]);assert.equal(generated.map(s=>s.body).join(''),title+'\n\n'+body);assert.ok(generated.every(s=>s.body.length<=6000));assert.ok(generated.every(s=>!/[\uD800-\uDBFF]$/.test(s.body)));
});
test('table cells become text and unsupported charts, groups and animation are reported',async()=>{
 const table=`<p:graphicFrame><a:graphic><a:graphicData><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>A</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>B</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
 const chart='<p:graphicFrame><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"/></p:graphicFrame>';
 const xml=slide(shape('Mixed','title')+table+chart+'<p:grpSp>'+shape('Grouped text')+'</p:grpSp>').replace('</p:sld>','<p:timing/></p:sld>');const result=await inspect(fixture({'ppt/slides/slide2.xml':xml}));assert.equal(result.deck.slides[0].body,'A\tB\n\nGrouped text');assert.deepEqual(new Set(result.report.slides[0].warnings.map(w=>w.code)),new Set(['tables','charts','groups','motion']));
});
test('external images are never requested and unsupported raster formats are explicitly reported',async()=>{
 const result=await inspect(fixture({'ppt/slides/slide2.xml':slide(pic('external')+pic('vector')),'ppt/slides/_rels/slide2.xml.rels':rels([['external','image','https://example.test/private','External'],['vector','image','../media/a.svg']]),'ppt/media/a.svg':'<svg/>'}));assert.equal(result.report.slides[0].picturesFound,2);assert.equal(result.report.slides[0].picturesImported,0);assert.ok(result.report.slides[0].warnings.some(w=>w.code==='external-image'));assert.ok(result.report.slides[0].warnings.some(w=>w.code==='image-format'));
});
test('XML entities, malformed XML, macros and unsafe internal relationships are rejected',async()=>{
 await assert.rejects(inspect(fixture({'ppt/slides/slide2.xml':'<!DOCTYPE x [<!ENTITY a "b">]>'+slide(shape('Unsafe'))})),/entities/);
 await assert.rejects(inspect(fixture({'ppt/slides/slide2.xml':'<p:sld>'})),/Invalid PowerPoint XML/);
 await assert.rejects(inspect(fixture({'ppt/vbaProject.bin':Buffer.from('macro')})),/Macro-enabled/);
 await assert.rejects(inspect(fixture({'ppt/_rels/presentation.xml.rels':rels([['s2','slide','../../escape.xml']])})),/escapes/);
 assert.throws(()=>resolvePart('ppt/slides/slide.xml','https://example.test/x'),/unsafe/);
});
test('ZIP integrity, overlap, encryption and declared expansion limits fail safely',async()=>{
 const raw=zipParts(fixture(),{compress:false});const damaged=Buffer.from(raw);damaged[100]^=1;await assert.rejects(inspectPptx(damaged,{Parser}),/integrity/);
 const encrypted=Buffer.from(raw),cd=encrypted.readUInt32LE(encrypted.length-6);encrypted.writeUInt16LE(1,cd+8);assert.throws(()=>openPptxZip(encrypted),/Encrypted/);
 const oversized=Buffer.from(raw);oversized.writeUInt32LE(ZIP_LIMITS.entry+1,cd+24);assert.throws(()=>openPptxZip(oversized),/12 MB/);
 const duplicate=Buffer.from(raw);const next=cd+46+duplicate.readUInt16LE(cd+28);duplicate.writeUInt32LE(0,next+42);assert.throws(()=>openPptxZip(duplicate));
});
test('cancelled parsing yields no partial project and reports progress in source order',async()=>{
 const controller=new AbortController(),progress=[];await assert.rejects(inspect(fixture(),{signal:controller.signal,onProgress:(done,total)=>{progress.push([done,total]);if(done===1)controller.abort();}}),e=>e.name==='AbortError');assert.deepEqual(progress[0],[0,2]);assert.ok(progress.some(([done])=>done===1));
});
test('source slide count and expansion into more than 60 output slides reject the import',async()=>{
 const parts=fixture();parts['ppt/presentation.xml']=`<p:presentation xmlns:p="${P}" xmlns:r="${R}"><p:sldIdLst>${Array.from({length:61},(_,i)=>`<p:sldId id="${i}" r:id="s1"/>`).join('')}</p:sldIdLst></p:presentation>`;await assert.rejects(inspect(parts),/1–60/);
 const huge='A'.repeat(359999);await assert.rejects(inspect(fixture({'ppt/slides/slide2.xml':slide(shape('Too much','title')+shape(huge))})),/60 Studio slides/);
});
test('actual decompression beyond a forged size is stopped before XML parsing',async()=>{
 const raw=zipParts({'[Content_Types].xml':'x'.repeat(100000)}),cd=raw.readUInt32LE(raw.length-6);raw.writeUInt32LE(1,22);raw.writeUInt32LE(1,cd+24);const zip=openPptxZip(raw);await assert.rejects(zip.read('[Content_Types].xml'),/expanded beyond/);
});
test('large notes are retained on adjacent slides and invalid notes roots fail visibly',async()=>{
 const notes='Private '.repeat(1400),parts=fixture({'ppt/slides/_rels/slide2.xml.rels':rels([['notes','notesSlide','../notesSlides/notes.xml']]),'ppt/notesSlides/notes.xml':`<p:notes xmlns:p="${P}" xmlns:a="${A}"><p:cSld><p:spTree>${shape(notes,'body')}</p:spTree></p:cSld></p:notes>`});const result=await inspect(parts);assert.equal(result.report.slides[0].outputSlides.map(n=>result.deck.slides[n-1].notes).join(''),notes);parts['ppt/notesSlides/notes.xml']=slide(shape('Wrong root'));await assert.rejects(inspect(parts),/Invalid speaker notes/);
});
test('image header dimension limits are enforced without changing source bytes',async()=>{
 const huge=Buffer.from(png);huge.writeUInt32BE(20000,16);const result=await inspect(fixture({'ppt/slides/slide2.xml':slide(pic('im')),'ppt/slides/_rels/slide2.xml.rels':rels([['im','image','../media/huge.png']]),'ppt/media/huge.png':huge}));assert.equal(result.report.slides[0].picturesImported,0);assert.ok(result.report.slides[0].warnings.some(w=>w.code==='image-size'));assert.equal(huge.readUInt32BE(16),20000);
});
test('browser raster decoding rejects broken pictures and releases valid image bitmaps',async()=>{
 const original=globalThis.createImageBitmap,parts=fixture({'ppt/slides/slide2.xml':slide(pic('im')),'ppt/slides/_rels/slide2.xml.rels':rels([['im','image','../media/a.png']]),'ppt/media/a.png':png});let closed=0;
 try{globalThis.createImageBitmap=async()=>({width:1,height:1,close(){closed++;}});assert.equal((await inspect(parts)).report.slides[0].picturesImported,1);assert.equal(closed,1);globalThis.createImageBitmap=async()=>{throw Error('bad raster');};const result=await inspect(parts);assert.equal(result.report.slides[0].picturesImported,0);assert.ok(result.report.slides[0].warnings.some(w=>w.code==='image-decode'));}finally{if(original===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=original;}
});

test('more than 20 pictures continue without dropping a picture or changing order',async()=>{const count=21;const result=await inspect(fixture({'ppt/slides/slide2.xml':slide(shape('Many','title')+Array.from({length:count},()=>pic('im')).join('')),'ppt/slides/_rels/slide2.xml.rels':rels([['im','image','../media/a.png']]),'ppt/media/a.png':png}));assert.deepEqual(result.report.slides[0].outputSlides,[1,2]);assert.equal(result.deck.slides[0].images.length,20);assert.equal(result.deck.slides[1].images.length,1);assert.equal(result.report.slides[0].picturesImported,21);});

test('catalog previews hidden slides without importing them; hidden slides are skipped by default',async()=>{
 const parts=fixture({'ppt/slides/slide2.xml':slide(shape('Hidden','title')).replace('<p:sld ', '<p:sld show="0" ')});
 const catalog=await inspect(parts,{scanOnly:true});assert.equal(catalog.slides[0].hidden,true);assert.equal(catalog.slides[0].title,'Hidden');
 const imported=await inspect(parts);assert.equal(imported.deck.slides.length,1);assert.equal(imported.report.skipped[0].sourceSlide,1);
 const included=await inspect(parts,{selectedSlides:[1],includeHidden:true});assert.equal(included.deck.slides[0].title,'Hidden');assert.ok(included.report.slides[0].warnings.some(w=>w.code==='hidden-slide'));
 await assert.rejects(inspect(parts,{selectedSlides:[1]}),/No visible slides/);
});
test('selection retains source order and rejects out-of-range or duplicate choices',async()=>{
 const imported=await inspect(fixture(),{selectedSlides:[2,1]});assert.equal(imported.deck.slides[0].title,'First source slide');
 assert.equal((await inspect(fixture(),{selectedSlides:[2]})).deck.slides[0].title,'Second source slide');
 for(const selection of [[],[3],[1,1]])await assert.rejects(inspect(fixture(),{selectedSlides:selection}),/Select 1–60/);
});
