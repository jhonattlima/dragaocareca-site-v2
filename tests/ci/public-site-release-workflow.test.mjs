import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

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
  assert.match(workflow, /verify-main-merge:[\s\S]*?pull-requests: read[\s\S]*?checks: read[\s\S]*?commits\/\$\{RELEASE_SHA\}\/pulls[\s\S]*?base\.ref == "main" and \.merged_at != null[\s\S]*?commits\/\$\{pull_request_head\}\/check-runs[\s\S]*?Validate public Site V2/);
  assert.match(workflow, /publish:[\s\S]*?needs: \[validate, verify-main-merge\][\s\S]*?if: always\(\) && github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' && needs\.validate\.result == 'skipped' && needs\.verify-main-merge\.result == 'success'/);
  assert.match(workflow, /workflow_dispatch:[\s\S]*?operation:[\s\S]*?type: choice[\s\S]*?release_sha:[\s\S]*?required: true/);
  assert.match(workflow, /file:\s*\.\/Dockerfile/);
  assert.match(workflow, /build-args: RELEASE_SHA=\$\{\{ github\.sha \}\}/);
  assert.match(workflow, /IMAGE_NAME: \$\{\{ github\.repository_owner \}\}\/dragaocareca-site-v2/);
  assert.match(workflow, /deploy-candidate:[\s\S]*?needs: publish[\s\S]*?if: always\(\) && needs\.publish\.result == 'success'/);
  assert.match(workflow, /smoke-candidate:[\s\S]*?needs: deploy-candidate[\s\S]*?if: always\(\) && needs\.deploy-candidate\.result == 'success'/);
  assert.match(workflow, /promote:[\s\S]*?needs: \[smoke-candidate\][\s\S]*?if: always\(\) && needs\.smoke-candidate\.result == 'success'/);
  assert.match(workflow, /name: Free VPS space by retiring the old Site slot when disk is low[\s\S]*?if: success\(\)[\s\S]*?--cleanup-obsolete/);
  const cleanupJob = workflow.match(/- name: Free VPS space by retiring the old Site slot when disk is low([\s\S]*?)(?=\n  deploy-selected-release:)/)?.[1] ?? '';
  assert.match(cleanupJob, /printf '%s\\n' \"\$VPS_KNOWN_HOSTS\" > \"\$RUNNER_TEMP\/known_hosts\"/);
  assert.match(cleanupJob, /chmod 600 \"\$RUNNER_TEMP\/known_hosts\"/);
  assert.doesNotMatch(cleanupJob, /install -m 600 <\(/, 'cleanup must not rely on a process-substitution file for known_hosts');
  assert.match(workflow, /deploy-selected-release:[\s\S]*?if: always\(\) && github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /--candidate-release/);
  const manualCandidateJob = workflow.match(/- name: Start candidate from recorded digest([\s\S]*?)(?=\n      - name: Smoke test selected release candidate)/)?.[1] ?? '';
  assert.match(manualCandidateJob, /printf '%s\\n' "\$GHCR_READ_TOKEN" "\$SITE_V2_RELEASE_SHA" "\$SITE_V2_OPERATION"[\s\S]*?cat <<'REMOTE'[\s\S]*?docker login ghcr\.io/);
  assert.match(manualCandidateJob, /\| ssh[\s\S]*?'read -r GHCR_READ_TOKEN; read -r SITE_V2_RELEASE_SHA; read -r SITE_V2_OPERATION; export GHCR_READ_TOKEN SITE_V2_RELEASE_SHA SITE_V2_OPERATION; bash -s'/);
  assert.doesNotMatch(manualCandidateJob, /^\s*read -r GHCR_READ_TOKEN/m, 'the remote wrapper must consume the three data lines before bash reads the script');
  const handoff = spawnSync('bash', ['-c', 'read -r GHCR_READ_TOKEN; read -r SITE_V2_RELEASE_SHA; read -r SITE_V2_OPERATION; export GHCR_READ_TOKEN SITE_V2_RELEASE_SHA SITE_V2_OPERATION; bash -s'], {
    encoding: 'utf8',
    input: `dummy-token\n${'a'.repeat(40)}\nredeploy\nprintf '%s %s\\n' "$SITE_V2_RELEASE_SHA" "$SITE_V2_OPERATION"\n`,
  });
  assert.equal(handoff.status, 0, handoff.stderr);
  assert.equal(handoff.stdout, `${'a'.repeat(40)} redeploy\n`);
  assert.match(workflow, /name: Smoke test selected release candidate[\s\S]*?name: Promote selected release after smoke/);
  assert.match(workflow, /inputs\.operation/);
  assert.match(workflow, /inputs\.release_sha/);
  assert.match(workflow, /group: \$\{\{ github\.event_name == 'pull_request' && format\('site-v2-pr-\{0\}', github\.event\.pull_request\.number\) \|\| 'dragaocareca-production-route-promotion' \}\}/);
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
  assert.match(script, /guild_slot.*\|\| \"\$guild_slot\" == \"site-\$slot\"/);
  assert.match(script, /--switch-site-guild/);
  assert.match(script, /--switch-routes/);
  assert.match(script, /smoke-unified-site\.mjs/);
  assert.match(script, /guild_got/);
  assert.match(script, /dragaocareca-guild-v2-\$color/);
  assert.match(script, /SITE_V2_CLEANUP_BELOW_BYTES:-5368709120/);
  assert.match(script, /--candidate-release/);
  assert.doesNotMatch(script, /source "\$record"/);
  assert.match(script, /ensure_current_release_record/);
  assert.match(script, /state\/releases/);
  assert.match(script, /record_promoted_release/);
  assert.match(script, /assert_release_identity_available/);
  assert.match(script, /could not publish release history record/);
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


test('Site cleanup accepts unified Guild routes and still rejects divergent routes', async () => {
  const script = await readFile(siteReleaseScriptUrl, 'utf8');
  const temp = await mkdtemp(join(tmpdir(), 'site-v2-cleanup-test-'));
  const runtime = join(temp, 'runtime');
  const caddy = join(temp, 'caddy');
  const bin = join(temp, 'bin');
  const state = join(runtime, 'state');
  const caddyState = join(caddy, 'state');
  await mkdir(state, { recursive: true });
  await mkdir(caddyState, { recursive: true });
  await mkdir(bin, { recursive: true });
  await writeFile(join(state, 'site-v2.env'), [
    'slot=green',
    'sha=16f3ba10a1d45dfebc4cdc9fd13b4b27379888b6',
    'image=ghcr.io/example/site@sha256:' + 'a'.repeat(64),
  ].join('\n') + '\n');
  await writeFile(join(caddyState, 'site.caddy'), 'reverse_proxy site-v2-green:4321\n');
  await writeFile(join(caddyState, 'guild.caddy'), 'reverse_proxy site-v2-green:4321\n');
  await writeFile(join(bin, 'curl'), String.raw`#!/bin/sh
printf '%s\n' '{"sha":"16f3ba10a1d45dfebc4cdc9fd13b4b27379888b6"}'
`);
  await writeFile(join(bin, 'df'), String.raw`#!/bin/sh
printf '%s\n' 'Filesystem 1-blocks Used Available Capacity Mounted on' 'mock 10000000000 1000000000 9000000000 10% /mock'
`);
  await chmod(join(bin, 'curl'), 0o755);
  await chmod(join(bin, 'df'), 0o755);
  const path = `${bin}:${process.env.PATH}`;
  const runCleanup = () => spawnSync('bash', ['-c', script, 'site-cleanup-test', '--cleanup-obsolete'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: path, SITE_V2_RUNTIME_DIR: runtime, ADMIN_API_CADDY_RUNTIME_DIR: caddy },
  });
  try {
    const unified = runCleanup();
    assert.equal(unified.status, 0, unified.stderr);
    assert.match(unified.stdout, /cleanup: skipped; 9000000000 bytes free/);

    await writeFile(join(caddyState, 'guild.caddy'), 'reverse_proxy site-v2-blue:4321\n');
    const divergent = runCleanup();
    assert.notEqual(divergent.status, 0);
    assert.match(divergent.stderr, /Site and Guild routes do not both target the promoted slot/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
