import { test, expect, type Locator, type Page } from "@playwright/test";
import { randomBytes, randomInt } from "node:crypto";
import { Pool } from "pg";
import { mkdir } from "node:fs/promises";
import bcrypt from "bcryptjs";

async function capture(page: Page, path: string) {
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document
      .getElementById("main-content")
      ?.scrollTo({ top: 0, behavior: "instant" });
  });
  const portal = await page.locator("#main-content").count();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.screenshot({
        path,
        fullPage: !portal,
        animations: "disabled",
        caret: "initial",
        style: "* { content-visibility: visible !important; }",
      });
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
    }
  }
}

async function expectContainedScroll(page: Page, lowerContent: Locator) {
  const main = page.locator("#main-content");
  await main.focus();
  await main.press("Control+Home");
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBeLessThanOrEqual(1);
  await expect(main).toBeInViewport({ ratio: 1 });
  expect(
    await main.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    ),
  ).toBeGreaterThan(100);
  await expect(lowerContent).not.toBeInViewport();

  const fixed = page.locator(".portal-header, .portal-sidebar, .portal-nav");
  await expect(fixed).toHaveCount(3);
  for (const element of await fixed.all()) {
    await expect(element).toBeInViewport({ ratio: 1 });
  }
  const rectangles = () =>
    fixed.evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
  const before = await rectangles();
  const bounds = await main.boundingBox();
  await page.mouse.move(
    bounds!.x + bounds!.width / 2,
    bounds!.y + bounds!.height / 2,
  );
  await page.mouse.wheel(0, 300);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(100);
  await expect
    .poll(async () => {
      const remaining = await lowerContent.evaluate((element) => {
        const viewport = document
          .getElementById("main-content")!
          .getBoundingClientRect();
        return Math.max(
          0,
          Math.ceil(
            element.getBoundingClientRect().bottom - viewport.bottom + 16,
          ),
        );
      });
      if (remaining > 0) await page.mouse.wheel(0, Math.min(remaining, 600));
      return remaining;
    })
    .toBe(0);
  await expect(lowerContent).toBeInViewport({ ratio: 1 });
  const after = await rectangles();
  expect(after).toHaveLength(before.length);
  for (const [index, rectangle] of before.entries()) {
    for (const key of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(after[index][key] - rectangle[key])).toBeLessThanOrEqual(
        1,
      );
    }
  }
  await expect
    .poll(() =>
      page.evaluate(() => [
        window.scrollX,
        window.scrollY,
        document.documentElement.scrollLeft,
        document.documentElement.scrollTop,
        document.body.scrollLeft,
        document.body.scrollTop,
        document.scrollingElement?.scrollLeft ?? 0,
        document.scrollingElement?.scrollTop ?? 0,
      ]),
    )
    .toEqual(Array(8).fill(0));
}

async function expectTeamScrollReset(page: Page) {
  const main = page.locator("#main-content");
  expect(await main.evaluate((element) => element.scrollTop)).toBeGreaterThan(
    100,
  );
  await page
    .getByRole("navigation", { name: "Hauptnavigation" })
    .getByRole("link", { name: "Team", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard-admin\/team$/);
  await expect(page.locator("#team table")).toBeVisible();
  await expect(page.locator("[data-route-loading]")).toHaveCount(0);
  expect(
    await main.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    ),
  ).toBeGreaterThan(0);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBeLessThanOrEqual(1);
}

async function chooseLanguage(page: Page, language: "de" | "en") {
  await page
    .getByRole("button", { name: /Sprache wechseln|Change language/ })
    .click();
  await page
    .getByRole("menuitemradio", {
      name: language === "en" ? /English/ : /Deutsch/,
    })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expectFlagOnlyLanguageTrigger(page, language);
}

async function expectFlagOnlyLanguageTrigger(
  page: Page,
  language: "de" | "en",
) {
  const trigger = page.getByRole("button", {
    name: /Sprache wechseln|Change language/,
  });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAccessibleName(
    language === "de"
      ? "Sprache wechseln: Deutsch"
      : "Change language: English",
  );
  await expect(trigger).toHaveText("");
  await expect(
    trigger.locator(`[data-language-flag="${language}"]`),
  ).toBeVisible();
  await expect(page.locator("[data-language-switcher] svg")).toHaveCount(1);
  return trigger;
}

async function expectPairingLanguageControl(page: Page) {
  const card = page.locator(
    'section[aria-labelledby="terminal-pairing-title"] > div',
  );
  await expect(card).toHaveCount(1);
  await expect(page.locator("[data-language-switcher]")).toHaveCount(1);
  await expect(
    card.locator(
      "div:has(> h1#terminal-pairing-title) > [data-language-switcher]",
    ),
  ).toHaveCount(1);
  await expect(
    card.getByRole("button", { name: /Sprache wechseln|Change language/ }),
  ).toBeVisible();
  await expect(page.locator("header, footer")).toHaveCount(0);
}

