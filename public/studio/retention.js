// Pure business policy. No network, storage mutation, payment, or deletion occurs here.
export const RETENTION_POLICY='cancellation-v1';
export const DAY_MS=86_400_000;
export const GRACE_DAYS=30;
function timestamp(value){
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))return NaN;
 const n=Date.parse(value);if(!Number.isFinite(n))return NaN;
 return new Date(n).toISOString().replace('.000Z','Z')===value.replace('.000Z','Z')?n:NaN;
}
function valid(s){return !!s&&typeof s.ownerId==='string'&&!!s.ownerId&&typeof s.subscriptionId==='string'&&!!s.subscriptionId&&Number.isSafeInteger(s.revision)&&s.revision>0&&typeof s.cancelAtPeriodEnd==='boolean'&&Number.isFinite(timestamp(s.paidThrough));}
const access=(edit,download)=>({edit,generate:edit,download});
export function evaluateRetention(s,now){
 if(!Number.isFinite(now))throw new TypeError('Pass the authoritative current time in milliseconds.');
 if(!valid(s))return {state:'review_required',access:access(false,false),deletionAt:null,reason:'Subscription evidence is incomplete.'};
 if(s.contentDeleted===true)return {state:'deleted',access:access(false,false),deletionAt:null,reason:'Previously deleted content cannot be restored by a subscription change.'};
 if(s.billingHold===true)return {state:'review_required',access:access(false,true),deletionAt:null,reason:'Billing needs review. No automatic deletion is eligible.'};
 const end=timestamp(s.paidThrough),deletionAt=new Date(end+GRACE_DAYS*DAY_MS).toISOString();
 if(now<end)return {state:s.cancelAtPeriodEnd?'cancelled_paid':'active',access:access(true,true),deletionAt:s.cancelAtPeriodEnd?deletionAt:null,reason:s.cancelAtPeriodEnd?'Renewal is off. Paid access continues until the period ends.':'Paid access is active.'};
 if(!s.cancelAtPeriodEnd)return {state:'review_required',access:access(false,true),deletionAt:null,reason:'Confirm renewal or payment status. A missed payment is not a cancellation.'};
 if(now<end+GRACE_DAYS*DAY_MS)return {state:'download_only',access:access(false,true),deletionAt,reason:'Download existing work before the deletion date.'};
 return {state:'deletion_pending',access:access(false,false),deletionAt,reason:'The grace window ended. A worker must recheck current entitlement before deletion.'};
}
export function cancellationNotices(s){
 if(!valid(s)||!s.cancelAtPeriodEnd||s.billingHold||s.contentDeleted)return [];
 const end=timestamp(s.paidThrough),deletion=end+GRACE_DAYS*DAY_MS;
 return [['grace_started',end],['seven_days_remaining',deletion-7*DAY_MS],['one_day_remaining',deletion-DAY_MS]].map(([kind,at])=>({kind,sendAt:new Date(at).toISOString(),key:JSON.stringify([RETENTION_POLICY,s.ownerId,s.subscriptionId,s.revision,kind])}));
}
// Candidate validation only. The caller MUST use an atomic revision claim/write fence
// against freshly read authoritative records before deleting any data.
export function checkDeletionCandidate(s,job,now){
 const outcome=evaluateRetention(s,now);
 if(outcome.state!=='deletion_pending')return {eligible:false,reason:outcome.reason};
 if(!job||job.policy!==RETENTION_POLICY||job.ownerId!==s.ownerId||job.subscriptionId!==s.subscriptionId||job.revision!==s.revision||job.deletionAt!==outcome.deletionAt)return {eligible:false,reason:'The queued job does not match the current account, revision, and policy.'};
 return {eligible:true,reason:'Eligible for an atomic deletion claim; this result alone does not authorize a purge.'};
}
