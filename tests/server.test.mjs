import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {handleAPI} from '../server/api.mjs';
import {createDeck,makeSlide} from '../public/studio/core.js';
import {applyProposal} from '../public/studio/cloud.js';
function setup(){
 const sqlite=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const DB={prepare(sql){return {bind(...values){const stmt=sqlite.prepare(sql);return {async all(){return {results:stmt.all(...values)};},async first(){return stmt.get(...values)||null;},async run(){return {meta:{changes:Number(stmt.run(...values).changes)}};}};}};}};
 const user={userId:'alice',displayName:'Alice',email:'alice@example.test'};
 const call=(path,method='GET',body,options={})=>handleAPI(new Request('https://studio.test/api/studio/'+path,{method,headers:{origin:'https://studio.test','Content-Type':'application/json',...options.headers},body:body===undefined?undefined:JSON.stringify(body)}),{user,...options,env:{FREE_AI_APPROVED_USERS:'["alice","bob"]',...(options.env||{DB})}});
 return {call,sqlite,DB,user};
}
const draft=()=>{const d=createDeck('Private story',[makeSlide('Idea','Content')]);d.id='deck-one';return d;};
test('anonymous requests and cross-origin writes are denied',async()=>{const {call}=setup();assert.equal((await call('projects','GET',undefined,{user:null})).status,401);assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision:0},{headers:{origin:'https://evil.test'}})).status,403);});
test('private projects round trip and other users cannot list, read, overwrite, or delete them',async()=>{
 const {call}=setup(),deck=draft();assert.equal((await call('projects/deck-one','PUT',{deck,revision:0})).status,200);
 const read=await call('projects/deck-one');assert.equal(read.headers.get('cache-control'),'private, no-store');assert.equal((await read.json()).deck.slides[0].body,'Content');
 const other={user:{userId:'bob'}};assert.deepEqual((await (await call('projects','GET',undefined,other)).json()).projects,[]);
 assert.equal((await call('projects/deck-one','GET',undefined,other)).status,404);
 assert.equal((await call('projects/deck-one','PUT',{deck,revision:1},other)).status,409);
 assert.equal((await call('projects/deck-one','DELETE',{revision:1},other)).status,409);
 assert.equal((await call('projects/deck-one')).status,200);
});
test('concurrent/stale saves do not overwrite the newer revision',async()=>{
 const {call}=setup(),deck=draft();await call('projects/deck-one','PUT',{deck,revision:0});deck.title='Newer';assert.equal((await call('projects/deck-one','PUT',{deck,revision:1})).status,200);
 deck.title='Stale';assert.equal((await call('projects/deck-one','PUT',{deck,revision:1})).status,409);assert.equal((await (await call('projects/deck-one')).json()).deck.title,'Newer');
 assert.equal((await call('projects/deck-one','PUT',{deck,revision:0})).status,409);
});
test('delete requires current revision and removes the active cloud record',async()=>{const {call}=setup();await call('projects/deck-one','PUT',{deck:draft(),revision:0});assert.equal((await call('projects/deck-one','DELETE',{revision:0})).status,409);assert.equal((await call('projects/deck-one','DELETE',{revision:1})).status,200);assert.equal((await call('projects/deck-one')).status,404);});
test('schema, identifiers, byte limit and project quota are enforced server-side',async()=>{
 const {call}=setup(),deck=draft();assert.equal((await call('projects/other','PUT',{deck,revision:0})).status,400);
 const huge=draft();huge.slides[0].image={src:'data:image/png;base64,'+'a'.repeat(901000),alt:''};assert.equal((await call('projects/deck-one','PUT',{deck:huge,revision:0})).status,413);
 for(let i=0;i<50;i++){deck.id='p'+i;assert.equal((await call('projects/'+deck.id,'PUT',{deck,revision:0})).status,200);}
 deck.id='extra';assert.equal((await call('projects/extra','PUT',{deck,revision:0})).status,409);
});
test('AI unavailable means no provider request',async()=>{const {call}=setup();let invoked=false;const response=await call('generate','POST',{}, {fetcher:async()=>{invoked=true;}});assert.equal(response.status,503);assert.equal(invoked,false);});
function aiResponse(slides){return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(slides)}]}],usage:{input_tokens:20,output_tokens:40}});}
test('provider quota and rate errors remain distinct without exposing provider messages',async()=>{
 for(const [code,type,expected] of [
  ['insufficient_quota',null,/credits and project spending limits/],
  ['credit_balance_exhausted','insufficient_quota',/credits have run out/],
  ['organization_spend_limit_exceeded','insufficient_quota',/organisation spending limit/],
  ['project_spend_limit_exceeded','insufficient_quota',/project spending limit/],
  ['organization_usage_limit_exceeded','insufficient_quota',/organisation usage limit/],
  ['rate_limit_exceeded',null,/rate limit was reached/],
  ['slow_down','rate_limit_error',/slow down/],
  [null,'insufficient_quota',/credits and project spending limits/],
  [null,'rate_limit_error',/rate limit was reached/],
  ['unknown',null,/HTTP 429/],
  ['__proto__',null,/HTTP 429/],
 ]){
  const {call,DB,sqlite}=setup();
  const response=await call('generate','POST',{requestId:'provider-error',title:'Test',brief:'Test outline',count:2},{env:{DB,OPENAI_API_KEY:'test-only',OPENAI_MODEL:'fixture-model'},fetcher:async()=>Response.json({error:{code,type,message:'PRIVATE_PROVIDER_DETAIL'}},{status:429})});
  assert.equal(response.status,429);const body=await response.json();assert.match(body.error,expected);assert.ok(!body.error.includes('PRIVATE_PROVIDER_DETAIL'));
  assert.equal(sqlite.prepare('SELECT status FROM ai_jobs').get().status,'failed');
 }
});
const aiSlide={title:'Clear title',body:'A clear idea',eyebrow:'CONTEXT',layout:'split'};
test('admin approval API rejects ordinary users, forged admin roles and cross-origin mutations',async()=>{
 const {call,DB,sqlite}=setup();const env={DB,STUDIO_ADMIN_USER_ID:'admin'};
 for(const method of ['GET','PUT'])assert.equal((await call('admin/ai-access',method,method==='PUT'?{owner:'alice',approved:true,revision:0,admin:true}:undefined,{env,headers:{'x-admin':'true'}})).status,403);
 assert.equal((await call('admin/ai-access','PUT',{owner:'bob',approved:true,revision:0},{env,user:{userId:'admin'},headers:{origin:'https://evil.test'}})).status,403);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM free_ai_approvals').get().n,0);
 assert.equal((await (await call('session','GET',undefined,{env})).json()).admin,false);
});
test('admin can approve and revoke seed and new accounts without resetting usage; stale edits fail',async()=>{
 const {call,DB,sqlite}=setup();const env={DB,STUDIO_ADMIN_USER_ID:'admin',OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'},admin={env,user:{userId:'admin'}};
 assert.equal((await (await call('session','GET',undefined,admin)).json()).admin,true);
 const day=new Date().toISOString().slice(0,10);sqlite.prepare("INSERT INTO ai_jobs(owner,request_id,day,status) VALUES('alice','prior',?,'failed')").run(day);
 assert.equal((await call('admin/ai-access','PUT',{owner:'alice',approved:false,revision:0},admin)).status,200);
 assert.equal((await call('generate','POST',{}, {env})).status,403);
 assert.equal((await call('admin/ai-access','PUT',{owner:'alice',approved:true,revision:0},admin)).status,409);
 assert.equal((await call('admin/ai-access','PUT',{owner:'alice',approved:true,revision:1},admin)).status,200);
 assert.equal((await (await call('session','GET',undefined,{env})).json()).usage.used,1);
 assert.equal((await call('admin/ai-access','PUT',{owner:'new-user',approved:true,revision:0},admin)).status,200);
 assert.equal((await (await call('session','GET',undefined,{env,user:{userId:'new-user'}})).json()).ai,true);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM credit_grants').get().n,0);
 const data=await (await call('admin/ai-access','GET',undefined,admin)).json();const row=data.accounts.find(a=>a.owner==='alice');assert.equal(row.used,1);assert.equal(row.revision,2);assert.equal(row.updated_by,'admin');assert.equal(data.sharedUsed,1);
 for(const body of [{owner:'bad ref',approved:true,revision:0},{owner:'valid',approved:'true',revision:0},{owner:'valid',approved:true,revision:-1}])assert.equal((await call('admin/ai-access','PUT',body,admin)).status,400);
});
test('usage reflects all attempt types and shared limits, denial and UTC rollover',async()=>{
 const {call,DB,sqlite}=setup(),now=Date.parse('2026-11-02T23:59:59Z');
 for(let i=0;i<99;i++)sqlite.prepare('INSERT INTO ai_jobs(owner,request_id,day,status) VALUES(?,?,?,?)').run(i<3?'alice':'other','j'+i,'2026-11-02',['pending','failed','completed'][i%3]);
 const opts={env:{DB},clock:()=>now};const data=await (await call('session','GET',undefined,opts)).json();assert.deepEqual(data.usage,{used:3,limit:20,remaining:17,available:1,sharedRemaining:1,resetAt:'2026-11-03T00:00:00.000Z'});
 const denied=await (await call('session','GET',undefined,{...opts,user:{userId:'new-user'}})).json();assert.equal(denied.usage.available,0);assert.equal(denied.usage.used,0);
 const next=await (await call('session','GET',undefined,{...opts,clock:()=>now+1000})).json();assert.equal(next.usage.used,0);assert.equal(next.usage.available,20);
 assert.ok(!JSON.stringify(data).includes('other'));
});
test('new identities cannot farm free AI even with forged approvals, shared email or copied IDs',async()=>{
 const {call,DB,sqlite}=setup();let calls=0;
 const env={DB,FREE_AI_APPROVED_USERS:'["alice"]',AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture',GROQ_VISION_MODEL:'fixture'};
 for(const userId of ['new-one','new-two','ALICE']){
  const opts={env,user:{userId,email:'alice@example.test'},fetcher:async()=>{calls++;}};
  const session=await (await call('session','GET',undefined,opts)).json();assert.equal(session.ai,false);assert.equal(session.vision,false);assert.equal(session.importPolicy.ai,false);assert.equal(session.entitlement.access.edit,true);assert.ok(!JSON.stringify(session).includes('FREE_AI_APPROVED_USERS'));
  for(const route of ['generate','revise','describe-image'])assert.equal((await call(route,'POST',{requestId:route,owner:'alice',userId:'alice',approved:true,credits:999,FREE_AI_APPROVED_USERS:['new-one']},{...opts,headers:{'x-forwarded-for':'1.2.3.4','x-approved-user':'alice'}})).status,403);
  assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision:0},opts)).status,200);
 }
 assert.equal(calls,0);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM ai_jobs').get().n,0);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM credit_grants').get().n,0);
});
test('missing or malformed approval configuration fails closed without blocking cloud access',async()=>{
 const {call,DB}=setup();
 for(const value of [undefined,'','[]','[','"alice"','{"alice":true}','["alice",null]','["alice",""]',JSON.stringify(Array(101).fill('alice'))]){
  const env={DB,FREE_AI_APPROVED_USERS:value,OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'};
  const session=await (await call('session','GET',undefined,{env})).json();assert.equal(session.ai,false);assert.equal(session.entitlement.access.download,true);
  assert.equal((await call('generate','POST',{}, {env})).status,403);
 }
});
test('revocation stops future AI and reapproval does not replenish allowance',async()=>{
 const {call,DB,sqlite}=setup(),day=new Date().toISOString().slice(0,10);
 for(let i=0;i<20;i++)sqlite.prepare("INSERT INTO ai_jobs(owner,request_id,day,status,input_tokens,output_tokens) VALUES('alice',?,?,'failed',0,0)").run('used'+i,day);
 const env={DB,OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture',FREE_AI_APPROVED_USERS:'[]'};let calls=0;
 const opts={env,fetcher:async()=>{calls++;}},body={requestId:'fresh',title:'Test',brief:'Test',count:2};
 assert.equal((await call('generate','POST',body,opts)).status,403);
 env.FREE_AI_APPROVED_USERS='["alice"]';assert.equal((await call('generate','POST',body,opts)).status,429);assert.equal(calls,0);
});
test('shared daily reservation ceiling spans approved accounts and all AI routes atomically',async()=>{
 const {call,DB,sqlite}=setup(),now=Date.now(),day=new Date(now).toISOString().slice(0,10);let calls=0;
 for(let i=0;i<99;i++)sqlite.prepare("INSERT INTO ai_jobs(owner,request_id,day,status,input_tokens,output_tokens) VALUES(?,?,?, ?,0,0)").run('other'+i,'used',day,i%2?'pending':'failed');
 const opts={env:{DB,OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'},clock:()=>now,fetcher:async()=>{calls++;return aiResponse({slides:[aiSlide,aiSlide]});}};
 const body={requestId:'last-slot',title:'Test',brief:'Test',count:2};
 const results=await Promise.all([call('generate','POST',body,opts),call('generate','POST',body,{...opts,user:{userId:'bob'}})]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,429]);assert.equal(calls,1);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM ai_jobs WHERE day=?').get(day).n,100);
 for(const [route,data] of [['revise',{slide:makeSlide(),instruction:'Clarify'}],['describe-image',{src:'data:image/png;base64,YQ=='}]]){
  assert.equal((await call(route,'POST',{requestId:route,...data},{...opts,env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture',GROQ_VISION_MODEL:'fixture'}})).status,429);
 }
 const winner=results[0].status===200?'alice':'bob';assert.equal((await call('generate','POST',body,{...opts,user:{userId:winner}})).status,200);assert.equal(calls,1);
 const tomorrow=now+86400000;assert.equal((await call('generate','POST',{...body,requestId:'tomorrow'},{...opts,clock:()=>tomorrow})).status,200);
 assert.equal((await call('generate','POST',body,{...opts,user:{userId:'unapproved'},clock:()=>tomorrow})).status,403);
});
test('free approvals cannot override paid entitlement checks and paid evidence needs no free approval',async()=>{
 const {call,DB,sqlite}=setup();const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true',FREE_AI_APPROVED_USERS:'["alice"]',OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'},clock:()=>periodEnd-1,fetcher:async()=>aiResponse({slides:[aiSlide,aiSlide]})};
 const body={requestId:'paid-check',title:'Test',brief:'Test',count:2};assert.equal((await call('generate','POST',body,opts)).status,403);
 subscriptionRow(sqlite);opts.env.FREE_AI_APPROVED_USERS='[]';assert.equal((await call('generate','POST',body,opts)).status,200);
});
test('AI returns a validated draft, counts usage, rejects duplicate requests, and does not store content in job rows',async()=>{
 const {call,DB,sqlite}=setup();let calls=0,requestBody;
 const options={env:{DB,OPENAI_API_KEY:'test-only',OPENAI_MODEL:'fixture-model'},fetcher:async(url,request)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');requestBody=JSON.parse(request.body);return aiResponse({slides:[aiSlide,aiSlide]});}};
 const body={requestId:'request-1',title:'Outline',brief:'Private input source',count:2};
 const response=await call('generate','POST',body,options);assert.equal(response.status,200);assert.equal((await response.json()).deck.slides.length,2);
 assert.equal(requestBody.store,false);assert.equal(requestBody.text.format.strict,true);
 assert.equal((await call('generate','POST',body,options)).status,200);assert.equal(calls,1);
 const rows=sqlite.prepare('SELECT * FROM ai_jobs').all();assert.equal(rows[0].input_tokens,20);assert.ok(!JSON.stringify(rows).includes('Private input source'));
});
test('locked revision and malformed AI results fail safely',async()=>{
 const {call,DB}=setup();let calls=0;const opts={env:{DB,OPENAI_API_KEY:'test-only',OPENAI_MODEL:'fixture-model'},fetcher:async()=>{calls++;return aiResponse({...aiSlide,notes:'Not allowed'});}};
 const s=makeSlide();s.locked=true;assert.equal((await call('revise','POST',{requestId:'locked',slide:s,instruction:'Change'},opts)).status,409);assert.equal(calls,0);
 s.locked=false;assert.equal((await call('revise','POST',{requestId:'invalid',slide:s,instruction:'Change'},opts)).status,502);
});
test('revision prompt excludes notes and images, and daily attempt ceiling is atomic',async()=>{
 const {call,DB}=setup();let sent;const opts={env:{DB,OPENAI_API_KEY:'test-only',OPENAI_MODEL:'fixture-model'},fetcher:async(url,r)=>{sent=JSON.parse(r.body);return aiResponse(aiSlide);}};
 const s=makeSlide();s.notes='SECRET_NOTES';s.image={src:'data:image/png;base64,YQ==',alt:'SECRET_IMAGE'};
 for(let i=0;i<20;i++)assert.equal((await call('revise','POST',{requestId:'attempt-'+i,slide:s,instruction:'Clarify'},opts)).status,200);
 assert.ok(!JSON.stringify(sent).includes('SECRET_NOTES'));assert.ok(!JSON.stringify(sent).includes('SECRET_IMAGE'));
 assert.equal((await call('revise','POST',{requestId:'attempt-extra',slide:s,instruction:'Clarify'},opts)).status,429);
});
test('reviewed proposal changes only approved fields and rejects stale or locked slides',()=>{
 const d=draft(),base=structuredClone(d.slides[0]);d.slides[0].notes=base.notes='Private';
 applyProposal(d,base,aiSlide);assert.equal(d.slides[0].notes,'Private');assert.equal(d.slides[0].title,'Clear title');assert.throws(()=>applyProposal(d,base,aiSlide),/changed/);
 const current=structuredClone(d.slides[0]);d.slides[0].locked=true;assert.throws(()=>applyProposal(d,current,aiSlide),/changed/);
});
const periodEnd=Date.parse('2026-11-01T12:00:00Z');
function subscriptionRow(sqlite,{owner='alice',revision=1,paidThrough='2026-11-01T12:00:00Z',cancel=1,hold=0,deleted=0,claim=null}={}){
 sqlite.prepare('INSERT OR REPLACE INTO subscription_accounts (owner,subscription_id,revision,paid_through,cancel_at_period_end,billing_hold,content_deleted,deletion_claim,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run(owner,'sub-'+owner,revision,paidThrough,cancel,hold,deleted,claim,'2026-10-23T12:00:00Z');
}
test('private beta remains available and advertises that billing enforcement is inactive',async()=>{const {call}=setup();const response=await call('session'),data=await response.json();assert.equal(data.entitlement.mode,'beta');assert.equal(data.entitlement.access.edit,true);assert.equal(data.aiConfigured,false);assert.ok(!('snapshot' in data.entitlement));});
test('verified paid access permits cloud writes while client-supplied subscription claims grant nothing',async()=>{
 const {call,DB,sqlite}=setup(),opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>periodEnd-1};
 assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision:0,paid:true,owner:'alice',paidThrough:'2099-01-01'},opts)).status,403);
 subscriptionRow(sqlite);assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision:0},opts)).status,200);
 const data=await (await call('session','GET',undefined,opts)).json();assert.equal(data.entitlement.state,'cancelled_paid');assert.equal(data.entitlement.access.edit,true);
 assert.equal((await call('subscription','PUT',{paid:true},opts)).status,404);
});
test('grace permits the complete backup read path but blocks create, update, and both AI routes',async()=>{
 const {call,DB,sqlite}=setup();await call('projects/deck-one','PUT',{deck:draft(),revision:0});subscriptionRow(sqlite);let providerCalls=0;
 const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true',OPENAI_API_KEY:'fixture-only',OPENAI_MODEL:'fixture-model'},clock:()=>periodEnd,fetcher:async()=>{providerCalls++;}};
 for(const path of ['projects','projects/deck-one'])assert.equal((await call(path,'GET',undefined,opts)).status,200);
 for(const revision of [0,1])assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision},opts)).status,403);
 for(const path of ['generate','revise'])assert.equal((await call(path,'POST',{},opts)).status,403);
 assert.equal(providerCalls,0);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM ai_jobs').get().n,0);
 const data=await (await call('session','GET',undefined,opts)).json();assert.equal(data.entitlement.state,'download_only');assert.equal(data.ai,false);assert.equal(data.aiConfigured,true);
});
test('at the grace deadline cloud metadata and content are denied while owner-requested deletion remains possible',async()=>{
 const {call,DB,sqlite}=setup();await call('projects/deck-one','PUT',{deck:draft(),revision:0});subscriptionRow(sqlite);
 const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>periodEnd+30*86400000};
 for(const path of ['projects','projects/deck-one']){const response=await call(path,'GET',undefined,opts);assert.equal(response.status,403);assert.ok(!JSON.stringify(await response.json()).includes('Private story'));}
 assert.equal((await call('projects/deck-one','DELETE',{revision:1},opts)).status,200);
});
test('another account cannot inherit an active subscription record',async()=>{
 const {call,DB,sqlite}=setup();subscriptionRow(sqlite,{owner:'bob'});const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>periodEnd-1};
 assert.equal((await call('projects','GET',undefined,opts)).status,403);assert.equal((await call('session','GET',undefined,opts)).status,200);
});
test('database verification failure and malformed enforcement configuration never fall back to beta',async()=>{
 const {call}=setup();const broken={prepare(){throw new Error('Unavailable');}};
 assert.equal((await call('projects','GET',undefined,{env:{DB:broken,SUBSCRIPTIONS_ENABLED:'true'}})).status,503);
 assert.equal((await call('projects','GET',undefined,{env:{SUBSCRIPTIONS_ENABLED:'TRUE'}})).status,503);
});
test('a save crossing the paid boundary is rejected by its SQL fence',async()=>{
 const {call,DB,sqlite}=setup();await call('projects/deck-one','PUT',{deck:draft(),revision:0});subscriptionRow(sqlite);let ticks=0;const d=draft();d.title='Should not save';
 const response=await call('projects/deck-one','PUT',{deck:d,revision:1},{env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>++ticks===1?periodEnd-1:periodEnd+1});
 assert.equal(response.status,403);assert.equal(sqlite.prepare('SELECT title FROM projects').get().title,'Private story');
});
test('a purge claim appearing between entitlement read and write blocks the save',async()=>{
 const {call,DB,sqlite}=setup();await call('projects/deck-one','PUT',{deck:draft(),revision:0});subscriptionRow(sqlite);let ticks=0;
 const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>{if(++ticks===2)sqlite.prepare("UPDATE subscription_accounts SET deletion_claim='job-1',revision=2 WHERE owner='alice'").run();return periodEnd-1;}};
 assert.equal((await call('projects/deck-one','PUT',{deck:draft(),revision:1},opts)).status,403);assert.equal(sqlite.prepare('SELECT revision FROM projects').get().revision,1);
 assert.equal((await call('projects/deck-one','GET',undefined,opts)).status,403);
});
test('verified reactivation restores access; deleted-content records remain blocked',async()=>{
 const {call,DB,sqlite}=setup();const opts={env:{DB,SUBSCRIPTIONS_ENABLED:'true'},clock:()=>periodEnd+31*86400000};subscriptionRow(sqlite);
 assert.equal((await call('projects','GET',undefined,opts)).status,403);
 subscriptionRow(sqlite,{revision:2,paidThrough:'2027-01-01T12:00:00Z',cancel:0});assert.equal((await call('projects','GET',undefined,opts)).status,200);
 subscriptionRow(sqlite,{revision:3,paidThrough:'2027-01-01T12:00:00Z',cancel:0,deleted:1});assert.equal((await call('projects','GET',undefined,opts)).status,403);
});

