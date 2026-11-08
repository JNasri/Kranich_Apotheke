# Deployment and operations

## Deployment boundary

Use a maintained Linux host with Docker Engine and Docker Compose v2, enough storage for PostgreSQL and backup staging, and a domain pointing to the host. Hosting can be a VPS, a dedicated machine or a provider that runs persistent containers. Do not use a static site host or an ephemeral filesystem for the database. Arrange host patching, monitoring, encrypted off-host backups and recovery access with the operator.

One Compose project contains one `app`, one `db` and its own named volumes. The `migrate` and `permissions` services are explicit operator jobs. There is no shared tenant database or shared app container in this deployment model. Reuse the same immutable app image for all pharmacies and configure each at runtime. Do not set a global `container_name`, reuse a project name for another pharmacy, or mount another project's data volume.

PostgreSQL has no published host port. The app's port is bound to loopback for local checks or a host reverse proxy. The database network is internal. The public domain reaches the app through Caddy, which overwrites client forwarding headers. Only trusted operators should access Docker or the host: either grants control over the database and secrets.

## Required application integration

The operations files rely on these contracts. Check them before publishing a release:

- `next.config.ts` sets `output: "standalone"` and includes `app/generated/prisma/**/*` in `outputFileTracingIncludes` for all server routes. Prisma runtime dependencies must be traced into standalone output. The Dockerfile also explicitly copies the generated native engine.
- The committed lockfile supports `npm ci`. Root scripts provide `db:generate`, `db:migrate` (`prisma migrate deploy`), `db:seed`, `build` and `test`. The migration image contains the pinned Prisma 6 CLI and seed runner; no deployment command may download an unpinned runner through `npx`.
- `/api/health` is a dynamic, unauthenticated readiness endpoint. It returns 200 only when the database is reachable, 503 otherwise, and no secrets, patient data or database error details. Authentication proxy rules must allow this route. Set `Cache-Control: no-store`.
- All pharmacy selection reads `PHARMACY_SLUG` server-side at request time. Do not inline pharmacy identity through `NEXT_PUBLIC_` variables or freeze it during the image build. Every data access still enforces installation/role scope.
- Migrations create `public."AuditLog"` and exception-raising immutability triggers covering `UPDATE`, `DELETE` and `TRUNCATE`. Schema objects are owned by `apotheke_owner`. Application transaction code writes the appropriate audit record with the business change.
- The env-based seed reads `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters), optional `BOOTSTRAP_ADMIN_NAME`, `PHARMACY_NAME` and `PHARMACY_SLUG`. It has no CLI flags or built-in prompt, no default account/password, and does not reset credentials on rerun.
- Track `.env.example` with an explicit `.gitignore` exception (or a deliberate force-add of this non-secret template). Never unignore actual `.env` files.

The local Next.js deployment, self-hosting, environment-variable and output guides in `node_modules/next/dist/docs/01-app/` were used for the standalone layout. Static assets and `public` are copied explicitly; the runtime listens on `0.0.0.0:3000` and has a 30-second shutdown grace period.

## Build once

Run the application checks before building. Substitute your own registry and immutable release identifiers; these are examples of names, not credentials.

```sh
npm run test
docker build --target runtime --tag registry.example/apotheke:RELEASE .
docker build --target migration --tag registry.example/apotheke-migrations:RELEASE .
```

Build both targets from the same reviewed commit and lockfile, then publish them through your normal registry process. Record the commit and resulting image digests. The build uses a non-secret, unreachable database URL solely to parse Prisma configuration. It must not connect to a production database. No real `.env`, local generated Windows Prisma client, Terraform, private key or backup enters the build context.

The runtime runs as the unprivileged `node` user. The larger migration image contains source and development tools for Prisma and onboarding; do not deploy it as the public app. Local tooling requires Node 22.13 or newer; the Docker build uses the maintained Node 22 Bookworm image. Pin validated base image digests in a controlled release pipeline if reproducible supply-chain pinning is required; the Node 22, PostgreSQL 17 and Caddy 2 tags in this repository receive upstream patches and should be tested before promotion.

## Prepare an installation

Use a unique project name such as `apotheke-example`. Keep its environment file outside the checkout, readable only by its operator. Copy `.env.example` to that protected location and fill all required values. Compose reads it as data; never `source` an env file as shell code.

Generate a separate random value for each of `AUTH_SECRET`, `POSTGRES_PASSWORD`, `DB_OWNER_PASSWORD` and `DB_APP_PASSWORD`. A command such as `openssl rand -hex 32` can generate one value at a time. Do not reuse them between pharmacies. Use literal single-quoted values in the Compose env file if values contain `$` or `#`, following Compose's env-file rules. Never commit the completed file or paste rendered `docker compose config` output, which contains secrets.

Set these non-secret values as well:

