import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceReview} from '../public/studio/evidence.js';
import {validateKits,addKit} from '../public/studio/brand-kits.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {exportHTML} from '../public/studio/renderer.js';
import {requestHash,jobView,RESULT_TTL} from '../server/jobs.mjs';
import {describeImage} from '../server/vision.mjs';
test('evidence review flags changed status, missing negatives, numbers and unsupported wording',()=>{
 const deck=createDeck('Review',[makeSlide('Training launch','The training launch has been completed.\nThe plan reduces costs by 50%.\nThe workflow supports automatic refunds.')]);
 deck.sourceText='The training launch is planned. The workflow does not support automatic refunds.';
 const r=evidenceReview(deck);assert.ok(r.claims.some(c=>c.reasons.includes('Possible change from planned to completed')));assert.ok(r.claims.some(c=>c.reasons.includes('Number absent from source')));assert.ok(r.claims.some(c=>c.reasons.includes('Possible missing negation or qualification')));
 assert.equal(evidenceReview(createDeck('Exact',[makeSlide('Heading','The launch is planned.')]),'The launch is planned.').claims[0].exact,true);
 assert.equal(validateDeck(deck).sourceText,deck.sourceText);assert.ok(!exportHTML(deck,'').includes(deck.sourceText));
});
test('brand kits retain fonts and logos with bounded validated backups',()=>{
 const d=createDeck('Brand',[makeSlide()]);d.brand={name:'Customer',font:'Verdana',accent:'#123456',logo:{src:'data:image/png;base64,YQ==',alt:'Logo'}};
 const library=addKit({format:'studio-brand-kits',version:1,kits:[]},'Customer A',d);assert.deepEqual(validateKits(JSON.parse(JSON.stringify(library))),library);
 assert.equal(validateDeck(d).brand.font,'Verdana');assert.throws(()=>addKit(library,'',d));assert.throws(()=>validateKits({...library,kits:Array(21).fill(library.kits[0])}));
 assert.equal(validateKits({...library,kits:[{...library.kits[0],brand:{font:'url(evil)'}}]}).kits[0].brand.font,undefined);
});
test('job fingerprints bind intent and recovery statuses distinguish interruption and expiry',async()=>{
 assert.equal(await requestHash('generate',{text:'A'}),await requestHash('generate',{text:'A'}));assert.notEqual(await requestHash('generate',{text:'A'}),await requestHash('revise',{text:'A'}));
 const now=1000000000,row={status:'pending',created_at:now-200000,updated_at:now-200000};assert.equal(jobView(row,now).status,'interrupted');assert.equal(jobView({...row,created_at:now-RESULT_TTL-1},now).status,'expired');
 assert.equal(jobView({...row,status:'completed',output_json:'{"deck":"saved"}'},now).result.deck,'saved');
});
test('vision sends only the selected embedded image to the configured model and validates result',async()=>{
 let sent;const src='data:image/jpeg;base64,YQ==';const result=await describeImage({AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_VISION_MODEL:'vision-fixture'},src,async(url,options)=>{sent=JSON.parse(options.body);return Response.json({choices:[{finish_reason:'stop',message:{content:'{"description":"An abstract illustration with three coloured panels."}'}}]});});
 assert.match(result.description,/illustration/);assert.equal(sent.model,'vision-fixture');assert.equal(sent.messages[1].content[1].image_url.url,src);
 await assert.rejects(describeImage({AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_VISION_MODEL:'fixture'},'https://example.com/private'),/embedded/);
});
