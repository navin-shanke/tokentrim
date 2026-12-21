import { calculateCostReport, WorkloadLineInput } from "./cost-engine";
import type { InferableField } from "./intake";
import { MODELS, ProviderId, TaskType } from "./pricing";

export type PanelView = "panel1" | "panel2" | "panel3" | "panel4";

export const STORAGE_KEY = "tokentrim.state.v3";
export const RECEIPT_KEY = "tokentrim.receipt.v4";

export type InputSource = "manual" | "example" | "ai" | "csv" | "sample";

export interface UIWorkloadLine extends WorkloadLineInput {
  provider: ProviderId;
  inferredFields?: InferableField[];
  inputSource?: InputSource;
  customTaskNeedsTarget?: boolean;
}

export const BG_MAP: Record<PanelView, string> = {
  panel1: "/bg-paper.webp",
  panel2: "/bg-panel2.jpg",
  panel3: "/bg-panel3.jpg",
  panel4: "/bg-panel4.jpg",
};

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Support / Chat",
  classification: "Classification",
  summarisation: "Summarisation",
  code: "Code / PR Review",
  rag: "RAG / Knowledge Q&A",
  agentic: "Agentic / Multi-step",
};

export const EXAMPLES: Array<{
  id: string;
  label: string;
  text: string;
  lines: UIWorkloadLine[];
}> = [
  {
    id: "support",
    label: "Customer support bot",
    text: "We run a customer support chatbot with around 40,000 chats per month using GPT-4o. Each request has about 2,000 input tokens and 500 output tokens. We also run a nightly tagging job on 200,000 items for classification.",
    lines: [
      {
        id: "ex-support-1",
        label: "Customer support chat",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: 2000,
        avgOutputTokens: 500,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
      },
      {
        id: "ex-support-2",
        label: "Nightly ticket tagging",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 200000,
        avgInputTokens: 600,
        avgOutputTokens: 60,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 35,
        alreadyCachedPct: 0,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "content",
    label: "Content generation",
    text: "Marketing copywriting pipeline on Claude Opus generating 25,000 blog drafts/month, 1,200 input tokens and 1,500 output tokens each.",
    lines: [
      {
        id: "ex-content-1",
        label: "Marketing copy pipeline",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        monthlyRequests: 25000,
        avgInputTokens: 1200,
        avgOutputTokens: 1500,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 45,
        alreadyCachedPct: 0,
        batchEligiblePct: 40,
      },
    ],
  },
  {
    id: "docs",
    label: "Document processing",
    text: "Nightly contract summarisation on Gemini Neon processing 50,000 PDFs/month, 8,000 input tokens and 400 output tokens, 100% batch eligible.",
    lines: [
      {
        id: "ex-docs-1",
        label: "Contract summarisation",
        provider: "google",
        modelId: "gemini-4-neon",
        monthlyRequests: 50000,
        avgInputTokens: 8000,
        avgOutputTokens: 400,
        taskType: "summarisation",
        quality: "good_enough",
        repeatedPrefixPct: 30,
        alreadyCachedPct: 0,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "rag",
    label: "RAG app",
    text: "Internal engineering docs RAG assistant running 80,000 queries/month on GPT-4o, 2,500 input tokens (60% repeated system context) and 300 output tokens.",
    lines: [
      {
        id: "ex-rag-1",
        label: "Engineering docs RAG",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 80000,
        avgInputTokens: 2500,
        avgOutputTokens: 300,
        taskType: "rag",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
      },
    ],
  },
];

for (const example of EXAMPLES) {
  for (const line of example.lines) {
    line.inferredFields = [
      "quality",
      "alreadyCachedPct",
      "alreadyBatchedPct",
      "routingPct",
      ...(example.id !== "rag" ? ["repeatedPrefixPct" as const] : []),
      ...(!["docs"].includes(example.id) ? ["batchEligiblePct" as const] : []),
      ...(line.id === "ex-support-2"
        ? ["modelId" as const, "avgInputTokens" as const, "avgOutputTokens" as const]
        : []),
    ];
    line.alreadyBatchedPct = 0;
    line.routingPct = line.taskType === "chat" || line.taskType === "rag" ? 40 : 0;
  }
}

export const DEFAULT_LINES: UIWorkloadLine[] = EXAMPLES[0].lines;

export const BLANK_MANUAL_LINE = (): UIWorkloadLine => ({
  id: `manual-${crypto.randomUUID()}`,
  label: "Primary AI workload",
  provider: "openai",
  modelId: "gpt-4o",
  monthlyRequests: 0,
  avgInputTokens: 0,
  avgOutputTokens: 0,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPct: 0,
  alreadyCachedPct: 0,
  batchEligiblePct: 0,
  alreadyBatchedPct: 0,
  routingPct: 0,
});

export function sanitizeLine(raw: Partial<UIWorkloadLine>, idx: number): UIWorkloadLine {
  const modelId = raw.modelId;
  const validModel = MODELS.find((m) => m.id === modelId) ?? MODELS[0];
  const batchEligiblePct = Number(raw.batchEligiblePct) || 0;
  const repeatedPrefixPct = Number(raw.repeatedPrefixPct) || 0;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `line-${idx + 1}`,
    label: typeof raw.label === "string" ? raw.label.slice(0, 80) : `Workload #${idx + 1}`,
    provider: validModel.provider,
    modelId: validModel.id,
    scope: raw.scope === "direct" || raw.scope === "current" ? raw.scope : "all",
    monthlyRequests: Number(raw.monthlyRequests) || 0,
    avgInputTokens: Number(raw.avgInputTokens) || 0,
    avgOutputTokens: Number(raw.avgOutputTokens) || 0,
    exactInputTokens:
      typeof raw.exactInputTokens === "number" && Number.isInteger(raw.exactInputTokens) && raw.exactInputTokens > 0
        ? raw.exactInputTokens
        : undefined,
    exactOutputTokens:
      typeof raw.exactOutputTokens === "number" && Number.isInteger(raw.exactOutputTokens) && raw.exactOutputTokens > 0
        ? raw.exactOutputTokens
        : undefined,
    isCustomTask: Boolean(raw.isCustomTask),
    customTaskLabel: typeof raw.customTaskLabel === "string" ? raw.customTaskLabel.slice(0, 80) : undefined,
    customTaskNeedsTarget: Boolean(raw.customTaskNeedsTarget),
    sensitiveWorkload: Boolean(raw.sensitiveWorkload),
    inputSource: raw.inputSource,
    taskType: raw.taskType && Object.hasOwn(TASK_LABELS, raw.taskType) ? raw.taskType : "chat",
    quality:
      raw.quality && ["cheapest", "good_enough", "frontier"].includes(raw.quality)
        ? raw.quality
        : "good_enough",
    repeatedPrefixPct,
    alreadyCachedPct: Number(raw.alreadyCachedPct) || 0,
    batchEligiblePct,
    alreadyBatchedPct: Number(raw.alreadyBatchedPct) || 0,
    routingPct: Number(raw.routingPct) || 0,
    inferredFields: Array.isArray(raw.inferredFields) ? raw.inferredFields : undefined,
  };
}

export function buildCsvLinePatch(
  currentLine: Pick<UIWorkloadLine, "batchEligiblePct" | "repeatedPrefixPct">,
  payload: {
    volumes: {
      monthlyRequests: number;
      avgInputTokens: number;
      avgOutputTokens: number;
      exactInputTokens?: number;
      exactOutputTokens?: number;
    };
    alreadyBatchedPct: number | null;
    cachePct: number | null;
  }
): Partial<UIWorkloadLine> {
  const patch: Partial<UIWorkloadLine> = {
    ...payload.volumes,
    inputSource: "csv",
  };
  if (payload.alreadyBatchedPct !== null) {
    patch.alreadyBatchedPct = payload.alreadyBatchedPct;
    patch.batchEligiblePct = Math.max(currentLine.batchEligiblePct, payload.alreadyBatchedPct);
  }
  if (payload.cachePct !== null) {
    const roundedCache = Math.min(95, Math.round(payload.cachePct * 100) / 100);
    patch.alreadyCachedPct = roundedCache;
    patch.repeatedPrefixPct = Math.max(currentLine.repeatedPrefixPct, roundedCache);
  }
  return patch;
}

export const SAMPLE_REPORT = calculateCostReport(DEFAULT_LINES);
export const SAMPLE_LEVERS = SAMPLE_REPORT.leverTotals;
export const samplePercent = (v: number) =>
  Math.round((1000 * v) / Math.max(0.01, SAMPLE_REPORT.monthlySavings)) / 10;
