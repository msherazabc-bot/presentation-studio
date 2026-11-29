import test from 'node:test';
import assert from 'node:assert/strict';
import {revisionInput,revisionChanges,protectedPhrases,preservesPhrases,changedNumbers} from '../public/studio/revisions.js';
import {applyProposal} from '../public/studio/cloud.js';
import {createDeck,makeSlide} from '../public/studio/core.js';
test('revision payload excludes gallery, legacy images, notes and arbitrary private metadata',()=>{
 const s={...makeSlide('Title','25% planned'),images:[{src:'PRIVATE_IMAGE'}],image:{src:'LEGACY_PRIVATE'},notes:'PRIVATE_NOTES',custom:'PRIVATE_METADATA',animation:'stagger'};
 const payload=revisionInput(s);
 assert.deepEqual(Object.keys(payload),['id','locked','title','body','eyebrow','layout']);
 assert.ok(!JSON.stringify(payload).includes('PRIVATE'));
});
test('protected wording must exist in source and survive exactly',()=>{
 const s=makeSlide('Assima','Pilot: 25% planned, not achieved.');
 assert.deepEqual(protectedPhrases(['Assima','25% planned','Assima'],s),['Assima','25% planned']);
 assert.throws(()=>protectedPhrases(['50%'],s),/exactly/);
 assert.throws(()=>protectedPhrases('Assima',s),/20/);
 assert.throws(()=>protectedPhrases(['x'.repeat(201)],s),/200/);
 assert.equal(preservesPhrases(s,['25% planned']),true);
 assert.equal(preservesPhrases({...s,body:'25% achieved'},['25% planned']),false);
});
test('review reports changed fields and added or removed numeric tokens',()=>{
 const base=makeSlide('Pilot','25% planned in 2026.');
 const proposal={...base,body:'50% planned in 2026.',eyebrow:'Pilot'};
 assert.deepEqual(revisionChanges(base,proposal),['body','eyebrow']);
 assert.deepEqual(changedNumbers(base,proposal),{removed:['25%'],added:['50%']});
 assert.deepEqual(revisionChanges(base,base),[]);
});
test('apply changes only target text/layout, keeping other slides and media/notes/motion intact',()=>{
 const deck=createDeck('Deck',[makeSlide('One','Body'),makeSlide('Two','Unchanged')]);
 Object.assign(deck.slides[0],{animation:'stagger',images:[{src:'data:image/png;base64,YQ==',alt:'Image'}],notes:'Private'});
 const before=structuredClone(deck),base=structuredClone(deck.slides[0]);
 applyProposal(deck,base,{title:'Shorter',body:'Brief',eyebrow:'',layout:'statement',notes:'ATTACK',images:[],animation:'none'});
 assert.deepEqual(deck.slides[1],before.slides[1]);
 for(const key of ['id','images','notes','animation'])assert.deepEqual(deck.slides[0][key],before.slides[0][key]);
 assert.throws(()=>applyProposal(deck,base,{title:'Again'}),/changed/);
});
