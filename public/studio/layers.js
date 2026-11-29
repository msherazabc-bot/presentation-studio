export function cleanLayer(value){return Number.isInteger(value)&&value>=1&&value<=1000?value:undefined;}
export function layerAttributes(value){const layer=cleanLayer(value);return layer===undefined?'':` data-layer="${layer}"`;}
export function layerStyle(value){const layer=cleanLayer(value);return layer===undefined?'':`z-index:${layer};`;}
export function layerObjects(slide){
 const images=slide.images||(slide.image?[slide.image]:[]);
 return [
  {key:'title',object:slide,field:'titleLayer',fallback:slide.titleFrame?5:2},
  {key:'body',object:slide,field:'bodyLayer',fallback:slide.bodyFrame?5:2},
  {key:'logo',object:slide,field:'logoLayer',fallback:slide.logoFrame?4:3},
  ...images.map((object,i)=>({key:`image-${i}`,object,field:'layer',fallback:object.frame?4:0})),
  ...(slide.textBoxes||[]).map((object,i)=>({key:`extra-${i}`,object,field:'layer',fallback:5}))
 ];
}
export function reorderLayer(slide,key,direction){
 const ordered=layerObjects(slide).sort((a,b)=>(cleanLayer(a.object[a.field])??a.fallback)-(cleanLayer(b.object[b.field])??b.fallback));
 const index=ordered.findIndex(item=>item.key===key);if(index<0)return false;
 const [item]=ordered.splice(index,1);if(direction==='front')ordered.push(item);else ordered.unshift(item);
 ordered.forEach((entry,i)=>entry.object[entry.field]=10+i);return true;
}
