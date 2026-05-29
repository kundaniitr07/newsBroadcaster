import "server-only";
import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "./file-store";
import type { CategoryId, IngestionRun, Locale, SourceFeed } from "../types";

const SOURCES_FILE = "sources.json";
const RUNS_FILE = "ingestion-runs.json";

function defaultSources(): SourceFeed[] {
  const now = new Date().toISOString();
  const mk = (
    name: string,
    url: string,
    locale: Locale,
    category: CategoryId,
    enabled = true
  ): SourceFeed => ({
    sourceId: randomUUID(),
    type: "rss",
    name,
    url,
    locale,
    category,
    enabled,
    createdAt: now,
  });
  return [
    mk("BBC World", "https://feeds.bbci.co.uk/news/world/rss.xml", "en", "world"),
    mk("BBC Technology", "https://feeds.bbci.co.uk/news/technology/rss.xml", "en", "technology"),
    mk(
      "BBC Hindi - मुख्य समाचार",
      "https://feeds.bbci.co.uk/hindi/rss.xml",
      "hi",
      "india"
    ),
  ];
}

async function ensureSeeded(): Promise<SourceFeed[]> {
  const existing = await readJson<SourceFeed[] | null>(SOURCES_FILE, null);
  if (existing !== null) return existing;
  const seeded = defaultSources();
  await writeJson(SOURCES_FILE, seeded);
  return seeded;
}

export async function listSources(): Promise<SourceFeed[]> {
  return ensureSeeded();
}

export async function listEnabledSources(): Promise<SourceFeed[]> {
  const all = await ensureSeeded();
  return all.filter((s) => s.enabled);
}

export async function findSource(sourceId: string): Promise<SourceFeed | null> {
  const all = await ensureSeeded();
  return all.find((s) => s.sourceId === sourceId) ?? null;
}

export async function createSource(
  data: Omit<SourceFeed, "sourceId" | "createdAt">
): Promise<SourceFeed> {
  const all = await ensureSeeded();
  const source: SourceFeed = {
    ...data,
    sourceId: randomUUID(),
    createdAt: new Date().toISOString(),
  };
  all.push(source);
  await writeJson(SOURCES_FILE, all);
  return source;
}

export async function updateSource(
  sourceId: string,
  patch: Partial<SourceFeed>
): Promise<SourceFeed | null> {
  const all = await ensureSeeded();
  const idx = all.findIndex((s) => s.sourceId === sourceId);
  if (idx === -1) return null;
  const merged = { ...all[idx], ...patch, sourceId: all[idx].sourceId };
  all[idx] = merged;
  await writeJson(SOURCES_FILE, all);
  return merged;
}

export async function deleteSource(sourceId: string): Promise<boolean> {
  const all = await ensureSeeded();
  const next = all.filter((s) => s.sourceId !== sourceId);
  if (next.length === all.length) return false;
  await writeJson(SOURCES_FILE, next);
  return true;
}

const MAX_RUNS = 50;

export async function listIngestionRuns(): Promise<IngestionRun[]> {
  return readJson<IngestionRun[]>(RUNS_FILE, []);
}

export async function recordIngestionRun(run: IngestionRun): Promise<void> {
  const existing = await listIngestionRuns();
  existing.unshift(run);
  await writeJson(RUNS_FILE, existing.slice(0, MAX_RUNS));
}
