# Backups and recovery drills

## What is protected

`scripts/backup.sh` takes a PostgreSQL 17 custom-format **whole-database** dump. It includes `AuditLog` rows, all other application rows, sequences, migration history, constraints, indexes, functions and trigger definitions. It does not filter tables or exclude audit data. PostgreSQL provides a consistent database snapshot for the dump; a request accepted after that snapshot is not in it.

Database roles/passwords, the protected installation env file, release images/digests, DNS/proxy configuration and Caddy certificate volumes are not in the dump. Keep separate protected recovery copies/inventory. Fresh Compose initialization recreates roles using the new installation's secrets, and the restore runs as `apotheke_owner` with ownership/ACL replay disabled. The permission job then reapplies current application grants. Certificates can usually be reissued, but preserve their volumes during ordinary operation to avoid unnecessary issuance and rate limits.

Backups contain personal workforce data and credential/token hashes. Restrict access and encrypt them before off-host transfer. The scripts use a restrictive umask and refuse paths inside the checkout. They do not encrypt, upload or delete old backups. Set an operator-managed schedule, retention, age/failure alerts and off-host storage with independent retention/access controls. Keep at least one copy that compromise of the application host cannot overwrite.

## Create and retain a backup

The scripts require Bash, Docker Compose v2 and GNU coreutils on the Linux host. They take an explicit project and env file, never execute/source `.env`, and do not read the user's local development database URL.

```sh
bash scripts/backup.sh apotheke-example /etc/apotheke/example.env /var/backups/apotheke/example
```

The command prints the completed `.dump` path and writes its `.sha256` sidecar alongside it. A temporary file is removed on failure. A successful archive-header/TOC check is useful but does not prove all data can be restored. Copy both files to protected off-host storage and verify the checksum there. Encrypt using your established backup system; keep recovery keys separately available to the authorized recovery operator.

For a release backup, stop application writes first and keep PostgreSQL running. For routine online backups, record the snapshot time and recovery-point expectation; separately captured live row counts may differ from the archive because writes continue.

## Restore into a new project

Never restore over the running installation. Choose a unique recovery project and a separate protected env file with distinct **database passwords** and loopback app port. Securely retain the source `AUTH_SECRET` and any `PIN_LOOKUP_SECRET`: changing them invalidates sessions and can break PIN lookup. Use the **same `PHARMACY_SLUG` as the source** and the release images that match the archive's schema. Do not route public traffic to the recovery project until verification finishes. Do not enable its Caddy profile during a drill.

Use a clean data volume created by that new Compose project. Start only PostgreSQL. **Do not migrate or seed first:** the archive already contains its schema and migration history.

```sh
restore_project=apotheke-example-drill-20261026
restore_env=/etc/apotheke/example-drill.env
rdc=(docker compose --project-name "$restore_project" --env-file "$restore_env" --file compose.yaml)
"${rdc[@]}" config --quiet
"${rdc[@]}" up -d --wait db
bash scripts/restore.sh "$restore_project" "$restore_env" /var/backups/apotheke/example/ARCHIVE.dump --confirm-empty-project "$restore_project"
```

