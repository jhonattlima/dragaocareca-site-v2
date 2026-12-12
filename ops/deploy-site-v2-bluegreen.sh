#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${SITE_V2_RUNTIME_DIR:-/srv/dragaocareca/site-v2-runtime}"
CADDY="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/deploy-caddy.sh"
COMPOSE=(docker compose -f "$ROOT/docker-compose.site-v2-bluegreen.yml")
STATE="$ROOT/state/site-v2.env"
fail(){ echo "site-v2 release: $*" >&2; exit 1; }
active_slot(){ grep -Eo 'site-v2-(blue|green):4321' "${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/state/site.caddy" | head -1 | sed 's/site-v2-//;s/:4321//' || true; }
wait_healthy(){ local c="$1"; for _ in $(seq 1 60); do [[ "$(docker inspect --format '{{.State.Health.Status}}' "$c" 2>/dev/null || true)" == healthy ]] && return; sleep 2; done; docker logs --tail 80 "$c" >&2 || true; fail "candidate $c did not become healthy"; }
case "${1:-}" in
 --candidate)
  : "${SITE_V2_IMAGE:?required}"; : "${SITE_V2_SHA:?required}"
  [[ "$SITE_V2_IMAGE" =~ ^ghcr\.io/[^@]+@sha256:[0-9a-f]{64}$ ]] || fail 'image must be pinned by digest'
  active="$(active_slot)"; [[ "$active" == blue ]] && slot=green || slot=blue
  export SITE_V2_IMAGE SITE_V2_SHA
  mkdir -p "$ROOT/state"
  docker pull "$SITE_V2_IMAGE" >/dev/null
  "${COMPOSE[@]}" --profile "$slot" up -d --no-deps "site-v2-$slot"
  container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  got="$(docker exec "$container" node -e 'fetch("http://127.0.0.1:4321/.well-known/release.json").then(r=>r.json()).then(x=>process.stdout.write(x.sha))')"
  [[ "$got" == "$SITE_V2_SHA" ]] || fail "candidate SHA mismatch ($got)"
  printf 'slot=%s\nsha=%s\nprevious=%s\n' "$slot" "$SITE_V2_SHA" "${active:-legacy}" > "$STATE.candidate"
  ;;
 --smoke)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"; container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  docker exec "$container" node -e 'Promise.all(["/api/health","/.well-known/release.json"].map(p=>fetch("http://127.0.0.1:4321"+p).then(r=>{if(!r.ok)process.exitCode=1})))'
  ;;
 --promote)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"
  "$CADDY" --switch-site "$slot"
  got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/.well-known/release.json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).sha))')" || { "$CADDY" --switch-site "${previous:-legacy}"; fail 'public route smoke failed; previous slot restored'; }
  [[ "$got" == "$sha" ]] || { "$CADDY" --switch-site "${previous:-legacy}"; fail "active route served $got instead of $sha; previous slot restored"; }
  mv "$STATE.candidate" "$STATE"
  ;;
 --rollback)
  [[ -r "$STATE" ]] || fail 'no promoted release state'
  source "$STATE"; "$CADDY" --switch-site "${previous:-legacy}"
  ;;
 *) fail 'usage: --candidate|--smoke|--promote|--rollback' ;;
esac
