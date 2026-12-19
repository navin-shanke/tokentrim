export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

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
  MAX_PREFIX_PCT: 95,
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
}

export const PROVIDERS: Array<{ id: ProviderId; name: string }> = [
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic" },
  { id: "google", name: "Google (Gemini)" },
  { id: "mistral", name: "Mistral" },
  { id: "deepseek", name: "DeepSeek" },
  { id: "groq", name: "Groq (Open-Weight)" },
];

export const MODELS: ModelSpec[] = [
  // OpenAI
  {
    id: "gpt-4o",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-4o",
    tier: "flagship",
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadPer1M: 1.25,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "frontier",
      rag: "frontier",
      agentic: "frontier",
    },
    tradeOff: "Strong generalist flagship; higher output & cache-read cost.",
  },
  {
    id: "o3",
    provider: "openai",
    providerName: "OpenAI",
    name: "o3",
    tier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    cacheReadPer1M: 0.5,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "frontier",
      summarisation: "good_enough",
      code: "frontier",
      rag: "good_enough",
      agentic: "frontier",
    },
    tradeOff: "Deep reasoning & 75% cache discount; higher latency.",
  },
  {
    id: "gpt-4o-mini",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-4o mini",
    tier: "smallest",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.075,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "cheapest",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "cheapest",
      rag: "good_enough",
      agentic: "cheapest",
    },
    tradeOff: "94% cheaper than GPT-4o; weaker on complex multi-step reasoning.",
  },

  // Anthropic
  {
    id: "claude-opus-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Opus 5.5",
    tier: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cacheReadPer1M: 0.2,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "frontier",
      rag: "frontier",
      agentic: "frontier",
    },
    tradeOff: "Top-tier coding & reasoning; highest base token price.",
  },
  {
    id: "claude-sonnet-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Sonnet 5.5",
    tier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.1,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "frontier",
      rag: "frontier",
      agentic: "frontier",
    },
    tradeOff: "Frontier-grade coding & 95% cache read discount at half Opus cost.",
  },
  {
    id: "claude-haiku-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Haiku 5.5",
    tier: "smallest",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cacheReadPer1M: 0.01,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "cheapest",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "cheapest",
      rag: "good_enough",
      agentic: "cheapest",
    },
    tradeOff: "Ultra-fast & $0.01/1M cache reads; best for ops/classification.",
  },

  // Google (Gemini)
  {
    id: "gemini-pro",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini Pro",
    tier: "flagship",
    inputPer1M: 2.0,
    outputPer1M: 12.0,
    cacheReadPer1M: 0.2,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "frontier",
      rag: "frontier",
      agentic: "frontier",
    },
    tradeOff: "Long-context flagship; pricier above 200k prompt length.",
  },
  {
    id: "gemini-flash",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini Flash",
    tier: "mid",
    inputPer1M: 0.5,
    outputPer1M: 3.0,
    cacheReadPer1M: 0.05,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "good_enough",
      rag: "good_enough",
      agentic: "good_enough",
    },
    tradeOff: "Balanced latency & flat 1M context pricing; slight reasoning gap vs Pro.",
  },
  {
    id: "gemini-flash-lite",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini Flash-Lite",
    tier: "smallest",
    inputPer1M: 0.25,
    outputPer1M: 1.5,
    cacheReadPer1M: 0.025,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "cheapest",
      classification: "cheapest",
      summarisation: "cheapest",
      code: null,
      rag: "cheapest",
      agentic: null,
    },
    tradeOff: "Low-cost high-throughput; excluded from code/agentic recommendations.",
  },

  // Mistral
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Large 4",
    tier: "flagship",
    inputPer1M: 1.36,
    outputPer1M: 4.18,
    cacheReadPer1M: 0.14,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "good_enough",
      rag: "good_enough",
      agentic: "good_enough",
    },
    tradeOff: "Competitive output cost for EU/enterprise workloads.",
  },
  {
    id: "mistral-medium-3.5",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Medium 3.5",
    tier: "mid",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    cacheReadPer1M: 0.15,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "good_enough",
      rag: "good_enough",
      agentic: "cheapest",
    },
    tradeOff: "Pricier output than Large 4; consider Large 4 or Small 4 instead.",
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Small 4",
    tier: "smallest",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.015,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "cheapest",
      classification: "good_enough",
      summarisation: "cheapest",
      code: "cheapest",
      rag: "good_enough",
      agentic: null,
    },
    tradeOff: "Low-cost structured extraction & RAG; not for complex agentic loops.",
  },

  // DeepSeek
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4 Pro",
    tier: "flagship",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cacheReadPer1M: 0.132,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "frontier",
      classification: "frontier",
      summarisation: "frontier",
      code: "frontier",
      rag: "frontier",
      agentic: "frontier",
    },
    tradeOff: "Frontier-level coding & reasoning at ~60% below US frontier rates.",
  },
  {
    id: "deepseek-v4.1-flash",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4.1 Flash",
    tier: "mid",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cacheReadPer1M: 0.006,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "good_enough",
      rag: "good_enough",
      agentic: "good_enough",
    },
    tradeOff: "Exceptional cache-hit pricing ($0.006/1M); async off-peak cuts 50% more.",
  },
  {
    id: "deepseek-v4.1-flash-offpeak",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4.1 Flash (Off-Peak)",
    tier: "smallest",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.003,
    batchDiscount: 0.0, // Off-peak rate already bakes in the 50% async discount
    taskSupport: {
      chat: "cheapest",
      classification: "cheapest",
      summarisation: "cheapest",
      code: "cheapest",
      rag: "cheapest",
      agentic: null,
    },
    tradeOff: "Requires off-peak UTC scheduling; no extra batch discount on top.",
  },

  // Groq (Hosted Open-Weight)
  {
    id: "qwen3-27b",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "Qwen3 27B (Groq)",
    tier: "flagship",
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cacheReadPer1M: 0.4,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "frontier",
      summarisation: "good_enough",
      code: "good_enough",
      rag: "good_enough",
      agentic: "good_enough",
    },
    tradeOff: "Ultra-low LPU latency; open-weight privacy.",
  },
  {
    id: "gpt-oss-120b",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "GPT-OSS 120B (Groq)",
    tier: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.075,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "good_enough",
      classification: "good_enough",
      summarisation: "good_enough",
      code: "cheapest",
      rag: "good_enough",
      agentic: "cheapest",
    },
    tradeOff: "Strong value open-weight model on Groq LPU.",
  },
  {
    id: "gpt-oss-20b",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "GPT-OSS 20B (Groq)",
    tier: "smallest",
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    cacheReadPer1M: 0.0375,
    batchDiscount: 0.5,
    taskSupport: {
      chat: "cheapest",
      classification: "cheapest",
      summarisation: "cheapest",
      code: null,
      rag: "cheapest",
      agentic: null,
    },
    tradeOff: "Cheapest general model; strictly for simple classification/routing.",
  },
];

export function getModelById(id: string): ModelSpec {
  const found = MODELS.find((m) => m.id === id);
  return found ?? MODELS[0];
}
