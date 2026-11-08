"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveUser, type UserActionState } from "@/lib/users";
export type CreateUserState = UserActionState;
export async function createUser(
  _previous: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const result = await saveUser(formData, false);
  if (result.status !== "success") return result;
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  redirect("/dashboard-admin/team?user=created");
}
