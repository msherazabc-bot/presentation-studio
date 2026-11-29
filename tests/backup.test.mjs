import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBackup,serializeBackup,parseBackup,restoreSelection,collectCloudBackup,MAX_BACKUP_BYTES} from '../public/studio/backup.js';
import {sampleDeck,createDeck,makeSlide} from '../public/studio/core.js';
function fixture(count=6){return Array.from({length:count},(_,i)=>{const d=createDeck('Project '+i,[makeSlide('Headline '+i,'Content '+i)]);d.id='project-'+i;d.slides[0].notes='Private note '+i;return d;});}
function service(projects,{failId,staleId,changedList=false}={}){
 let calls=0,active=0,maxActive=0;
 const api=async(path,method,body,{signal}={})=>{
  assert.equal(method,'GET');assert.equal(body,undefined);if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  if(path==='projects'){calls++;const list=projects.map(d=>({id:d.id,revision:1}));return {projects:changedList&&calls>1?list.slice(1):list};}
  const id=path.slice('projects/'.length);active++;maxActive=Math.max(maxActive,active);await Promise.resolve();active--;
  if(id===failId)throw new Error('Read failed');
  return {deck:projects.find(d=>d.id===id),revision:id===staleId?2:1};
 };
 return {api,maxActive:()=>maxActive};
}
test('workspace backup preserves images, notes, locks, layouts and Unicode without cloud authority',()=>{
 const d=sampleDeck();d.title='عرض تقديمي — café';d.slides[0].locked=true;d.slides[0].image={src:'data:image/png;base64,YQ==',alt:'Illustration'};d.owner='sensitive account';d.cloudLink={authority:'never portable'};
 const parsed=parseBackup(serializeBackup(makeBackup([d],'cloud')));
 assert.deepEqual(parsed.projects[0].slides,d.slides);assert.equal(parsed.projects[0].title,d.title);assert.ok(!('owner' in parsed.projects[0]));assert.ok(!('cloudLink' in parsed.projects[0]));
});
test('single project files still restore and every restored project gets an independent identifier',()=>{
 const original=sampleDeck(),before=JSON.stringify(original),backup=parseBackup(JSON.stringify(original));
 const a=restoreSelection(backup,[0],1),b=restoreSelection(backup,[0],2);
 assert.notEqual(a[0].id,original.id);assert.notEqual(a[0].id,b[0].id);assert.equal(JSON.stringify(original),before);assert.deepEqual(a[0].slides,original.slides);
});
test('restore selection honors order, deduplicates selections and enforces capacity atomically',()=>{
 const backup=makeBackup(fixture(4));const result=restoreSelection(backup,[3,1,3],58);assert.deepEqual(result.map(d=>d.title),['Project 3','Project 1']);
 const before=JSON.stringify(backup);assert.throws(()=>restoreSelection(backup,[0,1,2],58),/room for 2/);assert.throws(()=>restoreSelection(backup,[],0),/at least one/);assert.throws(()=>restoreSelection(backup,[99],0),/not in/);assert.equal(JSON.stringify(backup),before);
});
test('invalid bundles and oversized files fail before changing a workspace',()=>{
 assert.throws(()=>parseBackup('{'),/valid JSON/);assert.throws(()=>parseBackup(JSON.stringify({format:'presentation-studio-workspace',version:2,projects:fixture(1)})),/version/);
 assert.throws(()=>makeBackup([]));assert.throws(()=>makeBackup(fixture(61)));
 const raw=makeBackup(fixture(2));raw.projects[1].slides[0].image={src:'https://tracker.example/image',alt:''};assert.throws(()=>parseBackup(JSON.stringify(raw)),/embedded/);
 assert.throws(()=>parseBackup(' '.repeat(MAX_BACKUP_BYTES+1)),/50 MB/);
});
test('cloud collection reads every owned project in bounded batches and reports progress',async()=>{
 const projects=fixture(10),remote=service(projects),progress=[];const backup=await collectCloudBackup(remote.api,{onProgress:(n,total)=>progress.push([n,total])});
 assert.deepEqual(backup.projects,projects);assert.equal(backup.source,'cloud');assert.ok(remote.maxActive()<=4);assert.deepEqual(progress.at(-1),[10,10]);
});
test('one failed or changed cloud record rejects the entire backup',async()=>{
 const projects=fixture();for(const options of [{failId:projects[2].id},{staleId:projects[1].id},{changedList:true}])await assert.rejects(collectCloudBackup(service(projects,options).api));
});
test('empty and malformed cloud lists never appear as a successful complete backup',async()=>{
 await assert.rejects(collectCloudBackup(service([]).api),/no cloud projects/);
 await assert.rejects(collectCloudBackup(async()=>({projects:[{id:'../other',revision:1}]})),/validated/);
 await assert.rejects(collectCloudBackup(async()=>({projects:[{id:'same',revision:1},{id:'same',revision:1}]})),/validated/);
});
test('cancelling stops collection before further requests and produces no backup',async()=>{
 const controller=new AbortController();let requests=0;const remote=service(fixture(10));
 await assert.rejects(collectCloudBackup(async(...args)=>{requests++;return remote.api(...args);},{signal:controller.signal,onProgress:done=>{if(done===4)controller.abort();}}),{name:'AbortError'});assert.equal(requests,5);
});

test('tampered backups cannot carry subscriptions, credits, trials or cloud authority',()=>{
 const deck=fixture(1)[0],injected={owner:'paid-owner',plan:'enterprise',credits:999999,trialEligible:true,entitlement:{access:{edit:true,generate:true}},subscription:{active:true},cloudLink:{remoteId:'paid-project',revision:9},aiJobs:[{status:'completed'}]};
 Object.assign(deck,injected);Object.assign(deck.slides[0],injected);deck.brand={name:'Keep my brand',...injected};
 for(const raw of [deck,{format:'presentation-studio-workspace',version:1,projects:[deck],...injected}]){
  const backup=parseBackup(JSON.stringify(raw)),restored=restoreSelection(backup,[0],0)[0];
  for(const key of Object.keys(injected)){assert.ok(!(key in backup));assert.ok(!(key in restored));assert.ok(!(key in restored.slides[0]));assert.ok(!(key in restored.brand));}
  assert.equal(restored.brand.name,'Keep my brand');assert.equal(restored.slides[0].body,deck.slides[0].body);assert.notEqual(restored.id,deck.id);
 }
});
