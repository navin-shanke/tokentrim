import {
  MODELS, CATALOG_DATE, WORKLOAD_LIMITS, fitsModel, rateFor,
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
  exactInputTokens?: number;
  exactOutputTokens?: number;
  isCustomTask?: boolean;
  customTaskLabel?: string;
  sensitiveWorkload?: boolean;
  taskType: TaskType;
  quality: QualityTier;
  /** Share (0-95%) of input tokens that are a repeated prefix */
  repeatedPrefixPct: number;
  /** Share (0-95%) of input tokens ALREADY hitting a provider cache (avoids double-counting) */
  alreadyCachedPct?: number;
  /** Share (0-100%) of requests that can wait up to 24h for batch pricing */
  batchEligiblePct: number;
  /** Portion of all requests currently billed at the provider batch rate. */
  alreadyBatchedPct?: number;
  /** Fraction of remaining synchronous work that can be separated as easy operations. */
  routingPct?: number;
  scope?: "all" | "direct" | "current";
}

/** Equal traffic can be intentional. Distinct labels keep those jobs separate. */
export function hasRepeatedJob(lines: WorkloadLineInput[]) {
  const jobs = new Set<string>();
  for (const l of lines) {
    const key = JSON.stringify([l.label.trim().toLowerCase(), l.modelId, l.taskType,
      l.monthlyRequests, l.avgInputTokens, l.avgOutputTokens]);
    if (jobs.has(key)) return true;
    jobs.add(key);
  }
  return false;
}

export interface ModelOptionSummary {
  modelId: string;
  source: string;
  name: string;
  providerName: string;
  qualityTier: QualityTier;
  /** Ranked plan cost. Legacy records lack beforeRoutingCost and show primary-only prices. */
  monthlyCost: number;
  beforeRoutingCost?: number;
  routedTo?: string;
  tradeOff: string;
}

export interface LineCostResult {
  id: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  /** Monthly cost after independent optimizations (model switch, caching, batch, routing) */
  optimizedMonthlyCost: number;
  /** Monthly savings from independent optimizations only (excludes Meterline discount) */
  monthlySavings: number;
  /** Optional Meterline -20% committed-capacity monthly discount on top of independent optimizations */
  meterlineMonthlySavings: number;
  /** Final monthly cost if Meterline -20% committed capacity is also applied */
  withMeterlineMonthlyCost: number;
  qualityWarning: string | null;
  reason: string;
  routingSplitNote: string | null;
  levers: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    meterline: number;
  };
  eligibleCount: number;
  scope: "all" | "direct" | "current";
  sensitiveWorkload?: boolean;
  cacheNote: string | null;
  topThreeOptions: ModelOptionSummary[];
}

