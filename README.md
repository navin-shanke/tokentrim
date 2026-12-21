# TokenTrim by Meterline

TokenTrim estimates LLM costs for developers and engineering leads choosing between models. Describe one or more jobs or enter volumes manually, review the assumptions, then compare prices, quality tiers and the estimated bill. Anyone with a saved link can see models, volumes and estimated costs. Contact details and custom labels stay private.

- **Live Production App:** [https://tokentrim-opal.vercel.app/](https://tokentrim-opal.vercel.app/)
- [Watch the captioned product demo](https://tokentrim-opal.vercel.app/tokentrim-demo.mp4) · [MP4 in this repository](./public/tokentrim-demo.mp4). The recording uses the built-in support and tagging example on a local production build. It stops before submitting contact details. The live **See Demo** button runs a separate guided example.
- **Quick Docs:** [Architecture](./ARCHITECTURE.md) · [Build Log](./BUILD_LOG.md) · [Tests](./TESTS.md) · [Pricing Sources](./PRICING_SOURCES.md) · [Retrospective](./RETRO.md) · [Customer Conversations](./CUSTOMER_CONVERSATIONS.md) · [GTM](./GTM.md) · [Unit Economics](./UNIT_ECONOMICS.md) · [Metrics](./METRICS.md)

---

## Screenshots

| 1. Plain-English Intake (Panel 1) | 2. AI Review & Edit (Panel 2) | 3. Report & Donut Breakdown (Panel 3) |
|---|---|---|
| ![Panel 1 Intake](docs/screenshots/panel1-intake.png) | ![Panel 2 Review](docs/screenshots/panel2-review.png) | ![Panel 3 Results](docs/screenshots/panel3-results.png) |

---

## Quick Start

```bash
git clone https://github.com/navin-shanke/tokentrim.git
cd tokentrim
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Manual entry and examples work without keys. Select **Get Started** for the prefilled example. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` before deployment.

### Environment Variables (`.env.local`)
| Variable | Purpose | Required in Prod |
|---|---|---|
| `GEMINI_API_KEY` | Server-side `gemini-3.5-flash-lite` intake parsing (`POST /api/intake`) | Yes (graceful manual fallback if unset) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for `tokentrim_reports` & quota RPC | Yes (fails closed in prod) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for Postgres writes & `check_and_increment_quota` | Yes (fails closed in prod) |
| `RESEND_API_KEY` | Transactional report email delivery (`POST /api/reports`) | Required for transactional email |
| `RESEND_FROM_EMAIL` | Verified sender address on your Resend domain | Required for delivery to external recipients |
| `NEXT_PUBLIC_APP_URL` | Trusted canonical origin for emailed report URLs | Recommended |

### Deployment & Database Setup
1. **Supabase:** Run [`supabase/migrations/001_security_rls_and_rate_limits.sql`](./supabase/migrations/001_security_rls_and_rate_limits.sql) in the Supabase SQL Editor. Run it again on an existing installation to add the callback flag. On a fresh database, it creates `tokentrim_reports`, enables Row Level Security, creates `tokentrim_rate_limits`, and installs `check_and_increment_quota` restricted to `service_role`.
2. **Vercel:** Connect the GitHub repository, set the environment variables above in Vercel Project Settings, and deploy (`npm run build`). Set the canonical app URL to the public HTTPS origin. Confirm one real intake, one opt-in report, its email and its public preview.

---

The dated catalog covers 30 price options across eight provider families. Three entries are for existing bills only. The ranking screens eligible plans by task, token limits, host and quality. Select a scope in Review. The optional market view fetches public OpenRouter prices without sending workload data. A cached snapshot keeps discovery available on upstream failure. These separate estimates do not rewrite shared reports. See PRICING_SOURCES.md for dated prices, host differences and assumptions.

Callback requests are stored in `review_requested` for manual follow-up. The price-drop signup stores interest in `alert_only`. Automated scheduling and recurring price comparisons are outside this build. Each quota check has a timeout. If the global AI allowance runs out, use the manual form. Configure separate provider-side quota controls and verify current model prices before enabling paid access.

## Decisions
1. **Deterministic cost engine.** Gemini extracts structured JSON only (`src/lib/intake.ts`), while `src/lib/cost-engine.ts` computes all dollar savings deterministically in TypeScript using catalog rates that need periodic review.
2. **Sequential calculation.** Start from the existing cache and batch rates. Apply the model switch, additional cache hits and new batch coverage in order. Only the chosen share of easy, non-batch work can move to a helper. Compare final estimates across distinct models. A required quality upgrade can increase the bill.
3. **Separate Meterline discount.** Headline savings show independent public-provider savings first, with the optional `-20%` Meterline gateway discount isolated separately.
4. **Production storage and quotas.** `NODE_ENV === "production"` refuses silent in-memory fallbacks for both report storage (`503`) and AI quota checks (500 daily reservations), preventing cross-instance bypasses.
5. **Server requests and public reports.** Native `fetch` to Supabase PostgREST and Resend keeps serverless bundles tiny; `/report/[id]` and `opengraph-image.tsx` strip emails, company names, and custom workload labels.

*(See [`DECISIONS.md`](./DECISIONS.md) and [`ARCHITECTURE.md`](./ARCHITECTURE.md) for full details.)*

---

## Project Documentation
- **Engineering:** [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`BUILD_LOG.md`](./BUILD_LOG.md) · [`DECISIONS.md`](./DECISIONS.md) · [`TESTS.md`](./TESTS.md) · [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) · [`MODEL_TIERS.md`](./MODEL_TIERS.md) · [`PROMPTS.md`](./PROMPTS.md) · [`RETRO.md`](./RETRO.md)
- **Entrepreneurial:** [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) · [`GTM.md`](./GTM.md) · [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) · [`LANDING_COPY.md`](./LANDING_COPY.md) · [`METRICS.md`](./METRICS.md)

## Check a real job

On Review, select OpenAI, Anthropic or Google and expand **Check tokens from one API response**. Paste just the usage object of one representative text call. Do not paste credentials, prompts or the full response. For example, try this OpenAI usage object.

```json
{"input_tokens":2200,"input_tokens_details":{"cached_tokens":1200},"output_tokens":350,"output_tokens_details":{"reasoning_tokens":180}}
```

The correct totals are 2,200 input and 350 output. The optional helper only updates the averages after you choose to apply them. Check the monthly volume and actual discount percentages yourself. On Results, expand **Test the assumptions** and select **No new discounts or routing** to compare a more conservative scenario. Print all jobs from Share without providing an email. A new public link requires email and exposes per-job volumes, costs and models.

Cross-check independent price data against [PRICING_SOURCES.md](./PRICING_SOURCES.md). Provider billing terms and your actual contract take precedence. Regional uplifts, explicit cache write premiums, storage, per-call tools and non-text inputs are outside these estimates.

## Compare your numbers before switching

On Review, import one month of text usage for one exact OpenAI or Anthropic model, use **Estimate by users (pre-launch forecast)** to project monthly volume and cost per active user, or enable **Protect sensitive workloads** to keep the current model/provider and disable smart routing and new caching assumptions while preserving existing discounts. The form lists the CSV headers. Files stay in the browser and are limited to 512 KiB and 5,000 rows. Check the billing period and model, preview the weighted averages and apply the counts. Applied volumes become part of the audit and can appear on a shared report. Existing batch and cache percentages still need review.

All core calculations and customer-driven safeguards are covered by **99 automated Vitest tests across 15 files** (`TESTS.md`), a **19,440-case** pricing matrix, and **12 Playwright + PGlite runtime checks**. Mixed long-context pricing tiers and mixed cache/batch distributions in a single CSV are rejected with clear guidance to import separate workloads, while measured cache coverage up to **100%** is preserved accurately.

On Results, compare the matching pre-tax API subtotal with the baseline. Try fewer new cache hits, less eligible batch work or less routing. These scenarios recompute the proposal without changing the confirmed report. For a quality check, run the same tasks on both models yourself, grade the answers consistently and enter the actual costs and accepted counts. A cheaper accepted answer can still come with a lower pass rate. The worksheet does not send prompts or buy model calls. Its entries stay out of the report. English and Hindi instructions are available for each stage.

Use a different job name for genuine independent workloads that happen to have identical usage. To compare the same job under new assumptions use the checks instead of adding its bill twice.

### Choosing a first model

On the home page, select **Starting a new project? Find my model**. Set a task, quality floor, monthly users, calls per user, typical input and output tokens, and optionally a monthly USD budget. The finder estimates standard text costs for up to three eligible catalog choices. It requires no current model, makes no AI requests, and leaves your audit unchanged. Closing it clears the estimate. Validate accuracy and latency on your own examples before choosing a model.
