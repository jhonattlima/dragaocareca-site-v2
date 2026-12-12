#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${GUILD_RUNTIME_DIR:-/srv/dragaocareca/guild-runtime}"
CADDY="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/deploy-caddy.sh"
COMPOSE=(docker compose -f "$ROOT/docker-compose.guild-bluegreen.yml")
STATE="$ROOT/state/guild.env"
fail(){ echo "guild release: $*" >&2; exit 1; }
active_slot(){ grep -Eo 'guild-v2-(blue|green):4321' "${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/state/guild.caddy" | head -1 | sed 's/guild-v2-//;s/:4321//' || echo legacy; }
wait_healthy(){ local c="$1"; for _ in $(seq 1 60); do [[ "$(docker inspect --format '{{.State.Health.Status}}' "$c" 2>/dev/null || true)" == healthy ]] && return; sleep 2; done; docker logs --tail 80 "$c" >&2 || true; fail "candidate $c did not become healthy"; }
case "${1:-}" in
 --candidate)
  : "${GUILD_IMAGE:?required}"; : "${GUILD_SHA:?required}"
  [[ "$GUILD_IMAGE" =~ ^ghcr\.io/[^@]+@sha256:[0-9a-f]{64}$ ]] || fail 'image must be pinned by digest'
  active="$(active_slot)"; [[ "$active" == blue ]] && slot=green || slot=blue
  export GUILD_IMAGE GUILD_SHA
  mkdir -p "$ROOT/state"; docker pull "$GUILD_IMAGE" >/dev/null
  "${COMPOSE[@]}" --profile "$slot" up -d --no-deps "guild-v2-$slot"
  container="dragaocareca-guild-v2-$slot"; wait_healthy "$container"
  got="$(docker exec "$container" node -e 'fetch("http://127.0.0.1:4321/.well-known/release.json").then(r=>r.json()).then(x=>process.stdout.write(x.sha))')"
  [[ "$got" == "$GUILD_SHA" ]] || fail "candidate SHA mismatch ($got)"
  printf 'slot=%s\nsha=%s\nprevious=%s\n' "$slot" "$GUILD_SHA" "${active:-legacy}" > "$STATE.candidate"
  ;;
 --smoke)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'; source "$STATE.candidate"
  container="dragaocareca-guild-v2-$slot"; wait_healthy "$container"
  got="$(docker exec "$container" node -e 'fetch("http://127.0.0.1:4321/.well-known/release.json").then(r=>r.json()).then(x=>process.stdout.write(x.sha))')"
  [[ "$got" == "$sha" ]] || fail "candidate SHA mismatch ($got)"
  ;;
 --promote)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'; source "$STATE.candidate"
  "$CADDY" --switch-guild "$slot"
  got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/guilda/.well-known/release.json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).sha))')" || { "$CADDY" --switch-guild "$previous"; fail 'public Guild route smoke failed; previous slot restored'; }
  [[ "$got" == "$sha" ]] || { "$CADDY" --switch-guild "$previous"; fail "active route served $got instead of $sha; previous slot restored"; }
  mv "$STATE.candidate" "$STATE"
  ;;
 --rollback)
  [[ -r "$STATE" ]] || fail 'no promoted release state'; source "$STATE"; "$CADDY" --switch-guild "$previous"
  ;;
 *) fail 'usage: --candidate|--smoke|--promote|--rollback' ;;
esac
