import type{BackgroundAnimation,MapDefinition}from'./map.ts';
// Coordinates are registered against the unchanged 2950×2132 garden painting.
export const FOUNTAIN_WATER={source:{w:2950,h:2132},rect:{x:1120,y:680,w:710,h:670},frames:16,columns:4,frameMs:90} as const;
export function gardenFountain(art:NonNullable<MapDefinition['painting']>):BackgroundAnimation{
 const a=FOUNTAIN_WATER,r=a.rect;return{id:'fonte-agua',src:'/taverna/r10/fonte-fluxo-r2.png',underlaySrc:'/taverna/r10/fonte-fundo-r2.png',x:art.x+r.x/a.source.w*art.w,y:art.y+r.y/a.source.h*art.h,w:r.w/a.source.w*art.w,h:r.h/a.source.h*art.h,frameWidth:r.w,frameHeight:r.h,frames:a.frames,columns:a.columns,frameMs:a.frameMs};
}
export const backgroundFrameAt=(animation:Pick<BackgroundAnimation,'frames'|'frameMs'>,now:number,reducedMotion=false)=>reducedMotion?0:Math.floor(Math.max(0,now)/animation.frameMs)%animation.frames;
