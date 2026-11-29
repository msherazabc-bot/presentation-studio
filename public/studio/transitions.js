export const TRANSITION_SPEEDS=[['fast','Fast (0.25 seconds)'],['normal','Normal (0.45 seconds)'],['slow','Slow (0.9 seconds)']];
export function cleanTransitionSpeed(value){return ['fast','slow'].includes(value)?value:'normal';}
export const TRANSITIONS=[['none','None'],['fade','Fade'],['slide','Slide']];
export function cleanTransition(value){return ['fade','slide'].includes(value)?value:'none';}
// Shared by Present and the standalone HTML player. Animate wrappers so object
// entrances and typewriter effects keep their own animation state.
export function playSlideTransition(frame,previous,effect,direction=1,speed='normal'){
 if(!previous||!['fade','slide'].includes(effect)||!frame?.animate||frame.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const article=frame.querySelector('.slide-art');if(!article)return;
 const incoming=frame.ownerDocument.createElement('div');incoming.className='transition-incoming';article.replaceWith(incoming);incoming.append(article);
 previous.classList.add('transition-ghost');previous.setAttribute('aria-hidden','true');previous.inert=true;frame.append(previous);
 const sign=direction<0?-1:1,options={duration:speed==='fast'?250:speed==='slow'?900:450,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'};
 const enter=incoming.animate(effect==='fade'?[{opacity:0},{opacity:1}]:[{transform:`translateX(${sign*100}%)`},{transform:'translateX(0)'}],options);
 const leave=previous.animate(effect==='fade'?[{opacity:1},{opacity:0}]:[{transform:'translateX(0)'},{transform:`translateX(${-sign*100}%)`}],options);
 const finish=()=>{previous.remove();if(incoming.parentNode)incoming.replaceWith(...incoming.childNodes);};
 Promise.all([enter.finished,leave.finished]).then(finish,finish);
}
