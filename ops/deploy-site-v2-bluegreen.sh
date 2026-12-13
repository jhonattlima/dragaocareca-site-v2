#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${SITE_V2_RUNTIME_DIR:-/srv/dragaocareca/site-v2-runtime}"
CADDY="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/deploy-caddy.sh"
COMPOSE=(docker compose -f "$ROOT/docker-compose.site-v2-bluegreen.yml")
STATE="$ROOT/state/site-v2.env"
CADDY_ROOT="${ADMIN_API_CADDY_RUNTIME_DIR:-/srv/dragaocareca/admin-api-standalone/caddy}/state"
RELEASES="$ROOT/state/releases"
fail(){ echo "site-v2 release: $*" >&2; exit 1; }
valid_sha(){ [[ "${1:-}" =~ ^[a-f0-9]{40}$ ]]; }
valid_image(){ [[ "${1:-}" =~ ^ghcr\.io/[^@[:space:]]+@sha256:[a-f0-9]{64}$ ]]; }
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
  local site_slot guild_slot
  site_slot="$(route_slot site)"
  guild_slot="$(route_slot guild)"
  [[ "$site_slot" == "$slot" && ( "$guild_slot" == "$slot" || "$guild_slot" == "site-$slot" ) ]] || fail 'Site and Guild routes do not both target the promoted slot'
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
start_candidate(){
  local image="$1" sha="$2" operation="${3:-automatic}" previous_site previous_guild active slot container got
  valid_sha "$sha" || fail 'release SHA must be a full 40-character commit SHA'
  valid_image "$image" || fail 'image must be pinned by GHCR digest'
  ensure_current_release_record
  previous_site="$(route_slot site)"; previous_guild="$(route_slot guild)"
  active="$previous_site"; [[ "$active" == blue ]] && slot=green || slot=blue
  export SITE_V2_IMAGE="$image" SITE_V2_SHA="$sha"
  mkdir -p "$ROOT/state"
  preflight_disk
  docker pull "$SITE_V2_IMAGE" >/dev/null
  "${COMPOSE[@]}" --profile "$slot" up -d --no-deps "site-v2-$slot"
  container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  got="$(docker exec "$container" node -e 'fetch("http://127.0.0.1:4321/.well-known/release.json").then(r=>r.json()).then(x=>process.stdout.write(x.sha))')"
  [[ "$got" == "$SITE_V2_SHA" ]] || fail "candidate SHA mismatch ($got)"
  printf 'slot=%s\nsha=%s\nimage=%s\noperation=%s\nprevious_site=%s\nprevious_guild=%s\n' "$slot" "$SITE_V2_SHA" "$SITE_V2_IMAGE" "$operation" "$previous_site" "$previous_guild" > "$STATE.candidate"
}
record_promoted_release(){
  local sha="$1" image="$2" slot="$3" previous_site="$4" previous_guild="$5" promoted_at="${6:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}" record="$RELEASES/$1.env" tmp existing_image existing_sha
  mkdir -p "$RELEASES" || { echo 'site-v2 release: could not create release history directory' >&2; return 1; }
  if [[ -e "$record" ]]; then
    existing_image="$(awk -F= '$1 == "image" { sub(/^[^=]*=/, ""); print; exit }' "$record")"
    existing_sha="$(awk -F= '$1 == "sha" { print $2; exit }' "$record")"
    [[ "$existing_image" == "$image" && "$existing_sha" == "$sha" ]] || { echo "site-v2 release: immutable release $sha already records a different release identity" >&2; return 1; }
    return 0
  fi
  tmp="$record.tmp.$$"
  (umask 077; printf 'sha=%s\nimage=%s\nslot=%s\nprevious_site=%s\nprevious_guild=%s\npromoted_at=%s\nrecorded_at=%s\nresult=promoted\n' "$sha" "$image" "$slot" "$previous_site" "$previous_guild" "$promoted_at" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$tmp") || { rm -f "$tmp"; echo 'site-v2 release: could not write release history record' >&2; return 1; }
  mv "$tmp" "$record" || { rm -f "$tmp"; echo 'site-v2 release: could not publish release history record' >&2; return 1; }
}
assert_release_identity_available(){
  local sha="$1" image="$2" record="$RELEASES/$1.env" existing_image existing_sha
  [[ ! -e "$record" ]] && return 0
  existing_image="$(state_value image "$record")"
  existing_sha="$(state_value sha "$record")"
  [[ "$existing_image" == "$image" && "$existing_sha" == "$sha" ]] || fail "immutable release $sha already records a different release identity"
}
state_value(){ awk -F= -v key="$1" '$1 == key { sub(/^[^=]*=/, ""); print; exit }' "$2" 2>/dev/null || true; }
valid_route_ref(){ [[ "${1:-}" =~ ^(blue|green|legacy|site-blue|site-green|unknown)$ ]]; }
ensure_current_release_record(){
  local current_sha current_slot current_image current_container previous_site previous_guild image_id
  [[ -r "$STATE" ]] || return 0
  current_sha="$(state_value sha "$STATE")"
  current_slot="$(state_value slot "$STATE")"
  valid_sha "$current_sha" || return 0
  [[ "$current_slot" == blue || "$current_slot" == green ]] || return 0
  [[ ! -r "$RELEASES/$current_sha.env" ]] || return 0
  current_image="$(state_value image "$STATE")"
  current_container="dragaocareca-site-v2-$current_slot"
  if ! valid_image "$current_image"; then
    current_image="$(docker inspect --format '{{.Config.Image}}' "$current_container" 2>/dev/null || true)"
  fi
  if ! valid_image "$current_image"; then
    image_id="$(docker inspect --format '{{.Image}}' "$current_container" 2>/dev/null || true)"
    current_image="$(docker image inspect --format '{{index .RepoDigests 0}}' "$image_id" 2>/dev/null || true)"
  fi
  valid_image "$current_image" || fail "cannot identify the active immutable image for release $current_sha; refusing deployment without rollback metadata"
  previous_site="$(state_value previous_site "$STATE")"; previous_guild="$(state_value previous_guild "$STATE")"
  valid_route_ref "${previous_site:-unknown}" && valid_route_ref "${previous_guild:-unknown}" || fail 'active release has invalid previous route metadata'
  record_promoted_release "$current_sha" "$current_image" "$current_slot" "${previous_site:-unknown}" "${previous_guild:-unknown}" unknown
  echo "site-v2 release: preserved current release $current_sha in the immutable release history"
}
case "${1:-}" in
 --candidate)
  : "${SITE_V2_IMAGE:?required}"; : "${SITE_V2_SHA:?required}"
  start_candidate "$SITE_V2_IMAGE" "$SITE_V2_SHA"
  ;;
 --candidate-release)
  : "${SITE_V2_RELEASE_SHA:?required}"
  valid_sha "$SITE_V2_RELEASE_SHA" || fail 'release SHA must be a full 40-character commit SHA'
  record="$RELEASES/$SITE_V2_RELEASE_SHA.env"
  [[ -r "$record" ]] || fail "release $SITE_V2_RELEASE_SHA is not in the promoted release history"
  target_sha="$(state_value sha "$record")"
  target_image="$(state_value image "$record")"
  [[ "$target_sha" == "$SITE_V2_RELEASE_SHA" ]] || fail 'release history SHA mismatch'
  valid_image "$target_image" || fail 'recorded release has an invalid image digest'
  case "${SITE_V2_OPERATION:-redeploy}" in
    redeploy) operation=redeploy ;;
    rollback)
      operation=rollback
      [[ -r "$STATE" ]] || fail 'no currently promoted release to roll back from'
      active_sha="$(state_value sha "$STATE")"
      [[ "$active_sha" != "$target_sha" ]] || fail 'selected rollback target is already the active release'
      ;;
    *) fail 'SITE_V2_OPERATION must be redeploy or rollback' ;;
  esac
  start_candidate "$target_image" "$target_sha" "$operation"
  ;;
 --smoke)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"; container="dragaocareca-site-v2-$slot"; wait_healthy "$container"
  docker exec -e SITE_SMOKE_SHA="$sha" "$container" node scripts/smoke-unified-site.mjs
  ;;
 --promote)
  [[ -r "$STATE.candidate" ]] || fail 'no candidate state'
  source "$STATE.candidate"
  valid_sha "$sha" && valid_image "$image" || fail 'candidate release identity is invalid'
  [[ "$slot" == blue || "$slot" == green ]] || fail 'candidate slot is invalid'
  valid_route_ref "$previous_site" && valid_route_ref "$previous_guild" || fail 'candidate previous-route metadata is invalid'
  state_tmp="$STATE.promote.tmp"
  state_backup="$STATE.promote.previous"
  assert_release_identity_available "$sha" "$image"
  had_previous_state=0
  if [[ -r "$STATE" ]]; then cp "$STATE" "$state_backup"; had_previous_state=1; fi
  (umask 077; printf 'slot=%s\nsha=%s\nimage=%s\nprevious_site=%s\nprevious_guild=%s\npromoted_at=%s\nresult=promoted\n' "$slot" "$sha" "$image" "$previous_site" "$previous_guild" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$state_tmp")
  "$CADDY" --switch-site-guild "$slot"
  got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail 'public route smoke failed; previous Site and Guild routes restored'; }
  guild_got="$(curl --fail --silent --show-error --max-time 30 https://dragaocareca.com/guilda/.well-known/release.json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("sha", ""))')" || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail 'Guild route smoke failed; previous Site and Guild routes restored'; }
  [[ "$got" == "$sha" && "$guild_got" == "$sha" ]] || { "$CADDY" --switch-routes "$previous_site" "$previous_guild"; fail "active routes served site=$got guild=$guild_got instead of $sha; previous routes restored"; }
  if ! mv "$state_tmp" "$STATE"; then
    "$CADDY" --switch-routes "$previous_site" "$previous_guild"
    fail 'could not persist active release state; previous routes restored'
  fi
  if ! record_promoted_release "$sha" "$image" "$slot" "$previous_site" "$previous_guild"; then
    "$CADDY" --switch-routes "$previous_site" "$previous_guild"
    if [[ "$had_previous_state" == 1 ]]; then mv "$state_backup" "$STATE"; else rm -f "$STATE"; fi
    fail 'could not persist immutable release metadata; previous routes restored'
  fi
  [[ "$had_previous_state" != 1 ]] || rm -f "$state_backup"
  rm -f "$STATE.candidate"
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
 *) fail 'usage: --candidate|--candidate-release|--smoke|--promote|--rollback|--cleanup-obsolete' ;;
esac
