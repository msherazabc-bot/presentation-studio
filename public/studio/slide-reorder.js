// Drop slots are between slides, including before the first and after the last.
export function slideDropIndex(from,slot,count){
 if(![from,slot,count].every(Number.isInteger)||from<0||from>=count||slot<0||slot>count)return null;
 const to=slot>from?slot-1:slot;
 return to===from?null:to;
}
export function bindSlideReordering({getDeck,move}){
 let drag=null,frame=0,rail=null,pointerY=0;
 const clearMarkers=()=>document.querySelectorAll('.slide-drop-before,.slide-drop-after').forEach(el=>el.classList.remove('slide-drop-before','slide-drop-after'));
 function finish(){cancelAnimationFrame(frame);frame=0;clearMarkers();document.querySelector('.slide-dragging')?.classList.remove('slide-dragging');drag=null;rail=null;}
 function valid(){return drag&&getDeck().id===drag.deckId&&getDeck().slides.some(s=>s.id===drag.slideId);}
 function mark(){
  clearMarkers();if(!valid()||!rail)return;
  const thumbs=[...rail.querySelectorAll('.thumb')];
  const next=thumbs.find(el=>{const r=el.getBoundingClientRect();return pointerY<r.top+r.height/2;});
  drag.slot=next?Number(next.dataset.index):thumbs.length;
  (next||thumbs.at(-1))?.classList.add(next?'slide-drop-before':'slide-drop-after');
 }
 function scroll(){
  frame=0;if(!valid()||!rail)return;const r=rail.getBoundingClientRect(),edge=36;
  const delta=pointerY<r.top+edge?-8:pointerY>r.bottom-edge?8:0;
  if(delta){rail.scrollTop+=delta;mark();}frame=requestAnimationFrame(scroll);
 }
 document.addEventListener('dragstart',event=>{
  const thumb=event.target.closest('#slide-rail .thumb');if(!thumb||!event.dataTransfer)return;
  const d=getDeck();if(d.slides.length<2){event.preventDefault();return;}
  drag={deckId:d.id,slideId:thumb.dataset.slideId,slot:null};rail=thumb.closest('#slide-rail');
  pointerY=event.clientY;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-studio-slide',drag.slideId);
  thumb.classList.add('slide-dragging');frame=requestAnimationFrame(scroll);
 });
 document.addEventListener('dragover',event=>{
  if(!valid())return;const target=event.target.closest('#slide-rail');
  if(!target){clearMarkers();rail=null;return;}
  event.preventDefault();event.dataTransfer.dropEffect='move';rail=target;pointerY=event.clientY;mark();
  if(!frame)frame=requestAnimationFrame(scroll);
 });
 document.addEventListener('drop',event=>{
  if(!valid()||!event.target.closest('#slide-rail'))return finish();
  event.preventDefault();pointerY=event.clientY;mark();
  const d=getDeck(),from=d.slides.findIndex(s=>s.id===drag.slideId),to=slideDropIndex(from,drag.slot,d.slides.length);
  finish();if(to!==null)move(from,to);
 });
 document.addEventListener('dragend',finish);window.addEventListener('blur',finish);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&drag){finish();return;}
  const thumb=event.target.closest('#slide-rail .thumb');
  if(!thumb||!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();event.stopImmediatePropagation();
  const from=Number(thumb.dataset.index),to=from+(event.key==='ArrowUp'?-1:1);
  if(to>=0&&to<getDeck().slides.length)move(from,to);
 },true);
}
