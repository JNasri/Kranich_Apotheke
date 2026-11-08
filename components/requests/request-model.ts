import {
  addDaysToDateInputValue,
  formatDateInputValueInAppTimeZone,
  getDateRangeInAppTimeZone,
} from "@/lib/app-time";
import { calendarDays, isCalendarDate } from "@/lib/reports";

export const requestTypes = ["CORRECTION", "LEAVE", "SICK", "OTHER"] as const;
export const requestStatuses = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ACKNOWLEDGED",
  "CANCELLED",
] as const;
export type RequestKind = (typeof requestTypes)[number];
export type RequestState = {
  status: "idle" | "error" | "success";
  code?:
    | "invalid"
    | "message"
    | "limit"
    | "conflict"
    | "self"
    | "saved"
    | "cancelled"
    | "reviewed"
    | "unavailable";
};

export function requestTypeLabel(type: string, de: boolean): string {
  const labels: Record<string, [string, string]> = {
    CORRECTION: ["Zeitkorrektur", "Time correction"],
    LEAVE: ["Urlaub", "Leave"],
    SICK: ["Krankmeldung", "Sickness notification"],
    OTHER: ["Sonstiges", "Other"],
  };
  return labels[type]?.[de ? 0 : 1] ?? type;
}
export function requestStatusLabel(status: string, de: boolean): string {
  const labels: Record<string, [string, string]> = {
    PENDING: ["Offen", "Pending"],
    APPROVED: ["Genehmigt", "Approved"],
    REJECTED: ["Abgelehnt", "Rejected"],
    ACKNOWLEDGED: ["Zur Kenntnis genommen", "Acknowledged"],
    CANCELLED: ["Zurückgezogen", "Cancelled"],
  };
  return labels[status]?.[de ? 0 : 1] ?? status;
}
export function requestStateMessage(state: RequestState, de: boolean): string {
  const labels: Record<NonNullable<RequestState["code"]>, [string, string]> = {
    invalid: [
      "Bitte wählen Sie eine gültige Anfrageart und einen Zeitraum von höchstens 366 Tagen innerhalb von zwei Jahren vor oder nach heute.",
      "Choose a valid request type and a period of at most 366 days within two years before or after today.",
    ],
    message: [
      "Bitte beschreiben Sie Ihr Anliegen mit höchstens 1.500 Zeichen.",
      "Describe your request using at most 1,500 characters.",
    ],
    limit: [
      "Sie haben bereits 30 offene Anfragen. Bitte warten Sie auf deren Bearbeitung.",
      "You already have 30 pending requests. Please wait for them to be reviewed.",
    ],
    conflict: [
      "Die Anfrage wurde bereits bearbeitet, zurückgezogen oder besteht schon. Bitte laden Sie die Seite neu.",
      "This request has already been reviewed, cancelled, or submitted. Refresh the page.",
    ],
    self: [
      "Eine andere Person aus der Verwaltung muss Ihre Anfrage bearbeiten.",
      "Another manager must review your request.",
    ],
    saved: [
      "Ihre Anfrage wurde eingereicht.",
      "Your request has been submitted.",
    ],
    cancelled: [
      "Die Anfrage wurde zurückgezogen.",
      "The request has been cancelled.",
    ],
    reviewed: [
      "Die Entscheidung wurde gespeichert.",
      "The review has been saved.",
    ],
    unavailable: [
      "Die Änderung konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.",
      "The change could not be saved. Please try again.",
    ],
  };
  return state.code ? labels[state.code][de ? 0 : 1] : "";
}

export function parseRequestInput(form: FormData, now = new Date()) {
  const text = (key: string) =>
    typeof form.get(key) === "string" ? String(form.get(key)).trim() : "";
  const type = text("type");
  const from = text("from");
  const to = text("to");
  const today = formatDateInputValueInAppTimeZone(now);
  if (
    !requestTypes.includes(type as RequestKind) ||
    !isCalendarDate(from) ||
    !isCalendarDate(to) ||
    from > to ||
    calendarDays(from, to) > 366 ||
    from < addDaysToDateInputValue(today, -732) ||
    to > addDaysToDateInputValue(today, 732)
  )
    return { error: "invalid" as const };
  const range = getDateRangeInAppTimeZone(from, to);
  if (!range) return { error: "invalid" as const };
  // Do not persist diagnoses or health free text, even when posted outside the UI.
  const message = type === "SICK" ? "SICKNESS_NOTIFICATION" : text("message");
  if (
    message.length > 1500 ||
    ((type === "CORRECTION" || type === "OTHER") && !message)
  )
    return { error: "message" as const };
  // Request dates are inclusive calendar dates, stored as Berlin midnight for each date.
  const end = getDateRangeInAppTimeZone(to, to)!;
  return {
    data: {
      type: type as RequestKind,
      startDate: range.startDate,
      endDate: end.startDate,
      message,
    },
  };
}

export function cancellationWhere(
  id: string,
  pharmacyId: string,
  userId: string,
) {
  return { id, pharmacyId, userId, status: "PENDING" as const };
}
export function reviewWhere(
  id: string,
  pharmacyId: string,
  reviewerId: string,
  type: RequestKind,
) {
  return {
    id,
    pharmacyId,
    userId: { not: reviewerId },
    type,
    status: "PENDING" as const,
  };
}
