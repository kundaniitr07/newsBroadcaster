import Link from "next/link";
import type { Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/types";
import { CATEGORY_IDS } from "@/lib/types";
import { localePath } from "@/lib/url";

interface Props {
  locale: Locale;
  dict: Dictionary;
}

export function Header({ locale, dict }: Props) {
  const otherLocale: Locale = locale === "hi" ? "en" : "hi";

  return (
    <header className="border-b border-[var(--color-border)] bg-white sticky top-0 z-40">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex items-center justify-between py-3">
          <Link href={localePath(locale)} className="flex items-center gap-2 hover:no-underline">
            <span className="inline-block bg-[var(--color-accent)] text-white px-2 py-1 text-sm font-bold tracking-wide">
              {locale === "hi" ? "ग्रा" : "GS"}
            </span>
            <span className="text-lg font-bold text-[var(--color-foreground)]">
              {dict.siteName}
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href={localePath(otherLocale)}
              className="text-sm border border-[var(--color-border)] px-2 py-1 rounded hover:bg-[var(--color-surface)]"
              aria-label="Switch language"
            >
              {dict.common.switchLanguage}
            </Link>
          </div>
        </div>

        <nav
          className="flex items-center gap-1 overflow-x-auto py-2 -mx-4 px-4 text-sm font-medium scrollbar-none"
          aria-label="Main"
        >
          <Link
            href={localePath(locale)}
            className="px-3 py-1.5 rounded hover:bg-[var(--color-surface)] whitespace-nowrap"
          >
            {dict.nav.home}
          </Link>
          {CATEGORY_IDS.map((cat) => (
            <Link
              key={cat}
              href={localePath(locale, cat)}
              className="px-3 py-1.5 rounded hover:bg-[var(--color-surface)] whitespace-nowrap"
            >
              {dict.nav[cat]}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
