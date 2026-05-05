"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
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
  const session = await auth();

  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
    return {
      status: "error",
      message: "Only admins can create users.",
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
      message: "Enter a display name with at least 2 characters.",
    };
  }

  if (username.length < 3) {
    return {
      status: "error",
      message: "Choose a username with at least 3 characters.",
    };
  }

  if (password.length < 8) {
    return {
      status: "error",
      message: "Use an initial password with at least 8 characters.",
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
      message: "That username is already in use.",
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
        message: "That employee clock code is already in use.",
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
  });

  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/users/new");

  return {
    status: "success",
    message: `${name} was added as ${role === "ADMIN" ? "an admin" : "an employee"}.`,
  };
}
