import test from 'node:test';
import assert from 'node:assert/strict';
import {GET as guildHealth} from '../../src/pages/api/health.ts';
import {GET as siteHealth} from '../../site/src/pages/api/health.ts';
import {releaseMetadata as tavernRelease} from '../../taverna/src/release.ts';

test('health do runtime unificado preserva ok e identifica commit/papel sem consultar serviços ou revelar env',async()=>{
 const previous={...process.env},original=globalThis.fetch;
 try{
  process.env.RELEASE_SHA='a'.repeat(40);process.env.DEPLOYMENT_SLOT='green';
  process.env.PRIVATE_DEPLOY_SECRET='must-never-appear';
  globalThis.fetch=()=>{throw Error('health must not contact services');};
  for(const [handler,role] of [[guildHealth,'site-v2'],[siteHealth,'site-v2']]){
   const response=handler();assert.equal(response.status,200);assert.equal(await response.text(),'ok');
   assert.equal(response.headers.get('x-release-sha'),'a'.repeat(40));
   assert.equal(response.headers.get('x-runtime-role'),role);
   assert.equal(response.headers.get('x-deployment-slot'),'green');
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.ok(Number.isFinite(Date.parse(response.headers.get('x-started-at'))));
   assert.ok(!JSON.stringify([...response.headers]).includes('must-never-appear'));
  }
  const tavern=tavernRelease();assert.equal(tavern.commit,'a'.repeat(40));assert.equal(tavern.role,'guild-tavern');
  assert.equal(tavern.slot,'green');assert.deepEqual(Object.keys(tavern).sort(),['commit','role','slot','startedAt']);
 }finally{globalThis.fetch=original;for(const key of Object.keys(process.env))if(!(key in previous))delete process.env[key];Object.assign(process.env,previous);}
});

test('health não transforma valores de configuração arbitrários em headers',()=>{
 const sha=process.env.RELEASE_SHA,slot=process.env.DEPLOYMENT_SLOT;
 try{
  process.env.RELEASE_SHA='latest\r\nSecret: value';process.env.DEPLOYMENT_SLOT='../../private';
  assert.equal(guildHealth().headers.get('x-release-sha'),'unknown');
  assert.equal(siteHealth().headers.get('x-deployment-slot'),'unassigned');
  assert.equal(tavernRelease().commit,'unknown');assert.equal(tavernRelease().slot,'unassigned');
 }finally{if(sha===undefined)delete process.env.RELEASE_SHA;else process.env.RELEASE_SHA=sha;if(slot===undefined)delete process.env.DEPLOYMENT_SLOT;else process.env.DEPLOYMENT_SLOT=slot;}
});