test('v2 galleries round trip through owner-scoped cloud saves and retain byte limits',async()=>{
 const {call}=setup(),deck=draft();deck.schemaVersion=2;deck.slides[0].layout='gallery';deck.slides[0].images=[{src:'data:image/png;base64,YQ==',alt:'One'},{src:'data:image/jpeg;base64,Yg==',alt:'Two'}];
 assert.equal((await call('projects/deck-one','PUT',{deck,revision:0})).status,200);assert.deepEqual((await (await call('projects/deck-one')).json()).deck.slides[0].images,deck.slides[0].images);
 deck.slides[0].images[1].src='data:image/png;base64,'+'a'.repeat(901000);assert.equal((await call('projects/deck-one','PUT',{deck,revision:1})).status,413);assert.equal((await (await call('projects/deck-one')).json()).deck.slides[0].images[1].alt,'Two');
});

test('Groq drafting and revision use only Groq credentials and normalize usage',async()=>{
 const {call,DB,sqlite}=setup();let requests=[];
 const env={DB,AI_PROVIDER:'groq',GROQ_API_KEY:'groq-fixture',GROQ_MODEL:'openai/gpt-oss-20b',OPENAI_API_KEY:'unused-openai-key',OPENAI_MODEL:'unused-model'};
 const options={env,fetcher:async(url,request)=>{
  const body=JSON.parse(request.body);requests.push(body);
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(request.headers.Authorization,'Bearer groq-fixture');
  assert.equal(body.response_format.json_schema.strict,true);assert.equal(body.model,env.GROQ_MODEL);
  assert.ok(!JSON.stringify(body).includes('unused-openai-key'));
  const payload=body.response_format.json_schema.name==='slide_revision'?aiSlide:{slides:[aiSlide,aiSlide]};
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(payload)}}],usage:{prompt_tokens:31,completion_tokens:52}});
 }};
 const session=await (await call('session','GET',undefined,options)).json();assert.equal(session.aiConfigured,true);
 const generated=await call('generate','POST',{requestId:'groq-draft',title:'Workshop',brief:'Plan a workshop',count:2},options);
 assert.equal(generated.status,200);assert.equal((await generated.json()).deck.slides.length,2);
 const slide=makeSlide();slide.notes='PRIVATE_NOTES';slide.image={src:'data:image/png;base64,YQ==',alt:'PRIVATE_IMAGE'};
 const revised=await call('revise','POST',{requestId:'groq-revise',slide,instruction:'Clarify'},options);
 assert.equal(revised.status,200);assert.deepEqual((await revised.json()).proposal,aiSlide);
 assert.ok(!JSON.stringify(requests[1]).includes('PRIVATE_NOTES'));assert.ok(!JSON.stringify(requests[1]).includes('PRIVATE_IMAGE'));
 const row=sqlite.prepare('SELECT * FROM ai_jobs WHERE request_id=?').get('groq-draft');assert.equal(row.input_tokens,31);assert.equal(row.output_tokens,52);
});

