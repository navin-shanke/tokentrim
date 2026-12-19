# Customer Conversations — TokenTrim by Meterline

Every insight below comes from direct conversations and builder comments collected between **2026-12-16** and **2026-12-17**, backed by archived screenshots in [`references/evidence/`](./references/evidence/).

---

## 1. Flowery (Discord) — OpenRouter Multi-Subagent Builder (2026-12-16)
- **Who:** `Flowery (Discord)` (solo developer; repo is private; OpenRouter Discord community)
- **Evidence:** [`interview-1-flowery-openrouter.png`](./references/evidence/interview-1-flowery-openrouter.png), [`interview-1-flowery-followup.jpg`](./references/evidence/interview-1-flowery-followup.jpg)
- **Spend & Volume:** ~$100/month across **1,458.4M total tokens** (`693.3M` input, `756.3M` cached, `8.8M` output).

**Direct Quotes:**
1. `"around 100$ for 1.5 billion tokens"`
2. `"Input: 693.3M / Output: 8.8M / Cache: 756.3M"`
3. `"some pet project, gpt-6.3-astra and gemini-4-hydrogen, gemini-4-neon, gemini-4-carbon"`
4. `"idk gpt have higher cache hit than gemini on provider, subagents working"`
5. `"just put \"Flowery (Discord)\", repo is private"`

**Key Insight & Product Change:**
Multi-subagent loops can hit a **165:1 input+cache-to-output ratio** (`1,449.6M` vs `8.8M`) while already getting partial provider cache hits (~52%). If a naive calculator applies a flat caching discount on top of already-cached traffic, it overstates savings. This directly drove `alreadyCachedPct` in [`src/lib/cost-engine.ts`](./src/lib/cost-engine.ts), ensuring Prompt Caching only credits the net-new uncached prefix (`repeatedPrefixPct - alreadyCachedPct`) and includes an **Agentic Subagents (165:1)** preset.

---

## 2. Hélio Arceno — Claude Code Builder (2026-12-16)
- **Who:** `Hélio Arceno` (developer commenting on our AWS Builder Center article; follow-up pending on role/spend)
- **Evidence:** [`interview-2-helio-aws.png`](./references/evidence/interview-2-helio-aws.png)
- **Volume:** **74 million tokens** in one Claude Code project, of which **70 million (94.6%)** were cache reads.

**Direct Quotes:**
1. `"I had this problem with Claude Code, in one project I spent 74 millions tokens, but 70 was cache read."`
2. `"I solved this problem changing the model that read the context and operacionalize, and use top models to critical tasks."`

**Key Insight & Product Change:**
Even with 94.6% cache hit rates, running high-volume context reading and operationalizing steps through a flagship model still drives up the bill. Hélio solved it not by turning off top models completely, but by splitting **context-reading/ops** onto a cheaper model and keeping **critical tasks** on frontier models. We reflected this exact pattern in [`MODEL_TIERS.md`](./MODEL_TIERS.md), our Smart Routing lever (`ROUTING_SMALL_SHARE = 0.4`), and our quality-tier guardrails (never silently degrading `frontier` tasks to `cheapest`).

---

## 3. Yukta Thakur — Early-Stage AI Builder (2026-12-16)
- **Who:** `Yukta Thakur` (AI builder working on side projects across healthcare, agriculture, and recruitment; AWS Builder Center)
- **Spend:** Minimal current API spending (relying on free-tier and cost-effective models).

**Direct Quotes:**
1. `"choosing the right model for each task is just as important as choosing the most capable one."`
2. `"Mostly exploring free-tier and cost-effective models based on accuracy and performance."`
3. `"Model downgrading and smart routing seem particularly useful for reducing costs."`
4. `"The biggest challenge is predicting token consumption and estimating costs as agentic workflows scale."`

**Key Insight & Product Change:**
Low-spend builders do not want inflated "save $10,000/yr!" claims—they want **honest sizing** and a way to model how token volume scales before agentic loops blow up their budget. This validated our `already_efficient` (`<$50/mo`) honest tier, the **"Alert me when a cheaper model drops"** checkbox on Panel 4, and plain-English modeling before production deployment.
