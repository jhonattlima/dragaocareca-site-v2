#!/usr/bin/env bash
set -Eeuo pipefail
DEPLOY_DIR="${SITE_V2_DEPLOY_DIR:-/srv/dragaocareca/deploy}"
COMPOSE=(docker compose -f "$DEPLOY_DIR/docker-compose.yml" -f "$DEPLOY_DIR/docker-compose.site-v2-bluegreen.yml")
STATE_DIR="${SITE_V2_STATE_DIR:-$DEPLOY_DIR/../backups/release-state}"
STATE_FILE="$STATE_DIR/site-v2-bluegreen.env"
CONFIG="$DEPLOY_DIR/caddy/Caddyfile.production"
[[ $# -eq 1 ]] || { echo "Usage: SITE_V2_IMAGE=ghcr.io/...@sha256:<digest> $0 --candidate|--smoke|--promote|--rollback" >&2; exit 64; }
ACTION="$1"; mkdir -p "$STATE_DIR"
candidate_health() { local id="$1"; for _ in $(seq 1 40); do [[ "$(docker inspect --format '{{.State.Health.Status}}' "$id" 2>/dev/null || true)" == healthy ]] && return 0; sleep 2; done; docker logs "$id" >&2 || true; return 1; }
case "$ACTION" in
  --candidate)
    : "${SITE_V2_IMAGE:?SITE_V2_IMAGE must be an immutable GHCR digest reference}"
    [[ "$SITE_V2_IMAGE" =~ ^ghcr\.io/[^@]+@sha256:[0-9a-f]{64}$ ]] || { echo 'SITE_V2_IMAGE must use a digest'; exit 64; }
    export SITE_V2_IMAGE SITE_V2_SLOT=blue
    "${COMPOSE[@]}" config --quiet
    docker pull "$SITE_V2_IMAGE"
    "${COMPOSE[@]}" up -d --no-deps site-v2-candidate
    id="$(${COMPOSE[@]} ps -q site-v2-candidate)"; candidate_health "$id"
    docker exec "$id" node -e 'fetch("http://127.0.0.1:4321/api/health").then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))'
    printf 'image=%s\ncontainer=%s\nslot=blue\n' "$SITE_V2_IMAGE" "$id" > "$STATE_FILE.candidate"
    ;;
  --promote)
    [[ -r "$STATE_FILE.candidate" ]] || { echo 'No healthy candidate recorded'; exit 1; }
    cp -f "$STATE_FILE.candidate" "$STATE_FILE.previous"
    sed -i 's/reverse_proxy frontend:4321/reverse_proxy site-v2-candidate:4321/' "$CONFIG"
    edge="$(docker compose -f "$DEPLOY_DIR/docker-compose.yml" ps -q caddy)"
    docker exec "$edge" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
    docker exec "$edge" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
    mv -f "$STATE_FILE.candidate" "$STATE_FILE"
    ;;
  --smoke)
    [[ -r "$STATE_FILE.candidate" ]] || { echo 'No healthy candidate recorded'; exit 1; }
    id="$(awk -F= '$1 == "container" {print $2}' "$STATE_FILE.candidate")"
    [[ -n "$id" ]] || { echo 'Candidate container identity is missing'; exit 1; }
    candidate_health "$id"
    docker exec "$id" node -e 'fetch("http://127.0.0.1:4321/api/health").then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))'
    ;;
  --rollback)
    [[ -r "$STATE_FILE.previous" ]] || { echo 'No previous Site V2 route recorded'; exit 1; }
    sed -i 's/reverse_proxy site-v2-candidate:4321/reverse_proxy frontend:4321/' "$CONFIG"
    edge="$(docker compose -f "$DEPLOY_DIR/docker-compose.yml" ps -q caddy)"
    docker exec "$edge" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
    docker exec "$edge" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
    ;;
  *) echo 'Unknown action' >&2; exit 64;;
esac
