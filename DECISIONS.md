# DECISIONS.md — Technical Decisions & Iteration Log

## Iteration 0 — Project Scaffold (2026-12-15)
1. **App Name: TokenTrim**
   - *Choice:* Named the app `TokenTrim` (by Meterline) in `E:\tokentrim`.
   - *Why:* Short, memorable, Product Hunt-friendly, communicates cost reduction immediately.
2. **Stack: Next.js 16 (App Router) + TypeScript + Tailwind + Vitest + Zod**
   - *Choice:* Full-stack Next.js on Vercel instead of separate frontend + Express backend.
   - *Why:* Single deployment, built-in serverless API routes (keeps LLM/DB/email keys off client), native `opengraph-image.tsx` support for dynamic OG cards, fast path to Lighthouse >= 85/90/90.
3. **Intake LLM Provider: Gemini / Groq Free Tier**
   - *Choice:* Use Gemini or Groq free tier for `/api/intake` with strict Zod validation + IP rate limit + daily cap.
   - *Why:* Keeps developer cost at $0 while demonstrating real server-side LLM integration, schema validation, and abuse protection.
4. **Testing: Vitest**
   - *Choice:* Vitest over Jest.
   - *Why:* Native TypeScript ESM support with zero Babel/config boilerplate.
5. **UI/UX Direction: Hybrid Warm-Paper Swiss Engineering Ledger (Option D)**
   - *Choice:* Pivoted from generic `slate-50`/`teal-700` SaaS cards to a warm-paper (`#FDFDF8`), `1px`-hairline (`#D1D3CB`), `IBM Plex Sans` + `JetBrains Mono` engineering ledger with an industrial burnt-orange (`#C2410C`) CTA, one-click workload archetype chips, and a live Token Anatomy visualizer.
   - *Why:* Differentiates TokenTrim from generic AI-generated Tailwind submissions, signals real engineering craft (PostHog / Stripe Press / Swiss grid), maintains WCAG AA+ contrast for Lighthouse Accessibility >= 90, and produces screenshot-worthy receipt cards. See `references/design-alternatives.md`.


## Iteration 1 — Deterministic Cost Engine (2026-12-16)
6. **Sequential Lever Order (Zero Double-Counting)**
   - *Choice:* `Downgrade -> Prompt Caching (on downgraded model, net of alreadyCachedPct) -> 24h Batch (on post-cache spend) -> Smart Routing (40% of non-batch spend) -> Meterline (-20% off remaining)`.
   - *Why:* Prevents claiming caching savings on a replaced flagship model or overlapping batch + routing discounts on the same requests.
7. **Customer-Driven Engine Enhancements (Flowery & Hélio Arceno)**
   - *Choice:* Added `alreadyCachedPct` input, a `165:1` agentic subagent archetype, and explicit 40% context/ops routing rationale.
   - *Why:* Grounded directly in real-world usage shared by Interview #1 and #2.

## Iteration 2 — Plain-English AI Intake & Guardrails (2026-12-17)
8. **Gemini 3.5 Flash-Lite + Strict Enum Zod Validation**
   - *Choice:* Server-side `/api/intake` using `gemini-3.5-flash-lite` with `responseMimeType: "application/json"` and `IntakeResponseSchema` validating against exact `MODELS` IDs.
   - *Why:* Zero client secret exposure, predictable JSON structure, and automatic fallback to Manual Ledger when `GEMINI_API_KEY` is absent or quota/timeout hits.
9. **Mandatory Review-Before-Calculate State (`pendingReview`)**
   - *Choice:* Extracted lines render with `INFERRED` badges and pause cost calculation until the user clicks `Confirm & Calculate Savings`.
   - *Why:* Satisfies assignment requirement and prevents users from trusting unverified AI token guesses.

## Iteration 3 — Results, Lead Capture & Shareable OG Reports (2026-12-18)
10. **Zero-Dependency Supabase & Resend REST Integration with Safe Fallback**
    - *Choice:* Use native `fetch` against Supabase PostgREST and Resend APIs when env vars are set, with an in-memory fallback store for local/CI verification.
    - *Why:* Keeps bundle size minimal (no heavy SDKs), avoids build/runtime crashes when keys aren't configured yet, and preserves PII-stripped `/report/[id]` + dynamic `next/og` images.
11. **Server-Side Deterministic Recomputation on Save**
    - *Choice:* `POST /api/reports` accepts `lines` + lead metadata and recomputes `CostReport` on the server rather than trusting client-submitted totals.
    - *Why:* Prevents spoofed savings figures on public `/report/[id]` and Open Graph cards.

## Day 6 follow-up on pricing and saves

The earlier fixed 40% split can overstate savings on jobs that must stay entirely on the primary model. New manual and AI jobs now assume zero unless the user specifies a split. Selected examples use 40%. The baseline accounts for existing cache and batch usage. Applying each lever to the previous balance makes signed contributions reconcile to cents. Rank complete plans and group alternate windows for the same model. A callback is a separate opt-in. Save retries use a stable per-intent key so duplicate requests can return a link without repeating email.

A public model listing can establish price and context while leaving a task grade unknown. Keep that market comparison separate from reviewed recommendations. This makes new releases visible without trusting unreviewed traffic or repricing signed-off reports. The trade-off is that pricing.ts still needs periodic review.
