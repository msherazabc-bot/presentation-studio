// Self-contained so offline HTML uses exactly the same reveal controller.
export function createRevealController(root,initial=0,prepareTypewriters){
 const items=[];
 const boxes=[...root.querySelectorAll('[data-reveal-mode]')].sort((a,b)=>Number(a.dataset.revealOrder)-Number(b.dataset.revealOrder));
 for(const box of boxes){
  let targets=box.dataset.revealMode==='items'?[...box.querySelectorAll('.slide-list > li,.source-paragraph,[data-reveal-line],.slide-card,.comparison-half,.timeline-step,.metric')].filter(el=>el.textContent.trim()):[];
  if(!targets.length)targets=[box];
  const effect=box.dataset.revealEffect||box.getAttribute('data-object-motion'),speed=box.getAttribute('data-motion-speed');if(effect)box.dataset.revealEffect=effect;
  if(targets[0]!==box){box.removeAttribute('data-object-motion');box.classList.add('reveal-container');}
  for(const el of targets){if(effect)el.setAttribute('data-object-motion',effect);if(speed)el.setAttribute('data-motion-speed',speed);el.setAttribute('data-motion-delay','0');items.push(el);}
 }
 let count=Math.max(0,Math.min(items.length,initial));
 function show(el,visible){if(!visible)el.classList.remove?.('typewriter-complete');el.inert=!visible;el.classList.toggle('reveal-pending',!visible);el.setAttribute('aria-hidden',String(!visible));}
 items.forEach((el,i)=>show(el,i<count));
 prepareTypewriters?.(root,initial>0);
 return {get count(){return count;},get total(){return items.length;},next(){if(count>=items.length)return false;show(items[count++],true);return true;},previous(){if(!count)return false;show(items[--count],false);return true;}};
}
export function exportPresentationRuntime(){
 let n=0,controller;
 const slides=[...document.querySelectorAll('.export-slide')],prev=document.getElementById('prev'),next=document.getElementById('next'),announcement=document.getElementById('announcement');
 function update(){const remaining=controller.count<controller.total;document.getElementById('count').textContent=(n+1)+' / '+slides.length+(controller.total?' · Reveal '+controller.count+' / '+controller.total:'');announcement.textContent='Slide '+(n+1)+' of '+slides.length+(controller.total?', revealed '+controller.count+' of '+controller.total:'');prev.disabled=n===0&&controller.count===0;next.disabled=n===slides.length-1&&!remaining;prev.setAttribute('aria-label',controller.count?'Hide previous item':'Previous slide');next.setAttribute('aria-label',remaining?'Reveal next item':'Next slide');}
 function show(i,initial=0){const old=n,previous=i!==n&&typeof playSlideTransition==='function'?slides[n].querySelector('.slide-art')?.cloneNode(true):null;n=Math.max(0,Math.min(slides.length-1,i));slides.forEach((s,j)=>{s.hidden=j!==n;s.classList.toggle('active',j===n)});for(const card of slides[n].querySelectorAll('[data-flip-card]')){if(card.getAttribute('aria-expanded')==='true')toggleFlipCard(card,true);}controller=createRevealController(slides[n],initial,typeof prepareTypewriters==='function'?prepareTypewriters:undefined);update();if(previous)playSlideTransition(slides[n].querySelector('.slide-frame'),previous,slides[n].dataset.transition,n-old,slides[n].dataset.transitionSpeed);}
 function step(direction){if(direction>0?controller.next():controller.previous())update();else if(n+direction>=0&&n+direction<slides.length)show(n+direction,direction<0?Infinity:0);}
 bindAgenda(document,[],()=>({index:n,count:controller.count}),show);
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
 document.getElementById('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.()};
 document.addEventListener('keydown',e=>{if(e.target.id==='slide-agenda'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target.closest('[data-flip-card]')&&[' ','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;if(e.key===' '&&e.target.closest('button'))return;if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();step(1)}if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();step(-1)}if(e.key==='Home'){e.preventDefault();show(0)}if(e.key==='End'){e.preventDefault();show(slides.length-1,Infinity)}});
 let x=0,suppressClickUntil=0;document.addEventListener('click',e=>{if(Date.now()<suppressClickUntil)return;const card=e.target.closest('[data-flip-card]');if(card){toggleFlipCard(card);return;}if(e.target.closest('button,a,.export-controls'))return;if(e.target.closest('.slide-frame'))step(1)});
 document.addEventListener('touchstart',e=>{x=e.changedTouches[0].clientX},{passive:true});document.addEventListener('touchend',e=>{if(e.target.closest('button,a,.export-controls'))return;const delta=e.changedTouches[0].clientX-x;if(Math.abs(delta)>60){suppressClickUntil=Date.now()+700;e.preventDefault();step(delta<0?1:-1)}},{passive:false});show(0);
}
