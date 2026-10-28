type Box = { x:number; y:number; w:number; h:number };
// Keep a transparent opening in the room painting, so the live DOM player can sit behind the avatars.
export function screenPanels(bounds:Box, hole:Box|null):Box[] {
  if(!hole)return [bounds];
  const l=Math.max(bounds.x,hole.x),r=Math.min(bounds.x+bounds.w,hole.x+hole.w);
  const t=Math.max(bounds.y,hole.y),b=Math.min(bounds.y+bounds.h,hole.y+hole.h);
  if(r<=l || b<=t)return [bounds];
  return [
    {x:bounds.x,y:bounds.y,w:bounds.w,h:t-bounds.y},
    {x:bounds.x,y:b,w:bounds.w,h:bounds.y+bounds.h-b},
    {x:bounds.x,y:t,w:l-bounds.x,h:b-t},
    {x:r,y:t,w:bounds.x+bounds.w-r,h:b-t},
  ].filter(p=>p.w>0 && p.h>0);
}