test('Groq configuration fails closed and never falls back to OpenAI',async()=>{
 for(const provider of ['groq','unsupported']){
  const {call,DB}=setup();let calls=0;
  const options={env:{DB,AI_PROVIDER:provider,OPENAI_API_KEY:'configured',OPENAI_MODEL:'configured'},fetcher:async()=>{calls++;}};
  assert.equal((await (await call('session','GET',undefined,options)).json()).aiConfigured,false);
  assert.equal((await call('generate','POST',{requestId:'no-groq',title:'Test',brief:'Test',count:2},options)).status,503);assert.equal(calls,0);
 }
});

test('Groq rejects truncated, malformed and invalid drafts and safely reports provider failures',async()=>{
 for(const [payload,status,expected] of [
  [{choices:[{finish_reason:'length',message:{content:'{}'}}]},200,502],
  [{choices:[{finish_reason:'stop',message:{content:'not JSON'}}]},200,502],
  [{choices:[{finish_reason:'stop',message:{content:'{"slides":[]}'}}]},200,502],
  [{choices:[{finish_reason:'stop',message:{refusal:'PRIVATE_REFUSAL'}}]},200,422],
  [{error:{message:'PRIVATE_PROVIDER_DETAIL'}},429,429],
  [{error:{message:'PRIVATE_PROVIDER_DETAIL'}},401,503],
 ]){
  const {call,DB,sqlite}=setup();let calls=0;
  const response=await call('generate','POST',{requestId:'failure',title:'Test',brief:'Test',count:2},{env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},fetcher:async()=>{calls++;return Response.json(payload,{status});}});
  assert.equal(response.status,expected);assert.ok(!(await response.text()).includes('PRIVATE_'));assert.equal(calls,1);
  assert.equal(sqlite.prepare('SELECT status FROM ai_jobs').get().status,'failed');
 }
});

