"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveUser, type UserActionState } from "@/lib/users";
export type UpdateUserState = UserActionState;
export async function updateUser(
  _previous: UpdateUserState,
  formData: FormData,
): Promise<UpdateUserState> {
  const result = await saveUser(formData, true);
  if (result.status !== "success") return result;
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  redirect("/dashboard-admin/team?user=updated");
}
