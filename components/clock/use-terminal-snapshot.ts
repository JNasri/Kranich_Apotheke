"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTerminalSnapshot } from "@/app/clock-actions";

export type TerminalSnapshot = NonNullable<
  Awaited<ReturnType<typeof getTerminalSnapshot>>
>;
export type TerminalConnection = "connected" | "stale" | "offline" | "unpaired";

const POLL_INTERVAL = 20_000;
const STALE_AFTER = 45_000;

export function useTerminalSnapshot(
  initialSnapshot: TerminalSnapshot | null,
  initialSyncedAt: string | null,
) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [syncedAt, setSyncedAt] = useState(initialSyncedAt);
  const [connection, setConnection] = useState<TerminalConnection>(
    initialSnapshot ? "connected" : "stale",
  );
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const refreshQueued = useRef(false);
  const stillPaired = useRef(true);
  const lastSuccess = useRef(initialSyncedAt ? Date.parse(initialSyncedAt) : 0);

  const refresh = useCallback(async () => {
    if (!mounted.current || document.hidden || !stillPaired.current) return;
    if (!navigator.onLine) {
      setConnection("offline");
      return;
    }
    if (inFlight.current) {
      refreshQueued.current = true;
      return;
    }
    inFlight.current = true;
    const staleTimer = window.setTimeout(() => {
      if (mounted.current && Date.now() - lastSuccess.current >= STALE_AFTER)
        setConnection(navigator.onLine ? "stale" : "offline");
    }, STALE_AFTER);

    try {
      // Queue a fresh read if a booking completed during an earlier presence read.
      do {
        refreshQueued.current = false;
        const next = await getTerminalSnapshot();
        if (!mounted.current) return;
        if (!next) {
          stillPaired.current = false;
          setSnapshot(null);
          setSyncedAt(null);
          setConnection("unpaired");
          return;
        }
        const now = new Date();
        lastSuccess.current = now.getTime();
        setSnapshot(next);
        setSyncedAt(now.toISOString());
        setConnection(navigator.onLine ? "connected" : "offline");
      } while (refreshQueued.current && !document.hidden && navigator.onLine);
    } catch {
      if (mounted.current)
        setConnection(navigator.onLine ? "stale" : "offline");
    } finally {
      window.clearTimeout(staleTimer);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let interval: number | undefined;
    const check = () => {
      if (!stillPaired.current) {
        window.clearInterval(interval);
        return;
      }
      if (document.hidden) return;
      if (Date.now() - lastSuccess.current >= STALE_AFTER)
        setConnection(navigator.onLine ? "stale" : "offline");
      void refresh();
    };
    const schedule = () => {
      window.clearInterval(interval);
      if (document.hidden || !stillPaired.current) return;
      if (
        !navigator.onLine ||
        Date.now() - lastSuccess.current >= POLL_INTERVAL
      )
        check();
      interval = window.setInterval(check, POLL_INTERVAL);
    };
    const offline = () => setConnection("offline");
    const online = () => {
      void refresh();
    };

    schedule();
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      mounted.current = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [refresh]);

  return { snapshot, syncedAt, connection, refresh };
}
