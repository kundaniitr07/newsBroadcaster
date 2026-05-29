import Link from "next/link";
import { redirect } from "next/navigation";
import { approveAction, rejectAction } from "@/lib/articles/actions";
import { canReview } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";
import { listByStatus } from "@/lib/repo/articles-repo";

export default async function ReviewQueuePage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!canReview(user.role)) redirect("/admin");

  const queue = await listByStatus("pending_review");

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Review queue</h1>
        <span className="text-sm text-[var(--color-muted)]">{queue.length} pending</span>
      </div>

      {queue.length === 0 ? (
        <div className="bg-white border border-[var(--color-border)] rounded p-8 text-center">
          <p className="text-[var(--color-muted)]">Nothing to review. Good job.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {queue.map((a) => {
            const approve = approveAction.bind(null, a.articleId);
            const reject = rejectAction.bind(null, a.articleId);
            return (
              <div
                key={a.articleId}
                className="bg-white border border-[var(--color-border)] rounded p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="text-xs uppercase font-bold tracking-wide text-[var(--color-muted)] mt-1">
                    {a.locale}
                  </span>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/admin/articles/${a.articleId}/edit`}
                      className="font-medium hover:text-[var(--color-accent)]"
                    >
                      {a.title}
                    </Link>
                    <p className="text-sm text-[var(--color-muted)] mt-1">
                      {a.summary}
                    </p>
                    <div className="text-xs text-[var(--color-muted)] mt-2">
                      {a.category} · {a.authorName} ·{" "}
                      <span className="capitalize">{a.source.type}</span>
                      {a.source.type !== "original" && (
                        <>
                          {" — "}
                          <a
                            href={a.source.url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="underline"
                          >
                            source
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <form action={approve}>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-green-600 text-white rounded text-sm font-medium hover:bg-green-700"
                    >
                      Approve & publish
                    </button>
                  </form>
                  <form action={reject}>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-white border border-[var(--color-border)] rounded text-sm font-medium hover:bg-[var(--color-surface)]"
                    >
                      Reject (back to draft)
                    </button>
                  </form>
                  <Link
                    href={`/admin/articles/${a.articleId}/edit`}
                    className="ml-auto text-sm text-[var(--color-accent)] underline self-center"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
