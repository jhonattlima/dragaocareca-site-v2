import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflowUrl = new URL('../../.github/workflows/public-site-release.yml', import.meta.url);
const guildWorkflowUrl = new URL('../../.github/workflows/guild-release.yml', import.meta.url);
const tavernaWorkflowUrl = new URL('../../.github/workflows/taverna-release.yml', import.meta.url);
const siteReleaseScriptUrl = new URL('../../ops/deploy-site-v2-bluegreen.sh', import.meta.url);

test('the unified Site/Guild release validates the whole app and publishes one immutable image', async () => {
  const workflow = await readFile(workflowUrl, 'utf8');
  assert.match(workflow, /pull_request:[\s\S]*?paths:/);
  assert.match(workflow, /- 'src\/\*\*'/);
  assert.match(workflow, /- 'site\/\*\*'/);
  assert.match(workflow, /- 'public\/\*\*'/);
  assert.match(workflow, /validate:[\s\S]*?if: github\.event_name == 'pull_request'/);
  assert.match(workflow, /validate:[\s\S]*?run: npm run verify:site-release/);
  assert.equal([...workflow.matchAll(/run: npm run verify:site-release/g)].length, 1, 'the quality suite runs only in the PR validation job');
  assert.match(workflow, /verify-main-merge:[\s\S]*?pull-requests: read[\s\S]*?commits\/\$\{RELEASE_SHA\}\/pulls[\s\S]*?base\.ref == "main" and \.merged_at != null/);
  assert.match(workflow, /publish:[\s\S]*?needs: \[validate, verify-main-merge\][\s\S]*?if: always\(\) && github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' && needs\.validate\.result == 'skipped' && needs\.verify-main-merge\.result == 'success'/);
  assert.match(workflow, /workflow_dispatch:[\s\S]*?operation:[\s\S]*?type: choice[\s\S]*?release_sha:[\s\S]*?required: true/);
  assert.match(workflow, /file:\s*\.\/Dockerfile/);
  assert.match(workflow, /build-args: RELEASE_SHA=\$\{\{ github\.sha \}\}/);
  assert.match(workflow, /IMAGE_NAME: \$\{\{ github\.repository_owner \}\}\/dragaocareca-site-v2/);
  assert.match(workflow, /deploy-candidate:[\s\S]*?needs: publish/);
  assert.match(workflow, /smoke-candidate:[\s\S]*?needs: deploy-candidate/);
  assert.match(workflow, /promote:[\s\S]*?needs: \[smoke-candidate\]/);
  assert.match(workflow, /name: Free VPS space by retiring the old Site slot when disk is low[\s\S]*?if: success\(\)[\s\S]*?--cleanup-obsolete/);
  assert.match(workflow, /deploy-selected-release:[\s\S]*?if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /--candidate-release/);
  assert.match(workflow, /name: Smoke test selected release candidate[\s\S]*?name: Promote selected release after smoke/);
  assert.match(workflow, /inputs\.operation/);
  assert.match(workflow, /inputs\.release_sha/);
  assert.match(workflow, /group: dragaocareca-production-route-promotion/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /ops\/deploy-site-v2-bluegreen\.sh/);
  const dockerignore = await readFile(new URL('../../.dockerignore', import.meta.url), 'utf8');
  assert.doesNotMatch(dockerignore, /^site\s*$/m, 'unified image must include Site page source');
  assert.match(workflow, /-o ConnectTimeout=20 -o ConnectionAttempts=3/);
  assert.doesNotMatch(workflow, /dragaocareca-deploy|DEPLOY_REPO_TOKEN/);

  const script = await readFile(siteReleaseScriptUrl, 'utf8');
  assert.doesNotMatch(workflow, /docker pull \"\$IMAGE\"/, 'workflow must not pull before the VPS disk preflight');
  assert.match(script, /preflight_disk/);
  assert.match(script, /SITE_V2_MIN_FREE_BYTES:-2684354560/);
  assert.match(script, /preflight_disk\s+docker pull/);
  assert.match(script, /--switch-site-guild/);
  assert.match(script, /--switch-routes/);
  assert.match(script, /smoke-unified-site\.mjs/);
  assert.match(script, /guild_got/);
  assert.match(script, /route_slot site\)" == "\$slot" && "\$\(route_slot guild\)" == "\$slot/);
  assert.match(script, /dragaocareca-guild-v2-\$color/);
  assert.match(script, /SITE_V2_CLEANUP_BELOW_BYTES:-5368709120/);
  assert.match(script, /--candidate-release/);
  assert.match(script, /ensure_current_release_record/);
  assert.match(script, /state\/releases/);
  assert.match(script, /record_promoted_release/);
  assert.match(script, /cannot identify the active immutable image/);
  assert.match(script, /promoted_at=%s\\nrecorded_at=%s\\nresult=promoted/);
  assert.match(script, /SITE_V2_OPERATION must be redeploy or rollback/);
  assert.match(script, /selected rollback target is already the active release/);
  assert.doesNotMatch(script, /docker volume prune|docker rm -v/);
  assert.doesNotMatch(script, /curl[^\n]*\| node -e/);

  const refs = [...workflow.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)(?:\s+#.*)?$/gm)].map(([, ref]) => ref);
  for (const ref of refs) assert.match(ref, /^[^@]+@[a-f0-9]{40}$/, `action must use an immutable SHA: ${ref}`);
});

test('Guild is part of the Site release; Taverna backend remains isolated', async () => {
  await assert.rejects(readFile(guildWorkflowUrl, 'utf8'), { code: 'ENOENT' });
  const site = await readFile(workflowUrl, 'utf8');
  const taverna = await readFile(tavernaWorkflowUrl, 'utf8');
  assert.match(site, /- 'src\/\*\*'/);
  assert.doesNotMatch(site, /- 'taverna\/\*\*'/);
  assert.match(taverna, /paths:[\s\S]*- 'taverna\/\*\*'/);
  assert.doesNotMatch(taverna, /- 'site\/\*\*'/);
  assert.doesNotMatch(taverna, /- 'src\/\*\*'/);
});
