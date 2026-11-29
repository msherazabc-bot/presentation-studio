import {clone,validateDeck} from './core.js';
import {cleanBrand} from './branding.js';

// Only descriptions and opaque IDs leave the browser; never image bytes or URLs.
export function assetCatalog(assets=[]){
 if(!Array.isArray(assets)||assets.length>8)throw new Error('Choose up to eight supporting images.');
 const ids=new Set();
 return assets.map(a=>{
  if(!a||typeof a.id!=='string'||!/^asset-[0-7]$/.test(a.id)||ids.has(a.id)||typeof a.description!=='string'||!a.description.trim()||a.description.length>300)throw new Error('Give every supporting image a description (up to 300 characters).');
  ids.add(a.id);return {id:a.id,description:a.description.trim()};
 });
}
export const designChoices={editorial:'classic',midnight:'bold',signal:'minimal'};
export function designDirection(deck,theme){
 const copy=clone(deck);copy.theme=theme;
 copy.brand={...copy.brand,composition:designChoices[theme]||'classic'};
 return copy;
}
export function attachDesignAssets(deck,assignments,assets,brand){
 const copy=clone(deck),catalog=assetCatalog(assets);
 if(!Array.isArray(assignments)||assignments.length!==copy.slides.length)throw new Error('The image plan does not match the draft.');
 // User colours/logo/name take precedence; AI chooses composition only.
 copy.brand={...copy.brand,...cleanBrand(brand),composition:deck.brand?.composition||'classic'};
 assignments.forEach((id,i)=>{
  if(id===null)return;
  const index=catalog.findIndex(a=>a.id===id);
  if(index<0)throw new Error('The draft selected an unavailable image.');
  copy.slides[i].images=[{src:assets[index].src,alt:catalog[index].description}];
  copy.slides[i].image=null;
 });
 return validateDeck(copy);
}
