# Build Log

## Day 1 — 2026-12-15
**Hours worked:** 2
**Shipped today:** Initialized `E:\tokentrim` Next.js + TypeScript + Tailwind scaffold, installed `zod` and `vitest`, configured GitHub Actions CI (`.github/workflows/ci.yml`), wrote governance docs and `6-DAY-PLAN.md`, researched anti-generic dev-tool UIs (PostHog / Stripe Press / Swiss grid), pivoted from generic slate/teal cards to a Hybrid Warm-Paper Swiss Engineering Ledger UI skeleton with one-click archetype chips and a live Token Anatomy bar, and drafted interview outreach templates.
**Learned:** Clarified the assignment rubric (25% entrepreneurial thinking, 5+ commit days, 3 real customer interviews, deterministic cost math) and modern dev-calculator UX patterns (progressive disclosure, explicit plain-English vs manual mode toggle).
**Stuck on:** Need to complete Day 2 pricing verification for 6+ providers and schedule 3 real customer conversations.
**Tomorrow:** Research and lock `PRICING_SOURCES.md` + `MODEL_TIERS.md`, build the deterministic cost engine with 8+ unit tests, and reach out/interview developers who pay for LLM APIs.

## Day 2 — 2026-12-16
**Hours worked:** 2
**Shipped today:** Verified official pricing and quality tiers for 6 providers / 18 models (`PRICING_SOURCES.md`, `MODEL_TIERS.md`), built the deterministic cost engine (`src/lib/pricing.ts`, `src/lib/cost-engine.ts`) with zero double-counting, wired it live into `src/app/page.tsx`, and wrote 8 new Vitest tests (`src/lib/cost-engine.test.ts`, `TESTS.md` — 9 total passing).
**Learned:** Real developer interviews (Flowery on OpenRouter Discord, Hélio Arceno on AWS Builder) showed that agentic workloads hit ~165:1 input+cache-to-output ratios and users already have partial cache hits or split context/ops vs. critical reasoning.
**Stuck on:** Waiting on a 3rd complete customer interview (posted Reddit hook + followed up with Zubair).
**Tomorrow:** Build `/api/intake` (Gemini/Groq free tier + Zod validation + IP rate limit + <=$5/day cap + manual fallback) and `PROMPTS.md`, plus >=2 LLM validation tests.

## Day 3 — 2026-12-17
**Hours worked:** 2
**Shipped today:** Built Zod-validated Plain-English intake (`src/lib/intake.ts`, `src/app/api/intake/route.ts`) using Gemini (`gemini-3.5-flash-lite`) with 1,500-char limit, 10 req/hr per-IP rate limit, 500 req/day cap (<$0.25/day, well under $5/day), 10s timeout, and manual-form fallback. Wired Review-before-Calculate UI with `INFERRED` badges in `src/app/page.tsx`, wrote `PROMPTS.md`, and added 3 LLM validation/quota tests (`12` total passing).
**Learned:** Separating `pendingReview` state from calculation makes AI-extracted numbers transparent and prevents silent estimation errors.
**Stuck on:** Need to create `.env.local` with a real `GEMINI_API_KEY` for live manual testing and connect Supabase + Resend on Day 4.
**Tomorrow:** Build the dedicated Results breakdown (top-3 model table, lever chart, honest <$50/mo vs >=$1,000/mo CTA), Supabase lead capture, Resend email, `/report/[id]` + dynamic OG image, and deploy to Vercel.

## Day 4 — 2026-12-18
**Hours worked:** 2
**Shipped today:** Built the full Results experience (sequential lever contribution chart, per-line Top 3 Model Options table, honest <$50/mo vs >=$1,000/mo CTAs), lead capture + PII-stripped shareable `/report/[id]` (`src/lib/reports.ts`, `src/app/api/reports/route.ts`, `src/app/report/[id]/page.tsx`), dynamic Open Graph PNG card (`src/app/report/[id]/opengraph-image.tsx`), Supabase SQL schema (`references/supabase-schema.sql`), and Resend REST integration. Added 2 report/PII/rate-limit tests (`15` total passing).
**Learned:** Recomputing `CostReport` deterministically on the server during `POST /api/reports` prevents tampered client totals from ever appearing on public share URLs.
**Stuck on:** Waiting to add `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` tomorrow before deploying to Vercel (in-memory store handles local/demo cleanly in the meantime).
**Tomorrow:** Connect Supabase + Resend keys, deploy live to Vercel, apply final interview-driven copy/UX polish, and write all 5 entrepreneurial docs (`CUSTOMER_CONVERSATIONS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`).
