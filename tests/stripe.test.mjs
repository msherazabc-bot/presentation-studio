import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {stripeAction} from '../server/stripe.mjs';
import {handleAPI} from '../server/api.mjs';
const fixed=Date.parse('2026-10-23T12:00:00Z');
function setup(){
 const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 const DB={prepare(text){return {bind(...args){const stmt=sql.prepare(text);return {async first(){return stmt.get(...args)||null;},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}};}};}};
 const env={DB,STRIPE_TEST_ENABLED:'true',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_ID:'price_fixture',STRIPE_PORTAL_CONFIG_ID:'bpc_fixture',STUDIO_ORIGIN:'https://studio.test'};
 const calls=[];let subscriptions=[],sessionStatus='open',invalidPrice=false,failCheckout=false,badURL=false;
 const fetcher=async(url,options)=>{
  const path=new URL(url).pathname,body=new URLSearchParams(options.body);calls.push({path,body,headers:options.headers});
  if(path==='/v1/prices/price_fixture')return Response.json({id:'price_fixture',livemode:false,active:true,currency:invalidPrice?'usd':'gbp',type:'recurring',recurring:{interval:'month',interval_count:1,usage_type:'licensed'},unit_amount:1900});
  if(path==='/v1/customers')return Response.json({id:'cus_fixture',livemode:false});
  if(path==='/v1/subscriptions')return Response.json({data:subscriptions,has_more:false});
  if(path.startsWith('/v1/checkout/sessions')){if(failCheckout)throw Error('network fixture');return Response.json({id:'cs_test_fixture',livemode:false,customer:'cus_fixture',status:path.endsWith('/cs_test_fixture')?sessionStatus:'open',url:badURL?'https://evil.test/':'https://checkout.stripe.com/c/pay/fixture'});}
  if(path==='/v1/billing_portal/configurations/bpc_fixture')return Response.json({livemode:false,active:true,features:{subscription_cancel:{enabled:true,mode:'at_period_end'},subscription_update:{enabled:false}}});
  if(path==='/v1/billing_portal/sessions')return Response.json({livemode:false,customer:body.get('customer'),url:'https://billing.stripe.com/p/session/fixture'});
  throw Error('Unexpected provider route');
 };
 const opts={env,user:{userId:'alice'},fetcher,clock:()=>fixed};
 return {sql,env,opts,calls,set(values){if('subscriptions'in values)subscriptions=values.subscriptions;if('sessionStatus'in values)sessionStatus=values.sessionStatus;if('invalidPrice'in values)invalidPrice=values.invalidPrice;if('failCheckout'in values)failCheckout=values.failCheckout;if('badURL'in values)badURL=values.badURL;}};
}
test('Stripe stays disabled by default and rejects live credentials without provider requests',async()=>{
 const x=setup();for(const change of [{STRIPE_TEST_ENABLED:'false'},{STRIPE_SECRET_KEY:'sk_live_fixture'},{STRIPE_TEST_ENABLED:'TRUE'}])await assert.rejects(stripeAction('checkout',{...x.opts,env:{...x.env,...change}}),e=>e.status===503);assert.equal(x.calls.length,0);
});
test('checkout uses server plan and customer mapping; repeated clicks reuse the open session',async()=>{
 const x=setup();assert.equal((await stripeAction('checkout',x.opts)).mode,'test');await stripeAction('checkout',x.opts);
 const creates=x.calls.filter(c=>c.path==='/v1/checkout/sessions');assert.equal(creates.length,1);assert.equal(creates[0].body.get('line_items[0][price]'),'price_fixture');assert.equal(creates[0].body.get('customer'),'cus_fixture');assert.equal(creates[0].body.get('mode'),'subscription');assert.equal(creates[0].body.get('success_url'),'https://studio.test/studio/index.html?billing=returned');assert.equal(x.sql.prepare('SELECT COUNT(*) AS n FROM subscription_accounts').get().n,0);
});
test('uncertain checkout retries retain their durable idempotency key',async()=>{
 const x=setup();x.set({failCheckout:true});await assert.rejects(stripeAction('checkout',x.opts));x.set({failCheckout:false});await stripeAction('checkout',x.opts);const attempts=x.calls.filter(c=>c.path==='/v1/checkout/sessions');assert.equal(attempts.length,2);assert.equal(attempts[0].headers['Idempotency-Key'],attempts[1].headers['Idempotency-Key']);
});
test('old uncertain requests fail before the provider idempotency retention boundary',async()=>{
 const x=setup();x.set({failCheckout:true});await assert.rejects(stripeAction('checkout',x.opts));x.set({failCheckout:false});await assert.rejects(stripeAction('checkout',{...x.opts,clock:()=>fixed+24*60*60*1000}),e=>e.status===409);assert.equal(x.calls.filter(c=>c.path==='/v1/checkout/sessions').length,1);
});
test('expired checkout rotates its token while completed checkout never grants access',async()=>{
 const x=setup();await stripeAction('checkout',x.opts);x.set({sessionStatus:'expired'});await stripeAction('checkout',x.opts);const attempts=x.calls.filter(c=>c.path==='/v1/checkout/sessions');assert.notEqual(attempts[0].headers['Idempotency-Key'],attempts[1].headers['Idempotency-Key']);x.set({sessionStatus:'complete'});await assert.rejects(stripeAction('checkout',x.opts),e=>e.status===409);assert.equal(x.sql.prepare('SELECT COUNT(*) AS n FROM subscription_accounts').get().n,0);
});
test('existing subscriptions prevent a second checkout, including unpaid or canceled history',async()=>{
 const x=setup();x.set({subscriptions:[{id:'sub_existing',status:'past_due'}]});await assert.rejects(stripeAction('checkout',x.opts),e=>e.status===409);assert.equal(x.calls.filter(c=>c.path==='/v1/checkout/sessions').length,0);
});
test('non-GBP price and unsafe provider destinations are rejected',async()=>{
 const x=setup();x.set({invalidPrice:true});await assert.rejects(stripeAction('checkout',x.opts),e=>e.status===503);assert.equal(x.calls.length,1);x.set({invalidPrice:false,badURL:true});await assert.rejects(stripeAction('checkout',x.opts),e=>e.status===502);
});
test('portal uses only authenticated customer mapping and checks cancellation configuration',async()=>{
 const x=setup();await stripeAction('checkout',x.opts);assert.equal((await stripeAction('portal',x.opts)).url,'https://billing.stripe.com/p/session/fixture');await assert.rejects(stripeAction('portal',{...x.opts,user:{userId:'bob'}}),e=>e.status===409);assert.equal(x.calls.filter(c=>c.path==='/v1/billing_portal/sessions').length,1);
 const unsafe=async(url,options)=>url.includes('configurations')?Response.json({livemode:false,active:true,features:{subscription_cancel:{enabled:true,mode:'immediately'}}}):x.opts.fetcher(url,options);await assert.rejects(stripeAction('portal',{...x.opts,fetcher:unsafe}),e=>e.status===503);
});
test('billing endpoints enforce identity, origin, and ignore browser price/customer claims',async()=>{
 const x=setup();const req=(origin='https://studio.test')=>new Request('https://studio.test/api/studio/billing/checkout',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({customer:'cus_victim',price:'price_free',return_url:'https://evil.test'})});
 assert.equal((await handleAPI(req(),{...x.opts,user:null})).status,401);assert.equal((await handleAPI(req('https://evil.test'),x.opts)).status,403);assert.equal(x.calls.length,0);assert.equal((await handleAPI(req(),x.opts)).status,200);const created=x.calls.find(c=>c.path==='/v1/checkout/sessions');assert.equal(created.body.get('customer'),'cus_fixture');assert.equal(created.body.get('line_items[0][price]'),'price_fixture');
});
