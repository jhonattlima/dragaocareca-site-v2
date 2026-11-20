export type FogClearing = {x:number;y:number;rx:number;ry:number};
// Three overlapping soft lobes per clearing avoid a rectangular or perfectly elliptical cutout.
// Screen-space gradients keep atlas-sized textures off the phone GPU.
export function fogMask(clearings:FogClearing[],width:number,height:number,scale:number,x:number,y:number,fringe=false):string{
 const factor=fringe?.88:1;
 const holes=clearings.flatMap(c=>[
  {dx:0,dy:0,rx:.94,ry:.93},
  {dx:-.31,dy:.12,rx:.66,ry:.7},
  {dx:.27,dy:-.18,rx:.72,ry:.65},
 ].map(l=>{
  const rx=c.rx/100*width*scale*factor,ry=c.ry/100*height*scale*factor;
  const px=x+c.x/100*width*scale+l.dx*rx,py=y+c.y/100*height*scale+l.dy*ry;
  return `radial-gradient(${(rx*l.rx).toFixed(2)}px ${(ry*l.ry).toFixed(2)}px at ${px.toFixed(2)}px ${py.toFixed(2)}px, transparent 48%, rgba(0,0,0,.16) 65%, #000 100%)`;
 }));
 return holes.length?holes.join(','):'linear-gradient(#000, #000)';
}
