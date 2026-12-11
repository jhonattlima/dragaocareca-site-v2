import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflowUrl = new URL('../../.github/workflows/public-site-release.yml', import.meta.url);
const tavernaWorkflowUrl = new URL('../../.github/workflows/taverna-release.yml', import.meta.url);
const portalWorkflowUrl = new URL('../../.github/workflows/portal-guilda.yml', import.meta.url);

test('public site release validates main before publishing one immutable site image', async () => {
  const workflow = await readFile(workflowUrl, 'utf8');

  assert.match(workflow, /push:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /validate-public-site:/);
  assert.match(workflow, /publish-public-site:[\s\S]*?needs:\s*validate-public-site/);
  assert.match(workflow, /run: npm ci\s+\- name: Install locked site runtime dependencies/);
  assert.match(workflow, /run: npm ci --prefix site/);
  assert.match(workflow, /npm run verify:site-release/);
  assert.match(workflow, /context:\s*\./);
  assert.match(workflow, /file:\s*\.\/site\/Dockerfile/);
  assert.match(workflow, /tags:\s*\|[\s\S]*\$\{\{\s*github\.sha\s*\}\}/);
  assert.match(workflow, /subject-digest:\s*\$\{\{\s*steps\.push\.outputs\.digest\s*\}\}/);

  assert.doesNotMatch(workflow, /(?:^|:)\s*(?:latest|main)\s*$/m);
  const artifactPipeline = workflow.slice(0, workflow.indexOf('  deploy-site:'));
  assert.doesNotMatch(artifactPipeline, /(?:ssh|vps|production[_-]?(?:host|key|user)|environment:\s*production)/i);

  const actionRefs = [...workflow.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)(?:\s+#.*)?$/gm)].map(([, ref]) => ref);
  assert.ok(actionRefs.length >= 5, 'workflow should declare checkout and Docker publication actions');
  for (const ref of actionRefs) {
    assert.match(ref, /^[^@]+@[a-f0-9]{40}$/, `action must use a full immutable SHA: ${ref}`);
  }

  const validateJob = workflow.slice(workflow.indexOf('validate-public-site:'), workflow.indexOf('publish-public-site:'));
  assert.match(validateJob, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(validateJob, /packages:\s*write|attestations:\s*write|id-token:\s*write/);

  const publishJob = workflow.slice(workflow.indexOf('publish-public-site:'));
  assert.match(publishJob, /packages:\s*write/);
  assert.match(publishJob, /attestations:\s*write/);
  assert.match(publishJob, /id-token:\s*write/);
});

test('legacy portal workflow keeps PR/manual coverage without duplicating post-merge release', async () => {
  const workflow = await readFile(portalWorkflowUrl, 'utf8');

  assert.match(workflow, /pull_request:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /push:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /docker\/build-push-action/);
});

test('site pipeline is ordered and isolated from Guilda and Taverna', async () => {
  const workflow = await readFile(workflowUrl, 'utf8');

  assert.match(workflow, /deploy-site:[\s\S]*needs:\s*publish-public-site/);
  assert.match(workflow, /smoke-test:[\s\S]*needs:\s*deploy-site/);
  assert.match(workflow, /blue-green-route-switch:[\s\S]*needs:\s*smoke-test/);
  assert.match(workflow, /environment:\s*production/);
  assert.match(workflow, /GHCR_READ_TOKEN/);
  assert.match(workflow, /VPS_HOST/);
  assert.match(workflow, /ops\/deploy-site-v2-bluegreen\.sh/);
  assert.doesNotMatch(workflow, /DEPLOY_REPO_TOKEN|dragaocareca-deploy/);
  assert.doesNotMatch(workflow, /docker compose[^\n]*(?:api|bot|admin-web|guild|tavern)/i);
  assert.match(workflow, /name:\s*Deploy Site V2 candidate/);
  assert.match(workflow, /name:\s*Smoke test Site V2 candidate/);
  assert.match(workflow, /name:\s*Blue-green route switch/);
});

test('site and Taverna pipelines activate only for their own paths', async () => {
  const site = await readFile(workflowUrl, 'utf8');
  const taverna = await readFile(tavernaWorkflowUrl, 'utf8');
  assert.match(site, /paths:\s*[\s\S]*- 'site\/\*\*'/);
  assert.doesNotMatch(site, /- 'taverna\/\*\*'/);
  assert.match(taverna, /paths:\s*[\s\S]*- 'taverna\/\*\*'/);
  assert.doesNotMatch(taverna, /- 'site\/\*\*'/);
  assert.match(taverna, /validate-taverna:[\s\S]*publish-taverna:[\s\S]*needs:\s*validate-taverna/);
  assert.match(taverna, /file:\s*\.\/taverna\/Dockerfile/);
});
