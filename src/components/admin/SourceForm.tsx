"use client";

import { useActionState } from "react";
import {
  createSourceAction,
  type SourceFormState,
} from "@/lib/ingest/actions";
import { CATEGORY_IDS } from "@/lib/types";

export function SourceForm() {
  const [state, formAction, pending] = useActionState<
    SourceFormState | undefined,
    FormData
  >(createSourceAction, undefined);

  return (
    <form action={formAction} className="bg-white border border-[var(--color-border)] rounded p-4 space-y-3">
      <h2 className="font-semibold">Add RSS source</h2>
      {state?.error && (
        <p className="text-sm text-red-600">{state.error}</p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium mb-1">Name</label>
          <input
            name="name"
            type="text"
            required
            placeholder="BBC India"
            className={input}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Language</label>
          <select name="locale" defaultValue="hi" className={input}>
            <option value="hi">हिन्दी</option>
            <option value="en">English</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Category</label>
          <select name="category" defaultValue="india" className={input}>
            {CATEGORY_IDS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Feed URL</label>
        <input
          name="url"
          type="url"
          required
          placeholder="https://feeds.bbci.co.uk/news/rss.xml"
          className={input}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="px-4 py-2 bg-[var(--color-accent)] text-white rounded text-sm font-medium hover:bg-[var(--color-accent-dark)] disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add source"}
      </button>
    </form>
  );
}

const input =
  "w-full px-3 py-2 border border-[var(--color-border)] rounded bg-white focus:outline-none focus:border-[var(--color-accent)] text-sm";
