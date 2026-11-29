// Allowlisted telemetry only: never log URLs, bodies, identity, provider errors or secrets.
export const RELEASE='0.3.0';
export function routeCategory(path){
 const route=path.replace(/^\/api\/studio\/?/,'');
 if(/^(session|health|generate|revise|describe-image|projects|jobs)$/.test(route))return route;
 if(/^projects\/[^/]+$/.test(route))return 'projects/item';
 if(/^jobs\/[^/]+$/.test(route))return 'jobs/item';
 if(/^billing\/(checkout|portal)$/.test(route))return route;
 return 'unknown';
}
export async function observeRequest(request,run,{enabled=false,logger=console.warn,now=Date.now}={}){
 const requestId=crypto.randomUUID(),start=now();
 const response=await run();
 response.headers.set('X-Studio-Request-Id',requestId);
 const durationMs=Math.max(0,Math.round(now()-start));
 if(enabled&&(response.status>=400||durationMs>=5000)){
  const event={event:'studio_request',release:RELEASE,requestId,route:routeCategory(new URL(request.url).pathname),method:['GET','POST','PUT','DELETE'].includes(request.method)?request.method:'OTHER',status:response.status,durationMs};
  try{logger(JSON.stringify(event));}catch{} // Telemetry failure must not break a save.
 }
 return response;
}
