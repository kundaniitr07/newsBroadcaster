import { redirect } from "next/navigation";
import { SourceForm } from "@/components/admin/SourceForm";
import {
  deleteSourceAction,
  fetchAllAction,
  fetchSourceAction,
  toggleSourceAction,
} from "@/lib/ingest/actions";
import {
  listIngestionRuns,
  listSources,
} from "@/lib/repo/sources-repo";
import { getSessionUser } from "@/lib/auth/session";

export default async function SourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ fetched?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin" && user.role !== "editor") redirect("/admin");

  const { fetched } = await searchParams;
  const [sources, runs] = await Promise.all([listSources(), listIngestionRuns()]);
  const lastRun = runs[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sources</h1>
        <form action={fetchAllAction}>
          <button
            type="submit"
            className="bg-[var(--color-accent)] text-white px-3 py-2 rounded text-sm font-medium hover:bg-[var(--color-accent-dark)]"
          >
            Fetch all enabled
          </button>
        </form>
      </div>

      {fetched && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded text-sm">
          {fetched === "all" ? "Ran ingestion for all enabled sources." : "Fetched."}
        </div>
      )}

      <SourceForm />

      <div className="bg-white border border-[var(--color-border)] rounded">
        <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="font-semibold">{sources.length} configured</h2>
          <span className="text-xs text-[var(--color-muted)]">
            New items land in the review queue.
          </span>
        </div>
        {sources.length === 0 && (
          <p className="p-4 text-sm text-[var(--color-muted)]">No sources yet.</p>
        )}
        {sources.map((s) => {
          const toggle = toggleSourceAction.bind(null, s.sourceId);
          const fetchNow = fetchSourceAction.bind(null, s.sourceId);
          const del = deleteSourceAction.bind(null, s.sourceId);
          return (
            <div
              key={s.sourceId}
              className="px-4 py-3 border-b border-[var(--color-border)] last:border-b-0"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${s.enabled ? "bg-green-500" : "bg-gray-300"}`}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{s.name}</div>
                  <div className="text-xs text-[var(--color-muted)] truncate">
                    {s.url}
                  </div>
                  <div className="text-xs text-[var(--color-muted)] mt-0.5">
                    <span className="uppercase font-bold">{s.locale}</span>
                    {" · "}
                    {s.category}
                    {s.lastFetchedAt && (
                      <>
                        {" · last fetched "}
                        <span title={s.lastFetchedAt}>
                          {new Date(s.lastFetchedAt).toLocaleString()}
                        </span>
                        {typeof s.lastItemCount === "number" &&
                          ` (+${s.lastItemCount} new)`}
                      </>
                    )}
                  </div>
                  {s.lastError && (
                    <div className="text-xs text-red-600 mt-1">⚠ {s.lastError}</div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <form action={fetchNow}>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-surface)]"
                    >
                      Fetch
                    </button>
                  </form>
                  <form action={toggle}>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-surface)]"
                    >
                      {s.enabled ? "Disable" : "Enable"}
                    </button>
                  </form>
                  <form action={del}>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {lastRun && (
        <div className="bg-white border border-[var(--color-border)] rounded">
          <div className="px-4 py-3 border-b border-[var(--color-border)]">
            <h2 className="font-semibold">Last run</h2>
            <div className="text-xs text-[var(--color-muted)] mt-0.5">
              {new Date(lastRun.startedAt).toLocaleString()} · trigger: {lastRun.trigger}
            </div>
          </div>
          <div className="p-4 text-sm space-y-1">
            {lastRun.results.map((r) => (
              <div key={r.sourceId} className="flex items-center gap-2">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${r.error ? "bg-red-500" : "bg-green-500"}`}
                />
                <span className="flex-1 truncate">{r.sourceName}</span>
                <span className="text-[var(--color-muted)]">
                  fetched {r.fetched} · inserted {r.inserted} · skipped {r.skipped}
                  {r.error && ` · error: ${r.error}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
