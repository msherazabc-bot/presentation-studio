import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanLayer,reorderLayer,layerObjects} from '../public/studio/layers.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide} from '../public/studio/renderer.js';
import {packMedia} from '../public/studio/media-pack.js';
const image={src:'data:image/png;base64,aGVsbG8=',alt:'Test'};
test('layers reject invalid input and repeated reordering stays bounded',()=>{
 for(const value of [-1,0,1.5,Infinity,'5',1001])assert.equal(cleanLayer(value),undefined);
 const s=makeSlide('Title','Body');s.images=[{...image}];s.textBoxes=[{id:'a',text:'Extra',frame:{x:10,y:10,w:20,h:20}}];
 for(let i=0;i<2000;i++)reorderLayer(s,'image-0',i%2?'front':'back');
 let objects=layerObjects(s);assert.ok(objects.every(o=>o.object[o.field]>=10&&o.object[o.field]<60));
 assert.equal(s.images[0].layer,Math.max(...objects.map(o=>o.object[o.field])));
 reorderLayer(s,'extra-0','back');objects=layerObjects(s);assert.equal(s.textBoxes[0].layer,Math.min(...objects.map(o=>o.object[o.field])));
});
test('object-specific layers survive packing and rendering without changing content or geometry',()=>{
 const s=makeSlide('Title','Body');s.images=[{...image,frame:{x:10,y:20,w:30,h:40}}];s.textBoxes=[{id:'extra',text:'Callout',frame:{x:20,y:20,w:30,h:20}}];s.titleFrame={x:10,y:10,w:80,h:15};
 const d=createDeck('Layers',[s]);d.brand={logo:image};reorderLayer(s,'image-0','front');reorderLayer(s,'title','back');
 const restored=validateDeck(JSON.parse(JSON.stringify(packMedia(d))));const out=restored.slides[0];
 assert.equal(out.titleLayer,s.titleLayer);assert.equal(out.bodyLayer,s.bodyLayer);assert.equal(out.logoLayer,s.logoLayer);assert.equal(out.images[0].layer,s.images[0].layer);assert.equal(out.textBoxes[0].layer,s.textBoxes[0].layer);assert.deepEqual(out.images[0].frame,s.images[0].frame);
 const html=renderSlide(out,d.theme,0,1,{brand:d.brand});assert.match(html,/has-object-layers/);assert.ok(html.includes(`data-layer="${s.images[0].layer}"`));assert.ok(html.includes(`z-index:${s.titleLayer}`));assert.equal((html.match(/Callout/g)||[]).length,1);assert.doesNotMatch(html,/data-media=/);
});
