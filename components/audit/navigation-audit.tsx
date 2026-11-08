"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { recordNavigation } from "@/app/navigation-actions";
export function NavigationAudit() {
  const path = usePathname();
  const previous = useRef("");
  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    void recordNavigation(path).catch(() => {
      /* A page view must not break navigation; mutations fail closed separately. */
    });
  }, [path]);
  return null;
}
