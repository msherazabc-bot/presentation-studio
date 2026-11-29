import test from 'node:test';
import assert from 'node:assert/strict';
import {observeRequest,routeCategory} from '../server/monitoring.mjs';
import {api} from '../public/studio/cloud.js';
test('monitoring redacts route identifiers, query, credentials and bodies',async()=>{
 const logs=[];const request=new Request('https://example.test/api/studio/projects/PRIVATE_ID?secret=PRIVATE_QUERY',{method:'PUT',headers:{Authorization:'PRIVATE_KEY'},body:'PRIVATE_BODY'});
 const response=await observeRequest(request,async()=>Response.json({error:'PRIVATE_RESPONSE'},{status:503}),{enabled:true,logger:x=>logs.push(x)});
 assert.match(response.headers.get('X-Studio-Request-Id'),/^[a-f0-9-]{36}$/);assert.equal(logs.length,1);assert.equal(JSON.parse(logs[0]).route,'projects/item');assert.ok(!logs[0].includes('PRIVATE_'));
 assert.equal(routeCategory('/api/studio/private/thing'),'unknown');
});
test('monitoring logs slow calls and cannot break successful saves',async()=>{
 let tick=0,events=[];await observeRequest(new Request('https://example.test/api/studio/generate'),async()=>Response.json({ok:true}),{enabled:true,now:()=>tick++*6000,logger:e=>events.push(e)});assert.equal(JSON.parse(events[0]).durationMs,6000);
 assert.equal((await observeRequest(new Request('https://example.test/api/studio/projects'),async()=>Response.json({},{status:503}),{enabled:true,logger:()=>{throw Error('logging failed');}})).status,503);
});
test('browser API reports transport failure without automatically resubmitting',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async()=>{calls++;throw new TypeError('raw network detail');};await assert.rejects(api('projects/test','PUT',{title:'local'}),/browser copy is available/);assert.equal(calls,1);
 const controller=new AbortController();controller.abort();await assert.rejects(api('projects','GET',undefined,{signal:controller.signal}),/raw network detail/);
 }finally{globalThis.fetch=original;}
});