| Variable | Meaning |
| --- | --- |
| `PHARMACY_SLUG` | Stable pharmacy identifier, default `apotheke`; matches onboarding |
| `PHARMACY_NAME` | Display name supplied to initial onboarding, default `Apotheke` |
| `PHARMACY_DOMAIN` | Bare public hostname, without `https://` or a path |
| `ACME_EMAIL` | Operator email for certificate issuance |
| `APP_IMAGE` | Released runtime tag or digest |
| `MIGRATION_IMAGE` | Matching migration tag or digest |
| `HTTP_PORT`, `HTTPS_PORT` | Public Caddy ports, normally 80 and 443 |
| `APP_BIND`, `APP_PORT` | Loopback diagnostic/host-proxy binding, normally `127.0.0.1:3000` |

Keep `DATABASE_URL` empty in the production Compose env file: the app and migration entrypoints construct separate encoded URLs from their own role's credentials. App receives only its database password, `AUTH_SECRET` and optional `PIN_LOOKUP_SECRET`; it never receives the bootstrap or migration-owner database secrets. The migration service also receives the stable application keys for the one-off seed/PIN upgrade. `AUTH_URL` is derived from the HTTPS pharmacy domain.

`AUTH_SECRET` must be at least 32 characters. Preserve it across normal restarts and restores: it authenticates sessions and supplies the PIN lookup key when a separate `PIN_LOOKUP_SECRET` is absent. Changing it invalidates sessions and breaks PIN lookup unless a separate stable lookup key is configured. Changing `PIN_LOOKUP_SECRET`, or adding a new one that differs from the previously used auth key, also changes PIN lookup results. Plan session recovery and PIN reset/reindex with the application owner before rotating keys; keep the source keys with protected recovery material.

Set `TRUST_PROXY=1` only behind a proxy that overwrites client forwarding headers. The shipped Caddy configuration does this; an unrelated proxy must be reviewed first. Use `0` for direct/untrusted-proxy access, where the application's throttle uses installation scope rather than trusting arbitrary client IP headers.

The following commands use Bash on the host. Set non-secret shell variables to your installation's values:

```sh
project=apotheke-example
env_file=/etc/apotheke/example.env
dc=(docker compose --project-name "$project" --env-file "$env_file" --file compose.yaml)
"${dc[@]}" --profile ops --profile edge config --quiet
"${dc[@]}" --profile ops pull app migrate db permissions
"${dc[@]}" up -d --wait db
"${dc[@]}" --profile ops run --rm migrate
"${dc[@]}" --profile ops run --rm permissions
read -r -p 'Initial manager username: ' BOOTSTRAP_ADMIN_USERNAME
read -r -p 'Initial manager display name: ' BOOTSTRAP_ADMIN_NAME
read -r -s -p 'Initial manager password (at least 12 characters): ' BOOTSTRAP_ADMIN_PASSWORD
printf '\n'
export BOOTSTRAP_ADMIN_USERNAME BOOTSTRAP_ADMIN_NAME BOOTSTRAP_ADMIN_PASSWORD
"${dc[@]}" --profile ops run --rm \
  -e BOOTSTRAP_ADMIN_USERNAME -e BOOTSTRAP_ADMIN_NAME -e BOOTSTRAP_ADMIN_PASSWORD \
  migrate npm run db:seed
unset BOOTSTRAP_ADMIN_USERNAME BOOTSTRAP_ADMIN_NAME BOOTSTRAP_ADMIN_PASSWORD
"${dc[@]}" --profile edge up -d --wait app caddy
```

The seed runs explicitly once the schema and privileges are ready. The shell `read -s` above provides private input; the seed itself reads only env variables. Compose `run -e NAME` forwards the process variable without putting its value in command arguments or permanently adding it to the app service. Run without shell tracing. On a headless host use your deployment secret manager to inject these variables into this one-off process. Restrict/remove the seed-only secret after use. The services do not auto-seed or auto-migrate on every application restart.

Database initialization creates the bootstrap administrator, `apotheke_owner` migration login and `apotheke_app` application login **only on an empty data directory**. Replacing env values does not rotate existing database role passwords. Existing user databases need a separately reviewed role/ownership migration; do not attach an old volume and assume the initialization script ran. A failed initialization can leave a partial database: inspect it and recover deliberately, without deleting volumes as a shortcut.

## TLS and more than one pharmacy

With `--profile edge`, Caddy serves exactly `PHARMACY_DOMAIN`, obtains/renews certificates and stores certificate state in project volumes. Configure DNS and allow inbound 80/tcp and 443/tcp (443/udp for HTTP/3). The domain must reach these public ports; choosing alternate port numbers alone does not make ACME validation work. Do not expose the diagnostic app binding to the internet. Verify HTTPS before inviting users or pairing devices.

The default edge profile fits one installation per host/public IP. For multiple pharmacies on one host, use a single operator-managed host Caddy with one domain block per pharmacy. Omit each project's `edge` profile and choose a distinct loopback `APP_PORT` (for example 3101 and 3102). Each domain block proxies only its own project port:

