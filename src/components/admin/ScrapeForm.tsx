"use client";

import { useActionState } from "react";
import { scrapeUrlAction, type ScrapeFormState } from "@/lib/articles/ai-actions";
import { CATEGORY_IDS } from "@/lib/types";

export function ScrapeForm() {
  const [state, formAction, pending] = useActionState<
    ScrapeFormState | undefined,
    FormData
  >(scrapeUrlAction, undefined);

  return (
    <form action={formAction} className="bg-white border border-[var(--color-border)] rounded p-4 space-y-3">
      {state?.error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
          {state.error}
        </p>
      )}
      <div>
        <label className="block text-sm font-medium mb-1">Source URL</label>
        <input
          name="url"
          type="url"
          required
          placeholder="https://example.com/article"
          className={input}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">Language</label>
          <select name="locale" defaultValue="auto" className={input}>
            <option value="auto">Auto-detect</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="en">English</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Category</label>
          <select name="category" defaultValue="india" className={input}>
            {CATEGORY_IDS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="px-4 py-2 bg-[var(--color-accent)] text-white rounded text-sm font-medium hover:bg-[var(--color-accent-dark)] disabled:opacity-60"
      >
        {pending ? "Scraping…" : "Scrape & create draft"}
      </button>
    </form>
  );
}

const input =
  "w-full px-3 py-2 border border-[var(--color-border)] rounded bg-white focus:outline-none focus:border-[var(--color-accent)]";
