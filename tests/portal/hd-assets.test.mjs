import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {MODERN_SHEETS} from '../../taverna/shared/sprites.ts';
test('sprites HD: 561 expressões preservam silhueta e corpo sem retângulos vazios', {timeout:30000}, async()=>{
 let checked=0;
 for(const sheet of MODERN_SHEETS){
  const base=new URL(`../../public/taverna/sprites/${sheet}`,import.meta.url);
  const atlas=JSON.parse(await readFile(new URL(base.href+'.json'),'utf8'));
  const origin=JSON.parse(await readFile(new URL(base.href+'-origem.json'),'utf8'));
  const {data,info}=await sharp(await readFile(new URL(base.href+'.png'))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  function frame(key){const r=atlas.frames[key].frame,buf=Buffer.alloc(r.w*r.h*4);for(let y=0;y<r.h;y++)data.copy(buf,y*r.w*4,((r.y+y)*info.width+r.x)*4,((r.y+y)*info.width+r.x+r.w)*4);return buf;}
  for(const side of ['frente','direita','esquerda']){
   const neutral=frame(side+'-parado-1'),box=origin.headAlignment[side==='frente'?'frente':'perfil'].box;
   const below=Math.round(origin.baseline+(box[1]+box[3]-1217)*origin.scale)+4;
   for(let n=1;n<=11;n++){
    const expression=frame(`${side}-expressao-${n}`);
    for(let i=3;i<neutral.length;i+=4)if(neutral[i]!==expression[i])assert.fail(`${sheet}/${side}/${n}: silhueta mudou no pixel ${i}`);
    assert.deepEqual(expression.subarray(Math.max(0,below)*256*4),neutral.subarray(Math.max(0,below)*256*4),`${sheet}/${side}/${n}: corpo mudou abaixo da cabeça`);
    checked++;
   }
  }
 }
 assert.equal(checked,561);
});
