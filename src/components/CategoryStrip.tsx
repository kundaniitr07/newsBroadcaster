import Link from "next/link";
import { ArticleCard } from "./ArticleCard";
import type { Article, CategoryId, Locale } from "@/lib/types";
import { localePath } from "@/lib/url";

interface Props {
  locale: Locale;
  category: CategoryId;
  label: string;
  articles: Article[];
}

export function CategoryStrip({ locale, category, label, articles }: Props) {
  if (articles.length === 0) return null;
  return (
    <section className="mt-10">
      <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-[var(--color-accent)]">
        <h2 className="text-xl font-bold">
          <Link href={localePath(locale, category)} className="hover:text-[var(--color-accent)]">
            {label}
          </Link>
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {articles.map((a) => (
          <ArticleCard key={a.articleId} article={a} />
        ))}
      </div>
    </section>
  );
}
