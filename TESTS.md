# Automated Tests (`TESTS.md`)

Run the full test suite locally or in CI with:
```bash
npm test
```

## Test Inventory (9 Passing Tests — Day 2)

| File | Test Name | What It Covers |
| :--- | :--- | :--- |
| `src/lib/smoke.test.ts` | `runs vitest cleanly` | Baseline Vitest runner sanity check. |
| `src/lib/cost-engine.test.ts` | `supports at least 6 providers with flagship, mid, and smallest models each` | Verifies 6-provider catalog completeness (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, `Groq`). |
| `src/lib/cost-engine.test.ts` | `calculates exact baseline monthly spend from published per-token prices` | Verifies raw input/output token math against `PRICING_SOURCES.md`. |
| `src/lib/cost-engine.test.ts` | `never double-counts levers and applies caching on the downgraded model, not the old one` | **No double-counting proof:** verifies `baseline - optimized == sum(levers)`, caching runs on the downgraded model, and 100% batch disables routing overlap. |
| `src/lib/cost-engine.test.ts` | `respects frontier quality floor and does not recommend ultra-cheap models for frontier code` | Ensures `frontier` code tasks never downgrade to `cheapest` models. |
| `src/lib/cost-engine.test.ts` | `avoids double-counting existing provider cache hits (alreadyCachedPct)` | Verifies `alreadyCachedPct` (from Flowery's feedback) prevents inflating net-new cache savings. |
| `src/lib/cost-engine.test.ts` | `returns top three eligible model options sorted by monthly cost` | Verifies top-3 comparison ordering for the results view. |
| `src/lib/cost-engine.test.ts` | `classifies high-savings (>=$1,000/mo) and already-efficient (<$50/mo) reports honestly` | Verifies threshold logic for Meterline CTA vs honest low-savings notice. |
| `src/lib/cost-engine.test.ts` | `handles zero or invalid negative token inputs safely without NaN` | Edge-case clamping for negative/zero inputs. |

*(Day 3 will add `>= 2` tests validating the Zod schema and manual-form fallback for `/api/intake`.)*

| `src/lib/intake.test.ts` | `parses valid structured JSON (including markdown fences) and clamps alreadyCachedPct` | Verifies Zod validation, fence stripping, provider mapping, and `alreadyCachedPct <= repeatedPrefixPct` clamping. |
| `src/lib/intake.test.ts` | `rejects non-JSON and invalid-schema LLM responses cleanly for manual fallback` | Verifies non-JSON and invalid model/negative inputs trigger clean fallback instead of crashing. |
| `src/lib/intake.test.ts` | `enforces per-IP rate limit and hard daily request cap` | Verifies 10 req/hr IP rate limit and 500 req/day cap (well under $5/day). |
| `src/lib/intake.test.ts` | `unwraps single-element array-wrapped Gemini responses [{ lines: [...] }]` | Handles Gemini's real-world quirk of wrapping the JSON object in an array. |
| `src/lib/reports.test.ts` | `validates lead email and strips PII (email, companyName) from public report view` | Verifies server-side report creation and that public `/report/[id]` omits email/company. |
| `src/lib/reports.test.ts` | `enforces per-IP rate limit on report creation` | Verifies 10 reports/hour/IP abuse protection on `/api/reports`. |
