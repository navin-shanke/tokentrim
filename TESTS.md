# Automated tests

Run `npm ci` and `npm test` from the repository root with Node 24. To run one file, append its relative path after `npm test --`. CI also runs `npm run lint`, `npm run typecheck`, `npm run build` and `npm audit --audit-level=high`.

## 99 tests across fifteen files

Two tests iterate over a grid. Their cases overlap. The 1,080-case check independently reconstructs the current, primary and routed bills from published catalog inputs using two cache and batch profiles. The 19,440-case check covers 30 price options × 6 tasks × 3 quality floors × 4 prefix shares × 3 batch shares × 3 output sizes. It checks cent reconciliation, distinct model families, recommendation identity and final price order. Separate tests cover existing discounts and mixed jobs. External prices and real email delivery require independent checks. Network fixtures in the route tests are synthetic.

| File | Test and coverage |
|---|---|
| `src/lib/cost-engine.test.ts` | covers three distinct active models per provider family |
| `src/lib/cost-engine.test.ts` | calculates exact baseline monthly spend from published per-token prices |
| `src/lib/cost-engine.test.ts` | never double-counts levers and applies caching on the downgraded model, not the old one |
| `src/lib/cost-engine.test.ts` | respects frontier quality floor and does not recommend ultra-cheap models for frontier code |
| `src/lib/cost-engine.test.ts` | avoids double-counting existing provider cache hits (alreadyCachedPct) |
| `src/lib/cost-engine.test.ts` | returns top three eligible model options sorted by monthly cost |
| `src/lib/cost-engine.test.ts` | classifies high-savings (>$1,000/mo) and already-efficient (<$50/mo) reports honestly |
| `src/lib/cost-engine.test.ts` | handles zero or invalid negative token inputs safely without NaN |
| `src/lib/cost-engine.test.ts` | warns explicitly and recommends an eligible model when current model is below requested quality floor |
| `src/lib/cost-engine.test.ts` | reconciles recommendedModel and optimizedMonthlyCost on quality-floor upgrades and post-cache ranking |
| `src/lib/cost-engine.test.ts` | produces non-zero context/ops smart routing savings on flagship reasoning workloads |
| `src/lib/final.test.ts` | shows net increases consistently in the warning, report and email |
| `src/lib/final.test.ts` | reconstructs 1080 baseline, primary and routed prices independently |
| `src/lib/final.test.ts` | prevents off-peak rates for interactive traffic |
| `src/lib/final.test.ts` | denies ambiguous quota replies before the global AI budget is touched |
| `src/lib/intake.test.ts` | parses valid structured JSON (including markdown fences) and preserves inconsistent cache figures for review |
| `src/lib/intake.test.ts` | unwraps single-element array-wrapped Gemini responses [{ lines: [...] }] |
| `src/lib/intake.test.ts` | rejects non-JSON and invalid-schema LLM responses cleanly for manual fallback |
| `src/lib/intake.test.ts` | enforces per-IP rate limit and hard daily request cap |
| `src/lib/intake.test.ts` | fails closed in production when Supabase quota tracking is unavailable |
| `src/lib/market.test.ts` | prices an unknown paid model but never assigns it a reviewed quality tier |
| `src/lib/market.test.ts` | drops duplicate, free, malformed, expired, image-only and non-text listings |
| `src/lib/market.test.ts` | recalculates prices for long prompts and excludes insufficient context and output capacity |
| `src/lib/market.test.ts` | uses the stored market snapshot for Alibaba and NVIDIA, with different winners by task |
| `src/lib/market.test.ts` | enforces restrictions on the helper and primary, and reports impossible reviews |
| `src/lib/market.test.ts` | excludes legacy baselines and never charges below Groq batch list by stacking cache discounts |
| `src/lib/market.test.ts` | coalesces simultaneous feed reads and never sends a workload upstream |
| `src/lib/market.test.ts` | labels a failed market request as a snapshot with a real date |
| `src/lib/reconciliation.test.ts` | never sells the same batch discount twice |
| `src/lib/reconciliation.test.ts` | applies caching and batching to the correct share when both are partially active |
| `src/lib/reconciliation.test.ts` | lets the user exclude every helper step and nets increases against savings across jobs |
| `src/lib/reconciliation.test.ts` | reconciles every cent and returns three distinct ranked families in 19,440 cases |
| `src/lib/reconciliation.test.ts` | rejects fractional volumes, inconsistent coverage, repeated IDs and repeated jobs |
| `src/lib/reconciliation.test.ts` | keeps multiple wrapped jobs and rejects impossible existing batch coverage |
| `src/lib/reconciliation.test.ts` | reuses the same intent once and removes line IDs and communication preferences from public data |
| `src/lib/reconciliation.test.ts` | checks IP first and stops when a production quota RPC is denied or returns malformed data |
| `src/lib/reports.test.ts` | validates lead email and strips PII + custom workload labels from public report view |
| `src/lib/reports.test.ts` | enforces per-IP rate limit on report creation |
| `src/lib/reports.test.ts` | refuses silent in-memory fallback in production when Supabase is unconfigured |
| `src/lib/reports.test.ts` | derives trusted origin from server env instead of spoofable request headers |
| `src/lib/routes.test.ts` | returns one link and attempts one email when retrying a completed save |
| `src/lib/routes.test.ts` | limits request bytes even without a content-length header |
| `src/lib/routes.test.ts` | reviews six synthetic AI jobs and refuses a truncated result even if its JSON is valid |
| `src/lib/routes.test.ts` | keeps Flash capabilities identical across windows and never stacks two off-peak discounts |
| `src/lib/routes.test.ts` | treats exactly one thousand saved dollars as standard and a higher amount as high savings |
| `src/lib/smoke.test.ts` | runs vitest cleanly |
| `src/lib/usage.test.ts` | does not add cached or reasoning tokens to inclusive OpenAI totals |
| `src/lib/usage.test.ts` | handles Chat Completions and keeps unknown reads distinct from zero |
| `src/lib/usage.test.ts` | combines separate Claude cache reads and writes once even with a TTL breakdown |
| `src/lib/usage.test.ts` | adds Gemini thoughts once, verifies total, and treats cache reads as a subset |
| `src/lib/usage.test.ts` | rejects missing counters, wrong formats, impossible counts and full responses |
| `src/lib/usage.test.ts` | validates discount relationships without silently reducing them |
| `src/lib/usage.test.ts` | rejects fractional volumes and oversized inputs |
| `src/lib/usage.test.ts` | keeps fractional shares from AI output |
| `src/lib/usage.test.ts` | uses the Google 4096-token floor and prices the threshold inclusively |
| `src/lib/usage.test.ts` | shows the no-new-hits case without losing existing measured reads |
| `src/lib/usage.test.ts` | does not claim zero or 100% when rounded percentages mask real costs |
| `src/lib/usage.test.ts` | does not call a provider restriction a quality failure |
| `src/lib/completion.test.ts` | rounds optional capacity on the whole invoice and distributes cents |
| `src/lib/completion.test.ts` | does not double usage when only comparison assumptions change |
| `src/lib/completion.test.ts` | keeps cache conflicts visible and blocks them in both reviews and saves |
| `src/lib/completion.test.ts` | prevents a 100 percent routing split for every task and entry path |
| `src/lib/completion.test.ts` | compares invoice amounts in cents and rejects invalid text |
| `src/lib/completion.test.ts` | recalculates only the additional eligible batch work without changing the original line |
| `src/lib/completion.test.ts` | reranks the proposal while keeping each quality constraint and baseline intact |
| `src/lib/completion.test.ts` | compares cost per accepted answer and warns when quality declines |
| `src/lib/completion.test.ts` | imports OpenAI text rows by weighted average with included reads counted once |
| `src/lib/completion.test.ts` | imports Claude regular input, cache creation and read tokens exactly once |
| `src/lib/completion.test.ts` | refuses duplicate, mixed-model or broken CSV rows instead of partial imports |
| `src/lib/formatting.test.ts` | formats USD currency and signed effect strings consistently |
| `src/lib/formatting.test.ts` | formats compact token counts |
| `src/lib/formatting.test.ts` | sanitizes workload lines safely without mutating valid defaults |
| `src/lib/review-fixes.test.ts` | applies alreadyBatchedPct from batched.csv so GPT-4o bills $160.00 instead of $320.00 |
| `src/lib/review-fixes.test.ts` | rejects mixed-month CSVs with row numbers and accepts exclusive midnight UTC end timestamps |
| `src/lib/review-fixes.test.ts` | prices exact CSV token totals for tiny.csv ($18.625 -> $18.63) without rounding loss |
| `src/lib/review-fixes.test.ts` | rejects mismatched OpenAI total_tokens (22 vs 3800) and accepts consistent total_tokens |
| `src/lib/review-fixes.test.ts` | validates Other / Custom workloads and strips customTaskLabel from public reports |
| `src/lib/review-fixes.test.ts` | handles partially batched CSVs, rejects >5% token-average skew, malformed files, and conflicting discounts |
| `src/lib/review-fixes.test.ts` | calculates multiple workloads including Other / Custom + standard jobs consistently |
| `src/lib/review-fixes.test.ts` | clears previous cache % when a subsequent CSV reports 0% cache (GPT-4o $286 -> $304), while preserving manual cache when CSV omits cache data |
| `src/lib/review-fixes.test.ts` | rejects mismatched exact token totals when monthlyRequests is edited without clearing exact totals |
| `src/lib/review-fixes.test.ts` | enforces Sensitive Workload Mode: keeps current model/provider, disables routing and new caching, preserves existing discounts |
| `src/lib/review-fixes.test.ts` | computes Estimate by Users total requests and cost per active user consistently |
| `src/lib/final-calculation-integrity.test.ts` | rejects mixed long-context pricing tiers in one CSV and reconciles separate imports ($164 + $486 = $650) |
| `src/lib/final-calculation-integrity.test.ts` | rejects mixed-tier CSVs crossing any active candidate model's long-context threshold |
| `src/lib/final-calculation-integrity.test.ts` | rejects mixed sync cache + uncached batch CSVs and reconciles separate lines ($124.40 + $75 = $199.40) |
| `src/lib/final-calculation-integrity.test.ts` | preserves >95% measured cache (98.75% -> $179.60/mo), handles 0–100% bounds, rejects >100%/negative, resets on zero-cache CSV |
| `src/lib/final-calculation-integrity.test.ts` | preserves exact imported token totals in public report views without leaking private labels or emails |
| `src/lib/final-calculation-integrity.test.ts` | verifies 12 synthetic AI intake reliability cases and 100-iteration deterministic calculation repeatability |
| `src/lib/final-calculation-integrity.test.ts` | tests mocked Resend delivery (acceptance, 403 invalid sender, missing key, timeout, 429, 422, duplicate save idempotency) |
| `src/lib/outcome-cost.test.ts` | verifies effective cost per successful task (retries, tool spend, latency, zero accepted, validation, small fractions) |

