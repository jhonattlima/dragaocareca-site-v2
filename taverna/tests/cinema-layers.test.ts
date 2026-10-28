import test from 'node:test';
import assert from 'node:assert/strict';
import { screenPanels } from '../../src/taverna/screen-panels.ts';

test('projeção: pintura cobre a sala exceto a janela do vídeo, sem frestas ou partes sobrepostas',()=>{
  const bounds={x:10,y:0,w:28,h:32},hole={x:15.6,y:1.43,w:16.7,h:6.55};
  const parts=screenPanels(bounds,hole);
  assert.equal(parts.length,4);
  assert.ok(Math.abs(parts.reduce((sum,p)=>sum+p.w*p.h,0)-(bounds.w*bounds.h-hole.w*hole.h))<1e-9);
  for(let y=.05;y<32;y+=.1)for(let x=10.05;x<38;x+=.1){
    const inside=x>hole.x && x<hole.x+hole.w && y>hole.y && y<hole.y+hole.h;
    const covered=parts.filter(p=>x>p.x && x<p.x+p.w && y>p.y && y<p.y+p.h).length;
    assert.equal(covered,inside?0:1,`${x},${y}`);
  }
});

test('projeção: filme desligado e salas sem tela restauram a pintura inteira; janela é limitada à pintura',()=>{
  const b={x:8,y:0,w:32,h:32};
  assert.deepEqual(screenPanels(b,null),[b]);
  assert.deepEqual(screenPanels(b,{x:80,y:0,w:4,h:4}),[b]);
  const parts=screenPanels(b,{x:6,y:-2,w:10,h:10});
  assert.equal(parts.reduce((n,p)=>n+p.w*p.h,0),32*32-8*8);
  assert.ok(parts.every(p=>p.x>=8 && p.y>=0 && p.x+p.w<=40 && p.y+p.h<=32));
});
