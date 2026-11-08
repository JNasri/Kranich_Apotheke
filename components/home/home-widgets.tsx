"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock3,
  Users,
} from "lucide-react";
import { APP_TIME_ZONE } from "@/lib/app-time";
import { loadEmployeesPage, loadOnDutyPage, loadPendingPage } from "./actions";
import {
  HOME_INITIAL_LIMIT,
  elapsedSessionSeconds,
  formatElapsedSession,
  type HomeCursor,
  type HomeOverview,
  type HomePage,
  type OnDutyItem,
  type PendingItem,
} from "./types";
import styles from "./home.module.css";

export function HomeWidgets({
  overview,
  de,
}: {
  overview: HomeOverview;
  de: boolean;
}) {
  return (
    <div className={styles.widgets}>
      <ExpandableWidget
        id="on-duty"
        title={de ? "Jetzt im Dienst" : "On duty now"}
        empty={de ? "Niemand ist im Dienst." : "No one is on duty."}
        initialPage={overview.onDuty}
        loadPage={loadOnDutyPage}
        de={de}
      >
        {(items, listId, titleId) => (
          <OnDutyList
            items={items}
            serverNow={overview.serverNow}
            listId={listId}
            titleId={titleId}
          />
        )}
      </ExpandableWidget>
      <ExpandableWidget
        id="pending"
        title={de ? "Offene Anfragen" : "Pending requests"}
        empty={de ? "Keine offenen Anfragen." : "No pending requests."}
        initialPage={overview.pending}
        loadPage={loadPendingPage}
        destination={{
          href: "/dashboard-admin/requests",
          label: de ? "Anfragen prüfen" : "Review requests",
        }}
        de={de}
      >
        {(items, listId, titleId) => (
          <PendingList
            items={items}
            de={de}
            listId={listId}
            titleId={titleId}
          />
        )}
      </ExpandableWidget>
      <ExpandableWidget
        id="employees"
        title={de ? "Teammitglieder gesamt" : "Total employees"}
        empty={de ? "Keine aktiven Teammitglieder." : "No active employees."}
        initialPage={overview.employees}
        loadPage={loadEmployeesPage}
        destination={{
          href: "/dashboard-admin/team",
          label: de ? "Team verwalten" : "Manage team",
        }}
        de={de}
      >
        {(items, listId, titleId) => (
          <ul id={listId} aria-labelledby={titleId} className={styles.list}>
            {items.map((employee) => (
              <li key={employee.id} className={styles.listItem}>
                <Link
                  href={`/dashboard-admin/users/edit/${encodeURIComponent(employee.id)}`}
                  className={styles.rowLink}
                >
                  <span className={styles.name}>{employee.name}</span>
                  <ArrowUpRight
                    className={styles.rowArrow}
                    size={16}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ExpandableWidget>
    </div>
  );
}

type WidgetProps<T> = {
  id: "on-duty" | "pending" | "employees";
  title: string;
  empty: string;
  initialPage: HomePage<T>;
  loadPage: (cursor: HomeCursor | null) => Promise<HomePage<T>>;
  destination?: { href: string; label: string };
  de: boolean;
  children: (items: T[], listId: string, titleId: string) => ReactNode;
};

function ExpandableWidget<T extends { id: string }>({
  id,
  title,
  empty,
  initialPage,
  loadPage,
  destination,
  de,
  children,
}: WidgetProps<T>) {
  const [page, setPage] = useState(initialPage);
  const [expanded, setExpanded] = useState(false);
  const [loadedAll, setLoadedAll] = useState(false);
  const [error, setError] = useState(false);
  const [loading, startTransition] = useTransition();
  const titleId = `home-${id}-title`;
  const listId = `home-${id}-list`;
  const errorId = `home-${id}-error`;
  const canExpand =
    page.total > HOME_INITIAL_LIMIT || page.items.length > HOME_INITIAL_LIMIT;

  function showMore() {
    if (loadedAll) {
      setExpanded(true);
      return;
    }
    setError(false);
    startTransition(async () => {
      try {
        // Refresh from the first page so previously visible sessions/requests
        // that have since ended do not linger in the expanded list.
        const items = new Map<string, T>();
        let cursor: HomeCursor | null = null;
        let batch: HomePage<T>;
        do {
          batch = await loadPage(cursor);
          for (const item of batch.items) items.set(item.id, item);
          if (batch.nextCursor && batch.nextCursor.id === cursor?.id) {
            throw new Error("List did not advance");
          }
          cursor = batch.nextCursor;
        } while (cursor !== null);
        setPage({
          items: [...items.values()],
          total: batch.total,
          nextCursor: null,
        });
        setLoadedAll(true);
        setExpanded(true);
      } catch {
        setError(true);
      }
    });
  }

  return (
    <section
      className={styles.widget}
      aria-labelledby={titleId}
      data-home-widget={id}
    >
      <div className={styles.metric}>
        <h2 id={titleId}>{title}</h2>
        <span className={styles.metricIcon} aria-hidden="true">
          {id === "on-duty" ? (
            <Clock3 size={22} strokeWidth={1.7} />
          ) : id === "pending" ? (
            <ClipboardList size={22} strokeWidth={1.7} />
          ) : (
            <Users size={22} strokeWidth={1.7} />
          )}
        </span>
        <p className={styles.metricValue} data-home-count>
          {new Intl.NumberFormat(de ? "de-DE" : "en-GB").format(page.total)}
        </p>
      </div>
      <div className={styles.listCard} aria-busy={loading}>
        {page.items.length ? (
          children(
            expanded ? page.items : page.items.slice(0, HOME_INITIAL_LIMIT),
            listId,
            titleId,
          )
        ) : (
          <p id={listId} className={styles.empty}>
            {empty}
          </p>
        )}
        {canExpand ? (
          <div className={styles.expansion}>
            <button
              type="button"
              className={styles.expandButton}
              aria-expanded={expanded}
              aria-controls={listId}
              aria-describedby={error ? errorId : undefined}
              disabled={loading}
              onClick={expanded ? () => setExpanded(false) : showMore}
            >
              {loading
                ? de
                  ? "Wird geladen…"
                  : "Loading…"
                : expanded
                  ? de
                    ? "Weniger anzeigen"
                    : "Show less"
                  : de
                    ? "Mehr anzeigen"
                    : "Show more"}
              {expanded ? (
                <ChevronUp size={16} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} aria-hidden="true" />
              )}
            </button>
            {error ? (
              <p id={errorId} className={styles.error} role="alert">
                {de
                  ? "Liste konnte nicht geladen werden. Bitte erneut versuchen."
                  : "Could not load the list. Please try again."}
              </p>
            ) : null}
          </div>
        ) : null}
        {destination ? (
          <div className={styles.destination}>
            <Link href={destination.href}>
              {destination.label}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function OnDutyList({
  items,
  serverNow,
  listId,
  titleId,
}: {
  items: OnDutyItem[];
  serverNow: number;
  listId: string;
  titleId: string;
}) {
  // The initial snapshot is identical on server and client. One timer serves the
  // whole list, and pauses when the document or this list is out of view.
  const [now, setNow] = useState(serverNow);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let immediate: ReturnType<typeof setTimeout> | undefined;
    let inView = true;
    const tick = () => setNow(Date.now());
    const sync = () => {
      clearInterval(interval);
      clearTimeout(immediate);
      if (document.visibilityState === "visible" && inView) {
        immediate = setTimeout(tick, 0);
        interval = setInterval(tick, 1000);
      }
    };
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            sync();
          });
    if (listRef.current) observer?.observe(listRef.current);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      clearInterval(interval);
      clearTimeout(immediate);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <ul
      ref={listRef}
      id={listId}
      aria-labelledby={titleId}
      className={styles.list}
    >
      {items.map((item) => (
        <li key={item.id} className={`${styles.listItem} ${styles.dutyRow}`}>
          <span className={styles.nameWithDot}>
            <span className={styles.statusDot} aria-hidden="true" />
            <span className={styles.name}>{item.name}</span>
          </span>
          <time
            className={styles.elapsed}
            dateTime={`PT${elapsedSessionSeconds(item.clockIn, now)}S`}
            aria-live="off"
          >
            <Clock3 size={15} strokeWidth={1.8} aria-hidden="true" />
            {formatElapsedSession(item.clockIn, now)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function PendingList({
  items,
  de,
  listId,
  titleId,
}: {
  items: PendingItem[];
  de: boolean;
  listId: string;
  titleId: string;
}) {
  const date = new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", {
    timeZone: APP_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const types: Record<PendingItem["type"], string> = de
    ? {
        CORRECTION: "Zeitkorrektur",
        LEAVE: "Urlaub",
        SICK: "Krankmeldung",
        OTHER: "Sonstiges",
      }
    : {
        CORRECTION: "Time correction",
        LEAVE: "Leave",
        SICK: "Sickness notification",
        OTHER: "Other",
      };
  return (
    <ul id={listId} aria-labelledby={titleId} className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.listItem}>
          <Link
            href={`/dashboard-admin/requests?status=PENDING&type=${item.type}`}
            className={styles.rowLink}
          >
            <span className={styles.requestText}>
              <span className={styles.name}>{item.name}</span>
              <span className={styles.requestDetail}>
                {types[item.type]} ·{" "}
                {item.startDate === item.endDate
                  ? date.format(new Date(item.startDate))
                  : date.formatRange(
                      new Date(item.startDate),
                      new Date(item.endDate),
                    )}
              </span>
            </span>
            <ArrowUpRight
              className={styles.rowArrow}
              size={16}
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
