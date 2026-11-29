// Free AI is an operator-approved pilot, never a signup reward. Only the
// platform's authenticated, site-scoped user ID can match this server secret.
export const FREE_AI_DAILY_POOL=100;
export function approvedSeeds(env){
 let ids;try{ids=JSON.parse(env.FREE_AI_APPROVED_USERS||'[]');}catch{return [];}
 if(!Array.isArray(ids)||ids.length>100||ids.some(id=>typeof id!=='string'||!id.trim()||id.length>200))return [];
 return [...new Set(ids)];
}
export const isAIAdmin=(env,owner)=>typeof env.STUDIO_ADMIN_USER_ID==='string'&&!!owner&&env.STUDIO_ADMIN_USER_ID===owner;
export async function freeAIApproved(env,owner){
 const row=env.DB?await env.DB.prepare('SELECT approved FROM free_ai_approvals WHERE owner=?').bind(owner).first():null;
 return row?row.approved===1:approvedSeeds(env).includes(owner);
}
export async function aiUsage(db,owner,now,entitlement){
 const day=new Date(now).toISOString().slice(0,10);
 const row=await db.prepare('SELECT COUNT(*) AS pool,COALESCE(SUM(CASE WHEN owner=? THEN 1 ELSE 0 END),0) AS used FROM ai_jobs WHERE day=?').bind(owner,day).first();
 const remaining=Math.max(0,20-row.used),sharedRemaining=entitlement.mode==='beta'?Math.max(0,FREE_AI_DAILY_POOL-row.pool):null;
 return {used:row.used,limit:20,remaining,available:entitlement.access.generate?Math.min(remaining,sharedRemaining??remaining):0,sharedRemaining,resetAt:new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString()};
}
// Count reservations, including pending/failed work, inside the INSERT itself.
// The shared ceiling limits beta spend even across multiple approved accounts.
export function freeAIFence(entitlement,day,owner){
 return entitlement.mode==='beta'?{sql:' AND (SELECT COUNT(*) FROM ai_jobs WHERE day=?)<? AND COALESCE((SELECT approved FROM free_ai_approvals WHERE owner=?),1)=1',values:[day,FREE_AI_DAILY_POOL,owner]}:{sql:'',values:[]};
}
