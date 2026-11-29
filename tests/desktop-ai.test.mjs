import test from 'node:test';
import http from 'node:http';
import assert from 'node:assert/strict';
import {cleanSettings,desktopAI} from '../desktop/providers.mjs';
import {createDesktopServer} from '../desktop/local-server.mjs';
import {makeSlide} from '../public/studio/core.js';
const key='synthetic-test-credential',settings={provider:'openai',key,model:'test-model'};
const slide={title:'A useful title',body:'Keep 42 units.',eyebrow:'',layout:'statement'};
const result=x=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(x)}]}]});
test('provider configurations reject unsafe URLs and never accept unknown formats',()=>{
 for(const baseUrl of ['http://api.example.test/v1','https://user:pass@api.example.test/v1','https://api.example.test/v1?key=x','https://api.example.test:444/v1'])assert.throws(()=>cleanSettings({provider:'custom',baseUrl}));
 assert.throws(()=>cleanSettings({provider:'custom',baseUrl:'https://example.test/v1',protocol:'unknown'}));
 assert.equal(cleanSettings({provider:'groq',baseUrl:'https://evil.test'}).baseUrl,'https://api.groq.com/openai/v1');
});
for(const provider of ['openai','groq','anthropic','custom'])test(provider+' adapter returns validated slides',async()=>{
 const config={...settings,provider,baseUrl:'https://compatible.example.test/v1',protocol:'chat',format:'json'};
 const output=await desktopAI(config,'revise',{},async(url,opt)=>{
  const body=JSON.parse(opt.body);assert.equal(opt.redirect,'error');assert.equal(body.model,'test-model');
  if(provider==='anthropic'){assert.equal(opt.headers['x-api-key'],key);assert.equal(body.tool_choice.name,'presentation_result');return Response.json({stop_reason:'tool_use',content:[{type:'tool_use',name:'presentation_result',input:slide}]});}
  assert.equal(opt.headers.Authorization,'Bearer '+key);
  if(provider==='openai'){assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(body.store,false);return result(slide);}
  assert.equal(body.response_format.type,'json_object');return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(slide)}}]});
 });assert.deepEqual(output.result,slide);
});
test('provider errors never expose raw messages or secrets',async()=>{
 await assert.rejects(()=>desktopAI(settings,'revise',{},async()=>Response.json({error:{message:key}},{status:401})),e=>e.status===503&&!e.message.includes(key));
 await assert.rejects(()=>desktopAI(settings,'revise',{},async()=>result({...slide,script:'bad'})),/unsupported/);
});
test('desktop session, generation, recovery and revision are isolated and key-free',async()=>{
 let calls=0;const app=createDesktopServer({settings,fetcher:async(_url,opt)=>{calls++;const input=JSON.parse(JSON.parse(opt.body).input);if(input.task==='Revise this slide')return result(slide);return result({theme:'editorial',composition:'classic',slides:[{...slide,layout:'cover',assetId:null,position:'left',fit:'contain'},{...slide,layout:'closing',assetId:null,position:'right',fit:'contain'}]});}});
 const {origin,launchUrl}=await app.start(0);
 try{
  const start=await fetch(launchUrl,{redirect:'manual'});assert.equal(start.status,302);const cookie=start.headers.get('set-cookie').split(';')[0];
  const get=path=>fetch(origin+'/api/studio/'+path,{headers:{Cookie:cookie}});
  const post=(path,body,headers={})=>fetch(origin+'/api/studio/'+path,{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  assert.equal((await fetch(origin+'/api/studio/session')).status,401);
  const session=await (await get('session')).json();assert.equal(session.desktop,true);assert.equal(session.cloud,false);assert.equal(session.ai,true);assert(!JSON.stringify(session).includes(key));
  assert.equal((await post('generate',{}, {Origin:'https://evil.example'})).status,403);
  const body={requestId:'one',title:'Test',brief:'Two supplied facts.',count:2,design:true,assets:[]};
  const draft=await(await post('generate',body)).json();assert.equal(draft.deck.slides.length,2);assert.deepEqual(draft.assignments,[null,null]);assert(!JSON.stringify(draft).includes(key));
  await post('generate',body);assert.equal(calls,1);assert.equal((await post('generate',{...body,brief:'Different'})).status,409);
  const job=await(await get('jobs/one')).json();assert.equal(job.status,'completed');assert.deepEqual(job.result,draft);
  const revised=await(await post('revise',{requestId:'two',slide:makeSlide(slide.title,slide.body,'cover'),instruction:'Shorten',keepLayout:true,protectedPhrases:['42 units']})).json();assert.equal(revised.proposal.layout,'cover');
  const refused=await post('revise',{requestId:'three',slide:makeSlide('Source','Keep 99 units.','statement'),instruction:'Shorten',protectedPhrases:['99 units']});assert.equal(refused.status,502);
  assert.equal((await post('projects',{})).status,404);
  app.setSettings({...settings,key:''});assert.equal((await(await get('session')).json()).ai,false);
 }finally{await app.close();}
});
test('local HTTP guards reject host spoofing and traversal',async()=>{
 const app=createDesktopServer();const {origin}=await app.start(0);
 try{
  const status=await new Promise((ok,no)=>{const r=http.get(origin+'/studio/',{headers:{Host:'evil.example'}},r=>{r.resume();ok(r.statusCode);});r.on('error',no);});assert.equal(status,403);
  assert.equal((await fetch(origin+'/.env')).status,403);
  assert.equal((await fetch(origin+'/studio/%5c../index.html')).status,403);
  assert.equal((await fetch(origin+'/studio/',{method:'HEAD'})).status,200);
  assert.equal((await fetch(origin+'/studio/',{method:'POST'})).status,405);
  assert((await(await fetch(origin+'/studio/')).text()).includes('desktop-bridge.js'));
 }finally{await app.close();}
});
