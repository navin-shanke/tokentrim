# WORKFLOWS.md — Dev, Test, Debug & Deploy Workflows

## 1. Local Development
```bash
cd E:\tokentrim
npm run dev
```
Runs Next.js dev server at `http://localhost:3000`.

## 2. Verification Gate (Run Before Every Push)
```bash
npm run lint
npm run typecheck
npm test
npm run build
```
All 4 commands must exit `0` before pushing to `main`.

## 3. Security & Dependency Checks
- `npm audit --audit-level=high` (also enforced in `.github/workflows/ci.yml`).
- Never commit `.env.local` or API keys (`.gitignore` excludes `.env*`).

## 4. Debugging Playbook
- **Intake LLM failures:** Check server route logs; verify fallback to manual form triggers cleanly on timeout, 429, or invalid JSON.
- **Cost engine discrepancies:** Write a failing Vitest case in `src/lib/` reproducing the exact workload line before fixing.

## 5. Deployment (Vercel)
- Push to `main` on public GitHub repo -> GitHub Actions CI runs -> Vercel auto-deploys.
- Required Vercel env vars (to be added as features land): `GEMINI_API_KEY` / `GROQ_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`.
- Post-deploy check: run Chrome Lighthouse (Mobile) on live URL -> confirm Performance >= 85, Accessibility >= 90, Best Practices >= 90.
