import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {radialGesture} from '../shared/radial.ts';
import {GESTURE_KEYS} from '../shared/gestures.ts';

test('roda T: cada direção escolhe uma ação; centro e fora da roda cancelam',()=>{
 for(const [i,key] of GESTURE_KEYS.entries()){
  const a=i/GESTURE_KEYS.length*2*Math.PI-Math.PI/2;
  assert.equal(radialGesture(Math.cos(a)*120,Math.sin(a)*120),key);
 }
 assert.equal(radialGesture(0,0),null);assert.equal(radialGesture(20,20),null);assert.equal(radialGesture(500,0),null);
 assert.ok(GESTURE_KEYS.includes('bravo'));
});

test('laboratório: desativado por padrão e ativado apenas por configuração explícita',()=>{
 const env={...process.env};delete env.TAVERNA_LAB;
 const probe=`import {IS_TAVERNA_LAB} from '${new URL('../shared/lab.ts',import.meta.url).href}';console.log(IS_TAVERNA_LAB)`;
 assert.equal(execFileSync(process.execPath,['--input-type=module','-e',probe],{env,encoding:'utf8'}).trim(),'false');
 assert.equal(execFileSync(process.execPath,['--input-type=module','-e',probe],{env:{...env,TAVERNA_LAB:'1'},encoding:'utf8'}).trim(),'true');
});

test('Galdrim: atlas experimental separado, poses completas, originais rastreados sem substituição',()=>{
 const dir=new URL('../../public/taverna/sprites/',import.meta.url),json=JSON.parse(readFileSync(new URL('galdrim-r08.json',dir),'utf8'));
 const old=JSON.parse(readFileSync(new URL('galdrim.json',dir),'utf8'));
 assert.notEqual(json.meta.image,old.meta.image);
 const png=readFileSync(new URL('galdrim-r08.png',dir));assert.equal(png.readUInt32BE(16),json.meta.size.w);assert.equal(png.readUInt32BE(20),json.meta.size.h);
 for(const side of ['frente','costas','direita','esquerda']){
  for(let n=1;n<=4;n++)assert.ok(json.frames[`${side}-andar-${n}`]);
  for(let n=1;n<=3;n++)assert.ok(json.frames[`${side}-acenar-${n}`]);
  for(let n=1;n<=2;n++)assert.ok(json.frames[`${side}-parado-${n}`]);
 }
 for(const name of ['sentado-frente','sentado-costas','sentado-esquerda','sentado-direita','frente-expressao-8'])assert.ok(json.frames[name]);
 const origin=JSON.parse(readFileSync(new URL('galdrim-r08-origem.json',dir),'utf8'));
 for(const item of origin.sourceHashes){if(!existsSync(`${origin.source}/${item.file}`)){assert.match(item.sha256,/^[a-f0-9]{64}$/);continue;}const bytes=readFileSync(`${origin.source}/${item.file}`);assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256);}
});
