"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/session";
import {
  canEditArticle,
  canPublish,
  canReview,
  canSubmitForReview,
} from "../auth/roles";
import { create, findById, update, remove } from "../repo/articles-repo";
import { slugify } from "../slug";
import { CATEGORY_IDS } from "../types";
import type {
  Article,
  ArticleSource,
  ArticleStatus,
  CategoryId,
  Locale,
} from "../types";

export interface ArticleFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

function isLocale(v: string): v is Locale {
  return v === "hi" || v === "en";
}

function isCategory(v: string): v is CategoryId {
  return (CATEGORY_IDS as string[]).includes(v);
}

function parseSource(formData: FormData): ArticleSource {
  const type = String(formData.get("sourceType") ?? "original");
  if (type === "rss" || type === "scrape") {
    const url = String(formData.get("sourceUrl") ?? "").trim();
    const attribution = String(formData.get("sourceAttribution") ?? "").trim();
    return { type, url, attribution };
  }
  return { type: "original" };
}

function readFormFields(formData: FormData) {
  return {
    locale: String(formData.get("locale") ?? ""),
    category: String(formData.get("category") ?? ""),
    title: String(formData.get("title") ?? "").trim(),
    slug: String(formData.get("slug") ?? "").trim(),
    summary: String(formData.get("summary") ?? "").trim(),
    body: String(formData.get("body") ?? "").trim(),
    heroImage: String(formData.get("heroImage") ?? "").trim(),
    heroImageAlt: String(formData.get("heroImageAlt") ?? "").trim(),
    tags: String(formData.get("tags") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    linkedArticleId:
      String(formData.get("linkedArticleId") ?? "").trim() || undefined,
    intent: String(formData.get("intent") ?? "draft"),
  };
}

function validate(fields: ReturnType<typeof readFormFields>): {
  fieldErrors: Record<string, string>;
  ok: boolean;
} {
  const fieldErrors: Record<string, string> = {};
  if (!isLocale(fields.locale)) fieldErrors.locale = "Choose a language";
  if (!isCategory(fields.category)) fieldErrors.category = "Choose a category";
  if (!fields.title) fieldErrors.title = "Title is required";
  if (!fields.summary) fieldErrors.summary = "Summary is required";
  if (!fields.body) fieldErrors.body = "Body is required";
  if (!fields.heroImage) fieldErrors.heroImage = "Hero image URL is required";
  return { fieldErrors, ok: Object.keys(fieldErrors).length === 0 };
}

function resolveStatus(
  intent: string,
  current: ArticleStatus | null,
  role: string
): ArticleStatus {
  if (intent === "publish" && canPublish(role as "admin")) return "published";
  if (intent === "submit") return "pending_review";
  if (intent === "archive") return "archived";
  return current ?? "draft";
}

export async function createArticleAction(
  _prev: ArticleFormState | undefined,
  formData: FormData
): Promise<ArticleFormState> {
  const user = await requireUser();
  const fields = readFormFields(formData);
  const { fieldErrors, ok } = validate(fields);
  if (!ok) return { fieldErrors, error: "Please fix the errors below" };

  if (
    fields.intent === "publish" &&
    !canPublish(user.role)
  ) {
    return { error: "You are not allowed to publish — submit for review instead" };
  }
  if (
    fields.intent === "submit" &&
    !canSubmitForReview({ role: user.role, isOwner: true })
  ) {
    return { error: "Not allowed" };
  }

  const now = new Date().toISOString();
  const status = resolveStatus(fields.intent, null, user.role);
  const slug = fields.slug || slugify(fields.title);

  const article: Article = {
    articleId: randomUUID(),
    locale: fields.locale as Locale,
    slug,
    title: fields.title,
    summary: fields.summary,
    body: fields.body,
    category: fields.category as CategoryId,
    tags: fields.tags,
    heroImage: fields.heroImage,
    heroImageAlt: fields.heroImageAlt || fields.title,
    authorId: user.id,
    authorName: user.name,
    status,
    source: parseSource(formData),
    linkedArticleId: fields.linkedArticleId,
    publishedAt: status === "published" ? now : "",
    createdAt: now,
    updatedAt: now,
  };

  await create(article);
  revalidatePath("/", "layout");
  redirect(`/admin/articles/${article.articleId}/edit?saved=1`);
}

export async function updateArticleAction(
  articleId: string,
  _prev: ArticleFormState | undefined,
  formData: FormData
): Promise<ArticleFormState> {
  const user = await requireUser();
  const existing = await findById(articleId);
  if (!existing) return { error: "Article not found" };

  const isOwner = existing.authorId === user.id;
  if (!canEditArticle({ role: user.role, isOwner, status: existing.status })) {
    return { error: "You do not have permission to edit this article" };
  }

  const fields = readFormFields(formData);
  const { fieldErrors, ok } = validate(fields);
  if (!ok) return { fieldErrors, error: "Please fix the errors below" };

  if (
    fields.intent === "publish" &&
    !canPublish(user.role)
  ) {
    return { error: "You are not allowed to publish — submit for review instead" };
  }

  const status = resolveStatus(fields.intent, existing.status, user.role);
  const now = new Date().toISOString();

  await update(articleId, {
    locale: fields.locale as Locale,
    slug: fields.slug || slugify(fields.title),
    title: fields.title,
    summary: fields.summary,
    body: fields.body,
    category: fields.category as CategoryId,
    tags: fields.tags,
    heroImage: fields.heroImage,
    heroImageAlt: fields.heroImageAlt || fields.title,
    source: parseSource(formData),
    linkedArticleId: fields.linkedArticleId,
    status,
    publishedAt:
      status === "published" && !existing.publishedAt ? now : existing.publishedAt,
  });

  revalidatePath("/", "layout");
  redirect(`/admin/articles/${articleId}/edit?saved=1`);
}

export async function deleteArticleAction(articleId: string): Promise<void> {
  const user = await requireUser();
  const existing = await findById(articleId);
  if (!existing) redirect("/admin/articles");
  if (
    !canEditArticle({
      role: user.role,
      isOwner: existing.authorId === user.id,
      status: existing.status,
    })
  ) {
    redirect(`/admin/articles/${articleId}/edit?error=forbidden`);
  }
  await remove(articleId);
  revalidatePath("/", "layout");
  redirect("/admin/articles");
}

export async function approveAction(articleId: string): Promise<void> {
  const user = await requireUser();
  if (!canReview(user.role)) redirect("/admin");
  const existing = await findById(articleId);
  if (!existing) redirect("/admin/review");
  const now = new Date().toISOString();
  await update(articleId, {
    status: "published",
    publishedAt: existing.publishedAt || now,
  });
  revalidatePath("/", "layout");
  redirect("/admin/review");
}

export async function rejectAction(articleId: string): Promise<void> {
  const user = await requireUser();
  if (!canReview(user.role)) redirect("/admin");
  await update(articleId, { status: "draft" });
  revalidatePath("/", "layout");
  redirect("/admin/review");
}
