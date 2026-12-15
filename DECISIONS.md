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

