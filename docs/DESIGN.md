# newsBroadcaster — Design Document

**Status:** Draft v1
**Date:** 2026-05-29
**Author:** Kundan Kumar
**Scope:** Phase 1

A bilingual (Hindi + English) news portal for small cities, towns, and villages, inspired by the look-and-feel of BBC Hindi. Hosted on AWS with a serverless-first architecture to keep monthly cost in the single digits at launch.

---

## 1. Goals

- Bilingual news portal: Hindi and English, with per-article language variants.
- Hybrid content pipeline: original authoring + RSS aggregation + scrape-and-rewrite.
- Multi-author workflow with role-based permissions and editorial review.
- AWS-native, serverless, low-cost at launch (~$5–15/month target).
- Mobile-first responsive UI.

## 2. Non-Goals (Phase 2)

Deferred to Phase 2:

- Reader accounts, comments, reactions.
- Monetization (ads, subscriptions).
- High-scale optimizations (multi-region, advanced caching).
- Push notifications, mobile apps.
- Full-text search beyond category/date filtering.

## 3. High-Level Architecture

```
                              ┌─────────────────────┐
                              │     CloudFront      │
                              │   (CDN + caching)   │
                              └──────────┬──────────┘
                                         │
                          ┌──────────────┴──────────────┐
                          │                             │
                  ┌───────▼────────┐          ┌─────────▼─────────┐
                  │  S3 (static    │          │   API Gateway     │
                  │  Next.js site) │          │   (HTTP API)      │
                  └────────────────┘          └─────────┬─────────┘
                                                        │
                                              ┌─────────▼─────────┐
                                              │   Lambda fns      │
                                              │ • articles CRUD   │
                                              │ • auth/roles      │
                                              │ • media upload    │
                                              │ • translate       │
                                              └─────────┬─────────┘
                                                        │
                          ┌─────────────────────────────┼────────────────────────────┐
                          │                             │                            │
                  ┌───────▼────────┐          ┌─────────▼─────────┐        ┌─────────▼─────────┐
                  │   DynamoDB     │          │     S3 (media)    │        │  AWS Translate /  │
                  │  • Articles    │          │   • images        │        │   Bedrock LLM     │
                  │  • Users       │          │   • thumbnails    │        │ (translate/rewrite)│
                  │  • Sources     │          └───────────────────┘        └───────────────────┘
                  └────────────────┘

   ┌──────────────────────────────────────────────────────────────────┐
   │                       Ingestion pipeline                         │
   │                                                                  │
   │   EventBridge (cron) ──► Lambda (RSS pull) ──► DynamoDB         │
   │                       └► Lambda (HTML scrape) ─► SQS ─► Lambda  │
   │                                                  (rewrite) ──► DynamoDB
   └──────────────────────────────────────────────────────────────────┘
```

## 4. Components

### 4.1 Frontend (Public Site)

- **Framework:** Next.js (App Router) with TypeScript.
- **Rendering:** ISR (Incremental Static Regeneration) — article pages pre-rendered, revalidated on publish via webhook.
- **Hosting:** S3 + CloudFront. Static export with on-demand revalidation Lambda.
- **Routing:**
  - `/hi/...` — Hindi site (default).
  - `/en/...` — English site.
  - `/{locale}/{category}/{slug}` — article URL.
  - `/{locale}/{category}` — category landing.
- **Typography:** Noto Sans Devanagari for Hindi, Inter or system stack for English.
- **Layout:** BBC-Hindi-inspired — top nav with categories, hero story, category strips with thumbnail + headline + summary, footer.

### 4.2 Admin / CMS (Authoring UI)

- Same Next.js app, routes under `/admin` protected by auth.
- Features:
  - Article editor (rich text, image upload, category, tags, locale, scheduled publish).
  - Translation helper: one-click translate-to-other-locale draft.
  - Review queue: scraped/aggregated drafts awaiting approval.
  - Source manager: add/remove RSS feeds and scrape targets.
  - User management (admin only).

### 4.3 Backend API

- **AWS Lambda** functions behind **API Gateway HTTP API**.
- Functions (one Lambda per concern, kept small):
  - `articles-api` — CRUD, list, filter.
  - `media-api` — pre-signed S3 upload URLs.
  - `auth-api` — login, role checks (uses Cognito).
  - `ingest-rss` — scheduled, polls configured feeds.
  - `ingest-scrape` — scheduled, fetches HTML pages, enqueues to SQS.
  - `rewrite-worker` — SQS-triggered, calls LLM to translate/rewrite.
  - `revalidate-hook` — invalidates CloudFront paths on publish.

