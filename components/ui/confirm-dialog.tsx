"use client";

import { X } from "lucide-react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  eyebrow?: string;
  description: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  titleId: string;
  descriptionId: string;
  closeLabel: string;
  onClose: () => void;
};

export function ConfirmDialog({
  open,
  title,
  eyebrow,
  description,
  icon,
  children,
  titleId,
  descriptionId,
  closeLabel,
  onClose,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-950/45 px-4 py-6"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
              {icon}
            </div>
            <div>
              <h2
                id={titleId}
                className="text-lg font-semibold tracking-tight text-zinc-950"
              >
                {title}
              </h2>
              {eyebrow ? (
                <p className="mt-1 text-sm text-zinc-500">{eyebrow}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-700/15"
            aria-label={closeLabel}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <p id={descriptionId} className="mt-4 text-sm leading-6 text-zinc-600">
          {description}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {children}
        </div>
      </div>
    </div>
  );
}
