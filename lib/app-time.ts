export const APP_TIME_ZONE = "Europe/Berlin";

const DATE_INPUT_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const TIME_INPUT_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  hourCycle: "h23",
});

const CLOCK_TIME_FORMATTER = new Intl.DateTimeFormat("en", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: false,
  hourCycle: "h23",
});

const ZONED_PARTS_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  hourCycle: "h23",
});

export function formatDateInputValueInAppTimeZone(date: Date | null) {
  if (!date) return "";

  return DATE_INPUT_FORMATTER.format(date);
}

export function formatTimeInputValueInAppTimeZone(date: Date | null) {
  if (!date) return "";

  return TIME_INPUT_FORMATTER.format(date);
}

export function formatClockTimeInAppTimeZone(date: Date) {
  return CLOCK_TIME_FORMATTER.format(date);
}

export function getDateRangeInAppTimeZone(fromValue: string, toValue: string) {
  if (!isDateInputValue(fromValue) || !isDateInputValue(toValue)) return null;

  const startValue = fromValue <= toValue ? fromValue : toValue;
  const endValue = fromValue <= toValue ? toValue : fromValue;
  const startDate = parseDateAndTimeInAppTimeZone(startValue, "00:00");
  const endDate = parseDateAndTimeInAppTimeZone(
    addDaysToDateInputValue(endValue, 1),
    "00:00",
  );

  if (!startDate || !endDate) return null;

  return {
    startDate,
    endDate,
    startValue,
    endValue,
  };
}

export function getDayRangeForInstantInAppTimeZone(date: Date) {
  const dateValue = formatDateInputValueInAppTimeZone(date);
  const range = getDateRangeInAppTimeZone(dateValue, dateValue);

  if (!range) {
    throw new Error("Unable to build day range.");
  }

  return range;
}

export function parseDateAndTimeInAppTimeZone(
  dateValue: string,
  timeValue: string,
) {
  if (
    !isDateInputValue(dateValue) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeValue)
  ) {
    return null;
  }

  const [year, month, day] = dateValue.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hours, minutes);
  // Check both sides of a DST transition. Reject nonexistent AND ambiguous wall times
  // rather than silently moving an employee's attendance by an hour.
  const offsets = new Set(
    [-86400000, 0, 86400000].map((delta) =>
      getAppTimeZoneOffset(new Date(utcGuess + delta)),
    ),
  );
  const candidates = [...offsets]
    .map((offset) => new Date(utcGuess - offset))
    .filter((date) => {
      const p = getZonedParts(date);
      return (
        p.year === year &&
        p.month === month &&
        p.day === day &&
        p.hour === hours &&
        p.minute === minutes
      );
    });
  return candidates.length === 1 ? candidates[0] : null;
}

export function addDaysToDateInputValue(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = date.getUTCFullYear();
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");

  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function isDateInputValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1970 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function getAppTimeZoneOffset(date: Date) {
  const parts = getZonedParts(date);
  const zonedTime = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );

  return zonedTime - date.getTime();
}

function getZonedParts(date: Date) {
  const parts = ZONED_PARTS_FORMATTER.formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}
