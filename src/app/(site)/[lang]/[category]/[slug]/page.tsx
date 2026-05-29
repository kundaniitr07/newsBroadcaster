import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/ArticleCard";
import { getDictionary, hasLocale } from "@/lib/dictionaries";
import {
  getArticleBySlug,
  getLinkedArticle,
  getRelatedArticles,
} from "@/lib/articles";
import { CATEGORY_IDS, type CategoryId, type Locale } from "@/lib/types";
import { formatDate } from "@/lib/format";

function isCategory(v: string): v is CategoryId {
  return (CATEGORY_IDS as string[]).includes(v);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; category: string; slug: string }>;
}) {
  const { lang, category, slug } = await params;
  if (!hasLocale(lang) || !isCategory(category)) return {};
  const article = await getArticleBySlug(lang, category, slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.summary,
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ lang: string; category: string; slug: string }>;
}) {
  const { lang, category, slug } = await params;
  if (!hasLocale(lang)) notFound();
  if (!isCategory(category)) notFound();

  const article = await getArticleBySlug(lang, category, slug);
  if (!article) notFound();

  const dict = await getDictionary(lang);
  const [linked, related] = await Promise.all([
    getLinkedArticle(article),
    getRelatedArticles(article, 3),
  ]);

  const otherLocale: Locale = lang === "hi" ? "en" : "hi";

  return (
    <article className="mx-auto max-w-3xl px-4 py-6">
      <nav className="text-sm text-[var(--color-muted)]" aria-label="Breadcrumb">
        <Link href={`/${lang}`} className="hover:text-[var(--color-accent)]">
          {dict.nav.home}
        </Link>
        <span className="mx-2">›</span>
        <Link
          href={`/${lang}/${category}`}
          className="hover:text-[var(--color-accent)]"
        >
          {dict.nav[category]}
        </Link>
      </nav>

      <h1 className="mt-3 text-3xl md:text-4xl font-bold leading-tight">
        {article.title}
      </h1>

      <p className="mt-3 text-lg text-[var(--color-muted)]">{article.summary}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--color-muted)]">
        <span>
          {dict.article.by} <strong className="text-[var(--color-foreground)]">{article.authorName}</strong>
        </span>
        <span>{formatDate(article.publishedAt, lang)}</span>
        {linked && (
          <Link
            href={`/${otherLocale}/${linked.category}/${linked.slug}`}
            className="ml-auto inline-block border border-[var(--color-border)] px-2 py-0.5 rounded hover:bg-[var(--color-surface)]"
          >
            {otherLocale === "en"
              ? dict.article.readInEnglish
              : dict.article.readInHindi}
          </Link>
        )}
      </div>

      <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded">
        <Image
          src={article.heroImage}
          alt={article.heroImageAlt}
          fill
          sizes="(max-width: 768px) 100vw, 768px"
          priority
          className="object-cover"
        />
      </div>

      <div className="mt-6 text-lg leading-relaxed space-y-4">
        {article.body.split("\n\n").map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {article.source.type !== "original" && (
        <div className="mt-6 p-3 text-sm bg-[var(--color-surface)] border-l-4 border-[var(--color-accent)]">
          <strong>{dict.article.source}:</strong>{" "}
          <a
            href={article.source.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline"
          >
            {article.source.attribution}
          </a>
        </div>
      )}

      {article.tags.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {article.tags.map((t) => (
            <span
              key={t}
              className="text-xs px-2 py-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold pb-2 border-b-2 border-[var(--color-accent)]">
            {dict.article.relatedStories}
          </h2>
          <div className="mt-2">
            {related.map((a) => (
              <ArticleCard key={a.articleId} article={a} variant="row" />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
