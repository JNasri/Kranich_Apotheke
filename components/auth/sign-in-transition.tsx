"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { usePathname } from "next/navigation";
import { LoadingBanner } from "./loading-banner";
import styles from "./loading-banner.module.css";

type Attempt = {
  id: number;
  phase: "authenticating" | "navigating";
  leftLogin: boolean;
};

type SignInTransition = {
  pending: boolean;
  navigationFailed: boolean;
  begin: () => number | null;
  handoff: (attempt: number, navigate: () => void) => boolean;
  cancel: (attempt?: number) => void;
  cancelAuthentication: (attempt: number) => void;
  isCurrent: (attempt: number) => boolean;
  destinationReady: (pathname: string) => void;
  loginReady: () => void;
};

const SignInTransitionContext = createContext<SignInTransition | null>(null);

function isDestination(pathname: string) {
  return pathname === "/dashboard-admin" || pathname === "/dashboard-employee";
}

function RouteObserver({ onRoute }: { onRoute: (pathname: string) => void }) {
  const pathname = usePathname();

  useEffect(() => {
    onRoute(pathname);
  }, [onRoute, pathname]);

  return null;
}

export function SignInTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const sequence = useRef(0);
  const active = useRef<Attempt | null>(null);
  const pathname = useRef("/login");
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [navigationFailed, setNavigationFailed] = useState(false);
  const [navigationPending, startNavigation] = useTransition();

  const cancel = useCallback((id?: number) => {
    if (!active.current || (id !== undefined && active.current.id !== id))
      return;
    active.current = null;
    setAttempt(null);
  }, []);

  const isCurrent = useCallback((id: number) => active.current?.id === id, []);

  const cancelAuthentication = useCallback(
    (id: number) => {
      if (active.current?.phase === "authenticating") cancel(id);
    },
    [cancel],
  );

  const begin = useCallback(() => {
    // Lock synchronously: React state alone cannot guard same-tick submissions.
    if (active.current) return null;
    const next: Attempt = {
      id: ++sequence.current,
      phase: "authenticating",
      leftLogin: false,
    };
    active.current = next;
    setNavigationFailed(false);
    setAttempt(next);
    return next.id;
  }, []);

  const handoff = useCallback((id: number, navigate: () => void) => {
    if (active.current?.id !== id || active.current.phase !== "authenticating")
      return false;
    const next: Attempt = { ...active.current, phase: "navigating" };
    active.current = next;
    setAttempt(next);
    startNavigation(navigate);
    return true;
  }, []);

  const destinationReady = useCallback(
    (readyPathname: string) => {
      if (
        active.current?.phase === "navigating" &&
        isDestination(readyPathname)
      ) {
        cancel(active.current.id);
      }
    },
    [cancel],
  );

  const loginReady = useCallback(() => {
    if (active.current?.phase === "navigating") {
      cancel(active.current.id);
      setNavigationFailed(true);
    }
  }, [cancel]);

  const onRoute = useCallback(
    (nextPathname: string) => {
      pathname.current = nextPathname;
      const current = active.current;
      if (!current) return;

      if (nextPathname === "/dashboard" || isDestination(nextPathname)) {
        active.current = { ...current, leftLogin: true };
      } else if (nextPathname !== "/login") {
        cancel(current.id);
      } else if (current.leftLogin) {
        loginReady();
      }
    },
    [cancel, loginReady],
  );

  useEffect(() => {
    // A redirect can finish back at /login without changing the pathname.
    // The provider owns the navigation transition, so that case still settles.
    if (
      attempt?.phase === "navigating" &&
      !navigationPending &&
      pathname.current === "/login"
    ) {
      loginReady();
    }
  }, [attempt, loginReady, navigationPending]);

  useEffect(() => {
    const reset = () => cancel();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) cancel();
    };
    window.addEventListener("popstate", reset);
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("popstate", reset);
      window.removeEventListener("pagehide", reset);
      window.removeEventListener("pageshow", restore);
    };
  }, [cancel]);

  const pending = attempt !== null;
  const value = useMemo(
    () => ({
      pending,
      navigationFailed,
      begin,
      handoff,
      cancel,
      cancelAuthentication,
      isCurrent,
      destinationReady,
      loginReady,
    }),
    [
      pending,
      navigationFailed,
      begin,
      handoff,
      cancel,
      cancelAuthentication,
      isCurrent,
      destinationReady,
      loginReady,
    ],
  );

  return (
    <SignInTransitionContext.Provider value={value}>
      <Suspense fallback={null}>
        <RouteObserver onRoute={onRoute} />
      </Suspense>
      <div className={styles.content} aria-busy={pending} inert={pending}>
        {children}
      </div>
      {pending ? <LoadingBanner context="sign-in" overlay /> : null}
    </SignInTransitionContext.Provider>
  );
}

export function useSignInTransition() {
  const transition = useContext(SignInTransitionContext);
  if (!transition) {
    throw new Error("Sign-in transitions require SignInTransitionProvider.");
  }
  return transition;
}

// Place in the resolved role home page, never in a layout or loading fallback.
export function SignInDestinationReady({
  pathname,
}: {
  pathname: "/dashboard-admin" | "/dashboard-employee";
}) {
  const committedPathname = usePathname();
  const { destinationReady } = useSignInTransition();

  useEffect(() => {
    if (committedPathname === pathname) destinationReady(pathname);
  }, [committedPathname, destinationReady, pathname]);

  return <span hidden data-sign-in-ready={pathname} />;
}

// Error boundaries opt out of the overlay so their retry action stays usable.
export function SignInTransitionReset() {
  const { cancel } = useSignInTransition();

  useEffect(() => {
    cancel();
  }, [cancel]);

  return null;
}
