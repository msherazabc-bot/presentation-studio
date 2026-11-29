export async function api(path,method='GET',body,{signal}={}){
 let response;
 try{response=await fetch('/api/studio/'+path,{method,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(75000)]):AbortSignal.timeout(75000),credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});}
 catch(error){if(signal?.aborted)throw error;throw new Error('The cloud service could not be reached. Your browser copy is available. Reconnect, then check the saved version before retrying.');}
 let data;try{data=await response.json();}catch(error){if(signal?.aborted)throw error;throw new Error('The cloud service could not be reached. Your browser copy is available.');}
 if(!response.ok){const ref=response.headers.get('X-Studio-Request-Id');const error=new Error((data.error||'The cloud action failed.')+(/^[a-f0-9-]{36}$/.test(ref||'')?' Reference: '+ref:''));error.status=response.status;throw error;}
 return data;
}
// A proposal can modify only these fields and only the exact slide it was based on.
export function applyProposal(deck,base,proposal){
 const target=deck.slides.find(s=>s.id===base.id);
 if(!target||target.locked||JSON.stringify(target)!==JSON.stringify(base))throw new Error('This slide changed while AI was working. Request a fresh revision.');
 for(const key of ['title','body','eyebrow','layout'])target[key]=proposal[key];
 return target;
}
