import {cleanTransition,cleanTransitionSpeed} from './transitions.js';
import {cleanBackgroundEffect} from './background-effects.js';
import {cleanFlipCards} from './flip-cards.js';
import {cleanObjectAnimation} from './object-animation.js';
import {cleanRich} from './rich-text.js';
import {cleanSource,cleanSourceDesign,sourceFrame} from './original-design.js';
import {cleanGroup} from './groups.js';
import {cleanLayer} from './layers.js';
import {cleanTextBoxes} from './text-boxes.js';
import {cleanTextStyle} from './text-format.js';
import {cleanFrame} from './media-geometry.js';
import {unpackMedia} from './media-pack.js';
import {cleanBrand,cleanPlacement} from './branding.js';
export const SCHEMA_VERSION = 2;
export const ANIMATIONS = [{id:'none',name:'None'},{id:'fade',name:'Fade'},{id:'rise',name:'Rise'},{id:'stagger',name:'Stagger'}];
export const MAX_SLIDE_IMAGES = 20;
export const slideImages = slide => slide.images ?? (slide.image ? [slide.image] : []);
export const THEMES = [
  {id:'editorial',name:'Field Notes',description:'Warm paper. Thoughtful type. Space to breathe.',tone:'Editorial',swatches:['#f1eee5','#2e4740','#c6b597']},
  {id:'midnight',name:'After Hours',description:'Deep charcoal with an electric point of view.',tone:'Expressive',swatches:['#17201f','#d5f970','#566d60']},
  {id:'signal',name:'Signal',description:'Confident blue. Clear lines. Nothing incidental.',tone:'Modern',swatches:['#f4f5fa','#2449d8','#ffb784']}
];
export const LAYOUTS = [
 {id:'original',name:'Original',description:'Keep imported positions and formatting'},
 {id:'gallery',name:'Gallery',description:'Pictures together, without cropping'}, {id:'cover',name:'Cover',description:'A strong opening'}, {id:'split',name:'Split',description:'An idea with room to breathe'},
 {id:'statement',name:'Statement',description:'One idea, beautifully clear'}, {id:'cards',name:'Cards',description:'Three related ideas'}, {id:'flipcards',name:'Flip cards',description:'Click cards to reveal more information'},
 {id:'comparison',name:'Comparison',description:'Two sides of a story'}, {id:'timeline',name:'Timeline',description:'A sequence of steps'},
 {id:'metrics',name:'Metrics',description:'Numbers with context'}, {id:'closing',name:'Closing',description:'Leave a lasting thought'}
];
export function uid(){return globalThis.crypto?.randomUUID?.()??'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
export const clone = value => JSON.parse(JSON.stringify(value));
export function makeSlide(title='A new idea',body='',layout='split'){return {id:uid(),title,body,eyebrow:'',notes:'',layout,locked:false,image:null};}
export function createDeck(title,slides,theme='editorial'){return {schemaVersion:slides.some(s=>s.images||s.layout==='gallery')?2:1,id:uid(),title:title||'Untitled presentation',theme,audience:'',mode:'speaking',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),slides:slides.length?slides:[makeSlide()]};}
export function sampleDeck(){
 const deck=createDeck('Northstar — room to grow',[
  makeSlide('Good work.\nRoom to grow.','A considered approach to building a workspace people want to return to.','cover'),
  makeSlide('A place for\nbetter possibilities.','The way we work has changed. Our spaces should change with it.\nNorthstar brings focused work, useful connections, and a little breathing room under one roof.','split'),
  makeSlide('Less friction.\nMore focus.','A great workspace makes the everyday feel effortless.','statement'),
  makeSlide('Three principles.\nOne clear direction.','Space to focus: Quiet corners and thoughtful details make deep work easier.\nPeople to meet: Shared spaces create room for useful, unforced connections.\nFreedom to choose: Flexible membership fits the way people actually work.','cards'),
  makeSlide('From a desk\nto a destination.','A place to sit: Fixed layouts, transactional visits, one-size-fits-all membership.\nA place to belong: Flexible spaces, familiar faces, and a rhythm that feels your own.','comparison'),
  makeSlide('Start small.\nLearn together.','Listen: Understand the routines, frustrations, and hopes of our first members.\nMake: Prototype the spaces and services that matter most.\nRefine: Observe real use and improve one detail at a time.','timeline'),
  makeSlide('Measure what\nreally matters.','01: Members who return\n02: Useful connections made\n03: Time spent doing good work','metrics'),
  makeSlide('Let’s make\nroom.','A better working day starts with a little more possibility.\nNorthstar / Brand & experience direction','closing')
 ]);
 deck.slides.forEach((s,i)=>s.eyebrow=i===0?'NORTHSTAR / A NEW WAY TO WORK':i===7?'THE NEXT CHAPTER':'NORTHSTAR / BRAND & EXPERIENCE');
 deck.slides[6].notes='These are measurement categories in a fictional example, not customer results.';
 deck.isSample=true;return deck;
}
// Deterministic outline assembly. This preserves supplied text; it is not an AI service.
export function outlineFromText(title,text,target=8){
 const clean=String(text).replace(/\r/g,'').trim();
 if(!clean) return [makeSlide(title||'Untitled presentation','Add your opening thought here.','cover'),makeSlide('Your first idea','Add your content here.','split')];
 let chunks=clean.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
 if(chunks.length===1&&clean.includes('\n')) chunks=clean.split('\n').map(x=>x.trim()).filter(Boolean);
 const count=Math.max(1,Math.min(19,Number(target)-1||7,chunks.length));
 const grouped=Array.from({length:count},()=>[]);
 chunks.forEach((chunk,i)=>grouped[Math.min(count-1,Math.floor(i*count/chunks.length))].push(chunk));
 const slides=[makeSlide(title||'Untitled presentation','', 'cover')];
 grouped.forEach((group,i)=>{
  let body=group.join('\n\n');let heading='Idea '+(i+1);
  const lines=body.split('\n');
  if(/^#{1,3}\s+/.test(lines[0])){heading=lines.shift().replace(/^#{1,3}\s+/,'');body=lines.join('\n');}
  else if(lines[0].length<85 && lines.length>1){heading=lines.shift().replace(/^[-•]\s*/,'');body=lines.join('\n');}
  slides.push(makeSlide(heading,body,body.split('\n').filter(Boolean).length===3?'cards':'split'));
 });return slides;
}
function limited(value,max,fallback=''){if(typeof value!=='string')return fallback;if(value.length>max)throw new Error('A project field exceeds the supported length ('+max+' characters). Shorten or split the content before importing.');return value;}
export function validateDeck(raw){
 raw=unpackMedia(raw);
 if(!raw||typeof raw!=='object'||![1,2].includes(raw.schemaVersion)||!Array.isArray(raw.slides)) throw new Error('Choose a Presentation Studio project file (version 1, 2 or 3).');
 if(!raw.slides.length||raw.slides.length>60)throw new Error('A project must contain between 1 and 60 slides.');
 const ids=new Set();
 const slides=raw.slides.map((s,i)=>{
  if(!s||typeof s!=='object')throw new Error('Slide '+(i+1)+' is not valid.');
  let id=limited(s.id,100)||uid();if(ids.has(id))id=uid();ids.add(id);
  let image=null;
  if(s.image&&typeof s.image==='object'){
   const src=limited(s.image.src,1800000);
   if(!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src))throw new Error('An image in this project is not a supported embedded PNG, JPEG, WebP, or GIF.');
   image={src,...(cleanObjectAnimation(s.image.animation)?{animation:cleanObjectAnimation(s.image.animation)}:{}),...(cleanSource(s.image.source)?{source:cleanSource(s.image.source)}:{}),...(cleanGroup(s.image.group)?{group:cleanGroup(s.image.group)}:{}),...(cleanLayer(s.image.layer)!==undefined?{layer:cleanLayer(s.image.layer)}:{}),...(cleanFrame(s.image.frame)?{frame:cleanFrame(s.image.frame)}:{}),alt:limited(s.image.alt,300,'Slide illustration')};
  }
  let images;
  if(s.images!==undefined){
   if(!Array.isArray(s.images)||s.images.length>MAX_SLIDE_IMAGES)throw new Error('A slide supports up to 20 images.');
   if(image)throw new Error('A slide cannot contain both legacy and gallery images.');
   images=s.images.map(item=>{if(!item||typeof item!=='object')throw new Error('Invalid gallery image.');const src=limited(item.src,1800000);if(!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src))throw new Error('Unsupported gallery image.');return {src,...(cleanObjectAnimation(item.animation)?{animation:cleanObjectAnimation(item.animation)}:{}),...(cleanSource(item.source)?{source:cleanSource(item.source)}:{}),...(cleanGroup(item.group)?{group:cleanGroup(item.group)}:{}),...(cleanLayer(item.layer)!==undefined?{layer:cleanLayer(item.layer)}:{}),...(cleanFrame(item.frame)?{frame:cleanFrame(item.frame)}:{}),alt:limited(item.alt,300,'Slide illustration')};});
  }
  return {...(s.transitionSpeed!==undefined?{transitionSpeed:cleanTransitionSpeed(s.transitionSpeed)}:{}),...(cleanTransition(s.transition)!=='none'?{transition:cleanTransition(s.transition)}:{}),...(cleanBackgroundEffect(s.backgroundEffect)?{backgroundEffect:cleanBackgroundEffect(s.backgroundEffect)}:{}),...(s.flipCards!==undefined?{flipCards:cleanFlipCards(s.flipCards)}:{}),...Object.fromEntries(['titleAnimation','bodyAnimation','logoAnimation'].filter(k=>cleanObjectAnimation(s[k])).map(k=>[k,cleanObjectAnimation(s[k])])),...(cleanRich(s.titleRich,s.title)?{titleRich:cleanRich(s.titleRich,s.title)}:{}),...(cleanRich(s.bodyRich,s.body)?{bodyRich:cleanRich(s.bodyRich,s.body)}:{}),...(s.sourceDesign?{sourceDesign:cleanSourceDesign(s.sourceDesign)}:{}),...(s.titleSource?{titleSource:cleanSource(s.titleSource)}:{}),...(s.bodySource?{bodySource:cleanSource(s.bodySource)}:{}),...Object.fromEntries(['titleGroup','bodyGroup','logoGroup'].filter(k=>cleanGroup(s[k])).map(k=>[k,cleanGroup(s[k])])),...Object.fromEntries(['titleLayer','bodyLayer','logoLayer'].filter(k=>cleanLayer(s[k])!==undefined).map(k=>[k,cleanLayer(s[k])])),...(s.textBoxes!==undefined?{textBoxes:cleanTextBoxes(s.textBoxes)}:{}),...(cleanTextStyle(s.titleStyle)?{titleStyle:cleanTextStyle(s.titleStyle)}:{}),...(cleanTextStyle(s.bodyStyle)?{bodyStyle:cleanTextStyle(s.bodyStyle)}:{}),...(cleanFrame(s.titleFrame)?{titleFrame:cleanFrame(s.titleFrame)}:{}),...(cleanFrame(s.bodyFrame)?{bodyFrame:cleanFrame(s.bodyFrame)}:{}),...(cleanFrame(s.logoFrame)?{logoFrame:cleanFrame(s.logoFrame)}:{}),...(s.hideLogo===true?{hideLogo:true}:{}),...(['compact','roomy'].includes(s.textFit)?{textFit:s.textFit}:{}),...(s.imagePlacement?{imagePlacement:cleanPlacement(s.imagePlacement)}:{}),...(ANIMATIONS.some(a=>a.id===s.animation)?{animation:s.animation}:{}),...(images!==undefined?{images}:{}),id,title:limited(s.title,300,'Untitled slide'),body:limited(s.body,6000),eyebrow:limited(s.eyebrow,160),notes:limited(s.notes,10000),layout:LAYOUTS.some(l=>l.id===s.layout)?s.layout:'split',locked:s.locked===true,image};
 });
 return {...(typeof raw.sourceText==='string'?{sourceText:limited(raw.sourceText,12000)}:{}),...(raw.brand?{brand:cleanBrand(raw.brand)}:{}),schemaVersion:raw.schemaVersion===2||slides.some(s=>s.images||s.layout==='gallery')?2:1,id:limited(raw.id,100)||uid(),title:limited(raw.title,160,'Untitled presentation'),theme:THEMES.some(t=>t.id===raw.theme)?raw.theme:'editorial',audience:limited(raw.audience,300),mode:raw.mode==='reading'?'reading':'speaking',createdAt:limited(raw.createdAt,50,new Date().toISOString()),updatedAt:limited(raw.updatedAt,50,new Date().toISOString()),slides};
}
export function moveSlide(deck,from,to){if(from<0||from>=deck.slides.length||to<0||to>=deck.slides.length)return deck;const [slide]=deck.slides.splice(from,1);deck.slides.splice(to,0,slide);return deck;}
export function slug(value){return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'presentation';}
// Advisory checks, never a guarantee that a layout fits or is accessible.
export function contentIssues(deck){return deck.slides.flatMap((s,i)=>{
 const issues=[],add=(code,category,field,message,hint)=>issues.push({slide:i,code,category,field,message,hint});
 if(!s.title.trim())add('missing-title','Content','title','Add a title to this slide.','A clear headline helps the audience follow your story.');
 if(s.title.length>110)add('long-title','Readability','title','This title is long. Consider making it shorter.',`${s.title.length} characters. Move supporting detail into the body or speaker notes.`);
 const limit=s.layout==='statement'?220:['cover','closing'].includes(s.layout)?350:800;
 if(s.body.length>limit)add('dense-body','Readability','body','This slide has a lot of text. Split it into two slides for easier reading.',`${s.body.length} characters; this layout's advisory guide is ${limit}. Keep detail in notes or try a roomier layout.`);
 if(['cards','comparison','timeline','metrics'].includes(s.layout)){
  const count=s.body.split(/\n+/).filter(line=>line.trim()).length,max=s.layout==='comparison'?4:6;
  if(count>max)add('many-blocks','Readability','body','There are many content blocks in this layout.',`${count} blocks. Group related ideas or spread them across slides; no content has been removed.`);
 }
 const pictures=slideImages(s);
 if(pictures.some(image=>!image.alt.trim()))add('image-description','Accessibility','imageAlt','Add a description for this image.','Describe what the image communicates, rather than its filename.');
 if(pictures.length&&s.layout!=='gallery'&&(!['cover','split','closing'].includes(s.layout)||pictures.length>1))add('hidden-image','Content','layout','This slide has an image that its layout does not show.','Choose Gallery to show all images, or Cover, Split or Closing for one image.');
 if(pictures.length>6)add('many-images','Readability','layout','This slide has many images. Check their size before presenting.','Gallery preserves the pictures together, but small details may need separate slides.');
 return issues;
});}
