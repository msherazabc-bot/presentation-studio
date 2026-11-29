import {ApiError, callAI} from '../server/api.mjs';
export const PRESETS = {
 openai:{protocol:'responses',baseUrl:'https://api.openai.com/v1'},
 groq:{protocol:'chat',baseUrl:'https://api.groq.com/openai/v1'},
 anthropic:{protocol:'anthropic',baseUrl:'https://api.anthropic.com/v1'},
};
export function cleanSettings(raw={}) {
 if(!raw || typeof raw!=='object')throw new ApiError(400,'Check AI settings.');
 const provider=String(raw.provider||'openai');
 if(!Object.hasOwn(PRESETS,provider)&&provider!=='custom')throw new ApiError(400,'Choose a supported provider.');
 const preset=PRESETS[provider], protocol=preset?.protocol||raw.protocol||'chat';
 if(!['responses','chat','anthropic'].includes(protocol))throw new ApiError(400,'Choose a supported API format.');
 let url;try{url=new URL(preset?.baseUrl||raw.baseUrl);}catch{throw new ApiError(400,'Enter the provider HTTPS base URL.');}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port&&url.port!=='443')throw new ApiError(400,'Use an HTTPS base URL without credentials, query parameters or a custom port.');
 const model=String(raw.model||'').trim(),key=String(raw.key||'').trim();
 if(model.length>160||/[\r\n\0]/.test(model)||key.length>4096||/[\r\n\0]/.test(key))throw new ApiError(400,'Check model and key values.');
 const format=raw.format||'schema';
 if(!['schema','json','prompt'].includes(format))throw new ApiError(400,'Choose a JSON output mode.');
 return {provider,protocol,baseUrl:url.href.replace(/\/$/,''),model,key,format};
}
export const ready = c => !!(c?.key&&c?.model);
export function publicSettings(c){return {provider:c.provider,protocol:c.protocol,baseUrl:c.baseUrl,model:c.model,configured:ready(c)};}
function fail(status,message){throw new ApiError(status,message);}
async function limitedJSON(response){
 if(Number(response.headers.get('content-length'))>2_000_000)fail(502,'Provider response was too large.');
 const reader=response.body.getReader();let size=0,parts=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2_000_000){await reader.cancel();fail(502,'Provider response was too large.');}parts.push(value);}
 try{return JSON.parse(Buffer.concat(parts).toString());}catch{fail(502,'Provider returned unreadable JSON.');}
}
// Adapt to the existing shared prompt, schema and output validator. Keys never enter browser code.
export async function desktopAI(settings,kind,input,fetcher=fetch){
 const c=cleanSettings(settings);if(!ready(c))fail(503,'Open AI settings and enter your own provider key and model.');
 const adapter=async (_url,options)=>{
  const source=JSON.parse(options.body),schema=source.text.format.schema;
  let path,body,headers={'Content-Type':'application/json'};
  if(c.protocol==='responses'){
   path='/responses';body={...source,model:c.model};headers.Authorization='Bearer '+c.key;
  }else if(c.protocol==='anthropic'){
   path='/messages';headers['x-api-key']=c.key;headers['anthropic-version']='2023-06-01';
   body={model:c.model,max_tokens:6000,system:source.instructions,messages:[{role:'user',content:source.input}],tools:[{name:'presentation_result',description:'Return the requested presentation JSON.',input_schema:schema}],tool_choice:{type:'tool',name:'presentation_result'}};
  }else{
   path='/chat/completions';headers.Authorization='Bearer '+c.key;
   body={model:c.model,max_tokens:6000,messages:[{role:'system',content:source.instructions+' Return JSON matching this schema: '+JSON.stringify(schema)},{role:'user',content:source.input}]};
   if(c.format==='schema')body.response_format={type:'json_schema',json_schema:{name:source.text.format.name,strict:true,schema}};
   if(c.format==='json')body.response_format={type:'json_object'};
  }
  let response;
  try{response=await fetcher(c.baseUrl+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(60000)});}catch{fail(503,'Could not reach the selected provider. Check the endpoint and connection; your slides are unchanged.');}
  if(!response.ok){
   if(response.status===401||response.status===403)fail(503,'Provider rejected access. Check your API key and model permissions in AI settings.');
   if(response.status===429)fail(429,'Your provider quota or rate limit was reached. Review your provider account before retrying.');
   if(response.status===400||response.status===404||response.status===422)fail(502,'Provider rejected the model, endpoint or output format. Check AI settings; compatible providers may need JSON mode instead of strict schema.');
   fail(502,'Provider could not complete the request. Your slides are unchanged.');
  }
  const data=await limitedJSON(response);
  if(c.protocol==='responses')return Response.json(data);
  let text;
  if(c.protocol==='anthropic'){
   const result=data.content?.filter(x=>x.type==='tool_use'&&x.name==='presentation_result');
   if(data.stop_reason!=='tool_use'||result?.length!==1)fail(502,'Provider did not complete the requested structured result.');
   text=JSON.stringify(result[0].input);
  }else{
   const choice=data.choices?.[0];if(choice?.finish_reason!=='stop'||choice.message?.refusal)fail(502,'Provider stopped or refused the request. Try a narrower brief.');
   text=choice.message?.content;if(typeof text!=='string')fail(502,'Provider returned no text result.');
   text=text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/,'$1');
  }
  return Response.json({status:'completed',output:[{content:[{type:'output_text',text}]}],usage:{}});
 };
 return callAI({AI_PROVIDER:'openai',OPENAI_API_KEY:c.key,OPENAI_MODEL:c.model},kind,input,adapter);
}
