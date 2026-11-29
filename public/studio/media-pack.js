// Version 3 stores duplicate raster bytes once; the editor always works with expanded images.
export function packMedia(deck){
 const counts=new Map(),images=deck.slides.flatMap(s=>s.images??(s.image?[s.image]:[]));
 for(const image of images)counts.set(image.src,(counts.get(image.src)||0)+1);
 const shared=[...counts].filter(([,count])=>count>1).map(([src])=>src);if(!shared.length)return deck;
 const refs=new Map(shared.map((src,i)=>[src,'asset:'+i]));
 const image=i=>({...i,src:refs.get(i.src)||i.src});
 return {...deck,schemaVersion:3,assets:shared,slides:deck.slides.map(s=>({...s,...(s.image?{image:image(s.image)}:{}),...(s.images?{images:s.images.map(image)}:{})}))};
}
export function unpackMedia(raw){
 if(raw?.schemaVersion!==3)return raw;
 if(!Array.isArray(raw.assets)||raw.assets.length>1200||!Array.isArray(raw.slides)||raw.slides.length>60||raw.assets.some(src=>typeof src!=='string'||src.length>1800000||!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)))throw Error('Invalid shared-image project.');
 let expanded=0;
 const image=i=>{if(!i||typeof i.src!=='string')throw Error('Invalid project image.');const match=/^asset:(\d+)$/.exec(i.src),src=match?raw.assets[Number(match[1])]:i.src;if(!src)throw Error('Missing shared image.');expanded+=src.length;if(expanded>50000000)throw Error('Expanded project images exceed 50 MB.');return {...i,src};};
 return {...raw,schemaVersion:2,slides:raw.slides.map(s=>({...s,...(s.image?{image:image(s.image)}:{}),...(s.images?{images:s.images.map(image)}:{})}))};
}
