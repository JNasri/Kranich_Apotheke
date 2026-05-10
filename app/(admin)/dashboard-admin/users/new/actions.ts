"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type CreateUserState = {
  status: "idle" | "success" | "error";
  message: string;
};

const validRoles = new Set(["ADMIN", "EMPLOYEE"]);

export async function createUser(
  _previousState: CreateUserState,
  formData: FormData
): Promise<CreateUserState> {
  const t = await getTranslations("UserActions");
  const session = await auth();

  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
    return {
      status: "error",
      message: t("adminCreateOnly"),
    };
  }

  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "EMPLOYEE");
  const employeeCode = String(formData.get("employeeCode") ?? "").trim();

  if (name.length < 2) {
    return {
      status: "error",
      message: t("displayNameMin"),
    };
  }

  if (username.length < 3) {
    return {
      status: "error",
      message: t("usernameMin"),
    };
  }

  if (password.length < 8) {
    return {
      status: "error",
      message: t("initialPasswordMin"),
    };
  }

  if (!validRoles.has(role)) {
    return {
      status: "error",
      message: t("chooseRole"),
    };
  }

  if (role === "EMPLOYEE" && !/^\d{3}$/.test(employeeCode)) {
    return {
      status: "error",
      message: t("clockCodeDigits"),
    };
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      username: {
        equals: username,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (existingUser) {
    return {
      status: "error",
      message: t("usernameUsed"),
    };
  }

  if (role === "EMPLOYEE") {
    const existingCode = await prisma.user.findUnique({
      where: { employeeCode },
      select: { id: true },
    });

    if (existingCode) {
      return {
        status: "error",
        message: t("clockCodeUsed"),
      };
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      name,
      username,
      password: hashedPassword,
      role: role as "ADMIN" | "EMPLOYEE",
      employeeCode: role === "EMPLOYEE" ? employeeCode : null,
    },
    select: { id: true },
  });

  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/users/new");

  redirect("/dashboard-admin?user=created");
}
