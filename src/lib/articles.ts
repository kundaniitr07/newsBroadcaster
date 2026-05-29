import {
  findBySlug,
  findLinked,
  findRelated,
  listByCategory,
  listByLocale,
} from "./repo/articles-repo";
import type { Article, CategoryId, Locale } from "./types";

export async function getArticlesByLocale(locale: Locale): Promise<Article[]> {
  return listByLocale(locale);
}

export async function getArticlesByCategory(
  locale: Locale,
  category: CategoryId,
  limit?: number
): Promise<Article[]> {
  return listByCategory(locale, category, limit);
}

export async function getHomepageArticles(locale: Locale): Promise<{
  hero: Article | null;
  topStories: Article[];
  byCategory: Record<CategoryId, Article[]>;
}> {
  const all = await listByLocale(locale);
  const hero = all[0] ?? null;
  const topStories = all.slice(1, 5);
  const cats: CategoryId[] = [
    "india",
    "world",
    "sports",
    "entertainment",
    "business",
    "technology",
    "local",
  ];
  const byCategory = {} as Record<CategoryId, Article[]>;
  for (const c of cats) {
    byCategory[c] = all.filter((a) => a.category === c).slice(0, 4);
  }
  return { hero, topStories, byCategory };
}

export async function getArticleBySlug(
  locale: Locale,
  category: CategoryId,
  slug: string
): Promise<Article | null> {
  return findBySlug(locale, category, slug);
}

export async function getLinkedArticle(article: Article): Promise<Article | null> {
  return findLinked(article);
}

export async function getRelatedArticles(
  article: Article,
  limit = 3
): Promise<Article[]> {
  return findRelated(article, limit);
}