test('revision enforces protected wording and keeps layout by default on the server',async()=>{
 const {call,DB,sqlite}=setup();const s=makeSlide('Pilot','25% planned, not achieved.','split');
 let calls=0;
 const opts={env:{DB,OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'},fetcher:async()=>{calls++;return aiResponse({title:'Pilot',body:'25% planned, not achieved.',eyebrow:'',layout:'cards'});}};
 const result=await call('revise','POST',{requestId:'protected-ok',slide:s,instruction:'Shorten',protectedPhrases:['25% planned']},opts);
 assert.equal(result.status,200);assert.equal((await result.json()).proposal.layout,'split');
 const changed=await call('revise','POST',{requestId:'layout-ok',slide:s,instruction:'Use cards',keepLayout:false},opts);
 assert.equal((await changed.json()).proposal.layout,'cards');
 const invalid=await call('revise','POST',{requestId:'bad-source',slide:s,instruction:'Shorten',protectedPhrases:['50%']},opts);
 assert.equal(invalid.status,400);assert.equal(calls,2);
 const rejected=await call('revise','POST',{requestId:'missing-phrase',slide:s,instruction:'Shorten',protectedPhrases:['25% planned']},{...opts,fetcher:async()=>aiResponse({title:'Pilot',body:'25% achieved.',eyebrow:'',layout:'split'})});
 assert.equal(rejected.status,502);assert.match((await rejected.json()).error,/protected wording/);
 assert.equal(sqlite.prepare('SELECT status FROM ai_jobs WHERE request_id=?').get('missing-phrase').status,'failed');
});

test('designed AI drafts bind only supplied image IDs and keep image bytes out of provider input',async()=>{
 const {call,DB}=setup();let sent;
 const slide={title:'Product',body:'Review the supplied product screenshot.',eyebrow:'',layout:'cover',assetId:'asset-0',position:'wide',fit:'contain'};
 const response=await call('generate','POST',{requestId:'rich-design',title:'Product',brief:'Review the product screenshot.',count:2,design:true,assets:[{id:'asset-0',description:'Product screenshot',src:'PRIVATE_IMAGE_BYTES'}]}, {env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},fetcher:async(url,options)=>{sent=JSON.parse(options.body);return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({theme:'signal',composition:'minimal',slides:[slide,{...slide,title:'Review',layout:'closing',assetId:null}]})}}]});}});
 assert.equal(response.status,200);const result=await response.json();assert.equal(result.deck.theme,'signal');assert.equal(result.deck.brand.composition,'minimal');assert.deepEqual(result.assignments,['asset-0',null]);assert.equal(result.deck.slides[0].imagePlacement.position,'wide');assert.equal(JSON.stringify(sent).includes('PRIVATE_IMAGE_BYTES'),false);assert.equal(sent.response_format.json_schema.schema.properties.slides.items.properties.assetId.type[1],'null');
});
test('invalid design plans fail without completing the AI job',async()=>{
 for(const change of [{assetId:'asset-7'},{layout:'cards'},{position:'remote'},{fit:'script'}]){
  const {call,DB,sqlite}=setup();const s={title:'Test',body:'Source words',eyebrow:'',layout:'cover',assetId:'asset-0',position:'right',fit:'contain',...change};
  const response=await call('generate','POST',{requestId:'bad-plan',title:'Test',brief:'Source words',count:2,design:true,assets:[{id:'asset-0',description:'Screenshot'}]}, {env:{DB,OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture'},fetcher:async()=>aiResponse({theme:'editorial',composition:'bold',slides:[s,{...s,layout:'closing'}]})});
  assert.equal(response.status,502);assert.equal(sqlite.prepare('SELECT status FROM ai_jobs').get().status,'failed');
 }
});
test('invalid image catalog is rejected before reserving or calling AI',async()=>{
 const {call,DB,sqlite}=setup();let called=false;
 const response=await call('generate','POST',{requestId:'bad-assets',title:'Test',brief:'Test',count:2,design:true,assets:[{id:'asset-0',description:''}]},{env:{DB,GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture',AI_PROVIDER:'groq'},fetcher:async()=>{called=true;}});
 assert.equal(response.status,400);assert.equal(called,false);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM ai_jobs').get().n,0);
});

test('AI result recovery is owner-scoped, idempotent and rejects altered input for an existing ID',async()=>{
 const {call,DB}=setup();let calls=0;const body={requestId:'recoverable',title:'Recovery',brief:'Use supplied words',count:2};const options={env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},fetcher:async()=>{calls++;return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({slides:[{title:'A',body:'Use supplied words',eyebrow:'',layout:'cover'},{title:'B',body:'Use supplied words',eyebrow:'',layout:'closing'}]})}}]});}};
 const initial=await (await call('generate','POST',body,options)).json();const recovered=await (await call('jobs/recoverable')).json();assert.deepEqual(recovered.result,initial);assert.equal(recovered.status,'completed');
 assert.equal((await call('jobs/recoverable','GET',undefined,{user:{userId:'bob'}})).status,404);
 const cached=await (await call('generate','POST',body,options)).json();assert.deepEqual(cached,initial);assert.equal(calls,1);
 assert.equal((await call('generate','POST',{...body,brief:'Different words'},options)).status,409);assert.equal(calls,1);
 const listed=await (await call('jobs')).json();assert.equal(listed.jobs[0].requestId,'recoverable');assert.equal(listed.jobs[0].result,undefined);
});

