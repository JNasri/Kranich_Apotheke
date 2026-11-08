#!/usr/bin/env bash
set -euo pipefail
[[ $# == 5 && $4 == --confirm-empty-project && $1 == "$5" ]] || {
  printf 'Usage: bash scripts/restore.sh NEW_PROJECT ENV_FILE ARCHIVE --confirm-empty-project NEW_PROJECT\n' >&2
  exit 2
}
source "$(dirname -- "${BASH_SOURCE[0]}")/ops-common.sh"
ops_init "$1" "$2"
archive=$(realpath -- "$3")
ops_outside_checkout "$archive"
[[ -f $archive && -f $archive.sha256 ]] || ops_error 'Archive and its .sha256 sidecar are required.'
read -r expected_checksum _ < "$archive.sha256"
[[ $expected_checksum =~ ^[a-fA-F0-9]{64}$ ]] || ops_error 'Invalid SHA-256 sidecar.'
actual_checksum=$(sha256sum -- "$archive")
[[ ${actual_checksum%% *} == "$expected_checksum" ]] || ops_error 'Backup checksum mismatch.'

# No app, proxy or operations job may be running during a restore. Start ONLY
# `db` in a new project; never migrate/seed before restoring a complete dump.
running_services=$("${COMPOSE[@]}" --profile ops --profile edge ps --status running --services)
while IFS= read -r service; do
  [[ -z $service || $service == db ]] || ops_error "Stop service '$service' before restoring."
done <<< "$running_services"
[[ $running_services == db ]] || ops_error 'Start only the new project database first.'

object_count=$("${COMPOSE[@]}" exec -T db sh -eu -c '
  export PGPASSWORD="$DB_OWNER_PASSWORD"
  exec psql --host=127.0.0.1 --username=apotheke_owner --dbname="$POSTGRES_DB" --no-psqlrc --tuples-only --no-align --set ON_ERROR_STOP=1
' <<'SQL'
SELECT
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%')
  + (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname NOT IN ('pg_catalog', 'information_schema'))
  + (SELECT count(*) FROM pg_namespace WHERE nspname NOT IN ('public', 'pg_catalog', 'information_schema') AND nspname NOT LIKE 'pg_toast%' AND nspname NOT LIKE 'pg_temp%');
SQL
)
[[ $object_count == 0 ]] || ops_error 'Restore refused: destination contains database objects. Use a fresh project/volume.'

# No --clean, DROP, --disable-triggers or superuser restore. A failed restore
# transaction rolls back. Never restore an untrusted dump: schema SQL executes.
"${COMPOSE[@]}" exec -T db sh -eu -c '
  export PGPASSWORD="$DB_OWNER_PASSWORD"
  exec pg_restore --host=127.0.0.1 --username=apotheke_owner --dbname="$POSTGRES_DB" --no-owner --no-acl --exit-on-error --single-transaction
' < "$archive"

"${COMPOSE[@]}" --profile ops run --rm permissions
printf 'Restored and hardened project %s. Verify audit history, migrations and isolation before starting app.\n' "$OPS_PROJECT"
