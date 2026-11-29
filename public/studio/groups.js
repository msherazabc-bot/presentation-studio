import {cleanFrame} from './media-geometry.js';
export function cleanGroup(value){return typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value)?value:undefined;}
export function objectRef(slide,key){
 if(['title','body','logo'].includes(key))return {object:slide,group:key+'Group',frame:key+'Frame'};
 const match=/^(image|extra)-(\d+)$/.exec(key||'');if(!match)return null;
 const object=match[1]==='image'?(slide.images||(slide.image?[slide.image]:[]))[Number(match[2])]:slide.textBoxes?.[Number(match[2])];return object?{object,group:'group',frame:'frame'}:null;
}
export function objectGroup(slide,key){const ref=objectRef(slide,key);return ref?cleanGroup(ref.object[ref.group]):undefined;}
export function objectKeys(slide){return ['title','body','logo',...(slide.images||(slide.image?[slide.image]:[])).map((_,i)=>`image-${i}`),...(slide.textBoxes||[]).map((_,i)=>`extra-${i}`)];}
export function groupMembers(slide,key){const id=objectGroup(slide,key);return id?objectKeys(slide).filter(k=>objectGroup(slide,k)===id):[key];}
export function assignGroup(slide,keys,id){for(const key of keys){const ref=objectRef(slide,key);if(ref){if(id)ref.object[ref.group]=id;else delete ref.object[ref.group];}}}
export function assignObjectFrame(slide,key,frame){const ref=objectRef(slide,key);if(ref)ref.object[ref.frame]=cleanFrame(frame);}
export function groupBounds(items){if(!items.length)return null;const x=Math.min(...items.map(i=>i.frame.x)),y=Math.min(...items.map(i=>i.frame.y));return {x,y,w:Math.max(...items.map(i=>i.frame.x+i.frame.w))-x,h:Math.max(...items.map(i=>i.frame.y+i.frame.h))-y};}
// Arrange member boxes inside their existing selection bounds without changing size or style.
export function arrangeObjects(items,mode){
 const bounds=groupBounds(items);if(!bounds||items.length<2)return items;
 if(['left','centre','right'].includes(mode))return items.map(item=>({...item,frame:{...item.frame,x:mode==='left'?bounds.x:mode==='right'?bounds.x+bounds.w-item.frame.w:bounds.x+(bounds.w-item.frame.w)/2}}));
 if(!['horizontal','vertical'].includes(mode)||items.length<3)return items;
 const axis=mode==='horizontal'?'x':'y',size=axis==='x'?'w':'h';
 const ordered=[...items].sort((a,b)=>a.frame[axis]-b.frame[axis]);
 const gap=(bounds[size]-ordered.reduce((sum,item)=>sum+item.frame[size],0))/(items.length-1);
 // Negative gaps would overlap objects. Let the editor explain how to make room.
 if(gap < -0.000001)return null;
 let cursor=bounds[axis];const positions=new Map();
 for(const item of ordered){positions.set(item.key,cursor);cursor+=item.frame[size]+Math.max(0,gap);}
 return items.map(item=>({...item,frame:{...item.frame,[axis]:positions.get(item.key)}}));
}
export function transformObjects(items,dx,dy,resize=false){
 const bounds=groupBounds(items);if(!bounds)return [];
 if(!resize){dx=Math.max(-bounds.x,Math.min(100-bounds.x-bounds.w,dx));dy=Math.max(-bounds.y,Math.min(100-bounds.y-bounds.h,dy));return items.map(i=>({...i,frame:{...i.frame,x:i.frame.x+dx,y:i.frame.y+dy},scale:1}));}
 const minimum=Math.max(...items.map(i=>Math.max(2/i.frame.w,2/i.frame.h,i.fontSize?8/i.fontSize:0))),maximum=Math.min((100-bounds.x)/bounds.w,(100-bounds.y)/bounds.h,...items.map(i=>i.fontSize?144/i.fontSize:Infinity));
 const scale=Math.max(minimum,Math.min(maximum,1+(dx/bounds.w+dy/bounds.h)/2));
 return items.map(i=>({...i,frame:{x:bounds.x+(i.frame.x-bounds.x)*scale,y:bounds.y+(i.frame.y-bounds.y)*scale,w:i.frame.w*scale,h:i.frame.h*scale},scale}));
}
