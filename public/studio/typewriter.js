export function typewriterPlan(texts,speed='normal',delay=0){
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
 const groups=texts.map(text=>segmenter?[...segmenter.segment(text)].map(x=>x.segment):Array.from(text)),total=groups.reduce((n,g)=>n+g.length,0);
 const pace=Math.min(({fast:.025,normal:.05,slow:.09})[speed]||.05,total?20/total:.05),start=Number.isFinite(delay)?Math.max(0,Math.min(3,delay)):0;let index=0;
 return groups.map(letters=>letters.map(letter=>({letter,at:start+index++*pace})));
}
// Kept self-contained for the standalone HTML player. No timers or stored HTML.
export function prepareTypewriters(root,complete=false){
 const doc=root.ownerDocument;
 for(const target of root.querySelectorAll('[data-object-motion="typewriter"]')){
  target.querySelectorAll('.typewriter-accessible').forEach(el=>el.remove());
  target.querySelectorAll('.typewriter-char').forEach(el=>el.replaceWith(doc.createTextNode(el.textContent)));
  target.normalize();
  const walker=doc.createTreeWalker(target,4),nodes=[];let node;
  while(node=walker.nextNode()){if(node.parentElement.closest('.source-bullet,.card-index,.flip-hint,script,style'))continue;nodes.push(node);}
  const plan=typewriterPlan(nodes.map(n=>n.textContent),target.dataset.motionSpeed,Number(target.dataset.motionDelay)||0);if(!plan.some(g=>g.length))continue;
  const fullText=target.textContent;
  nodes.forEach((node,i)=>{const fragment=doc.createDocumentFragment();for(const {letter,at} of plan[i]){const span=doc.createElement('span');span.className='typewriter-char';span.textContent=letter;span.setAttribute('aria-hidden','true');span.style.setProperty('--typewriter-at',`${at.toFixed(4)}s`);fragment.append(span);}node.replaceWith(fragment);});
  const accessible=doc.createElement('span');accessible.className='typewriter-accessible';accessible.textContent=fullText;target.append(accessible);
  target.classList.toggle('typewriter-complete',complete&&!target.closest('.reveal-pending'));
 }
}
