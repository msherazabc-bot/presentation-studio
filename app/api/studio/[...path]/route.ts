import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { handleAPI } from '../../../../server/api.mjs';
export const dynamic='force-dynamic';
async function handler(request:Request){return handleAPI(request,{user:await getChatGPTUser(),env});}
export {handler as GET,handler as POST,handler as PUT,handler as DELETE};
