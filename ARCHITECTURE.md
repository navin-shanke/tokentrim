# Architecture — TokenTrim by Meterline

## 1. System Overview & Data Flow

```mermaid
flowchart LR
  User["Browser (4-Panel UI)"] -->|"1. Plain-English Prompt"| IntakeAPI["POST /api/intake"]
  IntakeAPI -->|"Atomic Quota RPC (Fail-Closed in Prod)"| Supabase[(Supabase Postgres)]
  IntakeAPI -->|"10s Timeout + JSON Schema"| Gemini["Gemini 3.5 Flash-Lite"]
  Gemini -->|"JSON"| IntakeAPI
  IntakeAPI -->|"Validated fields or manual fallback"| User
  User -->|"2. Review & Confirm"| Engine["Deterministic Cost Engine (src/lib/cost-engine.ts)"]
  User -->|"GET /api/market, no workload"| Catalog["Public price list or dated fallback"]
  User -->|"3. Save & Share"| ReportsAPI["POST /api/reports"]
  ReportsAPI -->|"Recompute Report + Insert Row"| Supabase
  ReportsAPI -->|"Trusted Origin Link"| Resend["Resend Email API"]
  Public["Public Viewer / Slack / X"] -->|"GET /report/[id] (PII Stripped)"| ReportPage["SSR Report + 1200x630 OG PNG"]
  ReportPage -->|"Read by ID"| Supabase
```

---

## 2. Core Components & Stack Choices
- **Framework:** **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4** deployed on Vercel. Single-repo full-stack deployment keeps `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` strictly on the server while supporting native `next/og` image generation (`src/app/report/[id]/opengraph-image.tsx`).
- **Deterministic Cost Engine (`src/lib/cost-engine.ts` + `src/lib/pricing.ts`):** Pure TypeScript functions covering 8 provider families and 30 price options. Executes sequentially:
  `Model Switch (quality-enforced) -> Prompt Caching (net of alreadyCachedPct) -> 24h Batching (net of alreadyBatchedPct) -> Context/Ops Routing (user split) -> Optional Meterline (-20% separated)`.
  The quality threshold applies to the primary model. Ranking uses the final price including any routing. Price windows for the same model share capability ratings and occupy one comparison row. New manual and AI jobs start with zero routing unless specified. Only selected built-in examples assume 40%. Only separable, non-batch steps are candidates for routing. Compare final and current bills to identify both increases and savings.
- **AI Workload Intake (`src/app/api/intake/route.ts` + `src/lib/intake.ts`):** Calls `gemini-3.5-flash-lite` with `1,500`-char input cap, `10s` `AbortController` timeout, array-wrap unwrapping, and strict Zod validation against `MODELS`. Client aborts stale/cancelled requests via sequence IDs + `AbortController`.
- **Persistence, RLS & Quota (`src/lib/reports.ts` + `supabase/migrations/001_security_rls_and_rate_limits.sql`):**
  - Native `fetch` to Supabase PostgREST (`tokentrim_reports`) and atomic Postgres RPC (`check_and_increment_quota`) with `SECURITY DEFINER`, `SET search_path = public, pg_temp`, and execution restricted strictly to `service_role`.
  - Production **fails closed** if Supabase report storage or quota tracking is unavailable (no silent in-memory bypass).
  - Trusted URL construction via `getTrustedAppOrigin()` (never trusts spoofable `Origin` headers).
  - Public `/report/[id]` strips `email`, `companyName`, `role`, `spendBand`, and anonymizes user-entered `line.label` values to `Workload #N (Model)`.

---

## 3. Cost and latency

Cost arithmetic makes no model calls. The intake route allows 1,500 characters per description and 2,048 output tokens, with the minimal thinking enabled. A missing key returns before any quota is consumed. The two sequential quota calls each have a 3.5-second timeout. The Gemini request adds up to 10 seconds. A failed check or invalid model response offers manual entry.

