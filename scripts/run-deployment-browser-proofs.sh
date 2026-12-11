#!/usr/bin/env bash
# Reproducible browser proofs.
#
#   DATABASE_URL=... REDIS_URL=... bash website/scripts/run-deployment-browser-proofs.sh http
#   DATABASE_URL=... REDIS_URL=... bash website/scripts/run-deployment-browser-proofs.sh tls
#
# `http` is the CI/default path: Chromium, cookie refresh in a normal HTTP build,
# mismatch and CORS proofs. `tls` is the WebKit release proof: it generates a
# throwaway certificate, starts the two local TLS proxies, builds the web app
# against the HTTPS API, and runs the cookie matrix plus access-token expiry on
# Pixel Chromium and iPhone WebKit. Ports live in cookie-matrix.config.json.
#
# Requires backend dist (`npm run build`), website deps, and Playwright browsers.
# It starts and stops its own API/web/proxy processes; do not point it at a
# shared environment.
set -euo pipefail

MODE="${1:-http}"
case "$MODE" in
  http | tls) ;;
  *)
    echo "usage: $0 [http|tls]" >&2
    exit 2
    ;;
esac

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND="$ROOT/backend"
WEBSITE="$ROOT/website"
PORTS="$(node -e "const p=require(process.argv[1]); process.stdout.write([p.webPort,p.apiPort,p.tlsWebPort,p.tlsApiPort].join(' '))" "$WEBSITE/cookie-matrix.config.json")"
read -r WEB_LISTEN_PORT API_LISTEN_PORT TLS_WEB_PORT TLS_API_PORT <<<"$PORTS"

if [ "$MODE" = "tls" ]; then
  WEB_ORIGIN="https://localhost:${TLS_WEB_PORT}"
  API_ORIGIN="https://localhost:${TLS_API_PORT}"
  API_BASE="${API_ORIGIN}/api/v1"
  COOKIE_MATRIX_MODE="tls"
else
  WEB_ORIGIN="http://localhost:${WEB_LISTEN_PORT}"
  API_ORIGIN="http://localhost:${API_LISTEN_PORT}"
  API_BASE="${API_ORIGIN}/api/v1"
  COOKIE_MATRIX_MODE="http"
fi

API_PID=""
WEB_PID=""
TLS_API_PROXY_PID=""
TLS_WEB_PROXY_PID=""
TLS_DIR="$ROOT/.deployment-proof-tls"

export DATABASE_URL="${DATABASE_URL:?DATABASE_URL is required}"
export REDIS_URL="${REDIS_URL:?REDIS_URL is required}"
export JWT_SECRET="${JWT_SECRET:-test-only-jwt-secret-that-is-long-enough-0001}"
export MAIL_TRANSPORT="${MAIL_TRANSPORT:-file}"
export MAIL_DIR="${MAIL_DIR:-$BACKEND/.e2e-mail}"
export NODE_ENV="${NODE_ENV:-test}"
export RATE_LIMITS_DISABLED="${RATE_LIMITS_DISABLED:-1}"
mkdir -p "$MAIL_DIR"

# A clean checkout has no installed packages, Prisma client, backend build or
# Playwright browser. Keep those prerequisites in this entrypoint so CI and a
# fresh local checkout run the same proof instead of two drifting setups.
prepare_checkout() {
  if [ ! -d "$BACKEND/node_modules" ]; then
    echo "[setup] installing backend dependencies"
    (cd "$BACKEND" && npm ci)
  fi
  if [ ! -d "$WEBSITE/node_modules" ]; then
    echo "[setup] installing web dependencies"
    (cd "$WEBSITE" && npm ci)
  fi
  if [ ! -f "$BACKEND/dist/server.js" ]; then
    echo "[setup] generating Prisma client and building backend"
    (cd "$BACKEND" && npx prisma generate && npm run build)
  fi
  local engines=(chromium)
  if [ "$MODE" = "tls" ]; then engines+=(webkit); fi
  echo "[setup] ensuring Playwright engines (${engines[*]}) and database schema"
  (cd "$WEBSITE" && npx playwright install "${engines[@]}")
  (cd "$BACKEND" && npx prisma migrate deploy)
}

stop_tree() {
  local pid="$1"
  if [ -z "$pid" ]; then return 0; fi
  if command -v taskkill >/dev/null 2>&1; then
    taskkill //F //T //PID "$pid" >/dev/null 2>&1 || true
  else
    kill "$pid" 2>/dev/null || true
  fi
  for _ in $(seq 1 25); do
    if ! kill -0 "$pid" 2>/dev/null; then return 0; fi
    sleep 0.2
  done
}

