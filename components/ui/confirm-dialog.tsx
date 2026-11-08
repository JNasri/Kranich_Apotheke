"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  eyebrow?: string;
  description: string;
  icon: React.ReactNode;
  children: React.ReactNode;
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
  closeLabel,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
                {icon}
              </span>
              <div>
                <Dialog.Title className="text-lg font-semibold tracking-tight">
                  {title}
                </Dialog.Title>
                {eyebrow ? (
                  <p className="muted mt-1 text-sm">{eyebrow}</p>
                ) : null}
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                className="button button-ghost button-icon"
                type="button"
                aria-label={closeLabel}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="muted mt-5 text-sm leading-6">
            {description}
          </Dialog.Description>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
