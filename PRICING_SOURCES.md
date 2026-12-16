# Pricing Sources (Checked 2026-12-16)

All prices are in USD per 1M tokens, verified on **2026-12-16** from official provider pricing documentation.

## OpenAI
- `gpt-4o` (flagship): input $2.50 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- `o3` (mid-tier reasoning): input $2.00 / output $8.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-4o-mini` (smallest): input $0.15 / output $0.60 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching: write $2.50 / read $1.25 (`gpt-4o`), write $2.00 / read $0.50 (`o3`), write $0.15 / read $0.075 (`gpt-4o-mini`) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Batch API: 50% discount on input and output (24h turnaround) — https://openai.com/api/pricing/ — checked 2026-12-16

## Anthropic
- `claude-opus-5.5` (flagship): input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- `claude-sonnet-5.5` (mid-tier): input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- `claude-haiku-5.5` (smallest, <=100k ctx): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Prompt caching: write 1.25x base input ($5.00 / $2.50 / $0.125), read $0.20 (`opus-5.5`), $0.10 (`sonnet-5.5`), $0.01 (`haiku-5.5`) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Message Batch API: 50% discount on input, output, and cached reads — https://www.anthropic.com/pricing — checked 2026-12-16

## Google (Gemini)
- `gemini-pro` (flagship, <=200k ctx): input $2.00 / output $12.00 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-16
- `gemini-flash` (mid-tier): input $0.50 / output $3.00 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-16
- `gemini-flash-lite` (smallest): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-16
- Context caching: read ~0.10x base input ($0.20 / $0.05 / $0.025 per 1M tokens) — https://ai.google.dev/pricing — checked 2026-12-16
- Batch API: 50% discount on input and output (24h window) — https://ai.google.dev/pricing — checked 2026-12-16

## Mistral
- `mistral-large-4` (flagship): input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/technology/#pricing — checked 2026-12-16
- `mistral-medium-3.5` (mid-tier): input $1.50 / output $7.50 per 1M tokens — https://mistral.ai/technology/#pricing — checked 2026-12-16
- `mistral-small-4` (smallest): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/technology/#pricing — checked 2026-12-16
- Prompt caching: read ~0.10x base input ($0.14 / $0.15 / $0.015 per 1M tokens) — https://mistral.ai/technology/#pricing — checked 2026-12-16
- Batch API: 50% discount on list prices — https://mistral.ai/technology/#pricing — checked 2026-12-16

## DeepSeek
- `deepseek-v4-pro` (flagship reasoning): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- `deepseek-v4.1-flash` (mid-tier, peak): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- `deepseek-v4.1-flash-offpeak` (smallest / off-peak window): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Context caching: cache-hit input $0.006 peak / $0.003 off-peak (`v4.1-flash`), $0.132 (`v4-pro`) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Off-peak discount: 50% off standard peak rates during off-peak UTC hours (used as batch/async equivalent) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

## Groq (Hosted Open-Weight)
- `qwen3-27b` (flagship open-weight on Groq): input $0.80 / output $4.00 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-16
- `gpt-oss-120b` (mid-tier open-weight): input $0.15 / output $0.60 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-16
- `gpt-oss-20b` (smallest open-weight): input $0.075 / output $0.30 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-16
- Prompt caching & Batch API: 50% cache read discount on supported open-weight models (`gpt-oss-*`), 50% Batch API discount — https://groq.com/pricing/ — checked 2026-12-16
