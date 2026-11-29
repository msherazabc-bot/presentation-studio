import {clone,slideImages,contentIssues} from './core.js';
import {renderSlide} from './renderer.js';

const issue=(slide,code,message,hint,field='layout',category='Layout')=>({slide,code,message,hint,field,category});
export function reviewIssues(deck,source){
 const result=contentIssues(deck),seen=new Map();
 deck.slides.forEach((s,i)=>{
  const text=s.body.trim().toLowerCase().replace(/\s+/g,' ');
  if(text.length>35){if(seen.has(text))result.push(issue(i,'repeated-content',`This body repeats slide ${seen.get(text)+1}.`,'Check whether the repetition helps the story. Nothing will be removed automatically.','body','Story'));else seen.set(text,i);}
  if(typeof source==='string'){
   const numbers=(`${s.title} ${s.body}`).match(/\b\d+(?:[.,]\d+)*(?:%|\b)/g)||[];
   const supplied=new Set(source.match(/\b\d+(?:[.,]\d+)*(?:%|\b)/g)||[]);
   const absent=[...new Set(numbers.filter(n=>!supplied.has(n)))];
   if(absent.length)result.push(issue(i,'source-numbers','Check numbers that were not found in your brief.',`Review: ${absent.join(', ')}. This is a text comparison, not factual verification.`,'body','Facts'));
  }
 });return result;
}
export function repairCandidates(slide,issues){
 if(slide.locked)return [];
 const candidates=[],pictures=slideImages(slide);
 if(issues.some(i=>i.code==='hidden-image'))candidates.push({...clone(slide),layout:pictures.length>1?'gallery':'split'});
 if(issues.some(i=>['bounds','overlap'].includes(i.code))){
  if(slide.textFit!=='compact')candidates.push({...clone(slide),textFit:'compact'});
  if(!pictures.length)candidates.push({...clone(slide),layout:'split',textFit:'roomy'});
  if(pictures.length===1&&['cover','split','closing'].includes(slide.layout))candidates.push({...clone(slide),textFit:'compact',imagePlacement:{position:'left',fit:'contain',x:50,y:50}});
 }return candidates;
}
export function layoutScore(issues){return issues.filter(i=>['bounds','overlap','hidden-image','image-error'].includes(i.code)).length;}

// Measure the shared renderer at a fixed presentation size, independently of editor zoom.
export async function measureDeck(deck){
 await document.fonts?.ready;
 const host=document.createElement('div');host.setAttribute('aria-hidden','true');host.inert=true;
 host.style.cssText='position:fixed;left:-20000px;top:0;width:1280px;visibility:hidden;pointer-events:none;';
 document.body.append(host);const issues=[];
 try{
  for(let i=0;i<deck.slides.length;i++){
   host.innerHTML=`<div class="slide-frame" style="width:1280px;height:720px;position:relative;container-type:inline-size">${renderSlide(deck.slides[i],deck.theme,i,deck.slides.length,{deckTitle:deck.title,brand:deck.brand})}</div>`;
   const root=host.querySelector('.slide-art');
   await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
   issues.push(...measureSlide(root,i));
  }
 }finally{host.remove();}return issues;
}
export function measureSlide(root,index){
 const results=[],bounds=root.getBoundingClientRect(),footer=root.querySelector('.slide-footer').getBoundingClientRect();
 const nodes=[...root.querySelectorAll('.slide-title,.slide-body,.slide-eyebrow,h2,.slide-card p,.comparison-half p,.timeline-step p,.metric strong,.metric p')].filter(n=>n.textContent.trim()&&!n.closest('.text-placeholder'));
 const rects=nodes.map(n=>n.getBoundingClientRect());
 const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
 if(nodes.some((n,i)=>{const r=rects[i];return Math.max(r.bottom,r.top+n.scrollHeight)>footer.top-5||r.right>bounds.right-5||r.left<bounds.left||n.scrollWidth>n.clientWidth+3||n.closest('.gallery-copy')&&r.bottom>n.closest('.gallery-copy').getBoundingClientRect().bottom+2;}))results.push(issue(index,'bounds','Text runs outside its available space.','Try the safe layout fixes, or split this content across slides.'));
 if([...root.querySelectorAll('.flip-card-static')].some(n=>n.scrollHeight>n.clientHeight+3))results.push(issue(index,'card-overflow','Card details do not fit in the static layout.','Use Edit cards to shorten the details or use fewer cards on this slide.','body','Layout'));
 const images=[...root.querySelectorAll('.slide-photo:not([aria-hidden]),.slide-gallery,.brand-logo,.media-floating')].map(n=>n.getBoundingClientRect());
 if(rects.some((r,i)=>rects.slice(i+1).some(other=>overlap(r,other))||images.some(image=>overlap(r,image))))results.push(issue(index,'overlap','Text overlaps other text or an image.','Safe fixes can reduce text size slightly or use a roomier arrangement.'));
 if([...root.querySelectorAll('img')].some(img=>!img.complete||!img.naturalWidth))results.push(issue(index,'image-error','An image could not be displayed.','Replace this image with a readable PNG, JPEG or WebP.','imageAlt'));
 return results;
}
export async function repairDeck(deck,measure=measureDeck){
 const fixed=clone(deck),changes=[];
 for(let i=0;i<fixed.slides.length;i++){
  const single={...fixed,slides:[fixed.slides[i]]};
  const before=[...reviewIssues(single),...await measure(single)];let score=layoutScore(before),best=fixed.slides[i];
  if(!score)continue;
  for(const candidate of repairCandidates(best,before)){
   const trial={...fixed,slides:[candidate]},after=[...reviewIssues(trial),...await measure(trial)],next=layoutScore(after);
   // Accept only a measured improvement; never rewrite text, remove media, or change a lock.
   if(next<score){best=candidate;score=next;}if(!score)break;
  }
  if(best!==fixed.slides[i]){fixed.slides[i]=best;changes.push({slide:i,message:best.textFit==='roomy'?'Used a roomier text layout.':best.textFit==='compact'?'Adjusted text sizing and placement.':'Changed layout to show the attached images.'});}
 }
 return {deck:fixed,changes};
}
