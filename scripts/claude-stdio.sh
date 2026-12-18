#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
docker_bin=${1:-docker}

start_service() {
  "$docker_bin" compose up -d --no-recreate --wait --wait-timeout 30 concordium </dev/null >&2
}

# Two Claude sessions can both ask Compose to create the first container.
# If a peer won that race, converge on its service and wait for the listener.
if ! start_service; then
  [ -n "$("$docker_bin" compose ps --all --quiet concordium)" ] || exit 1
  start_service
fi

exec "$docker_bin" compose exec -T concordium node dist/server/stdio.js
