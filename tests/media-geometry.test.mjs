import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanFrame,moveFrame,scaleFrame} from '../public/studio/media-geometry.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {packMedia} from '../public/studio/media-pack.js';
import {renderSlide} from '../public/studio/renderer.js';
test('media geometry rejects non-finite input and clamps frames inside slide bounds',()=>{
 assert.equal(cleanFrame({x:NaN,y:0,w:20,h:20}),undefined);assert.equal(cleanFrame({x:0,y:0,w:'20',h:20}),undefined);
 const f=moveFrame({x:10,y:10,w:30,h:20},500,-100);assert.deepEqual(f,{x:70,y:0,w:30,h:20});
 const resized=scaleFrame({x:10,y:10,w:30,h:20},100);assert.equal(resized.w/resized.h,1.5);assert.ok(resized.x+resized.w<=100);assert.ok(resized.y+resized.h<=100);
});
test('independent image and logo frames survive media packing, validation and export rendering',()=>{
 const d=createDeck('Frames',[makeSlide('One',''),makeSlide('Two','')]);const image={src:'data:image/png;base64,aGVsbG8=',alt:'Test'};d.brand={logo:image};d.slides[0].layout='gallery';d.slides[0].images=[{...image,frame:{x:10,y:20,w:30,h:40}},{...image,frame:{x:60,y:5,w:20,h:20}}];d.slides[0].logoFrame={x:5,y:70,w:15,h:10};
 const restored=validateDeck(packMedia(d));assert.deepEqual(restored.slides[0].images[0].frame,d.slides[0].images[0].frame);assert.deepEqual(restored.slides[0].logoFrame,d.slides[0].logoFrame);assert.equal(restored.slides[1].logoFrame,undefined);
 const html=renderSlide(restored.slides[0],d.theme,0,2,{brand:d.brand});assert.match(html,/left:10%;top:20%;width:30%;height:40%/);assert.match(html,/left:5%;top:70%;width:15%;height:10%/);assert.doesNotMatch(html,/data-media=/);assert.equal((html.match(/<img /g)||[]).length,3);
});
