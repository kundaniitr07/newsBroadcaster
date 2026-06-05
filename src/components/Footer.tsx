import Link from "next/link";
import type { Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/types";
import { localePath } from "@/lib/url";

interface Props {
  locale: Locale;
  dict: Dictionary;
}

export function Footer({ locale, dict }: Props) {
  return (
    <footer className="mt-12 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-[var(--color-muted)]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="font-semibold text-[var(--color-foreground)]">
            {dict.siteName}
          </div>
          <nav className="flex flex-wrap gap-4">
            <Link href={localePath(locale)}>{dict.footer.about}</Link>
            <Link href={localePath(locale)}>{dict.footer.contact}</Link>
            <Link href={localePath(locale)}>{dict.footer.privacy}</Link>
            <Link href={localePath(locale)}>{dict.footer.terms}</Link>
          </nav>
        </div>
        <div className="mt-6 text-xs">
          © {new Date().getUTCFullYear()} {dict.siteName} — {dict.footer.copyright}.
        </div>
      </div>
    </footer>
  );
}
