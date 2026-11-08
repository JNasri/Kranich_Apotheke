import Link from "next/link";
import {
  requestStatusLabel,
  requestTypeLabel,
  requestTypes,
  requestStatuses,
} from "./request-model";

export function parseRequestFilters(
  query: Record<string, string | string[] | undefined>,
  manager: boolean,
) {
  const status =
    typeof query.status === "string" &&
    ["all", "history", ...requestStatuses].includes(query.status)
      ? query.status
      : manager
        ? "PENDING"
        : "all";
  const type =
    typeof query.type === "string" &&
    requestTypes.includes(query.type as (typeof requestTypes)[number])
      ? (query.type as (typeof requestTypes)[number])
      : undefined;
  const rawPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page =
    Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 1000
      ? rawPage
      : 1;
  return { status, type, page };
}

export function RequestFilters({
  de,
  status,
  type,
}: {
  de: boolean;
  status: string;
  type?: string;
}) {
  return (
    <form className="panel filter-bar" method="get">
      <div className="field">
        <label htmlFor="request-status">{de ? "Status" : "Status"}</label>
        <select
          className="input"
          name="status"
          id="request-status"
          defaultValue={status}
        >
          <option value="all">{de ? "Alle Anfragen" : "All requests"}</option>
          <option value="history">
            {de ? "Verlauf (abgeschlossen)" : "History (closed)"}
          </option>
          {requestStatuses.map((value) => (
            <option value={value} key={value}>
              {requestStatusLabel(value, de)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="request-type">
          {de ? "Anfrageart" : "Request type"}
        </label>
        <select
          className="input"
          name="type"
          id="request-type"
          defaultValue={type ?? ""}
        >
          <option value="">{de ? "Alle Arten" : "All types"}</option>
          {requestTypes.map((value) => (
            <option value={value} key={value}>
              {requestTypeLabel(value, de)}
            </option>
          ))}
        </select>
      </div>
      <button className="button button-secondary" type="submit">
        {de ? "Anzeigen" : "Apply"}
      </button>
    </form>
  );
}

export function RequestPagination({
  base,
  page,
  more,
  status,
  type,
  de,
}: {
  base: string;
  page: number;
  more: boolean;
  status: string;
  type?: string;
  de: boolean;
}) {
  const href = (target: number) =>
    `${base}?${new URLSearchParams({ status, ...(type ? { type } : {}), page: String(target) })}`;
  return (
    <nav
      aria-label={de ? "Anfragenseiten" : "Request pages"}
      className="row justify-between pagination"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className="button button-secondary">
          {de ? "Zurück" : "Previous"}
        </Link>
      ) : (
        <span />
      )}
      <span className="muted">
        {de ? "Seite" : "Page"} {page}
      </span>
      {more && page < 1000 ? (
        <Link href={href(page + 1)} className="button button-secondary">
          {de ? "Weiter" : "Next"}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
