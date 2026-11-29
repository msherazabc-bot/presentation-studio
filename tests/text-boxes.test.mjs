import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTextBoxes,copyTextBox,setTextBoxValue,textBoxStyle,DEFAULT_TEXT_FRAME} from '../public/studio/text-boxes.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {packMedia} from '../public/studio/media-pack.js';
test('extra text boxes validate count, content, identity, geometry and style',()=>{
 assert.throws(()=>cleanTextBoxes(Array(21).fill({text:'x'})));assert.throws(()=>cleanTextBoxes([{text:'x'.repeat(6001)}]));assert.throws(()=>cleanTextBoxes([null]));
 const boxes=cleanTextBoxes([{id:'a',text:'One',frame:{x:-30,y:300,w:40,h:20},style:{size:24,color:'bad'}},{id:'a',text:'Two'}]);
 assert.notEqual(boxes[0].id,boxes[1].id);assert.deepEqual(boxes[0].frame,{x:0,y:80,w:40,h:20});assert.deepEqual(boxes[1].frame,DEFAULT_TEXT_FRAME);assert.deepEqual(boxes[0].style,{size:24});
});
test('duplicate boxes are independent and format/movement do not alter title or body',()=>{
 const slide=makeSlide('Title','Body');slide.textBoxes=[{id:'one',text:'Extra',frame:{...DEFAULT_TEXT_FRAME},style:{bold:true}}];
 slide.textBoxes.push(copyTextBox(slide.textBoxes[0],'two'));
 setTextBoxValue(slide,'extra-1','text','Changed');setTextBoxValue(slide,'extra-1','style',{list:'bullets',lineSpacing:2});
 assert.equal(slide.textBoxes[0].text,'Extra');assert.deepEqual(slide.textBoxes[0].style,{bold:true});assert.equal(slide.textBoxes[1].frame.x,15);assert.equal(slide.title,'Title');assert.equal(slide.body,'Body');assert.equal(textBoxStyle(slide,'extra-1').list,'bullets');
 setTextBoxValue(slide,'body','style',{size:20});assert.equal(slide.bodyStyle.size,20);
});
test('extra boxes survive project packing, render once and export without editing controls',()=>{
 const d=createDeck('Boxes',[makeSlide('Title','Body')]);d.slides[0].textBoxes=[{id:'a',text:'Extra <script>\nSecond',frame:{...DEFAULT_TEXT_FRAME},style:{list:'numbered',underline:true,size:24}}];
 const restored=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));assert.deepEqual(restored.slides[0].textBoxes,d.slides[0].textBoxes);
 const edit=renderSlide(restored.slides[0],d.theme,0,1,{editable:true});assert.equal((edit.match(/data-text-box="extra-0"/g)||[]).length,1);assert.equal((edit.match(/Extra &lt;script&gt;/g)||[]).length,1);
 const html=exportHTML(restored,'');assert.equal((html.match(/Extra &lt;script&gt;/g)||[]).length,1);assert.match(html,/<ol class="slide-list">/);assert.doesNotMatch(html,/data-text-box=/);
 restored.slides[0].locked=true;assert.doesNotMatch(renderSlide(restored.slides[0],d.theme,0,1,{editable:true}),/data-edit=|data-text-box=/);
});
