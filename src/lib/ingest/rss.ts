import "server-only";
import { randomUUID } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import {
  create as createArticle,
  listAll as listAllArticles,
} from "../repo/articles-repo";
import {
  listEnabledSources,
  recordIngestionRun,
  updateSource,
} from "../repo/sources-repo";
import { slugify } from "../slug";
import type {
  Article,
  IngestionRun,
  SourceFeed,
} from "../types";

interface ParsedItem {
  title: string;
  link: string;
  itemId: string;
  summary: string;
  pubDate: string;
  image?: string;
}

interface FetchAttribute {
  "@_url"?: string;
  "@_href"?: string;
}

interface RssLink {
  "@_href"?: string;
  "#text"?: string;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: true,
  trimValues: true,
});

function stripHtml(input: string): string {
  return input
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function textOf(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object" && v !== null) {
    const obj = v as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
    if (typeof obj["#text"] === "number") return String(obj["#text"]);
  }
  return "";
}

function linkOf(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    for (const entry of v) {
      const l = linkOf(entry);
      if (l) return l;
    }
    return "";
  }
  if (typeof v === "object") {
    const obj = v as RssLink;
    if (typeof obj["@_href"] === "string") return obj["@_href"];
    if (typeof obj["#text"] === "string") return obj["#text"];
  }
  return "";
}

function urlAttr(v: unknown): string | undefined {
  if (!v || typeof v !== "object") return undefined;
  const obj = v as FetchAttribute;
  return obj["@_url"] ?? obj["@_href"];
}

function extractImage(item: Record<string, unknown>): string | undefined {
  return (
    urlAttr(item["enclosure"]) ||
    urlAttr(item["media:content"]) ||
    urlAttr(item["media:thumbnail"]) ||
    findImgInHtml(textOf(item["description"]) || textOf(item["summary"]))
  );
}

function findImgInHtml(html: string): string | undefined {
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : undefined;
}

function normalizeItem(raw: Record<string, unknown>): ParsedItem {
  const title = textOf(raw["title"]);
  const link = linkOf(raw["link"]);
  const guid = textOf(raw["guid"]) || textOf(raw["id"]) || link;
  const rawDesc =
    textOf(raw["description"]) ||
    textOf(raw["summary"]) ||
    textOf(raw["content:encoded"]) ||
    textOf(raw["content"]);
  const summary = stripHtml(rawDesc).slice(0, 400);
  const pubDateRaw = textOf(raw["pubDate"]) || textOf(raw["published"]) || textOf(raw["updated"]);
  let pubDate: string;
  try {
    pubDate = pubDateRaw ? new Date(pubDateRaw).toISOString() : new Date().toISOString();
  } catch {
    pubDate = new Date().toISOString();
  }
  const image = extractImage(raw);
  return { title, link, itemId: guid, summary, pubDate, image };
}

export async function fetchAndParseFeed(url: string): Promise<ParsedItem[]> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "GramSamacharBot/1.0 (+https://gramsamachar.example)",
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
    },
  });
  if (!res.ok) throw new Error(`fetch failed: HTTP ${res.status}`);
  const xml = await res.text();
  const doc = parser.parse(xml) as Record<string, unknown>;

  const channel = (doc?.rss as Record<string, unknown> | undefined)?.channel as
    | Record<string, unknown>
    | undefined;
  const feed = doc?.feed as Record<string, unknown> | undefined;
  let items: unknown =
    channel?.item ?? feed?.entry ?? [];
  if (!Array.isArray(items)) items = items ? [items] : [];

  return (items as Record<string, unknown>[]).map(normalizeItem).filter((i) => i.title && i.link);
}

interface SourceResult {
  sourceId: string;
  sourceName: string;
  fetched: number;
  inserted: number;
  skipped: number;
  error?: string;
}

const PLACEHOLDER_IMAGE = "https://picsum.photos/seed/news/1200/700";

function buildArticleBody(item: ParsedItem, source: SourceFeed): string {
  const sourceLine =
    source.locale === "hi"
      ? `पूरी ख़बर पढ़ें ${source.name} पर: ${item.link}`
      : `Read the full story at ${source.name}: ${item.link}`;
  return `${item.summary}\n\n${sourceLine}`;
}

async function ingestSource(
  source: SourceFeed,
  existingItemIds: Set<string>
): Promise<SourceResult> {
  const items = await fetchAndParseFeed(source.url);
  let inserted = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (const item of items) {
    const itemId = item.itemId || item.link;
    if (existingItemIds.has(itemId)) {
      skipped++;
      continue;
    }
    const baseSlug = slugify(item.title);
    const slug = `${baseSlug}-${itemId.slice(-8).replace(/[^a-z0-9]/gi, "")}`;
    const article: Article = {
      articleId: randomUUID(),
      locale: source.locale,
      slug,
      title: item.title,
      summary: item.summary || item.title,
      body: buildArticleBody(item, source),
      category: source.category,
      tags: [source.name],
      heroImage: item.image || PLACEHOLDER_IMAGE,
      heroImageAlt: item.title,
      authorId: `source:${source.sourceId}`,
      authorName: source.name,
      status: "pending_review",
      source: {
        type: "rss",
        url: item.link,
        attribution: source.name,
      },
      sourceItemId: itemId,
      publishedAt: "",
      createdAt: now,
      updatedAt: now,
    };
    await createArticle(article);
    existingItemIds.add(itemId);
    inserted++;
  }

  return {
    sourceId: source.sourceId,
    sourceName: source.name,
    fetched: items.length,
    inserted,
    skipped,
  };
}

export async function ingestSourceById(sourceId: string): Promise<SourceResult> {
  const { findSource } = await import("../repo/sources-repo");
  const source = await findSource(sourceId);
  if (!source) throw new Error("source not found");
  const existingItemIds = await collectExistingItemIds();
  const result = await safeIngest(source, existingItemIds);
  await updateSource(source.sourceId, {
    lastFetchedAt: new Date().toISOString(),
    lastItemCount: result.inserted,
    lastError: result.error,
  });
  return result;
}

async function collectExistingItemIds(): Promise<Set<string>> {
  const articles = await listAllArticles();
  return new Set(
    articles
      .map((a) => a.sourceItemId)
      .filter((id): id is string => typeof id === "string" && id.length > 0)
  );
}

async function safeIngest(
  source: SourceFeed,
  existingItemIds: Set<string>
): Promise<SourceResult> {
  try {
    return await ingestSource(source, existingItemIds);
  } catch (err) {
    return {
      sourceId: source.sourceId,
      sourceName: source.name,
      fetched: 0,
      inserted: 0,
      skipped: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function ingestAllEnabled(
  trigger: "manual" | "cron" = "manual"
): Promise<IngestionRun> {
  const startedAt = new Date().toISOString();
  const sources = await listEnabledSources();
  const existingItemIds = await collectExistingItemIds();
  const results: SourceResult[] = [];

  for (const source of sources) {
    const result = await safeIngest(source, existingItemIds);
    await updateSource(source.sourceId, {
      lastFetchedAt: new Date().toISOString(),
      lastItemCount: result.inserted,
      lastError: result.error,
    });
    results.push(result);
  }

  const run: IngestionRun = {
    runId: randomUUID(),
    startedAt,
    finishedAt: new Date().toISOString(),
    trigger,
    results,
  };
  await recordIngestionRun(run);
  return run;
}
