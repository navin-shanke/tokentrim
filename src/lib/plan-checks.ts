import { calculateLineCost, type WorkloadLineInput } from "./cost-engine";

/** Private comparisons use cents, never adjust the audited report or its share payload. */
export function invoiceGap(text:string, estimate:number) {
  if(!/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(text.trim())) return null;
  const delta=Math.round(Number(text)*100)-Math.round(estimate*100);
  return {amount:Math.abs(delta)/100, direction:delta>0?"above":delta<0?"below":"equal"};
}

export function scenarioFor(line:WorkloadLineInput, newCache:number, newBatch:number, easy:number) {
  for (const n of [newCache,newBatch,easy])
    if(!Number.isFinite(n)||n<0||n>100) throw new Error("Use percentages from zero through 100.");
  const oldCache=line.alreadyCachedPct??0;
  const oldBatch=line.alreadyBatchedPct??0;
  // Control only incremental opportunities, never take existing coverage away.
  const blend=(paid:number,ceiling:number,part:number)=>part===100?ceiling:paid+(ceiling-paid)*part/100;
  return calculateLineCost({...line,
    repeatedPrefixPct:blend(oldCache,line.repeatedPrefixPct,newCache),
    batchEligiblePct:blend(oldBatch,line.batchEligiblePct,newBatch),
    routingPct:(line.routingPct??0)*easy/100
  }, {noNewHits:newCache===0});
}
export function compareTrials(count:number,oldPass:number,newPass:number,oldCost:number,newCost:number) {
  if(![count,oldPass,newPass].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000)
      || !count || oldPass>count || newPass>count ||
      ![oldCost,newCost].every(n=>Number.isFinite(n)&&n>=0&&n<=1e9)) return null;
  const oldUnit=oldPass?oldCost/oldPass:null, newUnit=newPass?newCost/newPass:null;
  const status=!newPass?"No accepted proposed answers":newPass<oldPass?"Fewer acceptable answers":
    oldUnit===null?"No accepted baseline answers":newUnit!==null&&newUnit<oldUnit?"Lower cost per accepted answer":
    newUnit===oldUnit?"Equal cost per accepted answer":"Higher cost per accepted answer";
  return {oldUnit,newUnit,status};
}

export interface OutcomeTrial {
  tasks: number;
  accepted: number;
  apiSpend: number;
  toolSpend: number;
  retries?: number;
  latencyMs?: number;
}

export interface OutcomeCostResult {
  totalCost: number;
  successRate: number;
  costPerAttemptedTask: number;
  costPerSuccessfulTask: number | null;
  retriesPerTask: number | null;
  latencyMs: number | null;
}

export function calculateOutcomeCost(trial: OutcomeTrial): OutcomeCostResult | null {
  const { tasks, accepted, apiSpend, toolSpend, retries, latencyMs } = trial;

  if (
    !Number.isSafeInteger(tasks) ||
    tasks <= 0 ||
    tasks > 1_000_000 ||
    !Number.isSafeInteger(accepted) ||
    accepted < 0 ||
    accepted > tasks ||
    !Number.isFinite(apiSpend) ||
    apiSpend < 0 ||
    apiSpend > 1e9 ||
    !Number.isFinite(toolSpend) ||
    toolSpend < 0 ||
    toolSpend > 1e9 ||
    (retries !== undefined && (!Number.isSafeInteger(retries) || retries < 0 || retries > 10_000_000)) ||
    (latencyMs !== undefined && (!Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > 3_600_000))
  ) {
    return null;
  }

  const totalCost = apiSpend + toolSpend;
  if (!Number.isFinite(totalCost)) return null;

  return {
    totalCost,
    successRate: (accepted / tasks) * 100,
    costPerAttemptedTask: totalCost / tasks,
    costPerSuccessfulTask: accepted > 0 ? totalCost / accepted : null,
    retriesPerTask: retries === undefined ? null : retries / tasks,
    latencyMs: latencyMs ?? null,
  };
}

export function compareOutcomeCosts(currentTrial: OutcomeTrial, proposedTrial: OutcomeTrial) {
  const current = calculateOutcomeCost(currentTrial);
  const proposed = calculateOutcomeCost(proposedTrial);
  if (!current || !proposed) return null;

  const canCompareEffective =
    current.costPerSuccessfulTask !== null &&
    current.costPerSuccessfulTask > 0 &&
    proposed.costPerSuccessfulTask !== null;

  const effectiveDiffPct = canCompareEffective
    ? ((current.costPerSuccessfulTask! - proposed.costPerSuccessfulTask!) /
        current.costPerSuccessfulTask!) *
      100
    : null;

  const zeroAccepted =
    current.costPerSuccessfulTask === null || proposed.costPerSuccessfulTask === null;

  const lowerApiHigherEffective =
    proposedTrial.apiSpend < currentTrial.apiSpend &&
    current.costPerSuccessfulTask !== null &&
    proposed.costPerSuccessfulTask !== null &&
    proposed.costPerSuccessfulTask > current.costPerSuccessfulTask;

  const lowerSuccessRate = proposed.successRate < current.successRate;

  const latencyDeltaMs =
    current.latencyMs !== null &&
    proposed.latencyMs !== null &&
    proposed.latencyMs > current.latencyMs
      ? proposed.latencyMs - current.latencyMs
      : null;

  return {
    current,
    proposed,
    effectiveDiffPct,
    zeroAccepted,
    lowerApiHigherEffective,
    lowerSuccessRate,
    latencyDeltaMs,
  };
}