stop_port() {
  local port="$1" pid=""
  if command -v taskkill >/dev/null 2>&1; then
    pid=$(netstat -ano | grep ":${port} " | grep LISTENING | awk '{print $5}' | head -1 || true)
    if [ -n "$pid" ]; then taskkill //F //T //PID "$pid" >/dev/null 2>&1 || true; fi
  elif command -v fuser >/dev/null 2>&1; then
    fuser -k "${port}/tcp" >/dev/null 2>&1 || true
  fi
}

stop_api() {
  if [ -n "${API_PID:-}" ]; then
    stop_tree "$API_PID"
    API_PID=""
  fi
  stop_port "$API_LISTEN_PORT"
}

stop_web() {
  if [ -n "${WEB_PID:-}" ]; then
    stop_tree "$WEB_PID"
    WEB_PID=""
  fi
  stop_port "$WEB_LISTEN_PORT"
}

stop_proxies() {
  if [ -n "${TLS_API_PROXY_PID:-}" ]; then
    stop_tree "$TLS_API_PROXY_PID"
    TLS_API_PROXY_PID=""
  fi
  if [ -n "${TLS_WEB_PROXY_PID:-}" ]; then
    stop_tree "$TLS_WEB_PROXY_PID"
    TLS_WEB_PROXY_PID=""
  fi
  stop_port "$TLS_API_PORT"
  stop_port "$TLS_WEB_PORT"
}

cleanup() {
  stop_api
  stop_web
  stop_proxies
  rm -rf "$TLS_DIR"
}
trap cleanup EXIT INT TERM

wait_for() {
  local url="$1" name="$2" pid="$3"
  for _ in $(seq 1 90); do
    if curl -kfsS "$url" >/dev/null 2>&1; then return 0; fi
    if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
      echo "$name exited before becoming healthy"
      return 1
    fi
    sleep 1
  done
  echo "$name did not become healthy at $url"
  return 1
}

start_proxies() {
  [ "$MODE" = "tls" ] || return 0
  mkdir -p "$TLS_DIR"
  if ! command -v openssl >/dev/null 2>&1; then
    echo "openssl is required for the TLS/WebKit proof" >&2
    exit 1
  fi
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout "$TLS_DIR/key.pem" -out "$TLS_DIR/cert.pem" -days 2 \
    -subj '//CN=localhost' \
    -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' >/dev/null 2>&1

  TLS_KEY="$TLS_DIR/key.pem" TLS_CERT="$TLS_DIR/cert.pem" \
    TARGET_PORT="$API_LISTEN_PORT" LISTEN_PORT="$TLS_API_PORT" \
    node "$WEBSITE/scripts/cookie-matrix-proxy.mjs" \
    >"$ROOT/.deployment-proof-proxy-api.log" 2>&1 &
  TLS_API_PROXY_PID=$!

  TLS_KEY="$TLS_DIR/key.pem" TLS_CERT="$TLS_DIR/cert.pem" \
    TARGET_PORT="$WEB_LISTEN_PORT" LISTEN_PORT="$TLS_WEB_PORT" \
    node "$WEBSITE/scripts/cookie-matrix-proxy.mjs" \
    >"$ROOT/.deployment-proof-proxy-web.log" 2>&1 &
  TLS_WEB_PROXY_PID=$!
}

start_api() {
  local cookie_mode="$1" cors_origin="$2" log_suffix="$3" access_ttl="${4:-15m}"
  stop_port "$API_LISTEN_PORT"
  (
    cd "$BACKEND"
    exec env PORT="$API_LISTEN_PORT" PUBLIC_WEB_URL="$WEB_ORIGIN" PUBLIC_API_URL="$API_BASE" \
      CORS_ORIGIN="$cors_origin" AUTH_REFRESH_COOKIE="$cookie_mode" \
      REFRESH_ROTATION_GRACE_SECONDS=2 JWT_ACCESS_EXPIRES_IN="$access_ttl" \
      node dist/server.js
  ) >"$ROOT/.deployment-proof-api-${log_suffix}.log" 2>&1 &
  API_PID=$!
  wait_for "http://127.0.0.1:${API_LISTEN_PORT}/api/health" "API (${log_suffix})" "$API_PID" || {
    cat "$ROOT/.deployment-proof-api-${log_suffix}.log"
    exit 1
  }
}

