import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {reviewIssues,repairCandidates,repairDeck} from '../public/studio/quality.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
const problem={code:'bounds',slide:0};
test('quality flags repetition and source-number mismatches without claiming verification',()=>{
 const body='Review the supplied design and choose a direction for the next discussion.';
 const d=createDeck('Test',[makeSlide('First',body),makeSlide('Second',body),makeSlide('50% growth','')]);
 const issues=reviewIssues(d,'Review the design.');assert.equal(issues.filter(i=>i.code==='repeated-content').length,1);assert.equal(issues.filter(i=>i.code==='source-numbers').length,1);assert.match(issues.find(i=>i.code==='source-numbers').hint,/not factual verification/);
});
test('safe fixes preserve all content and assets and skip locked slides',async()=>{
 const s={...makeSlide('Important headline','Preserve 42%, proposed status and every word.','statement'),notes:'Private notes',animation:'rise',image:{src:'data:image/png;base64,YQ==',alt:'Screenshot'}};
 const d=createDeck('Test',[s,{...s,id:'locked',locked:true}]);d.brand={name:'Brand'};
 const result=await repairDeck(d,async deck=>deck.slides[0].layout==='split'?[]:[problem]);
 assert.equal(result.changes.length,1);assert.equal(result.deck.slides[0].layout,'split');
 for(const key of ['title','body','notes','animation','image','locked'])assert.deepEqual(result.deck.slides[0][key],s[key]);
 assert.deepEqual(result.deck.slides[1],d.slides[1]);assert.deepEqual(result.deck.brand,d.brand);assert.equal(d.slides[0].layout,'statement');
 assert.deepEqual(repairCandidates({...s,locked:true},[problem]),[]);
});
test('repair is bounded and refuses changes without measured improvement',async()=>{
 const d=createDeck('Test',[makeSlide('Title','Long body')]);let calls=0;
 const result=await repairDeck(d,async()=>{calls++;return [problem];});
 assert.ok(calls<=4);assert.deepEqual(result.deck,d);assert.equal(result.changes.length,0);
});
test('measured text-fit improvements survive validation and shared export',async()=>{
 const d=createDeck('Test',[makeSlide('Title','Long body')]);
 const result=await repairDeck(d,async deck=>deck.slides[0].textFit==='compact'?[]:[problem]);
 const clean=validateDeck(result.deck);assert.equal(clean.slides[0].textFit,'compact');assert.equal(result.changes.length,1);
 assert.match(renderSlide(clean.slides[0],clean.theme),/text-fit-compact/);assert.match(exportHTML(clean,''),/text-fit-compact/);
 assert.equal(validateDeck({...d,slides:[{...d.slides[0],textFit:'evil'}]}).slides[0].textFit,undefined);
});
