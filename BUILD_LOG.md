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
**Learned:** Developer conversations (a paying-user interview with Flowery on OpenRouter Discord, plus initial feedback from Hélio Arceno on AWS Builder) showed that agentic workloads hit ~165:1 input+cache-to-output ratios and users already have partial cache hits or split context/ops vs. critical reasoning.
**Stuck on:** Confirming Hélio's monthly spend/role details and completing qualifying paying-user interviews (posted Reddit hook + followed up with community builders).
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

## Day 5 — 2026-12-19
**Hours worked:** 3
**Shipped today:** Redesigned and ported the 4-panel editorial UI (`Fraunces` + `IBM Plex Sans` + `JetBrains Mono`, 4 custom engraved mountain/grid-paper backgrounds, 3-sheet paperclip report card, Donut lever breakdown, mobile responsiveness, `history.pushState` Back-navigation, and guided `▶ See Demo` walkthrough with centered summary modal) into `src/app/page.tsx`. Wired live `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and `GEMINI_API_KEY` on Vercel (`https://tokentrim-opal.vercel.app/`), separated independent savings from the optional Meterline `-20%` discount, enforced quality floors in routing, added trusted origin + public label anonymization, and authored `CUSTOMER_CONVERSATIONS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, and `METRICS.md`.
**Learned:** Silent in-memory fallbacks mask serverless persistence bugs, and mobile users require explicit scroll targets during guided demos plus `history.pushState` so Back gestures navigate inside the app rather than exiting to the browser home screen.
**Stuck on:** Still needed `ARCHITECTURE.md`, `RETRO.md`, complete `README.md`, `npm run build` in GitHub Actions CI, fail-closed production AI quota, RPC permission tightening, and quality-floor warnings on under-tiered current models.
**Tomorrow:** Complete all remaining Day 6 engineering/security fixes, write `ARCHITECTURE.md`, `RETRO.md`, and `README.md` with 3 screenshots, verify mobile Lighthouse and 20 automated tests, and prepare final submission.

## Day 6 — 2026-12-20
**Hours worked:** 4
**Shipped today:** *(Finalized 2026-12-21.)* Added explicit `qualityWarning` + eligible model recommendations when a user's current model falls below the selected quality floor, replaced the ineffective routing check with an explicit 40% Context/Ops Split lever (`cost-engine.ts`), made production AI quota tracking fail closed (`503`) when Supabase is unavailable (`intake.ts`, `intake/route.ts`), tightened `check_and_increment_quota` RPC permissions (`SET search_path`, argument validation, `REVOKE ALL FROM PUBLIC/anon/authenticated`, `GRANT EXECUTE TO service_role`) in `001_security_rls_and_rate_limits.sql`, added `npm run build` to `.github/workflows/ci.yml`, updated hero/landing copy and unit-economics metrics, and authored `ARCHITECTURE.md`, `RETRO.md`, and `README.md` with 3 screenshots (`docs/screenshots/`). Completed the modular architecture refactoring (`src/hooks/*`, `src/components/panels/*`, `src/components/Header.tsx`, `ProgressStepper.tsx`, `DemoOverlay.tsx`, `src/lib/formatting.ts`, `src/lib/workload.ts`), fixed CSV billing-month/batch/zero-cache/exact-token rounding, `UsageCheck` `total_tokens` validation + Undo invalidation, and `Other / Custom` workload mapping with private label stripping. On 2026-12-21, added LinkedIn customer & founder evidence (`CUSTOMER_CONVERSATIONS.md`), implemented **Sensitive Workload Mode** (`Protect sensitive workloads`) and **Estimate by Users** pre-launch forecasting (`src/components/EstimateByUsers.tsx`), and shipped dynamic panel code-splitting + `bg-paper.webp` mobile performance optimization, reaching **83 passing Vitest tests across 12 files**, **19,440/19,440 pricing grid scenarios**, and **12/12 Playwright/PGlite runtime checks** on desktop (`1440px`) and mobile (`390px`).
**Learned:** Testing the cost engine across thousands of permutations, running end-to-end CSV/JSON browser sequences, and code-splitting secondary panels on mobile catches subtle state bugs and keeps mobile TBT near 10–20 ms without cutting features.
**Stuck on:** None on engineering (technical implementation frozen after production verification); external Resend recipient delivery remains limited to the account owner without a verified custom domain.
**Tomorrow:** Submitted by 21 Dec 2026, 11:59 PM IST.

**21 December follow-up to Day 6.** After a live demo raised a question about task-specific recommendations, I used AI assistance to add a separate model finder for new projects. It reuses the catalog and standard quoting logic. Browser testing caught an incorrect exclusion of models that offer off-peak discounts. The finder now includes their regular rates and has four regression tests.