### 4.4 Authentication & Authorization

- **AWS Cognito User Pool** for admin/contributor accounts (free tier: 50k MAUs).
- **Roles** (stored as Cognito groups):
  - `admin` — full access, user management, source config.
  - `editor` — approve/publish any article, edit any.
  - `author` — create + edit own drafts; cannot publish without editor approval.
  - `reviewer` — approve scraped/aggregated content only.
- API Gateway uses Cognito authorizer; Lambdas check group membership.

## 5. Data Model (DynamoDB)

Single-table design is overkill for Phase 1. Use multi-table for clarity.

### 5.1 `Articles` table

| Attribute | Type | Notes |
|---|---|---|
| `articleId` (PK) | String | UUID |
| `locale` (SK) | String | `hi` or `en` |
| `slug` | String | URL slug, unique per locale |
| `title` | String | |
| `summary` | String | ~160 chars for cards |
| `body` | String | Markdown or HTML |
| `category` | String | `india`, `world`, `sports`, etc. |
| `tags` | List<String> | |
| `heroImage` | String | S3 key |
| `authorId` | String | Cognito sub |
| `status` | String | `draft`, `pending_review`, `published`, `archived` |
| `source` | Map | `{type: original|rss|scrape, url?, attribution?}` |
| `linkedArticleId` | String | Cross-language sibling article |
| `publishedAt` | String (ISO) | |
| `createdAt`, `updatedAt` | String (ISO) | |

**GSIs:**
- `GSI1` — `category` + `publishedAt` (category landing pages).
- `GSI2` — `status` + `updatedAt` (review queue).
- `GSI3` — `locale` + `publishedAt` (homepage feeds).

### 5.2 `Sources` table

Configured ingestion sources.

| Attribute | Type | Notes |
|---|---|---|
| `sourceId` (PK) | String | |
| `type` | String | `rss` or `scrape` |
| `url` | String | feed or page URL |
| `locale` | String | source's language |
| `category` | String | default category to assign |
| `enabled` | Boolean | |
| `lastFetchedAt` | String | |

### 5.3 `IngestionLog` table

Audit trail of fetch attempts; TTL 30 days.

## 6. Content Pipelines

### 6.1 Original authoring

Author → Admin UI → `articles-api` (POST) → DynamoDB `status=draft`.
Editor reviews → marks `status=published` → publish hook fires → CloudFront paths invalidated.

### 6.2 RSS aggregation

`EventBridge` cron (every 30 min) → `ingest-rss` Lambda → for each enabled RSS source: parse feed, dedupe by source URL, insert `status=pending_review` with `source.type=rss`, store only headline + summary + link.
Reviewer approves → publishes (the published article links back to the original; no full reproduction).

### 6.3 Scrape-and-rewrite

`EventBridge` cron (every 1–2 hr) → `ingest-scrape` Lambda → fetch target pages (cheerio for static, headless playwright via Lambda layer for JS-heavy sites) → extract title/body → push job to **SQS** → `rewrite-worker` consumes job → calls LLM (Bedrock Claude Haiku or external API) to rewrite + translate to target locale → stores `status=pending_review` with `source.type=scrape` and original URL retained for editorial reference.

**Why SQS in the middle:** decouples slow LLM calls from the scrape Lambda's timeout; lets us throttle LLM spend.

### 6.4 Cross-language linking

When an article is published in one locale, the editor can click "Create translation" → spawns a draft in the other locale with auto-translated body (AWS Translate for speed, or LLM for higher quality). Both articles share `linkedArticleId` so the UI can offer a language switcher.

## 7. Frontend Behavior

- **Homepage** per locale: hero (latest top-category article) + 5–6 category strips.
- **Category page:** paginated list, 20 per page.
- **Article page:** hero image, title, byline, date, body, attribution (for aggregated/scraped), related articles, language switcher if linked.
- **ISR revalidation:** 5-min default; on-demand revalidation triggered by publish.

## 8. AWS Infrastructure Inventory

