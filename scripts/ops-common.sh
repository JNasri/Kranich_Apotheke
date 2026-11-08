#!/usr/bin/env bash
# Source from an operations script; Linux host with Docker Compose v2, Bash,
# GNU coreutils. It never sources an env file as executable shell code.
set -euo pipefail

ops_error() { printf '%s\n' "$*" >&2; exit 1; }

ops_init() {
  local project=$1 env_file=$2
  [[ $project =~ ^[a-z0-9][a-z0-9_-]*$ ]] || ops_error 'Use a lowercase Compose project name.'
  [[ -f $env_file ]] || ops_error 'Environment file not found.'
  command -v docker >/dev/null || ops_error 'Docker is required.'
  command -v sha256sum >/dev/null || ops_error 'GNU sha256sum is required.'
  OPS_ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
  OPS_ENV=$(realpath -- "$env_file")
  OPS_PROJECT=$project
  # Explicit file/project avoids accidentally using another installation.
  COMPOSE=(docker compose --project-name "$OPS_PROJECT" --env-file "$OPS_ENV" --file "$OPS_ROOT/compose.yaml")
  # Do not print `compose config`: its rendered output contains secrets.
  "${COMPOSE[@]}" config --quiet
}

ops_outside_checkout() {
  local candidate=$1
  case "$candidate/" in
    "$OPS_ROOT/"*) ops_error 'Store backups outside the repository.' ;;
  esac
}
