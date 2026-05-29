import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/ArticleCard";
import { getDictionary, hasLocale } from "@/lib/dictionaries";
import { getArticlesByCategory } from "@/lib/articles";
import { CATEGORY_IDS, type CategoryId } from "@/lib/types";

function isCategory(v: string): v is CategoryId {
  return (CATEGORY_IDS as string[]).includes(v);
}

export async function generateStaticParams() {
  return CATEGORY_IDS.map((category) => ({ category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; category: string }>;
}) {
  const { lang, category } = await params;
  if (!hasLocale(lang) || !isCategory(category)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.nav[category] };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ lang: string; category: string }>;
}) {
  const { lang, category } = await params;
  if (!hasLocale(lang)) notFound();
  if (!isCategory(category)) notFound();

  const dict = await getDictionary(lang);
  const articles = await getArticlesByCategory(lang, category);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-3xl font-bold pb-3 border-b-2 border-[var(--color-accent)]">
        {dict.nav[category]}
      </h1>
      {articles.length === 0 ? (
        <p className="mt-6 text-[var(--color-muted)]">
          {dict.common.loading}
        </p>
      ) : (
        <div className="mt-2">
          {articles.map((a) => (
            <ArticleCard key={a.articleId} article={a} variant="row" />
          ))}
        </div>
      )}
    </div>
  );
}
