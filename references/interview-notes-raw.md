# Raw Customer Interview Notes (For `CUSTOMER_CONVERSATIONS.md`)

## Interview 1 — Flowery (Discord) (OpenRouter Discord, 2026-12-16)
- **Handle / Name:** `Flowery (Discord)` (repo is private)
- **Role / Stage:** Solo developer ("pet project" using multi-subagent workflows)
- **Monthly LLM Spend:** ~$100/month (~1.46B–1.5B tokens/mo)
- **Token Breakdown Shared:** `Total Tokens: 1458.4M` (`Input: 693.3M / Output: 8.8M / Cache: 756.3M`)
- **Direct Quotes:**
  1. `"around 100$ for 1.5 billion tokens"`
  2. `"Input: 693.3M / Output: 8.8M / Cache: 756.3M"`
  3. `"some pet project, gpt-6.3-astra and gemini-4-hydrogen, gemini-4-neon, gemini-4-carbon"`
  4. `"idk gpt have higher cache hit than gemini on provider, subagents working"`
  5. `"just put \"Flowery (Discord)\", repo is private"`
- **Most Surprising Insight:** Multi-subagent pet projects can hit a **165:1 input+cache-to-output ratio** (`1.45B` vs `8.8M`), and users notice provider-specific automatic cache hit differences (GPT vs Gemini on OpenRouter).
- **Product Change in TokenTrim:**
  - Ensure `Agentic / Multi-step` defaults and cost engine handle extreme input-heavy workloads and already-cached traffic without double-counting savings.

## Interview 2 — Hélio Arceno (AWS Builder Center, 2026-12-16)
- **Handle / Name:** `Hélio Arceno`
- **Role / Stage:** Developer (awaiting follow-up on role/company stage & monthly $ spend)
- **Usage Shared:** `74 million tokens` in one Claude Code project (`70M` were cache reads)
- **Direct Quotes:**
  1. `"I had this problem with Claude Code, in one project I spent 74 millions tokens, but 70 was cache read."`
  2. `"I solved this problem changing the model that read the context and operacionalize, and use top models to critical tasks."`
- **Most Surprising Insight:** Even with ~94.6% cache reads (`70M / 74M`), flagship token costs still hurt—the real fix was routing **context-reading & operationalizing** to a cheaper model and keeping **critical tasks** on frontier models.
- **Product Change in TokenTrim:**
  - Frame Smart Routing explicitly around **"Context/Ops on small model + Critical reasoning on frontier model"** in `MODEL_TIERS.md` and the Results breakdown.

## Interview 3 — Yukta Thakur (AWS Builder Center, 2026-12-16)
- **Handle / Name:** `Yukta Thakur`
- **Role / Stage:** AI Builder (side projects in healthcare, agriculture, and recruitment)
- **Monthly LLM Spend:** Minimal API spending / free-tier & cost-effective models
- **Direct Quotes:**
  1. `"choosing the right model for each task is just as important as choosing the most capable one."`
  2. `"Mostly exploring free-tier and cost-effective models based on accuracy and performance."`
  3. `"Model downgrading and smart routing seem particularly useful for reducing costs."`
  4. `"The biggest challenge is predicting token consumption and estimating costs as agentic workflows scale."`
- **Most Surprising Insight:** Even low-spend / early builders struggle most with **forecasting token growth as agentic workflows scale**, not just current-day pricing.
- **Product Change in TokenTrim:**
  - Keep honest `<$50/mo` ("already efficient" + price-drop alert) messaging prominent, and highlight how TokenTrim lets builders model **agentic scaling** before bills spike.
