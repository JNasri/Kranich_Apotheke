"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useLocale } from "next-intl";
import { Dialog } from "radix-ui";
import { toast } from "react-toastify";
import {
  ArrowRight,
  Check,
  CheckCheck,
  Delete,
  LoaderCircle,
  LogIn,
  LogOut,
  X,
} from "lucide-react";
import {
  findEmployeeByCode,
  recordClockEvent,
  type ClockEvent,
} from "@/app/clock-actions";
import { terminalMessage } from "@/components/clock/terminal-messages";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import styles from "@/components/clock/terminal.module.css";

type Employee = { name: string; clockedIn: boolean };
type Confirmation = { name: string; event: ClockEvent; time: string };
type Attempt = { event: ClockEvent; id: string };
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PRIVATE_SESSION_TIMEOUT = 30_000;

export function TerminalPin({
  available,
  onRecorded,
}: {
  available: boolean;
  onRecorded: () => void;
}) {
  const de = useLocale() === "de";
  const [code, setCode] = useState("");
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingStage, setPendingStage] = useState<"lookup" | "clock" | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const lookupToastId = `terminal-code-${useId()}`;
  const lookupToast = useRef({ id: lookupToastId, revision: 0 });
  const selectedCode = useRef("");
  const attempt = useRef<Attempt | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  const dialogOpen = Boolean(employee || confirmation);
  const disabled = pending || dialogOpen || !available;

  const clearLookupError = useCallback(() => {
    setError("");
    toast.dismiss(lookupToast.current.id);
  }, []);

  const showLookupError = useCallback(
    (message: string) => {
      setError(message);
      const previousId = lookupToast.current.id;
      if (toast.isActive(previousId)) {
        toast.update(previousId, {
          render: message,
          type: "error",
          role: "alert",
          autoClose: 5000,
          delay: null,
        });
        return;
      }
      // Updating an exiting toast reuses its animation state. A new toast gets
      // its own React key and cannot be removed by the previous exit cleanup.
      const toastId = `${lookupToastId}-${++lookupToast.current.revision}`;
      lookupToast.current.id = toastId;
      toast.error(message, {
        toastId,
        role: "alert",
        autoClose: 5000,
      });
    },
    [lookupToastId],
  );

  const reset = useCallback(() => {
    generation.current += 1;
    selectedCode.current = "";
    attempt.current = null;
    setCode("");
    setEmployee(null);
    setConfirmation(null);
    clearLookupError();
    setActionError("");
  }, [clearLookupError]);

  useEffect(() => {
    const toastState = lookupToast.current;
    mounted.current = true;
    const clearWhenHidden = () => {
      if (document.hidden) reset();
    };
    const clearBeforeLeaving = () => reset();
    document.addEventListener("visibilitychange", clearWhenHidden);
    window.addEventListener("pagehide", clearBeforeLeaving);
    return () => {
      mounted.current = false;
      generation.current += 1;
      selectedCode.current = "";
      attempt.current = null;
      toast.dismiss(toastState.id);
      document.removeEventListener("visibilitychange", clearWhenHidden);
      window.removeEventListener("pagehide", clearBeforeLeaving);
    };
  }, [reset]);

  useEffect(() => {
    if (!code && !employee && pendingStage !== "lookup") return;
    const timeout = window.setTimeout(() => {
      reset();
      showLookupError(
        de
          ? "Die Eingabe wurde nach 30 Sekunden gelöscht. Bitte beginnen Sie erneut."
          : "Your entry was cleared after 30 seconds. Please start again.",
      );
    }, PRIVATE_SESSION_TIMEOUT);
    return () => window.clearTimeout(timeout);
  }, [code, employee, pendingStage, reset, showLookupError, de]);

  useEffect(() => {
    if (!confirmation) return;
    doneButton.current?.focus();
    const timeout = window.setTimeout(reset, 5_000);
    return () => window.clearTimeout(timeout);
  }, [confirmation, reset]);

  useEffect(() => {
    if (!pending && !dialogOpen && available)
      input.current?.focus({ preventScroll: true });
  }, [pending, dialogOpen, available]);

  function addDigit(digit: string) {
    if (disabled || locked.current) return;
    setCode((current) => (current.length < 6 ? current + digit : current));
    clearLookupError();
    input.current?.focus();
  }

  function lookupEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || locked.current) return;
    if (!/^\d{3,6}$/.test(code)) {
      showLookupError(
        de
          ? "Bitte einen Code mit 3 bis 6 Ziffern eingeben."
          : "Please enter a code with 3 to 6 digits.",
      );
      return;
    }
    const submittedCode = code;
    selectedCode.current = submittedCode;
    attempt.current = null;
    const currentGeneration = ++generation.current;
    locked.current = true;
    setCode("");
    clearLookupError();
    setActionError("");
    setPendingStage("lookup");
    startTransition(async () => {
      try {
        const result = await findEmployeeByCode(submittedCode);
        if (!mounted.current || currentGeneration !== generation.current)
          return;
        if (result.status === "success") {
          clearLookupError();
          setEmployee({
            name: result.employee.name,
            clockedIn: result.employee.clockedIn,
          });
        } else {
          selectedCode.current = "";
          showLookupError(
            terminalMessage(result.message, de) ||
              (de
                ? "Code nicht erkannt. Bitte erneut eingeben."
                : "Code not recognized. Please try again."),
          );
        }
      } catch {
        if (!mounted.current || currentGeneration !== generation.current)
          return;
        selectedCode.current = "";
        showLookupError(
          de
            ? "Der Code konnte nicht geprüft werden. Bitte die Verbindung prüfen und erneut versuchen."
            : "The code could not be checked. Please check the connection and try again.",
        );
      } finally {
        locked.current = false;
        if (mounted.current) setPendingStage(null);
      }
    });
  }

  function book(event: ClockEvent) {
    if (
      locked.current ||
      pending ||
      !employee ||
      !selectedCode.current ||
      !available
    )
      return;
    if ((event === "clock-in") === employee.clockedIn) return;
    // Keep the same receipt key when a response is lost and this intent is retried.
    if (!attempt.current || attempt.current.event !== event)
      attempt.current = { event, id: crypto.randomUUID() };
    const requestId = attempt.current.id;
    const submittedCode = selectedCode.current;
    const currentGeneration = generation.current;
    locked.current = true;
    setActionError("");
    setPendingStage("clock");
    startTransition(async () => {
      try {
        const result = await recordClockEvent(submittedCode, event, requestId);
        if (result.status === "success" && mounted.current) onRecorded();
        if (!mounted.current || currentGeneration !== generation.current)
          return;
        if (result.status === "success") {
          selectedCode.current = "";
          attempt.current = null;
          setCode("");
          setEmployee(null);
          setConfirmation({
            name: result.employee.name,
            event: result.event,
            time: result.time,
          });
          toast.success(de ? "Buchung bestätigt." : "Booking confirmed.", {
            toastId: `terminal-booking-${requestId}`,
            role: "status",
          });
        } else {
          setActionError(
            terminalMessage(result.message, de) ||
              (de
                ? "Buchung nicht bestätigt. Bitte erneut versuchen."
                : "Booking not confirmed. Please try again."),
          );
        }
      } catch {
        if (!mounted.current || currentGeneration !== generation.current)
          return;
        setActionError(
          de
            ? "Keine Bestätigung erhalten. Prüfen Sie die Verbindung und versuchen Sie dieselbe Buchung erneut."
            : "No confirmation received. Check the connection and retry the same booking.",
        );
      } finally {
        locked.current = false;
        if (mounted.current) setPendingStage(null);
      }
    });
  }

  return (
    <>
      <section className={styles.pinPanel} aria-labelledby="terminal-pin-title">
        <div className={styles.pinHeading}>
          <h2 id="terminal-pin-title" className={styles.heading}>
            <label htmlFor="terminal-personal-code">
              {de ? "Mitarbeitercode" : "Employee code"}
            </label>
          </h2>
          <LanguageSwitcher
            label={de ? "Sprache wechseln" : "Change language"}
            compact
          />
        </div>
        <form
          onSubmit={lookupEmployee}
          noValidate
          className={styles.pinForm}
          aria-busy={pending}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !locked.current) {
              event.preventDefault();
              reset();
            }
          }}
        >
          <div className={styles.codeEntry}>
            <input
              ref={input}
              id="terminal-personal-code"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={6}
              value={code}
              onChange={(event) => {
                if (/^\d{0,6}$/.test(event.target.value)) {
                  setCode(event.target.value);
                  clearLookupError();
                }
              }}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-describedby={`terminal-code-help terminal-code-status${error ? " terminal-code-error" : ""}`}
              className={styles.codeInput}
            />
            <button
              type="button"
              onClick={() => {
                reset();
                input.current?.focus();
              }}
              disabled={disabled || !code}
              className={styles.clearButton}
            >
              {de ? "Löschen" : "Clear"}
            </button>
          </div>
          <div
            className={styles.keypad}
            role="group"
            aria-label={de ? "Zifferntastatur" : "Numeric keypad"}
          >
            {DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                className={styles.key}
                onClick={() => addDigit(digit)}
                disabled={disabled || code.length >= 6}
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              className={styles.key}
              disabled={disabled || !code}
              aria-label={de ? "Letzte Ziffer löschen" : "Delete last digit"}
              onClick={() => {
                setCode((current) => current.slice(0, -1));
                clearLookupError();
                input.current?.focus();
              }}
            >
              <Delete
                className={styles.keyIcon}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              className={styles.key}
              onClick={() => addDigit("0")}
              disabled={disabled || code.length >= 6}
            >
              0
            </button>
            <button
              type="submit"
              className={styles.submitKey}
              disabled={disabled || code.length < 3}
              aria-label={de ? "Code prüfen" : "Check code"}
            >
              {pendingStage === "lookup" ? (
                <LoaderCircle
                  className={`${styles.keyIcon} ${styles.spinner}`}
                  aria-hidden="true"
                />
              ) : (
                <Check
                  className={styles.keyIcon}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              )}
              <span>{de ? "Prüfen" : "Check"}</span>
            </button>
          </div>
          <p id="terminal-code-help" className={styles.srOnly}>
            {de
              ? "3–6 Ziffern eingeben. Mit der Eingabetaste bestätigen, mit Escape löschen."
              : "Enter 3–6 digits. Press Enter to confirm or Escape to clear."}
          </p>
          <p id="terminal-code-error" className={styles.srOnly}>
            {error}
          </p>
          <div
            id="terminal-code-status"
            aria-live="polite"
            aria-atomic="true"
            className={styles.codeStatus}
          >
            {pending ? (
              <p className={styles.busyMessage}>
                <LoaderCircle
                  size={18}
                  className={styles.spinner}
                  aria-hidden="true"
                />
                {pendingStage === "clock"
                  ? de
                    ? "Buchung wird bestätigt …"
                    : "Confirming booking …"
                  : de
                    ? "Code wird geprüft …"
                    : "Checking code …"}
              </p>
            ) : null}
          </div>
        </form>
      </section>

      <Dialog.Root
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open && !locked.current) reset();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.dialogOverlay} />
          <Dialog.Content
            className={styles.dialog}
            onEscapeKeyDown={(event) => {
              if (locked.current) event.preventDefault();
            }}
            onPointerDownOutside={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
            onOpenAutoFocus={(event) => {
              const target = (confirmation ? doneButton : actionButton).current;
              if (target && !target.disabled) {
                event.preventDefault();
                target.focus();
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              input.current?.focus();
            }}
            aria-busy={pending}
          >
            {confirmation ? (
              <div className={styles.confirmation}>
                <CheckCheck
                  className={styles.confirmationIcon}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <Dialog.Title className={styles.dialogTitle}>
                  {de ? "Buchung bestätigt" : "Booking confirmed"}
                </Dialog.Title>
                <Dialog.Description className={styles.dialogDescription}>
                  <span className={styles.dialogName}>{confirmation.name}</span>
                  <br />
                  <span className={styles.confirmationTime}>
                    {confirmation.event === "clock-in"
                      ? de
                        ? "Eingestempelt"
                        : "Clocked in"
                      : de
                        ? "Ausgestempelt"
                        : "Clocked out"}
                    {" · "}
                    {confirmation.time}
                  </span>
                </Dialog.Description>
                <button
                  ref={doneButton}
                  type="button"
                  onClick={reset}
                  className={styles.primaryButton}
                >
                  {de ? "Fertig" : "Done"}
                  <ArrowRight size={22} aria-hidden="true" />
                </button>
              </div>
            ) : employee ? (
              <>
                <div className={styles.dialogHeading}>
                  <Dialog.Title className={styles.dialogTitle}>
                    {employee.name}
                  </Dialog.Title>
                  <button
                    type="button"
                    onClick={reset}
                    disabled={pending}
                    aria-label={
                      de
                        ? "Abbrechen und Code löschen"
                        : "Cancel and clear code"
                    }
                    className={styles.closeButton}
                  >
                    <X size={24} aria-hidden="true" />
                  </button>
                </div>
                <Dialog.Description className={styles.dialogDescription}>
                  {employee.clockedIn
                    ? de
                      ? "Aktuell eingestempelt."
                      : "Currently clocked in."
                    : de
                      ? "Aktuell ausgestempelt."
                      : "Currently clocked out."}
                </Dialog.Description>
                <div className={styles.clockActions}>
                  <button
                    ref={employee.clockedIn ? undefined : actionButton}
                    type="button"
                    onClick={() => book("clock-in")}
                    disabled={pending || employee.clockedIn || !available}
                    className={styles.clockAction}
                  >
                    <LogIn size={30} strokeWidth={1.7} aria-hidden="true" />
                    {de ? "Einstempeln" : "Clock in"}
                  </button>
                  <button
                    ref={employee.clockedIn ? actionButton : undefined}
                    type="button"
                    onClick={() => book("clock-out")}
                    disabled={pending || !employee.clockedIn || !available}
                    className={styles.clockAction}
                  >
                    <LogOut size={30} strokeWidth={1.7} aria-hidden="true" />
                    {de ? "Ausstempeln" : "Clock out"}
                  </button>
                </div>
                <div
                  className={styles.dialogStatus}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {pending ? (
                    <p className={styles.busyMessage}>
                      <LoaderCircle
                        size={18}
                        className={styles.spinner}
                        aria-hidden="true"
                      />
                      {de ? "Buchung wird bestätigt …" : "Confirming booking …"}
                    </p>
                  ) : actionError ? (
                    <p className={styles.error} role="alert">
                      {actionError}
                    </p>
                  ) : !available ? (
                    <p className={styles.error}>
                      {de
                        ? "Offline. Buchungen derzeit nicht möglich."
                        : "Offline. Clocking is unavailable."}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={reset}
                  disabled={pending}
                  className={styles.cancelButton}
                >
                  {de ? "Abbrechen" : "Cancel"}
                </button>
              </>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
