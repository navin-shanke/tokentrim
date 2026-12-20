import { describe, expect, it } from "vitest";
import { MODELS, PROVIDERS } from "./pricing";
import { calculateCostReport, calculateLineCost } from "./cost-engine";

describe("pricing catalog", () => {
  it("covers three distinct active models per provider family", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(6);
    for (const provider of PROVIDERS) {
      const tiers = new Set(
        MODELS.filter((m) => m.provider === provider.id && !m.baselineOnly).map((m) => m.tier)
      );
      expect(new Set(MODELS.filter(m=>m.provider===provider.id && !m.baselineOnly).map(m=>m.id)).size).toBeGreaterThanOrEqual(3);
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid")).toBe(true);
      expect(tiers.has("smallest")).toBe(true);
    }
  });
});

describe("deterministic cost engine", () => {
  it("calculates exact baseline monthly spend from published per-token prices", () => {
    const res = calculateLineCost({
      id: "t1",
      label: "Support chat",
      modelId: "gpt-4o", // $2.50 in / $10.00 out per 1M
      monthlyRequests: 100_000,
      avgInputTokens: 1_000, // 100M input = $250
      avgOutputTokens: 500, // 50M output = $500
      taskType: "chat",
      quality: "frontier",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    });
    expect(res.currentMonthlyCost).toBe(750);
  });

  it("never double-counts levers and applies caching on the downgraded model, not the old one", () => {
    const res = calculateLineCost({
      id: "t2",
      label: "Nightly ticket tagger",
      modelId: "gpt-4o",
      monthlyRequests: 200_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification",
      quality: "cheapest",
      repeatedPrefixPct: 50,
      batchEligiblePct: 100,
    });

    const independentLeverSum =
      res.levers.downgrade +
      res.levers.caching +
      res.levers.batch +
      res.levers.routing;

    // Independent savings must match baseline minus optimizedMonthlyCost (within $0.05 rounding tolerance)
    expect(
      Math.abs(res.currentMonthlyCost - res.optimizedMonthlyCost - independentLeverSum)
    ).toBeLessThanOrEqual(0.05);

    // Meterline discount is separated cleanly from independent optimization savings
    expect(
      Math.abs(res.optimizedMonthlyCost - res.withMeterlineMonthlyCost - res.meterlineMonthlySavings)
    ).toBeLessThanOrEqual(0.02);

    // Since 100% is batch-eligible, routing must be $0 (no double-counting)
    expect(res.levers.routing).toBe(0);
    // Caching must be small because it applies to the downgraded model (under $0.10/M), not GPT-4o ($2.50/1M)
    expect(res.levers.caching).toBeLessThan(10);
  });

  it("respects frontier quality floor and does not recommend ultra-cheap models for frontier code", () => {
    const res = calculateLineCost({
      id: "t3",
      label: "PR code reviewer",
      modelId: "claude-opus-5.5",
      monthlyRequests: 10_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "code",
      routingPct: 40,
      quality: "frontier",
      repeatedPrefixPct: 30,
      batchEligiblePct: 0,
    });

    expect(["gpt-oss-20b", "gemini-3.5-flash-lite"]).not.toContain(
      res.recommendedModel.id
    );
    expect(res.recommendedModel.taskSupport.code).toBe("frontier");
    expect(res.routingSplitNote).toContain("keep 60% critical reasoning on");
  });

  it("avoids double-counting existing provider cache hits (alreadyCachedPct)", () => {
    const res = calculateLineCost({
      id: "t4",
      label: "Subagent loop",
      modelId: "claude-sonnet-5.5",
      monthlyRequests: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      taskType: "agentic",
      quality: "frontier",
      repeatedPrefixPct: 60,
      alreadyCachedPct: 60,
      batchEligiblePct: 0,
    });

    expect(res.levers.caching).toBe(0);
  });

  it("returns top three eligible model options sorted by monthly cost", () => {
    const res = calculateLineCost({
      id: "t5",
      label: "RAG assistant",
      modelId: "gpt-4o",
      monthlyRequests: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 300,
      taskType: "rag",
      quality: "good_enough",
      repeatedPrefixPct: 40,
      batchEligiblePct: 0,
    });

    expect(res.topThreeOptions).toHaveLength(3);
    expect(res.topThreeOptions[0].monthlyCost).toBeLessThanOrEqual(
      res.topThreeOptions[1].monthlyCost
    );
    expect(res.topThreeOptions[1].monthlyCost).toBeLessThanOrEqual(
      res.topThreeOptions[2].monthlyCost
    );
  });

  it("classifies high-savings (>$1,000/mo) and already-efficient (<$50/mo) reports honestly", () => {
    const high = calculateCostReport([
      {
        id: "h1",
        label: "Heavy bot",
        modelId: "claude-opus-5.5",
        monthlyRequests: 500_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 400,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 50,
        batchEligiblePct: 0,
      },
    ]);
    expect(high.savingsTier).toBe("high_savings");

    const low = calculateCostReport([
      {
        id: "l1",
        label: "Tiny hobby job",
        modelId: "gpt-4o-mini",
        monthlyRequests: 5_000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 0,
        batchEligiblePct: 0,
      },
    ]);
    expect(low.savingsTier).toBe("already_efficient");
  });

  it("handles zero or invalid negative token inputs safely without NaN", () => {
    const res = calculateLineCost({
      id: "z1",
      label: "Empty line",
      modelId: "gpt-4o",
      monthlyRequests: 0,
      avgInputTokens: -100,
      avgOutputTokens: 0,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 120,
      batchEligiblePct: -10,
    });

    expect(Number.isNaN(res.currentMonthlyCost)).toBe(false);
    expect(res.currentMonthlyCost).toBe(0);
    expect(res.optimizedMonthlyCost).toBe(0);
  });

  it("warns explicitly and recommends an eligible model when current model is below requested quality floor", () => {
    const res = calculateLineCost({
      id: "q1",
      label: "Under-tiered code bot",
      modelId: "gpt-4o-mini",
      monthlyRequests: 20_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 400,
      taskType: "code",
      routingPct: 40,
      quality: "frontier",
      repeatedPrefixPct: 30,
      batchEligiblePct: 0,
    });

    expect(res.qualityWarning).not.toBeNull();
    expect(res.recommendedModel.taskSupport.code).toBe("frontier");
    // Recommended frontier model (DeepSeek V4 Pro) costs more than gpt-4o-mini, so optimized cost reflects the upgrade
    expect(res.optimizedMonthlyCost).toBeGreaterThan(res.currentMonthlyCost);
    expect(res.levers.downgrade).toBeLessThan(0);
    expect(res.monthlySavings).toBe(0);
  });

  it("reconciles recommendedModel and optimizedMonthlyCost on quality-floor upgrades and post-cache ranking", () => {
    const upgrade = calculateLineCost({
      id: "u1",
      label: "Under-tiered chat", routingPct: 40,
      modelId: "gpt-oss-20b",
      monthlyRequests: 40_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "chat",
      quality: "frontier",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    });
    expect(upgrade.recommendedModel.id).toBe("deepseek-v4-pro");
    expect(upgrade.topThreeOptions[0].beforeRoutingCost).toBe(184.8);
    expect(upgrade.topThreeOptions[0].monthlyCost).toBe(112.29);
    expect(upgrade.levers.downgrade).toBe(-164);
    expect(upgrade.levers.routing).toBe(72.51);
    expect(upgrade.optimizedMonthlyCost).toBe(112.29);
    expect(upgrade.monthlySavings).toBe(0);

    const postCacheRank = calculateLineCost({
      id: "pc1",
      label: "High-cache frontier classification",
      modelId: "gpt-4o",
      monthlyRequests: 40_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "classification",
      quality: "frontier",
      repeatedPrefixPct: 95,
      batchEligiblePct: 0,
    });
    expect(postCacheRank.recommendedModel.id).toBe("deepseek-v4-pro");
    expect(postCacheRank.optimizedMonthlyCost).toBe(87.82);
  });

  it("produces non-zero context/ops smart routing savings on flagship reasoning workloads", () => {
    const res = calculateLineCost({
      id: "r1",
      label: "Flagship coding assistant",
      modelId: "claude-opus-5.5",
      monthlyRequests: 30_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 500,
      taskType: "code",
      routingPct: 40,
      quality: "frontier",
      repeatedPrefixPct: 40,
      batchEligiblePct: 0,
    });

    expect(res.levers.routing).toBeGreaterThan(0);
    expect(res.routingSplitNote).toContain("context-reading & ops");
  });
});