test('pending duplicate, dropped response and owner isolation preserve exactly one provider call',async()=>{
 const {call,DB,sqlite}=setup();let release,entered,calls=0;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);
 const body={requestId:'pending-recovery',title:'Recovery',brief:'Planned pilot',count:2};
 const options={env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},fetcher:async()=>{calls++;entered();await gate;return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({slides:[{title:'Plan',body:'Planned pilot',eyebrow:'',layout:'cover'},{title:'Review',body:'Review feedback',eyebrow:'',layout:'closing'}]})}}]});}};
 const original=call('generate','POST',body,options);await started;
 try{
  const duplicate=await call('generate','POST',body,options);assert.equal(duplicate.status,202);assert.equal((await duplicate.json()).jobStatus,'pending');assert.equal(calls,1);
  const bob={user:{userId:'bob'}};assert.deepEqual((await (await call('jobs','GET',undefined,bob)).json()).jobs,[]);assert.equal((await call('jobs/pending-recovery','GET',undefined,bob)).status,404);
  const later=Date.now()+120001;
  assert.equal((await (await call('jobs/pending-recovery','GET',undefined,{clock:()=>later})).json()).status,'interrupted');
  assert.equal((await call('generate','POST',body,{...options,clock:()=>later})).status,409);assert.equal(calls,1);
 }finally{release();}
 await original; // Deliberately discard the HTTP response, as if delivery was lost.
 const recovered=await (await call('jobs/pending-recovery')).json();assert.equal(recovered.status,'completed');assert.equal(recovered.result.deck.title,'Recovery');
 assert.equal((await call('generate','POST',body,options)).status,200);assert.equal(calls,1);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM ai_jobs').get().n,1);
});

