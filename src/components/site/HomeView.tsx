import { ArticleCard } from "@/components/ArticleCard";
import { CategoryStrip } from "@/components/CategoryStrip";
import { getDictionary } from "@/lib/dictionaries";
import { getHomepageArticles } from "@/lib/articles";
import { CATEGORY_IDS, type Locale } from "@/lib/types";

export async function HomeView({ locale }: { locale: Locale }) {
  const dict = await getDictionary(locale);
  const { hero, topStories, byCategory } = await getHomepageArticles(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {hero && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ArticleCard article={hero} variant="hero" priority />
          </div>
          <aside className="space-y-5">
            <h2 className="text-lg font-bold pb-2 border-b-2 border-[var(--color-accent)]">
              {dict.homepage.topStories}
            </h2>
            {topStories.map((a) => (
              <ArticleCard key={a.articleId} article={a} variant="compact" />
            ))}
          </aside>
        </section>
      )}

      {CATEGORY_IDS.map((cat) => (
        <CategoryStrip
          key={cat}
          locale={locale}
          category={cat}
          label={dict.nav[cat]}
          articles={byCategory[cat] ?? []}
        />
      ))}
    </div>
  );
}
