"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import {
  Clock3,
  Loader2,
  Plus,
  Save,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  deleteEmployeeClockRecord,
  getEmployeeClockRecords,
  saveEmployeeClockRecords,
  type EditableClockRecord,
} from "@/app/(admin)/dashboard-admin/clock-record-actions";
import { parseDateAndTimeInAppTimeZone } from "@/lib/app-time";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type EmployeeOption = {
  id: string;
  name: string;
  username: string;
  employeeCode: string | null;
};

type EditClockRecordsModalProps = {
  employees: EmployeeOption[];
  today: string;
};

export function EditClockRecordsModal({
  employees,
  today,
}: EditClockRecordsModalProps) {
  const [open, setOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [selectedRange, setSelectedRange] = useState<DateRange>({
    from: parseDateInputValue(today),
    to: parseDateInputValue(today),
  });
  const [records, setRecords] = useState<EditableClockRecord[]>([]);
  const [initialRecords, setInitialRecords] = useState<EditableClockRecord[]>(
    []
  );
  const [pendingRemovalIndex, setPendingRemovalIndex] = useState<number | null>(
    null
  );
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [isLoading, startLoading] = useTransition();
  const [isSaving, startSaving] = useTransition();
  const rangeValues = useMemo(
    () => getRangeInputValues(selectedRange, today),
    [selectedRange, today]
  );
  const hasChanges = serializeRecords(records) !== serializeRecords(initialRecords);
  const validationError = getRecordsValidationError(records);
  const selectedEmployee = employees.find((employee) => employee.id === employeeId);

  useEffect(() => {
    if (!open || !employeeId) {
      return;
    }

    startLoading(async () => {
      const result = await getEmployeeClockRecords({
        employeeId,
        from: rangeValues.from,
        to: rangeValues.to,
      });

      if (result.status === "success") {
        setRecords(result.records);
        setInitialRecords(result.records);
        setStatus("success");
      } else {
        setRecords([]);
        setInitialRecords([]);
        setStatus("error");
      }

      setMessage(result.message);
    });
  }, [employeeId, open, rangeValues.from, rangeValues.to]);

  function handleAddRecord() {
    const baseDate = rangeValues.from;

    setRecords((currentRecords) => [
      ...currentRecords,
      {
        id: null,
        date: baseDate,
        clockInTime: "09:00",
        clockOutTime: "",
      },
    ]);
    setMessage("");
    setStatus("idle");
  }

  function handleRecordChange(
    index: number,
    key: "date" | "clockInTime" | "clockOutTime",
    value: string
  ) {
    const nextValue =
      key === "clockInTime" || key === "clockOutTime"
        ? normalizeTimeInput(value)
        : value;

    setRecords((currentRecords) =>
      currentRecords.map((record, recordIndex) =>
        recordIndex === index ? { ...record, [key]: nextValue } : record
      )
    );
  }

  function handleRemoveRecord(index: number) {
    const record = records[index];

    if (!record?.id) {
      setRecords((currentRecords) =>
        currentRecords.filter((_, recordIndex) => recordIndex !== index)
      );
      setInitialRecords((currentRecords) =>
        currentRecords.filter((_, recordIndex) => recordIndex !== index)
      );
      setMessage("");
      setStatus("idle");
      setPendingRemovalIndex(null);
      return;
    }

    if (!employeeId || isSaving) return;

    startSaving(async () => {
      const result = await deleteEmployeeClockRecord({
        employeeId,
        recordId: record.id as string,
        from: rangeValues.from,
        to: rangeValues.to,
      });

      if (result.status === "success") {
        setRecords((currentRecords) =>
          currentRecords.filter((currentRecord) => currentRecord.id !== record.id)
        );
        setInitialRecords((currentRecords) =>
          currentRecords.filter((currentRecord) => currentRecord.id !== record.id)
        );
        setStatus("success");
        toast.success("Clock record removed.", {
          position: "top-center",
          autoClose: 1800,
        });
      } else {
        setStatus("error");
        toast.error(result.message, {
          position: "top-center",
          autoClose: 2400,
        });
      }

      setMessage(result.message);
      setPendingRemovalIndex(null);
    });
  }

  function handleSave() {
    if (!employeeId || !hasChanges || isSaving) return;

    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      toast.error(validationError, {
        position: "top-center",
        autoClose: 2200,
      });
      return;
    }

    startSaving(async () => {
      const result = await saveEmployeeClockRecords({
        employeeId,
        from: rangeValues.from,
        to: rangeValues.to,
        records,
      });

      if (result.status === "success") {
        setRecords(result.records);
        setInitialRecords(result.records);
        setStatus("success");
        setOpen(false);
        toast.success("Clock records saved successfully.", {
          position: "top-center",
          autoClose: 1800,
        });
      } else {
        setStatus("error");
        toast.error(result.message, {
          position: "top-center",
          autoClose: 2400,
        });
      }

      setMessage(result.message);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-950/10"
      >
        <Settings className="size-4" aria-hidden="true" />
        Edit record
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-clock-records-title"
          className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/45 px-4"
        >
          <div className="max-h-[90vh] w-full max-w-6xl overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 p-5">
              <div>
                <h2
                  id="edit-clock-records-title"
                  className="text-lg font-semibold tracking-tight text-zinc-950"
                >
                  Edit clock records
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Correct forgotten, wrong, or missing clock entries.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close edit clock records"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-950"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid max-h-[calc(90vh-82px)] gap-5 overflow-auto p-5 xl:grid-cols-[360px_minmax(0,1fr)]">
              <div className="grid content-start gap-4">
                <label className="grid gap-2 text-sm font-semibold text-zinc-800">
                  Employee
                  <select
                    value={employeeId}
                    onChange={(event) => setEmployeeId(event.target.value)}
                    className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15
                    cursor-pointer"
                  >
                    <option value="">Choose employee</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.name} (@{employee.username}
                        {employee.employeeCode
                          ? `, code ${employee.employeeCode}`
                          : ""}
                        )
                      </option>
                    ))}
                  </select>
                </label>

                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <DayPicker
                    mode="range"
                    selected={selectedRange}
                    onSelect={(range) => {
                      setSelectedRange(range ?? { from: parseDateInputValue(today) });
                    }}
                    fixedWeeks
                    className="relative"
                    classNames={{
                      months: "grid gap-5",
                      month:
                        "rounded-lg bg-white p-3 shadow-sm ring-1 ring-zinc-200",
                      month_caption:
                        "mb-3 flex h-9 items-center justify-center text-sm font-semibold text-zinc-950",
                      nav: "absolute right-4 top-4 flex items-center gap-2",
                      button_previous:
                        "inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50",
                      button_next:
                        "inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50",
                      chevron: "size-4 fill-zinc-700",
                      month_grid:
                        "w-full table-fixed border-separate border-spacing-1",
                      weekdays:
                        "text-xs font-semibold uppercase text-zinc-400",
                      weekday: "h-8 text-center",
                      day: "p-0 text-center align-middle",
                      day_button:
                        "mx-auto flex size-9 items-center justify-center rounded-lg text-sm font-semibold text-zinc-700 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/20",
                      outside: "opacity-30",
                      today:
                        "rounded-lg ring-2 ring-amber-300 [&>button]:text-amber-900",
                      selected:
                        "[&>button]:bg-emerald-700 [&>button]:text-white [&>button]:hover:bg-emerald-800",
                      range_middle:
                        "rounded-lg bg-emerald-50 [&>button]:bg-emerald-50 [&>button]:text-emerald-900",
                      range_start: "rounded-lg bg-emerald-700",
                      range_end: "rounded-lg bg-emerald-700",
                    }}
                  />
                </div>

                <div className="rounded-lg border border-zinc-200 bg-white p-3 text-sm text-zinc-600">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                    Selection
                  </span>
                  <span className="mt-1 block font-semibold text-zinc-950">
                    {selectedEmployee?.name ?? "No employee selected"}
                  </span>
                  <span className="mt-1 block">
                    {formatDisplayDate(rangeValues.from)} to{" "}
                    {formatDisplayDate(rangeValues.to)}
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold tracking-tight">
                      Clock entries
                    </h3>
                    <p className="mt-1 text-sm text-zinc-500">
                      Add or correct clock-in and clock-out times.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAddRecord}
                      disabled={!employeeId}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:pointer-events-none disabled:opacity-50"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add clock
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={
                        !hasChanges || !employeeId || isSaving || !!validationError
                      }
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:pointer-events-none disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Save className="size-4" aria-hidden="true" />
                      )}
                      Save
                    </button>
                  </div>
                </div>

                {message || validationError ? (
                  <div
                    aria-live="polite"
                    className="border-b border-zinc-100 px-5 py-3 text-sm font-semibold"
                  >
                    {message ? (
                      <span
                        className={
                          status === "error"
                            ? "text-red-700"
                            : "text-emerald-800"
                        }
                      >
                        {message}
                      </span>
                    ) : null}
                    {validationError ? (
                      <span className="ml-2 text-red-700">
                        {validationError}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left">
                    <thead className="bg-zinc-50 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Clock in time</th>
                        <th className="px-5 py-3">Clock out time</th>
                        <th className="px-5 py-3">Total time</th>
                        <th className="px-5 py-3">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-sm">
                      {records.length > 0 ? (
                        records.map((record, index) => (
                          <tr key={record.id ?? `new-${index}`}>
                            <td className="px-5 py-4">
                              <input
                                type="date"
                                value={record.date}
                                onChange={(event) =>
                                  handleRecordChange(
                                    index,
                                    "date",
                                    event.target.value
                                  )
                                }
                                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
                              />
                            </td>
                            <td className="px-5 py-4">
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-2][0-9]:[0-5][0-9]"
                                placeholder="08:00"
                                maxLength={5}
                                value={record.clockInTime}
                                onChange={(event) =>
                                  handleRecordChange(
                                    index,
                                    "clockInTime",
                                    event.target.value
                                  )
                                }
                                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
                              />
                            </td>
                            <td className="px-5 py-4">
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-2][0-9]:[0-5][0-9]"
                                placeholder="17:00"
                                maxLength={5}
                                value={record.clockOutTime}
                                onChange={(event) =>
                                  handleRecordChange(
                                    index,
                                    "clockOutTime",
                                    event.target.value
                                  )
                                }
                                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
                              />
                            </td>
                            <td className="px-5 py-4">
                              <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                                <Clock3
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                {formatTotalTime(record)}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() => setPendingRemovalIndex(index)}
                                aria-label="Remove clock record"
                                className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-700 transition hover:bg-red-50"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-10 text-center text-sm text-zinc-500"
                          >
                            {isLoading
                              ? "Loading records..."
                              : employeeId
                                ? "No records found. Use Add clock to create one."
                                : "Choose an employee to load records."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <ConfirmDialog
            open={pendingRemovalIndex !== null}
            title="Remove clock record?"
            eyebrow={
              pendingRemovalIndex !== null
                ? formatRecordLabel(records[pendingRemovalIndex])
                : ""
            }
            description="Are you sure you want to remove this clock record? Existing records will be deleted from the database now."
            icon={<Trash2 className="size-5" aria-hidden="true" />}
            titleId="remove-clock-record-title"
            descriptionId="remove-clock-record-description"
            closeLabel="Close remove clock record confirmation"
            onClose={() => setPendingRemovalIndex(null)}
          >
            <button
              type="button"
              onClick={() => setPendingRemovalIndex(null)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-700/15"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingRemovalIndex !== null) {
                  handleRemoveRecord(pendingRemovalIndex);
                }
              }}
              disabled={isSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-red-700/25"
            >
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              Remove record
            </button>
          </ConfirmDialog>
        </div>
      ) : null}
    </>
  );
}

function getRangeInputValues(range: DateRange, fallbackDate: string) {
  const from = range.from ? formatDateInputValue(range.from) : fallbackDate;
  const to = range.to ? formatDateInputValue(range.to) : from;

  return from <= to ? { from, to } : { from: to, to: from };
}

function parseDateInputValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parseDateInputValue(value));
}