## Browser regression checklist

1. Choose Document processing, then Get Started. Verify Google Gemini Neon, 50,000 monthly requests, 8,000 in and 400 out. Confirm a $1,500 list baseline on this snapshot.
2. Edit an eligible batch share from 100 to 80 one keystroke at a time with 50 already batched. Repeat for a 60 to 70 prefix with 20 cached. Both paid shares must remain intact. Contradictions must block confirmation until corrected.
3. Check the sample on a narrow phone, including 80 uninterrupted characters in the job name and a large dollar total. All four audit steps should stay on one row.
4. Check a two-job report and print from Share. Verify that custom labels, email and company are absent from the PDF. A successful Supabase save should restore its link on a same-tab refresh. Editing the workload should invalidate the link.
5. Simulate failed intake or market access. Expect manual review or clearly labelled market fallback. Neither failure may fabricate a user-specific saving.

6. At 390 and 1440 px verify one visible header, one progress bar after Describe and one current step. Reload Share, use Back and Forward, edit a job and verify that future steps lock again. A public report has one home link. Its monthly figures must fit without horizontal scrolling.
7. Import one allowed CSV preview, apply it and recheck inferred cache shares. Try an unmatched model and an invalid row. Confirm that the previous numbers remain intact.
8. Compare a matching and a mismatched invoice. Remove newly projected discounts, then compare equal-size test sets with different accepted counts and costs. Verify that the confirmed plan, public page and printed report exclude the private worksheet inputs.

### Model finder

Four tests in `src/lib/model-finder.test.ts` check repeatability, task and quality filtering, standard pricing, budget and context constraints, and invalid inputs. For a browser check, open the finder with the example values. Chat costs $2.88/month, code costs $1.15/month and frontier code costs $46.20/month at the December 20 catalog rates. A zero budget should return no match. Close with Escape and confirm the existing draft survives.