| Service | Purpose | Phase 1 cost driver |
|---|---|---|
| S3 | Static site + media | Storage GB |
| CloudFront | CDN | Egress GB |
| Lambda | API + ingestion | Invocations + GB-sec |
| API Gateway (HTTP) | Public API | Requests |
| DynamoDB (on-demand) | Articles, sources, users | RCUs/WCUs per request |
| Cognito | Auth | MAUs (free <50k) |
| EventBridge | Cron triggers | Free for scheduled rules |
| SQS | Rewrite job queue | Requests (free tier 1M/mo) |
| AWS Translate | Bulk translation | Per character |
| Bedrock (Claude Haiku) | Rewriting | Per token |
| CloudWatch | Logs + metrics | Log GB |
| Route 53 | DNS | Hosted zone |
| ACM | TLS cert | Free |

**Deployment:** AWS CDK (TypeScript) or SST — single `cdk deploy` brings up the stack.

## 9. Cost Estimate (Phase 1, low traffic)

Assuming ~10k page views/day, ~50 articles/day ingested, ~20 LLM rewrites/day:

| Item | Est. monthly cost |
|---|---|
| S3 + CloudFront | $2–4 |
| Lambda + API Gateway | $0–2 (mostly free tier) |
| DynamoDB on-demand | $1–3 |
| Cognito | $0 (free tier) |
| AWS Translate (~500k chars) | $7 |
| Bedrock Haiku (~600 rewrites) | $2–5 |
| Route 53 + misc | $1 |
| **Total** | **$13–22 / month** |

Cost grows mostly with **LLM usage** and **CloudFront egress**. If LLM cost becomes the dominant line item, switch from rewrite-every-article to rewrite-on-publish only (i.e., reviewer rewrites only the articles they intend to publish).

## 10. Legal & Editorial Considerations

- **RSS aggregation:** publish only headline + summary + link back. Do not republish full bodies.
- **Scrape-and-rewrite:** substantial rewriting + attribution + canonical link reduces (but does not eliminate) copyright risk. Maintain a takedown contact and an editorial policy doc.
- **robots.txt + ToS:** respect source `robots.txt`; maintain a per-source allowlist that the source manager UI enforces.
- **Attribution UI:** every aggregated/scraped article must show "Source: {site}" with link, regardless of rewrite depth.
- **Editorial accountability:** every published article has a named editor; review queue is the gate.

## 11. Security

- All admin routes behind Cognito; API Gateway authorizer rejects unauthenticated traffic.
- Pre-signed S3 URLs for media upload (short TTL, size-limited).
- DynamoDB item-level authorization in Lambda (e.g., authors can only edit their own drafts).
- WAF rule (managed rules, ~$5/mo) — optional Phase 1.5.
- Secrets (LLM API keys, etc.) in AWS Secrets Manager.

## 12. Observability

- CloudWatch Logs for all Lambdas, retention 14 days.
- CloudWatch metric alarms: Lambda errors, DynamoDB throttles, ingestion failure rate.
- Simple admin dashboard page: counts by status, last ingestion run time, source health.

## 13. Implementation Phases

### Milestone 1 — Skeleton (week 1–2)
- CDK stack: S3, CloudFront, DynamoDB, Cognito, API Gateway, Lambdas (stubs).
- Next.js scaffolding, two-locale routing, dummy article rendering.
- Auth flow working.

### Milestone 2 — Authoring (week 3–4)
- Article CRUD API + admin editor.
- Image upload via pre-signed URLs.
- Publish flow + CloudFront invalidation.
- Hindi/English variant creation.

### Milestone 3 — RSS aggregation (week 5)
- Source manager UI.
- `ingest-rss` Lambda + EventBridge schedule.
- Review queue UI + reviewer role.

### Milestone 4 — Scrape + rewrite (week 6–7)
- `ingest-scrape` Lambda (cheerio first; playwright only if needed).
- SQS + `rewrite-worker` with Bedrock/Translate.
- Cross-language linking flow.

### Milestone 5 — Polish + launch (week 8)
- Visual design pass against BBC Hindi reference.
- SEO (sitemap, OG tags, JSON-LD NewsArticle schema).
- Backups, monitoring, runbook.

## 14. Open Questions

1. **Domain name** — to register?
2. **LLM choice for rewrites** — Bedrock Claude Haiku (in-AWS, simpler IAM) vs Anthropic API directly (cheaper, same model)?
3. **Initial RSS source list** — which 5–10 feeds to start with?
4. **Editorial team size at launch** — affects how strict the review workflow needs to be.
5. **Categories** — final list at launch (suggest: India, World, Sports, Entertainment, Business, Technology, Local).

---

*Phase 2 items (reader accounts, comments, monetization, scale optimizations) will be addressed in a separate design once Phase 1 is in production.*
