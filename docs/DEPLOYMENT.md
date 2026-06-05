# AWS Deployment Guide — Gram Prahari

**Status:** Draft v1
**Date:** 2026-05-29
**Targets:** the current local file-based Next.js app → a low-cost serverless AWS deployment.

This doc is the actionable companion to [DESIGN.md](./DESIGN.md). It covers the resources to create, the code changes to make, the data migration, the deployment steps, and the operations runbook.

---

## 1. Overview

What changes when we go to AWS:

| Concern | Local (today) | AWS (after this guide) |
|---|---|---|
| App hosting | Next.js dev server | OpenNext or SST on Lambda + CloudFront |
| Article store | `data/articles.json` | DynamoDB `nb-articles` table |
| User store | `data/users.json` | DynamoDB `nb-users` table |
| Source / run logs | `data/sources.json`, `data/ingestion-runs.json` | DynamoDB `nb-sources`, `nb-runs` |
| Image uploads | `public/uploads/` | S3 bucket `nb-media-{acct}` + CloudFront |
| Auth | HMAC cookie, dev fallback secret | HMAC cookie, secret in Secrets Manager |
| LLM | Anthropic API key in `.env.local` | Same key in Secrets Manager (or migrate to Bedrock) |
| Cron ingest | manual `POST /api/ingest/run` | EventBridge schedule → Lambda |
| DNS | localhost:3000 | Route 53 + ACM cert + CloudFront |

What does **not** change:
- Next.js app code structure (routes, components, server actions).
- Roles + auth flow.
- Article data model.
- Editorial rules / prompts.
- Most server-side functions — only the repo layer swaps.

---

## 2. Target Architecture

```
                      ┌────────────────────────────────────┐
                      │              CloudFront            │
                      │   /, /en/*, /admin/*, /api/*       │
                      └────────────────┬───────────────────┘
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            │                                                     │
   ┌────────▼─────────┐                              ┌────────────▼────────────┐
   │  Lambda@Edge or  │                              │   S3 (static assets)    │
   │  Lambda (Next.js │                              │   + S3 (media uploads)  │
   │  server actions, │                              └─────────────────────────┘
   │  /api routes)    │
   └────────┬─────────┘
            │
   ┌────────┴─────────────────────────────────────────────────────┐
   │                                                              │
┌──▼─────────┐  ┌────────────┐  ┌──────────────┐  ┌──────────────▼────┐
│ DynamoDB   │  │ DynamoDB   │  │ DynamoDB     │  │  Secrets Manager   │
│ nb-articles│  │ nb-users   │  │ nb-sources   │  │  - SESSION_SECRET  │
│            │  │            │  │ nb-runs      │  │  - INGEST_SECRET   │
└────────────┘  └────────────┘  └──────────────┘  │  - ANTHROPIC_API_KEY│
                                                  └────────────────────┘

   ┌──────────────────────────────────────────────────────────────┐
   │                      Ingestion subsystem                     │
   │                                                              │
   │   EventBridge (rate(30m)) ──► Lambda nb-ingest-rss          │
   │                                  │                          │
   │                                  ▼                          │
   │                          (writes to nb-articles)            │
   │                                                              │
   │   API Gateway POST /api/ingest/run (HMAC auth)              │
   │                                  ▼                          │
   │                          same Lambda code                   │
   └──────────────────────────────────────────────────────────────┘
```

The recommended deployment framework is **SST v3** or **OpenNext + CDK**. Both produce: one Lambda for the Next.js server, S3 + CloudFront for static, and CDK constructs for the rest. SST has less boilerplate; OpenNext gives you raw CDK control.

This guide assumes **SST v3**. If you prefer plain CDK, the resource list and code changes are identical — just the deployment commands differ.

---

## 3. Resource Inventory

### 3.1 DynamoDB tables (on-demand pricing)

| Table | Partition key | Sort key | GSIs | Purpose |
|---|---|---|---|---|
| `nb-articles` | `articleId` (S) | — | `GSI1` (`locale` + `publishedAt`), `GSI2` (`status` + `updatedAt`), `GSI3` (`category` + `publishedAt`) | All articles |
| `nb-users` | `userId` (S) | — | `byUsername` (`username` unique) | Admin/contributor accounts |
| `nb-sources` | `sourceId` (S) | — | — | RSS source config |
| `nb-runs` | `runId` (S) | — | `byStartedAt` (`pk` `"runs"` + `startedAt`) | Ingestion run log; TTL 30 days |

