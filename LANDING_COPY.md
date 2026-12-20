# Landing Copy — TokenTrim by Meterline

## Hero Section
- **Eyebrow Badge:** `LLM COST OPTIMIZER`
- **Headline (9 words):** `Find out how much your LLM costs could drop.`
- **Subheadline (19 words):** `Paste your workload in plain English. Get a data-backed optimization plan with model recommendations, cost breakdown and actionable savings.`
- **Primary CTA:** `✦ Parse My Workload →`
- **Secondary CTA:** `✎ Enter Manually`
- **Header Demo CTA:** `▶ See Demo`

## Value Props (3-Column Strip)
1. **Optimize costs** — with estimated quality tiers *(requires workload-specific quality testing)*
2. **Data-driven** — recommendations
3. **Actionable savings** — for your team

## Illustrative Preview & Mocked Social Proof (Clearly Labeled)
- **Preview card** — A labeled support and tagging example uses the same calculator as the results. Update the catalog once to keep both prices aligned.
- **Mocked Social Proof (Placeholder — Not Real Customer Claims):**
  - *"We switched our 200k-item nightly tagger off GPT-4o in 10 minutes after seeing the waterfall breakdown."* — **Mocked Eng Lead Quote (Placeholder)**
  - *"Audit #8f3d2e7c: $700/mo → $14/mo."* — **Mocked Sample Ledger (Placeholder)**

---

## Frequently Asked Questions (5 FAQs)

### 1. How accurate is this?
All math is 100% deterministic based on published provider token pricing (`PRICING_SOURCES.md`) and your workload inputs. Savings are estimates — actual production savings depend on your real cache hit rates, cache-write fees, context lengths, and workload-specific quality testing.

### 2. Is my data stored?
Your browser stores the draft locally. AI intake sends the description to Gemini, so leave out customer data and secrets. Saving writes workload parameters and contact details to Supabase. Anyone with the public link can see usage volumes and costs. The public view hides your email, company and custom workload labels.

### 3. How do you avoid double-counting caching, batching, and routing savings?
TokenTrim applies levers sequentially (`Model Switch → Prompt Caching → 24h Batching → Context/Ops Routing`), and credits only incremental cache hits and newly batched requests. You control how much of the remaining work can run on a helper.

### 4. Will switching models degrade my output quality?
Every workload line enforces a quality floor (**Frontier**, **Balanced**, or **Cheapest**). Model switching only recommends models at or above your chosen tier, warns you if your current model is below that floor, and recommends testing on your own eval set before cutover.

### 5. Are the savings tied to using Meterline?
No. Headline **Independent Savings** come strictly from public provider pricing. The optional **Meterline Gateway (-20%)** discount is displayed separately.
