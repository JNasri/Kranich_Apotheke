import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function DashboardPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (role === "ADMIN") {
    redirect("/dashboard-admin");
  }

  if (role === "EMPLOYEE") {
    redirect("/dashboard-employee");
  }

  redirect("/login");
}
