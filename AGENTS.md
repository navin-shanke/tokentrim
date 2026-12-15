# AGENTS.md — TokenTrim (Meterline LLM Cost Optimizer)

## 1. Core Engineering Philosophy (Ponytail + Solid OS)
- **Smallest complete change:** Solve the full problem with the least new code. No speculative abstractions, wrappers, or unused config.
- **Strict TypeScript:** Zero `any` in production code. Validate all external boundaries (LLM JSON, API payloads, form inputs) with `zod`.
- **Deterministic math only:** The LLM is used *only* for plain-English intake parsing. All cost calculations, lever ordering, and recommendations must be pure, unit-tested TypeScript functions.
- **Persistability:**
  - Workload form state persists across page reloads via `localStorage`.
  - Reports and lead captures persist in Supabase (Postgres).
  - Shareable public URLs (`/report/[id]`) strip PII (email, company name).
- **Production Readiness & Security:**
  - Zero secrets in client bundle or git. All LLM, DB, and email calls run in Next.js server routes/actions.
  - Abuse protection on `/api/intake` and `/api/leads`: max input length, per-IP rate limit, and hard daily spend cap (<= $5/day).
  - Lighthouse mobile targets on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90.

## 2. Five Specialized Agent Roles & Collaboration Rules
| Role | Owns | Handoff / Gate |
| :--- | :--- | :--- |
| **1. Product & UX Designer** | Naming, copy (`LANDING_COPY.md`), layout, mobile accessibility, OG image design | Produces clear wireframe/copy before UI implementation |
| **2. Frontend Engineer** | Next.js App Router pages, workload form + `localStorage` persistence, results charts/tables | Must meet Accessibility >= 90 and graceful AI-off fallback |
| **3. Backend & AI Intake Engineer** | Cost engine (`src/lib/cost-engine.ts`), `/api/intake` (Zod + Gemini/Groq), Supabase & Resend | Must prove no double-counting and enforce <= $5/day cap |
| **4. QA & Security Engineer** | Vitest suite (`TESTS.md`), ESLint, `tsc --noEmit`, `npm audit`, Lighthouse audit | Blocks merge to `main` if CI fails or < 8 tests pass |
| **5. Deployment & Release Engineer** | `.github/workflows/ci.yml`, Vercel env vars & deployment, `git log` 5+ day hygiene | Verifies live URL, OG tags, and green CI on `main` |

**Collaboration Rules:**
- Every non-trivial change updates `DECISIONS.md` (if architectural), `BUILD_LOG.md` (daily), and `references/INTERVIEW_BRAIN.md` (daily, kept under 150 lines).
- Conventional Commits required (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Never invent customer interviews, pricing numbers, or test results.
- **Hybrid Thinking Rule (Days 1–6):** Never rely on one-shot generic AI output. Always combine real-world online references (`search_web`) + installed design/research tools (`StitchMCP`, `research` subagent) + generative synthesis so TokenTrim looks and reads like an original, senior-engineered product.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