test('provider interruption requires explicit new attempt and does not expose provider error text',async()=>{
 const {call,DB,sqlite}=setup();let calls=0;const body={requestId:'network-failed',title:'Recovery',brief:'Planned pilot',count:2};
 const options={env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},fetcher:async()=>{calls++;throw new TypeError('PRIVATE_PROVIDER_DETAIL');}};
 const failed=await call('generate','POST',body,options);assert.equal(failed.status,503);assert.ok(!(await failed.text()).includes('PRIVATE_PROVIDER_DETAIL'));
 assert.equal((await (await call('jobs/network-failed')).json()).status,'failed');assert.equal((await call('generate','POST',body,options)).status,409);assert.equal(calls,1);
 assert.equal((await call('generate','POST',{...body,requestId:'explicit-new-attempt'},options)).status,503);assert.equal(calls,2);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM projects').get().n,0);
});

test('expired results are removed only for their owner',async()=>{
 const {call,DB,sqlite}=setup();const now=Date.now();
 for(const owner of ['alice','bob'])sqlite.prepare("INSERT INTO ai_jobs(owner,request_id,day,status,input_tokens,output_tokens,operation,request_hash,output_json,created_at,updated_at) VALUES(?,?,?,'completed',0,0,'generate','hash',?,?,?)").run(owner,'expired','2020-01-01','{"private":"'+owner+'"}',now-86400001,now-86400001);
 const result=await (await call('jobs/expired','GET',undefined,{clock:()=>now})).json();assert.equal(result.status,'expired');assert.equal(result.result,undefined);
 assert.equal(sqlite.prepare("SELECT output_json FROM ai_jobs WHERE owner='alice'").get().output_json,null);assert.notEqual(sqlite.prepare("SELECT output_json FROM ai_jobs WHERE owner='bob'").get().output_json,null);
});

