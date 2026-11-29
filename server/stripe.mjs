// Test-only hosted checkout. No webhook or entitlement grant occurs here.
export class StripeError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new StripeError(status,message);};
export function stripeReady(env){return env.STRIPE_TEST_ENABLED==='true'&&typeof env.STRIPE_SECRET_KEY==='string'&&env.STRIPE_SECRET_KEY.startsWith('sk_test_')&&/^price_[A-Za-z0-9]+$/.test(env.STRIPE_PRICE_ID||'')&&/^bpc_[A-Za-z0-9]+$/.test(env.STRIPE_PORTAL_CONFIG_ID||'');}
function config(env){
 if(!stripeReady(env))fail(503,'Stripe test billing is not connected. No payment was started.');
 let origin;try{origin=new URL(env.STUDIO_ORIGIN);}catch{fail(503,'The billing return address needs configuration.');}
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)fail(503,'The billing return address needs configuration.');
 return origin.origin;
}
function safeURL(value,host){let url;try{url=new URL(value);}catch{fail(502,'Stripe returned an invalid destination.');}if(url.protocol!=='https:'||url.hostname!==host||url.port||url.username||url.password)fail(502,'Stripe returned an invalid destination.');return url.href;}
async function stripe(env,path,{method='GET',body,key,fetcher}){
 let response;try{response=await fetcher('https://api.stripe.com/v1/'+path,{method,headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:new URLSearchParams(body).toString()}:{}),signal:AbortSignal.timeout(20000)});}catch{fail(502,'Stripe did not respond. Retry this action; do not start a separate checkout.');}
 if(!response.ok)fail(response.status===429?429:502,'Stripe could not complete this test action. Retry later.');
 let result;try{result=await response.json();}catch{fail(502,'Stripe returned an unreadable response.');}
 if(result.livemode===true)fail(502,'Live billing is not permitted in this release.');return result;
}
const read=(db,owner)=>db.prepare('SELECT * FROM stripe_customers WHERE owner=?').bind(owner).first();
const ageOK=(start,now)=>Number.isFinite(start)&&now>=start&&now-start<23*60*60*1000;
export async function stripeAction(action,{env,user,fetcher=fetch,clock=Date.now}){
 const origin=config(env),db=env.DB;if(!db)fail(503,'Billing storage is unavailable.');
 const request=(path,opts={})=>stripe(env,path,{...opts,fetcher});
 let row=await read(db,user.userId);
 if(action==='portal'){
  if(!row?.customer_id)fail(409,'Start a test checkout before opening subscription settings.');
  const portalConfig=await request('billing_portal/configurations/'+env.STRIPE_PORTAL_CONFIG_ID);
  if(portalConfig.livemode!==false||portalConfig.active!==true||portalConfig.features?.subscription_cancel?.enabled!==true||portalConfig.features.subscription_cancel.mode!=='at_period_end'||portalConfig.features?.subscription_update?.enabled===true)fail(503,'Configure the test portal for cancellation at the end of the paid period, with plan switching disabled.');
  const session=await request('billing_portal/sessions',{method:'POST',body:{customer:row.customer_id,configuration:env.STRIPE_PORTAL_CONFIG_ID,return_url:origin+'/studio/index.html?billing=returned'}});
  if(session.livemode!==false||session.customer!==row.customer_id)fail(502,'Stripe returned an unexpected portal session.');
  return {url:safeURL(session.url,'billing.stripe.com'),mode:'test'};
 }
 if(action!=='checkout')fail(404,'Billing action not found.');
 const price=await request('prices/'+env.STRIPE_PRICE_ID);
 if(price.id!==env.STRIPE_PRICE_ID||price.livemode!==false||price.active!==true||price.currency!=='gbp'||price.type!=='recurring'||price.recurring?.interval!=='month'||price.recurring.interval_count!==1||price.recurring.usage_type!=='licensed'||!Number.isSafeInteger(price.unit_amount)||price.unit_amount<=0)fail(503,'Configure an active test price for a fixed monthly GBP subscription.');
 if(!row){const at=clock();await db.prepare('INSERT INTO stripe_customers (owner,customer_token,checkout_token,price_id,created_at,checkout_started_at) VALUES (?,?,?,?,?,?) ON CONFLICT(owner) DO NOTHING').bind(user.userId,crypto.randomUUID(),crypto.randomUUID(),env.STRIPE_PRICE_ID,at,at).run();row=await read(db,user.userId);}
 if(row.price_id!==env.STRIPE_PRICE_ID)fail(409,'The test plan changed. Reconcile the existing checkout before starting another.');
 if(!row.customer_id){
  if(!ageOK(row.created_at,clock()))fail(409,'An older customer setup needs reconciliation before retrying.');
  const customer=await request('customers',{method:'POST',key:'studio-customer-'+row.customer_token,body:{'metadata[studio_reference]':row.customer_token}});
  if(customer.livemode!==false||!/^cus_[A-Za-z0-9]+$/.test(customer.id))fail(502,'Stripe returned an unexpected customer.');
  await db.prepare('UPDATE stripe_customers SET customer_id=? WHERE owner=? AND customer_id IS NULL AND customer_token=?').bind(customer.id,user.userId,row.customer_token).run();row=await read(db,user.userId);
 }
 // Any extant subscription blocks a second one; canceled/expired require an
 // explicit recovery path in a future release, rather than silently resubscribing.
 const subscriptions=await request('subscriptions?'+new URLSearchParams({customer:row.customer_id,status:'all',limit:'1'}));
 if(!Array.isArray(subscriptions.data)||subscriptions.has_more===undefined)fail(502,'Stripe returned an invalid subscription list.');
 if(subscriptions.data.length||subscriptions.has_more)fail(409,'A subscription already exists. Use test subscription settings or reconcile the account.');
 if(row.checkout_session){
  const existing=await request('checkout/sessions/'+row.checkout_session);
  if(existing.livemode!==false||existing.customer!==row.customer_id)fail(502,'Stripe returned an unexpected checkout.');
  if(existing.status==='open')return {url:safeURL(existing.url,'checkout.stripe.com'),mode:'test'};
  if(existing.status!=='expired')fail(409,'Checkout has completed or needs reconciliation. Returning here does not grant paid access.');
  await db.prepare('UPDATE stripe_customers SET checkout_session=NULL,checkout_token=?,checkout_started_at=? WHERE owner=? AND checkout_token=? AND checkout_session=?').bind(crypto.randomUUID(),clock(),user.userId,row.checkout_token,row.checkout_session).run();row=await read(db,user.userId);
 }
 if(!ageOK(row.checkout_started_at,clock()))fail(409,'An older checkout attempt needs reconciliation before retrying.');
 const session=await request('checkout/sessions',{method:'POST',key:'studio-checkout-'+row.checkout_token,body:{mode:'subscription',customer:row.customer_id,'line_items[0][price]':row.price_id,'line_items[0][quantity]':'1',success_url:origin+'/studio/index.html?billing=returned',cancel_url:origin+'/studio/index.html?billing=cancelled'}});
 if(session.livemode!==false||session.customer!==row.customer_id||!/^cs_test_[A-Za-z0-9]+$/.test(session.id)||session.status!=='open')fail(502,'Stripe returned an unexpected checkout session.');
 const url=safeURL(session.url,'checkout.stripe.com');
 await db.prepare('UPDATE stripe_customers SET checkout_session=? WHERE owner=? AND checkout_token=? AND checkout_session IS NULL').bind(session.id,user.userId,row.checkout_token).run();
 return {url,mode:'test'};
}
