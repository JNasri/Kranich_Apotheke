"use client";
import { useState, useTransition } from "react";
import { recordPrintRequest } from "@/app/(admin)/dashboard-admin/reports/actions";
export function PrintReport({ query, de }: { query: string; de: boolean }) {
  const [pending, start] = useTransition(),
    [error, setError] = useState("");
  return (
    <div>
      <button
        className="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              setError("");
              await recordPrintRequest(query);
              window.print();
            } catch {
              setError(
                de
                  ? "Druckansicht konnte nicht geöffnet werden."
                  : "Could not open print view.",
              );
            }
          })
        }
      >
        {pending ? "…" : de ? "Drucken / PDF" : "Print / PDF"}
      </button>
      {error ? (
        <p className="text-sm text-brand-strong" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
