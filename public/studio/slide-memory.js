const KEY='presentation-studio.last-slide.v1';
export function resumeSlideIndex(deck,entry){
 const found=typeof entry?.slideId==='string'?deck.slides.findIndex(s=>s.id===entry.slideId):-1;
 if(found>=0)return found;
 return Math.max(0,Math.min(deck.slides.length-1,Number.isInteger(entry?.index)?entry.index:0));
}
// Navigation preferences stay on this browser, outside presentation content and undo history.
export function createSlideMemory(storage){
 let entries=new Map();
 try{const raw=JSON.parse(storage?.getItem(KEY)||'[]');if(Array.isArray(raw))entries=new Map(raw.slice(-200).filter(row=>Array.isArray(row)&&typeof row[0]==='string'&&typeof row[1]?.slideId==='string'&&Number.isInteger(row[1].index)&&row[1].index>=0));}catch{}
 return {
  has(deck){return entries.has(deck.id);},
  index(deck){return resumeSlideIndex(deck,entries.get(deck.id));},
  remember(deck,index){const slide=deck?.slides[index];if(!slide)return;const old=entries.get(deck.id);if(old?.slideId===slide.id&&old.index===index)return;entries.delete(deck.id);entries.set(deck.id,{slideId:slide.id,index});while(entries.size>200)entries.delete(entries.keys().next().value);try{storage?.setItem(KEY,JSON.stringify([...entries]));}catch{}},
 };
}
