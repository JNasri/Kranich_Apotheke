#!/usr/bin/env bash
set -euo pipefail
[[ $# == 4 && ( $4 == --edge || $4 == --host-proxy ) ]] || {
  printf 'Usage: bash scripts/deploy.sh PROJECT ENV_FILE BACKUP_DIRECTORY --edge|--host-proxy\n' >&2
  exit 2
}
source "$(dirname -- "${BASH_SOURCE[0]}")/ops-common.sh"
ops_init "$1" "$2"
backup_directory=$(realpath -m -- "$3")
ops_outside_checkout "$backup_directory"
edge_mode=$4

# Validate/pull before downtime; never build on the production database host.
"${COMPOSE[@]}" --profile ops pull app migrate
if [[ $edge_mode == --edge ]]; then
  "${COMPOSE[@]}" --profile edge pull caddy
fi
"${COMPOSE[@]}" --profile ops --profile edge stop caddy app
"${COMPOSE[@]}" up -d --wait db
bash "$OPS_ROOT/scripts/backup.sh" "$OPS_PROJECT" "$OPS_ENV" "$backup_directory"
# `set -e` intentionally leaves the application stopped on any failed step.
"${COMPOSE[@]}" --profile ops run --rm migrate
"${COMPOSE[@]}" --profile ops run --rm permissions
"${COMPOSE[@]}" up -d --wait --force-recreate app
if [[ $edge_mode == --edge ]]; then
  "${COMPOSE[@]}" --profile edge up -d --wait caddy
fi
printf 'Release ready for project %s. Verify workflows/audit events and transfer the backup off host.\n' "$OPS_PROJECT"
