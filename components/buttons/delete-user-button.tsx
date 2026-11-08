"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { useLocale } from "next-intl";
import { Loader2, UserRoundMinus, X } from "lucide-react";
import { deleteUser } from "@/app/(admin)/dashboard-admin/users/actions";

export function DeleteUserButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const de = useLocale() === "de";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<"error" | "success" | null>(null);
  const label = de ? `${userName} deaktivieren` : `Deactivate ${userName}`;

  function openDialog() {
    setFeedback(null);
    dialogRef.current?.showModal();
    cancelRef.current?.focus();
  }

  function deactivateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !dialogRef.current?.open) return;
    const formData = new FormData(event.currentTarget);
    inFlight.current = true;
    setFeedback(null);
    startTransition(async () => {
      try {
        await deleteUser(formData);
        dialogRef.current?.close();
        setFeedback("success");
      } catch (error) {
        // Keep the action's successful redirect under Next.js control.
        unstable_rethrow(error);
        setFeedback("error");
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        disabled={pending || feedback === "success"}
        className="button button-ghost button-icon"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
      >
        <UserRoundMinus size={17} aria-hidden="true" />
      </button>
      <span role="status" className="sr-only">
        {feedback === "success"
          ? de
            ? `${userName} wurde deaktiviert.`
            : `${userName} has been deactivated.`
          : ""}
      </span>

      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          if (inFlight.current) event.preventDefault();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-card p-0 text-foreground shadow-2xl backdrop:bg-[#20222b]/50"
      >
        <div className="panel">
          <div className="panel-header">
            <div className="row">
              <UserRoundMinus size={22} strokeWidth={1.5} aria-hidden="true" />
              <h2 id={titleId}>
                {de ? "Konto deaktivieren?" : "Deactivate account?"}
              </h2>
            </div>
            <button
              type="button"
              className="button button-ghost shrink-0"
              disabled={pending}
              onClick={() => dialogRef.current?.close()}
              aria-label={de ? "Dialog schließen" : "Close dialog"}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <form
            onSubmit={deactivateAccount}
            aria-busy={pending}
            className="panel-body stack"
          >
            <input type="hidden" name="id" value={userId} />
            <div id={descriptionId} className="stack">
              <p>
                {de ? (
                  <>
                    Der Zugang von <strong>{userName}</strong> wird deaktiviert.
                    Die erfassten Arbeitszeiten bleiben erhalten.
                  </>
                ) : (
                  <>
                    Access for <strong>{userName}</strong> will be deactivated.
                    Recorded working time will be retained.
                  </>
                )}
              </p>
              <p className="muted text-sm">
                {de
                  ? "Offene Arbeitszeiten müssen vor der Deaktivierung abgeschlossen werden."
                  : "Open work sessions must be completed before deactivation."}
              </p>
            </div>
            {feedback === "error" ? (
              <p role="alert" className="form-error">
                {de
                  ? "Das Konto konnte nicht deaktiviert werden. Schließen Sie zuerst offene Arbeitszeiten. Das eigene Konto und das letzte aktive Verwaltungskonto können nicht deaktiviert werden. Aktualisieren Sie bei Bedarf die Übersicht."
                  : "The account could not be deactivated. Close any open work sessions first. Your own account and the last active manager account cannot be deactivated. Refresh the overview if needed."}
              </p>
            ) : null}
            <p role="status" className="muted text-sm">
              {pending
                ? de
                  ? "Konto wird deaktiviert …"
                  : "Deactivating account …"
                : ""}
            </p>
            <div className="form-actions flex-wrap">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => dialogRef.current?.close()}
                disabled={pending}
                className="button button-secondary"
              >
                {de ? "Abbrechen" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="button button-danger"
              >
                {pending ? (
                  <Loader2
                    size={17}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <UserRoundMinus size={17} aria-hidden="true" />
                )}
                {pending
                  ? de
                    ? "Wird deaktiviert …"
                    : "Deactivating …"
                  : de
                    ? "Konto deaktivieren"
                    : "Deactivate account"}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