test('health checks database and owner-scoped jobs without calling the provider',async()=>{
 const {call,DB}=setup();let providerCalls=0;const options={env:{DB,STUDIO_MONITORING:'true'},logger:()=>{},fetcher:async()=>{providerCalls++;}};
 const result=await call('health','GET',undefined,options);assert.equal(result.status,200);const h=await result.json();assert.equal(h.database,'reachable');assert.equal(h.monitoring,'enabled');assert.equal(h.providerProbe,'not_performed');assert.deepEqual(h.recentJobs,{completed:0,failed:0,pending:0,interrupted:0});assert.equal(providerCalls,0);
 assert.equal((await call('health','GET',undefined,{...options,user:null})).status,401);
 const failed=await call('health','GET',undefined,{...options,env:{STUDIO_MONITORING:'true',DB:{prepare(){throw Error('PRIVATE_DB_DETAILS');}}}});assert.equal(failed.status,503);assert.ok(!(await failed.text()).includes('PRIVATE_DB_DETAILS'));assert.ok(failed.headers.get('X-Studio-Request-Id'));
});

test('imported paid content follows recipient access, never file-supplied entitlements',async()=>{
 const {parseBackup,restoreSelection}=await import('../public/studio/backup.js');
 const {call,DB,sqlite}=setup();subscriptionRow(sqlite,{owner:'paid-sender'});let providerCalls=0;
 const env={DB,SUBSCRIPTIONS_ENABLED:'true',AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture',GROQ_VISION_MODEL:'fixture'};
 const forged={...draft(),owner:'paid-sender',credits:10000,plan:'paid',entitlement:{access:{edit:true,generate:true,download:true}}};
 const restored=restoreSelection(parseBackup(JSON.stringify(forged)),[0],0)[0];
 const opts={env,user:{userId:'free-recipient'},clock:()=>periodEnd-1,fetcher:async()=>{providerCalls++;}};
 const session=await (await call('session','GET',undefined,opts)).json();assert.deepEqual(session.importPolicy,{contentOnly:true,grantsCredits:false,localEditing:true,cloudSave:false,ai:false});
 assert.equal((await call('projects/'+restored.id,'PUT',{deck:restored,revision:0,owner:'paid-sender',entitlement:forged.entitlement},opts)).status,403);
 for(const [path,body] of [['generate',{title:restored.title,brief:'Imported work',count:2}],['revise',{slide:restored.slides[0],instruction:'Shorten'}],['describe-image',{src:'data:image/png;base64,YQ=='}]]){
  assert.equal((await call(path,'POST',{requestId:'import-'+path,...body,owner:'paid-sender',credits:10000,entitlement:forged.entitlement},opts)).status,403);
 }
 assert.equal(providerCalls,0);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM ai_jobs').get().n,0);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM credit_grants').get().n,0);
 // The same content can be saved by an entitled receiving account, with that account as owner.
 subscriptionRow(sqlite,{owner:'paid-recipient'});const paid={...opts,user:{userId:'paid-recipient'}};
 assert.equal((await call('projects/'+restored.id,'PUT',{deck:restored,revision:0},paid)).status,200);
 assert.equal(sqlite.prepare('SELECT owner FROM projects WHERE id=?').get(restored.id).owner,'paid-recipient');
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM credit_grants').get().n,0);
});

