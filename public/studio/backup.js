import {packMedia} from './media-pack.js';
import {validateDeck,uid} from './core.js';
export const BACKUP_FORMAT='presentation-studio-workspace';
export const MAX_BACKUP_BYTES=50_000_000;
export const MAX_BROWSER_PROJECTS=60;
const bytes=value=>new TextEncoder().encode(value).length;
export function makeBackup(projects,source='browser',exportedAt=new Date().toISOString()){
 if(!Array.isArray(projects)||projects.length<1||projects.length>MAX_BROWSER_PROJECTS)throw new Error('A backup must contain between 1 and 60 projects.');
 return {format:BACKUP_FORMAT,version:1,exportedAt,source:source==='cloud'?'cloud':'browser',projects:projects.map(validateDeck)};
}
export function serializeBackup(backup){const text=JSON.stringify({...backup,projects:backup.projects.map(packMedia)});if(bytes(text)>MAX_BACKUP_BYTES)throw new Error('This backup exceeds 50 MB. Download individual project files instead.');return text;}
export function parseBackup(text){
 if(typeof text!=='string'||bytes(text)>MAX_BACKUP_BYTES)throw new Error('Choose a backup smaller than 50 MB.');
 let raw;try{raw=JSON.parse(text);}catch{throw new Error('This file is not valid JSON.');}
 if(raw?.format===BACKUP_FORMAT){if(raw.version!==1)throw new Error('This workspace backup version is not supported.');return makeBackup(raw.projects,raw.source,typeof raw.exportedAt==='string'?raw.exportedAt:'');}
 // Existing single-project files remain supported.
 return makeBackup([validateDeck(raw)],'browser','');
}
export function restoreSelection(backup,indices,existingCount){
 if(!Array.isArray(indices)||!indices.length)throw new Error('Choose at least one project to restore.');
 if(!Number.isInteger(existingCount)||existingCount<0)throw new Error('Invalid workspace capacity.');
 const unique=[...new Set(indices)];
 if(existingCount+unique.length>MAX_BROWSER_PROJECTS)throw new Error(`There is room for ${Math.max(0,MAX_BROWSER_PROJECTS-existingCount)} more browser projects. Choose fewer projects or remove a browser copy first.`);
 if(unique.some(i=>!Number.isInteger(i)||i<0||i>=backup.projects.length))throw new Error('The selected project is not in this backup.');
 // Validate all selected records before returning any changes; cloud authority is not portable.
 return unique.map(i=>{const project=validateDeck(backup.projects[i]);project.id=uid();return project;});
}
export async function collectCloudBackup(api,{signal,onProgress=()=>{}}={}){
 const check=()=>{if(signal?.aborted)throw new DOMException('Backup cancelled.','AbortError');};check();
 const {projects:rows}=await api('projects','GET',undefined,{signal});
 if(!Array.isArray(rows)||rows.length>50)throw new Error('The cloud project list could not be validated.');
 if(!rows.length)throw new Error('There are no cloud projects to back up yet.');
 if(rows.some(r=>!r||typeof r.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(r.id)||!Number.isSafeInteger(r.revision))||new Set(rows.map(r=>r.id)).size!==rows.length)throw new Error('The cloud project list could not be validated.');
 const projects=[];onProgress(0,rows.length);
 // Bounded parallel reads. Any missing, stale or invalid record fails the entire export.
 for(let start=0;start<rows.length;start+=4){
  check();const batch=await Promise.all(rows.slice(start,start+4).map(async row=>{
   const result=await api('projects/'+encodeURIComponent(row.id),'GET',undefined,{signal});check();
   if(result.revision!==row.revision||result.deck?.id!==row.id)throw new Error('A cloud project changed while preparing the backup. Start again to include the current version.');
   return validateDeck(result.deck);
  }));projects.push(...batch);onProgress(projects.length,rows.length);
 }
 check();
 // Re-list to detect changes, deletions and newly added projects during collection.
 const latest=await api('projects','GET',undefined,{signal});check();
 const versionMap=new Map(rows.map(r=>[r.id,r.revision]));
 if(!Array.isArray(latest.projects)||latest.projects.length!==rows.length||new Set(latest.projects.map(r=>r.id)).size!==rows.length||latest.projects.some(r=>versionMap.get(r.id)!==r.revision))throw new Error('Your cloud workspace changed while preparing the backup. Start again.');
 const backup=makeBackup(projects,'cloud');serializeBackup(backup);return backup;
}
