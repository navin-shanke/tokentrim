import { describe, expect, it } from "vitest";
import { calculateOutcomeCost, compareOutcomeCosts, compareTrials } from "./plan-checks";

describe("Effective cost per successful task (outcome-cost comparison)", () => {
  it("Test case 1: detects 18.75% higher effective cost despite lower API spend, plus lower success rate and latency delta", () => {
    const res = compareOutcomeCosts(
      { tasks: 100, accepted: 95, apiSpend: 2, toolSpend: 0, retries: 20, latencyMs: 800 },
      { tasks: 100, accepted: 80, apiSpend: 1.5, toolSpend: 0.5, retries: 60, latencyMs: 1200 }
    );
    expect(res).not.toBeNull();
    expect(res!.current.totalCost).toBe(2);
    expect(res!.current.costPerSuccessfulTask).toBeCloseTo(2 / 95, 8); // $0.02105263
    expect(res!.proposed.totalCost).toBe(2);
    expect(res!.proposed.costPerSuccessfulTask).toBeCloseTo(0.025, 8);
    expect(res!.effectiveDiffPct).toBeCloseTo(-18.75, 6); // 18.75% HIGHER
    expect(res!.lowerApiHigherEffective).toBe(true);
    expect(res!.lowerSuccessRate).toBe(true);
    expect(res!.latencyDeltaMs).toBe(400);
    expect(res!.zeroAccepted).toBe(false);
  });

  it("Test case 2: sums API + external tool spend without multiplying by retries", () => {
    const out = calculateOutcomeCost({
      tasks: 100,
      accepted: 100,
      apiSpend: 10,
      toolSpend: 2,
      retries: 30,
    });
    expect(out).not.toBeNull();
    expect(out!.totalCost).toBe(12);
    expect(out!.costPerSuccessfulTask).toBe(0.12);
    expect(out!.retriesPerTask).toBeCloseTo(0.3, 6);
    expect(out!.latencyMs).toBeNull();
  });

  it("handles zero accepted tasks, zero API spend, zero tool costs, and missing optional fields without NaN/Infinity", () => {
    const zeroAccepted = compareOutcomeCosts(
      { tasks: 50, accepted: 40, apiSpend: 1, toolSpend: 0 },
      { tasks: 50, accepted: 0, apiSpend: 1, toolSpend: 0 }
    );
    expect(zeroAccepted).not.toBeNull();
    expect(zeroAccepted!.proposed.costPerSuccessfulTask).toBeNull();
    expect(zeroAccepted!.effectiveDiffPct).toBeNull();
    expect(zeroAccepted!.zeroAccepted).toBe(true);
    expect(zeroAccepted!.proposed.retriesPerTask).toBeNull();
    expect(zeroAccepted!.proposed.latencyMs).toBeNull();

    const free = calculateOutcomeCost({ tasks: 10, accepted: 10, apiSpend: 0, toolSpend: 0 });
    expect(free).toEqual({
      totalCost: 0,
      successRate: 100,
      costPerAttemptedTask: 0,
      costPerSuccessfulTask: 0,
      retriesPerTask: null,
      latencyMs: null,
    });
    expect(Number.isFinite(free!.costPerSuccessfulTask!)).toBe(true);
  });

  it("rejects negative values, accepted > tasks, and invalid counts", () => {
    expect(calculateOutcomeCost({ tasks: 0, accepted: 0, apiSpend: 1, toolSpend: 0 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 11, apiSpend: 1, toolSpend: 0 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: -1, apiSpend: 1, toolSpend: 0 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 5, apiSpend: -0.01, toolSpend: 0 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 5, apiSpend: 1, toolSpend: -1 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 5, apiSpend: 1, toolSpend: 0, retries: -1 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 5, apiSpend: 1, toolSpend: 0, latencyMs: -5 })).toBeNull();
    expect(calculateOutcomeCost({ tasks: 10, accepted: 5, apiSpend: Number.NaN, toolSpend: 0 })).toBeNull();
  });

  it("handles identical models, cheaper-with-lower-success, very small fractional costs, and backwards-compatible compareTrials", () => {
    const identical = compareOutcomeCosts(
      { tasks: 100, accepted: 90, apiSpend: 3, toolSpend: 1, retries: 10, latencyMs: 500 },
      { tasks: 100, accepted: 90, apiSpend: 3, toolSpend: 1, retries: 10, latencyMs: 500 }
    );
    expect(identical!.effectiveDiffPct).toBe(0);
    expect(identical!.lowerApiHigherEffective).toBe(false);
    expect(identical!.lowerSuccessRate).toBe(false);
    expect(identical!.latencyDeltaMs).toBeNull();

    const cheaperLowerQuality = compareOutcomeCosts(
      { tasks: 100, accepted: 98, apiSpend: 5, toolSpend: 0 },
      { tasks: 100, accepted: 70, apiSpend: 2, toolSpend: 0 }
    );
    expect(cheaperLowerQuality!.lowerSuccessRate).toBe(true);
    expect(cheaperLowerQuality!.effectiveDiffPct!).toBeGreaterThan(0);

    const micro = calculateOutcomeCost({ tasks: 10000, accepted: 10000, apiSpend: 0.005, toolSpend: 0.005 });
    expect(micro!.costPerSuccessfulTask).toBeCloseTo(0.000001, 9);

    expect(compareTrials(10, 9, 7, 9, 3.5)?.status).toBe("Fewer acceptable answers");
  });
});
