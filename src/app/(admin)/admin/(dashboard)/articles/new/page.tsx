import { redirect } from "next/navigation";
import { ArticleForm } from "@/components/admin/ArticleForm";
import { createArticleAction } from "@/lib/articles/actions";
import { canCreateArticle } from "@/lib/auth/roles";
import { listAllForAdmin } from "@/lib/repo/articles-repo";
import { getSessionUser } from "@/lib/auth/session";

export default async function NewArticlePage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!canCreateArticle(user.role)) redirect("/admin");

  const all = await listAllForAdmin({ status: "published" });
  const siblings = all.map((a) => ({
    articleId: a.articleId,
    title: a.title,
    locale: a.locale,
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">New article</h1>
      <ArticleForm
        mode="create"
        action={createArticleAction}
        siblingOptions={siblings}
        userRole={user.role}
      />
    </div>
  );
}
