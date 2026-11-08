"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function PortalContent({ children }: { children: React.ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    content.current?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div
      ref={content}
      className="portal-content"
      id="main-content"
      tabIndex={-1}
    >
      {children}
    </div>
  );
}
