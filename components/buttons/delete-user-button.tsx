"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Trash2 } from "lucide-react";
import { deleteUser } from "@/app/(admin)/dashboard-admin/users/actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DeleteUserButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const t = useTranslations("DeleteUserButton");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-red-200 text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-red-700/20"
        aria-label={t("deleteUser", { name: userName })}
        title={t("deleteUser", { name: userName })}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>

      <ConfirmDialog
        open={open}
        title={t("title")}
        eyebrow={userName}
        description={t("description")}
        icon={<Trash2 className="size-5" aria-hidden="true" />}
        titleId={`delete-user-title-${userId}`}
        descriptionId={`delete-user-description-${userId}`}
        closeLabel={t("close")}
        onClose={() => setOpen(false)}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-700/15"
        >
          {t("cancel")}
        </button>
        <form action={deleteUser}>
          <input type="hidden" name="id" value={userId} />
          <button
            type="submit"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-red-700/25"
          >
            <Loader2 className="hidden size-4 animate-spin" />
            {t("delete")}
          </button>
        </form>
      </ConfirmDialog>
    </>
  );
}
