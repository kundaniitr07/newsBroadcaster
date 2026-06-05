"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ImageUploadField } from "./ImageUploadField";
import type { Article, CategoryId, Locale } from "@/lib/types";
import type { ArticleFormState } from "@/lib/articles/actions";
import { CATEGORY_IDS } from "@/lib/types";
import { localePath } from "@/lib/url";
import type { UserRole } from "@/lib/repo/users-repo";

const CATEGORY_LABELS: Record<CategoryId, { hi: string; en: string }> = {
  india: { hi: "भारत", en: "India" },
  world: { hi: "दुनिया", en: "World" },
  sports: { hi: "खेल", en: "Sports" },
  entertainment: { hi: "मनोरंजन", en: "Entertainment" },
  business: { hi: "व्यापार", en: "Business" },
  technology: { hi: "तकनीक", en: "Technology" },
  local: { hi: "स्थानीय", en: "Local" },
};

type Action = (
  prev: ArticleFormState | undefined,
  fd: FormData
) => Promise<ArticleFormState>;

interface SiblingOption {
  articleId: string;
  title: string;
  locale: Locale;
}

interface Props {
  mode: "create" | "edit";
  action: Action;
  defaults?: Partial<Article>;
  siblingOptions: SiblingOption[];
  userRole: UserRole;
  canDelete?: boolean;
  onDelete?: (formData: FormData) => Promise<void>;
  saved?: boolean;
}