build_web() {
  local expected="${1:-}" label="$2"
  rm -rf "$WEBSITE/.next"
  (
    cd "$WEBSITE"
    NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT="$expected" \
      NEXT_PUBLIC_SITE_URL="$WEB_ORIGIN" \
      ALLOW_LOCALHOST_SITE_URL=1 \
      NEXT_PUBLIC_API_URL="$API_BASE" \
      NEXT_PUBLIC_API_ORIGIN="$API_ORIGIN" \
      ALLOW_HTTP_LOCALHOST=1 \
      npm run build
  ) >"$ROOT/.deployment-proof-web-build-${label}.log" 2>&1 || {
    cat "$ROOT/.deployment-proof-web-build-${label}.log"
    exit 1
  }
}

start_web() {
  stop_port "$WEB_LISTEN_PORT"
  (
    cd "$WEBSITE"
    exec env ALLOW_LOCALHOST_SITE_URL=1 ALLOW_HTTP_LOCALHOST=1 \
      NEXT_PUBLIC_SITE_URL="$WEB_ORIGIN" NEXT_PUBLIC_API_URL="$API_BASE" \
      NEXT_PUBLIC_API_ORIGIN="$API_ORIGIN" \
      node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$WEB_LISTEN_PORT"
  ) >"$ROOT/.deployment-proof-web.log" 2>&1 &
  WEB_PID=$!
  wait_for "http://127.0.0.1:${WEB_LISTEN_PORT}" "web" "$WEB_PID" || {
    cat "$ROOT/.deployment-proof-web.log"
    exit 1
  }
  if [ "$MODE" = "tls" ]; then
    wait_for "https://127.0.0.1:${TLS_WEB_PORT}" "web TLS proxy" "$TLS_WEB_PROXY_PID" || {
      cat "$ROOT/.deployment-proof-proxy-web.log"
      exit 1
    }
  fi
}

run_playwright() {
  local config="$1"
  shift
  (
    cd "$WEBSITE"
    PLAYWRIGHT_BASE_URL="$WEB_ORIGIN" COOKIE_MATRIX_MODE="$COOKIE_MATRIX_MODE" \
      ACCESS_TOKEN_TTL_SECONDS="${ACCESS_TOKEN_TTL_SECONDS:-}" \
      REFRESH_ROTATION_GRACE_SECONDS=2 npx playwright test --config="$config" "$@"
  )
}

run_cookie_matrix() {
  local label="$1"
  build_web "" "$label"
  start_web
  start_api 1 "$WEB_ORIGIN" "$label"
  # The expiry case skips here; it needs the short-TTL API profile below.
  run_playwright playwright.cookie.config.ts
  stop_api

  # Restart only the API with expired access tokens. The web build is unchanged;
  # a real request after expiry must mint a new access token from the cookie.
  start_api 1 "$WEB_ORIGIN" "${label}-expiry" 8s
  ACCESS_TOKEN_TTL_SECONDS=8 run_playwright playwright.cookie.config.ts -g "access-token expiry"
  stop_api
  stop_web
}

run_http() {
  echo "[cookie] HTTP/Chromium lifecycle matrix and short-TTL expiry/realtime"
  run_cookie_matrix normal

  echo "[mismatch] API cookie-on, web build expects body"
  build_web body mismatch-body
  start_web
  start_api 1 "$WEB_ORIGIN" mismatch-body
  run_playwright playwright.mismatch.config.ts
  stop_api
  stop_web

  echo "[mismatch] API body, web build expects cookie"
  build_web cookie mismatch-cookie
  start_web
  start_api 0 "$WEB_ORIGIN" mismatch-cookie
  run_playwright playwright.mismatch.config.ts
  stop_api
  stop_web

  echo "[cors] reachable API rejects the untrusted origin"
  build_web "" cors
  start_web
  start_api 1 "http://localhost:9999" cors
  run_playwright playwright.cors.config.ts
  stop_api

  echo "[cors] the rejection spec fails when the API is stopped"
  if run_playwright playwright.cors.config.ts; then
    echo "The CORS spec passed with the API stopped; it cannot prove a browser rejection"
    exit 1
  fi
  stop_web
}

run_tls() {
  echo "[tls] Pixel Chromium + iPhone WebKit cookie matrix and expiry/realtime"
  start_proxies
  run_cookie_matrix tls
  stop_proxies
}

prepare_checkout

if [ "$MODE" = "tls" ]; then
  run_tls
else
  run_http
fi

echo "DEPLOYMENT_BROWSER_PROOFS=PASS (${MODE})"
