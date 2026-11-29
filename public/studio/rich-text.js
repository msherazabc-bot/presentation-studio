import {cleanTextStyle} from './text-format.js';
const keys=['size','color','bold','italic','underline','highlight'];
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function cleanRich(raw,text){
 if(!raw||typeof raw.text!=='string'||raw.text.length>6000||!Array.isArray(raw.ranges)||raw.ranges.length>1000)return undefined;
 const ranges=raw.ranges.flatMap(r=>{if(!Number.isInteger(r.start)||!Number.isInteger(r.end))return [];const start=Math.max(0,r.start),end=Math.min(raw.text.length,r.end),s={...cleanTextStyle(r.style),...((r.style?.highlight==='none'||/^#[a-f0-9]{6}$/i.test(r.style?.highlight||''))?{highlight:r.style.highlight.toLowerCase()}:{})},style=Object.fromEntries(keys.filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));return end>start&&Object.keys(style).length?[{start,end,style}]:[];});
 const result={text:raw.text,ranges};return typeof text==='string'&&text!==raw.text?rebaseRich(result,text):result;
}
export function rebaseRich(raw,text){
 if(!raw)return undefined;const old=raw.text;let a=0,z=0;while(a<old.length&&a<text.length&&old[a]===text[a])a++;while(z<old.length-a&&z<text.length-a&&old[old.length-1-z]===text[text.length-1-z])z++;
 const b=old.length-z,delta=text.length-old.length,ranges=[];
 for(const r of raw.ranges){if(r.start<a)ranges.push({...r,end:Math.min(r.end,a)});if(r.end>b)ranges.push({...r,start:Math.max(r.start,b)+delta,end:r.end+delta});if(text.length-z>a&&r.start<=a&&r.end>=a)ranges.push({...r,start:a,end:text.length-z});}
 return {text,ranges:ranges.filter(r=>r.end>r.start)};
}
export function applyRich(raw,text,start,end,patch){
 const current=cleanRich(raw,text)||{text,ranges:[]},ranges=current.ranges.flatMap(r=>[...(r.start<start?[{...r,end:Math.min(r.end,start)}]:[]),...(r.end>end?[{...r,start:Math.max(r.start,end)}]:[])]);
 const cuts=[...new Set([start,end,...current.ranges.flatMap(r=>[r.start,r.end]).filter(n=>n>start&&n<end)])].sort((a,b)=>a-b);
 for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],style={};if(patch!==undefined){for(const r of current.ranges)if(r.start<=a&&r.end>=b)Object.assign(style,r.style);Object.assign(style,patch);}if(Object.keys(style).length)ranges.push({start:a,end:b,style});}
 return cleanRich({text,ranges},text);
}
export function richPieces(text,raw,offset=0){const rich=cleanRich(raw),end=offset+text.length,cuts=[...new Set([offset,end,...(rich?.ranges||[]).flatMap(r=>[r.start,r.end]).filter(n=>n>offset&&n<end)])].sort((a,b)=>a-b);return cuts.slice(0,-1).map((a,i)=>{const b=cuts[i+1],style={};for(const r of rich?.ranges||[])if(r.start<=a&&r.end>=b)Object.assign(style,r.style);return {text:text.slice(a-offset,b-offset),style};});}
export function renderRich(text,raw,offset=0){return richPieces(text,raw,offset).map(({text,style:s})=>{const css=[s.size?`font-size:${s.size/9.6}cqw`:'',s.color?`color:${s.color}`:'',s.highlight?`background-color:${s.highlight==='none'?'transparent':s.highlight};box-decoration-break:clone;-webkit-box-decoration-break:clone`:'',s.bold!==undefined?`font-weight:${s.bold?700:400}`:'',s.italic!==undefined?`font-style:${s.italic?'italic':'normal'}`:'',s.underline!==undefined?`text-decoration:${s.underline?'underline':'none'}`:''].filter(Boolean).join(';');return css?`<span class="rich-run" style="${css}">${esc(text).replace(/\n/g,'<br>')}</span>`:esc(text).replace(/\n/g,'<br>');}).join('');}
// A DOM-only reader shared by selection capture and typing. Ignore editor handles and bullet glyphs.
export function editableText(root){
 const block=n=>['LI','DIV','P'].includes(n?.nodeName?.toUpperCase());
 function read(n){if(n.nodeType===3)return n.textContent;if(n.nodeType!==1&&n.nodeType!==11)return '';if(n.matches?.('.text-move-handle,.text-resize-handle,.source-bullet'))return '';if(n.nodeName.toUpperCase()==='BR')return '\n';let out='';for(const c of n.childNodes){if(block(c)&&out&&!out.endsWith('\n'))out+='\n';out+=read(c);if(block(c)&&!out.endsWith('\n'))out+='\n';}if(block(n.lastChild)&&out.endsWith('\n'))out=out.slice(0,-1);return out;}
 return read(root);
}
