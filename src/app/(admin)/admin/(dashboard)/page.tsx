import Link from "next/link";
import { listAllForAdmin } from "@/lib/repo/articles-repo";
import { listIngestionRuns, listSources } from "@/lib/repo/sources-repo";
import { fetchAllAction } from "@/lib/ingest/actions";
import { getSessionUser } from "@/lib/auth/session";

export default async function AdminDashboard() {
  const user = await getSessionUser();
  const [all, sources, runs] = await Promise.all([
    listAllForAdmin(),
    listSources(),
    listIngestionRuns(),
  ]);
  const lastRun = runs[0];
  const enabledSourcesCount = sources.filter((s) => s.enabled).length;
  const canRunIngest = user?.role === "admin" || user?.role === "editor";

  const counts = {
    total: all.length,
    draft: all.filter((a) => a.status === "draft").length,
    pending: all.filter((a) => a.status === "pending_review").length,
    published: all.filter((a) => a.status === "published").length,
    archived: all.filter((a) => a.status === "archived").length,
  };

  const recent = all.slice(0, 8);

  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome, {user?.name}</h1>
      <p className="text-sm text-[var(--color-muted)] mt-1">
        Role: <span className="font-medium">{user?.role}</span>
      </p>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Total" value={counts.total} />
        <Stat label="Drafts" value={counts.draft} />
        <Stat label="Pending review" value={counts.pending} accent />
        <Stat label="Published" value={counts.published} />
        <Stat label="Archived" value={counts.archived} />
      </div>

      {canRunIngest && (
        <div className="mt-6 bg-white border border-[var(--color-border)] rounded p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">RSS ingestion</h2>
            <form action={fetchAllAction}>
              <button
                type="submit"
                className="text-sm px-3 py-1.5 bg-[var(--color-accent)] text-white rounded hover:bg-[var(--color-accent-dark)]"
              >
                Fetch all enabled
              </button>
            </form>
          </div>
          <p className="text-sm text-[var(--color-muted)]">
            {enabledSourcesCount} of {sources.length} sources enabled.{" "}
            {lastRun ? (
              <>
                Last run {new Date(lastRun.startedAt).toLocaleString()} — added{" "}
                {lastRun.results.reduce((s, r) => s + r.inserted, 0)} items.
              </>
            ) : (
              "Never run."
            )}{" "}
            <Link href="/admin/sources" className="text-[var(--color-accent)] hover:underline">
              Manage →
            </Link>
          </p>
        </div>
      )}

      <div className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Recent articles</h2>
          <Link
            href="/admin/articles"
            className="text-sm text-[var(--color-accent)] hover:underline"
          >
            View all →
          </Link>
        </div>
        <div className="bg-white border border-[var(--color-border)] rounded">
          {recent.map((a) => (
            <Link
              key={a.articleId}
              href={`/admin/articles/${a.articleId}/edit`}
              className="block px-4 py-3 border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-surface)] hover:no-underline"
            >
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase font-bold tracking-wide text-[var(--color-muted)] w-16">
                  {a.locale}
                </span>
                <span className="flex-1 truncate text-sm">{a.title}</span>
                <StatusBadge status={a.status} />
              </div>
            </Link>
          ))}
          {recent.length === 0 && (
            <p className="p-4 text-sm text-[var(--color-muted)]">No articles yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className={`bg-white border border-[var(--color-border)] rounded p-4 ${accent && value > 0 ? "border-[var(--color-accent)]" : ""}`}
    >
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-[var(--color-muted)] uppercase tracking-wide mt-1">
        {label}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: "bg-gray-100 text-gray-700",
    pending_review: "bg-yellow-100 text-yellow-800",
    published: "bg-green-100 text-green-800",
    archived: "bg-gray-100 text-gray-500",
  };
  return (
    <span
      className={`text-xs px-2 py-0.5 rounded whitespace-nowrap ${styles[status] ?? styles.draft}`}
    >
      {status}
    </span>
  );
}
