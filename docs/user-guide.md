# Using E-Apotheke

## Manager and employee PWA

Open the pharmacy's HTTPS domain in a supported browser and sign in with an individual account. Managers administer their own installation's employees, working-time records, requests, settings and terminal devices. Employees use their own account for their time overview and requests. Permissions remain enforced on the server.

Sign-in uses a username and password. A loading banner stays visible until the manager or employee Home page is ready. Two-factor authentication, authenticator setup and recovery codes have been removed, including for accounts that previously enabled them. Change your password under My account; changing it ends existing sessions.

The manager Home page shows three connected summary cards: employees on duty with their elapsed shift time, pending requests and total active employees eligible for time tracking. Each list shows up to ten records initially. Show more expands the full list on the same page; Show less collapses it again. Team opens the separate account-management table, including inactive accounts and administrative accounts without time tracking. Time corrections are also available from Team.

The portal header shows the pharmacy name, a live Berlin clock with seconds on wider screens, a flag button for language selection and sign-out. The clock and divider hide on narrow screens, keeping language and sign-out together in one row. German and English are available throughout the portal and terminal.

Page content scrolls inside the workspace while the header and navigation stay in place. On phones, employee navigation remains at the bottom with content above it. Switching pages returns the workspace to the top. Printed reports use the full document rather than the screen's scroll area.

Use the browser's install or “Add to Home Screen” option to install the PWA for the manager or employee experience. It opens the same web application from the same pharmacy domain. Browser support and the install menu vary by device. There is no separate native Android/iOS application or app-store release.

Keep the network available for login, requests and clock events. There is no offline saving or queue. If the server is unavailable, retry after connectivity returns and use the time-correction request workflow for a missing clock event; never assume it will synchronize later. Check the server's success confirmation before treating an action as recorded, and avoid sharing employee accounts or saved passwords on a shared terminal.

## Pair a clock terminal

1. A manager creates a terminal device in device management and obtains its short-lived pairing code.
2. On the intended shared browser/device, open the pharmacy's terminal page and enter that code. Pair only with the correct pharmacy domain.
3. Confirm that the terminal is paired and test an authorized employee's clock-in/out using the configured employee credential/PIN flow. Verify the resulting manager record and audit event.
4. Revoke the device in management if it is lost, replaced or no longer trusted. An expired/reused pairing code requires a new pairing attempt. Clearing browser storage can require pairing again.

Pairing authorizes a specific terminal browser; it does not grant manager administration. Do not distribute pairing codes in public messages or log device tokens. Keep the terminal browser and operating system patched and restrict physical access.

## Requests and data minimization

Use requests for the supported workforce workflows, such as time corrections, leave and sick leave. Supply dates and the administrative reason needed by the manager. Do not include diagnoses, symptoms, prescriptions, patient identifiers or medical attachments. Managers should request corrections to inappropriate content through the established administrative process; audit history is not an editable notes area.

Time corrections and administrative changes should include the reason required by the workflow. Ask the operator for audit exports or account/device recovery through the pharmacy's agreed process. See [audit scope and limits](audit.md) for what the append-only record does and does not guarantee.
