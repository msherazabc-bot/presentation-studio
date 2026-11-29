import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {applyRich,cleanRich,richPieces,editableText} from '../public/studio/rich-text.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {setTextBoxValue} from '../public/studio/text-boxes.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
test('overlapping selected formatting affects only selected characters and can be toggled off',()=>{
 const text='First bullet\nSecond bullet';let r=applyRich(null,text,0,5,{bold:true});r=applyRich(r,text,3,8,{color:'#ff0000'});r=applyRich(r,text,0,5,{bold:false});
 assert.deepEqual(richPieces(text,r).map(p=>[p.text,p.style]),[['Fir',{bold:false}],['st',{bold:false,color:'#ff0000'}],[' bu',{color:'#ff0000'}],['llet\nSecond bullet',{}]]);
 r=applyRich(r,text,0,8,undefined);assert.equal(r.ranges.length,0);
});
test('formatting shifts with edits and survives backup validation and HTML export',()=>{
 const d=createDeck('Rich',[makeSlide('Title','One\nSecond bullet','split')]),s=d.slides[0];s.bodyStyle={list:'bullets'};s.bodyRich=applyRich(null,s.body,4,10,{color:'#ff0000',bold:true,size:28});
 setTextBoxValue(s,'body','text','New One\nSecond bullet');assert.equal(s.bodyRich.ranges[0].start,8);
 const saved=validateDeck(JSON.parse(JSON.stringify(d))),html=exportHTML(saved,'');assert.match(html,/color:#ff0000;font-weight:700/);assert.match(html,/>Second<\/span> bullet/);assert.doesNotMatch(html,/contenteditable/);
 s.textBoxes=[{id:'test',text:'Extra word',frame:{x:10,y:20,w:30,h:20},rich:applyRich(null,'Extra word',6,10,{italic:true})}];assert.match(renderSlide(validateDeck(d).slides[0],d.theme),/font-style:italic">word/);
});
test('rich metadata rejects injected styles and invalid ranges',()=>{
 const r=cleanRich({text:'safe',ranges:[{start:0,end:4,style:{color:'red;background:url(x)',size:999,bold:'true',font:'evil'}},{start:NaN,end:4,style:{bold:true}}]});assert.deepEqual(r.ranges,[{start:0,end:4,style:{size:144}}]);
});
test('selection text offsets include bullet and paragraph breaks but exclude editor controls',()=>{
 const doc=new DOMParser().parseFromString('<ul><li>One <span>word</span></li><li>Second<br/>line</li></ul>','text/xml');assert.equal(editableText(doc.documentElement),'One word\nSecond\nline');
});

test('marker highlight is independent of text colour and can be removed only from selected words',()=>{
 const text='Important words stay blue';let rich=applyRich(null,text,0,text.length,{color:'#0000ff',bold:true});rich=applyRich(rich,text,0,15,{highlight:'#FFFF00'});rich=applyRich(rich,text,10,15,{highlight:'none'});
 const pieces=richPieces(text,rich);assert.equal(pieces[0].style.highlight,'#ffff00');assert.equal(pieces[1].style.highlight,'none');assert.equal(pieces[2].style.highlight,undefined);assert.ok(pieces.every(p=>p.style.color==='#0000ff'&&p.style.bold));
 const d=createDeck('Markers',[makeSlide('Title',text)]);d.slides[0].bodyRich=rich;const saved=validateDeck(JSON.parse(JSON.stringify(d)));const html=exportHTML(saved,'');assert.match(html,/color:#0000ff;background-color:#ffff00/);assert.match(html,/background-color:transparent/);assert.equal(saved.slides[0].bodyStyle,undefined);
});
test('marker highlight rejects non-hex backgrounds and CSS injection',()=>{
 for(const highlight of ['yellow','url(https://example.com)','#ffff00;display:none','transparent'])assert.equal(cleanRich({text:'text',ranges:[{start:0,end:4,style:{highlight}}]}).ranges.length,0);
});