Use on-demand mode for all four — at Phase 1 volume this is cents/month and saves you capacity planning.

### 3.2 S3 buckets

| Bucket | Purpose | Public? |
|---|---|---|
| `nb-media-{acct}` | User-uploaded hero images (admin), scraped/RSS-supplied images cached for performance | No (CloudFront OAI) |
| `nb-static-{acct}` | Next.js static assets — populated automatically by OpenNext/SST | No (CloudFront OAI) |

Block public access on both. Serve through CloudFront only.

### 3.3 Lambda functions

| Function | Trigger | Concurrency | Notes |
|---|---|---|---|
| `nb-web` | API Gateway / CloudFront | 100 reserved | The Next.js app — handles all server actions, route handlers, page rendering. |
| `nb-ingest-rss` | EventBridge `rate(30 minutes)` | 1 | Loops over enabled sources, writes new articles as `pending_review`. |
| `nb-image-resize` (optional) | S3 ObjectCreated | 5 | On upload, generate 320/768/1200-wide WebP variants. Skip if you want to start simple. |

The `nb-web` Lambda can also handle `POST /api/ingest/run` (it's just a route in the Next.js app). The dedicated `nb-ingest-rss` Lambda runs the same library code — it imports `ingestAllEnabled` from `src/lib/ingest/rss.ts` so we don't fork the logic.

### 3.4 Auxiliary services

| Service | Purpose |
|---|---|
| CloudFront | CDN, single distribution fronting Lambda + S3 |
| API Gateway HTTP API | Public ingress (some setups front Lambda directly; OpenNext uses CloudFront Functions) |
| EventBridge | Cron rule for RSS ingestion |
| Secrets Manager | `SESSION_SECRET`, `INGEST_SECRET`, `ANTHROPIC_API_KEY` |
| CloudWatch Logs | All Lambda logs, 14-day retention |
| CloudWatch Alarms | Lambda errors, DynamoDB throttles, ingestion failures |
| Route 53 | DNS for `gramprahari.example` |
| ACM (us-east-1) | TLS cert for CloudFront |
| WAF (optional, Phase 1.5) | Rate limiting + managed bot rules |

---

## 4. Code Changes Required

The goal is to keep `src/app/` and `src/components/` **untouched**. Only the repo layer and a few helpers change.

### 4.1 New files

```
src/lib/aws/
├── ddb.ts              # DynamoDB client + helpers
├── s3.ts               # S3 client + pre-signed URL helpers
└── secrets.ts          # Secrets Manager loader (cached in module scope)

src/lib/repo/
├── articles-repo.ts    # rewritten to use DDB
├── users-repo.ts       # rewritten to use DDB
├── sources-repo.ts     # rewritten to use DDB
└── file-store.ts       # deleted (or kept behind a `USE_LOCAL_FILES` flag)

lambdas/
└── ingest-rss/
    └── handler.ts      # thin wrapper: imports ingestAllEnabled and exports `handler`

infra/                  # SST config
├── sst.config.ts
└── stacks/
    ├── DataStack.ts    # DDB tables, S3 bucket, Secrets
    ├── WebStack.ts     # OpenNext Next.js site
    └── IngestStack.ts  # EventBridge + ingest Lambda
```

### 4.2 Repo layer swap pattern

Each repo file exports the same public API as today (`listAll`, `create`, `update`, `findById`, etc.). Implementation switches to DynamoDB. Example:

```ts
// src/lib/repo/articles-repo.ts (new)
import { ddb } from "../aws/ddb";
import { GetCommand, PutCommand, UpdateCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

const TABLE = process.env.ARTICLES_TABLE!;

export async function findById(articleId: string): Promise<Article | null> {
  const res = await ddb.send(new GetCommand({ TableName: TABLE, Key: { articleId } }));
  return (res.Item as Article) ?? null;
}

export async function listByCategory(locale: Locale, category: CategoryId, limit = 20) {
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    IndexName: "GSI3",
    KeyConditionExpression: "category = :c AND publishedAt < :now",
    FilterExpression: "#st = :pub AND #lc = :loc",
    ExpressionAttributeNames: { "#st": "status", "#lc": "locale" },
    ExpressionAttributeValues: {
      ":c": category,
      ":now": new Date().toISOString(),
      ":pub": "published",
      ":loc": locale,
    },
    ScanIndexForward: false,
    Limit: limit,
  }));
  return (res.Items ?? []) as Article[];
}
// ... etc
```

The same shape applies to `users-repo.ts` and `sources-repo.ts`. Caller code in `src/app/...` and `src/lib/articles.ts` does **not** change.

### 4.3 Media uploads → S3

Replace the local upload route at `src/app/api/upload/route.ts` with a pre-signed URL pattern:

1. Client requests `POST /api/upload/sign` with the filename and MIME type.
2. Server checks auth, returns a pre-signed PUT URL valid for 5 minutes.
3. Client uploads directly to S3 (bypasses Lambda body-size limits, cheaper).
4. Client uses the returned object URL (`https://media.gramprahari.example/...`) as `heroImage`.

`ImageUploadField.tsx` changes minimally — same `<input type="file">` flow, but the POST target changes and the response includes a `signedUrl` for the actual upload.

### 4.4 Secrets

```ts
// src/lib/aws/secrets.ts
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

const sm = new SecretsManagerClient({});
const cache = new Map<string, string>();

export async function getSecret(name: string): Promise<string> {
  if (cache.has(name)) return cache.get(name)!;
  const res = await sm.send(new GetSecretValueCommand({ SecretId: name }));
  const val = res.SecretString ?? "";
  cache.set(name, val);
  return val;
}
```

Use it in `src/lib/auth/session.ts` to load `SESSION_SECRET`, in `src/lib/ai/client.ts` to load `ANTHROPIC_API_KEY`, etc. The cache is per-warm-Lambda instance, so subsequent invocations are free.

### 4.5 The ingestion Lambda

```ts
// lambdas/ingest-rss/handler.ts
import { ingestAllEnabled } from "../../src/lib/ingest/rss";

export const handler = async () => {
  const run = await ingestAllEnabled("cron");
  return { runId: run.runId, inserted: run.results.reduce((s, r) => s + r.inserted, 0) };
};
```

EventBridge fires this on a schedule. Same code path as the `POST /api/ingest/run` route, so no logic duplication.

---

## 5. Data Migration

A one-shot script copies local JSON files into DynamoDB after the stack is deployed.

```ts
// scripts/migrate-to-ddb.ts
import { readFileSync } from "node:fs";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, BatchWriteCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));

async function batchPut(table: string, items: unknown[]) {
  for (let i = 0; i < items.length; i += 25) {
    const batch = items.slice(i, i + 25);
    await ddb.send(new BatchWriteCommand({
      RequestItems: { [table]: batch.map((Item) => ({ PutRequest: { Item } })) },
    }));
  }
}

async function main() {
  const articles = JSON.parse(readFileSync("data/articles.json", "utf8"));
  const users = JSON.parse(readFileSync("data/users.json", "utf8"));
  const sources = JSON.parse(readFileSync("data/sources.json", "utf8"));
  await batchPut(process.env.ARTICLES_TABLE!, articles);
  await batchPut(process.env.USERS_TABLE!, users);
  await batchPut(process.env.SOURCES_TABLE!, sources);
  console.log(`Migrated ${articles.length} articles, ${users.length} users, ${sources.length} sources.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
```

Run after first deploy:
```bash
ARTICLES_TABLE=nb-articles USERS_TABLE=nb-users SOURCES_TABLE=nb-sources \
  npx tsx scripts/migrate-to-ddb.ts
```

For media: copy `public/uploads/**` to the media bucket with `aws s3 sync`. Update any article `heroImage` field that starts with `/uploads/` to the CloudFront URL.

---

## 6. Environment Variables

`SESSION_SECRET`, `INGEST_SECRET`, and `ANTHROPIC_API_KEY` live in **Secrets Manager**. The Lambda imports them at cold-start via the helper in §4.4.

The Lambda's `process.env` carries the **non-secret** values:

```
ARTICLES_TABLE=nb-articles
USERS_TABLE=nb-users
SOURCES_TABLE=nb-sources
RUNS_TABLE=nb-runs
MEDIA_BUCKET=nb-media-{acct}
MEDIA_CDN_URL=https://media.gramprahari.example
SESSION_SECRET_NAME=nb/session-secret
INGEST_SECRET_NAME=nb/ingest-secret
ANTHROPIC_API_KEY_NAME=nb/anthropic-key
AWS_REGION=ap-south-1
```

Pick `ap-south-1` (Mumbai) for an India-focused site — single-digit-millisecond latency to readers.

---

## 7. Deployment Steps

### Prereqs
- AWS account with an admin IAM user (or assume-role profile).
- AWS CLI v2 configured (`aws configure`).
- Domain registered (either via Route 53 or imported nameservers).
- Node 22 LTS installed.
- `npm install -g sst` (or use `npx` per-command).

### Step 1 — Bootstrap the account (one-time)
```bash
cd /Users/kundankumar/newsBroadcaster
npx sst bootstrap
```

### Step 2 — Configure domain
- Request an ACM cert for `gramprahari.example` and `*.gramprahari.example` in `us-east-1` (CloudFront requires us-east-1 certs).
- Create the Route 53 hosted zone if not done already.

### Step 3 — Deploy the data stack first
```bash
npx sst deploy --stage prod DataStack
```
Creates the four DynamoDB tables and the media bucket. Note the table names from the output.

### Step 4 — Seed secrets
```bash
aws secretsmanager create-secret --name nb/session-secret \
  --secret-string "$(openssl rand -hex 32)"
aws secretsmanager create-secret --name nb/ingest-secret \
  --secret-string "$(openssl rand -hex 16)"
aws secretsmanager create-secret --name nb/anthropic-key \
  --secret-string "sk-ant-..."
```

### Step 5 — Migrate data
Run `scripts/migrate-to-ddb.ts` (§5).

### Step 6 — Deploy the web stack
```bash
npx sst deploy --stage prod
```
Provisions the OpenNext Lambda, CloudFront, and the ingest stack. First deploy takes 10-15 minutes (CloudFront propagation).

### Step 7 — DNS cutover
Point `gramprahari.example` to the CloudFront distribution (CNAME / Route 53 alias).

### Step 8 — Smoke test
- `curl -I https://gramprahari.example/` → 200 (Hindi homepage)
- `curl -I https://gramprahari.example/en` → 200 (English homepage)
- `curl -I https://gramprahari.example/hi` → 301 → `/`
- Log in to `/admin/login`, create a draft, publish, verify on `/`.
- Trigger `POST /api/ingest/run` with the HMAC header and confirm new pending-review items.

### Step 9 — Enable the schedule
EventBridge rule is created disabled by default in our stack. Enable it after smoke test:
```bash
aws events enable-rule --name nb-ingest-cron
```

---

## 8. Operations

### 8.1 Logs
- All `nb-web` invocations: CloudWatch log group `/aws/lambda/nb-web`.
- Ingestion runs: `/aws/lambda/nb-ingest-rss`.
- 14-day retention by default (cheap). Bump to 30 days if useful.

### 8.2 Alarms (set up in WebStack)
- `nb-web` errors > 5 in 5 minutes → SNS topic → email.
- `nb-ingest-rss` invocations failed > 2 in 1 hour → SNS topic → email.
- DynamoDB throttles on any table > 0 in 1 minute → SNS topic → email.
- CloudFront 5xx error rate > 1% over 5 minutes → SNS topic → email.

Wire one SNS topic with one email subscription to start; split later when noise grows.

### 8.3 Backups
- DynamoDB **point-in-time recovery** on for all tables (~$0.20/GB/month, negligible at our size).
- Media bucket **versioning** on; lifecycle rule to expire non-current versions after 30 days.

### 8.4 Rollback
- `npx sst remove --stage prod` tears down everything in the stack. Data in DynamoDB survives (table `RemovalPolicy: RETAIN`) — recreate stack and tables are intact.
- For code-only rollback: `git revert` + redeploy. Lambdas are versioned; CloudFront keeps the previous origin behavior during the brief deploy window.

### 8.5 Monitoring dashboard
A CDK construct (`infra/stacks/MonitoringStack.ts`) creates a CloudWatch dashboard with:
- Web Lambda invocations / errors / p95 latency.
- DynamoDB read/write usage per table.
- CloudFront cache hit rate.
- Ingestion run success count per day.

---

## 9. Cost Estimate

Phase 1 traffic (~10k page views/day, ~50 articles ingested/day, ~20 LLM rewrites/day, ~1 GB media):

| Item | Monthly est. |
|---|---|
| Route 53 hosted zone + queries | $0.50 + $0.10 |
| ACM cert (us-east-1, public) | Free |
| CloudFront (egress + requests) | $2 – $4 |
| Lambda (Web + ingest, ~250k invocations) | $0 – $1 (free tier covers most) |
| API Gateway HTTP API (if used) | $0 – $1 |
| DynamoDB on-demand (4 tables, ~100k RCU + WCU) | $1 – $3 |
| S3 storage (1 GB) + requests | $0.10 |
| Secrets Manager (3 secrets) | $1.20 |
| CloudWatch Logs (retention 14d) | $0.50 |
| AWS Translate (~500k chars, optional) | $7 |
| Anthropic API (Claude Haiku, ~600 rewrites) | $2 – $5 |
| **Subtotal** | **$15 – $24 / month** |

Biggest cost drivers will be LLM usage and CloudFront egress. Both scale linearly with use.

If you want a tighter budget, swap LLM rewrites to a "rewrite on publish" model — only paraphrase the articles a reviewer chooses to publish, not every scraped/aggregated draft.

---

## 10. Local Dev → Prod Parity

Keep the file-based store working locally. The `repo` layer reads `process.env.USE_LOCAL_STORE` and branches:

```ts
// src/lib/repo/articles-repo.ts
const useLocal = process.env.USE_LOCAL_STORE === "1";
export const findById = useLocal ? findByIdLocal : findByIdDynamo;
// ... same for every export
```

In dev (`.env.local`): `USE_LOCAL_STORE=1` — uses the JSON files we already have.
In prod: variable is unset → DynamoDB.

This means contributors can keep developing offline without an AWS account.

For the **media bucket**, the same pattern: `USE_LOCAL_UPLOADS=1` saves to `public/uploads/`; otherwise pre-signed S3 URLs.

---

## 11. Security Checklist

- [ ] All admin routes behind session check (already wired in `src/lib/auth/session.ts`).
- [ ] Secrets in Secrets Manager, **never** committed to git.
- [ ] DynamoDB IAM: web Lambda gets least-privilege (`GetItem`, `PutItem`, `Query`, `UpdateItem` on the four tables only — no `*`).
- [ ] Ingest Lambda: write to `nb-articles`, read/write `nb-sources` and `nb-runs`. No access to `nb-users`.
- [ ] S3 buckets block public access; serve via CloudFront origin access identity.
- [ ] Media upload: server-side check of file type and size (already done in `/api/upload`); enforce again via S3 bucket policy + presigned URL conditions.
- [ ] Rotate `SESSION_SECRET` every 90 days (rolls out by invalidating all sessions — acceptable for a small editorial team).
- [ ] `INGEST_SECRET` rotated whenever a contributor leaves; EventBridge target updates automatically since it reads the secret at invoke time.
- [ ] CloudFront response headers: `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, basic CSP. Added via response headers policy.
- [ ] WAF managed rules (`AWSManagedRulesCommonRuleSet`) — optional Phase 1.5, ~$5/month.

---

## 12. Future Hardening (Phase 1.5+)

- **CDN caching for articles** — set `s-maxage=300, stale-while-revalidate=86400` on published article responses to reduce Lambda invocations.
- **Image resize pipeline** — Lambda on S3 PutObject generates 320/768/1200 WebP variants; serve via responsive `srcset`.
- **Search** — Algolia free tier (10k records / 10k searches/month), indexed on publish.
- **Bedrock instead of Anthropic API** — moves LLM traffic inside AWS, simpler IAM, same model. Cost is similar.
- **Comments / reader accounts (Phase 2)** — add Cognito user pool + DynamoDB comments table.
- **Analytics** — Plausible or Umami (self-hosted on a tiny EC2 / Fargate task), avoid Google Analytics for GDPR/lite-DPDP comfort.
- **Multi-region** — only when sustained traffic justifies it; add us-east-1 read replicas of DynamoDB.

---

## 13. Decision Log (still open)

These questions from `DESIGN.md` need answers before we deploy:

1. **Domain name** — what do we register?
2. **AWS region** — `ap-south-1` (Mumbai) preferred; `ap-southeast-1` (Singapore) acceptable.
3. **LLM provider on AWS** — stay with Anthropic API (cheap, simple) or move to Bedrock (in-AWS IAM, slightly costlier)?
4. **Initial RSS source list** — keep the 3 seed BBC feeds + add what?
5. **AWS Translate vs Claude for translation** — Translate is per-character, Claude is per-token; for our volume Claude is cheaper and gives editorial-quality output. Recommend Claude unless we hit per-article quality issues.
6. **Editorial team headcount** — affects whether the review queue gate stays mandatory.

---

## 14. Sanity Checks Before You Run `sst deploy`

- `npm run build` succeeds locally.
- `npx tsc --noEmit` clean (or known-acceptable noise documented).
- All seed data in `data/` is what you intend to migrate.
- `.env.local` is **not** referenced by any production code path (only `.env.production` or Secrets Manager).
- Repo committed and pushed.

When all five tick, run §7 step-by-step.
