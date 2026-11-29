import {cleanObjectAnimation} from './object-animation.js';
import {cleanRich} from './rich-text.js';
import {cleanSource,sourceFrame,updateSourceText} from './original-design.js';
import {cleanGroup} from './groups.js';
import {cleanLayer} from './layers.js';
import {cleanFrame,moveFrame} from './media-geometry.js';
import {cleanTextStyle} from './text-format.js';
export const MAX_TEXT_BOXES=20;
export const DEFAULT_TEXT_FRAME={x:12,y:35,w:40,h:20};
export function cleanTextBoxes(raw){
 if(raw===undefined)return undefined;
 if(!Array.isArray(raw)||raw.length>MAX_TEXT_BOXES)throw Error('A slide supports up to 20 extra text boxes.');
 const ids=new Set();
 return raw.map((box,i)=>{if(!box||typeof box!=='object'||typeof box.text!=='string'||box.text.length>6000)throw Error('Invalid text box. Use up to 6,000 characters.');
 let id=typeof box.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(box.id)?box.id:`box-${i}`;while(ids.has(id))id+='-copy';ids.add(id);
 return {id,text:box.text,...(cleanObjectAnimation(box.animation)?{animation:cleanObjectAnimation(box.animation)}:{}),...(cleanRich(box.rich,box.text)?{rich:cleanRich(box.rich,box.text)}:{}),...(box.source?{source:cleanSource(box.source)}:{}),...(cleanGroup(box.group)?{group:cleanGroup(box.group)}:{}),...(cleanLayer(box.layer)!==undefined?{layer:cleanLayer(box.layer)}:{}),frame:(box.source?sourceFrame(box.frame):cleanFrame(box.frame))||{...DEFAULT_TEXT_FRAME},...(cleanTextStyle(box.style)?{style:cleanTextStyle(box.style)}:{})};});
}
export function extraTextBox(slide,kind){const m=/^extra-(\d+)$/.exec(kind||'');return m?slide.textBoxes?.[Number(m[1])]:undefined;}
export function textBoxStyle(slide,kind){return extraTextBox(slide,kind)?.style||slide[kind+'Style'];}
export function setTextBoxValue(slide,kind,key,value){const box=extraTextBox(slide,kind);if(key==='text'){const rich=cleanRich(box?box.rich:slide[kind+'Rich'],value);if(rich){if(box)box.rich=rich;else slide[kind+'Rich']=rich;}if(box?.source)box.source=updateSourceText(box.source,value);else if(slide[kind+'Source'])slide[kind+'Source']=updateSourceText(slide[kind+'Source'],value);}if(box){if(value===undefined){if(key==='frame')box.frame={...DEFAULT_TEXT_FRAME};else delete box[key];}else box[key]=value;}else{const field=key==='text'?kind:kind+(key==='frame'?'Frame':key==='rich'?'Rich':'Style');if(value===undefined)delete slide[field];else slide[field]=value;}}
export function copyTextBox(box,id){const {group,...copy}=structuredClone(box);return {...copy,id,frame:moveFrame(box.frame,3,3)};}
