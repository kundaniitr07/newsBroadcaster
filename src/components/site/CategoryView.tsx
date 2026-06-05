import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/ArticleCard";
import { getDictionary } from "@/lib/dictionaries";
import { getArticlesByCategory } from "@/lib/articles";
import { CATEGORY_IDS, type CategoryId, type Locale } from "@/lib/types";

function isCategory(v: string): v is CategoryId {
  return (CATEGORY_IDS as string[]).includes(v);
}

export async function CategoryView({
  locale,
  category,
}: {
  locale: Locale;
  category: string;
}) {
  if (!isCategory(category)) notFound();
  const dict = await getDictionary(locale);
  const articles = await getArticlesByCategory(locale, category);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-3xl font-bold pb-3 border-b-2 border-[var(--color-accent)]">
        {dict.nav[category]}
      </h1>
      {articles.length === 0 ? (
        <p className="mt-6 text-[var(--color-muted)]">{dict.common.loading}</p>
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

export async function categoryMetadata(locale: Locale, category: string) {
  if (!isCategory(category)) return {};
  const dict = await getDictionary(locale);
  return { title: dict.nav[category] };
}
