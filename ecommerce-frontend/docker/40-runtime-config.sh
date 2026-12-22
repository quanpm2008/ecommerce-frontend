#!/bin/sh
# Runs from the nginx image's /docker-entrypoint.d before nginx starts: writes the SPA's runtime settings
# (src/services/runtimeConfig.ts) from the container environment. Unset values fall back to the build-time VITE_* ones.
set -eu

json_string() {
  printf '"%s"' "$(printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
}

target=/usr/share/nginx/html/runtime-config.js
{
  printf 'window.__RUNTIME_CONFIG__ = {'
  printf '"apiBaseUrl":%s,' "$(json_string "${API_BASE_URL:-}")"
  printf '"mediaPublicBaseUrl":%s' "$(json_string "${MEDIA_PUBLIC_BASE_URL:-}")"
  printf '}\n'
} > "$target"
echo "runtime-config: apiBaseUrl=${API_BASE_URL:-<build default>} mediaPublicBaseUrl=${MEDIA_PUBLIC_BASE_URL:-<build default>}"
