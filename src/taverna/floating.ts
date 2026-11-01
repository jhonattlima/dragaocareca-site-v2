type Box={x:number;y:number;width:number;height:number};
// Translation which keeps the entire overlay inside the visible camera, with a little breathing room.
export function floatingShift(box:Box,view:Box,pad:number){
  const axis=(p:number,size:number,start:number,length:number)=>size>length-pad*2
    ?start+length/2-(p+size/2):Math.max(start+pad-p,Math.min(0,start+length-pad-p-size));
  return {x:axis(box.x,box.width,view.x,view.width),y:axis(box.y,box.height,view.y,view.height)};
}
