"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { toast } from "react-toastify";

function SuccessToastHandler() {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const loginStatus = searchParams.get("login");
    if (loginStatus === "success") {
      toast.success("Successfully signed in!", {
        position: "top-center",
        autoClose: 1000,
      });

      // Remove the query param from the URL without refreshing
      const params = new URLSearchParams(searchParams.toString());
      params.delete("login");
      const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
      window.history.replaceState(null, "", newUrl);
    }
  }, [searchParams, pathname]);

  return null;
}

export default function LoginSuccessToast() {
  return (
    <Suspense fallback={null}>
      <SuccessToastHandler />
    </Suspense>
  );
}
