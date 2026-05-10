"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type LiveClockProps = {
  className?: string;
};

export function LiveClock({ className }: LiveClockProps) {
  const locale = useLocale();
  const t = useTranslations("LiveClock");
  const [displayTime, setDisplayTime] = useState("");

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
    });

    function updateDisplayTime() {
      setDisplayTime(formatter.format(new Date()));
    }

    updateDisplayTime();
    const intervalId = window.setInterval(updateDisplayTime, 30_000);

    return () => window.clearInterval(intervalId);
  }, [locale]);

  return (
    <div
      className={cn(
        "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 shadow-sm",
        className
      )}
    >
      {displayTime || t("ready")}
    </div>
  );
}
