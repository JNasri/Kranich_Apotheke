# E-Apotheke

An installable web application for a pharmacy's employee time tracking, requests and manager administration. Each pharmacy runs its own application and PostgreSQL database from the same release image. `PHARMACY_SLUG` selects that installation's pharmacy and defaults to `apotheke`; it is not a substitute for database isolation.

Managers and employees use the browser or install the PWA from their browser's install menu. A shared clock terminal is a browser paired by a manager with a short-lived code. There is no native mobile app. Clocking requires an online server confirmation; there is no offline saving or queue. See [the user guide](docs/user-guide.md).

The public `/` welcome page presents Kranich Apotheke for the portfolio demo, with links to `/login` and `/terminal`. It does not query or expose employee records. The workspace keeps its configurable pharmacy identity; the example onboarding configuration uses `PHARMACY_NAME=Kranich Apotheke`.

The application is for workforce administration. Do not enter patient data, diagnoses, symptoms or medical documents. Sick leave records should contain dates and the minimum administrative information, without a diagnosis.

## Local setup

Use Node.js 22.13 or newer within the supported Node 22 line, npm and a disposable PostgreSQL development database. Never run development migrations or seeds against a live installation.

```sh
npm ci
cp .env.example .env
```

Edit `.env`: set `DATABASE_URL` to the development database, set a random `AUTH_SECRET`, and choose `PHARMACY_SLUG`. URL-encode database credentials in a manually written URL. No credentials are supplied in this repository.

```sh
npm run db:generate
npm run db:migrate
```

The seed reads environment variables; it has no command-line flags or built-in password prompt. In Bash/Git Bash, collect the initial manager credentials without putting the password in shell history:

```sh
read -r -p 'Initial manager username: ' BOOTSTRAP_ADMIN_USERNAME
read -r -p 'Initial manager display name: ' BOOTSTRAP_ADMIN_NAME
read -r -s -p 'Initial manager password (at least 12 characters): ' BOOTSTRAP_ADMIN_PASSWORD
printf '\n'
export BOOTSTRAP_ADMIN_USERNAME BOOTSTRAP_ADMIN_NAME BOOTSTRAP_ADMIN_PASSWORD
npm run db:seed
unset BOOTSTRAP_ADMIN_USERNAME BOOTSTRAP_ADMIN_NAME BOOTSTRAP_ADMIN_PASSWORD
npm run dev
```

Set `PHARMACY_NAME` and `PHARMACY_SLUG` in the local environment file for the desired pharmacy. The seed preserves existing manager passwords and upgrades legacy employee codes. It requires a unique initial password of at least 12 characters when no active manager exists. Do not put the password in Git, a screenshot or a support ticket. Production uses the one-off credential forwarding in [the deployment guide](docs/deployment.md).

Keep `AUTH_SECRET` stable: it authenticates sessions and is the PIN lookup key when `PIN_LOOKUP_SECRET` is absent. Rotation requires a deliberate session/PIN recovery plan; it is not a routine restart step.

The root npm scripts provide:

| Script               | Purpose                                                         |
| -------------------- | --------------------------------------------------------------- |
| `dev`                | Local Next.js development server                                |
| `build`              | Production build                                                |
| `start`              | Local production server after a build                           |
| `test`               | Application checks supplied by the project                      |
| `test:e2e`           | Real-browser manager, employee, terminal and security workflows |
| `lint` / `typecheck` | Static source checks                                            |
| `db:generate`        | Generate the Prisma 6 client in `app/generated/prisma`          |
| `db:migrate`         | Apply committed migrations with `prisma migrate deploy`         |
| `db:seed`            | Explicit, generic pharmacy/manager onboarding                   |

`npm run build` generates the Prisma client automatically before compiling Next.js, so a clean checkout can build without committed generated files. It still needs a syntactically valid `DATABASE_URL` for Prisma configuration; database migrations and onboarding remain explicit deployment steps.

When authoring new migrations, use a disposable development database and Prisma's development workflow. Review the resulting SQL before committing it. Production uses committed migrations only.

## Verification

`npm test` runs unit checks. To include the PostgreSQL integration suite, set `TEST_DATABASE_URL` to a dedicated **localhost** database whose name ends in `_verify` or `_test`, and apply the committed migrations to that database first. The integration fixtures roll back their business changes. Do not point this variable at an installation containing real users.

For browser workflows, install the test browser with `npx playwright install chromium`. Run a separate app against that same disposable database, onboard a synthetic manager, and set `E2E_BASE_URL`, `TEST_DATABASE_URL` and `E2E_MANAGER_PASSWORD` in the test process before `npm run test:e2e`. `E2E_MANAGER_USERNAME` defaults to `manager`. The browser suite creates synthetic employees, requests, attendance, devices and audit records; it intentionally retains them in the disposable database. Tests refuse non-localhost targets. Keep test credentials in the process environment rather than committed files.

## Production

Follow [deployment and rollout](docs/deployment.md), then [backup and restore](docs/backup-restore.md). They cover a Linux Docker host, separate application/migration credentials, per-domain Caddy HTTPS and a separate Compose project for every pharmacy. The runtime starts the standalone `server.js`; `npm start` is for a normal local build.

Read [the audit boundary](docs/audit.md) before making security or retention claims. Audit records are append-only for the restricted application role. A database owner or host administrator can still change the database; keep encrypted, independently retained off-host backups.

The legacy Terraform directory was preserved in an archive outside this checkout. No cloud resources were changed or destroyed. [Implementation notes](docs/implementation.md) give the archive location, features, audit coverage, verification and remaining release limits.