export interface CostReport {
  catalogDate: string;
  currentMonthlySpend: number;
  /** Monthly spend after independent optimizations (excludes Meterline) */
  optimizedMonthlySpend: number;
  /** Monthly savings from independent optimizations only */
  monthlySavings: number;
  /** Annual savings from independent optimizations only */
  annualSavings: number;
  /** Optional Meterline -20% discount (monthly & annual) */
  meterlineMonthlySavings: number;
  withMeterlineMonthlySpend: number;
  withMeterlineAnnualSavings: number;
  savingsTier: "quality_upgrade" | "high_savings" | "standard" | "already_efficient";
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
const modelFamily = (model: ModelSpec) => model.id.replace(/-offpeak$/, "");

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundMoney(value: number): number {
  const scaled = Math.abs(value) * 100;
  return Math.sign(value) * Math.round(scaled + Number.EPSILON * scaled * 2) / 100 || 0;
}

/** Use both rounded bill totals so saved reports from earlier versions work too. */
export function costChange(current: number, proposed: number) {
  const delta = roundMoney(proposed - current);
  const monthly = Math.abs(delta);
  return {
    increase: delta > 0,
    monthly,
    annual: roundMoney(monthly * 12),
    pct: current > 0 ? Math.round(monthly * 100 / current) : null,
  };
}

export function meetsQuality(
  model: ModelSpec,
  taskType: TaskType,
  required: QualityTier
): boolean {
  const supported = model.taskSupport[taskType];
  if (!supported) return false;
  return TIER_RANK[supported] >= TIER_RANK[required];
}

/** The prefix represents an upper bound on reusable tokens. A provider can
 * bill the batch at half list OR combine that discount with cached reads. */
export function quote(model: ModelSpec, line: WorkloadLineInput, hits: number, batch: number) {
  const rate = rateFor(model, line.avgInputTokens);
  const inM =
    (line.exactInputTokens && line.exactInputTokens > 0
      ? line.exactInputTokens
      : Math.max(0, line.monthlyRequests) * Math.max(0, line.avgInputTokens)) / 1e6;
  const outM =
    (line.exactOutputTokens && line.exactOutputTokens > 0
      ? line.exactOutputTokens
      : Math.max(0, line.monthlyRequests) * Math.max(0, line.avgOutputTokens)) / 1e6;
  const list = inM * rate.input + outM * rate.output;
  const cached = list - inM * hits / 100 * (rate.input - rate.read);
  if (batch === 0 || model.batchDiscount === 0) return cached;
  const asyncCost = (model.stack ? cached : list) * (1 - model.batchDiscount);
  return (1 - batch) * cached + batch * asyncCost;
}

export function inScope(m: ModelSpec, line: WorkloadLineInput) {
  if (m.baselineOnly || !fitsModel(m, line.avgInputTokens, line.avgOutputTokens)) return false;
  if (line.scope === "direct") return !m.hosted;
  if (line.scope !== "current") return true;
  const now = getModelById(line.modelId);
  return m.hosted === now.hosted && m.provider === now.provider;
}
/** Form validation must never rewrite paid discounts while a person edits a parent field. */
export function draftIssue(line: WorkloadLineInput) {
  for (const [label,value,max] of [
    ["Monthly requests",line.monthlyRequests,WORKLOAD_LIMITS.MAX_REQUESTS],
    ["Input tokens",line.avgInputTokens,WORKLOAD_LIMITS.MAX_INPUT_TOKENS],
    ["Output tokens",line.avgOutputTokens,WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > max)
      return `${label} must be a whole number from 1 to ${max.toLocaleString("en-US")}.`;
  }
  for (const [label,value,max] of [
    ["Repeated prefix",line.repeatedPrefixPct,WORKLOAD_LIMITS.MAX_PREFIX_PCT],["Already cached",line.alreadyCachedPct ?? 0,WORKLOAD_LIMITS.MAX_PREFIX_PCT],
    ["Batch eligible",line.batchEligiblePct,100],["Already batched",line.alreadyBatchedPct ?? 0,100],
    ["Easy work",line.routingPct ?? 0,99],
  ] as const) {
    if (!Number.isFinite(value) || value < 0 || value > max)
      return `${label} must be between 0% and ${max}%.`;
  }
  if ((line.alreadyCachedPct ?? 0) > line.repeatedPrefixPct)
    return "Already cached exceeds repeated prefix. Check both percentages.";
  if ((line.alreadyBatchedPct ?? 0) > line.batchEligiblePct)
    return "Already batched exceeds batch eligible. Check both percentages.";
  if (line.exactInputTokens !== undefined) {
    if (
      !Number.isInteger(line.exactInputTokens) ||
      line.exactInputTokens < line.monthlyRequests ||
      line.exactInputTokens > WORKLOAD_LIMITS.MAX_REQUESTS * WORKLOAD_LIMITS.MAX_INPUT_TOKENS
    ) {
      return "Imported total input tokens are outside supported limits.";
    }
  }
  if (line.exactOutputTokens !== undefined) {
    if (
      !Number.isInteger(line.exactOutputTokens) ||
      line.exactOutputTokens < line.monthlyRequests ||
      line.exactOutputTokens > WORKLOAD_LIMITS.MAX_REQUESTS * WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS
    ) {
      return "Imported total output tokens are outside supported limits.";
    }
  }
  if (line.isCustomTask && !line.customTaskLabel?.trim()) {
    return "Describe your custom workload before confirming.";
  }
  return null;
}

export function describePercent(current:number, proposed:number) {
  const change=costChange(current,proposed);
  if (change.pct === null) return "n/a";
  if (change.monthly && change.pct === 0) return "<1%";
  if (proposed > 0 && !change.increase && change.pct === 100) return ">99%";
  return `${change.pct}%`;
}

export function constraintIssue(line: WorkloadLineInput) {
  const current = getModelById(line.modelId);
  if (!fitsModel(current, line.avgInputTokens, line.avgOutputTokens))
    return `${current.name} allows ${current.context.toLocaleString("en-US")} total tokens and ${current.maxOutput.toLocaleString("en-US")} output tokens. Check the per-request volumes.`;
  if ((line.alreadyBatchedPct ?? 0) > 0 && current.batchDiscount === 0)
    return "This rate has no additional batch discount. Check the existing batch field.";
  if ((line.routingPct ?? 0) >= 100)
    return "Keep some critical work on the primary model. Use 0–99% for easy work.";
  if (!line.sensitiveWorkload && !MODELS.some(m => inScope(m,line) && meetsQuality(m,line.taskType,line.quality)))
    return "No reviewed plan fits this provider, quality and context. Change the comparison scope or check the workload.";
  return null;
}

export function calculateLineCost(line: WorkloadLineInput, scenario: {noNewHits?:boolean} = {}): LineCostResult {
  const inTok = Math.max(0, line.avgInputTokens || 0);
  const prefixPct = clamp(line.repeatedPrefixPct, 0, WORKLOAD_LIMITS.MAX_PREFIX_PCT);
  const alreadyCachedPct = clamp(line.alreadyCachedPct ?? 0, 0, prefixPct);
  const batchShare = clamp(line.batchEligiblePct, 0, 100) / 100;

  const paidBatchShare = clamp(line.alreadyBatchedPct ?? 0, 0, batchShare * 100) / 100;
  const routePct = clamp(line.routingPct ?? 0, 0, 99);
  const sensitive = Boolean(line.sensitiveWorkload);
  const currentModel = getModelById(line.modelId);
  const currentMeetsQuality = meetsQuality(currentModel, line.taskType, line.quality);
  const currentMonthlyCost = quote(currentModel,line,alreadyCachedPct,paidBatchShare);
  const pool = sensitive ? [currentModel] : MODELS.filter(m => inScope(m,line));
  const canRoute = !sensitive && ["chat","rag","code","agentic"].includes(line.taskType) && batchShare < 1 && routePct > 0;
  // Preserve measured hits on the original host. Do not promise a new hit
  // below a model's minimum cacheable prefix or without a read discount.
  const possibleHits = (m: ModelSpec) => {
    if (sensitive || scenario.noNewHits) return m.id===currentModel.id ? alreadyCachedPct : 0;
    const r = rateFor(m,inTok);
    if (r.read >= r.input) return 0;
    if (inTok * prefixPct / 100 >= m.minCache) return prefixPct;
    return m.id === currentModel.id ? alreadyCachedPct : 0;
  };
  const ops = canRoute ? pool.filter(m => m.tier === "smallest" && meetsQuality(m,"classification","good_enough"))
    .map(model => ({ model, price: quote(model,line,possibleHits(model),0) }))
    .sort((a,b) => a.price-b.price) : [];
  const eligible = (sensitive ? [currentModel] : pool.filter(m => meetsQuality(m,line.taskType,line.quality)))
    .map(model => {
      const hits = possibleHits(model);
      const baseCost = quote(model,line,Math.min(hits,alreadyCachedPct),paidBatchShare);
      const postCacheCost = quote(model,line,hits,paidBatchShare);
      // Additional batching is optional when a cache hit is cheaper.
      const postBatchCost = Math.min(postCacheCost,quote(model,line,hits,batchShare));
      const helper = model.tier !== "smallest"
        ? ops.find(o => modelFamily(o.model) !== modelFamily(model)) : undefined;
      const difference = helper ? Math.max(0, quote(model,line,hits,0) - helper.price) : 0;
      const finalCost = Math.max(0, postBatchCost - difference * (1 - batchShare) * routePct / 100);
      const routedTo = roundMoney(postBatchCost) > roundMoney(finalCost) ? helper?.model.name : undefined;
      return { model, baseCost, postCacheCost, postBatchCost, finalCost, routedTo };
    })
    .sort((a,b) => a.finalCost - b.finalCost ||
      Number(b.model.id === currentModel.id) - Number(a.model.id === currentModel.id) ||
      a.postBatchCost - b.postBatchCost || a.baseCost - b.baseCost)
    .filter((p,i,all) => all.findIndex(q => modelFamily(q.model) === modelFamily(p.model)) === i);

  const plan = eligible[0];
  if (!plan) throw new Error("No eligible plan for this task and quality floor.");
  const activeModel = plan.model;
  const shouldSwitch = activeModel.id !== currentModel.id;
  const cacheNote = sensitive
    ? "Protected sensitive workload: additional caching assumptions are disabled while preserving existing cache coverage."
    : scenario.noNewHits ? "No new cache hits in this scenario." : prefixPct === 0 ? null
    : rateFor(activeModel,inTok).read >= rateFor(activeModel,inTok).input
      ? "No read discount quoted for this model."
      : inTok*prefixPct/100 < activeModel.minCache
        ? `Prefix below the ${activeModel.minCache}-token cache threshold. No new hits assumed.`
        : "Assumes matching prefixes become repeat hits. Check actual hit rates and write fees.";
  const routingSplitNote = plan.routedTo
    ? `For non-batch work, route ${routePct}% context-reading & ops to ${plan.routedTo} and keep ${roundMoney(100 - routePct)}% critical reasoning on ${activeModel.name}. Test the split before switching.`
    : null;

  // Adjacent rounded bill balances telescope exactly, even for very small jobs.
  const balances = [currentMonthlyCost, plan.baseCost, plan.postCacheCost,
    plan.postBatchCost, plan.finalCost].map(roundMoney);
  const [baseline, switched, cached, batched, optimized] = balances;
  const meterline = roundMoney(optimized * METERLINE_DISCOUNT);
  const net = costChange(baseline, optimized);
  const qualityWarning = !currentMeetsQuality
    ? sensitive
      ? `${currentModel.name} is below your ${line.quality.replace("_", " ")} floor for ${line.taskType}, but Protected Workload Mode prevents model downgrades or cross-provider switching.`
      : `${currentModel.name} is below your ${line.quality.replace("_", " ")} floor for ${line.taskType}. ${activeModel.name} meets that primary model tier. Net change after all independent steps is ${net.increase ? "+" : net.monthly ? "-" : ""}$${net.monthly.toFixed(2)}/mo.`
    : null;

  const reason = sensitive
    ? `Protected sensitive workload: kept ${currentModel.name} (${currentModel.providerName}), disabled smart routing and additional caching assumptions while preserving existing discounts.${net.monthly ? ` Eligible 24h batch savings on the current model account for $${net.monthly.toFixed(2)}/mo.` : ""}`
    : qualityWarning ?? (net.increase
    ? `Keeping ${currentModel.name} costs less. It meets your task tier but is outside the new plan options or has an existing discount. Only switch if the new constraints are required.`
    : shouldSwitch
    ? `${activeModel.name} is the lowest estimated eligible plan for ${line.taskType} at your selected quality floor.`
    : net.monthly ? `Keep ${activeModel.name} and apply the incremental savings shown in the breakdown.`
      : `Keep ${activeModel.name}. No lower-cost eligible plan was found under these assumptions.`);
  const topThreeOptions: ModelOptionSummary[] = eligible.slice(0, 3).map(option => ({
    modelId: option.model.id, source: option.model.source, name: option.model.name, providerName: option.model.providerName,
    qualityTier: option.model.taskSupport[line.taskType] ?? "cheapest",
    beforeRoutingCost: roundMoney(option.postBatchCost), monthlyCost: roundMoney(option.finalCost),
    routedTo: option.routedTo, tradeOff: option.model.tradeOff,
  }));
  return {
    eligibleCount: eligible.length, scope: line.scope ?? "all", sensitiveWorkload: sensitive, cacheNote,
    id: line.id, label: line.label, currentModel, recommendedModel: activeModel,
    currentMonthlyCost: baseline, optimizedMonthlyCost: optimized,
    monthlySavings: net.increase ? 0 : net.monthly,
    meterlineMonthlySavings: meterline,
    withMeterlineMonthlyCost: roundMoney(optimized - meterline),
    qualityWarning, reason, routingSplitNote, topThreeOptions,
    levers: {
      downgrade: roundMoney(baseline - switched),
      caching: roundMoney(switched - cached),
      batch: roundMoney(cached - batched),
      routing: roundMoney(batched - optimized),
      meterline,
    },
  };
}

export function calculateCostReport(lines: WorkloadLineInput[]): CostReport {
  const results = lines.map(line=>calculateLineCost(line));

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

  // Meterline bills the whole account. Distribute any fractional cents to the
  // largest remainders so that six small jobs cannot accumulate rounding drift.
  const subtotalCents = Math.round(optimizedMonthlySpend * 100);
  const discountCents = Math.round(subtotalCents * METERLINE_DISCOUNT);
  const allocations = results.map((line,i) => {
    const cents = Math.round(line.optimizedMonthlyCost * 100);
    const fifths = cents % 5;
    return { i, cents, fifths, share: (cents - fifths) / 5 };
  });
  const extra = discountCents - allocations.reduce((sum,v) => sum + v.share, 0);
  allocations.sort((a,b) => b.fifths - a.fifths || a.i - b.i).forEach((a,rank) => {
    const credit = a.share + Number(rank < extra);
    const line = results[a.i];
    line.levers.meterline = line.meterlineMonthlySavings = credit / 100;
    line.withMeterlineMonthlyCost = (a.cents - credit) / 100;
  });
  const meterlineMonthlySavings = discountCents / 100;
  const withMeterlineMonthlySpend = (subtotalCents - discountCents) / 100;
  const withMeterlineAnnualSavings = roundMoney(
    Math.max(0, currentMonthlySpend - withMeterlineMonthlySpend) * 12
  );

  const leverTotals = {
    downgrade: roundMoney(results.reduce((s, r) => s + r.levers.downgrade, 0)),
    caching: roundMoney(results.reduce((s, r) => s + r.levers.caching, 0)),
    batch: roundMoney(results.reduce((s, r) => s + r.levers.batch, 0)),
    routing: roundMoney(results.reduce((s, r) => s + r.levers.routing, 0)),
    meterline: meterlineMonthlySavings,
  };

  const savingsTier =
    optimizedMonthlySpend > currentMonthlySpend ? "quality_upgrade" :
    monthlySavings > 1000
      ? "high_savings"
      : monthlySavings < 50
        ? "already_efficient"
        : "standard";

  return {
    catalogDate: CATALOG_DATE,
    currentMonthlySpend,
    optimizedMonthlySpend,
    monthlySavings,
    annualSavings,
    meterlineMonthlySavings,
    withMeterlineMonthlySpend,
    withMeterlineAnnualSavings,
    savingsTier,
    leverTotals,
    lines: results,
  };
}
