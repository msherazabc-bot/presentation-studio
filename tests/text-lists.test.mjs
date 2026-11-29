import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTextStyle,listItems,textStyleCSS} from '../public/studio/text-format.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {packMedia} from '../public/studio/media-pack.js';
test('lists and spacing reject unsupported values and normalize pasted markers',()=>{
 assert.equal(cleanTextStyle({list:'script',lineSpacing:'2;display:none'}),undefined);
 assert.deepEqual(cleanTextStyle({list:'none',lineSpacing:9}),{list:'none',lineSpacing:3});
 assert.equal(cleanTextStyle({lineSpacing:-2}).lineSpacing,.8);
 assert.equal(textStyleCSS({lineSpacing:1.5}),'--box-line-spacing:1.5');
 assert.deepEqual(listItems('• One\n\n2. Two\r\n- Three\n2026 outlook'),['One','Two','Three','2026 outlook']);
});
test('lists persist as formatting without changing body text, in standard and grouped layouts',()=>{
 for(const layout of ['split','cards','gallery','timeline']){
  const d=createDeck('List',[makeSlide('Title','One\nTwo\n<script>','split')]);d.slides[0].layout=layout;
  d.slides[0].bodyStyle={list:'numbered',lineSpacing:1.75,underline:true};d.slides[0].bodyFrame={x:10,y:40,w:70,h:40};
  const saved=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));assert.deepEqual(saved.slides[0].bodyStyle,d.slides[0].bodyStyle);assert.equal(saved.slides[0].body,d.slides[0].body);
  const html=renderSlide(saved.slides[0],d.theme);assert.match(html,/<ol class="slide-list"><li>One<\/li><li>Two<\/li><li>&lt;script&gt;<\/li><\/ol>/);assert.match(html,/--box-line-spacing:1.75/);
  saved.slides[0].bodyStyle.list='bullets';assert.match(exportHTML(saved,''),/<ul class="slide-list">/);
  saved.slides[0].bodyStyle.list='none';assert.doesNotMatch(renderSlide(saved.slides[0],d.theme),/class="slide-list"/);assert.equal(saved.slides[0].body,d.slides[0].body);
 }
});

test('body and extra lists are directly editable only in the unlocked canvas',()=>{
 for(const list of ['bullets','numbered']){
  const s=makeSlide('Title','First\nSecond','split');s.bodyStyle={list};s.bodyFrame={x:10,y:30,w:50,h:30};s.textBoxes=[{id:'extra',text:'Callout',frame:{x:65,y:30,w:25,h:20},style:{list}}];
  const html=renderSlide(s,'editorial',0,1,{editable:true});
  assert.match(html,/class="slide-list" contenteditable="true" spellcheck="true" data-edit="body"/);
  assert.match(html,/class="slide-list" contenteditable="true" spellcheck="true" data-edit="extra-0"/);
  assert.equal((html.match(/data-edit="body"/g)||[]).length,1);
  s.locked=true;assert.doesNotMatch(renderSlide(s,'editorial',0,1,{editable:true}),/contenteditable=/);
  assert.doesNotMatch(renderSlide({...s,locked:false},'editorial'),/contenteditable=/);
 }
});
