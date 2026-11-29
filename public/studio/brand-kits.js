import {cleanBrand} from './branding.js';
import {THEMES,uid} from './core.js';
export function validateKits(raw){
 if(!raw||raw.format!=='studio-brand-kits'||raw.version!==1||!Array.isArray(raw.kits)||raw.kits.length>20)throw Error('Choose a Studio brand-kit backup with up to 20 kits.');
 const ids=new Set();return {format:raw.format,version:1,kits:raw.kits.map(k=>{
  if(!k||typeof k.name!=='string'||!k.name.trim()||k.name.length>80)throw Error('Name each brand kit (up to 80 characters).');
  const id=typeof k.id==='string'&&k.id.length<=100&&!ids.has(k.id)?k.id:uid();ids.add(id);
  return {id,name:k.name.trim(),theme:THEMES.some(t=>t.id===k.theme)?k.theme:'editorial',brand:cleanBrand(k.brand)||{}};
 })};
}
export function addKit(library,name,deck){
 return validateKits({...library,kits:[...library.kits,{id:uid(),name,theme:deck.theme,brand:deck.brand||{}}]});
}
