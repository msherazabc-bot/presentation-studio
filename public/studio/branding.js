import {cleanCompanyFont,companyFontFamily} from './company-font.js';
export const BRAND_FONTS=['Arial','Georgia','Verdana','Times New Roman'];
export const COMPOSITIONS=[{id:'classic',name:'Classic'},{id:'bold',name:'Bold panels'},{id:'minimal',name:'Minimal lines'}];
export const PLACEMENTS=[{id:'right',name:'Image right'},{id:'left',name:'Image left'},{id:'wide',name:'Wide image above text'}];
export function cleanBrand(raw){
 if(!raw||typeof raw!=='object')return undefined;
 const brand={};if(raw.fontAsset)brand.fontAsset=cleanCompanyFont(raw.fontAsset);if(BRAND_FONTS.includes(raw.font))brand.font=raw.font;
 if(typeof raw.name==='string')brand.name=raw.name.slice(0,80);
 for(const key of ['ink','paper','accent'])if(/^#[a-f0-9]{6}$/i.test(raw[key]||''))brand[key]=raw[key];
 if(COMPOSITIONS.some(c=>c.id===raw.composition))brand.composition=raw.composition;
 if(raw.logo){if(typeof raw.logo.src!=='string'||raw.logo.src.length>600000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.logo.src))throw new Error('Choose an embedded PNG, JPEG or WebP logo under 600 KB.');brand.logo={src:raw.logo.src,alt:typeof raw.logo.alt==='string'?raw.logo.alt.slice(0,160):'Brand logo'};}
 return brand;
}
export function cleanPlacement(raw){
 if(!raw||typeof raw!=='object')return undefined;
 return {position:PLACEMENTS.some(p=>p.id===raw.position)?raw.position:'right',fit:raw.fit==='contain'?'contain':'cover',x:Number.isFinite(raw.x)?Math.max(0,Math.min(100,raw.x)):50,y:Number.isFinite(raw.y)?Math.max(0,Math.min(100,raw.y)):50};
}
export function brandStyle(raw){
 const brand=cleanBrand(raw);if(!brand)return '';
 const values=[];if(brand.fontAsset)values.push('--brand-font:'+companyFontFamily(brand.fontAsset));else if(brand.font)values.push('--brand-font:'+brand.font);for(const key of ['ink','paper','accent'])if(brand[key])values.push('--'+key+':'+brand[key]);
 if(brand.ink)values.push('--muted:color-mix(in srgb,var(--ink) 72%,var(--paper))');
 if(brand.accent){const rgb=brand.accent.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;values.push('--contrast:'+(luminance>.179?'#000000':'#ffffff'));}
 if(brand.ink||brand.paper)values.push('--soft:color-mix(in srgb,var(--ink) 10%,var(--paper))');
 return values.join(';');
}
