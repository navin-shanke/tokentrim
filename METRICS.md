# Success Metrics & Guardrails — TokenTrim by Meterline

## 1. North-Star Metric
- **Weekly Confirmed & Shared Audits (`confirm_rate × share_or_email_rate`):** Measures how many builders trust the extracted assumptions enough to confirm their numbers and share or export the resulting optimization plan.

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
- **Daily AI Spend Cap (`USD/day`):** Hard-capped at `500` parses/day (`<= $1.00/day` actual, strictly below **$5.00/day** limit) via atomic quota enforcement.
- **Report Persistence Reliability (`%`):** `100%` of production `POST /api/reports` successes must write to Supabase Postgres (zero silent in-memory fallback).
- **Zero PII Leakage:** Automated regression test verifies `email`, `companyName`, and custom `line.label` values never appear in `/report/[id]` HTML or JSON.
