"use server";

import { redirect } from "next/navigation";
import { findByUsername, verifyPassword } from "../repo/users-repo";
import { clearSessionCookie, setSessionCookie } from "./session";

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prev: LoginState | undefined,
  formData: FormData
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { error: "Username and password required" };
  }
  const user = await findByUsername(username);
  if (!user) return { error: "Invalid credentials" };
  const ok = await verifyPassword(user, password);
  if (!ok) return { error: "Invalid credentials" };
  await setSessionCookie(user);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/admin/login");
}
