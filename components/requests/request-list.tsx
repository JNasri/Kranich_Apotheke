import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/app-time";
import { CancelRequestForm, ReviewRequestForm } from "./request-forms";
import {
  requestStatusLabel,
  requestTypeLabel,
  type RequestKind,
} from "./request-model";

export type ListedRequest = {
  id: string;
  userId: string;
  type: RequestKind;
  status: string;
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  message: string;
  reviewNote: string | null;
  reviewedAt: Date | null;
  user: { name: string };
  reviewedBy: { name: string } | null;
};

export function RequestList({
  requests,
  de,
  viewerId,
  manager = false,
}: {
  requests: ListedRequest[];
  de: boolean;
  viewerId: string;
  manager?: boolean;
}) {
  const date = (value: Date) =>
    value.toLocaleDateString(de ? "de-DE" : "en-GB", {
      timeZone: APP_TIME_ZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  return (
    <div className="request-list stack">
      {requests.length ? (
        requests.map((request) => (
          <article className="panel request-card" key={request.id}>
            <div className="row justify-between gap-3 flex-wrap">
              <div>
                <p className="muted">
                  {manager
                    ? request.user.name
                    : (de ? "Eingereicht" : "Submitted") +
                      " · " +
                      date(request.createdAt)}
                </p>
                <h3>{requestTypeLabel(request.type, de)}</h3>
              </div>
              <span
                className={`status-badge ${request.status === "PENDING" ? "status-pending" : ""}`}
              >
                {requestStatusLabel(request.status, de)}
              </span>
            </div>
            <p>
              <strong>
                {date(request.startDate)}
                {request.startDate.getTime() !== request.endDate.getTime()
                  ? ` – ${date(request.endDate)}`
                  : ""}
              </strong>
            </p>
            {manager ? (
              <p className="field-hint">
                {de ? "Eingereicht am" : "Submitted on"}{" "}
                {date(request.createdAt)}
              </p>
            ) : null}
            {request.type !== "SICK" && request.message ? (
              <p className="request-message whitespace-pre-wrap break-words">
                {request.message}
              </p>
            ) : null}
            {request.type !== "SICK" && request.reviewNote ? (
              <div className="notice whitespace-pre-wrap break-words">
                <strong>{de ? "Rückmeldung: " : "Review note: "}</strong>
                {request.reviewNote}
              </div>
            ) : null}
            {request.reviewedAt ? (
              <p className="field-hint">
                {de ? "Bearbeitet" : "Reviewed"} {date(request.reviewedAt)}
                {request.reviewedBy ? ` · ${request.reviewedBy.name}` : ""}
              </p>
            ) : null}
            {request.type === "CORRECTION" &&
            request.status === "ACKNOWLEDGED" ? (
              <p className="field-hint">
                {de
                  ? "Zeitkorrekturen werden separat in den Buchungen und im Protokoll dokumentiert."
                  : "Time corrections are recorded separately in attendance records and the audit log."}
              </p>
            ) : null}
            {request.status === "PENDING" ? (
              manager ? (
                request.userId === viewerId ? (
                  <p className="notice">
                    {de
                      ? "Ihre eigene Anfrage muss eine andere Person aus der Verwaltung bearbeiten."
                      : "Another manager must review your own request."}
                  </p>
                ) : (
                  <ReviewRequestForm
                    id={request.id}
                    type={request.type}
                    de={de}
                  />
                )
              ) : (
                <CancelRequestForm id={request.id} de={de} />
              )
            ) : null}
            {manager &&
            request.type === "CORRECTION" &&
            request.status === "PENDING" ? (
              <Link href="/dashboard-admin" className="text-link">
                {de
                  ? "Arbeitszeiten in der Teamübersicht prüfen"
                  : "Review time records in the team overview"}
              </Link>
            ) : null}
          </article>
        ))
      ) : (
        <div className="panel empty-state">
          <h3>
            {de
              ? "Keine Anfragen in dieser Ansicht"
              : "No requests in this view"}
          </h3>
          <p className="muted">
            {de
              ? "Wählen Sie einen anderen Filter oder reichen Sie eine neue Anfrage ein."
              : "Choose another filter or submit a new request."}
          </p>
        </div>
      )}
    </div>
  );
}
