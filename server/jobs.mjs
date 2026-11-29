export const RESULT_TTL=24*60*60*1000;
export async function requestHash(operation,prompt){
 const bytes=new TextEncoder().encode(JSON.stringify({operation,prompt}));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export function jobView(row,now){
 let status=row.status;
 if(row.created_at<now-RESULT_TTL)status='expired';
 else if(status==='pending'&&row.updated_at<now-120000)status='interrupted';
 return {requestId:row.request_id,operation:row.operation,status,createdAt:row.created_at,updatedAt:row.updated_at,...(status==='completed'&&row.output_json?{result:JSON.parse(row.output_json)}:{})};
}
