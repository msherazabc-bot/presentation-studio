// Percent coordinates keep media positions stable across preview and export sizes.
export function cleanFrame(raw){
 if(!raw||!['x','y','w','h'].every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return undefined;
 const w=Math.max(2,Math.min(100,raw.w)),h=Math.max(2,Math.min(100,raw.h));
 return {x:Math.max(0,Math.min(100-w,raw.x)),y:Math.max(0,Math.min(100-h,raw.y)),w,h};
}
export function moveFrame(frame,dx,dy){return cleanFrame({...frame,x:frame.x+dx,y:frame.y+dy});}
export function scaleFrame(frame,factor,center=false){
 const min=Math.max(2/frame.w,2/frame.h),max=center?Math.min(100/frame.w,100/frame.h):Math.min((100-frame.x)/frame.w,(100-frame.y)/frame.h);
 const scale=Math.max(min,Math.min(max,Number.isFinite(factor)?factor:1)),w=frame.w*scale,h=frame.h*scale;
 return cleanFrame({x:center?frame.x+(frame.w-w)/2:frame.x,y:center?frame.y+(frame.h-h)/2:frame.y,w,h});
}
export function frameStyle(raw){const f=cleanFrame(raw);return f?`left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%`:'';}
