// Local recovery retains image attachments without putting them in the provider request.
const DB='studio-ai-recovery';
async function database(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore('requests',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Local AI recovery storage is unavailable.'));});}
async function transact(mode,fn){const db=await database();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('requests',mode),request=fn(tx.objectStore('requests'));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Recovery storage could not be written.'));});}finally{db.close();}}
export async function saveRecovery(record){await transact('readwrite',s=>s.put({...record,createdAt:Date.now()}));}
export async function recoveries(){const all=await transact('readonly',s=>s.getAll()),fresh=[];for(const row of all){if(row.createdAt<Date.now()-86400000)await removeRecovery(row.id);else fresh.push(row);}return fresh.sort((a,b)=>b.createdAt-a.createdAt);}
export async function removeRecovery(id){await transact('readwrite',s=>s.delete(id));}
