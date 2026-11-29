import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {packMedia} from '../public/studio/media-pack.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {cleanObjectAnimation,objectAnimation,setObjectAnimation} from '../public/studio/object-animation.js';
import {validateGifBytes,MAX_GIF_BYTES} from '../public/studio/gif.js';
const gif='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const effect={effect:'left',speed:'slow',delay:2};
test('GIF original bytes and per-object settings survive packed project restoration',()=>{
 const s=makeSlide('Animated','Body');s.images=[{src:gif,alt:'GIF'},{src:gif,alt:'Copy'}];s.textBoxes=[{id:'extra',text:'Extra'}];
 for(const key of ['title','body','logo','extra-0','image-0'])setObjectAnimation(s,key,effect);
 const restored=validateDeck(JSON.parse(JSON.stringify(packMedia(createDeck('Test',[s]))))).slides[0];
 assert.equal(restored.images[0].src,gif);assert.equal(restored.images[1].src,gif);
 for(const key of ['title','body','logo','extra-0','image-0'])assert.deepEqual(objectAnimation(restored,key),effect);
 assert.equal(objectAnimation(restored,'image-1'),undefined);
 setObjectAnimation(restored,'image-0',{effect:'none'});assert.equal(objectAnimation(restored,'image-0'),undefined);assert.deepEqual(objectAnimation(restored,'title'),effect);
});
test('object effects are bounded and reject arbitrary markup and timing',()=>{
 assert.equal(cleanObjectAnimation({effect:'fade" onclick="bad'}),undefined);
 assert.deepEqual(cleanObjectAnimation({effect:'zoom',delay:Infinity,speed:'infinite'}),{effect:'zoom',speed:'normal',delay:0});
});
test('editor is still while presentation and HTML export animate each object',()=>{
 const s=makeSlide('Heading','Body','gallery');s.images=[{src:gif,alt:'GIF',animation:effect}];s.titleAnimation=effect;s.bodyAnimation={effect:'rise'};s.textBoxes=[{id:'extra',text:'Extra',animation:effect,frame:{x:10,y:10,w:30,h:20}}];
 assert.doesNotMatch(renderSlide(s,'signal',0,1,{editable:true}),/data-object-motion/);
 const html=renderSlide(s,'signal',0,1,{animate:true});assert.equal((html.match(/data-object-motion=/g)||[]).length,4);assert.ok(html.includes(gif));assert.match(exportHTML(createDeck('Test',[s]),''),/data-object-motion="left"/);
 s.images[0].frame={x:50,y:50,w:20,h:20};assert.equal((renderSlide(s,'signal',0,1,{animate:true}).match(/data-object-motion=/g)||[]).length,4);
 s.layout='original';s.sourceDesign={shapes:[],background:'#ffffff'};assert.equal((renderSlide(s,'signal',0,1,{animate:true}).match(/data-object-motion=/g)||[]).length,4);
});
test('GIF upload checks reject oversized, malformed and oversized-dimension files',()=>{
 const bytes=Buffer.from(gif.split(',')[1],'base64');assert.deepEqual(validateGifBytes(bytes),{width:1,height:1});
 assert.throws(()=>validateGifBytes(new Uint8Array(MAX_GIF_BYTES+1)),/1.3 MB/);
 assert.throws(()=>validateGifBytes(Buffer.from('not a gif')),/valid GIF/);
 const large=Buffer.from(bytes);large[6]=255;large[7]=255;assert.throws(()=>validateGifBytes(large),/dimensions/);
});
