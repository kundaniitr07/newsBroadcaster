"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/session";
import { canEditArticle } from "../auth/roles";
import { create, findById, update } from "../repo/articles-repo";
import { scrapeUrl } from "../ingest/scrape";
import { isAIConfigured } from "../ai/client";
import { rewriteOrTranslate } from "../ai/rewrite";
import { slugify } from "../slug";
import type { Article, CategoryId, Locale } from "../types";
import { CATEGORY_IDS } from "../types";

export interface ScrapeFormState {
  error?: string;
}

function isLocale(v: string): v is Locale {
  return v === "hi" || v === "en";
}
function isCategory(v: string): v is CategoryId {
  return (CATEGORY_IDS as string[]).includes(v);
}

export async function scrapeUrlAction(
  _prev: ScrapeFormState | undefined,
  formData: FormData
): Promise<ScrapeFormState> {
  const user = await requireUser();
  if (user.role === "reviewer") return { error: "Reviewers cannot create articles" };

  const url = String(formData.get("url") ?? "").trim();
  const localeOverride = String(formData.get("locale") ?? "auto");
  const category = String(formData.get("category") ?? "");
  if (!url) return { error: "URL required" };
  if (!isCategory(category)) return { error: "Pick a category" };

  let scraped;
  try {
    scraped = await scrapeUrl(url);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Scrape failed" };
  }

  const locale: Locale =
    localeOverride === "hi" || localeOverride === "en"
      ? localeOverride
      : scraped.detectedLocale ?? "hi";

  const now = new Date().toISOString();
  const article: Article = {
    articleId: randomUUID(),
    locale,
    slug: slugify(scraped.title).slice(0, 80),
    title: scraped.title,
    summary: scraped.summary || scraped.title,
    body: scraped.body,
    category: category as CategoryId,
    tags: [],
    heroImage: scraped.heroImage ?? "https://picsum.photos/seed/scraped/1200/700",
    heroImageAlt: scraped.title,
    authorId: user.id,
    authorName: user.name,
    status: "draft",
    source: {
      type: "scrape",
      url: scraped.url,
      attribution: scraped.siteName ?? new URL(scraped.url).hostname,
    },
    publishedAt: "",
    createdAt: now,
    updatedAt: now,
  };
  await create(article);
  redirect(`/admin/articles/${article.articleId}/edit?scraped=1`);
}

export async function rewriteArticleAction(articleId: string): Promise<void> {
  const user = await requireUser();
  if (!isAIConfigured()) {
    redirect(`/admin/articles/${articleId}/edit?error=ai_not_configured`);
  }
  const existing = await findById(articleId);
  if (!existing) redirect("/admin/articles");

  const isOwner = existing.authorId === user.id;
  if (!canEditArticle({ role: user.role, isOwner, status: existing.status })) {
    redirect(`/admin/articles/${articleId}/edit?error=forbidden`);
  }

  try {
    const result = await rewriteOrTranslate({
      title: existing.title,
      summary: existing.summary,
      body: existing.body,
      sourceLocale: existing.locale,
      targetLocale: existing.locale,
      mode: "rewrite",
      sourceUrl:
        existing.source.type !== "original" ? existing.source.url : undefined,
    });
    await update(articleId, {
      title: result.title,
      summary: result.summary,
      body: result.body,
      tags: result.tags.length ? result.tags : existing.tags,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "rewrite failed";
    redirect(
      `/admin/articles/${articleId}/edit?error=${encodeURIComponent(msg)}`
    );
  }
  revalidatePath("/", "layout");
  redirect(`/admin/articles/${articleId}/edit?rewritten=1`);
}

export async function translateArticleAction(articleId: string): Promise<void> {
  const user = await requireUser();
  if (!isAIConfigured()) {
    redirect(`/admin/articles/${articleId}/edit?error=ai_not_configured`);
  }
  const existing = await findById(articleId);
  if (!existing) redirect("/admin/articles");

  const isOwner = existing.authorId === user.id;
  if (!canEditArticle({ role: user.role, isOwner, status: existing.status })) {
    redirect(`/admin/articles/${articleId}/edit?error=forbidden`);
  }

  if (existing.linkedArticleId) {
    const linked = await findById(existing.linkedArticleId);
    if (linked) {
      redirect(`/admin/articles/${linked.articleId}/edit?already_linked=1`);
    }
  }

  const targetLocale: Locale = existing.locale === "hi" ? "en" : "hi";

  let translated;
  try {
    translated = await rewriteOrTranslate({
      title: existing.title,
      summary: existing.summary,
      body: existing.body,
      sourceLocale: existing.locale,
      targetLocale,
      mode: "translate",
      sourceUrl:
        existing.source.type !== "original" ? existing.source.url : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "translate failed";
    redirect(
      `/admin/articles/${articleId}/edit?error=${encodeURIComponent(msg)}`
    );
  }

  const now = new Date().toISOString();
  const newId = randomUUID();
  const sibling: Article = {
    articleId: newId,
    locale: targetLocale,
    slug: slugify(translated.title).slice(0, 80),
    title: translated.title,
    summary: translated.summary,
    body: translated.body,
    category: existing.category,
    tags: translated.tags.length ? translated.tags : existing.tags,
    heroImage: existing.heroImage,
    heroImageAlt: translated.title,
    authorId: user.id,
    authorName: user.name,
    status: "draft",
    source: existing.source,
    linkedArticleId: existing.articleId,
    publishedAt: "",
    createdAt: now,
    updatedAt: now,
  };
  await create(sibling);
  await update(existing.articleId, { linkedArticleId: newId });
  revalidatePath("/", "layout");
  redirect(`/admin/articles/${newId}/edit?translated=1`);
}
