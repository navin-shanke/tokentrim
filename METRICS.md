# Success Metrics & Guardrails — TokenTrim by Meterline

## 1. North-Star Metric
- **Weekly Confirmed & Shared Audits (count):** Total number of audits per week where a user reviews/confirms their extracted workload and saves or shares a `/report/[id]` link. Measures both trust in the model math and organic team distribution.

---

## 2. Funnel Metrics
1. **Landing → Parse / Manual Start Rate (`%`):**
   - Share of visitors who submit plain English via `Parse My Workload →`, trigger `▶ See Demo`, or click `Enter Manually`.
   - *Target:* `>= 35%` of landing visitors.
2. **Review → Confirmed Report Rate (`%`):**
   - Share of users reaching Panel 2 (`Review`) who confirm their parameters and reveal Panel 3 (`Results`).
   - Tracks whether AI extraction (`INFERRED` badges) feels accurate and low-friction.
   - *Target:* `>= 70%`.
3. **Report → Email / Share Link Conversion (`%`):**
   - Share of confirmed reports saved via `POST /api/reports` (`/report/[id]` link generated or emailed).
   - *Target:* `>= 15%`.
4. **Viral K-Factor (`report_view → new_audit_start`):**
   - Percentage of `/report/[id]` viewers who click `"Run Your Own Audit →"` and complete their own audit.
5. **Qualified Meterline Lead Rate (`%`):**
   - Percentage of saved leads reporting `$1,000–$10,000+` monthly LLM spend (`spendBand` = `1k_to_10k` or `over_10k`).

---

## 3. Reliability, Quality & Cost Guardrails
- **AI Intake Fallback Rate (`%`):** Percentage of `/api/intake` requests falling back to manual entry due to timeout (`10s`), schema mismatch, or rate limiting. *Guardrail:* `< 5%` outside rate limits.
- **Daily AI Spend Cap (`USD/day`):** Reserve $0.01 per parse, cap reservations at 500 per UTC day and compare actual provider charges with the $5 limit. Pause paid intake if a request could exceed its allowance.
- **Report Persistence Reliability (`%`):** `100%` of production `POST /api/reports` successes must write to Supabase Postgres (zero silent in-memory fallback).
- **Zero PII Leakage:** Test the public data object for private details in CI. Repeat the check on rendered HTML and preview images before deployment.

---

## 4. Pivot / Kill Threshold
- **30-Day Validation Gate (after first 500 completed audits):**
  - If **Review → Confirmed Report Rate** stays `< 45%` (users distrust extracted numbers or won't edit them), pivot Panel 1 from plain-English guessing to **CSV / OpenRouter ledger upload** as the primary intake path.
  - If **Report → Email/Share Conversion** is `< 5%` OR **Qualified (`$500+/mo`) Lead-to-Meterline Demo Rate** is `< 1.5%` after 30 days and 200+ qualified audits, sunset the standalone calculator funnel and embed the cost-engine math directly inside Meterline's onboarding SDK/proxy.
