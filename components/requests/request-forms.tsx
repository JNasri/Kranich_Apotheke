"use client";

import { useActionState, useId, useState } from "react";
import {
  createRequest,
  cancelRequest,
} from "@/app/(employee)/dashboard-employee/requests/actions";
import { reviewRequest } from "@/app/(admin)/dashboard-admin/requests/actions";
import {
  requestStateMessage,
  requestTypeLabel,
  requestTypes,
  type RequestKind,
  type RequestState,
} from "./request-model";

const initial: RequestState = { status: "idle" };

function Feedback({ state, de }: { state: RequestState; de: boolean }) {
  return state.code ? (
    <p
      className={state.status === "error" ? "form-error" : "form-success"}
      role={state.status === "error" ? "alert" : "status"}
    >
      {requestStateMessage(state, de)}
    </p>
  ) : null;
}

export function CreateRequestForm({
  de,
  today,
  min,
  max,
}: {
  de: boolean;
  today: string;
  min: string;
  max: string;
}) {
  const [state, action, pending] = useActionState(createRequest, initial);
  const [type, setType] = useState<RequestKind>("CORRECTION");
  const id = useId();
  return (
    <form action={action} className="request-form stack">
      <div className="field">
        <label htmlFor={`${id}-type`}>
          {de ? "Anfrageart" : "Request type"}
        </label>
        <select
          className="input"
          id={`${id}-type`}
          name="type"
          value={type}
          onChange={(event) => setType(event.target.value as RequestKind)}
        >
          {requestTypes.map((kind) => (
            <option key={kind} value={kind}>
              {requestTypeLabel(kind, de)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-from`}>
            {de ? "Von (einschließlich)" : "From (inclusive)"}
          </label>
          <input
            className="input"
            type="date"
            id={`${id}-from`}
            name="from"
            defaultValue={today}
            min={min}
            max={max}
            required
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-to`}>
            {de ? "Bis (einschließlich)" : "To (inclusive)"}
          </label>
          <input
            className="input"
            type="date"
            id={`${id}-to`}
            name="to"
            defaultValue={today}
            min={min}
            max={max}
            required
          />
        </div>
      </div>
      {type === "SICK" ? (
        <p className="notice">
          {de
            ? "Nur der Zeitraum wird gespeichert. Keine Diagnosen oder medizinischen Unterlagen übermitteln."
            : "Only the period is stored. Do not send diagnoses or medical documents."}
        </p>
      ) : (
        <div className="field">
          <label htmlFor={`${id}-message`}>
            {type === "CORRECTION"
              ? de
                ? "Gewünschte Zeitkorrektur"
                : "Requested time correction"
              : de
                ? "Nachricht (optional)"
                : "Message (optional)"}
          </label>
          <textarea
            className="input"
            rows={4}
            name="message"
            id={`${id}-message`}
            maxLength={1500}
            required={type !== "LEAVE"}
            aria-describedby={`${id}-hint`}
          />
          <p id={`${id}-hint`} className="field-hint">
            {type === "CORRECTION"
              ? de
                ? "Datum und gewünschte Uhrzeiten · max. 1.500 Zeichen"
                : "Date and requested clock times · max. 1,500 characters"
              : de
                ? "Max. 1.500 Zeichen"
                : "Max. 1,500 characters"}
          </p>
        </div>
      )}
      <Feedback state={state} de={de} />
      <button
        className="button button-primary"
        type="submit"
        disabled={pending}
      >
        {pending
          ? de
            ? "Wird eingereicht …"
            : "Submitting …"
          : de
            ? "Anfrage einreichen"
            : "Submit request"}
      </button>
    </form>
  );
}

export function CancelRequestForm({ id, de }: { id: string; de: boolean }) {
  const [state, action, pending] = useActionState(cancelRequest, initial);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        className="button button-secondary button-sm"
        disabled={pending || state.status === "success"}
        type="submit"
      >
        {pending
          ? de
            ? "Wird zurückgezogen …"
            : "Cancelling …"
          : de
            ? "Anfrage zurückziehen"
            : "Cancel request"}
      </button>
      <Feedback state={state} de={de} />
    </form>
  );
}

export function ReviewRequestForm({
  id,
  type,
  de,
}: {
  id: string;
  type: RequestKind;
  de: boolean;
}) {
  const [state, action, pending] = useActionState(reviewRequest, initial);
  const fieldId = useId();
  return (
    <form action={action} className="stack request-review-form">
      <input type="hidden" name="id" value={id} />
      {type === "CORRECTION" ? (
        <p className="notice">
          {de
            ? "Die Kenntnisnahme ändert keine Arbeitszeiten. Buchungen bei Bedarf zuerst in der Teamübersicht korrigieren."
            : "Acknowledgement does not change time records. Correct records in the team overview first if needed."}
        </p>
      ) : null}
      {type !== "SICK" ? (
        <div className="field">
          <label htmlFor={fieldId}>
            {de ? "Rückmeldung (optional)" : "Review note (optional)"}
          </label>
          <textarea
            className="input"
            id={fieldId}
            name="reviewNote"
            maxLength={1500}
            rows={2}
          />
        </div>
      ) : null}
      <div className="row gap-2 flex-wrap">
        {type === "LEAVE" ? (
          <button
            className="button button-primary button-sm"
            name="decision"
            value="APPROVED"
            disabled={pending || state.status === "success"}
          >
            {de ? "Urlaub genehmigen" : "Approve leave"}
          </button>
        ) : (
          <button
            className="button button-primary button-sm"
            name="decision"
            value="ACKNOWLEDGED"
            disabled={pending || state.status === "success"}
          >
            {de ? "Zur Kenntnis nehmen" : "Acknowledge"}
          </button>
        )}
        {type !== "SICK" ? (
          <button
            className="button button-secondary button-sm"
            name="decision"
            value="REJECTED"
            disabled={pending || state.status === "success"}
          >
            {de ? "Ablehnen" : "Reject"}
          </button>
        ) : null}
      </div>
      <Feedback state={state} de={de} />
    </form>
  );
}
