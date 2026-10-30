import {WHEEL_KEYS,type Gesture} from './gestures.ts';
export const RADIAL_DEAD_ZONE=38;
export function radialGesture(x:number,y:number,radius=164):Gesture|null {
  const distance=Math.hypot(x,y);
  if(distance<RADIAL_DEAD_ZONE || distance>radius+40)return null;
  const angle=(Math.atan2(y,x)+Math.PI/2+2*Math.PI)%(2*Math.PI);
  return WHEEL_KEYS[Math.round(angle/(2*Math.PI)*WHEEL_KEYS.length)%WHEEL_KEYS.length];
}
