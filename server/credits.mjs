// Internal, inactive foundation. No public route calls these functions.
// Trusted callers must authenticate owners, verify billing grants, authorize AI
// access and resolve/version quotes server-side before using this ledger.
const id=value=>typeof value==='string'&&value.length>0&&value.length<=200;
const amount=value=>Number.isSafeInteger(value)&&value>0&&value<=1_000_000;
const time=value=>Number.isSafeInteger(value)&&value>=0&&value<=8_640_000_000_000_000;
const requireValid=condition=>{if(!condition)throw new TypeError('Invalid credit ledger input.');};
const operations=new Set(['generate','revise','redesign','illustration']);

// grantId must identify the paid billing period or purchase, not each delivery
// of a webhook. Replaying a grant cannot extend its expiry or mint more credits.
export async function grantCredits(db,input,now=Date.now()){
 const {grantId,owner,credits,startsAt,expiresAt}=input||{};
 requireValid(id(grantId)&&id(owner)&&amount(credits)&&time(startsAt)&&time(expiresAt)&&startsAt<expiresAt&&time(now));
 const results=await db.batch([
  db.prepare('INSERT INTO credit_grants (grant_id,owner,credits,starts_at,expires_at,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(grant_id) DO NOTHING').bind(grantId,owner,credits,startsAt,expiresAt,now),
  db.prepare('SELECT owner,credits,starts_at,expires_at FROM credit_grants WHERE grant_id=?').bind(grantId)
 ]);
 const row=results[1].results?.[0];
 if(!row||row.owner!==owner||row.credits!==credits||row.starts_at!==startsAt||row.expires_at!==expiresAt)return {status:'conflict'};
 return {status:results[0].meta.changes===1?'granted':'duplicate'};
}

// An atomic INSERT ... SELECT checks balance and the owner's active reservation
// together. No read-then-debit race, and no reset of mutable monthly counters.
// Start a provider request ONLY when execute is true. Duplicate IDs never retry it.
export async function reserveCredits(db,input,now=Date.now()){
 const {owner,requestId,grantId,operation,quoteVersion,credits}=input||{};
 requireValid([owner,requestId,grantId,quoteVersion].every(id)&&operations.has(operation)&&amount(credits)&&time(now));
 const results=await db.batch([
  db.prepare(`INSERT INTO credit_reservations (owner,request_id,grant_id,operation,quote_version,credits,status,created_at)
   SELECT ?,?,?,?,?,?,'reserved',? FROM credit_grants g
   WHERE g.grant_id=? AND g.owner=? AND g.starts_at<=? AND g.expires_at>?
   AND g.credits-COALESCE((SELECT SUM(r.credits) FROM credit_reservations r WHERE r.grant_id=g.grant_id AND r.status IN ('reserved','completed')),0)>=?
   AND NOT EXISTS (SELECT 1 FROM credit_reservations r WHERE r.owner=? AND r.status='reserved')
   ON CONFLICT(owner,request_id) DO NOTHING`).bind(owner,requestId,grantId,operation,quoteVersion,credits,now,grantId,owner,now,now,credits,owner),
  db.prepare('SELECT grant_id,operation,quote_version,credits,status FROM credit_reservations WHERE owner=? AND request_id=?').bind(owner,requestId)
 ]);
 const row=results[1].results?.[0];
 if(!row)return {status:'denied',execute:false};
 if(row.grant_id!==grantId||row.operation!==operation||row.quote_version!==quoteVersion||row.credits!==credits)return {status:'conflict',execute:false};
 if(results[0].meta.changes===1)return {status:'reserved',execute:true};
 return {status:'duplicate',execute:false,jobStatus:row.status};
}

// Call completed only after validating/persisting the deliverable. Call released
// only after a definitive failure with no successful deliverable. Network ambiguity
// is NOT a definitive failure; retain the reservation for reconciliation.
export async function settleCredits(db,{owner,requestId,outcome}={},now=Date.now()){
 requireValid(id(owner)&&id(requestId)&&['completed','released'].includes(outcome)&&time(now));
 const results=await db.batch([
  db.prepare("UPDATE credit_reservations SET status=?,settled_at=? WHERE owner=? AND request_id=? AND status='reserved' AND created_at<=?").bind(outcome,now,owner,requestId,now),
  db.prepare('SELECT status FROM credit_reservations WHERE owner=? AND request_id=?').bind(owner,requestId)
 ]);
 const row=results[1].results?.[0];
 if(!row)return {status:'missing'};
 if(results[0].meta.changes===1)return {status:'settled',outcome};
 return {status:row.status===outcome?'duplicate':'conflict',outcome:row.status};
}

// Expired reservations still settle against their original grant. Releasing one
// cannot add funds to a new subscription period or make expired credits spendable.
export async function creditBalance(db,{owner,grantId}={},now=Date.now()){
 requireValid(id(owner)&&id(grantId)&&time(now));
 const results=await db.batch([db.prepare(`SELECT g.credits,g.starts_at,g.expires_at,
 COALESCE(SUM(CASE WHEN r.status='reserved' THEN r.credits ELSE 0 END),0) AS reserved,
 COALESCE(SUM(CASE WHEN r.status='completed' THEN r.credits ELSE 0 END),0) AS spent
 FROM credit_grants g LEFT JOIN credit_reservations r ON r.grant_id=g.grant_id
 WHERE g.owner=? AND g.grant_id=? GROUP BY g.grant_id`).bind(owner,grantId)]);
 const row=results[0].results?.[0];if(!row)return null;
 return {granted:row.credits,reserved:row.reserved,spent:row.spent,available:row.starts_at<=now&&now<row.expires_at?Math.max(0,row.credits-row.reserved-row.spent):0,startsAt:row.starts_at,expiresAt:row.expires_at};
}
