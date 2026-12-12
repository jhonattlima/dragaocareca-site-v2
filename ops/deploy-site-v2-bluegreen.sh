#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${SITE_V2_RUNTIME_DIR:-/srv/dragaocareca/site-v2-runtime}"
CADDY="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/deploy-caddy.sh"
COMPOSE=(docker compose -f "$ROOT/docker-compose.site-v2-bluegreen.yml")
STATE="$ROOT/state/site-v2.env"
CADDY_ROOT="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/state"
fail(){ echo "site-v2 release: $*" >&2; exit 1; }
preflight_disk(){
  local available minimum
  minimum="${SITE_V2_MIN_FREE_BYTES:-2684354560}"
  [[ "$minimum" =~ ^[0-9]+$ ]] || fail 'SITE_V2_MIN_FREE_BYTES must be an integer byte count'
  available="$(df -PB1 "$ROOT" | awk 'NR == 2 { print $4 }')"
  [[ "$available" =~ ^[0-9]+$ ]] || fail "could not determine free disk space for $ROOT"
  if (( available < minimum )); then
    fail "candidate pull blocked: ${available} bytes free at $ROOT; at least ${minimum} required (override SITE_V2_MIN_FREE_BYTES only after reviewing image/layer capacity)"
  fi
  echo "site-v2 release: disk preflight passed (${available} bytes free; ${minimum} required)"
}
route_slot(){
  local app="$1" target
  target="$(awk '$1 == "reverse_proxy" { print $2; exit }' "$CADDY_ROOT/$app.caddy" 2>/dev/null || true)"
  case "$app:$target" in
    site:site-v2-blue:4321) echo blue ;;
    site:site-v2-green:4321) echo green ;;
    site:site-v2:4321|guild:guild-v2:4321) echo legacy ;;
    guild:site-v2-blue:4321) echo site-blue ;;
    guild:site-v2-green:4321) echo site-green ;;
    guild:guild-v2-blue:4321) echo blue ;;
    guild:guild-v2-green:4321) echo green ;;
    site:site-v2-bluegreen:4321) echo blue ;;
    *) echo legacy ;;
  esac
}
wait_healthy(){ local c="$1"; for _ in $(seq 1 60); do [[ "$(docker inspect --format '{{.State.Health.Status}}' "$c" 2>/dev/null || true)" == healthy ]] && return; sleep 2; done; docker logs --tail 80 "$c" >&2 || true; fail "candidate $c did not become healthy"; }
mark_rollback_retired(){
  local tmp="$STATE.cleanup.tmp"
  awk '!/^rollback_retired=/' "$STATE" > "$tmp"
  printf 'rollback_retired=1\n' >> "$tmp"
  mv "$tmp" "$STATE"
}
retire_unrouted_container(){
  local container="$1" active_image="$2" image_id
  if ! docker inspect "$container" >/dev/null 2>&1; then echo "site-v2 cleanup: $container is already absent"; return 0; fi
  image_id="$(docker inspect --format '{{.Image}}' "$container")"
  docker stop "$container" >/dev/null 2>&1 || true
  docker rm "$container" >/dev/null
  echo "site-v2 cleanup: removed unrouted container $container without deleting volumes"
  if [[ "$image_id" != "$active_image" && -z "$(docker ps -aq --filter "ancestor=$image_id")" ]]; then
    docker image rm "$image_id" >/dev/null 2>&1 || echo "site-v2 cleanup: kept image $image_id because Docker still references it"
  else
    echo "site-v2 cleanup: kept image $image_id because it is shared with the active release or another container"
  fi
}
cleanup_obsolete(){
  local threshold available old container active_container active_image live_sha guild_sha color
  [[ -r "$STATE" ]] || fail 'no promoted Site release state; refusing cleanup'
  [[ ! -r "$STATE.candidate" ]] || fail 'a Site candidate is staged; refusing cleanup'
  # State files are generated locally by this script; never accept operator-provided shell input.
  source "$STATE"
  [[ "${slot:-}" == blue || "${slot:-}" == green ]] || fail 'invalid active Site slot in release state'
  [[ "$(route_slot site)" == "$slot" && "$(route_slot guild)" == "$slot" ]] || fail 'Site and Guild routes do not both target the promoted slot'
  live_sha="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || fail 'public Site release identity check failed'
  guild_sha="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/guilda/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || fail 'public Guild release identity check failed'
  [[ "$live_sha" == "$sha" && "$guild_sha" == "$sha" ]] || fail 'public routes do not serve the promoted release SHA'
  threshold="${SITE_V2_CLEANUP_BELOW_BYTES:-5368709120}"
  [[ "$threshold" =~ ^[0-9]+$ ]] || fail 'SITE_V2_CLEANUP_BELOW_BYTES must be an integer byte count'
  available="$(df -PB1 "$ROOT" | awk 'NR == 2 { print $4 }')"
  [[ "$available" =~ ^[0-9]+$ ]] || fail "could not determine free disk space at $ROOT"
  if (( available >= threshold )); then echo "site-v2 cleanup: skipped; ${available} bytes free (threshold ${threshold})"; return 0; fi
  old=blue; [[ "$slot" == blue ]] && old=green
  container="dragaocareca-site-v2-$old"
  active_container="dragaocareca-site-v2-$slot"
  active_image="$(docker inspect --format '{{.Image}}' "$active_container")"
  retire_unrouted_container "$container" "$active_image"
  # These are the retired standalone Guild slots from before Guild became part
  # of this Site runtime. Both public routes were verified above to target Site.
  for color in blue green; do retire_unrouted_container "dragaocareca-guild-v2-$color" "$active_image"; done
  mark_rollback_retired
  echo "site-v2 cleanup: obsolete Site/Guild runtimes retired; no bind mounts or volumes were deleted"
}
case "${1:-}" in
 --candidate)
  : "${SITE_V2_IMAGE:?required}"; : "${SITE_V2_SHA:?required}"
  [[ "$SITE_V2_IMAGE" =~ ^ghcr\.io/[^@]+@sha256:[0-9a-f]{64}$ ]] || fail 'image must be pinned by digest'
  previous_site="$(route_slot site)"; previous_guild="$(route_slot guild)"
  active="$previous_site"; [[ "$active" == blue ]] && slot=green || slot=blue
  export SITE_V2_IMAGE SITE_V2_SHA
  mkdir -p "$ROOT/state"
  preflight_disk
  docker pull "$SITE_V2_IMAGE" >/dev/null
  "${COMPOSE[@]}" --profile "$slot" up -d --no-deps "site-v2-$slot"
  container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  got="$(docker exec "$container" node -e 'fetch("http://127.0.0.1:4321/.well-known/release.json").then(r=>r.json()).then(x=>process.stdout.write(x.sha))')"
  [[ "$got" == "$SITE_V2_SHA" ]] || fail "candidate SHA mismatch ($got)"
  printf 'slot=%s\nsha=%s\nprevious_site=%s\nprevious_guild=%s\n' "$slot" "$SITE_V2_SHA" "$previous_site" "$previous_guild" > "$STATE.candidate"
  ;;
 --smoke)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"; container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  docker exec -e SITE_SMOKE_SHA="$sha" "$container" node scripts/smoke-unified-site.mjs
  ;;
 --promote)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"
  "$CADDY" --switch-site-guild "$slot"
  got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail 'public route smoke failed; previous Site and Guild routes restored'; }
  guild_got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/guilda/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail 'Guild route smoke failed; previous Site and Guild routes restored'; }
  [[ "$got" == "$sha" && "$guild_got" == "$sha" ]] || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail "active routes served site=$got guild=$guild_got instead of $sha; previous routes restored"; }
  mv "$STATE.candidate" "$STATE"
  ;;
 --rollback)
  [[ -r "$STATE" ]] || fail 'no promoted release state'
  source "$STATE"
  [[ "${rollback_retired:-0}" != 1 ]] || fail 'the previous slot was retired after a successful low-disk promotion; deploy its immutable release again to roll back'
  previous_site="${previous_site:-${previous:-legacy}}"
  previous_guild="${previous_guild:-legacy}"
  "$CADDY" --switch-routes "$previous_site" "$previous_guild"
  ;;
 --cleanup-obsolete)
  cleanup_obsolete
  ;;
 *) fail 'usage: --candidate|--smoke|--promote|--rollback|--cleanup-obsolete' ;;
esac
