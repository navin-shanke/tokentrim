export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq"
  | "alibaba"
  | "nvidia";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code"
  | "rag"
  | "agentic";

export type QualityTier = "frontier" | "good_enough" | "cheapest";
export type ModelTier = "flagship" | "mid" | "smallest";

/** Shared validation & workload limits across frontend, intake, and reports */
export const WORKLOAD_LIMITS = {
  MAX_LINES: 6,
  MIN_REQUESTS: 1,
  MAX_REQUESTS: 100_000_000,
  MIN_TOKENS: 1,
  MAX_INPUT_TOKENS: 2_000_000,
  MAX_OUTPUT_TOKENS: 200_000,
  MAX_PREFIX_PCT: 100,
  MAX_BATCH_PCT: 100,
} as const;

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  tier: ModelTier;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached-input read tokens */
  cacheReadPer1M: number;
  /** Fractional discount (0..1) for 24h batch / off-peak async processing */
  batchDiscount: number;
  /** Highest quality requirement this model satisfies per task type */
  taskSupport: Record<TaskType, QualityTier | null>;
  tradeOff: string;
  source: string;
  context: number;
  maxOutput: number;
  minCache: number;
  hosted: boolean;
  stack: boolean;
  baselineOnly?: boolean;
  offPeak?: boolean;
  slug?: string;
  longRate?: [number, number, number, number];
}

