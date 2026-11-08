# E-Apotheke: implementation and release notes

The application and install manifest are branded **E-Apotheke**, with npm package name `e-apotheke`. The sidebar shows the product name beside the logo, and the top header shows the pharmacy's own name beside the clock.

## Interfaces

- The current interface uses locally hosted Manrope, a 110% rem baseline, larger controls, neutral white surfaces and medium-dark green accents. The palette is shared by branding, hover/focus states, selected items, forms, terminal feedback and notifications. Slogans, decorative eyebrows and redundant helper text have been removed. The font's OFL notice is included in `public/fonts/Manrope-LICENSE.txt`.
- The paired terminal fills the viewport with its employee list on the left and keypad on the right, with no header or footer. The flag-only language menu sits inside the keypad's top-right corner, and inside the pairing card before connection. Names stay on one line, long lists scroll inside their panel, and keys expand with the screen. Landscape checks cover 1024x600 and 1280x800; portrait screens stack the panels.
- `/terminal` places attendance on the left and a masked PIN/keypad on the right. Recognition opens the action dialog; a successful database commit produces confirmation and automatic reset. A paired terminal has no portal navigation. Physical devices still require OS-level kiosk management.
- Manager Home contains three connected count/list widgets: on-duty employees with live elapsed time, pending requests and total active employees eligible for attendance. Lists start with ten rows and expand inline through authenticated, pharmacy-scoped cursor queries. Team management and time corrections live at `/dashboard-admin/team`, with their own navigation item. Employees have a responsive personal time overview, requests and account security. Administrative permission and attendance eligibility are independent, so managers can clock too.
- The portal header shows the pharmacy name, divider and live Berlin `HH:MM:SS` clock, with a flag-only language button and sign-out controls on the right. At widths of 960px or less, the clock and divider hide; the header and its controls stay in one row on phones. Sidebar branding stretches its logo to accommodate a wrapped pharmacy name. Decorative context and profile captions have been removed.
- The portal occupies the viewport with an independently scrolling content area. Header and navigation remain in place on desktop and mobile; the employee bottom navigation reserves its actual height. Route changes reset the content scroll position, and print styles restore normal document flow.
- A root sign-in overlay remains visible through authentication, redirects and route loading. Only the resolved manager or employee Home page signals successful completion. Failed authentication, navigation cancellation and destination render errors clear the overlay; ordinary route loading has its own banner.
- Pharmacy name, logo URL, location and presence visibility are configurable. German is the default; English is selectable. All displayed working times use Europe/Berlin. The PWA manifest/PNG/SVG icons support browser installation; no private data is cached offline.
- Language options include German and British flag markers beside their names. Wrong terminal codes use a red, top-center React Toastify notification without adding a visible error row below the keypad. Confirmed clock bookings produce a green notification in the same position. PIN values never appear in those notifications.

## Attendance and requests

Repeated clock-ins/outs remain supported. Employee transaction locks, a partial unique index and database overlap guards prevent duplicate open sessions and overlapping intervals. Receipt IDs make retries of the same intent idempotent. Revoked devices cannot submit new punches.

Corrections require a reason and a matching record version, preventing unnoticed concurrent edits. Overnight corrections have an explicit end date. Nonexistent/ambiguous DST wall times are rejected rather than guessed. Voiding retains the original record and removes it from totals. Deactivation retains attendance and invalidates sessions; an open shift must be closed first. Inactive accounts can be reactivated from their account details.

Employees can submit correction, leave, sickness and other requests and withdraw pending requests. Managers cannot review their own requests. Sickness is acknowledged rather than approved/rejected; medical free text is discarded even if submitted outside the UI. Correction acknowledgement does not itself change hours: actual attendance corrections are made separately and audited.

Reports cover today, this week, this month or custom ranges up to 366 days, with employee/status filters and daily/weekly/monthly grouping. CSV downloads are escaped against spreadsheet formula injection. Browser print supports Save as PDF. Calculations clip intervals to the selection, use actual elapsed time through DST, exclude gaps/voided records and flag open work as provisional. Weekly targets are informational; payroll, overtime, paid absence and holiday reconciliation are not invented.

## Durable audit history

Audit rows live in PostgreSQL, on the same persistent database volume as attendance. Row triggers write snapshots in the business transaction: both change and history commit, or both roll back. Actor context is transaction-local and does not leak between pooled connections.

Covered events include:

- Account creation, changes, deactivation/reactivation, PIN migration, password changes and historical MFA events.
- Clock punches/rejections, corrections and voids, with actor, timestamp, original/new values and correction reason.
- Requests, reviews/cancellations, pharmacy settings, device registration/pairing/revocation.
- Login/logout, security failures/throttling, sensitive views, portal navigation and locale changes.
- Report viewing/export/print requests and audit viewing/export.

