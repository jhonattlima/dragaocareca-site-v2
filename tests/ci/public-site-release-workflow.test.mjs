import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflowUrl = new URL('../../.github/workflows/public-site-release.yml', import.meta.url);
const guildWorkflowUrl = new URL('../../.github/workflows/guild-release.yml', import.meta.url);
const tavernaWorkflowUrl = new URL('../../.github/workflows/taverna-release.yml', import.meta.url);
const siteReleaseScriptUrl = new URL('../../ops/deploy-site-v2-bluegreen.sh', import.meta.url);
const guildReleaseScriptUrl = new URL('../../ops/deploy-guild-bluegreen.sh', import.meta.url);

test('public Site validates and publishes one immutable SHA-identified image', async () => {
  const workflow = await readFile(workflowUrl, 'utf8');
  assert.match(workflow, /pull_request:[\s\S]*?paths:/);
  assert.match(workflow, /validate:[\s\S]*?run: npm run verify:site-release/);
  assert.match(workflow, /publish:[\s\S]*?needs: validate/);
  assert.match(workflow, /if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /file:\s*\.\/site\/Dockerfile/);
  assert.match(workflow, /build-args: RELEASE_SHA=\$\{\{ github\.sha \}\}/);
  assert.match(workflow, /tags: \$\{\{ env\.REGISTRY \}\}\/\$\{\{ env\.IMAGE_NAME \}\}:\$\{\{ github\.sha \}\}/);
  assert.match(workflow, /subject-digest:\s*\$\{\{ steps\.push\.outputs\.digest \}\}/);
  assert.match(workflow, /IMAGE_DIGEST: \$\{\{ needs\.publish\.outputs\.digest \}\}/);
  assert.match(workflow, /IMAGE="\$\{IMAGE_REPO\}@\$\{IMAGE_DIGEST\}"/);
  assert.match(workflow, /deploy-candidate:[\s\S]*?needs: publish/);
  assert.match(workflow, /smoke-candidate:[\s\S]*?needs: deploy-candidate/);
  assert.match(workflow, /promote:[\s\S]*?needs: \[smoke-candidate\]/);
  assert.match(workflow, /group: dragaocareca-production-route-promotion/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /ops\/deploy-site-v2-bluegreen\.sh/);
  assert.match(workflow, /-o ConnectTimeout=20 -o ConnectionAttempts=3/);
  const script = await readFile(siteReleaseScriptUrl, 'utf8');
  assert.match(script, /python3 -c 'import json,sys/);
  assert.doesNotMatch(script, /curl[^\n]*\| node -e/);
  assert.doesNotMatch(workflow, /\/srv\/dragaocareca\/deploy(?:\/|['"])/);
  assert.doesNotMatch(workflow, /DEPLOY_REPO_TOKEN|dragaocareca-deploy/);
  const refs = [...workflow.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)(?:\s+#.*)?$/gm)].map(([, ref]) => ref);
  for (const ref of refs) assert.match(ref, /^[^@]+@[a-f0-9]{40}$/, `action must use an immutable SHA: ${ref}`);
});

test('Guild has an independent release workflow and shares only route promotion serialization', async () => {
  const workflow = await readFile(guildWorkflowUrl, 'utf8');
  assert.match(workflow, /pull_request:[\s\S]*?paths:/);
  assert.match(workflow, /- 'src\/\*\*'/);
  assert.match(workflow, /- 'Dockerfile'/);
  assert.match(workflow, /validate:[\s\S]*?run: npm run build/);
  assert.match(workflow, /publish:[\s\S]*?needs: validate/);
  assert.match(workflow, /if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /deploy-candidate:[\s\S]*?needs: publish/);
  assert.match(workflow, /smoke-candidate:[\s\S]*?needs: deploy-candidate/);
  assert.match(workflow, /promote:[\s\S]*?needs: \[smoke-candidate\]/);
  assert.match(workflow, /group: dragaocareca-production-route-promotion/);
  assert.match(workflow, /ops\/deploy-guild-bluegreen\.sh/);
  assert.match(workflow, /-o ConnectTimeout=20 -o ConnectionAttempts=3/);
  const script = await readFile(guildReleaseScriptUrl, 'utf8');
  assert.match(script, /python3 -c 'import json,sys/);
  assert.doesNotMatch(script, /curl[^\n]*\| node -e/);
  assert.doesNotMatch(workflow, /dragaocareca-deploy|\/srv\/dragaocareca\/deploy(?:\/|['"])/);
});

test('Site, Guild, and Taverna have path-scoped independent workflows', async () => {
  const site = await readFile(workflowUrl, 'utf8');
  const guild = await readFile(guildWorkflowUrl, 'utf8');
  const taverna = await readFile(tavernaWorkflowUrl, 'utf8');
  assert.match(site, /paths:[\s\S]*- 'site\/\*\*'/);
  assert.doesNotMatch(site, /- 'taverna\/\*\*'/);
  assert.match(guild, /paths:[\s\S]*- 'src\/\*\*'/);
  assert.doesNotMatch(guild, /- 'site\/\*\*'/);
  assert.match(taverna, /paths:[\s\S]*- 'taverna\/\*\*'/);
  assert.doesNotMatch(taverna, /- 'site\/\*\*'/);
});
