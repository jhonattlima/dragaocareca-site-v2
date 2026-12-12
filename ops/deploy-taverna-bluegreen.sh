#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${TAVERNA_DEPLOY_DIR:-/srv/dragaocareca/taverna-standalone}"
COMPOSE=(docker compose -f "$ROOT/ops/docker-compose.taverna.yml")
BASE_ENV="$ROOT/ops/.env"
STATE_DIR="${TAVERNA_STATE_DIR:-$ROOT/state}"
STATE_FILE="$STATE_DIR/taverna-release.env"
[[ $# -eq 1 ]] || { echo 'Usage: TAVERNA_IMAGE=ghcr.io/...@sha256:<digest> deploy-taverna-bluegreen.sh --candidate|--smoke|--promote|--rollback' >&2; exit 64; }
ACTION="$1"; mkdir -p "$STATE_DIR"
health() { local port="$1"; for _ in $(seq 1 40); do curl --fail --silent "http://127.0.0.1:${port}/saude" >/dev/null 2>&1 && return 0; sleep 2; done; return 1; }
candidate_env="$ROOT/ops/.env.candidate"
case "$ACTION" in
  --candidate)
    : "${TAVERNA_IMAGE:?TAVERNA_IMAGE is required}"
    [[ "$TAVERNA_IMAGE" =~ ^ghcr\.io/[^@]+@sha256:[0-9a-f]{64}$ ]] || { echo 'TAVERNA_IMAGE must use a digest'; exit 64; }
    port="${TAVERNA_CANDIDATE_PORT:-18083}"
    sed -E "s|^TAVERNA_IMAGE=.*|TAVERNA_IMAGE=$TAVERNA_IMAGE|; s|^TAVERNA_SLOT=.*|TAVERNA_SLOT=green|; s|^TAVERNA_HTTP_PORT=.*|TAVERNA_HTTP_PORT=$port|" "$BASE_ENV" > "$candidate_env"
    "${COMPOSE[@]}" --env-file "$candidate_env" config --quiet
    "${COMPOSE[@]}" --env-file "$candidate_env" up -d --force-recreate
    health "$port"
    printf 'image=%s\nport=%s\nslot=green\n' "$TAVERNA_IMAGE" "$port" > "$STATE_FILE.candidate"
    ;;
  --smoke)
    [[ -r "$STATE_FILE.candidate" ]] || { echo 'No healthy Taverna candidate recorded'; exit 1; }
    port="$(awk -F= '$1 == "port" {print $2}' "$STATE_FILE.candidate")"; health "$port"
    curl --fail --silent "http://127.0.0.1:${port}/saude" | grep -q '"ok":true'
    ;;
  --promote)
    [[ -r "$STATE_FILE.candidate" ]] || { echo 'No healthy Taverna candidate recorded'; exit 1; }
    cp -f "$BASE_ENV" "$STATE_FILE.previous"
    cp -f "$candidate_env" "$BASE_ENV"
    mv -f "$STATE_FILE.candidate" "$STATE_FILE"
    ;;
  --rollback)
    [[ -r "$STATE_FILE.previous" ]] || { echo 'No previous Taverna release recorded'; exit 1; }
    cp -f "$STATE_FILE.previous" "$BASE_ENV"
    "${COMPOSE[@]}" --env-file "$BASE_ENV" up -d --force-recreate
    ;;
  *) echo 'Unknown action' >&2; exit 64;;
esac
