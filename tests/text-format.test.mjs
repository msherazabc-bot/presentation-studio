import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTextStyle,textStyleCSS} from '../public/studio/text-format.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {packMedia} from '../public/studio/media-pack.js';
test('text formatting accepts bounded numeric sizes and strict colours only',()=>{
 assert.equal(cleanTextStyle({size:NaN,color:'red;display:none'}),undefined);
 assert.equal(cleanTextStyle({size:'24',color:'url(https://example.com)'}),undefined);
 assert.deepEqual(cleanTextStyle({size:999,color:'#ABCDEF',font:'evil'}),{size:144,color:'#abcdef'});
 assert.deepEqual(cleanTextStyle({size:-1}),{size:8});
 assert.equal(textStyleCSS({size:48,color:'#123456'}),'--box-font-size:5cqw;--box-text-color:#123456');
});
test('emphasis supports explicit off values and only valid alignments',()=>{
 assert.deepEqual(cleanTextStyle({bold:false,italic:true,underline:false,align:'center'}),{bold:false,italic:true,underline:false,align:'center'});
 assert.equal(cleanTextStyle({bold:'true',italic:1,underline:'underline',align:'left;display:none'}),undefined);
 assert.equal(textStyleCSS({bold:false,italic:false,underline:false,align:'right'}),'--box-font-weight:400;--box-font-style:normal;--box-text-decoration:none;--box-text-align:right');
});
test('emphasis and alignment survive project validation, moved boxes and export rendering',()=>{
 const d=createDeck('Emphasis',[makeSlide('Title','One: body\nTwo: body','cards')]);
 d.slides[0].titleStyle={bold:true,italic:true,underline:true,align:'center'};
 d.slides[0].bodyStyle={bold:false,italic:false,underline:false,align:'right'};
 d.slides[0].bodyFrame={x:5,y:40,w:90,h:45};
 const saved=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));
 assert.deepEqual(saved.slides[0].titleStyle,d.slides[0].titleStyle);assert.deepEqual(saved.slides[0].bodyStyle,d.slides[0].bodyStyle);
 const html=exportHTML(saved,'');assert.match(html,/--box-font-weight:700;--box-font-style:italic;--box-text-decoration:underline;--box-text-align:center/);
 assert.match(html,/text-weighted text-italicised text-underlined text-aligned/);assert.match(html,/--box-font-weight:400;--box-font-style:normal;--box-text-decoration:none;--box-text-align:right/);
 assert.doesNotMatch(html,/data-action="text-bold"/);
});
test('independent text styles persist with moved frames through packing and HTML export',()=>{
 const d=createDeck('Format',[makeSlide('Title','Body'),makeSlide('Other','Unchanged')]);
 d.slides[0].titleStyle={size:48,color:'#123456'};d.slides[0].bodyStyle={size:24,color:'#654321'};d.slides[0].titleFrame={x:10,y:20,w:70,h:20};
 const saved=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));
 assert.deepEqual(saved.slides[0].titleStyle,d.slides[0].titleStyle);assert.deepEqual(saved.slides[0].bodyStyle,d.slides[0].bodyStyle);assert.equal(saved.slides[1].titleStyle,undefined);
 const html=exportHTML(saved,'');assert.match(html,/--box-font-size:5cqw;--box-text-color:#123456/);assert.match(html,/--box-font-size:2.5cqw;--box-text-color:#654321/);assert.doesNotMatch(html,/data-text-format/);
 delete saved.slides[0].titleStyle;const reset=renderSlide(saved.slides[0],d.theme);assert.doesNotMatch(reset,/#123456/);assert.match(reset,/left:10%;top:20%;width:70%;height:20%/);
});