async function expectMobileHeader(page: Page) {
  const header = page.locator(".portal-header");
  const tools = header.locator(".header-tools");
  const pharmacy = header.locator(".header-pharmacy");
  const language = await expectFlagOnlyLanguageTrigger(page, "de");
  const logout = header.getByRole("button", { name: "Abmelden", exact: true });
  await expect(header.locator("time")).toBeHidden();
  await expect(header.locator(".header-divider")).toBeHidden();
  for (const element of [header, tools, pharmacy, language, logout]) {
    await expect(element).toBeInViewport({ ratio: 1 });
  }
  const [
    headerBounds,
    toolsBounds,
    pharmacyBounds,
    languageBounds,
    logoutBounds,
  ] = await Promise.all(
    [header, tools, pharmacy, language, logout].map((element) =>
      element.boundingBox(),
    ),
  );
  expect(
    Math.abs(
      languageBounds!.y +
        languageBounds!.height / 2 -
        (logoutBounds!.y + logoutBounds!.height / 2),
    ),
  ).toBeLessThanOrEqual(1);
  expect(languageBounds!.x + languageBounds!.width).toBeLessThanOrEqual(
    logoutBounds!.x,
  );
  expect(pharmacyBounds!.x + pharmacyBounds!.width).toBeLessThanOrEqual(
    toolsBounds!.x,
  );
  for (const bounds of [
    toolsBounds!,
    pharmacyBounds!,
    languageBounds!,
    logoutBounds!,
  ]) {
    expect(bounds.x).toBeGreaterThanOrEqual(headerBounds!.x);
    expect(bounds.y).toBeGreaterThanOrEqual(headerBounds!.y);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(
      headerBounds!.x + headerBounds!.width,
    );
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(
      headerBounds!.y + headerBounds!.height,
    );
  }
}

test.skip(
  !process.env.E2E_BASE_URL ||
    !process.env.TEST_DATABASE_URL ||
    !process.env.E2E_MANAGER_PASSWORD,
  "Requires an explicitly configured isolated local app and test database",
);

