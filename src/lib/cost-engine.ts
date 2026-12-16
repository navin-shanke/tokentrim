import {
  MODELS,
  ModelSpec,
  QualityTier,
  TaskType,
  getModelById,
} from "./pricing";

export interface WorkloadLineInput {
  id: string;
  label: string;
  modelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityTier;
  /** Share (0-95%) of input tokens that are a repeated prefix */
  repeatedPrefixPct: number;
  /** Share (0-95%) of input tokens ALREADY hitting a provider cache (avoids double-counting) */
  alreadyCachedPct?: number;
  /** Share (0-100%) of requests that can wait up to 24h for batch pricing */
  batchEligiblePct: number;
}

export interface ModelOptionSummary {
  modelId: string;
  name: string;
  providerName: string;
  qualityTier: QualityTier;
  monthlyCost: number;
  tradeOff: string;
}

export interface LineCostResult {
  id: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  reason: string;
  routingSplitNote: string | null;
  levers: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    meterline: number;
  };
  topThreeOptions: ModelOptionSummary[];
}

export interface CostReport {
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  savingsTier: "high_savings" | "standard" | "already_efficient";
  leverTotals: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    meterline: number;
  };
  lines: LineCostResult[];
}

const TIER_RANK: Record<QualityTier, number> = {
  cheapest: 1,
  good_enough: 2,
  frontier: 3,
};

const METERLINE_DISCOUNT = 0.2;
// Conservative 40% routing split for context-reading & ops steps (validated by interview #2)
const ROUTING_SMALL_SHARE = 0.4;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function meetsQuality(
  model: ModelSpec,
  taskType: TaskType,
  required: QualityTier
): boolean {
  const supported = model.taskSupport[taskType];
  if (!supported) return false;
  return TIER_RANK[supported] >= TIER_RANK[required];
}

function computeBaseSpend(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  alreadyCachedPct: number
): number {
  const inputM = (monthlyRequests * avgInputTokens) / 1_000_000;
  const outputM = (monthlyRequests * avgOutputTokens) / 1_000_000;
  const cachedShare = clamp(alreadyCachedPct, 0, 95) / 100;
  const uncachedInputM = inputM * (1 - cachedShare);
  const cachedInputM = inputM * cachedShare;

  return (
    uncachedInputM * model.inputPer1M +
    cachedInputM * model.cacheReadPer1M +
    outputM * model.outputPer1M
  );
}

function findEligibleModels(
  taskType: TaskType,
  quality: QualityTier
): ModelSpec[] {
  return MODELS.filter((m) => meetsQuality(m, taskType, quality));
}