export const CATALOG_DATE = "2026-12-20";
export const PROVIDERS: Array<{id: ProviderId; name: string}> = [
  {
    "id": "openai",
    "name": "OpenAI"
  },
  {
    "id": "anthropic",
    "name": "Anthropic"
  },
  {
    "id": "google",
    "name": "Google"
  },
  {
    "id": "mistral",
    "name": "Mistral"
  },
  {
    "id": "deepseek",
    "name": "DeepSeek"
  },
  {
    "id": "groq",
    "name": "Groq"
  },
  {
    "id": "alibaba",
    "name": "Alibaba Qwen"
  },
  {
    "id": "nvidia",
    "name": "NVIDIA"
  }
];
export const MODELS: ModelSpec[] = [
  {
    "id": "gpt-6.3-astra",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "GPT-6.3 Astra",
    "tier": "flagship",
    "inputPer1M": 8,
    "outputPer1M": 40,
    "cacheReadPer1M": 0.4,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "frontier",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "frontier"
    },
    "tradeOff": "Strong reasoning at a premium. Watch long-context input.",
    "context": 1050000,
    "maxOutput": 128000,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/pricing",
    "hosted": false,
    "stack": false,
    "longRate": [
      272000,
      16,
      60.0,
      0.8
    ],
    "slug": "openai/gpt-6.3-astra"
  },
  {
    "id": "gpt-6.2-sol",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "GPT-6.2 Sol",
    "tier": "mid",
    "inputPer1M": 2,
    "outputPer1M": 10,
    "cacheReadPer1M": 0.1,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "good_enough",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "good_enough"
    },
    "tradeOff": "For demanding coding and chat. Test autonomous steps.",
    "context": 1050000,
    "maxOutput": 128000,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/pricing",
    "hosted": false,
    "stack": false,
    "longRate": [
      272000,
      4,
      15.0,
      0.2
    ],
    "slug": "openai/gpt-6.2-sol"
  },
  {
    "id": "gpt-6-luna",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "GPT-6 Luna",
    "tier": "smallest",
    "inputPer1M": 0.1,
    "outputPer1M": 0.5,
    "cacheReadPer1M": 0.01,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Lower-cost short jobs. Check complex tool sequences.",
    "context": 1050000,
    "maxOutput": 128000,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/pricing",
    "hosted": false,
    "stack": false,
    "longRate": [
      272000,
      0.2,
      0.75,
      0.02
    ],
    "slug": "openai/gpt-6-luna"
  },
  {
    "id": "gpt-4o",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "GPT-4o",
    "tier": "mid",
    "inputPer1M": 2.5,
    "outputPer1M": 10,
    "cacheReadPer1M": 1.25,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Existing bills only. Plan migration.",
    "context": 128000,
    "maxOutput": 16384,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/models/gpt-4o",
    "hosted": false,
    "stack": false,
    "slug": "openai/gpt-4o",
    "baselineOnly": true
  },
  {
    "id": "gpt-4o-mini",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "GPT-4o mini",
    "tier": "smallest",
    "inputPer1M": 0.15,
    "outputPer1M": 0.6,
    "cacheReadPer1M": 0.075,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "cheapest",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": "cheapest"
    },
    "tradeOff": "Existing bills only. Plan migration.",
    "context": 128000,
    "maxOutput": 16384,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/models/gpt-4o-mini",
    "hosted": false,
    "stack": false,
    "slug": "openai/gpt-4o-mini",
    "baselineOnly": true
  },
  {
    "id": "o3",
    "provider": "openai",
    "providerName": "OpenAI",
    "name": "o3",
    "tier": "mid",
    "inputPer1M": 2,
    "outputPer1M": 8,
    "cacheReadPer1M": 0.5,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "frontier",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Reasoning tokens can add output costs.",
    "context": 200000,
    "maxOutput": 100000,
    "minCache": 1024,
    "source": "https://developers.openai.com/api/docs/models/o3",
    "hosted": false,
    "stack": false,
    "slug": "openai/o3"
  },
  {
    "id": "claude-fable-5.2",
    "provider": "anthropic",
    "providerName": "Anthropic",
    "name": "Claude Fable 5.2",
    "tier": "flagship",
    "inputPer1M": 8,
    "outputPer1M": 40,
    "cacheReadPer1M": 0.2,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "frontier",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "frontier"
    },
    "tradeOff": "Complex planning. Check access and cost.",
    "context": 1000000,
    "maxOutput": 128000,
    "minCache": 512,
    "source": "https://platform.claude.com/docs/en/about-claude/pricing",
    "hosted": false,
    "stack": true,
    "slug": "anthropic/claude-fable-5.2"
  },
  {
    "id": "claude-opus-5.5",
    "provider": "anthropic",
    "providerName": "Anthropic",
    "name": "Claude Opus 5.5",
    "tier": "flagship",
    "inputPer1M": 4,
    "outputPer1M": 20,
    "cacheReadPer1M": 0.2,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "frontier",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "frontier"
    },
    "tradeOff": "Long agent runs. Include reasoning tokens.",
    "context": 1000000,
    "maxOutput": 128000,
    "minCache": 512,
    "source": "https://platform.claude.com/docs/en/about-claude/pricing",
    "hosted": false,
    "stack": true,
    "slug": "anthropic/claude-opus-5.5"
  },
  {
    "id": "claude-sonnet-5.5",
    "provider": "anthropic",
    "providerName": "Anthropic",
    "name": "Claude Sonnet 5.5",
    "tier": "mid",
    "inputPer1M": 2,
    "outputPer1M": 10,
    "cacheReadPer1M": 0.1,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "good_enough",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "good_enough"
    },
    "tradeOff": "General coding and retrieval. Test long tool chains.",
    "context": 1000000,
    "maxOutput": 128000,
    "minCache": 512,
    "source": "https://platform.claude.com/docs/en/about-claude/pricing",
    "hosted": false,
    "stack": true,
    "slug": "anthropic/claude-sonnet-5.5"
  },
  {
    "id": "claude-haiku-5.5",
    "provider": "anthropic",
    "providerName": "Anthropic",
    "name": "Claude Haiku 5.5",
    "tier": "smallest",
    "inputPer1M": 0.1,
    "outputPer1M": 0.5,
    "cacheReadPer1M": 0.01,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "cheapest",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Efficient extraction. Pricing rises above 100k input.",
    "context": 1000000,
    "maxOutput": 128000,
    "minCache": 512,
    "source": "https://platform.claude.com/docs/en/about-claude/pricing",
    "hosted": false,
    "stack": true,
    "longRate": [
      100000,
      0.5,
      2.5,
      0.05
    ],
    "slug": "anthropic/claude-haiku-5.5"
  },
  {
    "id": "gemini-4-neon",
    "provider": "google",
    "providerName": "Google",
    "name": "Gemini Neon",
    "tier": "flagship",
    "inputPer1M": 3,
    "outputPer1M": 15,
    "cacheReadPer1M": 0.15,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "frontier",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "frontier"
    },
    "tradeOff": "Long documents and code. Count reasoning in the output.",
    "context": 1048576,
    "maxOutput": 943718,
    "minCache": 4096,
    "source": "https://ai.google.dev/gemini-api/docs/pricing#gemini-4-neon",
    "hosted": false,
    "stack": true,
    "slug": "google/gemini-4-neon"
  },
  {
    "id": "gemini-helium",
    "provider": "google",
    "providerName": "Google",
    "name": "Gemini Helium",
    "tier": "mid",
    "inputPer1M": 1.5,
    "outputPer1M": 7.5,
    "cacheReadPer1M": 0.075,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "High-volume work with implicit caching.",
    "context": 1048576,
    "maxOutput": 65536,
    "minCache": 4096,
    "source": "https://ai.google.dev/gemini-api/docs/pricing#gemini-helium",
    "hosted": false,
    "stack": true,
    "slug": "google/gemini-helium"
  },
  {
    "id": "gemini-3.5-flash-lite",
    "provider": "google",
    "providerName": "Google",
    "name": "Gemini 3.5 Flash-Lite",
    "tier": "smallest",
    "inputPer1M": 0.3,
    "outputPer1M": 2.5,
    "cacheReadPer1M": 0.03,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "cheapest",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Fast structured data. Check long or nuanced answers.",
    "context": 1048576,
    "maxOutput": 65536,
    "minCache": 1024,
    "source": "https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite",
    "hosted": false,
    "stack": true,
    "slug": "google/gemini-3.5-flash-lite"
  },
  {
    "id": "mistral-large-4",
    "provider": "mistral",
    "providerName": "Mistral",
    "name": "Mistral Large 4",
    "tier": "flagship",
    "inputPer1M": 0.7,
    "outputPer1M": 2.1,
    "cacheReadPer1M": 0.07,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "frontier",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Long-document synthesis. Validate language coverage.",
    "context": 1000000,
    "maxOutput": 256000,
    "minCache": 1024,
    "source": "https://docs.mistral.ai/models/mistral-large-4-0",
    "hosted": false,
    "stack": false,
    "slug": "mistralai/mistral-large-4-0"
  },
  {
    "id": "mistral-5-flash",
    "provider": "mistral",
    "providerName": "Mistral via OpenRouter",
    "name": "Mistral 5 Flash",
    "tier": "mid",
    "inputPer1M": 0.084,
    "outputPer1M": 0.24,
    "cacheReadPer1M": 0.01,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Hosted coding and agent tasks. Check the serving route.",
    "context": 1048576,
    "maxOutput": 262144,
    "minCache": 1024,
    "source": "https://openrouter.ai/mistralai/mistral-5-flash",
    "hosted": true,
    "stack": false,
    "slug": "mistralai/mistral-5-flash"
  },
  {
    "id": "mistral-5-nano",
    "provider": "mistral",
    "providerName": "Mistral via OpenRouter",
    "name": "Mistral 5 Nano",
    "tier": "smallest",
    "inputPer1M": 0.042,
    "outputPer1M": 0.12,
    "cacheReadPer1M": 0.005,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": "cheapest"
    },
    "tradeOff": "Compact reasoning model. Test multi-step reliability.",
    "context": 1048576,
    "maxOutput": 262144,
    "minCache": 1024,
    "source": "https://openrouter.ai/mistralai/mistral-5-nano",
    "hosted": true,
    "stack": false,
    "slug": "mistralai/mistral-5-nano"
  },
  {
    "id": "mistral-small-4",
    "provider": "mistral",
    "providerName": "Mistral",
    "name": "Mistral Small 4",
    "tier": "smallest",
    "inputPer1M": 0.15,
    "outputPer1M": 0.6,
    "cacheReadPer1M": 0.15,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "cheapest",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": "cheapest"
    },
    "tradeOff": "No cache saving assumed without a quoted read price.",
    "context": 256000,
    "maxOutput": 209715,
    "minCache": 1024,
    "source": "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    "hosted": false,
    "stack": false,
    "slug": "mistralai/mistral-small-2603"
  },
  {
    "id": "deepseek-v4-pro",
    "provider": "deepseek",
    "providerName": "DeepSeek",
    "name": "DeepSeek V4 Pro",
    "tier": "flagship",
    "inputPer1M": 1.32,
    "outputPer1M": 3.96,
    "cacheReadPer1M": 0.044,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "frontier",
      "classification": "frontier",
      "summarisation": "frontier",
      "code": "frontier",
      "rag": "frontier",
      "agentic": "frontier"
    },
    "tradeOff": "Peak quote. Deferred work assumes off-peak scheduling.",
    "context": 1000000,
    "maxOutput": 384000,
    "minCache": 1024,
    "source": "https://api-docs.deepseek.com/quick_start/pricing",
    "hosted": false,
    "stack": true,
    "slug": "deepseek/deepseek-v4-pro",
    "offPeak": true
  },
  {
    "id": "deepseek-v4.1-flash",
    "provider": "deepseek",
    "providerName": "DeepSeek",
    "name": "DeepSeek V4.1 Flash",
    "tier": "mid",
    "inputPer1M": 0.3,
    "outputPer1M": 1.2,
    "cacheReadPer1M": 0.006,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Peak quote. Requires scheduling for the off-peak rate.",
    "context": 1000000,
    "maxOutput": 384000,
    "minCache": 1024,
    "source": "https://api-docs.deepseek.com/quick_start/pricing",
    "hosted": false,
    "stack": true,
    "slug": "deepseek/deepseek-v4.1-flash",
    "offPeak": true
  },
  {
    "id": "deepseek-v3.2",
    "provider": "deepseek",
    "providerName": "DeepSeek via OpenRouter",
    "name": "DeepSeek V3.2",
    "tier": "smallest",
    "inputPer1M": 0.26,
    "outputPer1M": 0.38,
    "cacheReadPer1M": 0.13,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": "cheapest"
    },
    "tradeOff": "Hosted older release. Distinct from the two direct models.",
    "context": 163840,
    "maxOutput": 147456,
    "minCache": 1024,
    "source": "https://openrouter.ai/deepseek/deepseek-v3.2",
    "hosted": true,
    "stack": false,
    "slug": "deepseek/deepseek-v3.2"
  },
  {
    "id": "deepseek-v4.1-flash-offpeak",
    "provider": "deepseek",
    "providerName": "DeepSeek",
    "name": "DeepSeek Flash · off-peak",
    "tier": "mid",
    "inputPer1M": 0.15,
    "outputPer1M": 0.6,
    "cacheReadPer1M": 0.003,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Off-peak prices already applied. No duplicate discount.",
    "context": 1000000,
    "maxOutput": 384000,
    "minCache": 1024,
    "source": "https://api-docs.deepseek.com/quick_start/pricing",
    "hosted": false,
    "stack": false,
    "baselineOnly": true
  },
  {
    "id": "qwen3.8-27b",
    "provider": "groq",
    "providerName": "Groq",
    "name": "Qwen3.8 27B",
    "tier": "flagship",
    "inputPer1M": 0.8,
    "outputPer1M": 4,
    "cacheReadPer1M": 0.8,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Groq preview. Check availability before deployment.",
    "context": 131072,
    "maxOutput": 16384,
    "minCache": 1024,
    "source": "https://console.groq.com/docs/models",
    "hosted": false,
    "stack": false,
    "slug": "qwen/qwen3.8-27b"
  },
  {
    "id": "gpt-oss-120b",
    "provider": "groq",
    "providerName": "Groq",
    "name": "GPT-OSS 120B",
    "tier": "mid",
    "inputPer1M": 0.33,
    "outputPer1M": 0.71,
    "cacheReadPer1M": 0.17,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Open weights. Batch discounts replace caching.",
    "context": 131072,
    "maxOutput": 65536,
    "minCache": 1024,
    "source": "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    "hosted": false,
    "stack": false,
    "slug": "openai/gpt-oss-120b"
  },
  {
    "id": "gpt-oss-20b",
    "provider": "groq",
    "providerName": "Groq",
    "name": "GPT-OSS 20B",
    "tier": "smallest",
    "inputPer1M": 0.17,
    "outputPer1M": 0.36,
    "cacheReadPer1M": 0.09,
    "batchDiscount": 0.5,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "cheapest",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": null
    },
    "tradeOff": "Fast classification. Avoid multi-step reasoning.",
    "context": 131072,
    "maxOutput": 65536,
    "minCache": 1024,
    "source": "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    "hosted": false,
    "stack": false,
    "slug": "openai/gpt-oss-20b"
  },
  {
    "id": "qwen4-max",
    "provider": "alibaba",
    "providerName": "Alibaba Qwen via OpenRouter",
    "name": "Qwen4 Max",
    "tier": "flagship",
    "inputPer1M": 1.425,
    "outputPer1M": 4.275,
    "cacheReadPer1M": 0.07125,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "frontier",
      "summarisation": "good_enough",
      "code": "frontier",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "High-end reasoning. Verify residency at the serving host.",
    "context": 1000000,
    "maxOutput": 131072,
    "minCache": 1024,
    "source": "https://openrouter.ai/qwen/qwen4-max",
    "hosted": true,
    "stack": false,
    "slug": "qwen/qwen4-max"
  },
  {
    "id": "qwen3.8-flash",
    "provider": "alibaba",
    "providerName": "Alibaba Qwen via OpenRouter",
    "name": "Qwen3.8 Flash",
    "tier": "mid",
    "inputPer1M": 0.15,
    "outputPer1M": 0.47,
    "cacheReadPer1M": 0.016,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Fast chat. Check tool consistency.",
    "context": 1000000,
    "maxOutput": 131072,
    "minCache": 1024,
    "source": "https://openrouter.ai/qwen/qwen3.8-flash",
    "hosted": true,
    "stack": false,
    "slug": "qwen/qwen3.8-flash"
  },
  {
    "id": "qwen4-35b-a3b",
    "provider": "alibaba",
    "providerName": "Alibaba Qwen via OpenRouter",
    "name": "Qwen4 35B A3B",
    "tier": "smallest",
    "inputPer1M": 0.02,
    "outputPer1M": 0.15,
    "cacheReadPer1M": 0.02,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Compact multilingual coding. No cache discount assumed.",
    "context": 1048576,
    "maxOutput": 65536,
    "minCache": 1024,
    "source": "https://openrouter.ai/qwen/qwen4-35b-a3b",
    "hosted": true,
    "stack": false,
    "slug": "qwen/qwen4-35b-a3b"
  },
  {
    "id": "nemotron-3-ultra-550b-a55b",
    "provider": "nvidia",
    "providerName": "NVIDIA via OpenRouter",
    "name": "Nemotron 3 Ultra",
    "tier": "flagship",
    "inputPer1M": 0.3,
    "outputPer1M": 1.2,
    "cacheReadPer1M": 0.06,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "good_enough"
    },
    "tradeOff": "Larger reasoning and orchestration model. Test latency.",
    "context": 262144,
    "maxOutput": 235929,
    "minCache": 1024,
    "source": "https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b",
    "hosted": true,
    "stack": false,
    "slug": "nvidia/nemotron-3-ultra-550b-a55b"
  },
  {
    "id": "nemotron-3.5-super-vl",
    "provider": "nvidia",
    "providerName": "NVIDIA via OpenRouter",
    "name": "Nemotron 3.5 Super VL",
    "tier": "mid",
    "inputPer1M": 0.15,
    "outputPer1M": 0.47,
    "cacheReadPer1M": 0.02,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "good_enough",
      "classification": "good_enough",
      "summarisation": "good_enough",
      "code": "good_enough",
      "rag": "good_enough",
      "agentic": "cheapest"
    },
    "tradeOff": "Multimodal model. Estimate covers text tokens only.",
    "context": 1048576,
    "maxOutput": 943718,
    "minCache": 1024,
    "source": "https://openrouter.ai/nvidia/nemotron-3.5-super-vl",
    "hosted": true,
    "stack": false,
    "slug": "nvidia/nemotron-3.5-super-vl"
  },
  {
    "id": "nemotron-3.5-lightning",
    "provider": "nvidia",
    "providerName": "NVIDIA via OpenRouter",
    "name": "Nemotron 3.5 Lightning",
    "tier": "smallest",
    "inputPer1M": 0.02,
    "outputPer1M": 0.096,
    "cacheReadPer1M": 0.01,
    "batchDiscount": 0,
    "taskSupport": {
      "chat": "cheapest",
      "classification": "good_enough",
      "summarisation": "cheapest",
      "code": "cheapest",
      "rag": "cheapest",
      "agentic": null
    },
    "tradeOff": "Small active parameter count. Validate classification accuracy.",
    "context": 262144,
    "maxOutput": 65536,
    "minCache": 1024,
    "source": "https://openrouter.ai/nvidia/nemotron-3.5-lightning",
    "hosted": true,
    "stack": false,
    "slug": "nvidia/nemotron-3.5-lightning"
  }
];
export function getModelById(id: string): ModelSpec {
  const found = MODELS.find((m) => m.id === id);
  if (!found) throw new Error("Unknown catalog model. Review the workload.");
  return found;
}

export function fitsModel(model: ModelSpec, input: number, output: number) {
  return output <= model.maxOutput && input + output <= model.context;
}
export function rateFor(model: ModelSpec, input: number) {
  const t = model.longRate;
  return t && input > t[0]
    ? { input: t[1], output: t[2], read: t[3], long: true }
    : { input: model.inputPer1M, output: model.outputPer1M, read: model.cacheReadPer1M, long: false };
}
