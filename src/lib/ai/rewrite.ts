import "server-only";
import { getClient, MODEL } from "./client";
import type { Locale } from "../types";

export interface RewriteInput {
  title: string;
  summary: string;
  body: string;
  sourceLocale: Locale;
  targetLocale: Locale;
  mode: "rewrite" | "translate";
  sourceUrl?: string;
}

export interface RewriteOutput {
  title: string;
  summary: string;
  body: string;
  tags: string[];
  usage: { inputTokens: number; outputTokens: number };
}

const SYSTEM_PROMPT = `You are an experienced news editor for Gram Samachar, a regional Indian news portal covering small cities, towns, and villages.

Your job is to rewrite or translate news content for publication. Two modes:

1. REWRITE — paraphrase the input substantially in the same language. Preserve every factual claim, date, place, name, and number. Change phrasing, sentence structure, and word order significantly. Avoid copying any sentence verbatim. Use a neutral, direct, factual register.

2. TRANSLATE — render the input naturally in the target language. Adapt idioms; do not translate word-for-word. Keep proper nouns in their conventional form. Numbers, dates, and facts must remain accurate.

Editorial rules in both modes:
- Title: short, factual, no clickbait. No emoji, no all-caps. 6–14 words.
- Summary: a single sentence, 25–35 words, capturing the news hook.
- Body: 4–8 paragraphs separated by blank lines. Plain text only (no Markdown, no HTML). Lead with the news, then context, then quotes/details.
- Tags: 3–5 short keywords in the target language.
- If the input contains promotional, paywall, or navigational text ("Subscribe", "Sign up", "Read more"), drop it.

Hindi style: use everyday Devanagari, simple vocabulary. Avoid heavy Sanskritized terms.
English style: simple Indian English. Active voice. Short sentences.

Return ONLY the tool call. Do not add any free-text response.`;

const TOOL = {
  name: "save_article",
  description: "Save the rewritten or translated article fields.",
  input_schema: {
    type: "object" as const,
    properties: {
      title: { type: "string" },
      summary: { type: "string" },
      body: { type: "string" },
      tags: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: ["title", "summary", "body", "tags"],
  },
};

function buildUserMessage(input: RewriteInput): string {
  const modeInstr =
    input.mode === "translate"
      ? `Mode: TRANSLATE\nSource language: ${input.sourceLocale}\nTarget language: ${input.targetLocale}`
      : `Mode: REWRITE\nLanguage: ${input.targetLocale}`;

  const sourceLine = input.sourceUrl ? `\nSource URL (for context, do not include in body): ${input.sourceUrl}` : "";

  return `${modeInstr}${sourceLine}

--- INPUT ARTICLE ---
TITLE:
${input.title}

SUMMARY:
${input.summary}

BODY:
${input.body}
--- END INPUT ---

Apply the editorial rules and return the result via the save_article tool.`;
}

export async function rewriteOrTranslate(input: RewriteInput): Promise<RewriteOutput> {
  const client = getClient();

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [TOOL],
    tool_choice: { type: "tool", name: "save_article" },
    messages: [{ role: "user", content: buildUserMessage(input) }],
  });

  const toolUse = response.content.find((c) => c.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("LLM did not return tool_use response");
  }

  const data = toolUse.input as {
    title?: unknown;
    summary?: unknown;
    body?: unknown;
    tags?: unknown;
  };

  return {
    title: String(data.title ?? "").trim(),
    summary: String(data.summary ?? "").trim(),
    body: String(data.body ?? "").trim(),
    tags: Array.isArray(data.tags)
      ? data.tags.map((t) => String(t)).filter(Boolean)
      : [],
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    },
  };
}
