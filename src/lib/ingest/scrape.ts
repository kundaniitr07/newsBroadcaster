import "server-only";
import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import type { Locale } from "../types";

export interface ScrapedArticle {
  url: string;
  title: string;
  summary: string;
  body: string;
  heroImage?: string;
  detectedLocale?: Locale;
  siteName?: string;
  publishedAt?: string;
}

const UA =
  "GramPrahariBot/1.0 (+https://gramprahari.example; news scraping for review)";

const MAX_BYTES = 5 * 1024 * 1024;

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en;q=0.9, *;q=0.7",
    },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`fetch failed: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) throw new Error("page too large");
  return new TextDecoder("utf-8").decode(buf);
}

function pickMeta($: cheerio.CheerioAPI, names: string[]): string | undefined {
  for (const name of names) {
    const fromProperty = $(`meta[property="${name}"]`).attr("content");
    if (fromProperty) return fromProperty;
    const fromName = $(`meta[name="${name}"]`).attr("content");
    if (fromName) return fromName;
  }
  return undefined;
}

function detectLocale(
  $: cheerio.CheerioAPI,
  text: string
): Locale | undefined {
  const htmlLang = $("html").attr("lang") || $("html").attr("xml:lang");
  if (htmlLang && htmlLang.toLowerCase().startsWith("hi")) return "hi";
  if (htmlLang && htmlLang.toLowerCase().startsWith("en")) return "en";
  const devanagariCount = (text.match(/[ऀ-ॿ]/g) || []).length;
  if (devanagariCount > 30) return "hi";
  if (text.length > 50) return "en";
  return undefined;
}

function bestArticleRoot($: cheerio.CheerioAPI): cheerio.Cheerio<AnyNode> {
  const candidates = [
    "article",
    "[role='article']",
    "main article",
    "main",
    ".article-body",
    ".story-body",
    ".entry-content",
    "#content",
    "[itemtype*='Article']",
  ];
  for (const sel of candidates) {
    const el = $(sel).first();
    if (el.length && el.text().trim().length > 200) return el;
  }
  return $("body");
}

function extractParagraphs(
  $: cheerio.CheerioAPI,
  root: cheerio.Cheerio<AnyNode>
): string[] {
  const NOISE_RE =
    /^(advertisement|sponsored|related|follow us|share this|cookie|subscribe|sign up|©|copyright)/i;
  const SKIP_PARENTS = "nav, header, footer, aside, .related, .share, .promo, .ad, .breadcrumb";
  const paragraphs: string[] = [];
  root.find("p").each((_, el) => {
    const $el = $(el);
    if ($el.closest(SKIP_PARENTS).length) return;
    const text = $el.text().replace(/\s+/g, " ").trim();
    if (text.length < 40) return;
    if (NOISE_RE.test(text)) return;
    paragraphs.push(text);
  });
  return paragraphs;
}

function resolveUrl(href: string | undefined, base: string): string | undefined {
  if (!href) return undefined;
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
}

export async function scrapeUrl(url: string): Promise<ScrapedArticle> {
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);

  const title =
    pickMeta($, ["og:title", "twitter:title"]) ||
    $("h1").first().text().trim() ||
    $("title").text().trim();

  const summary =
    pickMeta($, ["og:description", "twitter:description", "description"]) ||
    "";

  const root = bestArticleRoot($);
  const paragraphs = extractParagraphs($, root);
  const body = paragraphs.join("\n\n").trim();

  const heroImageRaw =
    pickMeta($, ["og:image", "og:image:url", "twitter:image"]) ||
    resolveUrl(root.find("img").first().attr("src"), url);
  const heroImage = heroImageRaw ? resolveUrl(heroImageRaw, url) : undefined;

  const siteName = pickMeta($, ["og:site_name"]);
  const publishedAt =
    pickMeta($, ["article:published_time", "datePublished"]) ||
    $("time[datetime]").attr("datetime");

  if (!title || body.length < 100) {
    throw new Error(
      `extraction too sparse (title=${!!title}, body chars=${body.length})`
    );
  }

  return {
    url,
    title,
    summary: summary.slice(0, 400),
    body,
    heroImage,
    detectedLocale: detectLocale($, body),
    siteName,
    publishedAt,
  };
}
