# Quality assumptions by task

These are engineering judgments for screening, not measured accuracy scores. Follow the model card in the first column for its description. The [OpenRouter catalog](https://openrouter.ai/api/v1/models) supplies text capability and host metadata. Other starting points are [Claude profiles](https://platform.claude.com/docs/en/models/overview), [Google models](https://ai.google.dev/gemini-api/docs/models), [Mistral profiles](https://docs.mistral.ai/models), [Groq models](https://console.groq.com/docs/models) and [NVIDIA models](https://build.nvidia.com/models).

F means frontier. B means good enough for a balanced workload. E means economy for simpler tasks. A dash excludes the pairing. Frontier status is reserved for models described for demanding reasoning, coding or long-context synthesis. Compact or latency-focused models receive more conservative grades. Classification is less demanding than multi-step agent work. A task-specific test can overturn any grade. Hardware speed and price do not establish quality.

| Model | Chat | Classify | Summary | Code | RAG | Agent | Reason or limitation |
|---|---|---|---|---|---|---|---|
| [GPT-6.3 Astra](https://developers.openai.com/api/docs/pricing) | F | F | F | F | F | F | Strong reasoning at a premium. Watch long-context input. |
| [GPT-6.2 Sol](https://developers.openai.com/api/docs/pricing) | F | F | B | F | F | B | For demanding coding and chat. Test autonomous steps. |
| [GPT-6 Luna](https://developers.openai.com/api/docs/pricing) | B | B | B | B | B | E | Lower-cost short jobs. Check complex tool sequences. |
| [GPT-4o](https://developers.openai.com/api/docs/models/gpt-4o) | B | B | B | B | B | B | Existing bills only. Plan migration. |
| [GPT-4o mini](https://developers.openai.com/api/docs/models/gpt-4o-mini) | E | B | E | E | E | E | Existing bills only. Plan migration. |
| [o3](https://developers.openai.com/api/docs/models/o3) | B | B | B | F | B | B | Reasoning tokens can add output costs. |
| [Claude Fable 5.2](https://platform.claude.com/docs/en/about-claude/pricing) | F | F | F | F | F | F | Complex planning. Check access and cost. |
| [Claude Opus 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | F | F | F | F | F | F | Long agent runs. Include reasoning tokens. |
| [Claude Sonnet 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | F | F | B | F | F | B | General coding and retrieval. Test long tool chains. |
| [Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | B | B | B | E | B | E | Efficient extraction. Pricing rises above 100k input. |
| [Gemini Neon](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-neon) | F | F | F | F | F | F | Long documents and code. Count reasoning in the output. |
| [Gemini Helium](https://ai.google.dev/gemini-api/docs/pricing#gemini-helium) | B | B | B | B | B | B | High-volume work with implicit caching. |
| [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) | E | B | B | E | B | E | Fast structured data. Check long or nuanced answers. |
| [Mistral Large 4](https://docs.mistral.ai/models/mistral-large-4-0) | B | B | F | B | B | B | Long-document synthesis. Validate language coverage. |
| [Mistral 5 Flash](https://openrouter.ai/mistralai/mistral-5-flash) | B | B | B | B | B | B | Hosted coding and agent tasks. Check the serving route. |
| [Mistral 5 Nano](https://openrouter.ai/mistralai/mistral-5-nano) | E | B | B | E | E | E | Compact reasoning model. Test multi-step reliability. |
| [Mistral Small 4](https://docs.mistral.ai/models/mistral-small-4-0-26-03) | E | B | E | E | E | E | No cache saving assumed without a quoted read price. |
| [DeepSeek V4 Pro](https://api-docs.deepseek.com/quick_start/pricing) | F | F | F | F | F | F | Peak quote. Deferred work assumes off-peak scheduling. |
| [DeepSeek V4.1 Flash](https://api-docs.deepseek.com/quick_start/pricing) | B | B | B | B | B | B | Peak quote. Requires scheduling for the off-peak rate. |
| [DeepSeek V3.2](https://openrouter.ai/deepseek/deepseek-v3.2) | E | B | B | E | E | E | Hosted older release. Distinct from the two direct models. |
| [DeepSeek Flash · off-peak](https://api-docs.deepseek.com/quick_start/pricing) | B | B | B | B | B | B | Off-peak prices already applied. No duplicate discount. |
| [Qwen3.8 27B](https://console.groq.com/docs/models) | B | B | B | B | B | B | Groq preview. Check availability before deployment. |
| [GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b) | B | B | B | B | B | B | Open weights. Batch discounts replace caching. |
| [GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) | E | B | E | E | E | – | Fast classification. Avoid multi-step reasoning. |
| [Qwen4 Max](https://openrouter.ai/qwen/qwen4-max) | B | F | B | F | B | B | High-end reasoning. Verify residency at the serving host. |
| [Qwen3.8 Flash](https://openrouter.ai/qwen/qwen3.8-flash) | B | B | B | B | B | E | Fast chat. Check tool consistency. |
| [Qwen4 35B A3B](https://openrouter.ai/qwen/qwen4-35b-a3b) | E | B | B | B | B | E | Compact multilingual coding. No cache discount assumed. |
| [Nemotron 3 Ultra](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b) | B | B | B | B | B | B | Larger reasoning and orchestration model. Test latency. |
| [Nemotron 3.5 Super VL](https://openrouter.ai/nvidia/nemotron-3.5-super-vl) | B | B | B | B | B | E | Multimodal model. Estimate covers text tokens only. |
| [Nemotron 3.5 Lightning](https://openrouter.ai/nvidia/nemotron-3.5-lightning) | E | B | E | E | E | – | Small active parameter count. Validate classification accuracy. |

The first recommendation is the lowest modeled final cost satisfying the selected scope, token limits and primary task grade. Current-model ties win. The short list may have fewer than three entries when eligibility is narrow. GPT-4o, GPT-4o mini and the alternate Flash window are current-bill inputs only. The hosted DeepSeek option is a value category. No claim is made about its parameter count.

Manual and AI entry use zero helper traffic unless specified. The support and RAG examples assume 40% separable context work as an illustration. Check this using traces. An eligible helper must be a small model at balanced classification quality within the chosen scope and context. Set zero when every call must meet the primary task grade.

## Evidence & Benchmark Basis (Fix 5)

- **Official Provider Capability Docs (verified separately from pricing):** [OpenAI Models](https://developers.openai.com/api/docs/models), [Anthropic Models Overview](https://platform.claude.com/docs/en/models/overview), [Google Gemini Models](https://ai.google.dev/gemini-api/docs/models), [Mistral Models](https://docs.mistral.ai/models), [Groq Models](https://console.groq.com/docs/models), [NVIDIA Build Models](https://build.nvidia.com/models), and [OpenRouter Model Catalog](https://openrouter.ai/models).
- **Independent Public Leaderboards (for task-level cross-checking):** [Artificial Analysis](https://artificialanalysis.ai/), [SWE-bench](https://www.swebench.com/), [LiveBench](https://livebench.ai/), and [LMArena](https://lmarena.ai/).
- **Provisional Engineering Judgments:** Catalog entries whose exact model IDs lack an independent benchmark score cited in this repository (including newer/preview/hosted variants such as GPT-6 family, Claude 5.5/Fable 5.2, Gemini Neon/Helium/3.5 Flash-Lite, Mistral 4/5, DeepSeek V4/V4.1/V3.2, Qwen3.8/4, GPT-OSS 20B/120B, and Nemotron 3/3.5) are **provisional engineering judgments** based on provider tiering (flagship vs. compact/latency-focused), context/output limits, and intended workload class—not measured pass-rate guarantees.
- **Workload Limitations:**
  - *Reasoning & Agentic:* Reasoning-token models (`o3`, flagship/thinking variants) can multiply output token bills; multi-step tool-calling chains require end-to-end reliability testing before switching.
  - *Coding:* Compact/economy models may pass simple completions while failing multi-file refactors or strict schema adherence.
  - *RAG & Long-Context:* Performance can degrade near maximum context windows, and long-context pricing thresholds (e.g., `longRate` in `src/lib/pricing.ts`) sharply increase input/output rates.

Before migrating, run historical prompts through the chosen endpoint. Compare classification accuracy, factual consistency of summaries, code tests, grounded RAG citations, tool sequences, latency and total tokens. Newly listed, ungraded alternatives appear only in the price browser. There is no automatic live model evaluation.
