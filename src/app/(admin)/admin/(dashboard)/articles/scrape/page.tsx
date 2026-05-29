import { redirect } from "next/navigation";
import { ScrapeForm } from "@/components/admin/ScrapeForm";
import { isAIConfigured } from "@/lib/ai/client";
import { getSessionUser } from "@/lib/auth/session";

export default async function ScrapePage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role === "reviewer") redirect("/admin");

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-2">Scrape an article</h1>
      <p className="text-sm text-[var(--color-muted)] mb-5">
        Paste a public article URL. The scraper extracts the title, body, and lead image, then
        creates a <strong>draft</strong> article you can rewrite with AI and review before publishing.
      </p>

      {!isAIConfigured() && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded">
          ⚠ <strong>ANTHROPIC_API_KEY</strong> is not set. Scraping will work but the
          &quot;Rewrite with AI&quot; / &quot;Translate&quot; buttons will be disabled until
          you add it to <code>.env.local</code>.
        </div>
      )}

      <ScrapeForm />

      <div className="mt-6 p-3 text-xs text-[var(--color-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded">
        <strong>Editorial &amp; legal:</strong> the scraped content will be saved verbatim as a draft.
        Use the <strong>Rewrite with AI</strong> button on the edit page to paraphrase it
        substantially before publishing, and confirm source attribution is correct.
      </div>
    </div>
  );
}