if (process.env.TEST_DATABASE_URL && process.env.E2E_BASE_URL) {
  const database = new URL(process.env.TEST_DATABASE_URL);
  const app = new URL(process.env.E2E_BASE_URL);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    !["localhost", "127.0.0.1"].includes(app.hostname) ||
    !/(_test|_verify)$/.test(database.pathname)
  ) {
    throw new Error(
      "Browser tests require an isolated localhost app and test database",
    );
  }
}
test("manager, terminal, employee requests, exports and audit work together", async ({
  page,
  browser,
}) => {
  const base = new URL(process.env.E2E_BASE_URL!);
  const dbUrl = new URL(process.env.TEST_DATABASE_URL!);
  if (
    !["localhost", "127.0.0.1"].includes(base.hostname) ||
    !["localhost", "127.0.0.1"].includes(dbUrl.hostname) ||
    !/(_test|_verify)$/.test(dbUrl.pathname)
  )
    throw new Error("E2E requires a dedicated localhost test deployment");
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const suffix = randomBytes(4).toString("hex"),
    name = `Test Employee ${suffix}`,
    username = `employee-${suffix}`,
    password = randomBytes(18).toString("base64url"),
    pin = String(randomInt(100000, 999999));
  await mkdir("test-results/screenshots", { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/login");
  const languageTrigger = await expectFlagOnlyLanguageTrigger(page, "de");
  await languageTrigger.focus();
  await languageTrigger.press("ArrowDown");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(
    page.getByRole("menu").locator("[data-language-flag]"),
  ).toHaveCount(2);
  const germanOption = page.getByRole("menuitemradio", { name: /Deutsch/ });
  const languageWord = await germanOption.locator('[lang="de"]').boundingBox();
  const languageFlag = await germanOption
    .locator('[data-language-flag="de"]')
    .boundingBox();
  expect(
    languageFlag!.x - languageWord!.x - languageWord!.width,
  ).toBeGreaterThanOrEqual(8);
  await capture(page, "test-results/screenshots/language-menu.png");
  await page.getByRole("menu").press("Escape");
  await expect(languageTrigger).toBeFocused();
  await chooseLanguage(page, "en");
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await chooseLanguage(page, "de");
  await capture(page, "test-results/screenshots/login.png");
  await page
    .getByLabel("Benutzername", { exact: true })
    .fill(process.env.E2E_MANAGER_USERNAME || "manager");
  await page
    .getByLabel("Passwort", { exact: true })
    .fill(process.env.E2E_MANAGER_PASSWORD!);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/dashboard-admin/);
  await expect(
    page.getByRole("heading", { name: "Home", exact: true }),
  ).toBeVisible();
  const typography = await page.evaluate(() => ({
    size: parseFloat(getComputedStyle(document.body).fontSize),
    family: getComputedStyle(document.body).fontFamily.toLowerCase(),
  }));
  expect(typography.size).toBeGreaterThanOrEqual(17.5);
  expect(typography.family).toContain("manrope");
  await capture(page, "test-results/screenshots/manager.png");
  await page.goto("/dashboard-admin/users/new");
  await page.locator('[name="name"]').fill(name);
  await page.locator('[name="username"]').fill(username);
  await page.locator('[name="password"]').fill(password);
  await page.locator('[name="employeeCode"]').fill(pin);
  await page.getByRole("button", { name: "Teammitglied anlegen" }).click();
  await expect(page).toHaveURL(
    /dashboard-admin\/team\?user=created|dashboard-admin\/team$/,
  );
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await page.goto("/dashboard-admin/settings");
  await page
    .locator('input[name="name"]')
    .last()
    .fill(`Test terminal ${suffix}`);
  await page.getByRole("button", { name: "Kopplungscode erstellen" }).click();
  const code = await page.locator("p.font-mono").innerText();
  expect(code).toMatch(/^[A-F0-9]{12}$/);
  await capture(page, "test-results/screenshots/settings.png");
  const terminalContext = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL,
    viewport: { width: 1280, height: 800 },
  });
  const terminal = await terminalContext.newPage();
  await terminal.goto("/terminal");
  await expectPairingLanguageControl(terminal);
  await terminal.locator('[name="pairingCode"]').fill(code);
  await terminal.getByRole("button", { name: "Gerät verbinden" }).click();
  await expect(
    terminal.getByRole("heading", { name: "Mitarbeitercode" }),
  ).toBeVisible();
  await chooseLanguage(terminal, "en");
  await expect(
    terminal.getByRole("heading", { name: "Employee code", exact: true }),
  ).toBeVisible();
  await terminal.reload();
  await expect(terminal.locator("html")).toHaveAttribute("lang", "en");
  await chooseLanguage(terminal, "de");
  const languageAudit = await pool.query(
    `SELECT metadata FROM "AuditLog" WHERE action='PREFERENCE_LANGUAGE_CHANGED' AND "actorName"=$1`,
    [`Terminal · Test terminal ${suffix}`],
  );
  expect(languageAudit.rows.some((row) => row.metadata?.locale === "en")).toBe(
    true,
  );
  expect(languageAudit.rows.some((row) => row.metadata?.locale === "de")).toBe(
    true,
  );
  await expect(terminal.locator("header, footer")).toHaveCount(0);
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1024, height: 600 },
    { width: 390, height: 844 },
  ]) {
    await terminal.setViewportSize(viewport);
    await terminal.mouse.move(0, 0);
    const pinPanel = terminal.locator(
      'section[aria-labelledby="terminal-pin-title"]',
    );
    await expect(terminal.locator("[data-language-switcher]")).toHaveCount(1);
    await expect(
      pinPanel.locator(
        "div:has(> h2#terminal-pin-title) > [data-language-switcher]",
      ),
    ).toHaveCount(1);
    const languageTrigger = pinPanel.getByRole("button", {
      name: "Sprache wechseln",
    });
    await expect(languageTrigger).toBeInViewport({ ratio: 1 });
    const bounds = await terminal
      .getByRole("group", { name: "Zifferntastatur" })
      .boundingBox();
    const panelBounds = await pinPanel.boundingBox();
    const presence = await terminal
      .locator('section[aria-labelledby="terminal-presence-title"]')
      .boundingBox();
    if (viewport.width > viewport.height) {
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
      expect(presence!.x + presence!.width).toBeLessThan(bounds!.x);
    } else {
      expect(presence!.y + presence!.height).toBeLessThan(panelBounds!.y);
    }
    const languageButton = await languageTrigger.boundingBox();
    const rightInset =
      panelBounds!.x +
      panelBounds!.width -
      languageButton!.x -
      languageButton!.width;
    const topInset = languageButton!.y - panelBounds!.y;
    expect(rightInset).toBeGreaterThanOrEqual(12);
    expect(rightInset).toBeLessThanOrEqual(40);
    expect(topInset).toBeGreaterThanOrEqual(12);
    expect(topInset).toBeLessThanOrEqual(40);
    const codeHeading = await pinPanel
      .locator("#terminal-pin-title label")
      .boundingBox();
    expect(codeHeading!.x + codeHeading!.width).toBeLessThanOrEqual(
      languageButton!.x,
    );
    const digit = await terminal
      .getByRole("button", { name: "1", exact: true })
      .boundingBox();
    expect(digit!.height).toBeGreaterThanOrEqual(75);
    expect(digit!.width).toBeGreaterThanOrEqual(
      viewport.width > viewport.height ? 100 : 75,
    );
    expect(
      await terminal.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await terminal.setViewportSize({ width: 1280, height: 800 });
  await capture(terminal, "test-results/screenshots/terminal.png");
  const keypadBeforeError = await terminal
    .getByRole("group", { name: "Zifferntastatur" })
    .boundingBox();
  await terminal.locator('input[type="password"]').fill("000000");
  await terminal.getByRole("button", { name: "Code prüfen" }).click();
  // Dismissed toasts stay mounted briefly while their exit animation finishes.
  const wrongCodeToast = terminal.locator(
    '.Toastify__toast--error[data-in="true"]',
  );
  await expect(wrongCodeToast).toBeVisible();
  await expect(wrongCodeToast).toContainText("Code nicht erkannt");
  await expect(wrongCodeToast).not.toContainText("000000");
  await expect(terminal.locator('input[type="password"]')).toHaveValue("");
  await expect(
    terminal.locator("#terminal-code-status [role='alert']"),
  ).toHaveCount(0);
  await expect(terminal.getByRole("dialog")).toHaveCount(0);
  expect(
    await wrongCodeToast.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  ).toBe("rgb(180, 35, 24)");
  const errorToastBounds = await wrongCodeToast.boundingBox();
  expect(
    Math.abs(errorToastBounds!.x + errorToastBounds!.width / 2 - 1280 / 2),
  ).toBeLessThanOrEqual(2);
  expect(errorToastBounds!.y).toBeLessThan(80);
  const keypadAfterError = await terminal
    .getByRole("group", { name: "Zifferntastatur" })
    .boundingBox();
  expect(
    Math.abs(keypadAfterError!.height - keypadBeforeError!.height),
  ).toBeLessThan(2);
  await capture(terminal, "test-results/screenshots/terminal-wrong-code.png");
  await terminal.locator('input[type="password"]').fill("000000");
  await terminal.getByRole("button", { name: "Code prüfen" }).click();
  await expect(wrongCodeToast).toHaveCount(1);
  await expect(wrongCodeToast).toBeVisible();
  await terminal.locator('input[type="password"]').fill(pin);
  await expect(wrongCodeToast).toHaveCount(0);
  const enterPin = async () => {
    await terminal.locator('input[type="password"]').fill(pin);
    await terminal
      .getByRole("button", { name: /weiter|prüfen|bestätigen/i })
      .click();
    await expect(terminal.getByRole("dialog")).toBeVisible();
  };
  await enterPin();
  await terminal
    .getByRole("button", { name: "Einstempeln", exact: true })
    .click();
  await expect(
    terminal.getByText("Buchung bestätigt", { exact: true }),
  ).toBeVisible();
  await expect(terminal.getByText(name, { exact: true }).first()).toBeVisible();
  const bookingToast = terminal.locator(
    '.Toastify__toast--success[data-in="true"][id^="terminal-booking-"]',
  );
  await expect(bookingToast).toBeVisible();
  expect(
    await bookingToast.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  ).toBe("rgb(44, 107, 82)");
  const successToastBounds = await bookingToast.boundingBox();
  expect(
    Math.abs(successToastBounds!.x + successToastBounds!.width / 2 - 1280 / 2),
  ).toBeLessThanOrEqual(2);
  await capture(terminal, "test-results/screenshots/terminal-success.png");
  const finish = terminal.getByRole("button", {
    name: /fertig|weiter|schließen/i,
  });
  if (await finish.count()) await finish.first().click();
  else
    await expect(terminal.getByRole("dialog")).toHaveCount(0, {
      timeout: 10000,
    });
  await enterPin();
  await terminal
    .getByRole("button", { name: "Ausstempeln", exact: true })
    .click();
  await expect(
    terminal.getByText("Buchung bestätigt", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      Number(
        (
          await pool.query(
            'SELECT count(*) n FROM "TimeEntry" t JOIN "User" u ON u.id=t."userId" WHERE u.username=$1 AND t."clockOut" IS NOT NULL',
            [username],
          )
        ).rows[0].n,
      ),
    )
    .toBe(1);
  // Employee scope and real request workflow.
  const employeeContext = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL,
      viewport: { width: 390, height: 844 },
    }),
    employee = await employeeContext.newPage();
  await employee.goto("/login");
  await employee.getByLabel("Benutzername", { exact: true }).fill(username);
  await employee.getByLabel("Passwort", { exact: true }).fill(password);
  await employee.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(employee).toHaveURL(/dashboard-employee/);
  await expectMobileHeader(employee);
  expect(
    await employee.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const employeeNav = employee.locator(".employee-shell .portal-nav");
  await expect(employeeNav).toBeInViewport({ ratio: 1 });
  const employeeNavBounds = await employeeNav.boundingBox();
  expect(employeeNavBounds!.y + employeeNavBounds!.height).toBeCloseTo(844, 0);
  const employeeMainBounds = await employee
    .locator("#main-content")
    .boundingBox();
  expect(
    employeeMainBounds!.y + employeeMainBounds!.height,
  ).toBeLessThanOrEqual(employeeNavBounds!.y + 1);
  await capture(employee, "test-results/screenshots/employee-mobile.png");
  await employee.goto("/dashboard-employee/requests");
  await employee.locator('select[name="type"]').first().selectOption("LEAVE");
  await employee.getByRole("button", { name: "Anfrage einreichen" }).click();
  await expect(
    employee.getByText("Ihre Anfrage wurde eingereicht."),
  ).toBeVisible();
  const forbidden = await employee.request.get("/api/reports/csv");
  expect(forbidden.status()).toBe(403);
  await employee.goto("/dashboard-admin/audit");
  await expect(employee).not.toHaveURL(/dashboard-admin\/audit/);
  await page.goto("/dashboard-admin/requests");
  const request = page.locator("article").filter({ hasText: name });
  await expect(request).toBeVisible();
  await request.getByRole("button", { name: "Urlaub genehmigen" }).click();
  await expect
    .poll(
      async () =>
        (
          await pool.query(
            'SELECT r.status FROM "EmployeeRequest" r JOIN "User" u ON u.id=r."userId" WHERE u.username=$1',
            [username],
          )
        ).rows[0]?.status,
    )
    .toBe("APPROVED");
  await page.goto("/dashboard-admin/requests?status=history");
  await expect(
    page
      .locator("article")
      .filter({ hasText: name })
      .getByText("Genehmigt", { exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard-admin/reports");
  await expect(
    page.getByRole("heading", { name: "Auswertungen", exact: true }),
  ).toBeVisible();
  const csv = await page.request.get("/api/reports/csv");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["cache-control"]).toContain("no-store");
  expect(await csv.text()).toContain(name);
  await capture(page, "test-results/screenshots/reports.png");
  await page.goto("/dashboard-admin/audit");
  await expect(
    page.getByRole("heading", { name: "Aktivitätsprotokoll" }),
  ).toBeVisible();
  await page.locator('input[name="q"]').fill("CLOCK_");
  await page.getByRole("button", { name: "Filtern", exact: true }).click();
  const clockInEvent = page
    .locator("article")
    .filter({
      has: page.getByText("Eingestempelt", { exact: true }),
    })
    .first();
  await expect(clockInEvent).toBeVisible();
  await clockInEvent.locator("summary").click();
  await expect(clockInEvent.getByText(/Aktion: CLOCK_IN/)).toBeVisible();
  await capture(page, "test-results/screenshots/audit.png");
  const audit = await pool.query(
    'SELECT action, "before", "after" FROM "AuditLog" WHERE "entityId"=(SELECT id FROM "User" WHERE username=$1) OR "actorId"=(SELECT id FROM "User" WHERE username=$1)',
    [username],
  );
  expect(audit.rows.some((row) => row.action === "CLOCK_IN")).toBeTruthy();
  expect(audit.rows.some((row) => row.action === "CLOCK_OUT")).toBeTruthy();
  expect(JSON.stringify(audit.rows)).not.toContain(password);
  expect(JSON.stringify(audit.rows)).not.toContain(pin);
  const userId = (
    await pool.query('SELECT id FROM "User" WHERE username=$1', [username])
  ).rows[0].id;
  await page.goto("/dashboard-admin/team");
  await page
    .getByRole("button", { name: `${name} deaktivieren`, exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Konto deaktivieren?" })
    .getByRole("button", { name: "Konto deaktivieren", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await pool.query('SELECT active FROM "User" WHERE id=$1', [userId]))
          .rows[0].active,
    )
    .toBe(false);
  await employee.goto("/dashboard-employee");
  await expect(employee).toHaveURL(/login/);
  expect(
    Number(
      (
        await pool.query(
          'SELECT count(*) n FROM "TimeEntry" WHERE "userId"=$1',
          [userId],
        )
      ).rows[0].n,
    ),
  ).toBe(1);
  await page.goto(`/dashboard-admin/users/edit/${userId}`);
  await page.getByRole("button", { name: "Konto wieder aktivieren" }).click();
  await expect
    .poll(
      async () =>
        (await pool.query('SELECT active FROM "User" WHERE id=$1', [userId]))
          .rows[0].active,
    )
    .toBe(true);
  await page.goto("/dashboard-admin/settings");
  await page
    .getByRole("button", {
      name: `Zugriff widerrufen Test terminal ${suffix}`,
      exact: true,
    })
    .click();
  await expect
    .poll(
      async () =>
        (
          await pool.query(
            'SELECT "revokedAt" IS NOT NULL AS revoked FROM "Device" WHERE name=$1',
            [`Test terminal ${suffix}`],
          )
        ).rows[0]?.revoked,
    )
    .toBe(true);
  await terminal.reload();
  await expect(
    terminal.getByRole("heading", {
      name: "Terminal koppeln",
    }),
  ).toBeVisible();
  await expectPairingLanguageControl(terminal);
  expect(errors).toEqual([]);
  await terminalContext.close();
  await employeeContext.close();
  await pool.end();
});

test("password-only sign-in and password changes invalidate sessions", async ({
  page,
  browser,
}) => {
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const suffix = randomBytes(4).toString("hex"),
    username = "password-" + suffix,
    password = randomBytes(18).toString("base64url"),
    nextPassword = randomBytes(18).toString("base64url"),
    id = "password-" + suffix;
  const pharmacy = (
    await pool.query("SELECT id FROM \"Pharmacy\" WHERE slug='apotheke'")
  ).rows[0];
  await pool.query(
    'INSERT INTO "User" (id,"pharmacyId",username,name,password,"canClock","mfaEnabled","updatedAt") VALUES ($1,$2,$3,$3,$4,false,true,now())',
    [id, pharmacy.id, username, await bcrypt.hash(password, 12)],
  );
  const login = async (target: Page, pass: string) => {
    await target.goto("/login");
    await expect(target.locator('[name="otp"]')).toHaveCount(0);
    await target.locator('[name="username"]').fill(username);
    await target.locator('[name="password"]').fill(pass);
    await target.getByRole("button", { name: "Anmelden", exact: true }).click();
  };
  await login(page, password);
  await expect(page).toHaveURL(/dashboard-employee/);
  await expect(page.locator('[data-sign-in-loading="true"]')).toHaveCount(0);
  const otherContext = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL,
    }),
    other = await otherContext.newPage();
  await login(other, password);
  await expect(other).toHaveURL(/dashboard-employee/);
  await page.goto("/account");
  await expect(page.locator('[name="otp"]')).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /Zwei-Faktor|Authenticator/ }),
  ).toHaveCount(0);
  const change = page.locator("form").filter({
    has: page.getByRole("button", {
      name: "Passwort speichern",
      exact: true,
    }),
  });
  await change.locator('[name="password"]').fill(password);
  await change.locator('[name="newPassword"]').fill(nextPassword);
  await change.locator('[name="confirmPassword"]').fill(nextPassword);
  await change
    .getByRole("button", { name: "Passwort speichern", exact: true })
    .click();
  await expect(page.getByText(/Passwort ge\u00e4ndert/)).toBeVisible();
  await other.goto("/dashboard-employee");
  await expect(other).toHaveURL(/login/);
  await login(page, password);
  await expect(page.locator("#login-error")).toContainText(
    "Anmeldung fehlgeschlagen",
  );
  await expect(page.locator('[data-sign-in-loading="true"]')).toHaveCount(0);
  await login(page, nextPassword);
  await expect(page).toHaveURL(/dashboard-employee/);
  const logs = (
    await pool.query(
      'SELECT "before","after" FROM "AuditLog" WHERE "entityId"=$1',
      [id],
    )
  ).rows;
  expect(JSON.stringify(logs)).not.toContain(nextPassword);
  expect(JSON.stringify(logs)).not.toContain(password);
  await otherContext.close();
  await pool.end();
});

