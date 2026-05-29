import Link from "next/link";
import { listAllForAdmin } from "@/lib/repo/articles-repo";
import { getSessionUser } from "@/lib/auth/session";
import { StatusBadge } from "../page";
import type { ArticleStatus, Locale } from "@/lib/types";

const STATUSES: ArticleStatus[] = [
  "draft",
  "pending_review",
  "published",
  "archived",
];

export default async function ArticlesListPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; locale?: string }>;
}) {
  const user = await getSessionUser();
  const sp = await searchParams;
  const statusFilter =
    sp.status && (STATUSES as string[]).includes(sp.status)
      ? (sp.status as ArticleStatus)
      : undefined;
  const localeFilter =
    sp.locale === "hi" || sp.locale === "en" ? (sp.locale as Locale) : undefined;

  const articles = await listAllForAdmin({
    status: statusFilter,
    locale: localeFilter,
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Articles</h1>
        <Link href="/admin/articles/new" className="bg-[var(--color-accent)] text-white px-3 py-2 rounded text-sm font-medium hover:bg-[var(--color-accent-dark)] hover:no-underline">
          + New article
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-4 text-sm">
        <FilterLink current={statusFilter} value={undefined} label="All" param="status" otherParams={{ locale: localeFilter }} />
        {STATUSES.map((s) => (
          <FilterLink key={s} current={statusFilter} value={s} label={s} param="status" otherParams={{ locale: localeFilter }} />
        ))}
        <span className="mx-2 text-[var(--color-muted)]">|</span>
        <FilterLink current={localeFilter} value={undefined} label="All langs" param="locale" otherParams={{ status: statusFilter }} />
        <FilterLink current={localeFilter} value="hi" label="hi" param="locale" otherParams={{ status: statusFilter }} />
        <FilterLink current={localeFilter} value="en" label="en" param="locale" otherParams={{ status: statusFilter }} />
      </div>

      <div className="bg-white border border-[var(--color-border)] rounded">
        {articles.length === 0 && (
          <p className="p-4 text-sm text-[var(--color-muted)]">
            No articles match these filters.
          </p>
        )}
        {articles.map((a) => {
          const isOwn = user?.id === a.authorId;
          return (
            <Link
              key={a.articleId}
              href={`/admin/articles/${a.articleId}/edit`}
              className="block px-4 py-3 border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-surface)] hover:no-underline"
            >
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase font-bold tracking-wide text-[var(--color-muted)] w-10">
                  {a.locale}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium">{a.title}</div>
                  <div className="text-xs text-[var(--color-muted)] mt-0.5">
                    {a.category} · {a.authorName} {isOwn && "(you)"}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function FilterLink({
  current,
  value,
  label,
  param,
  otherParams,
}: {
  current: string | undefined;
  value: string | undefined;
  label: string;
  param: string;
  otherParams: Record<string, string | undefined>;
}) {
  const active = current === value;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(otherParams)) {
    if (v) params.set(k, v);
  }
  if (value) params.set(param, value);
  const href = `/admin/articles${params.size ? `?${params.toString()}` : ""}`;
  return (
    <Link
      href={href}
      className={`px-2.5 py-1 rounded border ${active ? "bg-[var(--color-foreground)] text-white border-[var(--color-foreground)]" : "bg-white border-[var(--color-border)] hover:bg-[var(--color-surface)]"} hover:no-underline`}
    >
      {label}
    </Link>
  );
}
