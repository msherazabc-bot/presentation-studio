// Deliberate allowlist: never send images, private notes, or embedded metadata.
export const REVISION_FIELDS = ['title','body','eyebrow','layout'];
export function revisionInput(slide){return Object.fromEntries(['id','locked',...REVISION_FIELDS].map(key=>[key,slide[key]]));}
export function revisionChanges(base,proposal){return REVISION_FIELDS.filter(key=>base[key]!==proposal[key]);}
const visibleText = slide => [slide.title,slide.body,slide.eyebrow].join('\n');
export function protectedPhrases(value,slide){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>20||value.some(v=>typeof v!=='string'||!v.trim()||v.length>200))throw new Error('Use up to 20 protected phrases, each 1–200 characters.');
 const phrases=[...new Set(value.map(v=>v.trim()))];
 if(phrases.some(phrase=>!visibleText(slide).includes(phrase)))throw new Error('Protected phrases must appear exactly in this slide’s visible text.');
 return phrases;
}
export function preservesPhrases(proposal,phrases){return phrases.every(phrase=>visibleText(proposal).includes(phrase));}
export function changedNumbers(base,proposal){
 const numbers=s=>[...new Set(visibleText(s).match(/\d+(?:[.,]\d+)*(?:%|\b)/g)||[])];
 const before=numbers(base),after=numbers(proposal);
 return {removed:before.filter(n=>!after.includes(n)),added:after.filter(n=>!before.includes(n))};
}
