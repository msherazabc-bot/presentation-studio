const normalize=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}%]+/gu,' ').trim();
const stop=new Set('a an the and or of to in for on at with is are be as by it this that we our will'.split(' '));
const tokens=s=>new Set(normalize(s).split(' ').filter(w=>w.length>2&&!stop.has(w)));
const sentences=s=>String(s).split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(Boolean);
const values=s=>s.match(/\b\d+(?:[.,]\d+)*(?:%|\b)/g)||[];
export function evidenceReview(deck,source=deck.sourceText||''){
 const snippets=sentences(source),sourceValues=new Set(values(source));
 if(!snippets.length)return {missingSource:true,claims:[]};
 const claims=[];
 deck.slides.forEach((slide,index)=>{
  for(const claim of sentences(slide.title+'\n'+slide.body)){
   const norm=normalize(claim);if(norm.length<18)continue;
   const words=tokens(claim);let best='',score=0;
   for(const snippet of snippets){if(normalize(snippet).includes(norm)){best=snippet;score=1;break;}const other=tokens(snippet),overlap=[...words].filter(w=>other.has(w)).length/Math.max(1,words.size);if(overlap>score){score=overlap;best=snippet;}}
   const reasons=[];
   if(values(claim).some(n=>!sourceValues.has(n)))reasons.push('Number absent from source');
   const completed=/\b(completed|launched|delivered|agreed|achieved|approved|already|has been|have been)\b/i.test(claim);
   if(completed&&/\b(proposed|planned|plan|will|aim|pending|may|could|should|not yet)\b/i.test(best)&&!normalize(best).includes(norm))reasons.push('Possible change from planned to completed');
   if(/\b(not|never|no|cannot|without|uncertain)\b/i.test(best)&&!(/\b(not|never|no|cannot|without|uncertain)\b/i.test(claim))&&score<1)reasons.push('Possible missing negation or qualification');
   if(score<.6)reasons.push('Little matching source wording');
   if(score<1&&!reasons.length)reasons.push('Paraphrase needs human confirmation');
   claims.push({slide:index,claim,evidence:best,exact:score===1&&!reasons.length,reasons});
  }
 });return {missingSource:false,claims};
}
