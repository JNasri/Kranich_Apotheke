import test from "node:test";
import assert from "node:assert/strict";
import {
  getDateRangeInAppTimeZone,
  isDateInputValue,
  parseDateAndTimeInAppTimeZone,
} from "../lib/app-time";
import { validateIntervals, durationMilliseconds } from "../lib/attendance";
import { pinLookup, validNewPin } from "../lib/security";
import { hashPassword, verifyPassword } from "../lib/password";

test("Berlin dates reject impossible calendars, nonexistent spring times and ambiguous autumn times", () => {
  assert.equal(isDateInputValue("2026-02-30"), false);
  assert.equal(isDateInputValue("2024-02-29"), true);
  assert.equal(parseDateAndTimeInAppTimeZone("2026-03-29", "02:30"), null);
  assert.equal(parseDateAndTimeInAppTimeZone("2026-10-25", "02:30"), null);
  assert.equal(
    parseDateAndTimeInAppTimeZone("2026-10-26", "08:00")?.toISOString(),
    "2026-10-26T07:00:00.000Z",
  );
});
test("Berlin day bounds retain actual 23/25-hour DST days", () => {
  const spring = getDateRangeInAppTimeZone("2026-03-29", "2026-03-29")!;
  const autumn = getDateRangeInAppTimeZone("2026-10-25", "2026-10-25")!;
  assert.equal(
    spring.endDate.getTime() - spring.startDate.getTime(),
    23 * 3600000,
  );
  assert.equal(
    autumn.endDate.getTime() - autumn.startDate.getTime(),
    25 * 3600000,
  );
});
test("attendance accepts split sessions and overnight work; rejects overlaps and duplicate open sessions", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 9, 26, h));
  assert.equal(
    validateIntervals([
      { clockIn: at(8), clockOut: at(12) },
      { clockIn: at(13), clockOut: at(17) },
    ]),
    true,
  );
  assert.equal(
    validateIntervals([{ clockIn: at(22), clockOut: at(30) }]),
    true,
  );
  assert.equal(
    validateIntervals([
      { clockIn: at(8), clockOut: at(12) },
      { clockIn: at(11), clockOut: at(17) },
    ]),
    false,
  );
  assert.equal(
    validateIntervals([
      { clockIn: at(8), clockOut: null },
      { clockIn: at(10), clockOut: null },
    ]),
    false,
  );
  assert.equal(
    durationMilliseconds(at(22), at(30), at(24), at(48)),
    6 * 3600000,
  );
});
test("PIN lookup is pharmacy-specific and PINs require four to six digits", () => {
  const previous = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET =
    "isolated-test-auth-secret-with-more-than-32-characters";
  try {
    assert.notEqual(
      pinLookup("pharmacy-a", "1234"),
      pinLookup("pharmacy-b", "1234"),
    );
    assert.ok(!pinLookup("pharmacy-a", "1234").includes("1234"));
    assert.equal(validNewPin("123"), false);
    assert.equal(validNewPin("123456"), true);
  } finally {
    if (previous) process.env.AUTH_SECRET = previous;
    else delete process.env.AUTH_SECRET;
  }
});

test("long Unicode passwords do not silently truncate at bcrypt's 72-byte boundary", async () => {
  const password = "Ä".repeat(50) + "first-suffix",
    different = "Ä".repeat(50) + "other-suffix";
  const hash = await hashPassword(password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword(different, hash), false);
});
