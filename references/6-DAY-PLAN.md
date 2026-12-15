# TokenTrim (Meterline) — 6-Day Execution & Submission Plan

**Deadline:** Monday, 21 Dec 2026, 11:59 PM IST  
**Submission Form:** https://forms.gle/yXVGWcZbfhiVHyT57  
**Workspace:** `E:\tokentrim`  
**Stack:** Next.js 16 (App Router, TypeScript) + Tailwind CSS + Zod + Vitest + Supabase + Resend + Vercel

---

## Non-Negotiable Rules
1. **Git commits on >= 5 distinct calendar days** between Dec 15 and Dec 21.
2. **6 daily entries** in `BUILD_LOG.md` matching git history.
3. **Exact root filenames** (14 required files/paths).
4. **3 real 10-15 min customer conversations** with people who pay for LLM APIs (never fabricated).
5. **AI used ONLY** for plain-English intake; cost math is 100% deterministic.
6. **Abuse protection:** IP rate limit + max input length + hard <= $5/day LLM cap.
7. **Lighthouse Mobile:** Performance >= 85, Accessibility >= 90, Best Practices >= 90.

---

## Day-by-Day Plan

### Day 1 — Tue, 15 Dec 2026: Repo, CI, UI Design Alternatives & Skeleton
- Scaffold Next.js + TypeScript + Tailwind + ESLint + Vitest + Zod + `.github/workflows/ci.yml`.
- Create governance docs (`AGENTS.md`, `MEMORIES.md`, `DECISIONS.md`, `WORKFLOWS.md`, `BUILD_LOG.md`).
- Research UI/UX references, evaluate 3 design alternatives, select best direction, build Day 1 UI skeleton.
- Prepare interview outreach templates and message 5-6 developers/founders for 3 real interviews.
- Commit Day 1 to `git` and generate Day 1 Audit PDF.

### Day 2 — Wed, 16 Dec 2026: Pricing Research, Deterministic Cost Engine & Tests
- Verify official token, cache, and batch prices for >= 6 providers (OpenAI, Anthropic, Gemini, Mistral, DeepSeek, Groq/Llama — flagship, mid-tier, smallest each).
- Write `PRICING_SOURCES.md` and `MODEL_TIERS.md` with official URLs and benchmark citations.
- Build pure deterministic cost engine (current spend, downgrade, caching, batch, routing, Meterline 20% discount) with zero double-counting.
- Write >= 8 Vitest tests (>= 5 cost engine incl. no double-counting) and document in `TESTS.md`.
- Conduct 1-2 real customer interviews.
- Update `BUILD_LOG.md` (Day 2) and commit.

### Day 3 — Thu, 17 Dec 2026: Plain-English AI Intake & Persistent Form
- Build multi-line workload form with `localStorage` persistence across page reloads.
- Build `/api/intake` using Gemini or Groq free tier + strict Zod schema validation.
- Show extracted fields with inferred markers for user review/edit before calculation.
- Implement IP rate limit, max input length, daily cap, and clean manual-form fallback.
- Add >= 2 Vitest tests for LLM schema validation/fallback and write `PROMPTS.md`.
- Complete remaining customer interview(s) (3/3 done).
- Update `BUILD_LOG.md` (Day 3) and commit.

### Day 4 — Fri, 18 Dec 2026: Results Page, Lead Capture, OG Share URL & Deploy
- Build Results page: headline numbers, per-line breakdown + 1-sentence reason, top-3 model comparison, lever chart, honest <$50/mo vs >$1,000/mo Meterline CTA.
- Connect Supabase (lead + report storage) and Resend (transactional email with report link).
- Build public `/report/[id]` (PII stripped) + dynamic `opengraph-image.tsx` + Twitter/X tags.
- Deploy to Vercel and verify end-to-end live.
- Update `BUILD_LOG.md` (Day 4) and commit.

### Day 5 — Sat, 19 Dec 2026: Interview Feedback Polish & Entrepreneurial Docs
- Apply at least 1 concrete product improvement from the 3 customer conversations.
- Write `CUSTOMER_CONVERSATIONS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, and `METRICS.md`.
- Update `BUILD_LOG.md` (Day 5) and commit.

### Day 6 — Sun, 20 Dec 2026: Lighthouse Audit, Engineering Docs & Demo Video
- Run Chrome Lighthouse (Mobile) on live Vercel URL; fix any Perf/A11y/Best Practices gaps.
- Write `ARCHITECTURE.md`, `RETRO.md`, and `README.md` (with 3+ screenshots, demo video link, 5 trade-offs).
- Update `BUILD_LOG.md` (Day 6) and commit.

### Submission Day — Mon, 21 Dec 2026 (Before 11:59 PM IST)
- Verify >= 5 distinct commit days, green CI on `main`, all 14 required root files, incognito live URL check, and submit Google Form.
