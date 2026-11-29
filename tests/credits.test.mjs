import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {grantCredits,reserveCredits,settleCredits,creditBalance} from '../server/credits.mjs';
function setup(){
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const db={prepare(text){return {bind(...values){return {text,values};}};},async batch(statements){sql.exec('BEGIN');try{const out=statements.map(({text,values})=>{const s=sql.prepare(text);if(text.startsWith('SELECT'))return {results:s.all(...values),meta:{changes:0}};return {results:[],meta:{changes:Number(s.run(...values).changes)}};});sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};return {sql,db};
}
const grant=(extra={})=>({owner:'alice',grantId:'invoice-cycle-1',credits:10,startsAt:100,expiresAt:200,...extra});
const job=(extra={})=>({owner:'alice',requestId:'request-1',grantId:'invoice-cycle-1',operation:'generate',quoteVersion:'fixture-v1',credits:6,...extra});
const finish=(extra={})=>({owner:'alice',requestId:'request-1',outcome:'completed',...extra});
const balance=(db,t=150)=>creditBalance(db,{owner:'alice',grantId:'invoice-cycle-1'},t);

test('verified grant replay cannot mint credits, extend expiry or transfer ownership',async()=>{
 const {db}=setup();assert.equal((await grantCredits(db,grant(),150)).status,'granted');assert.equal((await grantCredits(db,grant(),151)).status,'duplicate');
 for(const patch of [{credits:20},{expiresAt:300},{owner:'bob'}])assert.equal((await grantCredits(db,grant(patch),150)).status,'conflict');assert.equal((await balance(db)).granted,10);
});
test('reservation and successful settlement debit once; repeat requests never execute',async()=>{
 const {db}=setup();await grantCredits(db,grant(),150);assert.deepEqual(await reserveCredits(db,job(),150),{status:'reserved',execute:true});assert.equal((await balance(db)).available,4);
 assert.equal((await reserveCredits(db,job(),150)).execute,false);assert.equal((await settleCredits(db,finish(),151)).status,'settled');assert.equal((await settleCredits(db,finish(),152)).status,'duplicate');assert.equal((await reserveCredits(db,job(),153)).execute,false);assert.equal((await balance(db)).spent,6);assert.equal((await balance(db)).reserved,0);
});
test('concurrent tabs cannot overspend or run two jobs for the same owner',async()=>{
 const {db}=setup();await grantCredits(db,grant(),150);const results=await Promise.all([reserveCredits(db,job(),150),reserveCredits(db,job({requestId:'two'}),150)]);assert.equal(results.filter(r=>r.execute).length,1);assert.equal((await balance(db)).reserved,6);
 await settleCredits(db,finish(),151);assert.equal((await reserveCredits(db,job({requestId:'two'}),152)).status,'denied');assert.equal((await reserveCredits(db,job({requestId:'three',credits:4}),152)).execute,true);
});
test('failed jobs release once; late success cannot charge released jobs',async()=>{
 const {db}=setup();await grantCredits(db,grant(),150);await reserveCredits(db,job(),150);assert.equal((await settleCredits(db,finish({outcome:'released'}),151)).status,'settled');assert.equal((await balance(db)).available,10);assert.equal((await settleCredits(db,finish({outcome:'released'}),152)).status,'duplicate');assert.equal((await settleCredits(db,finish(),153)).status,'conflict');assert.equal((await reserveCredits(db,job(),153)).execute,false);assert.equal((await reserveCredits(db,job({requestId:'new'}),153)).execute,true);
});
test('completed jobs cannot be released and owner identities cannot access another ledger',async()=>{
 const {db}=setup();await grantCredits(db,grant(),150);assert.equal(await creditBalance(db,{owner:'bob',grantId:'invoice-cycle-1'},150),null);assert.equal((await reserveCredits(db,job({owner:'bob'}),150)).status,'denied');await reserveCredits(db,job(),150);assert.equal((await settleCredits(db,finish({owner:'bob'}),151)).status,'missing');await settleCredits(db,finish(),151);assert.equal((await settleCredits(db,finish({outcome:'released'}),152)).status,'conflict');assert.equal((await balance(db)).available,4);
});
test('exact period boundaries apply and late release never refills the next period',async()=>{
 const {db}=setup();await grantCredits(db,grant(),90);assert.equal((await reserveCredits(db,job(),99)).status,'denied');assert.equal((await reserveCredits(db,job(),100)).execute,true);
 await grantCredits(db,grant({grantId:'invoice-cycle-2',startsAt:200,expiresAt:300}),200);assert.equal((await reserveCredits(db,job({grantId:'invoice-cycle-2',requestId:'next'}),200)).status,'denied');
 await settleCredits(db,finish({outcome:'released'}),201);assert.equal((await balance(db,201)).available,0);assert.equal((await reserveCredits(db,job({requestId:'old'}),201)).status,'denied');assert.equal((await reserveCredits(db,job({grantId:'invoice-cycle-2',requestId:'next'}),201)).execute,true);assert.equal((await creditBalance(db,{owner:'alice',grantId:'invoice-cycle-2'},201)).available,4);
});
test('reusing request IDs with a different quote or operation is a conflict',async()=>{
 const {db}=setup();await grantCredits(db,grant(),150);await reserveCredits(db,job(),150);for(const patch of [{credits:1},{operation:'revise'},{quoteVersion:'other'},{grantId:'other'}])assert.equal((await reserveCredits(db,job(patch),150)).status,'conflict');assert.equal((await balance(db)).reserved,6);
});
test('database failure rolls back reservation and never authorizes provider work',async()=>{
 const {db,sql}=setup();await grantCredits(db,grant(),150);const broken={...db,async batch(statements){return db.batch([...statements,{text:'INSERT INTO missing_table VALUES (?)',values:[1]}]);}};await assert.rejects(reserveCredits(broken,job(),150));assert.equal((await balance(db)).reserved,0);assert.equal((await reserveCredits(db,job(),150)).execute,true);
});
test('invalid pricing, identifiers and times fail before storage',async()=>{
 const db={batch(){throw Error('Unexpected storage access');}};
 for(const credits of [0,-1,1.5,NaN,Infinity,1_000_001,'10']){await assert.rejects(reserveCredits(db,job({credits}),150),TypeError);await assert.rejects(grantCredits(db,grant({credits}),150),TypeError);}
 for(const patch of [{owner:''},{requestId:''},{operation:'arbitrary-chat'},{quoteVersion:''}])await assert.rejects(reserveCredits(db,job(patch),150),TypeError);
 await assert.rejects(grantCredits(db,grant({expiresAt:100}),150),TypeError);await assert.rejects(settleCredits(db,finish({outcome:'refund-anything'}),150),TypeError);await assert.rejects(reserveCredits(db,job(),NaN),TypeError);
});
