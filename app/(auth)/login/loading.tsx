"use client";

import { useTranslations } from "next-intl";

export default function Loading() {
  const t = useTranslations("Loading");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#eef3ef]/70 backdrop-blur-sm">
      <div className="text-center">
        <div className="inline-block size-12 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent"></div>
        <p className="mt-4 text-sm font-medium text-zinc-600">
          {t("pleaseWait")}
        </p>
      </div>
    </div>
  );
}
