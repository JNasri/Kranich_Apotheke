"use client";

import { useMemo, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useLocale } from "next-intl";
import { Dialog } from "radix-ui";
import { Ban, Clock3, Loader2, Plus, Save, Settings2, X } from "lucide-react";
import {
  deleteEmployeeClockRecord,
  getEmployeeClockRecords,
  saveEmployeeClockRecords,
  type EditableClockRecord,
} from "@/app/(admin)/dashboard-admin/clock-record-actions";
import {
  getDateRangeInAppTimeZone,
  parseDateAndTimeInAppTimeZone,
} from "@/lib/app-time";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type EmployeeOption = { id: string; name: string; username: string };
type Query = { employeeId: string; from: string; to: string };
type Notice = { status: "success" | "error"; message: string } | null;
type EditClockRecordsModalProps = {
  employees: EmployeeOption[];
  today: string;
};

export function EditClockRecordsModal({
  employees,
  today,
}: EditClockRecordsModalProps) {
  const locale = useLocale();
  const de = locale === "de";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<Query>({
    employeeId: "",
    from: today,
    to: today,
  });
  const [loaded, setLoaded] = useState(false);
  const [records, setRecords] = useState<EditableClockRecord[]>([]);
  const [initialRecords, setInitialRecords] = useState<EditableClockRecord[]>(
    [],
  );
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [pendingVoid, setPendingVoid] = useState<EditableClockRecord | null>(
    null,
  );
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState("");
  const [isLoading, startLoading] = useTransition();
  const [isMutating, startMutation] = useTransition();
  const busy = isLoading || isMutating;
  const changedRecords = useMemo(() => {
    const originals = new Map(
      initialRecords.map((record) => [record.id, JSON.stringify(record)]),
    );
    return records.filter(
      (record) =>
        !record.id || JSON.stringify(record) !== originals.get(record.id),
    );
  }, [records, initialRecords]);
  const hasChanges = changedRecords.length > 0;
  const reasonValid = validReason(reason);
  const validationError = useMemo(
    () => validateRecords(changedRecords, query, de),
    [changedRecords, query, de],
  );
  const employee = employees.find((item) => item.id === query.employeeId);

  function discardChanges() {
    return (
      !hasChanges ||
      window.confirm(
        de
          ? "Ungespeicherte Änderungen verwerfen?"
          : "Discard unsaved changes?",
      )
    );
  }

  function changeOpen(next: boolean) {
    if (!next && (busy || pendingVoid || !discardChanges())) return;
    if (!next) {
      setRecords(initialRecords);
      setReason("");
      setNotice(null);
    }
    setOpen(next);
  }

  function changeQuery(key: keyof Query, value: string) {
    if (busy || !discardChanges()) return;
    setQuery((current) => ({ ...current, [key]: value }));
    setRecords([]);
    setInitialRecords([]);
    setLoaded(false);
    setReason("");
    setNotice(null);
  }

  function loadRecords() {
    if (busy || !query.employeeId || !discardChanges()) return;
    const range = getDateRangeInAppTimeZone(query.from, query.to);
    if (
      !range ||
      query.from > query.to ||
      range.endDate.getTime() - range.startDate.getTime() > 367 * 86400000
    ) {
      setNotice({
        status: "error",
        message: de
          ? "Wählen Sie einen gültigen Zeitraum von höchstens einem Jahr."
          : "Choose a valid date range of up to one year.",
      });
      return;
    }
    startLoading(async () => {
      try {
        const result = await getEmployeeClockRecords(query);
        if (result.status === "error") {
          setNotice(result);
          return;
        }
        setRecords(result.records);
        setInitialRecords(result.records);
        setLoaded(true);
        setReason("");
        setNotice({
          status: "success",
          message: de ? "Zeiteinträge geladen." : "Time entries loaded.",
        });
      } catch (error) {
        unstable_rethrow(error);
        setNotice({
          status: "error",
          message: de
            ? "Die Zeiteinträge konnten nicht geladen werden. Bitte erneut versuchen."
            : "Time entries could not be loaded. Please try again.",
        });
      }
    });
  }

  function changeRecord(
    index: number,
    key: "date" | "clockInTime" | "clockOutTime" | "clockOutDate",
    value: string,
  ) {
    setRecords((current) =>
      current.map((record, row) => {
        if (row !== index) return record;
        return {
          ...record,
          [key]: value,
          ...(key === "date" && record.clockOutDate === record.date
            ? { clockOutDate: value }
            : {}),
          ...(key === "clockOutTime" && !value ? { clockOutDate: "" } : {}),
        };
      }),
    );
    setNotice(null);
  }

  function addRecord() {
    if (!loaded || busy) return;
    setRecords((current) => [
      ...current,
      {
        id: null,
        date: query.from,
        clockInTime: "",
        clockOutTime: "",
        clockOutDate: "",
      },
    ]);
    setNotice(null);
  }

  function saveRecords() {
    if (busy || !loaded || !hasChanges) return;
    if (!reasonValid || validationError) {
      setNotice({
        status: "error",
        message:
          validationError ||
          (de
            ? "Geben Sie eine Begründung mit 5–500 Zeichen ein."
            : "Enter a reason of 5–500 characters."),
      });
      return;
    }
    startMutation(async () => {
      try {
        const result = await saveEmployeeClockRecords({
          ...query,
          records: changedRecords,
          reason: reason.trim(),
        });
        if (result.status === "error") {
          setNotice(result);
          return;
        }
        setRecords(result.records);
        setInitialRecords(result.records);
        setReason("");
        setNotice({
          status: "success",
          message: de
            ? "Die Korrektur wurde gespeichert."
            : "The correction has been saved.",
        });
      } catch (error) {
        unstable_rethrow(error);
        setNotice({
          status: "error",
          message: de
            ? "Die Korrektur konnte nicht gespeichert werden. Bitte erneut versuchen."
            : "The correction could not be saved. Please try again.",
        });
      }
    });
  }

  function voidRecord() {
    if (!pendingVoid?.id || busy || !validReason(voidReason)) return;
    const recordId = pendingVoid.id;
    const edits = new Map(
      changedRecords
        .filter((record) => record.id)
        .map((record) => [record.id, record]),
    );
    const drafts = records.filter((record) => !record.id);
    startMutation(async () => {
      try {
        const result = await deleteEmployeeClockRecord({
          ...query,
          recordId,
          reason: voidReason.trim(),
          version: pendingVoid.version,
        });
        if (result.status === "error") {
          setVoidError(result.message);
          return;
        }
        setRecords([
          ...result.records.map((record) => edits.get(record.id) ?? record),
          ...drafts,
        ]);
        setInitialRecords(result.records);
        setPendingVoid(null);
        setVoidReason("");
        setVoidError("");
        setNotice({
          status: "success",
          message: de
            ? "Der Zeiteintrag wurde storniert."
            : "The time entry has been voided.",
        });
      } catch (error) {
        unstable_rethrow(error);
        setVoidError(
          de
            ? "Der Eintrag konnte nicht storniert werden. Bitte neu laden und erneut versuchen."
            : "The entry could not be voided. Reload and try again.",
        );
      }
    });
  }

  return (
    <>
      <Dialog.Root open={open} onOpenChange={changeOpen}>
        <Dialog.Trigger asChild>
          <button
            className="button button-secondary"
            type="button"
            disabled={employees.length === 0}
          >
            <Settings2 size={17} aria-hidden="true" />
            {de ? "Zeiten korrigieren" : "Correct time entries"}
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            className="panel fixed left-1/2 top-1/2 z-[61] max-h-[92dvh] w-[calc(100vw-2rem)] max-w-6xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto shadow-2xl"
            onInteractOutside={(event) => {
              if (busy || hasChanges) event.preventDefault();
            }}
            onEscapeKeyDown={(event) => {
              if (busy || pendingVoid) event.preventDefault();
            }}
          >
            <div className="panel-header items-start">
              <div>
                <Dialog.Title asChild>
                  <h2>
                    {de ? "Zeiteinträge korrigieren" : "Correct time entries"}
                  </h2>
                </Dialog.Title>
                <Dialog.Description className="muted mb-0 mt-2 text-sm">
                  {de
                    ? "Zeitzone: Europe/Berlin. Korrekturen und Stornierungen werden mit Begründung dokumentiert."
                    : "Time zone: Europe/Berlin. Corrections and voids are recorded with a reason."}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  className="button button-ghost shrink-0 p-2"
                  type="button"
                  disabled={busy}
                  aria-label={de ? "Schließen" : "Close"}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <div className="panel-body stack">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  loadRecords();
                }}
              >
                <fieldset
                  disabled={busy}
                  className="grid min-w-0 items-end gap-4 border-0 p-0 sm:grid-cols-2 lg:grid-cols-[minmax(200px,1.5fr)_1fr_1fr_auto]"
                >
                  <legend className="sr-only">
                    {de
                      ? "Teammitglied und Zeitraum"
                      : "Team member and period"}
                  </legend>
                  <label className="field" htmlFor="clock-editor-employee">
                    <span>{de ? "Teammitglied" : "Team member"}</span>
                    <select
                      className="input"
                      id="clock-editor-employee"
                      value={query.employeeId}
                      onChange={(event) =>
                        changeQuery("employeeId", event.target.value)
                      }
                      required
                    >
                      <option value="">
                        {de ? "Teammitglied auswählen" : "Choose a team member"}
                      </option>
                      {employees.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} (@{item.username})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field" htmlFor="clock-editor-from">
                    <span>{de ? "Von" : "From"}</span>
                    <input
                      className="input"
                      id="clock-editor-from"
                      type="date"
                      value={query.from}
                      max={query.to || undefined}
                      onChange={(event) =>
                        changeQuery("from", event.target.value)
                      }
                      required
                    />
                  </label>
                  <label className="field" htmlFor="clock-editor-to">
                    <span>{de ? "Bis" : "To"}</span>
                    <input
                      className="input"
                      id="clock-editor-to"
                      type="date"
                      value={query.to}
                      min={query.from || undefined}
                      onChange={(event) =>
                        changeQuery("to", event.target.value)
                      }
                      required
                    />
                  </label>
                  <button
                    className="button button-secondary"
                    type="submit"
                    disabled={!query.employeeId || busy}
                  >
                    {isLoading ? (
                      <Loader2
                        size={16}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock3 size={16} aria-hidden="true" />
                    )}
                    {de ? "Zeiten laden" : "Load entries"}
                  </button>
                </fieldset>
              </form>

              <p
                role={notice?.status === "error" ? "alert" : "status"}
                aria-live="polite"
                aria-atomic="true"
                className={
                  notice?.status === "error"
                    ? "form-error"
                    : "muted mb-0 text-sm"
                }
              >
                {isLoading
                  ? de
                    ? "Zeiteinträge werden geladen …"
                    : "Loading time entries …"
                  : isMutating
                    ? de
                      ? "Änderung wird gespeichert …"
                      : "Saving change …"
                    : localizedMessage(notice?.message ?? "", de)}
              </p>

              {loaded ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveRecords();
                  }}
                  aria-busy={busy}
                >
                  <fieldset
                    className="stack min-w-0 border-0 p-0"
                    disabled={busy}
                  >
                    <legend className="sr-only">
                      {de ? "Zeiteinträge bearbeiten" : "Edit time entries"}
                    </legend>
                    <div className="row flex-wrap justify-between">
                      <div>
                        <h3 className="mb-1 font-semibold">{employee?.name}</h3>
                        <p className="field-help mb-0">
                          {de
                            ? "Ende leer = laufende Schicht. Für Nachtschichten das Enddatum angeben; leer bedeutet derselbe Tag."
                            : "Leave the end time blank for an open shift. Set the end date for overnight shifts; blank means the same day."}
                        </p>
                      </div>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={addRecord}
                        disabled={changedRecords.length >= 100}
                      >
                        <Plus size={16} aria-hidden="true" />
                        {de ? "Eintrag ergänzen" : "Add entry"}
                      </button>
                    </div>
                    <div className="panel table-wrap">
                      <table className="data-table min-w-[980px]">
                        <caption className="sr-only">
                          {de
                            ? "Zeiteinträge im ausgewählten Zeitraum"
                            : "Time entries in the selected period"}
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">{de ? "Datum" : "Date"}</th>
                            <th scope="col">{de ? "Kommen" : "Clock in"}</th>
                            <th scope="col">{de ? "Gehen" : "Clock out"}</th>
                            <th scope="col">
                              {de
                                ? "Enddatum (optional)"
                                : "End date (optional)"}
                            </th>
                            <th scope="col">
                              <span className="sr-only">
                                {de ? "Aktionen" : "Actions"}
                              </span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((record, index) => {
                            const rowLabel =
                              (de ? "Eintrag " : "Entry ") + (index + 1) + ": ";
                            return (
                              <tr key={record.id ?? "draft-" + index}>
                                <td className="min-w-[190px]">
                                  <input
                                    className="input"
                                    type="date"
                                    required
                                    min={query.from}
                                    max={query.to}
                                    value={record.date}
                                    onChange={(event) =>
                                      changeRecord(
                                        index,
                                        "date",
                                        event.target.value,
                                      )
                                    }
                                    aria-label={
                                      rowLabel + (de ? "Datum" : "Date")
                                    }
                                  />
                                </td>
                                <td className="min-w-[145px]">
                                  <input
                                    className="input tabular-nums"
                                    type="time"
                                    required
                                    value={record.clockInTime}
                                    onChange={(event) =>
                                      changeRecord(
                                        index,
                                        "clockInTime",
                                        event.target.value,
                                      )
                                    }
                                    aria-label={
                                      rowLabel + (de ? "Kommen" : "Clock in")
                                    }
                                  />
                                </td>
                                <td className="min-w-[145px]">
                                  <input
                                    className="input tabular-nums"
                                    type="time"
                                    value={record.clockOutTime}
                                    onChange={(event) =>
                                      changeRecord(
                                        index,
                                        "clockOutTime",
                                        event.target.value,
                                      )
                                    }
                                    aria-label={
                                      rowLabel + (de ? "Gehen" : "Clock out")
                                    }
                                  />
                                </td>
                                <td className="min-w-[190px]">
                                  <input
                                    className="input"
                                    type="date"
                                    min={record.date}
                                    value={record.clockOutDate ?? ""}
                                    onChange={(event) =>
                                      changeRecord(
                                        index,
                                        "clockOutDate",
                                        event.target.value,
                                      )
                                    }
                                    aria-label={
                                      rowLabel +
                                      (de
                                        ? "Enddatum, leer für denselben Tag"
                                        : "End date, blank for the same day")
                                    }
                                  />
                                </td>
                                <td>
                                  {record.id ? (
                                    <button
                                      className="button button-danger"
                                      type="button"
                                      onClick={() => {
                                        setPendingVoid(record);
                                        setVoidReason("");
                                        setVoidError("");
                                      }}
                                      aria-label={
                                        rowLabel + (de ? "stornieren" : "void")
                                      }
                                    >
                                      <Ban size={15} aria-hidden="true" />
                                      {de ? "Stornieren" : "Void"}
                                    </button>
                                  ) : (
                                    <button
                                      className="button button-ghost"
                                      type="button"
                                      onClick={() =>
                                        setRecords((current) =>
                                          current.filter(
                                            (_, row) => row !== index,
                                          ),
                                        )
                                      }
                                      aria-label={
                                        rowLabel +
                                        (de
                                          ? "Entwurf verwerfen"
                                          : "Discard draft")
                                      }
                                    >
                                      <X size={15} aria-hidden="true" />
                                      {de ? "Verwerfen" : "Discard"}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {!records.length ? (
                        <div className="empty-state">
                          <Clock3
                            size={26}
                            strokeWidth={1.4}
                            aria-hidden="true"
                          />
                          <h3>
                            {de
                              ? "Keine Zeiteinträge vorhanden"
                              : "No time entries yet"}
                          </h3>
                          <p>
                            {de
                              ? "Ergänzen Sie bei Bedarf einen Eintrag für diesen Zeitraum."
                              : "Add an entry for this period if needed."}
                          </p>
                        </div>
                      ) : null}
                    </div>
                    {records.length >= 500 ? (
                      <p className="field-help">
                        {de
                          ? "Es werden höchstens 500 Einträge geladen. Wählen Sie für weitere Einträge einen kürzeren Zeitraum."
                          : "At most 500 entries are loaded. Choose a shorter period to see more entries."}
                      </p>
                    ) : null}
                    <label className="field" htmlFor="clock-editor-reason">
                      <span>
                        {de
                          ? "Begründung der Korrektur"
                          : "Reason for correction"}
                      </span>
                      <textarea
                        className="input"
                        id="clock-editor-reason"
                        required
                        minLength={5}
                        maxLength={500}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        aria-describedby="clock-editor-reason-help"
                      />
                      <span
                        className="field-help"
                        id="clock-editor-reason-help"
                      >
                        {de ? "5–500 Zeichen." : "5–500 characters."}
                      </span>
                    </label>
                    {hasChanges && validationError ? (
                      <p className="form-error" role="status">
                        {validationError}
                      </p>
                    ) : null}
                    <div className="form-actions">
                      {hasChanges ? (
                        <span className="muted mr-auto self-center text-sm">
                          {de
                            ? changedRecords.length === 1
                              ? "1 ungespeicherter Eintrag"
                              : changedRecords.length +
                                " ungespeicherte Einträge"
                            : changedRecords.length === 1
                              ? "1 unsaved entry"
                              : changedRecords.length + " unsaved entries"}
                        </span>
                      ) : null}
                      <button
                        className="button"
                        type="submit"
                        disabled={
                          !hasChanges ||
                          !reasonValid ||
                          Boolean(validationError) ||
                          busy
                        }
                      >
                        {isMutating ? (
                          <Loader2
                            size={17}
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Save size={17} aria-hidden="true" />
                        )}
                        {de ? "Korrektur speichern" : "Save correction"}
                      </button>
                    </div>
                  </fieldset>
                </form>
              ) : (
                <div className="empty-state">
                  <Clock3 size={28} strokeWidth={1.3} aria-hidden="true" />
                  <h3>{de ? "Zeitraum auswählen" : "Choose a period"}</h3>
                  <p>
                    {de
                      ? "Wählen Sie ein Teammitglied und laden Sie die zugehörigen Zeiteinträge."
                      : "Choose a team member and load their time entries."}
                  </p>
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={Boolean(pendingVoid)}
        title={de ? "Zeiteintrag stornieren?" : "Void time entry?"}
        description={
          de
            ? "Der Eintrag wird aus der Arbeitszeitberechnung genommen. Der ursprüngliche Nachweis und Ihre Begründung bleiben dokumentiert."
            : "The entry will be excluded from working time totals. The original record and your reason remain documented."
        }
        eyebrow={employee?.name}
        icon={<Ban size={20} aria-hidden="true" />}
        closeLabel={de ? "Abbrechen" : "Cancel"}
        onClose={() => {
          if (!isMutating) setPendingVoid(null);
        }}
      >
        <form
          className="stack w-full"
          onSubmit={(event) => {
            event.preventDefault();
            voidRecord();
          }}
          aria-busy={isMutating}
        >
          <label className="field" htmlFor="void-clock-reason">
            <span>
              {de ? "Begründung der Stornierung" : "Reason for voiding"}
            </span>
            <textarea
              className="input"
              id="void-clock-reason"
              required
              minLength={5}
              maxLength={500}
              value={voidReason}
              disabled={isMutating}
              onChange={(event) => setVoidReason(event.target.value)}
              aria-describedby="void-clock-reason-help"
            />
            <span className="field-help" id="void-clock-reason-help">
              {de
                ? "5–500 Zeichen. Andere ungespeicherte Korrekturen bleiben als Entwurf erhalten."
                : "5–500 characters. Other unsaved corrections remain as drafts."}
            </span>
          </label>
          <p
            role={voidError ? "alert" : "status"}
            aria-live="polite"
            className={voidError ? "form-error" : "muted text-sm"}
          >
            {isMutating
              ? de
                ? "Eintrag wird storniert …"
                : "Voiding entry …"
              : localizedMessage(voidError, de)}
          </p>
          <div className="form-actions">
            <button
              className="button button-ghost"
              type="button"
              disabled={isMutating}
              onClick={() => setPendingVoid(null)}
            >
              {de ? "Abbrechen" : "Cancel"}
            </button>
            <button
              className="button button-danger"
              type="submit"
              disabled={isMutating || !validReason(voidReason)}
            >
              {isMutating ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Ban size={16} aria-hidden="true" />
              )}
              {de ? "Eintrag stornieren" : "Void entry"}
            </button>
          </div>
        </form>
      </ConfirmDialog>
    </>
  );
}

function validReason(reason: string) {
  const length = reason.trim().length;
  return length >= 5 && length <= 500;
}

function localizedMessage(message: string, de: boolean) {
  return message.split(" / ")[de ? 0 : 1] ?? message;
}

function validateRecords(
  records: EditableClockRecord[],
  query: Query,
  de: boolean,
) {
  if (records.length > 100)
    return de
      ? "Speichern Sie höchstens 100 Korrekturen gleichzeitig."
      : "Save up to 100 corrections at a time.";
  for (const record of records) {
    const clockIn = parseDateAndTimeInAppTimeZone(
      record.date,
      record.clockInTime,
    );
    const clockOut = record.clockOutTime
      ? parseDateAndTimeInAppTimeZone(
          record.clockOutDate || record.date,
          record.clockOutTime,
        )
      : null;
    if (!clockIn || (record.clockOutTime && !clockOut))
      return de
        ? "Prüfen Sie Datum und Uhrzeit. Nicht eindeutige Zeiten bei der Zeitumstellung sind nicht zulässig."
        : "Check the date and time. Ambiguous daylight-saving times are not allowed.";
    if (record.date < query.from || record.date > query.to)
      return de
        ? "Das Anfangsdatum muss im ausgewählten Zeitraum liegen."
        : "The start date must be inside the selected period.";
    if (clockOut && clockOut <= clockIn)
      return de
        ? "Das Ende muss nach dem Beginn liegen. Geben Sie für Nachtschichten das passende Enddatum an."
        : "The end must be after the start. Set the correct end date for overnight shifts.";
    if (record.id && !record.version)
      return de
        ? "Die Version des Eintrags fehlt. Laden Sie die Zeiten erneut."
        : "The entry version is missing. Reload the time entries.";
  }
  return "";
}