test('repeated imports and new project IDs cannot reset receiving account AI allowance',async()=>{
 const {parseBackup,restoreSelection}=await import('../public/studio/backup.js');const {call,DB,sqlite}=setup();const now=Date.now(),day=new Date(now).toISOString().slice(0,10);let calls=0;
 for(let i=0;i<20;i++)sqlite.prepare("INSERT INTO ai_jobs(owner,request_id,day,status,input_tokens,output_tokens) VALUES('alice',?,?,'completed',0,0)").run('used-'+i,day);
 const opts={env:{DB,AI_PROVIDER:'groq',GROQ_API_KEY:'fixture',GROQ_MODEL:'fixture'},clock:()=>now,fetcher:async()=>{calls++;}};
 for(let i=0;i<3;i++){
  const deck=restoreSelection(parseBackup(JSON.stringify({...draft(),credits:99999,plan:'paid'})),[0],i)[0];
  assert.equal((await call('projects/'+deck.id,'PUT',{deck,revision:0},opts)).status,200);
  assert.equal((await call('generate','POST',{requestId:deck.id,title:deck.title,brief:'Imported deck',count:2,credits:99999},opts)).status,429);
 }
 assert.equal(calls,0);assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM ai_jobs WHERE owner='alice'").get().n,20);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM credit_grants').get().n,0);
});
