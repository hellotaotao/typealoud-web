#!/usr/bin/env bash
# Turns on the polish relay (POST /v1/polish) for the linked Vercel project.
# Safe to run again: each step checks what is already there.
#
# Two steps stay manual, because they need the dashboard or a payment:
#   1. Attach an Upstash Redis store (Vercel dashboard > typealoud-web > Storage).
#   2. Buy AI Gateway credits (dashboard, or `vercel buy credits gateway 20`).
# This script then adds IP_HASH_SALT, sets the monthly spend cap, redeploys
# production and checks the endpoint.
#
# Usage: scripts/setup-relay.sh            (cap defaults to $50 a month)
#        BUDGET=100 scripts/setup-relay.sh

set -euo pipefail

cd "$(dirname "$0")/.."

BUDGET="${BUDGET:-50}"
ENDPOINT="https://typealoud.app/v1/polish"

if [[ ! -f .vercel/project.json ]]; then
  echo "This checkout is not linked to Vercel. Run: vercel link --project typealoud-web" >&2
  exit 1
fi
read -r SCOPE PROJECT < <(node -e '
  const p = require("./.vercel/project.json");
  console.log(p.orgId, p.projectName);
')
vc() { vercel --scope "$SCOPE" --non-interactive "$@"; }

vc whoami >/dev/null 2>&1 || { echo "Not logged in. Run: vercel login" >&2; exit 1; }

# Names of the production environment variables (values are never read).
env_names() {
  vc env ls production 2>/dev/null | awk 'NR > 1 { print $1 }'
}

echo "== 1/5 Redis store"
names="$(env_names)"
if grep -qx KV_REST_API_URL <<<"$names" && grep -qx KV_REST_API_TOKEN <<<"$names"; then
  echo "ok: KV_REST_API_URL and KV_REST_API_TOKEN are set"
else
  cat >&2 <<EOF
missing: KV_REST_API_URL / KV_REST_API_TOKEN
Attach a store first: Vercel dashboard > $PROJECT > Storage > Create Database >
Upstash Redis (the free plan is enough) > connect it to $PROJECT with all
environments ticked. Then run this script again.
EOF
  exit 1
fi

echo "== 2/5 IP_HASH_SALT"
if grep -qx IP_HASH_SALT <<<"$names"; then
  echo "ok: already set (left unchanged, so today's counts stay valid)"
else
  vc env add IP_HASH_SALT production --sensitive --value "$(openssl rand -hex 32)" >/dev/null
  echo "added: a random 64-character salt, stored as sensitive"
fi

echo "== 3/5 Monthly AI Gateway budget for $PROJECT: \$$BUDGET"
vc ai-gateway budgets set project "$PROJECT" --limit "$BUDGET" --refresh-period monthly >/dev/null
echo "set. Turn on the 50/75/100% email alerts in the dashboard (AI Gateway > Budgets)."

echo "== 4/5 Redeploy production (picks up the new variables)"
latest="$(vc list "$PROJECT" --environment production --format json 2>/dev/null | node -e '
  let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    const d = JSON.parse(s).deployments.find(x => (x.state ?? x.readyState) === "READY");
    if (d) console.log(d.url);
  });
')"
if [[ -z "$latest" ]]; then
  echo "No ready production deployment found; deploy once with: vercel --prod" >&2
  exit 1
fi
vc redeploy "$latest" --target production >/dev/null
echo "redeployed from $latest"

echo "== 5/5 Check $ENDPOINT"
body='{"text":"我们三点，不对，四点开会","installId":"00000000-0000-4000-8000-000000000000","appVersion":"setup-check"}'
for attempt in 1 2 3; do
  out="$(curl -sS -w $'\n%{http_code}' -X POST "$ENDPOINT" -H 'content-type: application/json' --data "$body" || true)"
  code="${out##*$'\n'}"
  answer="${out%$'\n'*}"
  [[ "$code" == 200 ]] && break
  sleep 5
done
echo "HTTP $code: $answer"
case "$code:$answer" in
  200:*) echo "The relay is on." ;;
  *upstream*) echo "AI Gateway refused the request; usually no credits yet: vercel buy credits gateway 20" >&2; exit 1 ;;
  *budget*) echo "The monthly budget is used up or zero." >&2; exit 1 ;;
  *unavailable*) echo "The store or IP_HASH_SALT is not visible to the deployment yet; check the Redis connection covers Production." >&2; exit 1 ;;
  *) exit 1 ;;
esac
