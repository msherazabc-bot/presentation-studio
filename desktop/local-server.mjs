import http from 'node:http';
import {readFile,stat,realpath} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import {randomBytes,createHash} from 'node:crypto';
import {ApiError} from '../server/api.mjs';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {assetCatalog} from '../public/studio/ai-design.js';
import {protectedPhrases,preservesPhrases} from '../public/studio/revisions.js';
import {cleanSettings,publicSettings,ready,desktopAI} from './providers.mjs';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf'};
const fail=(s,m)=>{throw new ApiError(s,m);};
const text=(v,max,name)=>{if(typeof v!=='string'||!v.trim()||v.length>max)fail(400,'Check '+name+'.');return v.trim();};
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
export function createDesktopServer({root=resolve(fileURLToPath(new URL('../public',import.meta.url))),token=randomBytes(32).toString('hex'),fetcher=fetch,onSettings=()=>{},settings={}}={}){
 let config=cleanSettings(settings),running=0;const jobs=new Map(),controllers=new Set();
 const cookie=randomBytes(32).toString('hex');let origin;
 const send=(res,data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
 const expire=()=>{for(const [id,j] of jobs)if(Date.now()-j.createdAt>86400000)jobs.delete(id);};
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  try{
   if(req.headers.host!==new URL(origin).host)fail(403,'Forbidden host.');
   if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Open Studio from the Windows launcher.');
   if(!req.url.startsWith('/')||req.url.startsWith('//'))fail(400,'Invalid path.');
   const rawPath=decodeURIComponent(req.url.split('?')[0]);
   if(rawPath.includes('\\')||rawPath.includes(':')||rawPath.includes('\0')||rawPath.split('/').some(x=>x.startsWith('.')))fail(403,'Forbidden path.');
   const url=new URL(req.url,origin),path=url.pathname;
   if(path==='/desktop/open'&&req.method==='GET'){
    if(url.searchParams.get('token')!==token)fail(403,'Open Studio from the Windows launcher.');
    res.writeHead(302,{'Set-Cookie':`studio_desktop=${cookie}; HttpOnly; SameSite=Strict; Path=/`,'Location':'/studio/'});res.end();return;
   }
   if(path.startsWith('/api/')){
    if(!req.headers.cookie?.split(';').some(c=>c.trim()==='studio_desktop='+cookie))fail(401,'Open Studio from the Windows launcher to connect local AI.');
    if(req.method!=='GET'&&(req.headers.origin!==origin||req.headers['content-type']!=='application/json'))fail(403,'Start this action from Studio.');
    if(!path.startsWith('/api/studio/'))fail(404,'Not found.');
    const route=path.slice('/api/studio/'.length);expire();
    if(req.method==='GET'&&route==='session')return send(res,{desktop:true,user:{id:'desktop-local',name:'Windows local editor'},cloud:false,ai:ready(config),aiConfigured:ready(config),vision:false,provider:publicSettings(config),billing:{mode:'disabled'},entitlement:{mode:'desktop',state:'local',access:{edit:true,generate:ready(config),download:true},reason:'Your own provider account pays for AI usage. No Studio cloud account is connected.'},usage:null,importPolicy:{contentOnly:true,grantsCredits:false,localEditing:true,cloudSave:false,ai:ready(config)}});
    if(req.method==='GET'&&route==='projects')return send(res,{projects:[]});
    if(req.method==='GET'&&route==='jobs')return send(res,{jobs:[...jobs.values()].map(({result,hash,...j})=>j)});
    if(req.method==='GET'&&route.startsWith('jobs/')){const j=jobs.get(route.slice(5));if(!j)fail(404,'No result is available in this launcher session.');const {hash,...publicJob}=j;return send(res,publicJob);}
    if(req.method==='POST'&&route==='desktop/settings'){onSettings();return send(res,{opened:true});}
    if(req.method!=='POST'||!['generate','revise'].includes(route))fail(404,'This local app does not provide cloud accounts or billing.');
    if(!ready(config))fail(503,'Open AI settings in the Windows launcher.');
    let bytes=0,parts=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>1_000_000)fail(413,'Request too large.');parts.push(chunk);}
    let body;try{body=JSON.parse(Buffer.concat(parts).toString());}catch{fail(400,'Invalid JSON.');}
    if(!idOK(body.requestId))fail(400,'A request identifier is required.');
    let prompt;
    if(route==='generate'){
     const count=Number(body.count);if(!Number.isInteger(count)||count<2||count>20)fail(400,'Choose 2–20 slides.');
     prompt={task:'Create an outline',title:text(body.title,160,'title'),brief:text(body.brief,12000,'brief'),audience:typeof body.audience==='string'?body.audience.slice(0,300):'',slideCount:count};
     if(body.design===true){prompt.design=true;prompt.assets=assetCatalog(body.assets||[]);}
    }else{
     const slide=validateDeck(createDeck('Revision',[body.slide])).slides[0];if(slide.locked)fail(409,'Unlock the slide before revising.');
     if(body.keepLayout!==undefined&&typeof body.keepLayout!=='boolean')fail(400,'Invalid layout choice.');
     prompt={task:'Revise this slide',instruction:text(body.instruction,2000,'instruction'),keepLayout:body.keepLayout!==false,protectedPhrases:protectedPhrases(body.protectedPhrases,slide),slide:{title:slide.title,body:slide.body,eyebrow:slide.eyebrow,layout:slide.layout}};
    }
    const hash=createHash('sha256').update(JSON.stringify({route,prompt})).digest('hex'),previous=jobs.get(body.requestId);
    if(previous){if(previous.hash!==hash)fail(409,'Request identifier already belongs to other content.');if(previous.status==='completed')return send(res,previous.result);if(previous.status==='pending')return send(res,{jobStatus:'pending',requestId:body.requestId},202);fail(409,'This request failed. Start a new attempt explicitly.');}
    if(running>=2)fail(429,'Two AI requests are already running. Wait for them to finish.');
    if(jobs.size>=100)fail(429,'This launcher session reached its 100-request safety limit. Save work and restart to continue.');
    const job={requestId:body.requestId,operation:route,hash,status:'pending',createdAt:Date.now(),updatedAt:Date.now()};jobs.set(body.requestId,job);running++;
    try{
     const controller=new AbortController();controllers.add(controller);
     let ai;try{ai=await desktopAI({...config},route,prompt,(url,options)=>fetcher(url,{...options,signal:AbortSignal.any([options.signal,controller.signal])}));}finally{controllers.delete(controller);}
     if(route==='revise'){
      if(prompt.keepLayout)ai.result.layout=prompt.slide.layout;
      if(!preservesPhrases(ai.result,prompt.protectedPhrases))fail(502,'AI changed protected wording. The slide is unchanged.');
      job.result={proposal:ai.result,requestId:body.requestId};
     }else{
      const designed=prompt.design===true,result=designed?ai.result.slides:ai.result;
      const deck=createDeck(prompt.title,result.map(s=>({...makeSlide(s.title,s.body,s.layout),eyebrow:s.eyebrow,...(s.imagePlacement?{imagePlacement:s.imagePlacement}:{})})));
      deck.audience=prompt.audience;if(designed){deck.theme=ai.result.theme;deck.brand={composition:ai.result.composition};}
      job.result={deck:validateDeck(deck),...(designed?{assignments:ai.result.assignments}:{}),requestId:body.requestId};
     }
     job.status='completed';job.updatedAt=Date.now();return send(res,job.result);
    }catch(e){job.status='failed';job.updatedAt=Date.now();throw e;}finally{running--;}
   }
   if(!['GET','HEAD'].includes(req.method))fail(405,'Method not allowed.');
   let relative=path==='/'?'/studio/':path;if(relative.endsWith('/'))relative+='index.html';
   const file=resolve(root,'.'+relative);if(!file.startsWith(root+sep))fail(403,'Forbidden path.');
   let actual;try{actual=await realpath(file);}catch{fail(404,'Not found.');}
   if(!actual.startsWith(await realpath(root)+sep))fail(403,'Forbidden path.');
   const info=await stat(actual);if(!info.isFile())fail(404,'Not found.');
   let content=await readFile(actual);
   // Desktop-only bridge is served separately from the shared hosted editor.
   if(relative==='/studio/index.html')content=Buffer.from(content.toString().replace('</body>','<script type="module" src="/desktop-bridge.js"></script></body>'));
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':content.length});res.end(req.method==='HEAD'?undefined:content);
  }catch(e){if(!res.headersSent)send(res,{error:e instanceof ApiError?e.message:'The local action could not complete. Your slides are unchanged.'},e instanceof ApiError?e.status:400);else res.end();}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=40;
 return {server,setSettings(raw){config=cleanSettings(raw);},getSettings(){return publicSettings(config);},async start(port=5173){await new Promise((ok,no)=>{server.once('error',no);server.listen(port,'127.0.0.1',ok);});origin='http://127.0.0.1:'+server.address().port;return {origin,launchUrl:origin+'/desktop/open?token='+token};},async close(){for(const c of controllers)c.abort();server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
// Only the signed-in Windows process sends keys through this private stdin pipe.
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let app,testBusy=false;const input=createInterface({input:process.stdin});
 const notify=data=>process.stdout.write(JSON.stringify(data)+'\n');
 input.on('line',async line=>{
  try{const message=JSON.parse(line);
   if(message.action==='start'&&!app){app=createDesktopServer({settings:message.settings,onSettings:()=>notify({event:'settings'})});const info=await app.start();notify({event:'ready',...info});}
   else if(message.action==='configure'){app.setSettings(message.settings);notify({event:'configured'});}
   else if(message.action==='test'){
    if(testBusy)return;testBusy=true;
    try{await desktopAI(message.settings,'revise',{task:'Revise this slide',instruction:'Return the supplied slide unchanged.',keepLayout:true,protectedPhrases:[],slide:{title:'Connection check',body:'This is a synthetic connection test.',eyebrow:'',layout:'statement'}});notify({event:'test',ok:true,message:'Connected. The provider returned a valid slide.'});}
    catch(e){notify({event:'test',ok:false,message:e instanceof ApiError?e.message:'Connection test failed. Check your provider settings.'});}finally{testBusy=false;}
   }
  }catch{notify({event:'error',message:'Studio could not start or update settings. Check whether port 5173 is already in use.'});}
 });
 input.on('close',async()=>{if(app)await app.close();process.exit(0);});
}
