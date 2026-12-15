# Assignment & Technical References Checklist

## Required Root Files (Exact Filenames from Assignment PDF)
### Engineering Files
- [ ] `README.md` (2-3 sentences, 3+ screenshots, demo video link, quick start, env vars, 5 trade-offs in "Decisions", deployed URL)
- [ ] `ARCHITECTURE.md` (Mermaid/ASCII diagram, data flow, stack choice, cost/latency bounds, 10k reports/day scaling)
- [x] `BUILD_LOG.md` (6 daily entries in exact format, matched to git history)
- [ ] `RETRO.md` (5 questions, 150-400 words each, AI tool disclosure)
- [ ] `TESTS.md` (min 8 tests: >=5 cost engine incl. no double-counting, >=2 LLM output validation)
- [x] `.github/workflows/ci.yml` (lint, type-check, tests on push to `main`)
- [ ] `PRICING_SOURCES.md` (official URLs + date checked for all 6+ providers)
- [ ] `MODEL_TIERS.md` (quality tiers per task type + benchmark/doc sources)
- [ ] `PROMPTS.md` (full prompts, output schema, rationale, what failed)

### Entrepreneurial Files
- [ ] `GTM.md` (300-700 words)
- [ ] `UNIT_ECONOMICS.md` (300-700 words)
- [ ] `CUSTOMER_CONVERSATIONS.md` (3 real interviews, 150-300 words each, 3+ quotes each)
- [ ] `LANDING_COPY.md` (hero <=10w, subheadline <=25w, CTA, mocked social proof labeled, 5 FAQs)
- [ ] `METRICS.md` (200-500 words)

## Official Documentation Links (To Verify in `PRICING_SOURCES.md`)
- Next.js App Router & OG Images: https://nextjs.org/docs
- Zod Schema Validation: https://zod.dev
- Vitest: https://vitest.dev
- OpenAI Pricing: https://openai.com/api/pricing/
- Anthropic Pricing: https://www.anthropic.com/pricing
- Google Gemini API Pricing: https://ai.google.dev/pricing
- Mistral Pricing: https://mistral.ai/technology/#pricing
- DeepSeek Pricing: https://api-docs.deepseek.com/quick_start/pricing
- Groq Pricing: https://groq.com/pricing/
