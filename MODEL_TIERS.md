# Model Quality Tiers by Task Type

Every model in TokenTrim is assigned a capability tier (`frontier`, `good_enough`, `cheapest`) per task type. A downgrade recommendation is only valid if the candidate model's tier meets or exceeds the user's `quality` requirement for that task.

## Quality Tier Definitions
- **Frontier (`frontier`):** Best-in-class multi-step reasoning, complex code synthesis, subtle instruction following.
- **Balanced (`good_enough`):** Production-ready for customer chat, RAG synthesis, and standard summarisation with minimal quality drop.
- **Economy (`cheapest`):** Fast, low-cost models ideal for classification, JSON extraction, routing, and simple context-reading/ops.

---

## Placements & Benchmark Sources

| Task Type | `frontier` Models | `good_enough` Models | `cheapest` Models | Source / Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **Chat** | `gpt-4o`, `claude-opus-5.5`, `claude-sonnet-5.5`, `gemini-pro`, `mistral-large-4`, `deepseek-v4-pro` | `gemini-flash`, `deepseek-v4.1-flash`, `mistral-medium-3.5`, `gpt-oss-120b`, `qwen3-27b` | `gpt-4o-mini`, `claude-haiku-5.5`, `gemini-flash-lite`, `mistral-small-4`, `gpt-oss-20b`, `deepseek-v4.1-flash-offpeak` | [LMSYS Chatbot Arena](https://lmarena.ai/) & provider model cards ([OpenAI](https://platform.openai.com/docs/models), [Anthropic](https://docs.anthropic.com/en/docs/about-claude/models)) |
| **Classification / Extraction** | All `frontier` models | `gpt-4o-mini`, `claude-haiku-5.5`, `gemini-flash`, `mistral-small-4`, `deepseek-v4.1-flash`, `gpt-oss-120b` | `gpt-oss-20b`, `claude-haiku-5.5`, `gpt-4o-mini`, `mistral-small-4`, `gemini-flash-lite`, `deepseek-v4.1-flash-offpeak` | [Artificial Analysis](https://artificialanalysis.ai/) structured JSON/classification evals; small models match frontier accuracy on bounded schemas |
| **Summarisation** | `gpt-4o`, `claude-sonnet-5.5`, `claude-opus-5.5`, `gemini-pro`, `mistral-large-4`, `deepseek-v4-pro` | `gemini-flash`, `deepseek-v4.1-flash`, `gpt-4o-mini`, `claude-haiku-5.5`, `gpt-oss-120b` | `gpt-oss-20b`, `gemini-flash-lite`, `mistral-small-4`, `deepseek-v4.1-flash-offpeak` | [Artificial Analysis](https://artificialanalysis.ai/) & [Google Gemini long-context docs](https://ai.google.dev/gemini-api/docs/models) |
| **Code Generation** | `claude-opus-5.5`, `claude-sonnet-5.5`, `o3`, `gpt-4o`, `deepseek-v4-pro`, `gemini-pro` | `deepseek-v4.1-flash`, `mistral-large-4`, `qwen3-27b`, `gemini-flash` | `gpt-4o-mini`, `claude-haiku-5.5`, `mistral-small-4`, `gpt-oss-120b` | [SWE-bench](https://www.swebench.com/) & [LiveCodeBench](https://livecodebench.github.io/) |
| **RAG / Q&A** | `claude-sonnet-5.5`, `claude-opus-5.5`, `gpt-4o`, `gemini-pro`, `deepseek-v4-pro` | `gemini-flash`, `gpt-4o-mini`, `claude-haiku-5.5`, `deepseek-v4.1-flash`, `mistral-small-4`, `gpt-oss-120b` | `gpt-oss-20b`, `gemini-flash-lite`, `deepseek-v4.1-flash-offpeak` | [MTEB / RAG grounding benchmarks](https://huggingface.co/spaces/mteb/leaderboard) & provider context-window docs |
| **Agentic / Multi-step** | `claude-opus-5.5`, `claude-sonnet-5.5`, `o3`, `gpt-4o`, `gemini-pro`, `deepseek-v4-pro` | `gemini-flash`, `deepseek-v4.1-flash`, `mistral-large-4`, `qwen3-27b` | `gpt-4o-mini`, `claude-haiku-5.5`, `gpt-oss-120b` | [BFCL Tool-Use Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) |

---

## Where Engineering Judgment Was Applied
1. **Routing Split (Customer Interview #2 — Hélio Arceno):** Real-world agentic users don't just route "easy vs. hard" randomly—they offload **context reading & operationalizing steps** to a small model while keeping **critical reasoning** on a frontier model. For `frontier` / `good_enough` workloads on `chat`, `code`, `rag`, and `agentic`, TokenTrim models a conservative **40% small-model / 60% current-model** routing split (and **0% routing** if the line is already on a `cheapest`-tier model or `classification` where 100% can downgrade).
2. **Ultra-Cheap Models Excluded From `frontier` Code/Agentic:** `gpt-oss-20b` and `gemini-flash-lite` are never recommended as `frontier` or `good_enough` replacements for `code` or `agentic` tasks to prevent tool-calling regressions.
3. **Already-Cached Guard (Customer Interview #1 — Flowery):** Many production OpenRouter/Claude users already get automatic cache hits. TokenTrim accepts `alreadyCachedPct` so net-new prompt-caching savings only apply to the *remaining uncached* share of `repeatedPrefixPct`.
