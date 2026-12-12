#!/usr/bin/env bash
set -Eeuo pipefail
BASE_URL=""; SITE_SHA=""; GUILD_SHA=""
while (($#)); do
  case "$1" in
    --base-url) BASE_URL="${2:?}"; shift 2 ;;
    --site-sha) SITE_SHA="${2:?}"; shift 2 ;;
    --guild-sha) GUILD_SHA="${2:?}"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 64 ;;
  esac
done
[[ "$BASE_URL" =~ ^https://[^/]+$ ]] || { echo 'base URL must be an https origin' >&2; exit 64; }
[[ "$SITE_SHA" =~ ^[0-9a-f]{40}$ && "$GUILD_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo 'expected 40-character Site and Guild SHAs are required' >&2; exit 64; }
check_status(){ local url="$1" expected="$2" got; got="$(curl --silent --show-error --location --max-time 25 -o /dev/null -w '%{http_code}' "$url")"; [[ "$got" == "$expected" ]] || { echo "$url returned HTTP $got (expected $expected)" >&2; return 1; }; }
check_sha(){ local url="$1" expected="$2" got; got="$(curl --fail --silent --show-error --max-time 25 -H 'Cache-Control: no-cache' "$url" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).sha??""))')"; [[ "$got" == "$expected" ]] || { echo "$url serves SHA $got (expected $expected)" >&2; return 1; }; }
check_status "$BASE_URL/" 200
check_status "$BASE_URL/apoio" 200
check_status "$BASE_URL/guilda" 200
check_status "$BASE_URL/membros/" 200
check_status "$BASE_URL/login" 200
check_status "$BASE_URL/taverna" 200
check_sha "$BASE_URL/.well-known/release.json" "$SITE_SHA"
check_sha "$BASE_URL/guilda/.well-known/release.json" "$GUILD_SHA"
check_status https://admin.dragaocareca.com/login 200
check_status https://api.dragaocareca.com/health 200
check_status https://feed.dragaocareca.com/ 200
check_status "$BASE_URL/media/podcast-cover.jpeg" 200
check_status "$BASE_URL/analytics/script.js" 200
printf 'Production route checks passed. Site=%s Guild=%s\n' "$SITE_SHA" "$GUILD_SHA"
