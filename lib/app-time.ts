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
    "00:00"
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
  timeValue: string
) {
  if (!isDateInputValue(dateValue) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeValue)) {
    return null;
  }

  const [year, month, day] = dateValue.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hours, minutes);
  const firstOffset = getAppTimeZoneOffset(new Date(utcGuess));
  const firstUtcTime = utcGuess - firstOffset;
  const secondOffset = getAppTimeZoneOffset(new Date(firstUtcTime));
  const utcTime =
    secondOffset === firstOffset ? firstUtcTime : utcGuess - secondOffset;
  const date = new Date(utcTime);

  if (Number.isNaN(date.getTime())) return null;

  return date;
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
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function getAppTimeZoneOffset(date: Date) {
  const parts = getZonedParts(date);
  const zonedTime = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  return zonedTime - date.getTime();
}

function getZonedParts(date: Date) {
  const parts = ZONED_PARTS_FORMATTER.formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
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
