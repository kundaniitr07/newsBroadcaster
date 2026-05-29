export type Locale = "hi" | "en";

export type CategoryId =
  | "india"
  | "world"
  | "sports"
  | "entertainment"
  | "business"
  | "technology"
  | "local";

export const CATEGORY_IDS: CategoryId[] = [
  "india",
  "world",
  "sports",
  "entertainment",
  "business",
  "technology",
  "local",
];

export type ArticleStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "archived";

export type ArticleSource =
  | { type: "original" }
  | { type: "rss"; url: string; attribution: string }
  | { type: "scrape"; url: string; attribution: string };

export interface Article {
  articleId: string;
  locale: Locale;
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: CategoryId;
  tags: string[];
  heroImage: string;
  heroImageAlt: string;
  authorId: string;
  authorName: string;
  status: ArticleStatus;
  source: ArticleSource;
  sourceItemId?: string;
  linkedArticleId?: string;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type SourceType = "rss";

export interface SourceFeed {
  sourceId: string;
  type: SourceType;
  name: string;
  url: string;
  locale: Locale;
  category: CategoryId;
  enabled: boolean;
  lastFetchedAt?: string;
  lastError?: string;
  lastItemCount?: number;
  createdAt: string;
}

export interface IngestionRun {
  runId: string;
  startedAt: string;
  finishedAt: string;
  trigger: "manual" | "cron";
  results: Array<{
    sourceId: string;
    sourceName: string;
    fetched: number;
    inserted: number;
    skipped: number;
    error?: string;
  }>;
}
