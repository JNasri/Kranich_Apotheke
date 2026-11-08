import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReport,
  parseReportFilters,
  csvCell,
  reportCsv,
  ReportInputError,
} from "../lib/reports";
import {
  parseRequestInput,
  cancellationWhere,
  reviewWhere,
} from "../components/requests/request-model";
const employee = {
  id: "one",
  name: "Test employee",
  username: "employee",
  weeklyTargetMinutes: 2400,
};
const range = (from: string, to = from, group = "day") =>
  parseReportFilters(
    { period: "range", from, to, group },
    new Date("2026-10-26T18:00:00Z"),
  );
const entry = (id: string, start: string, end: string | null) => ({
  id,
  userId: "one",
  clockIn: new Date(start),
  clockOut: end ? new Date(end) : null,
});
test("reports split overnight sessions at Berlin midnight and clip to selected dates", () => {
  const filters = range("2026-10-26", "2026-10-27");
  const r = buildReport(
    [employee],
    [entry("a", "2026-10-26T21:00:00Z", "2026-10-27T05:00:00Z")],
    filters,
    new Date("2026-10-28T12:00:00Z"),
  );
  assert.equal(r.milliseconds, 8 * 3600000);
  assert.deepEqual(
    r.rows.map((row) => row.milliseconds),
    [2 * 3600000, 6 * 3600000],
  );
  assert.equal(
    buildReport(
      [employee],
      [entry("a", "2026-10-25T21:00:00Z", "2026-10-26T05:00:00Z")],
      range("2026-10-26"),
      new Date("2026-10-28T12:00:00Z"),
    ).milliseconds,
    6 * 3600000,
  );
});
test("reports measure real elapsed time across both DST transitions", () => {
  const spring = buildReport(
    [employee],
    [entry("a", "2026-03-28T23:00:00Z", "2026-03-29T22:00:00Z")],
    range("2026-03-29"),
    new Date("2026-11-01"),
  );
  const autumn = buildReport(
    [employee],
    [entry("a", "2026-10-24T22:00:00Z", "2026-10-25T23:00:00Z")],
    range("2026-10-25"),
    new Date("2026-11-01"),
  );
  assert.equal(spring.milliseconds, 23 * 3600000);
  assert.equal(autumn.milliseconds, 25 * 3600000);
});
test("reports sum exact milliseconds, exclude gaps/voids, and flag provisional work", () => {
  const a = entry("a", "2026-10-26T07:00:00.000Z", "2026-10-26T07:00:29.000Z");
  const b = entry("b", "2026-10-26T08:00:00.000Z", "2026-10-26T08:00:29.000Z");
  const c = {
    ...entry("c", "2026-10-26T09:00:00Z", "2026-10-26T10:00:00Z"),
    voidedAt: new Date(),
  };
  const d = entry("d", "2026-10-26T11:00:00Z", null);
  const result = buildReport(
    [employee],
    [a, b, c, d],
    range("2026-10-26"),
    new Date("2026-10-26T12:00:00Z"),
  );
  assert.equal(result.milliseconds, 3600000 + 58000);
  assert.equal(result.openEntries, 1);
  const complete = buildReport(
    [employee],
    [a, b, d],
    { ...range("2026-10-26"), status: "complete" },
    new Date("2026-10-26T12:00:00Z"),
  );
  assert.equal(complete.milliseconds, 58000);
  assert.equal(complete.openEntries, 0);
});
test("weekly buckets count an overnight session only once per employee/bucket", () => {
  const r = buildReport(
    [employee],
    [entry("a", "2026-10-26T21:00:00Z", "2026-10-27T05:00:00Z")],
    range("2026-10-26", "2026-11-01", "week"),
    new Date("2026-11-02"),
  );
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].entries, 1);
  assert.equal(r.rows[0].milliseconds, 8 * 3600000);
});
test("reports validate periods, impossible dates and maximum range", () => {
  for (const input of [
    { period: "invalid" },
    { period: "range", from: "2026-02-30", to: "2026-03-01" },
    { period: "range", from: "2025-01-01", to: "2026-10-01" },
    { userId: "../../bad" },
  ])
    assert.throws(() => parseReportFilters(input), ReportInputError);
  assert.equal(
    parseReportFilters({ period: "week" }, new Date("2026-10-26T12:00:00Z"))
      .from,
    "2026-10-26",
  );
});
test("CSV quotes delimiters/newlines and blocks spreadsheet formula injection", () => {
  assert.equal(csvCell('A,"B"\nC'), '"A,""B""\nC"');
  for (const value of ["=1+1", " +cmd", "\t@SUM(A1)", "-42", "\nhello"])
    assert.ok(csvCell(value).startsWith("\"'"));
  const filters = range("2026-10-26"),
    now = new Date("2026-10-27"),
    r = buildReport(
      [{ ...employee, name: "=DANGEROUS()" }],
      [entry("a", "2026-10-26T07:00:00Z", "2026-10-26T08:00:00Z")],
      filters,
      now,
    );
  const csv = reportCsv(r, filters, "de", now);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("'=DANGEROUS()"));
  assert.ok(csv.endsWith("\r\n"));
});
test("sickness requests drop medical free text and dates remain inclusive Berlin calendar dates", () => {
  const form = new FormData();
  form.set("type", "SICK");
  form.set("from", "2026-10-26");
  form.set("to", "2026-10-27");
  form.set("message", "diagnosis-sentinel");
  const parsed = parseRequestInput(form, new Date("2026-10-26T12:00:00Z"));
  assert.ok(parsed.data);
  assert.equal(parsed.data.message, "SICKNESS_NOTIFICATION");
  assert.equal(parsed.data.startDate.toISOString(), "2026-10-25T23:00:00.000Z");
  assert.equal(parsed.data.endDate.toISOString(), "2026-10-26T23:00:00.000Z");
});
test("request transition scopes include pharmacy, owner/pending status and exclude self-review", () => {
  assert.deepEqual(cancellationWhere("r", "pharmacy-a", "employee-a"), {
    id: "r",
    pharmacyId: "pharmacy-a",
    userId: "employee-a",
    status: "PENDING",
  });
  assert.deepEqual(reviewWhere("r", "pharmacy-a", "manager-a", "LEAVE"), {
    id: "r",
    pharmacyId: "pharmacy-a",
    userId: { not: "manager-a" },
    type: "LEAVE",
    status: "PENDING",
  });
});
