"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

function SuccessToastHandler() {
  const t = useTranslations("Toasts");
  const searchParams = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const loginStatus = searchParams.get("login");
    const userStatus = searchParams.get("user");

    if (loginStatus === "success") {
      toast.success(t("loginSuccess"), {
        position: "top-center",
        autoClose: 1000,
      });
    }

    if (
      userStatus === "created" ||
      userStatus === "updated" ||
      userStatus === "deleted"
    ) {
      toast.success(
        {
          created: t("userCreated"),
          updated: t("userUpdated"),
          deleted: t("userDeleted"),
        }[userStatus],
        {
          position: "top-center",
          autoClose: 1600,
        },
      );
    }

    if (userStatus === "delete-denied" || userStatus === "self-delete-denied") {
      toast.error(
        userStatus === "self-delete-denied"
          ? t("selfDeleteDenied")
          : t("deleteDenied"),
        {
          position: "top-center",
          autoClose: 2200,
        },
      );
    }

    if (loginStatus === "success" || userStatus) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("login");
      params.delete("user");
      const newUrl = params.toString()
        ? `${pathname}?${params.toString()}`
        : pathname;
      window.history.replaceState(null, "", newUrl);
    }
  }, [searchParams, pathname, t]);

  return null;
}

export default function LoginSuccessToast() {
  return (
    <Suspense fallback={null}>
      <SuccessToastHandler />
    </Suspense>
  );
}
