import "server-only";
import { MOCK_ARTICLES } from "../mock-articles";
import { readJson, writeJson } from "./file-store";
import type { Article, ArticleStatus, CategoryId, Locale } from "../types";

const FILE = "articles.json";

async function loadAll(): Promise<Article[]> {
  return readJson<Article[]>(FILE, MOCK_ARTICLES);
}

async function saveAll(articles: Article[]): Promise<void> {
  await writeJson(FILE, articles);
}

export async function listAll(): Promise<Article[]> {
  return loadAll();
}

export async function listByLocale(locale: Locale): Promise<Article[]> {
  const all = await loadAll();
  return all
    .filter((a) => a.locale === locale && a.status === "published")
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function listByCategory(
  locale: Locale,
  category: CategoryId,
  limit?: number
): Promise<Article[]> {
  const all = await loadAll();
  const items = all
    .filter(
      (a) =>
        a.locale === locale &&
        a.category === category &&
        a.status === "published"
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return typeof limit === "number" ? items.slice(0, limit) : items;
}

export async function findBySlug(
  locale: Locale,
  category: CategoryId,
  slug: string
): Promise<Article | null> {
  const all = await loadAll();
  return (
    all.find(
      (a) =>
        a.locale === locale &&
        a.category === category &&
        a.slug === slug &&
        a.status === "published"
    ) ?? null
  );
}

export async function findById(articleId: string): Promise<Article | null> {
  const all = await loadAll();
  return all.find((a) => a.articleId === articleId) ?? null;
}

export async function findLinked(article: Article): Promise<Article | null> {
  if (!article.linkedArticleId) return null;
  const all = await loadAll();
  return all.find((a) => a.articleId === article.linkedArticleId) ?? null;
}

export async function findRelated(
  article: Article,
  limit = 3
): Promise<Article[]> {
  const all = await loadAll();
  return all
    .filter(
      (a) =>
        a.locale === article.locale &&
        a.category === article.category &&
        a.articleId !== article.articleId &&
        a.status === "published"
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit);
}

export async function listByStatus(status: ArticleStatus): Promise<Article[]> {
  const all = await loadAll();
  return all
    .filter((a) => a.status === status)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listAllForAdmin(filter?: {
  status?: ArticleStatus;
  locale?: Locale;
  authorId?: string;
}): Promise<Article[]> {
  const all = await loadAll();
  return all
    .filter((a) =>
      filter?.status ? a.status === filter.status : true
    )
    .filter((a) => (filter?.locale ? a.locale === filter.locale : true))
    .filter((a) => (filter?.authorId ? a.authorId === filter.authorId : true))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function create(article: Article): Promise<Article> {
  const all = await loadAll();
  all.push(article);
  await saveAll(all);
  return article;
}

export async function update(
  articleId: string,
  patch: Partial<Article>
): Promise<Article | null> {
  const all = await loadAll();
  const idx = all.findIndex((a) => a.articleId === articleId);
  if (idx === -1) return null;
  const merged: Article = {
    ...all[idx],
    ...patch,
    articleId: all[idx].articleId,
    updatedAt: new Date().toISOString(),
  };
  all[idx] = merged;
  await saveAll(all);
  return merged;
}

export async function remove(articleId: string): Promise<boolean> {
  const all = await loadAll();
  const next = all.filter((a) => a.articleId !== articleId);
  if (next.length === all.length) return false;
  await saveAll(next);
  return true;
}