Quota keys enforce 10 requests per IP per hour independently for intake and saving. An IP rejection stops before the global reservation. Up to 500 parses per UTC day reserve one cent each against a $5 daily planning limit. Failed provider calls still consume a reservation. Exhaustion returns 429. Production quota failures return 503. This limits request counts. It does not measure the provider invoice. Validate the worst possible cost per call against current [provider pricing](https://ai.google.dev/gemini-api/docs/pricing) and configure the provider account separately. If the bound exceeds one cent, reduce the cap before enabling traffic.

The application rejects JSON bodies above 16 KiB for intake and 64 KiB for reports, even without a declared length. It caps the combined user and system prompts at 11,000 UTF-8 bytes. For a conservative planning example, allow 12,000 input tokens including overhead and 2,048 output tokens. At assumed per-million rates of $0.30 and $2.50 that costs $0.00872. Verify the token bound, availability and both rates with the provider before relying on that assumption. A truncated AI answer triggers manual review.

Each save intent has a client UUID. The server hashes that UUID with the validated payload to derive a report ID. A duplicate primary key plus an existing row returns the original link and skips a repeat email. Requests with new keys can create new rows. A failure after insertion can leave an unsent email. Use a durable outbox if guaranteed delivery is required.

Each saved report includes the workload, contact details and opt-ins in a private row. A successful write produces a share URL even if sending email fails. Public views reveal volumes, model choices and price estimates. Use a verified sender and check actual receipt. Treat the public URL as a bearer link.

## 4. Scaling to 10,000 reports a day

The default quota can serve at most 5% of that volume through AI if each user parses once. Keep the rest on manual entry or prefilled examples until a larger budget is approved. Queue mail with idempotent retries. Track failed deliveries independently of saved links. Cache public previews, measure read latency, and run a retention job for expired quota buckets.

Local sample payloads ranged from roughly 3 KB for one line to 16 KB for six. At 10,000 reports per day that implies about 30–160 MB of raw JSON per day before indexes and backups. Monitor actual database size and establish a retention policy for private contact data before increasing volume.

## 5. Catalog integrity and public market discovery

The app and the save route use the same checked-in rate snapshot, with dates stored on new reports. Server-side recomputation prevents a client from choosing a fabricated price. The market endpoint makes one fixed GET and sends no client inputs or keys. It coalesces simultaneous reads per process, caches successful results for one hour and retries a failure after five minutes. During an outage it labels recent results as stale for up to 24 hours, then serves the bundled snapshot. The browser applies the job volumes and filters context locally. Only an exact supported model ID can inherit a task rating. Marketplace rankings use undiscounted token prices. They do not change the headline, the public link or the email. For a catalog refresh verify each new rate, model grade, context and retirement date, update the source documentation and run the full matrix.

## Input accounting and repeat visits

Optional single-response usage checks run in the browser. Paste the usage object only. The parser reads numeric counters, rejects incompatible formats and copies only the two token averages when explicitly chosen. The raw snippet is excluded from draft storage and report submissions. OpenAI detail fields are subsets. Claude reads and creations are separate from regular input. Gemini thoughts are additional output when separate from candidate tokens. Use one provider schema at a time and verify invoice coverage. See [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning), [Anthropic caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) and [Google usage metadata](https://ai.google.dev/api/generate-content#UsageMetadata).

The workload description and structured draft are stored locally in this browser. A tab-scoped receipt binds the retry identifier and public path to the current job set. Contact fields are not stored in the draft or receipt. Closing the tab can discard the receipt. Editing or creating another link starts a new save intent. A receipt restores a link and cannot confirm continued availability or email delivery.

The conservative comparison re-ranks the same permitted models without new cache hits, new batch eligibility or routing. It keeps measured reads on the current model and existing batch coverage where supported. The scenario is informational and does not alter the saved estimate. The task ratings represent human judgment. Coverage, response latency, correctness and privacy need a representative evaluation before migration.

---

## 6. Modular UI Architecture (`refactor/modular-architecture`)
- **Orchestrator (`src/app/page.tsx`, ~433 lines):** Coordinates state hooks, history/hash synchronization, and panel rendering with zero inline cost arithmetic or duplicated formatting helpers.
- **Custom Hooks (`src/hooks/`):**
  - `useWorkload.ts`: Plain-English description, workload lines (including `Other / Custom` closest-category mapping and `exactInputTokens`/`exactOutputTokens` clearing on manual edits), validation, `localStorage` draft persistence (`tokentrim.state.v3`), and `/api/intake` parsing with `AbortController` cancellation/timeouts.
  - `useNavigation.ts`: Hash/history navigation (`panel1`–`panel4`), `popstate` guard, and accessible focus/scroll helpers (`revealElement`).
  - `useDemo.ts`: Guided 4-step demo timers, snapshot/restore isolation (`demoSnapshotRef`), and walkthrough modal state.
  - `useReport.ts`: Confirmation state, deterministic report & lever/donut memoization, `sessionStorage` receipt recovery (`tokentrim.receipt.v4`), and `/api/reports` idempotent submission.
- **Components (`src/components/` & `src/components/panels/`):** `Header.tsx`, `ProgressStepper.tsx`, `DemoOverlay.tsx`, `DescribePanel.tsx`, `ReviewPanel.tsx` (with `UsageImport` billing-month/batch/cache validation, `UsageCheck` overwrite guard + Undo, `EstimateByUsers` pre-launch cost-per-user forecasting, and `Protect sensitive workloads` safeguards), `ResultsPanel.tsx`, and `SharePanel.tsx` (hiding private `customTaskLabel` from prints and public reports while surfacing `Protected workload` indicators).
- **Automated Verification:** 83 Vitest tests across 12 files, 19,440-scenario pricing reconciliation grid, and 12 Playwright + PGlite runtime checks.
- **Shared Utilities (`src/lib/formatting.ts`, `src/lib/workload.ts`):** Consolidated `formatUsd`, `formatCompact`, and `formatEffect` (reused across `page.tsx`, `/report/[id]/page.tsx`, and `/report/[id]/opengraph-image.tsx`), plus presets, `sanitizeLine`, and UI constants.

## Boundary between an estimate and evidence

The price engine evaluates the eligible catalog deterministically. The market feed is a discovery list. An unreviewed listing has no assigned quality evidence and cannot silently change a confirmed result. A chosen tier is a filter, not a measured success rate.

The same invalid cache relationship blocks a parsed draft and a manual one. At least one percent of non-batch work stays on the primary path. Duplicate detection ignores differences in plan assumptions for an otherwise identical job. The optional capacity estimate rounds at portfolio level and allocates the cents to lines. Signed increases survive public rendering.

`usage-import.ts` parses a bounded local CSV preview. Only applied counts enter the draft. `plan-checks.ts` computes the invoice discrepancy in cents, the sensitivity of a copy of the plan to new discounts and the observed cost per accepted answer. Zero acceptances cannot imply a zero price. Private inputs are separate from save payloads. A prior omitted comparison scope means the default all-host scope when restoring a valid draft. Conflicts still require review.
