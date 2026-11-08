"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Clock3 } from "lucide-react";
import { APP_TIME_ZONE } from "@/lib/app-time";
import { cn } from "@/lib/utils";

export function LiveClock({
  className,
  initialTime,
}: {
  className?: string;
  initialTime?: string;
}) {
  const locale = useLocale();
  const [time, setTime] = useState(initialTime || "");
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setTime(new Date().toISOString());
    };
    update();
    const interval = window.setInterval(update, 1_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <time
      dateTime={time || undefined}
      aria-label={locale === "de" ? "Aktuelle Uhrzeit" : "Current time"}
      className={cn("live-clock", className)}
    >
      <Clock3 size={18} strokeWidth={1.8} aria-hidden="true" />
      <span>{time ? formatter.format(new Date(time)) : "--:--:--"}</span>
    </time>
  );
}
