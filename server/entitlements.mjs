import {evaluateRetention,GRACE_DAYS} from '../public/studio/retention.js';
import {freeAIApproved} from './free-ai.mjs';
export class EntitlementError extends Error {constructor(status,message){super(message);this.status=status;}}
const denied=reason=>({state:'review_required',access:{edit:false,generate:false,download:false},deletionAt:null,reason});
export async function getEntitlement(env,owner,now){
 const flag=env.SUBSCRIPTIONS_ENABLED;
 if(flag===undefined||flag===''||flag==='false'){
  const approved=await freeAIApproved(env,owner);
  return {mode:'beta',state:'beta',access:{edit:true,generate:approved,download:true},deletionAt:null,reason:approved?'Private beta access. Free AI is approved for this account, subject to account and shared daily limits. Billing and automatic expiry are not active.':'Free AI requires approval from the pilot organiser. Creating another account does not unlock AI. You can still edit, import, export and save your presentations. Billing and automatic expiry are not active.',snapshot:null};
 }
 if(flag!=='true')throw new EntitlementError(503,'Subscription configuration needs review.');
 if(!env.DB)throw new EntitlementError(503,'Subscription access could not be verified.');
 const row=await env.DB.prepare('SELECT owner,subscription_id,revision,paid_through,cancel_at_period_end,billing_hold,content_deleted,deletion_claim FROM subscription_accounts WHERE owner=?').bind(owner).first();
 if(!row)return {mode:'enforced',...denied('No verified paid access is recorded for this account.'),snapshot:null};
 const snapshot={ownerId:row.owner,subscriptionId:row.subscription_id,revision:row.revision,paidThrough:row.paid_through,cancelAtPeriodEnd:row.cancel_at_period_end===1,billingHold:row.billing_hold===1,contentDeleted:row.content_deleted===1};
 if([row.cancel_at_period_end,row.billing_hold,row.content_deleted].some(v=>v!==0&&v!==1)||row.owner!==owner)return {mode:'enforced',...denied('Subscription evidence needs review.'),snapshot:null};
 if(row.deletion_claim)return {mode:'enforced',state:'deletion_in_progress',access:{edit:false,generate:false,download:false},deletionAt:null,reason:'Content deletion has been claimed. Contact support before reactivation.',snapshot};
 return {mode:'enforced',...evaluateRetention(snapshot,now),snapshot};
}
export function publicEntitlement(value){const {snapshot,...publicValue}=value;return publicValue;}
export function requireAccess(entitlement,operation){if(!entitlement.access[operation])throw new EntitlementError(403,entitlement.reason);}
// Applied inside the same SQL write/reservation statement. A stale snapshot,
// expired paid period, billing hold, or purge claim cannot slip through the earlier read.
export function writeFence(entitlement,owner,now){
 if(entitlement.mode==='beta')return {sql:'',values:[]};
 requireAccess(entitlement,'edit');
 if(!entitlement.snapshot)throw new EntitlementError(403,'Paid access could not be verified.');
 return {sql:' AND EXISTS (SELECT 1 FROM subscription_accounts AS entitlement WHERE entitlement.owner=? AND entitlement.revision=? AND entitlement.billing_hold=0 AND entitlement.content_deleted=0 AND entitlement.deletion_claim IS NULL AND julianday(entitlement.paid_through)>julianday(?))',values:[owner,entitlement.snapshot.revision,new Date(now).toISOString()]};
}

export function readFence(entitlement,owner,now){
 if(entitlement.mode==='beta')return {sql:'',values:[]};
 requireAccess(entitlement,'download');
 return {sql:' AND EXISTS (SELECT 1 FROM subscription_accounts AS entitlement WHERE entitlement.owner=? AND entitlement.revision=? AND entitlement.content_deleted=0 AND entitlement.deletion_claim IS NULL AND (entitlement.billing_hold=1 OR entitlement.cancel_at_period_end=0 OR julianday(entitlement.paid_through)+?>julianday(?)))',values:[owner,entitlement.snapshot.revision,GRACE_DAYS,new Date(now).toISOString()]};
}
