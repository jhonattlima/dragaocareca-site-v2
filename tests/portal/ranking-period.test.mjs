import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { period, supportDays }=require('../../pocketbase/pb_hooks/lib/ranking-period.js');
test('semana de Brasília começa domingo e inclui sábado, atravessando o ano',()=>{
  const range=period('week','','',Date.parse('2027-01-01T12:00:00Z'));
  assert.equal(range.start,'2026-12-27');assert.equal(range.end,'2027-01-02');
  assert.equal(range.from,'2026-12-27 03:00:00.000Z');assert.equal(range.until,'2027-01-03 03:00:00.000Z');
  assert.equal(period('week','','',Date.parse('2026-10-25T02:59:59Z')).start,'2026-10-18');
  assert.equal(period('week','','',Date.parse('2026-10-25T03:00:00Z')).start,'2026-10-25');
});
test('mensal trata fevereiro bissexto e anual inclui o ano todo',()=>{
  assert.equal(period('month','','',Date.parse('2028-02-15T12:00:00Z')).end,'2028-02-29');
  assert.equal(period('year','','',Date.parse('2026-10-24T12:00:00Z')).end,'2026-12-31');
});
test('intervalo personalizado inclui o último dia e rejeita datas inválidas',()=>{
  assert.equal(period('custom','2026-10-01','2026-10-24').until,'2026-10-25 03:00:00.000Z');
  for(const [a,b] of [['2026-02-30','2026-03-01'],['','2026-03-01'],['2026-10-25','2026-10-24']]) assert.throws(()=>period('custom',a,b));
});
test('apoio conta dias do recorte sem duplicar sobreposições nem contar o futuro',()=>{
  const range=period('custom','2026-10-18','2026-10-31');
  assert.equal(supportDays([{start_date:'2026-10-01',end_date:'2026-10-20'},{start_date:'2026-10-19',end_date:''}],range,Date.parse('2026-10-24T12:00:00Z')),7);
  assert.equal(supportDays([{start_date:'2026-11-01',end_date:''}],range,Date.parse('2026-10-24T12:00:00Z')),0);
});
