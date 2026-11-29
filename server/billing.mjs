// Internal persistence boundary only. No public route imports this module.
// A future adapter must verify the webhook, resolve ownership server-side, read
// the current local revision BEFORE fetching fresh provider evidence, then call.
import {evaluateRetention} from '../public/studio/retention.js';
const identifier=value=>typeof value==='string'&&value.length>0&&value.length<=200;
export async function applyVerifiedBillingSnapshot(db,input,now=Date.now()){
 const {provider,eventId,ownerId,subscriptionId,expectedRevision,paidThrough,cancelAtPeriodEnd,billingHold}=input||{};
 if(![provider,eventId,ownerId,subscriptionId].every(identifier)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=Number.MAX_SAFE_INTEGER||typeof cancelAtPeriodEnd!=='boolean'||typeof billingHold!=='boolean'||!Number.isFinite(now))throw new TypeError('Invalid billing reconciliation input.');
 const next={ownerId,subscriptionId,revision:expectedRevision+1,paidThrough,cancelAtPeriodEnd,billingHold,contentDeleted:false};
 // Validate strict timestamp through the same policy used by authorization.
 if(evaluateRetention(next,now).reason==='Subscription evidence is incomplete.')throw new TypeError('Invalid billing period.');
 const eventKey=JSON.stringify([provider,eventId]),updatedAt=new Date(now).toISOString();
 const absent='NOT EXISTS (SELECT 1 FROM billing_receipts WHERE event_key=?)';
 let mutation;
 if(expectedRevision===0){
  mutation=db.prepare(`INSERT INTO subscription_accounts (owner,subscription_id,revision,paid_through,cancel_at_period_end,billing_hold,content_deleted,deletion_claim,last_billing_event,updated_at) SELECT ?,?,1,?,?,?,0,NULL,?,? WHERE ${absent} ON CONFLICT(owner) DO NOTHING`).bind(ownerId,subscriptionId,paidThrough,+cancelAtPeriodEnd,+billingHold,eventKey,updatedAt,eventKey);
 }else{
  mutation=db.prepare(`UPDATE subscription_accounts SET revision=revision+1,paid_through=?,cancel_at_period_end=?,billing_hold=?,last_billing_event=?,updated_at=? WHERE owner=? AND subscription_id=? AND revision=? AND content_deleted=0 AND deletion_claim IS NULL AND julianday(paid_through)<=julianday(?) AND ${absent}`).bind(paidThrough,+cancelAtPeriodEnd,+billingHold,eventKey,updatedAt,ownerId,subscriptionId,expectedRevision,paidThrough,eventKey);
 }
 // D1 batch is transactional. Receipt insertion failure rolls back the update.
 // Zero changed rows is an ordinary conflict, never recorded as applied.
 const results=await db.batch([
  mutation,
  db.prepare(`INSERT INTO billing_receipts (event_key,owner,subscription_id,revision,applied_at) SELECT ?,owner,subscription_id,revision,? FROM subscription_accounts WHERE owner=? AND subscription_id=? AND last_billing_event=? AND revision=? AND ${absent}`).bind(eventKey,updatedAt,ownerId,subscriptionId,eventKey,next.revision,eventKey),
  db.prepare('SELECT owner,subscription_id,revision FROM billing_receipts WHERE event_key=?').bind(eventKey)
 ]);
 const receipt=results[2].results?.[0];
 if(receipt&&(receipt.owner!==ownerId||receipt.subscription_id!==subscriptionId))return {status:'conflict',reason:'Event identity belongs to a different account or subscription.'};
 if(receipt)return {status:results[0].meta.changes===1?'applied':'duplicate',revision:receipt.revision};
 return {status:'conflict',reason:'Read the account again and fetch fresh provider evidence. Check subscription identity, paid-period regression, and deletion state.'};
}
