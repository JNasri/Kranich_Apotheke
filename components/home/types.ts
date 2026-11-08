export const HOME_INITIAL_LIMIT = 10;
export const HOME_BATCH_SIZE = 100;

export type HomeCursor = { id: string; sort: string };

export type HomePage<T> = {
  items: T[];
  total: number;
  nextCursor: HomeCursor | null;
};

export type OnDutyItem = { id: string; name: string; clockIn: string };

export type PendingItem = {
  id: string;
  name: string;
  type: "CORRECTION" | "LEAVE" | "SICK" | "OTHER";
  startDate: string;
  endDate: string;
};

export type EmployeeItem = { id: string; name: string };

export type HomeOverview = {
  onDuty: HomePage<OnDutyItem>;
  pending: HomePage<PendingItem>;
  employees: HomePage<EmployeeItem>;
  serverNow: number;
};

export function elapsedSessionSeconds(clockIn: string, now: number) {
  const start = Date.parse(clockIn);
  if (!Number.isFinite(start) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.floor((now - start) / 1000));
}

export function formatElapsedSession(clockIn: string, now: number) {
  const seconds = elapsedSessionSeconds(clockIn, now);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
