# Price sources and limits

The snapshot was checked on 2026-12-20. All figures below are USD per **million text tokens**. Rates are in the order input / output / cached input. The dated catalog drives the deterministic report. Official model pages or the named marketplace listing are linked per entry. The source for hosted rows is the [public OpenRouter API](https://openrouter.ai/api/v1/models), also linked to each listing. A hosted quote is a price offered through that market. It can differ from a direct contract or from a different inference host.

## OpenAI
- **GPT-6.3 Astra** — $8.00 input / $40.00 output / $0.40 cached read per 1M tokens · 50% deferred batch cut · [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) · Checked: `2026-12-20`
- **GPT-6.2 Sol** — $2.00 input / $10.00 output / $0.10 cached read per 1M tokens · 50% deferred batch cut · [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) · Checked: `2026-12-20`
- **GPT-6 Luna** — $0.10 input / $0.50 output / $0.01 cached read per 1M tokens · 50% deferred batch cut · [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) · Checked: `2026-12-20`
- **GPT-4o** *(baseline only)* — $2.50 input / $10.00 output / $1.25 cached read per 1M tokens · 50% deferred batch cut · [GPT-4o Docs](https://developers.openai.com/api/docs/models/gpt-4o) · Checked: `2026-12-20`
- **GPT-4o mini** *(baseline only)* — $0.15 input / $0.60 output / $0.075 cached read per 1M tokens · 50% deferred batch cut · [GPT-4o mini Docs](https://developers.openai.com/api/docs/models/gpt-4o-mini) · Checked: `2026-12-20`
- **o3** — $2.00 input / $8.00 output / $0.50 cached read per 1M tokens · 50% deferred batch cut · [o3 Docs](https://developers.openai.com/api/docs/models/o3) · Checked: `2026-12-20`

## Anthropic
- **Claude Fable 5.2** — $8.00 input / $40.00 output / $0.20 cached read per 1M tokens · 50% deferred batch cut · [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · Checked: `2026-12-20`
- **Claude Opus 5.5** — $4.00 input / $20.00 output / $0.20 cached read per 1M tokens · 50% deferred batch cut · [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · Checked: `2026-12-20`
- **Claude Sonnet 5.5** — $2.00 input / $10.00 output / $0.10 cached read per 1M tokens · 50% deferred batch cut · [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · Checked: `2026-12-20`
- **Claude Haiku 5.5** — $0.10 input / $0.50 output / $0.01 cached read per 1M tokens · 50% deferred batch cut · [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · Checked: `2026-12-20`

## Google
- **Gemini Neon** — $3.00 input / $15.00 output / $0.15 cached read per 1M tokens · 50% deferred batch cut · [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-neon) · Checked: `2026-12-20`
- **Gemini Helium** — $1.50 input / $7.50 output / $0.075 cached read per 1M tokens · 50% deferred batch cut · [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-helium) · Checked: `2026-12-20`
- **Gemini 3.5 Flash-Lite** — $0.30 input / $2.50 output / $0.03 cached read per 1M tokens · 50% deferred batch cut · [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) · Checked: `2026-12-20`

## Mistral
- **Mistral Large 4** — $0.70 input / $2.10 output / $0.07 cached read per 1M tokens · 50% deferred batch cut · [Mistral Large 4](https://docs.mistral.ai/models/mistral-large-4-0) · Checked: `2026-12-20`
- **Mistral 5 Flash** *(via OpenRouter)* — $0.084 input / $0.24 output / $0.01 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/mistralai/mistral-5-flash) · Checked: `2026-12-20`
- **Mistral 5 Nano** *(via OpenRouter)* — $0.042 input / $0.12 output / $0.005 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/mistralai/mistral-5-nano) · Checked: `2026-12-20`
- **Mistral Small 4** — $0.15 input / $0.60 output / $0.15 cached read per 1M tokens · 50% deferred batch cut · [Mistral Small 4](https://docs.mistral.ai/models/mistral-small-4-0-26-03) · Checked: `2026-12-20`

## DeepSeek
- **DeepSeek V4 Pro** — $1.32 input / $3.96 output / $0.044 cached read per 1M tokens · 50% deferred batch cut · [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing) · Checked: `2026-12-20`
- **DeepSeek V4.1 Flash** — $0.30 input / $1.20 output / $0.006 cached read per 1M tokens · 50% deferred batch cut · [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing) · Checked: `2026-12-20`
- **DeepSeek V3.2** *(via OpenRouter)* — $0.26 input / $0.38 output / $0.13 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/deepseek/deepseek-v3.2) · Checked: `2026-12-20`
- **DeepSeek Flash · off-peak** *(baseline only)* — $0.15 input / $0.60 output / $0.003 cached read per 1M tokens · 0% deferred batch cut · [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing) · Checked: `2026-12-20`

## Groq
- **Qwen3.8 27B** — $0.80 input / $4.00 output / $0.80 cached read per 1M tokens · 0% deferred batch cut · [Groq Models](https://console.groq.com/docs/models) · Checked: `2026-12-20`
- **GPT-OSS 120B** — $0.33 input / $0.71 output / $0.17 cached read per 1M tokens · 50% deferred batch cut · [Groq GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b) · Checked: `2026-12-20`
- **GPT-OSS 20B** — $0.17 input / $0.36 output / $0.09 cached read per 1M tokens · 50% deferred batch cut · [Groq GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) · Checked: `2026-12-20`

## Alibaba Qwen (via OpenRouter)
- **Qwen4 Max** — $1.425 input / $4.275 output / $0.07125 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/qwen/qwen4-max) · Checked: `2026-12-20`
- **Qwen3.8 Flash** — $0.15 input / $0.47 output / $0.016 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/qwen/qwen3.8-flash) · Checked: `2026-12-20`
- **Qwen4 35B A3B** — $0.02 input / $0.15 output / $0.02 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/qwen/qwen4-35b-a3b) · Checked: `2026-12-20`

## NVIDIA (via OpenRouter)
- **Nemotron 3 Ultra** — $0.30 input / $1.20 output / $0.06 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b) · Checked: `2026-12-20`
- **Nemotron 3.5 Super VL** — $0.15 input / $0.47 output / $0.02 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/nvidia/nemotron-3.5-super-vl) · Checked: `2026-12-20`
- **Nemotron 3.5 Lightning** — $0.02 input / $0.096 output / $0.01 cached read per 1M tokens · 0% deferred batch cut · [OpenRouter Listing](https://openrouter.ai/nvidia/nemotron-3.5-lightning) · Checked: `2026-12-20`

## How to reproduce a quote

- **OpenAI** — [Pricing](https://developers.openai.com/api/docs/pricing) and [24-hour Batch API](https://developers.openai.com/api/docs/guides/batch). Over 272,000 input tokens, GPT-6.3 Astra costs $16 / $60 / $0.80, GPT-6.2 Sol $4 / $15 / $0.20 and GPT-6 Luna $0.20 / $0.75 / $0.02. [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching) includes separate write charges for some settings. [Deprecated](https://developers.openai.com/api/docs/deprecations) GPT-4o and GPT-4o mini can describe an existing invoice, and are excluded from new recommendations.
- **Anthropic** — [Prices and batch stacking](https://platform.claude.com/docs/en/about-claude/pricing). Standard 5-minute / 1-hour cache writes per million are $10 / $16 for Fable 5.2, $5 / $8 for Opus 5.5, $2.50 / $4 for Sonnet 5.5, $0.125 / $0.20 for Haiku 5.5. Above 100,000 input tokens Haiku uses $0.50 / $2.50 / $0.05 and writes at $0.625 / $1. [Minimum cache length](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) is 512 for these models.
- **Google** — [Gemini prices](https://ai.google.dev/gemini-api/docs/pricing) include separate batch read rates. Flash-Lite explicit cache storage is $1 per 1M tokens per hour. The intake uses [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/deprecations) with minimal thinking. Its estimated text rates are $0.30 / $2.50. Count output thinking tokens in workloads.
- **Mistral** — [Batch](https://docs.mistral.ai/inference/batch-processing). Direct Large 4 and Small 4 use their model cards. [Medium 3.5](https://docs.mistral.ai/models/mistral-medium-3-5-26-04) was deprecated on 2026-10-31. Flash and Nano use hosted OpenRouter prices.
- **DeepSeek** — [Peak and off-peak windows](https://api-docs.deepseek.com/quick_start/pricing). The direct API lists Pro and Flash. For deferred work the estimate assumes it can be shifted to off-peak UTC windows at half price. Pro off-peak costs $0.66 / $1.98 / $0.022. Flash off-peak is one baseline-only rate. Use zero eligibility if scheduling is impossible. V3.2 is a separate older hosted model, a value alternative outside the direct API. It is not a third direct SKU.
- **Groq** — [Models](https://console.groq.com/docs/models), [batch](https://console.groq.com/docs/batch) and [prompt caching](https://console.groq.com/docs/prompt-caching). Use displayed read prices on the individual model cards. Batch is half of standard rates with no stacked cache discount. Qwen3.8 27B on Groq is a preview. Confirm production availability.
- **Alibaba and NVIDIA** — use hosted OpenRouter text prices. Each source links to the model and serving choices. A missing read price is modeled at full input cost. A missing batch rate earns no savings.

## Limits

The engine uses average tokens and the same input/output distribution for each traffic share. The repeated prefix is an optimistic cache-hit ceiling. Use 4,096 tokens for Gemini Neon and Helium per [Google implicit caching](https://ai.google.dev/gemini-api/docs/caching), and 512 for the four Claude entries per [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). Other entries use a 1,024-token modeling assumption for new hits. Check the model, service and request settings before relying on it. Measured existing hits are retained on the original model. Only Google, Anthropic and DeepSeek use combined cache and deferred discounts here. Other deferred quotes use list price and the cheaper applicable path. Context windows and output limits use provider documentation and the OpenRouter top-provider fields, with conservative combined input and output checks. Test the exact host. Explicit cache warmups, storage, per-request fees, tools, vision, taxes, reserved capacity, latency and region are outside token-only totals. The optional 20% Meterline rate is the assignment assumption.

## Disagreement checks on 2026-12-20

The optional review tool compared standard input and output rates in the catalog with [models.dev](https://models.dev/api.json), [LiteLLM](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), [GenAI Prices](https://github.com/pydantic/genai-prices) and the OpenRouter API. Only equivalent host/model pairs were compared. A match on one feed is a cross-check, not an invoice guarantee.

- Groq GPT-OSS 20B and 120B. The GenAI Prices records differed from the linked Groq model cards. Retain the cards' standard USD prices in the table above.
- DeepSeek V4 Pro. The models.dev figure matched the off-peak pair. The [direct API](https://api-docs.deepseek.com/quick_start/pricing) distinguishes peak and off-peak. Keep the direct peak pair as baseline and discount only the deferred share.
- Mistral Small 4 and the two DeepSeek Flash rate rows had no exact match in this comparison. Check the primary links above. Never silently replace an ID with a fuzzy match.
