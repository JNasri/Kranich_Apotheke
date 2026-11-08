import { redirect } from "next/navigation";
import { getViewer } from "@/lib/access";

export default async function DashboardPage() {
  const user = await getViewer();
  const role = user?.role;

  if (role === "ADMIN") {
    redirect("/dashboard-admin");
  }

  if (role === "EMPLOYEE") {
    redirect("/dashboard-employee");
  }

  redirect("/login");
}
