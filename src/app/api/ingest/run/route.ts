import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ingestAllEnabled } from "@/lib/ingest/rss";

function getRequiredSecret(): string | null {
  const s = process.env.INGEST_SECRET;
  return s && s.length >= 8 ? s : null;
}

function isAuthorized(req: Request): boolean {
  const required = getRequiredSecret();
  if (!required) return true;
  const provided =
    req.headers.get("x-ingest-secret") ??
    new URL(req.url).searchParams.get("secret");
  return provided === required;
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const run = await ingestAllEnabled("cron");
  revalidatePath("/", "layout");
  return NextResponse.json({ runId: run.runId, results: run.results });
}

export async function GET(req: Request) {
  return POST(req);
}
