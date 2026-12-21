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

## 3. Yukta Thakur — Personal AI Projects Developer (with archived Md Zubair note)
- **Source & Date:** LinkedIn DM (2026-12-21, 8-question structured Q&A); earlier AWS Builder Center comment (2026-12-16)
- **Proof:** [`interview-3-yukta-linkedin-1.jpg`](./references/evidence/interview-3-yukta-linkedin-1.jpg), [`interview-3-yukta-linkedin-2.jpg`](./references/evidence/interview-3-yukta-linkedin-2.jpg) *(plus [`interview-3-zubair-aws.png`](./references/evidence/interview-3-zubair-aws.png) for Md Zubair's separate AWS Builder comment on traffic spikes and key rotation)*
- **Role and stage:** Developer building personal AI-based web projects, handling development and Gemini/OpenAI API integrations.
- **Verification status:** Variable development/testing spend on Gemini and OpenAI APIs (`"My spending isn't consistent. It varies depending on how much development and testing I'm doing in a particular month."`); exact monthly dollar amount was not specified.
- **Direct Quotes (Yukta Thakur, LinkedIn DM 2026-12-21):**
  1. `"I usually start with cheaper models for basic tasks and switch to more capable ones if the output quality isn't good enough. There's a bit of trial and error involved."`
  2. `"I've tried reducing unnecessary API calls, shortening prompts and switching to cheaper models. I haven't explored caching or batching extensively yet."`
  3. `"The biggest issue is that even during development and debugging, repeated API calls consume a surprising number of tokens. It's difficult to predict the actual cost before launching a product."`
  4. `"Yes, I'd try such a tool, but I wouldn't switch models solely based on price. I'd want to see actual performance comparisons, response quality, latency and transparent pricing calculations."`
  5. `"Overall, I'd prefer something that helps me balance cost and quality rather than simply recommending the cheapest model available."`
- **Insight & Product Change:** Builders will not switch models on price alone—they want transparent pricing math, quality-floor protection (`Balanced` / `Frontier`), and a way to compare real prompt quality before migrating. Based on her request for pre-launch monthly forecasting and cost-per-user visibility, we implemented **`Estimate by Users`** (`src/components/EstimateByUsers.tsx`) in Review Workload, reusing `calculateLineCost` to forecast total requests (`MAU × requests/day × active days`) and cost per active user before launch.

---

## 4. Bharat Patel — Founder & CEO, IgniteX Solutions (Advisory / Security Boundary Feedback)
- **Source & Date:** LinkedIn comment thread (2026-12-21, [linkedin.com/in/bmpatel21](https://www.linkedin.com/in/bmpatel21))
- **Proof:** [`interview-4-bharat-linkedin-1.jpg`](./references/evidence/interview-4-bharat-linkedin-1.jpg), [`interview-4-bharat-linkedin-2.jpg`](./references/evidence/interview-4-bharat-linkedin-2.jpg)
- **Verification status:** Advisory founder feedback rather than a paying per-token API customer (`"We actually recommend offline, open-weight models, so per-token API spend isn't really part of the equation for us."`).
- **Direct Quotes:**
  1. `"Semantic cache keys that don't bind to identity/permission scope—Agent B ends up getting served a cached output built under Agent A's elevated access."`
  2. `"Silently downgrading to a smaller model mid-workflow, which often degrades instruction hierarchy and tool-call validation faster than people expect."`
  3. `"What would earn my trust is policy-pinned routing: letting teams lock sensitive steps as non-downgradable, scope caches by tenant/identity by default, and log why a route or cache hit happened."`
- **Insight & Product Change:** Confirms why TokenTrim sets `routingPct` to `0%` by default for new AI/manual jobs and keeps `customTaskLabel` private. Directly in response to his security-boundary feedback, we implemented **`Protect sensitive workloads`** (`sensitiveWorkload` in `src/lib/cost-engine.ts`, `ReviewPanel.tsx`, `ResultsPanel.tsx`, and `SharePanel.tsx`), which keeps the current model and provider, disables smart routing and additional caching recommendations, preserves existing discounts, and marks the job with a `Protected workload` indicator.

---

## 5. Anonymous Backend Engineer — Agentic Workflows & Multi-Provider APIs
- **Source & Date:** Live video demonstration on 21 December 2026 followed by written feedback (anonymous paraphrased record; direct quotations and participant identity are held in a private draft pending explicit publication consent)
- **Role & Stage:** Backend Engineer designing agentic workflows and backend services (company stage not explicitly confirmed).
- **Qualification:** Active paying team (~`$100–$300/month` LLM API spend across OpenAI, Anthropic, Gemini, and open-source models).
- **Insights (Paraphrased):** He emphasized that model selection is an engineering decision driven by task complexity, latency, reliability, cost, and real system performance—not price tags alone. His team has already experimented with prompt compression, caching, smaller models, and trimming unnecessary agent iterations. **Most surprising insight:** the overall cost of delivering a reliable outcome matters more than advertised per-token pricing, because hidden accumulation from agent retries, tool calls, and growing contexts can quietly erase apparent model savings. He also noted he would only trust a recommendation tool backed by reproducible benchmarks on real workloads rather than generic leaderboards.
- **Product Impact:** His question during the live demo about choosing models for a specific purpose inspired **Find my model** (implemented in commit `1a465c1`). His written follow-up on hidden agentic costs (retries, tool calls, and growing contexts) and outcome reliability inspired our enhanced **Real-world cost comparison** worksheet (`src/lib/plan-checks.ts`, `src/components/PlanChecks.tsx`) tracking total API spend, additional tool expenses, diagnostic retry counts, measured latency, and effective cost per successful task. Reproducible automated workload benchmarking remains a future opportunity (not yet implemented).

---

## 6. Customer Feedback -> Product Response Summary
- **Flowery (Multi-agent token consumption):** `alreadyCachedPct` separation (avoiding double-counting existing provider cache hits) and input/output separation were directly driven by Flowery's 165:1 ratio data; multi-workload lines, quality floors, and CSV import were part of the core product design and reinforced by the interview.
- **Yukta Thakur (Pre-launch cost unpredictability):** Implemented **`Estimate by Users`** in Review Workload to forecast monthly requests and cost per active user.
- **Bharat Patel (Additional industry feedback on security boundaries):** Implemented **Sensitive Workload Mode (`Protect sensitive workloads`)** as a recommendation-level safeguard.
- **Anonymous Backend Engineer (Purpose-based model selection & outcome reliability):** Live demo question inspired **Find my model** (`1a465c1`); written follow-up inspired the enhanced **Real-world cost comparison** worksheet (`calculateOutcomeCost` with tool spend, retries, latency, and cost per successful task), while automated workload benchmarking remains a future opportunity.