export function ArticleForm({
  mode,
  action,
  defaults,
  siblingOptions,
  userRole,
  canDelete,
  onDelete,
  saved,
}: Props) {
  const [state, formAction, pending] = useActionState<
    ArticleFormState | undefined,
    FormData
  >(action, undefined);

  const [locale, setLocale] = useState<Locale>(defaults?.locale ?? "hi");
  const [sourceType, setSourceType] = useState<"original" | "rss" | "scrape">(
    defaults?.source?.type ?? "original"
  );

  const canPublish = userRole === "admin" || userRole === "editor";
  const showPublishedNotice = saved && defaults?.status === "published";

  const oppositeLocaleSiblings = siblingOptions.filter((s) => s.locale !== locale);

  return (
    <form action={formAction} className="space-y-5">
      {(state?.error || showPublishedNotice) && (
        <div
          className={`p-3 rounded text-sm ${
            state?.error
              ? "bg-red-50 border border-red-200 text-red-700"
              : "bg-green-50 border border-green-200 text-green-700"
          }`}
        >
          {state?.error ?? "Saved."}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Language" error={state?.fieldErrors?.locale}>
          <select
            name="locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            className={input}
          >
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="en">English</option>
          </select>
        </Field>

        <Field label="Category" error={state?.fieldErrors?.category}>
          <select
            name="category"
            defaultValue={defaults?.category ?? "india"}
            className={input}
          >
            {CATEGORY_IDS.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c][locale]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Title" error={state?.fieldErrors?.title}>
        <input
          name="title"
          type="text"
          defaultValue={defaults?.title}
          className={`${input} text-lg`}
          required
        />
      </Field>

      <Field
        label="Slug"
        hint="Optional — auto-generated from title if blank"
      >
        <input
          name="slug"
          type="text"
          defaultValue={defaults?.slug}
          className={input}
          placeholder="village-solar-microgrid-bihar"
        />
      </Field>

      <Field label="Summary" error={state?.fieldErrors?.summary} hint="~160 characters">
        <textarea
          name="summary"
          defaultValue={defaults?.summary}
          className={input}
          rows={2}
          required
        />
      </Field>

      <Field label="Body" error={state?.fieldErrors?.body} hint="Plain text. Two newlines between paragraphs.">
        <textarea
          name="body"
          defaultValue={defaults?.body}
          className={`${input} font-serif`}
          rows={12}
          required
        />
      </Field>

      <Field label="Hero image" error={state?.fieldErrors?.heroImage} hint="Paste a URL or upload a file (max 5MB)">
        <ImageUploadField name="heroImage" defaultValue={defaults?.heroImage} required />
      </Field>
      <Field label="Hero image alt text">
        <input
          name="heroImageAlt"
          type="text"
          defaultValue={defaults?.heroImageAlt}
          className={input}
        />
      </Field>

      <Field label="Tags" hint="Comma-separated">
        <input
          name="tags"
          type="text"
          defaultValue={defaults?.tags?.join(", ")}
          className={input}
        />
      </Field>

      <fieldset className="border border-[var(--color-border)] rounded p-4">
        <legend className="px-2 text-sm font-medium">Source</legend>
        <div className="flex flex-wrap gap-4 mb-3">
          {(["original", "rss", "scrape"] as const).map((t) => (
            <label key={t} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="sourceType"
                value={t}
                checked={sourceType === t}
                onChange={() => setSourceType(t)}
              />
              {t === "original"
                ? "Original"
                : t === "rss"
                  ? "RSS aggregation"
                  : "Scrape + rewrite"}
            </label>
          ))}
        </div>
        {sourceType !== "original" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Source URL">
              <input
                name="sourceUrl"
                type="url"
                defaultValue={
                  defaults?.source && defaults.source.type !== "original"
                    ? defaults.source.url
                    : ""
                }
                className={input}
              />
            </Field>
            <Field label="Attribution">
              <input
                name="sourceAttribution"
                type="text"
                defaultValue={
                  defaults?.source && defaults.source.type !== "original"
                    ? defaults.source.attribution
                    : ""
                }
                className={input}
              />
            </Field>
          </div>
        )}
      </fieldset>

      <Field
        label="Linked sibling article"
        hint="Choose the matching article in the other language (for HI↔EN switcher)"
      >
        <select
          name="linkedArticleId"
          defaultValue={defaults?.linkedArticleId ?? ""}
          className={input}
        >
          <option value="">— none —</option>
          {oppositeLocaleSiblings.map((s) => (
            <option key={s.articleId} value={s.articleId}>
              [{s.locale}] {s.title}
            </option>
          ))}
        </select>
      </Field>

      <div className="border-t border-[var(--color-border)] pt-4 flex flex-wrap gap-3 items-center">
        <button
          type="submit"
          name="intent"
          value="draft"
          disabled={pending}
          className={btn}
        >
          Save draft
        </button>
        <button
          type="submit"
          name="intent"
          value="submit"
          disabled={pending}
          className={btn}
        >
          Submit for review
        </button>
        {canPublish && (
          <button
            type="submit"
            name="intent"
            value="publish"
            disabled={pending}
            className={btnPrimary}
          >
            {defaults?.status === "published" ? "Save & keep published" : "Publish"}
          </button>
        )}
        {mode === "edit" && canDelete && onDelete && (
          <form action={onDelete} className="ml-auto">
            <button
              type="submit"
              className="text-sm text-red-700 px-3 py-2 rounded hover:bg-red-50"
            >
              Delete
            </button>
          </form>
        )}
        {mode === "edit" && defaults?.status === "published" && defaults.locale && (
          <Link
            href={localePath(defaults.locale, defaults.category, defaults.slug)}
            target="_blank"
            className="text-sm text-[var(--color-accent)] underline ml-auto"
          >
            View on site →
          </Link>
        )}
      </div>
    </form>
  );
}

const input =
  "w-full px-3 py-2 border border-[var(--color-border)] rounded bg-white focus:outline-none focus:border-[var(--color-accent)]";

const btn =
  "px-4 py-2 rounded border border-[var(--color-border)] bg-white text-sm font-medium hover:bg-[var(--color-surface)] disabled:opacity-60";

const btnPrimary =
  "px-4 py-2 rounded bg-[var(--color-accent)] text-white text-sm font-medium hover:bg-[var(--color-accent-dark)] disabled:opacity-60";

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      {children}
      {hint && !error && (
        <p className="text-xs text-[var(--color-muted)] mt-1">{hint}</p>
      )}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
