"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/session";
import {
  createSource,
  deleteSource as removeSource,
  findSource,
  updateSource,
} from "../repo/sources-repo";
import { ingestAllEnabled, ingestSourceById } from "./rss";
import { CATEGORY_IDS, type CategoryId, type Locale } from "../types";

function assertAdminOrEditor(role: string) {
  if (role !== "admin" && role !== "editor") {
    throw new Error("Forbidden");
  }
}

export interface SourceFormState {
  error?: string;
}

export async function createSourceAction(
  _prev: SourceFormState | undefined,
  formData: FormData
): Promise<SourceFormState> {
  const user = await requireUser();
  assertAdminOrEditor(user.role);

  const name = String(formData.get("name") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const locale = String(formData.get("locale") ?? "");
  const category = String(formData.get("category") ?? "");

  if (!name || !url) return { error: "Name and URL are required" };
  if (!url.startsWith("http")) return { error: "URL must start with http(s)://" };
  if (locale !== "hi" && locale !== "en") return { error: "Pick a language" };
  if (!(CATEGORY_IDS as string[]).includes(category)) {
    return { error: "Pick a category" };
  }

  await createSource({
    type: "rss",
    name,
    url,
    locale: locale as Locale,
    category: category as CategoryId,
    enabled: true,
  });
  redirect("/admin/sources");
}

export async function toggleSourceAction(sourceId: string): Promise<void> {
  const user = await requireUser();
  assertAdminOrEditor(user.role);
  const source = await findSource(sourceId);
  if (!source) redirect("/admin/sources");
  await updateSource(sourceId, { enabled: !source.enabled });
  redirect("/admin/sources");
}

export async function deleteSourceAction(sourceId: string): Promise<void> {
  const user = await requireUser();
  assertAdminOrEditor(user.role);
  await removeSource(sourceId);
  redirect("/admin/sources");
}

export async function fetchSourceAction(sourceId: string): Promise<void> {
  const user = await requireUser();
  assertAdminOrEditor(user.role);
  await ingestSourceById(sourceId);
  revalidatePath("/", "layout");
  redirect("/admin/sources?fetched=1");
}

export async function fetchAllAction(): Promise<void> {
  const user = await requireUser();
  assertAdminOrEditor(user.role);
  await ingestAllEnabled("manual");
  revalidatePath("/", "layout");
  redirect("/admin/sources?fetched=all");
}
