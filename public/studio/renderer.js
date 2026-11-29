import {cleanTransition,cleanTransitionSpeed,playSlideTransition} from './transitions.js';
import {prepareTypewriters,typewriterPlan} from './typewriter.js';
import {backgroundClass,backgroundMarkup} from './background-effects.js';
import {renderFlipCards,toggleFlipCard} from './flip-cards.js';
import {createRevealController,exportPresentationRuntime} from './reveal.js';
import {motionAttributes} from './object-animation.js';
import {renderRich,cleanRich} from './rich-text.js';
import {renderOriginal} from './original-design.js';
import {layerAttributes,layerStyle,layerObjects,cleanLayer} from './layers.js';
import {cleanTextStyle,textStyleCSS,listItems} from './text-format.js';
import {companyFontCSS} from './company-font.js';
import {cleanFrame,frameStyle} from './media-geometry.js';
import {cleanBrand,cleanPlacement,brandStyle} from './branding.js';
import {slideImages,ANIMATIONS} from './core.js';
export const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines = value => String(value??'').split(/\n+/).map(s=>s.trim().replace(/^[-•]\s*/, '')).filter(Boolean);
const title = (text,editable,rich) => `<h1 class="slide-title content-box" ${editable?'contenteditable="plaintext-only" spellcheck="true" data-edit="title" aria-label="Slide title"':''}>${renderRich(text,cleanRich(rich,text))}</h1>`;
function body(text,editable,rich){return `<div class="slide-body content-box" ${editable?'contenteditable="plaintext-only" spellcheck="true" data-edit="body" aria-label="Slide body"':''}>${renderRich(text,cleanRich(rich,text))}</div>`;}
function parts(line){const pos=line.indexOf(':');return pos>-1?[line.slice(0,pos),line.slice(pos+1).trim()]:[line,''];}
function decor(){return `<div class="slide-sculpture" aria-hidden="true"><div class="sculpture-ring"></div><div class="sculpture-pillar"></div><div class="sculpture-disc"></div><div class="sculpture-line"></div><span class="sculpture-star">✳</span></div>`;}
export function renderSlide(slide,theme,index=0,total=1,options={}){
 if(slide.layout==='original'&&slide.sourceDesign)return renderOriginal(slide,options.editable&&!slide.locked,index,options.animate);
 const brand=cleanBrand(options.brand),placement=cleanPlacement(slide.imagePlacement);
 const editable=options.editable&&!slide.locked;
 const mediaAttrs=(kind,index=0)=>editable?`tabindex="0" role="button" aria-label="Select ${kind==='logo'?'logo':'image '+(index+1)}" data-media="${kind}" data-media-index="${index}"`:'';
 const floating=(image,kind,index,f)=>`<div class="media-floating" ${motionAttributes(kind==='logo'?slide.logoAnimation:image.animation,options.animate)}${mediaAttrs(kind,index)}${layerAttributes(kind==='logo'?slide.logoLayer:image.layer)} style="${layerStyle(kind==='logo'?slide.logoLayer:image.layer)}${frameStyle(f)}"><img src="${esc(image.src)}" alt="${esc(image.alt)}" style="object-fit:${kind==='logo'||slide.layout==='gallery'?'contain':placement?.fit||'cover'}" draggable="false"></div>`;
 const logo=brand?.logo&&!slide.hideLogo?(cleanFrame(slide.logoFrame)?floating(brand.logo,'logo',0,slide.logoFrame):`<div class="brand-logo" ${motionAttributes(slide.logoAnimation,options.animate)}${mediaAttrs('logo')}${layerAttributes(slide.logoLayer)} style="${layerStyle(slide.logoLayer)}"><img src="${esc(brand.logo.src)}" alt="${esc(brand.logo.alt)}"></div>`):'';
 const eyebrow=`<div class="slide-eyebrow content-box">${esc(slide.eyebrow||'A PRESENTATION / YOUR POINT OF VIEW')}</div>`;
 const foot=`<footer class="slide-footer"><span>${esc(brand?.name||options.deckTitle||'PRESENTATION STUDIO')}</span><span>${String(index+1).padStart(2,'0')} <span class="slide-separator">/</span> ${String(total).padStart(2,'0')}</span></footer>`;
 const textOverlays=[];
 const textBox=(kind,markup,box)=>{const frame=cleanFrame(box?box.frame:slide[kind+'Frame']),format=cleanTextStyle(box?box.style:slide[kind+'Style']),css=textStyleCSS(format);const attrs=editable?` data-text-box="${kind}" tabindex="0"`:'';
 if((slide.layout!=='flipcards'||box)&&kind!=='title'&&['bullets','numbered'].includes(format?.list)){let cursor=0;const raw=box?box.text:slide.body,rich=cleanRich(box?box.rich:slide.bodyRich,raw);const tag=format.list==='numbered'?'ol':'ul',grouped=!box&&['cards','flipcards','comparison','timeline','metrics'].includes(slide.layout);markup=`<div class="slide-body slide-list-body content-box ${grouped?'grouped-list':''}"><${tag} class="slide-list"${editable?` contenteditable="true" spellcheck="true" data-edit="${kind}" aria-label="${kind==='body'?'Slide body':'Text box '+(Number(kind.slice(6))+1)}"`:''}>${(listItems(box?box.text:slide.body).length?listItems(box?box.text:slide.body):['']).map(item=>{const offset=raw.indexOf(item,cursor);cursor=offset+item.length;return `<li>${renderRich(item,rich,offset)}</li>`;}).join('')}</${tag}></div>`;}
 const motion=box?box.animation:slide[kind+'Animation'];
 if(options.animate&&motion?.trigger==='click'&&motion.reveal==='items'&&!['bullets','numbered'].includes(format?.list)&&(box||!['cards','flipcards','comparison','timeline','metrics'].includes(slide.layout))){const raw=box?box.text:slide[kind],rich=cleanRich(box?box.rich:slide[kind+'Rich'],raw);let offset=0;const inner=raw.split('\n').map(line=>{const html=`<span data-reveal-line>${renderRich(line,rich,offset)}</span>`;offset+=line.length+1;return html;}).join('\n');markup=markup.replace(/>.*<\//s,'>'+inner+'</');}
 const cardGridStyle=slide.layout==='flipcards'&&kind==='body'?(markup.match(/ style="([^"]*)"/)?.[1]||''):'';if(cardGridStyle)markup=markup.replace(/ style="[^"]*"/,'');
 const styled=markup.replace(/class="/,`class="${format?.size?'text-sized ':''}${format?.color?'text-coloured ':''}${typeof format?.bold==='boolean'?'text-weighted ':''}${typeof format?.italic==='boolean'?'text-italicised ':''}${typeof format?.underline==='boolean'?'text-underlined ':''}${format?.align?'text-aligned ':''}${format?.lineSpacing?'text-spaced ':''}`);
 const marked=styled.replace(/class="/,`class="text-box ${frame?'text-floating ':''}`).replace(/>/,`${attrs}${motionAttributes(box?box.animation:slide[kind+'Animation'],options.animate)}${layerAttributes(box?box.layer:slide[kind+'Layer'])} style="${[cardGridStyle,layerStyle(box?box.layer:slide[kind+'Layer']),frame?frameStyle(frame):'',css].filter(Boolean).join(';')}">`);
 if(frame){textOverlays.push(marked);return `<div class="text-placeholder" aria-hidden="true" inert>${styled.replace(/>/,` style="${css}">`).replace(/ contenteditable="(?:plaintext-only|true)"/g,'').replace(/ data-edit="[^"]+"/g,'')}</div>`;}return marked;};
 const heading=()=>textBox('title',title(slide.title,editable,slide.titleRich));
 const paragraph=()=>textBox('body',body(slide.body,editable,slide.bodyRich));
 let content='';const rows=lines(slide.body);const pictures=slideImages(slide),primary=pictures[0];const photo=primary?`<div class="slide-photo" ${!cleanFrame(primary.frame)?motionAttributes(primary.animation,options.animate):''}${cleanFrame(primary.frame)?'aria-hidden="true"':mediaAttrs('image')}${!cleanFrame(primary.frame)?layerAttributes(primary.layer):''} style="${layerStyle(primary.layer)}${cleanFrame(primary.frame)?'visibility:hidden;':''}${placement?`--image-fit:${placement.fit};--image-x:${placement.x}%;--image-y:${placement.y}%`:''}">${cleanFrame(primary.frame)?'':`<img src="${esc(primary.src)}" alt="${esc(primary.alt)}">`}</div>`:'';
 if(slide.layout==='gallery')content=`<div class="gallery-copy">${heading()}${paragraph()}</div><div class="slide-gallery" style="--columns:${pictures.length<=1?1:pictures.length<=4?2:pictures.length<=9?3:4};--rows:${Math.ceil(pictures.length/(pictures.length<=1?1:pictures.length<=4?2:pictures.length<=9?3:4))||1}">${pictures.map((image,i)=>`<figure ${!cleanFrame(image.frame)?motionAttributes(image.animation,options.animate):''}${cleanFrame(image.frame)?'aria-hidden="true" style="visibility:hidden"':mediaAttrs('image',i)+layerAttributes(image.layer)+` style="${layerStyle(image.layer)}"`}>${cleanFrame(image.frame)?'':`<img src="${esc(image.src)}" alt="${esc(image.alt)}"><figcaption>${i+1}</figcaption>`}</figure>`).join('')}</div>`;
 else if(['cover','split','closing','original'].includes(slide.layout))content=`<div class="slide-copy">${heading()}${paragraph()}</div>${photo||decor()}`;
 else if(slide.layout==='statement')content=`<div class="statement-mark" aria-hidden="true">“</div><div class="slide-copy">${heading()}${paragraph()}</div>`;
 else if(slide.layout==='flipcards')content=`${heading()}${textBox('body',renderFlipCards(slide,options.animate===true))}`;
 else if(slide.layout==='cards')content=`${heading()}${textBox('body',`<div class="slide-cards content-box">${(rows.length?rows:['Your first idea','Your second idea','Your third idea']).map((l,i)=>{const [a,b]=parts(l);return `<div class="slide-card"><span class="card-index">${String(i+1).padStart(2,'0')}</span><h2>${esc(a)}</h2><p>${esc(b)}</p></div>`;}).join('')}</div>`)}`;
 else if(slide.layout==='comparison')content=`${heading()}${textBox('body',`<div class="slide-comparison content-box">${(rows.length?rows:['One perspective','Another perspective']).map((l,i)=>{const [a,b]=parts(l);return `<div class="comparison-half"><span class="card-index">${String(i+1).padStart(2,'0')}</span><h2>${esc(a)}</h2><p>${esc(b)}</p></div>`;}).join('')}</div>`)}`;
 else if(slide.layout==='timeline')content=`${heading()}${textBox('body',`<div class="slide-timeline content-box">${rows.map((l,i)=>{const [a,b]=parts(l);return `<div class="timeline-step"><span class="timeline-dot">${i+1}</span><h2>${esc(a)}</h2><p>${esc(b)}</p></div>`;}).join('')}</div>`)}`;
 else if(slide.layout==='metrics')content=`${heading()}${textBox('body',`<div class="slide-metrics content-box">${rows.map(l=>{const [a,b]=parts(l);return `<div class="metric"><strong>${esc(a)}</strong><p>${esc(b)}</p></div>`;}).join('')}</div>`)}`;
 (slide.textBoxes||[]).forEach((box,i)=>textBox(`extra-${i}`,body(box.text,editable,box.rich).replace('data-edit="body"',`data-edit="extra-${i}"`).replace('aria-label="Slide body"',`aria-label="Text box ${i+1}"`),box));
 return `<article style="${brandStyle(brand)}" class="slide-art ${backgroundClass(slide.backgroundEffect)} ${layerObjects(slide).some(o=>cleanLayer(o.object[o.field])!==undefined)?'has-object-layers':''} ${['compact','roomy'].includes(slide.textFit)?`text-fit-${slide.textFit}`:''} ${!primary?'without-photo':''} ${brand?.font||brand?.fontAsset?'custom-font':''} ${brand?.accent?'custom-accent':''} composition-${brand?.composition||'classic'} ${brand?.logo&&!slide.hideLogo?'has-brand-logo':''} ${primary&&placement?`image-${placement.position}`:''} ${options.animate&&ANIMATIONS.some(a=>a.id===slide.animation)?`motion-${slide.animation}`:''} theme-${esc(theme)} layout-${esc(slide.layout)} ${slide.title.length>65?'long-title':''} ${slide.body.length>500?'dense-body':''}" aria-label="Slide ${index+1}: ${esc(slide.title)}">${backgroundMarkup(slide.backgroundEffect,options.animate)}${eyebrow}${logo}${content}${textOverlays.join('')}${pictures.map((image,i)=>cleanFrame(image.frame)?floating(image,'image',i,image.frame):'').join('')}${foot}</article>`;
}
export function agendaMarkup(slides){
 const options=slides.map((slide,index)=>`<option value="${index}">${index+1}. ${esc(slide.title||'Untitled slide')}</option>`).join('');
 return `<select id="slide-agenda" aria-label="Agenda, jump to slide"><option value="">Agenda</option>${options}</select><button id="agenda-return" type="button" aria-label="Return to slide before jump" hidden>Return</button>`;
}

export function bindAgenda(root,history,position,go){
 const menu=root.querySelector('#slide-agenda');
 const back=root.querySelector('#agenda-return');
 back.hidden=!history.length;
 function navigate(index,count){
  go(index,count);
  const current=root.querySelector('#slide-agenda');
  current.value='';
  root.querySelector('#agenda-return').hidden=!history.length;
  const toolbar=current.parentElement;
  toolbar.tabIndex=-1;
  toolbar.focus();
 }
 menu.onchange=()=>{
  const from=position(), target=menu.value;
  menu.value='';
  if(target===''||Number(target)===from.index)return;
  history.push(from);
  navigate(Number(target),0);
 };
 back.onclick=()=>{
  const from=history.pop();
  if(from)navigate(from.index,from.count);
 };
}

export function exportHTML(deck,slideCSS){
 const pages=deck.slides.map((s,i)=>`<section data-transition="${cleanTransition(s.transition)}" data-transition-speed="${cleanTransitionSpeed(s.transitionSpeed)}" class="export-slide ${i===0?'active':''}" ${i===0?'':'hidden'} aria-label="Slide ${i+1}"><div class="slide-frame">${renderSlide(s,deck.theme,i,deck.slides.length,{deckTitle:deck.title,brand:deck.brand,animate:true})}</div></section>`).join('\n');
 // Public exports contain only rendered slide content. Notes and the editable project are not embedded.
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(deck.title)}</title><style>${companyFontCSS(deck.brand?.fontAsset)}${slideCSS}
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;background:#121a18}body{font-family:Arial,sans-serif;overflow:hidden}.export-slide{width:100%;height:100%;display:flex;align-items:center;justify-content:center}.export-slide[hidden]{display:none}.slide-frame{position:relative;width:min(100vw,177.77778vh);aspect-ratio:16/9;container-type:inline-size;overflow:hidden}.export-controls{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:16px;background:#18221de8;color:white;padding:8px 12px;border-radius:30px;font-size:12px;z-index:50;opacity:.3;transition:opacity .2s}.export-controls:hover,.export-controls:focus-within{opacity:1}.export-controls button{border:0;background:transparent;color:white;font-size:18px;cursor:pointer;padding:4px 12px}.export-controls button:disabled{opacity:.3;cursor:default}.export-controls button:focus-visible{outline:2px solid white}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}@media print{@page{size:13.333333in 7.5in;margin:0}html,body{height:auto;background:white;overflow:visible}.export-slide,.export-slide[hidden]{display:block;height:7.5in;break-after:page}.export-slide:last-of-type{break-after:auto}.slide-frame{width:13.333333in;height:7.5in}.export-controls,.sr-only{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body>${pages}<nav class="export-controls" aria-label="Presentation controls"><button id="prev" aria-label="Previous slide">←</button><span id="count">1 / ${deck.slides.length}</span><button id="next" aria-label="Next slide">→</button>${agendaMarkup(deck.slides)}<button id="full" aria-label="Toggle fullscreen">⛶</button></nav><p class="sr-only" id="announcement" aria-live="polite"></p><script>const bindAgenda=${bindAgenda.toString()};const playSlideTransition=${playSlideTransition.toString()};const typewriterPlan=${typewriterPlan.toString()};const prepareTypewriters=${prepareTypewriters.toString()};const toggleFlipCard=${toggleFlipCard.toString()};const createRevealController=${createRevealController.toString()};(${exportPresentationRuntime.toString()})();<\/script></body></html>`;
}