```caddyfile
pharmacy-one.example {
    reverse_proxy 127.0.0.1:3101 {
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-Proto {scheme}
        header_up -X-Real-IP
        flush_interval -1
    }
}
pharmacy-two.example {
    reverse_proxy 127.0.0.1:3102 {
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-Proto {scheme}
        header_up -X-Real-IP
        flush_interval -1
    }
}
```

Apply the security headers and body limit from `deployment/Caddyfile` to each host-managed block. A containerized shared proxy needs its own deliberately configured network/upstream arrangement; `127.0.0.1` inside that proxy is not the host. Do not join pharmacy database networks together. When placing another proxy/CDN in front of Caddy, review the trusted-proxy chain explicitly before trusting forwarded client IPs.

## Roll out an update

1. Review migration SQL and compatibility with the current release. Test the new images and a full backup restore in isolation. Record current app/migration digests and the database migration revision.
2. Schedule a maintenance window and change only that installation's image references to the matching new release. Run the deployment script below: it pulls images, stops writes, starts only PostgreSQL, takes a complete backup, migrates, hardens permissions, recreates the app and waits for readiness. Any failed migration or permission step leaves the app stopped.
3. Verify login, pharmacy identity, manager/employee permissions, terminal pairing/clocking and a corresponding audit event. Transfer the backup off host, record the outcome and monitor errors and disk space.

```sh
# Edit APP_IMAGE and MIGRATION_IMAGE in the protected env file first.
bash scripts/deploy.sh "$project" "$env_file" /var/backups/apotheke/example --edge
# Use --host-proxy instead of --edge with an operator-managed host proxy.
"${dc[@]}" ps
```

Use this script for rollouts. A bare `compose up app` only waits for database health and does not run the profiled operations jobs. Concurrent deployments to the same project are unsupported; serialize them through your deployment system. Initial onboarding still uses the explicit sequence above.

The privilege job grants `SELECT, INSERT, UPDATE` on mutable public application tables, only `SELECT, INSERT` on `AuditLog` and `ClockReceipt`, and `DELETE` only on `RateLimitBucket`. `_prisma_migrations` stays inaccessible. It checks audit trigger coverage, ownership, absence of app-role memberships and inability to set `session_replication_role`. Routine execution is revoked from the app/PUBLIC, including global default grants for future owner-created routines. Existing triggers continue invoking their functions; the runtime does not need a direct routine execution grant. New privileged functions, extensions or schemas require deliberate review. Trigger presence is a deployment guard; behavior must also be verified by application/integration tests.

## Roll back

If the previous app is compatible with the current schema, restore the previous app/migration image references and recreate the app. An image rollback does **not** undo database migrations. Prefer additive migrations and a forward fix; do not run `prisma migrate reset`, `db push --force-reset` or speculative reverse SQL against production.

For an incompatible migration, stop writes, preserve the failed database and restore the pre-upgrade backup into a **new** project using [the recovery procedure](backup-restore.md). Validate it with the matching old image before repointing the domain/upstream. Plan reconciliation of any accepted writes since the backup, including audit events. A point-in-time snapshot cannot preserve changes that occurred afterward. Record the recovery outside the restored database as well.

## Restarts, volumes and monitoring

- `docker compose ... restart app` restarts the current container. It keeps database data and does not apply changed env values or new image references. Use `up -d --force-recreate app` for those changes.
- `docker compose ... stop` stops services and retains containers/volumes. `down` removes project containers/networks and retains named volumes. Always pass the correct project and env file.
- **`down -v` deletes the project's database and certificate volumes.** It is not a restart, update, password reset or recovery procedure. None of the supplied scripts runs it. Never prune live Docker volumes blindly.
- Docker health status does not itself restart an unhealthy but running process. Monitor readiness, application errors, database availability, disk usage, certificate renewal, backup age and restore-drill results with an external operator-controlled monitor. Investigate before restarting repeatedly.
- Logs rotate locally. Keep diagnostic output free of credentials, tokens, sensitive request bodies and medical details. Off-host diagnostic logging needs its own access and retention policy.

## Legacy infrastructure

The legacy Terraform directory, including state and key files, was moved intact outside the checkout. See [the implementation notes](implementation.md) for its location. Infrastructure files and secrets are excluded from the image context. No Terraform apply/destroy or external cloud-resource change was performed; archival does not stop cloud resources or their billing.

Before any later teardown, inventory the legacy resources and state with the owner, verify recovery access, and identify what remains in use. Retain state, keys and backups until the separately authorized cloud teardown and recovery checks are complete.

## References

- [Next.js output/standalone deployment](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) and the installed version's local guides.
- [PostgreSQL privileges](https://www.postgresql.org/docs/17/sql-grant.html).
- [Caddy reverse proxy settings](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy).
