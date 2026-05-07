"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type UpdateUserState = {
  status: "idle" | "success" | "error";
  message: string;
};

const validRoles = new Set(["ADMIN", "EMPLOYEE"]);

export async function updateUser(
  _previousState: UpdateUserState,
  formData: FormData
): Promise<UpdateUserState> {
  const session = await auth();

  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
    return {
      status: "error",
      message: "Only admins can edit users.",
    };
  }

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "EMPLOYEE");
  const employeeCode = String(formData.get("employeeCode") ?? "").trim();

  if (!id) {
    return {
      status: "error",
      message: "Missing user id.",
    };
  }

  if (name.length < 2) {
    return {
      status: "error",
      message: "Enter a display name with at least 2 characters.",
    };
  }

  if (username.length < 3) {
    return {
      status: "error",
      message: "Choose a username with at least 3 characters.",
    };
  }

  if (password.length > 0 && password.length < 8) {
    return {
      status: "error",
      message: "Use a new password with at least 8 characters.",
    };
  }

  if (!validRoles.has(role)) {
    return {
      status: "error",
      message: "Choose either Employee or Admin for the role.",
    };
  }

  if (role === "EMPLOYEE" && !/^\d{3}$/.test(employeeCode)) {
    return {
      status: "error",
      message: "Employee clock codes must be exactly 3 digits.",
    };
  }

  const currentUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!currentUser) {
    return {
      status: "error",
      message: "That user no longer exists.",
    };
  }

  const existingUsername = await prisma.user.findFirst({
    where: {
      id: { not: id },
      username: {
        equals: username,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (existingUsername) {
    return {
      status: "error",
      message: "That username is already in use.",
    };
  }

  if (role === "EMPLOYEE") {
    const existingCode = await prisma.user.findFirst({
      where: {
        id: { not: id },
        employeeCode,
      },
      select: { id: true },
    });

    if (existingCode) {
      return {
        status: "error",
        message: "That employee clock code is already in use.",
      };
    }
  }

  const data = {
    name,
    username,
    role: role as "ADMIN" | "EMPLOYEE",
    employeeCode: role === "EMPLOYEE" ? employeeCode : null,
    ...(password ? { password: await bcrypt.hash(password, 10) } : {}),
  };

  await prisma.user.update({
    where: { id },
    data,
    select: { id: true },
  });

  revalidatePath("/dashboard-admin");
  revalidatePath(`/dashboard-admin/users/edit/${id}`);

  redirect("/dashboard-admin?user=updated");
}
