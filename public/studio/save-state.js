import {validateDeck} from './core.js';
// Compare editable content, independent of browser-copy IDs and save timestamps.
export async function deckFingerprint(raw){
 const {title,theme,audience,mode,slides,brand,sourceText}=validateDeck(raw);
 const bytes=new TextEncoder().encode(JSON.stringify({title,theme,audience,mode,slides,brand,sourceText}));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export function accountSaveStatus(link,fingerprint,remoteRevision){
 if(!link)return 'This browser project has not been saved to this account.';
 if(remoteRevision===undefined)return 'Account copy unavailable. Refresh the list before saving.';
 if(remoteRevision!==link.revision)return 'The account copy has changed. Open its latest copy before saving to avoid a conflict.';
 if(!link.savedFingerprint)return 'Linked to account revision '+link.revision+'. Save to confirm the latest browser version.';
 if(link.savedFingerprint!==fingerprint)return 'Browser changes are not saved to your account yet.';
 return 'Matches your saved account copy (revision '+link.revision+').';
}