test("Home widgets expand inline, header clock updates and sign-in stays visible through navigation", async ({
  page,
}) => {
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const suffix = randomBytes(4).toString("hex");
  const pharmacy = (
    await pool.query("SELECT id FROM \"Pharmacy\" WHERE slug='apotheke'")
  ).rows[0];
  await pool.query(
    'UPDATE "Pharmacy" SET name=$1,"updatedAt"=now() WHERE id=$2',
    ["Kranich Apotheke", pharmacy.id],
  );
  for (let index = 0; index < 12; index++) {
    const id = `widget-${suffix}-${index}`;
    await pool.query(
      'INSERT INTO "User" (id,"pharmacyId",username,name,password,"updatedAt") VALUES ($1,$2,$1,$3,\'fixture\',now())',
      [id, pharmacy.id, `Widget Employee ${suffix} ${index}`],
    );
    await pool.query(
      'INSERT INTO "TimeEntry" (id,"pharmacyId","userId","clockIn","updatedAt") VALUES ($1,$2,$3,$4,now())',
      [
        `shift-${id}`,
        pharmacy.id,
        id,
        new Date(Date.now() - (index + 1) * 60000),
      ],
    );
    await pool.query(
      'INSERT INTO "EmployeeRequest" (id,"pharmacyId","userId",type,"startDate","endDate",message,"updatedAt") VALUES ($1,$2,$3,\'OTHER\',now(),now(),\'Fixture\',now())',
      [`request-${id}`, pharmacy.id, id],
    );
  }
  const foreignPharmacy = `foreign-${suffix}`,
    foreignName = `Foreign person ${suffix}`;
  await pool.query(
    'INSERT INTO "Pharmacy" (id,slug,name,"updatedAt") VALUES ($1,$1,\'Other pharmacy\',now())',
    [foreignPharmacy],
  );
  await pool.query(
    'INSERT INTO "User" (id,"pharmacyId",username,name,password,"updatedAt") VALUES ($1,$1,$1,$2,\'fixture\',now())',
    [foreignPharmacy, foreignName],
  );
  const expected = {
    "on-duty": Number(
      (
        await pool.query(
          'SELECT count(*) n FROM "TimeEntry" t JOIN "User" u ON u.id=t."userId" WHERE t."pharmacyId"=$1 AND t."clockIn"<=now() AND t."clockOut" IS NULL AND t."voidedAt" IS NULL AND u.active AND u."canClock"',
          [pharmacy.id],
        )
      ).rows[0].n,
    ),
    pending: Number(
      (
        await pool.query(
          'SELECT count(*) n FROM "EmployeeRequest" WHERE "pharmacyId"=$1 AND status=\'PENDING\'',
          [pharmacy.id],
        )
      ).rows[0].n,
    ),
    employees: Number(
      (
        await pool.query(
          'SELECT count(*) n FROM "User" WHERE "pharmacyId"=$1 AND active AND "canClock"',
          [pharmacy.id],
        )
      ).rows[0].n,
    ),
  };
  let releaseAuth!: () => void,
    releaseHome!: () => void,
    requestedHome!: () => void;
  const authGate = new Promise<void>((resolve) => {
    releaseAuth = resolve;
  });
  const homeGate = new Promise<void>((resolve) => {
    releaseHome = resolve;
  });
  const homeRequest = new Promise<void>((resolve) => {
    requestedHome = resolve;
  });
  await page.route("**/api/auth/callback/credentials*", async (route) => {
    await authGate;
    await route.continue();
  });
  await page.route(
    (url) => url.pathname === "/dashboard-admin",
    async (route) => {
      requestedHome();
      await homeGate;
      await route.continue();
    },
  );
  await page.goto("/login");
  await expect(page.locator('[name="otp"]')).toHaveCount(0);
  await page
    .locator('[name="username"]')
    .fill(process.env.E2E_MANAGER_USERNAME || "manager");
  await page
    .locator('[name="password"]')
    .fill(process.env.E2E_MANAGER_PASSWORD!);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  const overlay = page.locator('[data-sign-in-loading="true"]');
  await expect(overlay).toBeVisible();
  await capture(page, "test-results/screenshots/sign-in-loading.png");
  releaseAuth();
  await homeRequest;
  await expect(overlay).toBeVisible();
  releaseHome();
  await expect(page).toHaveURL(/dashboard-admin$/);
  await expect(
    page.locator('[data-sign-in-ready="/dashboard-admin"]'),
  ).toHaveCount(1);
  await expect(overlay).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Home", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Willkommen, .+\./)).toBeVisible();
  await expect(page.locator("[data-home-widget]")).toHaveCount(3);
  await expect(page.locator("main table")).toHaveCount(0);
  await expect(
    page.locator(
      ".header-context, .sidebar-location, .sidebar-profile, .header-user",
    ),
  ).toHaveCount(0);
  await expect(page.locator(".header-pharmacy")).toHaveText("Kranich Apotheke");
  const clock = page.locator(".portal-header time");
  await expect(clock).toBeVisible();
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  const firstTime = await clock.innerText();
  await expect.poll(() => clock.innerText()).not.toBe(firstTime);
  const mark = await page.locator(".portal-sidebar .brand-mark").boundingBox();
  const name = await page.locator(".portal-sidebar .brand-name").boundingBox();
  expect(mark!.height).toBeGreaterThanOrEqual(name!.height - 1);
  await expect(page.locator('[data-home-widget="on-duty"] a')).toHaveCount(0);
  for (const id of ["on-duty", "pending", "employees"] as const) {
    const widget = page.locator(`[data-home-widget="${id}"]`);
    await expect(widget.locator("li")).toHaveCount(10);
    await expect(widget.locator("[data-home-count]")).toHaveText(
      String(expected[id]),
    );
    await widget.getByRole("button", { name: "Mehr anzeigen" }).click();
    await expect(widget.locator("li")).toHaveCount(expected[id]);
    await expect(page).toHaveURL(/dashboard-admin$/);
    await expect(page.getByText(foreignName)).toHaveCount(0);
    await widget.getByRole("button", { name: "Weniger anzeigen" }).click();
    await expect(widget.locator("li")).toHaveCount(10);
  }
  await capture(page, "test-results/screenshots/home.png");
  const employees = page.locator('[data-home-widget="employees"]');
  await employees.getByRole("button", { name: "Mehr anzeigen" }).click();
  await expect(employees.locator("li")).toHaveCount(expected.employees);
  await expectContainedScroll(page, employees.locator("li").last());
  await expectTeamScrollReset(page);
  await expect(
    page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .getByRole("link", { name: "Home", exact: true }),
  ).not.toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard-admin");
  await expect(
    page.getByRole("heading", { name: "Home", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-route-loading]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectMobileHeader(page);
  await capture(page, "test-results/screenshots/home-mobile.png");
  await page.setViewportSize({ width: 320, height: 844 });
  await expectMobileHeader(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await employees.getByRole("button", { name: "Mehr anzeigen" }).click();
  await expect(employees.locator("li")).toHaveCount(expected.employees);
  await expectContainedScroll(page, employees.locator("li").last());
  await expectTeamScrollReset(page);
  await pool.end();
});

test("manager corrections keep before/after reasons and voiding preserves the original record", async ({
  page,
}) => {
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL }),
    suffix = randomBytes(4).toString("hex"),
    userId = `correction-${suffix}`,
    entryId = `entry-${suffix}`;
  const pharmacy = (
    await pool.query("SELECT id FROM \"Pharmacy\" WHERE slug='apotheke'")
  ).rows[0];
  await pool.query(
    'INSERT INTO "User" (id,"pharmacyId",username,name,password,"updatedAt") VALUES ($1,$2,$1,$1,\'test-fixture\',now())',
    [userId, pharmacy.id],
  );
  await pool.query(
    'INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","clockOut","updatedAt") VALUES ($1,$2,$3,$4,$5,now())',
    [
      entryId,
      userId,
      pharmacy.id,
      new Date("2026-10-22T06:00:00Z"),
      new Date("2026-10-22T10:00:00Z"),
    ],
  );
  await page.goto("/login");
  await page
    .locator('[name="username"]')
    .fill(process.env.E2E_MANAGER_USERNAME || "manager");
  await page
    .locator('[name="password"]')
    .fill(process.env.E2E_MANAGER_PASSWORD!);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/dashboard-admin/);
  await page.goto("/dashboard-admin/team");
  await page.getByRole("button", { name: "Zeiten korrigieren" }).click();
  const dialog = page.getByRole("dialog", { name: "Zeiteinträge korrigieren" });
  await dialog.locator("#clock-editor-employee").selectOption(userId);
  await dialog.locator("#clock-editor-from").fill("2026-10-22");
  await dialog.locator("#clock-editor-to").fill("2026-10-22");
  await dialog.getByRole("button", { name: "Zeiten laden" }).click();
  await expect(
    dialog.getByLabel("Eintrag 1: Kommen", { exact: true }),
  ).toHaveValue("08:00");
  await dialog.getByLabel("Eintrag 1: Kommen", { exact: true }).fill("23:00");
  await dialog.getByLabel("Eintrag 1: Gehen", { exact: true }).fill("01:00");
  await dialog
    .getByLabel("Eintrag 1: Enddatum, leer für denselben Tag", { exact: true })
    .fill("2026-10-23");
  await dialog
    .locator("textarea")
    .first()
    .fill("Corrected overnight shift after employee clarification");
  await dialog.getByRole("button", { name: "Korrektur speichern" }).click();
  await expect(
    dialog.getByText("Die Korrektur wurde gespeichert."),
  ).toBeVisible();
  const updated = (
    await pool.query('SELECT * FROM "TimeEntry" WHERE id=$1', [entryId])
  ).rows[0];
  expect(updated.clockIn.toISOString()).toBe("2026-10-22T21:00:00.000Z");
  expect(updated.clockOut.toISOString()).toBe("2026-10-22T23:00:00.000Z");
  const logs = (
    await pool.query(
      'SELECT "before","after",reason FROM "AuditLog" WHERE "entityId"=$1 AND action=\'ATTENDANCE_CORRECTED\'',
      [entryId],
    )
  ).rows;
  expect(
    logs.some(
      (row) =>
        new Date(row.before.clockIn).toISOString() ===
        "2026-10-22T06:00:00.000Z",
    ),
  ).toBeTruthy();
  expect(
    logs.every(
      (row) =>
        row.reason === "Corrected overnight shift after employee clarification",
    ),
  ).toBeTruthy();
  await dialog
    .getByRole("button", { name: /stornieren/i })
    .first()
    .click();
  const voidDialog = page.getByRole("dialog", {
    name: "Zeiteintrag stornieren?",
  });
  await voidDialog
    .locator("textarea")
    .fill("Duplicate documented record; retained for audit");
  await voidDialog
    .getByRole("button", { name: "Eintrag stornieren", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (
          await pool.query(
            'SELECT "voidedAt" IS NOT NULL AS voided FROM "TimeEntry" WHERE id=$1',
            [entryId],
          )
        ).rows[0]?.voided,
    )
    .toBe(true);
  expect(
    (
      await pool.query(
        'SELECT count(*)::int n FROM "AuditLog" WHERE "entityId"=$1 AND action=\'ATTENDANCE_VOIDED\'',
        [entryId],
      )
    ).rows[0].n,
  ).toBe(1);
  await pool.end();
});
