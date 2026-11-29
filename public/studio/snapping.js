// Snap in screen pixels so zoom and slide size do not change the magnetic distance.
export function snapFrame(frame,targets,width,height,disabled=false){
 const result={frame:{...frame},guides:[]};
 if(disabled||width<=0||height<=0)return result;
 for(const [axis,size,pixels] of [['x','w',width],['y','h',height]]){
  const anchors=[0,50,100,...targets.flatMap(target=>[target[axis],target[axis]+target[size]/2,target[axis]+target[size]])];
  const offsets=[0,frame[size]/2,frame[size]];let best=null;
  for(const anchor of anchors)for(const offset of offsets){
   const delta=anchor-(frame[axis]+offset),distance=Math.abs(delta)*pixels/100,next=frame[axis]+delta;
   if(distance<=6&&next>=-1e-8&&next+frame[size]<=100+1e-8&&(!best||distance<best.distance-1e-8))best={delta,distance,anchor};
  }
  if(best){result.frame[axis]+=best.delta;result.guides.push({axis,position:best.anchor});}
 }
 return result;
}
