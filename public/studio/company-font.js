export const MAX_FONT_BYTES=500000;
export function cleanCompanyFont(raw){
 if(!raw)return undefined;
 if(typeof raw.family!=='string'||!raw.family.trim()||raw.family.length>80||!/^[a-zA-Z0-9 _-]+$/.test(raw.family))throw Error('Use a font family name with letters, numbers, spaces or hyphens.');
 if(typeof raw.src!=='string'||raw.src.length>670000||!/^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.src))throw Error('Choose a WOFF2, WOFF, TTF or OTF font up to 500 KB.');
 const [header,data]=raw.src.split(','),bytes=atob(data);if(bytes.length>MAX_FONT_BYTES||bytes.length<12)throw Error('Invalid or oversized font file.');
 const format=header.match(/font\/(\w+)/)[1],magic={woff2:'wOF2',woff:'wOFF',otf:'OTTO',ttf:'\x00\x01\x00\x00'}[format];if(bytes.slice(0,4)!==magic)throw Error('Font format does not match its file type.');
 return {family:raw.family.trim(),src:raw.src};
}
export function companyFontFamily(raw){const font=cleanCompanyFont(raw);if(!font)return '';let hash=2166136261;for(let i=0;i<font.src.length;i++)hash=Math.imul(hash^font.src.charCodeAt(i),16777619);return 'StudioFont_'+(hash>>>0).toString(16);}
export function companyFontCSS(raw){const font=cleanCompanyFont(raw);return font?`@font-face{font-family:"${companyFontFamily(font)}";src:url("${font.src}");font-style:normal;font-weight:normal;font-display:block;}`:'';}
