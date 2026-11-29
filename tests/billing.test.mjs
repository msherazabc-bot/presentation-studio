import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {applyVerifiedBillingSnapshot as apply} from '../server/billing.mjs';
import {evaluateRetention,checkDeletionCandidate,RETENTION_POLICY} from '../public/studio/retention.js';
const now=Date.parse('2026-11-02T00:00:00Z');
const evidence=(extra={})=>({provider:'fixture',eventId:'event-1',ownerId:'alice',subscriptionId:'sub-1',expectedRevision:0,paidThrough:'2026-11-01T00:00:00Z',cancelAtPeriodEnd:true,billingHold:false,...extra});
function setup(){
 const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 const db={prepare(text){return {bind(...values){return {text,values};}};},async batch(statements){sql.exec('BEGIN');try{const out=statements.map(({text,values})=>{const s=sql.prepare(text);if(text.startsWith('SELECT'))return {results:s.all(...values),meta:{changes:0}};return {results:[],meta:{changes:Number(s.run(...values).changes)}};});sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const row=()=>sql.prepare('SELECT * FROM subscription_accounts WHERE owner=?').get('alice');return {sql,db,row};
}
test('billing snapshot and minimal receipt commit once; historical replay does not change access',async()=>{
 const {db,row,sql}=setup();assert.deepEqual(await apply(db,evidence(),now),{status:'applied',revision:1});
 assert.deepEqual(await apply(db,evidence(),now),{status:'duplicate',revision:1});
 await apply(db,evidence({eventId:'renew',expectedRevision:1,paidThrough:'2026-12-01T00:00:00Z',cancelAtPeriodEnd:false}),now);
 assert.equal((await apply(db,evidence(),now)).status,'duplicate');assert.equal(row().revision,2);assert.equal(row().cancel_at_period_end,0);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM billing_receipts').get().n,2);
});
test('stale revisions cannot overwrite newer billing evidence and remain retryable',async()=>{
 const {db,row,sql}=setup();await apply(db,evidence(),now);
 const stale=evidence({eventId:'late',expectedRevision:0});assert.equal((await apply(db,stale,now)).status,'conflict');assert.equal(row().revision,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM billing_receipts').get().n,1);
 assert.equal((await apply(db,{...stale,expectedRevision:1},now)).status,'applied');
});
test('reactivation invalidates previous deletion candidate and cancellation notices by revision',async()=>{
 const {db,row}=setup();await apply(db,evidence(),now);
 const before={...evidence(),revision:1};const job={policy:RETENTION_POLICY,ownerId:'alice',subscriptionId:'sub-1',revision:1,deletionAt:evaluateRetention(before,now).deletionAt};
 await apply(db,evidence({eventId:'reactivate',expectedRevision:1,cancelAtPeriodEnd:false,paidThrough:'2026-12-10T00:00:00Z'}),now);
 const after={...before,revision:row().revision,cancelAtPeriodEnd:false,paidThrough:row().paid_through};assert.equal(checkDeletionCandidate(after,job,Date.parse('2026-12-02T00:00:00Z')).eligible,false);
});
test('purge claims and already deleted accounts cannot be resurrected by billing',async()=>{
 for(const assignment of ["deletion_claim='claim-1'",'content_deleted=1']){const {db,sql,row}=setup();await apply(db,evidence(),now);sql.exec('UPDATE subscription_accounts SET '+assignment);assert.equal((await apply(db,evidence({eventId:'renew',expectedRevision:1,cancelAtPeriodEnd:false}),now)).status,'conflict');assert.equal(row().revision,1);}
});
test('wrong subscription, paid-period regression, and event reuse across owners are refused',async()=>{
 const {db,row,sql}=setup();await apply(db,evidence(),now);
 for(const extra of [{subscriptionId:'other'},{paidThrough:'2026-10-01T00:00:00Z'}])assert.equal((await apply(db,evidence({eventId:'bad',expectedRevision:1,...extra}),now)).status,'conflict');
 assert.equal((await apply(db,evidence({ownerId:'bob'}),now)).status,'conflict');assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM subscription_accounts WHERE owner='bob'").get().n,0);assert.equal(row().revision,1);
});
test('billing hold preserves downloads and never becomes cancellation-driven deletion',async()=>{
 const {db,row}=setup();await apply(db,evidence({billingHold:true}),now);const access=evaluateRetention({...evidence(),revision:row().revision,billingHold:true},now);assert.equal(access.state,'review_required');assert.equal(access.access.download,true);assert.equal(access.deletionAt,null);
});
test('receipt write failure rolls back the account mutation and can be retried',async()=>{
 const {db,sql,row}=setup();sql.exec("CREATE TRIGGER receipt_failure BEFORE INSERT ON billing_receipts BEGIN SELECT RAISE(ABORT,'fixture failure'); END");await assert.rejects(apply(db,evidence(),now),/fixture failure/);assert.equal(row(),undefined);sql.exec('DROP TRIGGER receipt_failure');assert.equal((await apply(db,evidence(),now)).status,'applied');
});
test('invalid normalized evidence never reaches storage',async()=>{
 const db={batch(){throw Error('unexpected storage access');}};
 for(const extra of [{paidThrough:'2026-02-30T00:00:00Z'},{billingHold:'false'},{expectedRevision:-1},{expectedRevision:Number.MAX_SAFE_INTEGER},{ownerId:''}])await assert.rejects(apply(db,evidence(extra),now),TypeError);
});
