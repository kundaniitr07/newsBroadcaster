import { notFound, redirect } from "next/navigation";
import { ArticleForm } from "@/components/admin/ArticleForm";
import {
  deleteArticleAction,
  updateArticleAction,
  type ArticleFormState,
} from "@/lib/articles/actions";
import {
  rewriteArticleAction,
  translateArticleAction,
} from "@/lib/articles/ai-actions";
import { isAIConfigured } from "@/lib/ai/client";
import { canEditArticle } from "@/lib/auth/roles";
import { findById, listAllForAdmin } from "@/lib/repo/articles-repo";
import { getSessionUser } from "@/lib/auth/session";

export default async function EditArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    saved?: string;
    error?: string;
    scraped?: string;
    rewritten?: string;
    translated?: string;
    already_linked?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  const { id } = await params;
  const sp = await searchParams;
  const article = await findById(id);
  if (!article) notFound();

  const isOwner = article.authorId === user.id;
  if (!canEditArticle({ role: user.role, isOwner, status: article.status })) {
    redirect("/admin/articles");
  }

  const all = await listAllForAdmin();
  const siblings = all
    .filter((a) => a.articleId !== article.articleId)
    .map((a) => ({
      articleId: a.articleId,
      title: a.title,
      locale: a.locale,
    }));

  async function boundUpdate(
    prev: ArticleFormState | undefined,
    fd: FormData
  ): Promise<ArticleFormState> {
    "use server";
    return updateArticleAction(id, prev, fd);
  }
  async function boundDelete(): Promise<void> {
    "use server";
    await deleteArticleAction(id);
  }
  async function boundRewrite(): Promise<void> {
    "use server";
    await rewriteArticleAction(id);
  }
  async function boundTranslate(): Promise<void> {
    "use server";
    await translateArticleAction(id);
  }

  const aiConfigured = isAIConfigured();

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Edit article</h1>
        <span className="text-sm text-[var(--color-muted)]">
          ID: <code className="text-xs">{id}</code>
        </span>
      </div>

      {sp.scraped && (
        <Banner kind="info">
          Scraped successfully. Use <strong>Rewrite with AI</strong> below to paraphrase before publishing.
        </Banner>
      )}
      {sp.rewritten && <Banner kind="success">Article rewritten by AI.</Banner>}
      {sp.translated && (
        <Banner kind="success">
          Translation created as a sibling article. You&apos;re now editing the translated version.
        </Banner>
      )}
      {sp.already_linked && (
        <Banner kind="info">
          This article already has a linked sibling. Opened that instead.
        </Banner>
      )}
      {sp.error === "forbidden" && (
        <Banner kind="error">You do not have permission for that action.</Banner>
      )}
      {sp.error === "ai_not_configured" && (
        <Banner kind="error">
          ANTHROPIC_API_KEY is not set. Add it to .env.local and restart the dev server.
        </Banner>
      )}
      {sp.error && !["forbidden", "ai_not_configured"].includes(sp.error) && (
        <Banner kind="error">AI error: {decodeURIComponent(sp.error)}</Banner>
      )}

      <div className="mb-5 bg-white border border-[var(--color-border)] rounded p-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-semibold">AI tools</h2>
            <p className="text-xs text-[var(--color-muted)]">
              {aiConfigured
                ? "Claude Haiku 4.5 — substantial paraphrase or natural translation. Saves over the current article."
                : "Disabled. Set ANTHROPIC_API_KEY in .env.local to enable."}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <form action={boundRewrite}>
              <button
                type="submit"
                disabled={!aiConfigured}
                className="px-3 py-2 bg-purple-600 text-white rounded text-sm font-medium hover:bg-purple-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Rewrite with AI
              </button>
            </form>
            <form action={boundTranslate}>
              <button
                type="submit"
                disabled={!aiConfigured}
                className="px-3 py-2 bg-purple-600 text-white rounded text-sm font-medium hover:bg-purple-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Translate to {article.locale === "hi" ? "English" : "हिन्दी"}
              </button>
            </form>
          </div>
        </div>
      </div>

      <ArticleForm
        mode="edit"
        action={boundUpdate}
        defaults={article}
        siblingOptions={siblings}
        userRole={user.role}
        canDelete={isOwner || user.role === "admin" || user.role === "editor"}
        onDelete={boundDelete}
        saved={sp.saved === "1"}
      />
    </div>
  );
}

function Banner({
  kind,
  children,
}: {
  kind: "info" | "success" | "error";
  children: React.ReactNode;
}) {
  const styles =
    kind === "success"
      ? "bg-green-50 border-green-200 text-green-700"
      : kind === "error"
        ? "bg-red-50 border-red-200 text-red-700"
        : "bg-blue-50 border-blue-200 text-blue-700";
  return (
    <div className={`mb-4 p-3 border text-sm rounded ${styles}`}>{children}</div>
  );
}
