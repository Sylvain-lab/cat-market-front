#!/usr/bin/env bash
set -euo pipefail

URL="${1:?missing healthcheck url}"
EXPECTED_SHA="${2:-}"
MAX_RETRIES="${MAX_RETRIES:-30}"
SLEEP_SEC="${SLEEP_SEC:-2}"

derive_fallback_urls() {
    local url="$1"
    echo "$url"
    if [[ "$url" == */api/health ]]; then
        echo "${url%/api/health}/health"
    elif [[ "$url" == */health ]]; then
        echo "${url%/health}/api/health"
    else
        echo "${url%/}/api/health"
        echo "${url%/}/health"
    fi
}

fetch() {
    local url="$1"
    local tmp
    tmp="$(mktemp)"
    local code
    code="$(curl -sS -o "$tmp" -w "%{http_code}" "$url" || echo "000")"
    local body=""
    if [ -s "$tmp" ]; then
        body="$(cat "$tmp")"
    fi
    rm -f "$tmp"
    printf '%s\n' "$code" "$body"
}

for ((i=1; i<=MAX_RETRIES; i++)); do
    last_code="000"
    for candidate in $(derive_fallback_urls "$URL" | awk '!seen[$0]++'); do
        mapfile -t resp < <(fetch "$candidate")
        code="${resp[0]:-000}"
        body="${resp[1]:-}"
        last_code="$code"
        if [[ "$code" != "200" ]]; then
            continue
        fi
        if [[ -n "$body" ]]; then
            compact="$(printf '%s' "$body" | tr -d ' \n\r\t')"
            if printf '%s' "$compact" | grep -q '"status":"ok"'; then
                if [[ -z "$EXPECTED_SHA" ]] || printf '%s' "$compact" | grep -q "\"git_sha\":\"$EXPECTED_SHA\""; then
                    echo "Healthcheck ok: $candidate"
                    exit 0
                fi
            fi
        fi
    done
    echo "Waiting for healthy service ($i/$MAX_RETRIES), last_http_code=$last_code..."
    sleep "$SLEEP_SEC"
done

echo "Healthcheck failed: $URL"
exit 1