export function calculateLineCost(line: WorkloadLineInput): LineCostResult {
  const reqs = Math.max(0, line.monthlyRequests || 0);
  const inTok = Math.max(0, line.avgInputTokens || 0);
  const outTok = Math.max(0, line.avgOutputTokens || 0);
  const prefixPct = clamp(line.repeatedPrefixPct, 0, 95);
  const alreadyCachedPct = clamp(line.alreadyCachedPct ?? 0, 0, prefixPct);
  const batchShare = clamp(line.batchEligiblePct, 0, 100) / 100;

  const currentModel = getModelById(line.modelId);
  const currentMonthlyCost = computeBaseSpend(
    currentModel,
    reqs,
    inTok,
    outTok,
    alreadyCachedPct
  );

  // Eligible models ranked by baseline monthly cost
  const eligible = findEligibleModels(line.taskType, line.quality)
    .map((model) => ({
      model,
      cost: computeBaseSpend(model, reqs, inTok, outTok, alreadyCachedPct),
    }))
    .sort((a, b) => a.cost - b.cost);

  const cheapestEligible = eligible[0]?.model ?? currentModel;
  const cheapestEligibleCost = eligible[0]?.cost ?? currentMonthlyCost;

  // Lever 1: Model downgrade (only switch if strictly cheaper)
  const shouldDowngrade = cheapestEligibleCost < currentMonthlyCost;
  const activeModel = shouldDowngrade ? cheapestEligible : currentModel;
  const postDowngradeCost = shouldDowngrade
    ? cheapestEligibleCost
    : currentMonthlyCost;
  const downgradeSavings = Math.max(0, currentMonthlyCost - postDowngradeCost);

  // Lever 2: Prompt caching (ONLY on activeModel & ONLY on net-new uncached prefix)
  const netNewCacheShare = Math.max(0, prefixPct - alreadyCachedPct) / 100;
  const totalInputM = (reqs * inTok) / 1_000_000;
  const cacheRateDelta = Math.max(
    0,
    activeModel.inputPer1M - activeModel.cacheReadPer1M
  );
  const cachingSavings = totalInputM * netNewCacheShare * cacheRateDelta;
  const postCacheCost = Math.max(0, postDowngradeCost - cachingSavings);

  // Lever 3: 24h Batch pricing (applied to remaining post-cache cost)
  const batchSavings = postCacheCost * batchShare * activeModel.batchDiscount;
  const postBatchCost = Math.max(0, postCacheCost - batchSavings);

  // Lever 4: Smart routing (offload 40% of remaining non-batch traffic for context/ops)
  const cheapestAny = findEligibleModels(line.taskType, "cheapest")
    .map((model) => ({
      model,
      cost: computeBaseSpend(model, reqs, inTok, outTok, alreadyCachedPct),
    }))
    .sort((a, b) => a.cost - b.cost)[0];

  let routingSavings = 0;
  let routingSplitNote: string | null = null;
  if (
    cheapestAny &&
    cheapestAny.model.id !== activeModel.id &&
    batchShare < 1 &&
    postBatchCost > 0
  ) {
    // Only route the non-batchable portion so batch & routing don't double-count
    const nonBatchFraction = 1 - batchShare;
    const relativeSavings = Math.max(
      0,
      1 - cheapestAny.cost / Math.max(0.0001, postDowngradeCost)
    );
    routingSavings =
      postBatchCost * nonBatchFraction * ROUTING_SMALL_SHARE * relativeSavings;
    if (routingSavings > 0.01) {
      routingSplitNote = `Route 40% of real-time context/ops traffic to ${cheapestAny.model.name}; keep 60% on ${activeModel.name}.`;
    }
  }
  const postRoutingCost = Math.max(0, postBatchCost - routingSavings);

  // Lever 5: Meterline committed capacity (-20% off remaining list spend)
  const meterlineSavings = postRoutingCost * METERLINE_DISCOUNT;
  const optimizedMonthlyCost = Math.max(0, postRoutingCost - meterlineSavings);
  const monthlySavings = Math.max(0, currentMonthlyCost - optimizedMonthlyCost);

  const reason = shouldDowngrade
    ? `Switch from ${currentModel.name} to ${activeModel.name} for ${line.taskType} (${line.quality.replace("_", " ")}), then stack caching/batching/routing.`
    : `${currentModel.name} already fits your ${line.quality.replace("_", " ")} floor; savings come from caching, batching, routing, and Meterline.`;

  const topThreeOptions: ModelOptionSummary[] = eligible
    .slice(0, 3)
    .map(({ model, cost }) => ({
      modelId: model.id,
      name: model.name,
      providerName: model.providerName,
      qualityTier: model.taskSupport[line.taskType] ?? "cheapest",
      monthlyCost: roundMoney(cost),
      tradeOff: model.tradeOff,
    }));

  return {
    id: line.id,
    label: line.label,
    currentModel,
    recommendedModel: activeModel,
    currentMonthlyCost: roundMoney(currentMonthlyCost),
    optimizedMonthlyCost: roundMoney(optimizedMonthlyCost),
    monthlySavings: roundMoney(monthlySavings),
    reason,
    routingSplitNote,
    levers: {
      downgrade: roundMoney(downgradeSavings),
      caching: roundMoney(cachingSavings),
      batch: roundMoney(batchSavings),
      routing: roundMoney(routingSavings),
      meterline: roundMoney(meterlineSavings),
    },
    topThreeOptions,
  };
}

export function calculateCostReport(lines: WorkloadLineInput[]): CostReport {
  const results = lines.map(calculateLineCost);

  const currentMonthlySpend = roundMoney(
    results.reduce((s, r) => s + r.currentMonthlyCost, 0)
  );
  const optimizedMonthlySpend = roundMoney(
    results.reduce((s, r) => s + r.optimizedMonthlyCost, 0)
  );
  const monthlySavings = roundMoney(
    Math.max(0, currentMonthlySpend - optimizedMonthlySpend)
  );
  const annualSavings = roundMoney(monthlySavings * 12);

  const leverTotals = {
    downgrade: roundMoney(results.reduce((s, r) => s + r.levers.downgrade, 0)),
    caching: roundMoney(results.reduce((s, r) => s + r.levers.caching, 0)),
    batch: roundMoney(results.reduce((s, r) => s + r.levers.batch, 0)),
    routing: roundMoney(results.reduce((s, r) => s + r.levers.routing, 0)),
    meterline: roundMoney(results.reduce((s, r) => s + r.levers.meterline, 0)),
  };

  const savingsTier =
    monthlySavings >= 1000
      ? "high_savings"
      : monthlySavings < 50
        ? "already_efficient"
        : "standard";

  return {
    currentMonthlySpend,
    optimizedMonthlySpend,
    monthlySavings,
    annualSavings,
    savingsTier,
    leverTotals,
    lines: results,
  };
}
