// Sizes use PowerPoint points on the standard 1280 × 720 slide.
export function cleanTextStyle(raw){
 if(!raw||typeof raw!=='object')return undefined;
 const style={};
 if(Number.isFinite(raw.size))style.size=Math.round(Math.max(8,Math.min(144,raw.size))*10)/10;
 if(typeof raw.color==='string'&&/^#[a-f0-9]{6}$/i.test(raw.color))style.color=raw.color.toLowerCase();
 for(const key of ['bold','italic','underline'])if(typeof raw[key]==='boolean')style[key]=raw[key];
 if(['left','center','right'].includes(raw.align))style.align=raw.align;
 if(['none','bullets','numbered'].includes(raw.list))style.list=raw.list;
 if(Number.isFinite(raw.lineSpacing))style.lineSpacing=Math.round(Math.max(.8,Math.min(3,raw.lineSpacing))*100)/100;
 return Object.keys(style).length?style:undefined;
}
export function textStyleCSS(raw){const style=cleanTextStyle(raw);return style?[style.size?`--box-font-size:${style.size/9.6}cqw`:'',style.color?`--box-text-color:${style.color}`:'',typeof style.bold==='boolean'?`--box-font-weight:${style.bold?700:400}`:'',typeof style.italic==='boolean'?`--box-font-style:${style.italic?'italic':'normal'}`:'',typeof style.underline==='boolean'?`--box-text-decoration:${style.underline?'underline':'none'}`:'',style.align?`--box-text-align:${style.align}`:'',style.lineSpacing?`--box-line-spacing:${style.lineSpacing}`:''].filter(Boolean).join(';'):'';}
export function listItems(text){return String(text??'').split(/\r?\n/).map(line=>line.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/,'')).filter(Boolean);}