function formatTotalTime(record: EditableClockRecord) {
  if (!record.date || !record.clockInTime) return "0:00";

  const clockIn = parseDateAndTimeInAppTimeZone(
    record.date,
    record.clockInTime
  );
  const clockOut = record.clockOutTime
    ? parseDateAndTimeInAppTimeZone(record.date, record.clockOutTime)
    : new Date();

  if (!clockIn || !clockOut) return "0:00";
  if (clockOut < clockIn) return "0:00";

  const totalMinutes = Math.round(
    (clockOut.getTime() - clockIn.getTime()) / 60000
  );
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

function normalizeTimeInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);

  if (digits.length <= 2) return digits;

  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function serializeRecords(records: EditableClockRecord[]) {
  return JSON.stringify(
    records.map((record) => ({
      id: record.id,
      date: record.date,
      clockInTime: record.clockInTime,
      clockOutTime: record.clockOutTime,
    }))
  );
}

function getRecordsValidationError(records: EditableClockRecord[]) {
  for (const record of records) {
    const error = getRecordValidationError(record);

    if (error) return error;
  }

  return "";
}

function getRecordValidationError(record: EditableClockRecord) {
  if (!record.date) return "Date required";
  if (!record.clockInTime) return "Clock-in required";

  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(record.clockInTime)) {
    return "Use HH:mm";
  }

  if (!record.clockOutTime) return "";

  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(record.clockOutTime)) {
    return "Use HH:mm";
  }

  const clockIn = parseDateAndTimeInAppTimeZone(
    record.date,
    record.clockInTime
  );
  const clockOut = parseDateAndTimeInAppTimeZone(
    record.date,
    record.clockOutTime
  );

  if (!clockIn || !clockOut) return "Invalid time";

  if (clockOut <= clockIn) return "Out must be after in";

  return "";
}

function formatRecordLabel(record: EditableClockRecord | undefined) {
  if (!record) return "";

  return `${record.date || "No date"} · ${
    record.clockInTime || "--:--"
  } to ${record.clockOutTime || "pending"}`;
}
