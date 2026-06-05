import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/types";
import { localePath } from "@/lib/url";

type Variant = "hero" | "standard" | "compact" | "row";

interface Props {
  article: Article;
  variant?: Variant;
  priority?: boolean;
}

export function ArticleCard({ article, variant = "standard", priority = false }: Props) {
  const href = localePath(article.locale, article.category, article.slug);

  if (variant === "hero") {
    return (
      <Link href={href} className="group block hover:no-underline">
        <article className="relative overflow-hidden rounded-md bg-black">
          <div className="aspect-[16/10] md:aspect-[16/9] relative">
            <Image
              src={article.heroImage}
              alt={article.heroImageAlt}
              fill
              sizes="(max-width: 1024px) 100vw, 800px"
              priority={priority}
              className="object-cover opacity-90 group-hover:opacity-100 transition-opacity"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 text-white">
            <h2 className="text-xl md:text-3xl font-bold leading-tight">
              {article.title}
            </h2>
            <p className="mt-2 hidden md:block text-base text-white/85 line-clamp-2">
              {article.summary}
            </p>
          </div>
        </article>
      </Link>
    );
  }

  if (variant === "compact") {
    return (
      <Link href={href} className="group flex gap-3 hover:no-underline">
        <div className="relative w-24 h-20 flex-shrink-0 overflow-hidden rounded">
          <Image
            src={article.heroImage}
            alt={article.heroImageAlt}
            fill
            sizes="96px"
            className="object-cover"
          />
        </div>
        <h3 className="text-sm font-semibold leading-snug group-hover:text-[var(--color-accent)]">
          {article.title}
        </h3>
      </Link>
    );
  }

  if (variant === "row") {
    return (
      <Link href={href} className="group flex gap-4 py-4 border-b border-[var(--color-border)] hover:no-underline">
        <div className="relative w-32 h-24 md:w-48 md:h-32 flex-shrink-0 overflow-hidden rounded">
          <Image
            src={article.heroImage}
            alt={article.heroImageAlt}
            fill
            sizes="(max-width: 768px) 128px, 192px"
            className="object-cover"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base md:text-lg font-bold leading-snug group-hover:text-[var(--color-accent)]">
            {article.title}
          </h3>
          <p className="mt-1 text-sm text-[var(--color-muted)] line-clamp-2 md:line-clamp-3">
            {article.summary}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className="group block hover:no-underline">
      <article>
        <div className="relative aspect-[16/10] overflow-hidden rounded">
          <Image
            src={article.heroImage}
            alt={article.heroImageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className="object-cover group-hover:scale-105 transition-transform"
          />
        </div>
        <h3 className="mt-3 text-base md:text-lg font-bold leading-snug group-hover:text-[var(--color-accent)]">
          {article.title}
        </h3>
        <p className="mt-1 text-sm text-[var(--color-muted)] line-clamp-2">
          {article.summary}
        </p>
      </article>
    </Link>
  );
}
