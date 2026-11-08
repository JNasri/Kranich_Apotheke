#!/usr/bin/env bash
set -euo pipefail
[[ $# == 3 ]] || { printf 'Usage: bash scripts/backup.sh PROJECT ENV_FILE BACKUP_DIRECTORY\n' >&2; exit 2; }
source "$(dirname -- "${BASH_SOURCE[0]}")/ops-common.sh"
ops_init "$1" "$2"
umask 077
backup_dir=$(realpath -m -- "$3")
ops_outside_checkout "$backup_dir"
mkdir -p -- "$backup_dir"
backup_dir=$(realpath -- "$backup_dir")
ops_outside_checkout "$backup_dir"
archive="$backup_dir/${OPS_PROJECT}-$(date -u +%Y%m%dT%H%M%SZ)-${RANDOM}.dump"
partial=$(mktemp "$backup_dir/.backup-XXXXXXXX")
trap 'rm -f -- "$partial"' EXIT

# Entire database: includes AuditLog, identities, terminal pairing state,
# migration history, sequences, constraints and trigger definitions. No filters.
"${COMPOSE[@]}" exec -T db sh -eu -c '
  export PGPASSWORD="$POSTGRES_PASSWORD"
  exec pg_dump --host=127.0.0.1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --format=custom --no-owner --no-acl
' > "$partial"

# A TOC parse detects an incomplete/unreadable archive header, but a restore
# drill is still required to prove recoverability of the full archive.
"${COMPOSE[@]}" exec -T db pg_restore --list < "$partial" > /dev/null
mv -- "$partial" "$archive"
(cd -- "$backup_dir" && sha256sum -- "$(basename -- "$archive")" > "$(basename -- "$archive").sha256")
printf '%s\n' "$archive"
