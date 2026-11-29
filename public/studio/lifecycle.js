import {evaluateRetention,cancellationNotices,checkDeletionCandidate,RETENTION_POLICY,DAY_MS} from './retention.js';
const $=id=>document.getElementById(id);
const date=value=>new Date(value).toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' UTC';
const names={active:['Active','Your workspace is open.'],cancelled_paid:['Renewal cancelled','Your paid time is yours.'],download_only:['Download-only window','Take your work with you.'],deletion_pending:['Deletion pending','The download window has ended.'],review_required:['Review required','Check the billing status first.'],deleted:['Content deleted','A fresh start is possible.']};
function render(){
 const selected=$('paid-through').value;if(!selected)return;
 const end=Date.parse(selected+'T12:00:00Z');if(!Number.isFinite(end))return;
 const days=Number($('day').value),now=end+days*DAY_MS,scenario=$('scenario').value;
 const s={ownerId:'demo-account',subscriptionId:'demo-subscription',revision:1,paidThrough:new Date(end).toISOString(),cancelAtPeriodEnd:scenario!=='active'};
 const oldJob={ownerId:s.ownerId,subscriptionId:s.subscriptionId,revision:1,policy:RETENTION_POLICY,deletionAt:new Date(end+30*DAY_MS).toISOString()};
 if(scenario==='reactivated'){s.cancelAtPeriodEnd=false;s.revision=2;s.paidThrough=new Date(end+60*DAY_MS).toISOString();}
 if(scenario==='hold')s.billingHold=true;
 const result=evaluateRetention(s,now),[label,headline]=names[result.state];
 $('day-label').textContent=days<0?`${-days} days before period end`:days===0?'At the exact period end':`${days} days after period end`;
 $('clock').textContent='SIMULATED TIME / '+date(now);$('state').textContent=label;$('headline').textContent=headline;$('reason').textContent=result.reason;
 $('rights').replaceChildren(...[['Edit',result.access.edit],['Generate',result.access.generate],['Download',result.access.download]].map(([name,allowed])=>{const box=document.createElement('div');box.className='right';const strong=document.createElement('strong');strong.textContent=name;box.append(strong,document.createTextNode(allowed?'Available':'Unavailable'));return box;}));
 $('deadline').textContent=result.deletionAt?date(result.deletionAt):'No cancellation deletion scheduled';
 const notices=cancellationNotices(s);$('notices').replaceChildren(...notices.map(n=>{const li=document.createElement('li');li.textContent=n.kind.replaceAll('_',' ')+' — '+date(n.sendAt);return li;}));
 if(!notices.length){const li=document.createElement('li');li.textContent='No cancellation reminders for this scenario.';$('notices').append(li);}
 const decision=checkDeletionCandidate(s,oldJob,now);$('guard').textContent='Queued-job check: '+decision.reason;
}
for(const id of ['scenario','paid-through','day'])$(id).addEventListener('input',render);render();
