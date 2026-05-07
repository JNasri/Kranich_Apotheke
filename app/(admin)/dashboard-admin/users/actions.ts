"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function deleteUser(formData: FormData) {
  const session = await auth();
  const sessionUser = session?.user as
    | { id?: string; role?: string }
    | undefined;

  if (!sessionUser || sessionUser.role !== "ADMIN") {
    redirect("/dashboard-admin?user=delete-denied");
  }

  const id = String(formData.get("id") ?? "").trim();

  if (!id || id === sessionUser.id) {
    redirect("/dashboard-admin?user=self-delete-denied");
  }

  await prisma.$transaction([
    prisma.timeEntry.deleteMany({
      where: { userId: id },
    }),
    prisma.user.delete({
      where: { id },
      select: { id: true },
    }),
  ]);

  revalidatePath("/dashboard-admin");
  redirect("/dashboard-admin?user=deleted");
}
