import test from 'node:test';
import assert from 'node:assert/strict';
import {packMedia,unpackMedia} from '../public/studio/media-pack.js';
test('shared raster bytes round-trip without changing placements or source',()=>{
 const src='data:image/png;base64,'+'A'.repeat(400000);
 const deck={schemaVersion:2,slides:[{image:{src,alt:'First',x:0}},{images:[{src,alt:'Second',x:100}]}]};
 const packed=packMedia(deck);
 assert.equal(packed.assets.length,1);assert.ok(JSON.stringify(packed).length<401000);
 assert.equal(deck.slides[0].image.src,src);
 const {assets,...expanded}=unpackMedia(packed);assert.deepEqual(expanded,deck);
});
test('invalid references and unsafe shared media are rejected',()=>{
 assert.throws(()=>unpackMedia({schemaVersion:3,assets:[],slides:[{image:{src:'asset:0'}}]}));
 assert.throws(()=>unpackMedia({schemaVersion:3,assets:['https://example.com/image.png'],slides:[]}));
});