Managers can search/filter and paginate their pharmacy's history, inspect snapshots and reasons, and export up to 10,000 filtered events per CSV. The viewer shows Berlin time and the exact UTC instant in the details. Timestamp columns use `timestamptz`, so database local-time defaults cannot add an extra offset.

UPDATE, DELETE and TRUNCATE on audit history are rejected by database triggers. Production permission tooling gives the non-owner application role SELECT/INSERT only on audit rows. Passwords/PINs/hashes, device secrets, MFA keys/recovery hashes and private request text/review notes are excluded from snapshots. A database or host administrator can still alter a database; this is not a cryptographic ledger. See [the precise boundary](audit.md).

This is a business/security activity log, not a recording of every keystroke, OS event or arbitrary administrator SQL. Navigation logging is rate-limited and best-effort; transactional business mutations fail closed if their audit cannot persist. History begins with the migration's initialization marker; prior activity cannot be reconstructed. Off-host backups and retention must be configured by the operator. Erasing a database volume is different from restarting a system.

## Security

New PINs use 4–6 digits, bcrypt hashes and a keyed lookup index. Existing three-digit codes are upgraded without changing the employee's code; new/reset codes require the longer format. PIN material is never serialized to the portal. Login, pairing and PIN throttles use PostgreSQL and survive app restarts.

Terminals use an expiring, one-use pairing code and a revocable HTTP-only browser credential with no management permission. HTTPS is required in production. Sign-in and password changes use username/password authentication. The optional MFA feature and its setup/recovery interfaces have been removed. Historical MFA columns and audit entries remain for schema compatibility and history, but are not used for authentication. Password changes invalidate existing sessions. Versioned SHA-256 prehashing before bcrypt avoids silent truncation of long/Unicode passwords; old bcrypt hashes remain usable.

No default production credentials are installed. Explicit onboarding preserves existing passwords, and the old personal seed account was removed. Unused Supabase/Auth adapter and shadcn CLI dependencies were removed. Next.js/Auth.js and compatible transitive dependencies were patched; a tested `deepmerge-ts` override addresses Prisma configuration's remaining advisory. The dependency audit reported zero known vulnerabilities at verification time.

## Deployment and preserved infrastructure

The release includes a standalone unprivileged Docker runtime, separate migration image/service, persistent PostgreSQL, a restricted application DB role, Caddy HTTPS, health checks, a per-installation environment template and rollout/backup/restore scripts. Every pharmacy reuses the same versioned image with its own app, database, secrets and Compose project. Several installations can share a host through one host proxy and distinct loopback app ports; dedicated VMs remain an operational option.

Legacy Terraform files, state and key files were moved intact outside the checkout to `C:\Users\yusof\Desktop\code\Apotheke_legacy_infrastructure_archive_20261026`. No Terraform apply/destroy or external AWS changes were performed. Local archival does not stop cloud resources or billing.

The original `.env` database was not migrated during development. All tests use explicit, disposable localhost databases. Legacy clock instants are interpreted as UTC during migration, matching Prisma's prior clock writes. Historical creation metadata from a database previously using another timezone may need separate review before migration.

## Verification and limits

All 22 unit/integration checks and all four browser workflows pass. The browser tests also pass against the built standalone production server. They cover calendars/DST, interval integrity, report arithmetic/CSV escaping, request validation/scope, pharmacy-specific PIN lookup, long passwords, audit rollback/redaction/append-only privileges, and real PostgreSQL transactions. Browser workflows cover the manager, employee and terminal, mobile and compact kiosk layouts, requests, corrections/voids, exports, account deactivation/reactivation, device revocation, password-only sign-in for a legacy MFA-enabled account, password changes/session invalidation, sign-in loading through delayed authentication/navigation, Home expansion beyond ten records, pharmacy isolation, the ticking clock and the separate Team route.

The final verification database was actually restarted: all 257 audit rows and their ordered content fingerprint were unchanged. A full PostgreSQL dump was restored into a separate database and that same audit count/fingerprint matched. The shipped non-owner permissions were exercised through a real application connection. A separate legacy upgrade preserved existing passwords and clock instants while converting old employee codes to hashed PINs.

Compose configuration, shell syntax and operations JavaScript helpers were checked. The Next.js production build succeeds without a live database or runtime secret. The built standalone server starts and its configured health endpoint returns HTTP 200. ESLint passes and the dependency audit reports zero known vulnerabilities at verification time. The Docker daemon was unavailable on this machine, so actual Linux image build/startup remains a deployment validation step.

Reports are on demand; scheduled email delivery is not configured. There is no subscription billing/provisioning control panel, native app, offline punch queue, RFID integration, full shift scheduling or payroll integration. No domain was bought, cloud service deployed or external message sent.

Start with [local setup](../README.md), [deployment](deployment.md), [backup/restore](backup-restore.md) and the [user guide](user-guide.md).
