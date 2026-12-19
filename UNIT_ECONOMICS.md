# Unit Economics — TokenTrim by Meterline

TokenTrim is designed as a high-leverage acquisition tool for Meterline with near-zero marginal serving cost and strict hard-coded spend caps.

---

## 1. Cost Per Audit (COGS)
Each end-to-end user session consists of:
1. **AI Workload Parse (`POST /api/intake` using `gemini-3.5-flash-lite`):**
   - System + user prompt: ~650 input tokens (`<= 1,500` char user input cap)
   - Structured JSON response: ~250–450 output tokens (`maxOutputTokens: 1024`)
   - Estimated API cost per parse: **~$0.0003–$0.0010** (worst-case ceiling conservatively modeled at **$0.002/parse**).
   - **Hard Abuse Guardrails:** `10` parses/hour per IP and `DAILY_REQUEST_CAP = 500` (`<= $1.00/day` worst-case, strictly below the **$5.00/day** hard cap).
2. **Deterministic Cost Engine (`calculateCostReport`):**
   - Pure TypeScript math executed in `< 1 ms` with **$0.00** LLM cost.
3. **Persistence & Email (`POST /api/reports`):**
   - **Supabase Postgres (`tokentrim_reports`):** ~2 KB JSON row per saved report; fits inside Supabase Free Tier (500 MB database = ~250,000 reports) at **$0.00** marginal cost.
   - **Resend Email:** Free tier covers 3,000 emails/month (`$0.00`); Pro tier is `$20/month` for 50,000 emails (`$0.0004/email`).
   - **Vercel Hosting & Dynamic OG (`1200×630` PNG):** Serverless edge/function execution ~$0.0001 per audit at scale.

**Total Blended Cost per Saved Lead:** **~$0.002–$0.003** (less than one-third of a cent).

---

## 2. Scale Economics (At 10,000 Audits / Month)
- **AI Intake (`10,000` parses):** ~$5–$20/month
- **Hosting + DB + Email:** ~$20–$40/month (Vercel Pro + Resend Pro)
- **Total Monthly Infra Cost:** **~$25–$60/month** for 10,000 audits.

---

## 3. Revenue & Payback (Meterline Conversion Math)
Assume a conservative B2B funnel on qualified audits (`$500+/mo` current LLM spend):
- **Audit-to-Email/Share Conversion:** 15% (1,500 leads per 10,000 audits)
- **Qualified (`$500+/mo` spend) Share:** 30% (450 qualified teams)
- **Lead-to-Meterline Paid Conversion:** 5% (~22 paying teams/month)
- **Average Monthly Spend Under Meterline:** $1,000/month post-optimization
- **Meterline Net Margin / Take Rate (e.g., 10–15% on committed capacity):** **$100–$150/month** per customer (**$1,200–$1,800/year** gross profit at 12-month retention).

Even with **1** paying Meterline customer (`$100/mo` margin), TokenTrim covers the entire month's infrastructure and Gemini API bill (~$25–$60/mo) with **> 1.6×–4× immediate monthly payback** and negligible CAC.