`restore.sh` requires the matching checksum sidecar, checks that only the destination `db` is running, and refuses a database containing user objects. It performs a single-transaction restore as the migration owner with `--exit-on-error --no-owner --no-acl`. It never runs `--clean`, drops a database, disables triggers or deletes a volume. Schema and data are restored before post-data triggers, as ordered by the complete archive. Only restore trusted archives: schema statements execute SQL during a [PostgreSQL restore](https://www.postgresql.org/docs/17/app-pgrestore.html).

A failed restore rolls back its restore transaction. If the separate permission step fails, keep the app stopped, inspect the error and correct the integration; do not bypass the audit checks. All source data/volumes remain in place. A newly restored historical schema may require its matching hardening script from that release; do not force a current script onto an unsupported old schema.

## Repeatable recovery test and acceptance record

Perform this drill before the first production rollout, after relevant schema/backup changes, and periodically on a separate host to test off-host recovery as well. Record operator, date, source pharmacy/project, image digests, PostgreSQL major version, backup checksum/time, restore duration, expected recovery-point loss and results. A documented command sequence is not evidence of a completed drill.

1. In a disposable source installation, onboard a pharmacy and manager, create an employee, pair a terminal, record clock entries and a request/manager decision. Ensure these generate audit events. Stop application writes, then back up. Preserve the source for comparison.
2. Complete the fresh-project restore above using the same source image versions and pharmacy slug. Do not expose the restored terminal or invite real users during the drill.
3. Compare table row counts and the full audit content with the source snapshot. With writes stopped, run the following SQL on each project's `db` and save the **output**, not credentials. Counts must match and the audit fingerprint must match. The fingerprint is a comparison aid, not a signature or tamper-proof proof; for very large audit tables use a streaming ordered export/hash rather than an in-memory aggregate.

```sh
"${rdc[@]}" exec -T db psql --username=apotheke_admin --dbname=apotheke --no-psqlrc --set ON_ERROR_STOP=1 <<'SQL'
SET TIME ZONE 'UTC';
SELECT 'Pharmacy' AS table_name, count(*) FROM "Pharmacy"
UNION ALL SELECT 'User', count(*) FROM "User"
UNION ALL SELECT 'TimeEntry', count(*) FROM "TimeEntry"
UNION ALL SELECT 'EmployeeRequest', count(*) FROM "EmployeeRequest"
UNION ALL SELECT 'Device', count(*) FROM "Device"
UNION ALL SELECT 'AuditLog', count(*) FROM "AuditLog"
UNION ALL SELECT 'ClockReceipt', count(*) FROM "ClockReceipt"
UNION ALL SELECT 'RateLimitBucket', count(*) FROM "RateLimitBucket"
UNION ALL SELECT '_prisma_migrations', count(*) FROM "_prisma_migrations"
ORDER BY table_name;
SELECT count(*) AS audit_rows, min("occurredAt") AS first_event, max("occurredAt") AS last_event,
       md5(coalesce(string_agg(md5(row_to_json(a)::text), '' ORDER BY id), '')) AS audit_fingerprint
FROM "AuditLog" a;
SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY migration_name;
SELECT tgname, tgenabled, pg_get_triggerdef(oid)
FROM pg_trigger WHERE tgrelid = 'public."AuditLog"'::regclass AND NOT tgisinternal;
SQL
```

4. Confirm the application role's actual privileges over TCP, without putting its password in the command line. The expected results are `false` for owner membership, schema creation, trigger disabling, ordinary table delete, receipt update, audit update/delete/truncate, and migration-history access; `true` for audit select/insert.

```sh
"${rdc[@]}" exec -T db sh -eu -c '
  export PGPASSWORD="$DB_APP_PASSWORD"
  exec psql --host=127.0.0.1 --username=apotheke_app --dbname=apotheke --no-psqlrc --set ON_ERROR_STOP=1
' <<'SQL'
SELECT current_user,
  pg_has_role(current_user, 'apotheke_owner', 'MEMBER') AS owner_membership,
  has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create,
  has_parameter_privilege(current_user, 'session_replication_role', 'SET') AS trigger_disabling,
  has_table_privilege(current_user, 'public."User"', 'DELETE') AS user_delete,
  has_table_privilege(current_user, 'public."ClockReceipt"', 'UPDATE') AS receipt_update,
  has_table_privilege(current_user, 'public."AuditLog"', 'SELECT') AS audit_select,
  has_table_privilege(current_user, 'public."AuditLog"', 'INSERT') AS audit_insert,
  has_table_privilege(current_user, 'public."AuditLog"', 'UPDATE') AS audit_update,
  has_table_privilege(current_user, 'public."AuditLog"', 'DELETE') AS audit_delete,
  has_table_privilege(current_user, 'public."AuditLog"', 'TRUNCATE') AS audit_truncate,
  has_table_privilege(current_user, 'public."_prisma_migrations"', 'SELECT') AS migration_access;
SQL
```

5. On the **isolated drill database only**, verify actual rejected `UPDATE`, `DELETE` and `TRUNCATE` audit statements, `SET ROLE apotheke_owner`, `SET session_replication_role = replica` and migration-history access as `apotheke_app`, not just catalog grants. Also verify each immutability trigger as `apotheke_owner`: use a nonempty fixture audit row and place each attempt in its own `BEGIN; ...; ROLLBACK;` session so an absent trigger still cannot commit a change. For update use `SET summary = summary` on one existing id; for delete use that same fixture id. A row trigger cannot be tested with an empty `WHERE false` result. All three owner attempts must raise the migration's explicit immutable-audit exception. Include the pharmacy foreign-key cascade path: an owner-issued attempt to delete a fixture pharmacy with history must not erase its audit rows. Capture the failures without exporting row content. Do not perform these mutation probes on production.
6. Start only the restored app, bound to the drill loopback port, and check readiness. Access it through a private temporary HTTPS route/SSH tunnel with the intended host settings. Check the correct pharmacy name/slug, manager/employee access, restored time/request data and audit visibility. Pair a dedicated drill terminal and make a new event; confirm it and its new audit record succeed. Avoid touching a real paired device, whose restored token state is a copy of production.

```sh
"${rdc[@]}" up -d --wait app
"${rdc[@]}" ps
```

7. Stop the drill app after the checks. Keep the record and recovery data according to policy. Cleanup of a disposable drill volume is a separately reviewed operation against the verified drill project; the supplied scripts never delete it. A live cutover requires its own maintenance window, domain/proxy change and reconciliation of writes since the backup.

## Validation status of this implementation

An isolated native PostgreSQL 15 verification cluster was actually restarted. All 257 audit rows and their ordered content fingerprint matched before and after that restart. A full custom-format dump was then restored into another isolated database, and its audit count and fingerprint matched as well. The shipped non-owner application grants were also exercised through a real database connection. No migration, seed or restore was run against the user's `.env` database, and no external infrastructure was changed.

The Linux Docker/PostgreSQL 17 recovery procedure above still requires a release-environment drill. On the implementation workstation the Docker engine was unavailable (`dockerDesktopLinuxEngine` named pipe missing), so an actual container image build and complete Compose recovery drill have not been run here. Static Compose and shell checks, a native database restore, and a standalone Node production server do not replace that deployment check.
