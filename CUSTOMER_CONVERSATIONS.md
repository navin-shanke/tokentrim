# Customer Conversations — TokenTrim by Meterline

These notes distinguish a paying developer’s account from community feedback. The [evidence folder](./references/evidence/) contains the screenshots available for the individual sources.

---

## 1. Flowery (Discord) — OpenRouter Multi-Subagent Developer
- **Source & Date:** OpenRouter Discord (2026-12-16, 15+ min async thread)
- **Proof:** [`interview-1-flowery-openrouter.png`](./references/evidence/interview-1-flowery-openrouter.png), [`interview-1-flowery-followup.jpg`](./references/evidence/interview-1-flowery-followup.jpg)
- **Role and stage** — Solo developer running a private, multi-agent side project.
- **Qualification:** Active paying API user (~`$100/mo`, `1,458.4M` tokens).
- **Direct Quotes:**
  1. `"around 100$ for 1.5 billion tokens"`
  2. `"Input: 693.3M / Output: 8.8M / Cache: 756.3M"`
  3. `"some pet project, gpt-6.3-astra and gemini-4-hydrogen, gemini-4-neon, gemini-4-carbon"`
  4. `"idk gpt have higher cache hit than gemini on provider, subagents working"`
  5. `"just put \"Flowery (Discord)\", repo is private"`
- **Insight & Product Change:** Multi-subagent loops hit a **165:1 input+cache-to-output ratio** (`1,449.6M` vs `8.8M`) with ~52% already cached on the provider. This drove `alreadyCachedPct` in [`src/lib/cost-engine.ts`](./src/lib/cost-engine.ts) so TokenTrim never double-counts existing cache hits.

The surprising part was how little of that traffic produced new output. A cost calculator that asks only for the repeated prefix would credit all the tokens arriving from the provider cache a second time. The review form now asks separately for the prefix and for the part already cached. The engine prices the existing hits in the current bill before calculating the benefit of any additional hits. A regression test checks the case where the cache is already covering the entire reusable prefix.

---

## 2. Hélio Arceno — Claude Code Developer
- **Source & Date:** AWS Builder Center article discussion (2026-12-16)
- **Proof:** [`interview-2-helio-aws.png`](./references/evidence/interview-2-helio-aws.png)
- **Verification status** — The comment reports token counts for a Claude Code project. Direct API payment, monthly spend, title, company stage and conversation duration are unconfirmed. Two direct quotes are available.
- **Direct Quotes:**
  1. `"I had this problem with Claude Code, in one project I spent 74 millions tokens, but 70 was cache read."`
  2. `"I solved this problem changing the model that read the context and operacionalize, and use top models to critical tasks."`
- **Insight & Product Change:** Even at `94.6%` cache reads (`70M / 74M`), routing everything through a flagship model hurts. Hélio split **context-reading & ops** onto a smaller model and kept **critical tasks** on top models—directly inspiring our explicit Context/Ops Smart Routing lever (`40%` split) in [`src/lib/cost-engine.ts`](./src/lib/cost-engine.ts).

---

## 3. Additional community feedback from Yukta Thakur and Md Zubair
- **Source & Date:** AWS Builder Center article discussion (2026-12-16)
- **Proof:** [`interview-3-zubair-aws.png`](./references/evidence/interview-3-zubair-aws.png) *(shows Md Zubair's AWS Builder comment; Yukta Thakur's quotes below come from her separate AWS Builder Center discussion thread)*
- **Verification status** — These are separate community comments. The available evidence does not establish either speaker’s monthly paid API spend or a full interview.
- **Direct Quotes (Yukta Thakur):**
  1. `"choosing the right model for each task is just as important as choosing the most capable one."`
  2. `"Mostly exploring free-tier and cost-effective models based on accuracy and performance."`
  3. `"Model downgrading and smart routing seem particularly useful for reducing costs."`
  4. `"The biggest challenge is predicting token consumption and estimating costs as agentic workflows scale."`
- **Separate comment from Md Zubair** — The archived screenshot concerns traffic spikes and key rotation. It does not support the quotations attributed to Yukta.
- **Insight & Product Change:** Early/low-spend builders need honest `<$50/mo` (`already_efficient`) feedback, price-drop alerts, and agentic scaling forecasts rather than inflated savings claims.
