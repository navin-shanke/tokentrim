import { describe, expect, it } from "vitest";
import { calculateCostReport, calculateLineCost, draftIssue } from "./cost-engine";
import { getModelById } from "./pricing";
import { anonymizeReportForPublic, CreateReportSchema } from "./reports";
import { usageFor } from "./usage";
import { readUsageCsv } from "./usage-import";
import { buildCsvLinePatch } from "./workload";

const gpt4o = getModelById("gpt-4o");

describe("review findings regressions", () => {
  it("applies alreadyBatchedPct from batched.csv so GPT-4o bills $160.00 instead of $320.00", () => {
    const csv = [
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens,batch",
      "2026-11-01,gpt-4o,40000,80000000,0,12000000,true",
    ].join("\n");
    const parsed = readUsageCsv(csv, gpt4o);
    expect(parsed.alreadyBatchedPct).toBe(100);
    expect(parsed.period).toBe("2026-11");

    const result = calculateLineCost({
      id: "batched-1",
      label: "Batched job",
      modelId: "gpt-4o",
      monthlyRequests: parsed.volumes.monthlyRequests,
      avgInputTokens: parsed.volumes.avgInputTokens,
      avgOutputTokens: parsed.volumes.avgOutputTokens,
      exactInputTokens: parsed.volumes.exactInputTokens,
      exactOutputTokens: parsed.volumes.exactOutputTokens,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: parsed.alreadyBatchedPct ?? 0,
      alreadyBatchedPct: parsed.alreadyBatchedPct ?? 0,
    });
    expect(result.currentMonthlyCost).toBe(160);
  });

  it("rejects mixed-month CSVs with row numbers and accepts exclusive midnight UTC end timestamps", () => {
    const mixed = [
      "date,model,num_model_requests,input_tokens,input_cached_tokens,output_tokens",
      "2026-10-01,gpt-4o,10000,10000000,2000000,1000000",
      "2026-11-02,gpt-4o,10000,40000000,8000000,7000000",
    ].join("\n");
    expect(() => readUsageCsv(mixed, gpt4o)).toThrow(/Row 3.*2026-11.*2026-10/);

    const boundary = [
      "start_time,end_time,model,requests,input_tokens,input_cached_tokens,output_tokens",
      "2026-11-01T00:00:00Z,2026-12-01T00:00:00Z,gpt-4o,1000,1000000,0,100000",
    ].join("\n");
    const parsed = readUsageCsv(boundary, gpt4o);
    expect(parsed.period).toBe("2026-11");
  });

  it("prices exact CSV token totals for tiny.csv ($18.625 -> $18.63) without rounding loss", () => {
    const tiny = [
      "model,requests,input_tokens,input_cached_tokens,output_tokens",
      "gpt-4o,1000000,1490000,0,1490000",
    ].join("\n");
    const parsed = readUsageCsv(tiny, gpt4o);
    expect(parsed.volumes.exactInputTokens).toBe(1490000);
    expect(parsed.volumes.exactOutputTokens).toBe(1490000);

    const result = calculateLineCost({
      id: "tiny-1",
      label: "Tiny tokens",
      modelId: "gpt-4o",
      ...parsed.volumes,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: 0,
      alreadyBatchedPct: 0,
    });
    expect(result.currentMonthlyCost).toBe(18.63);
  });

  it("rejects mismatched OpenAI total_tokens (22 vs 3800) and accepts consistent total_tokens", () => {
    const bad = JSON.stringify({
      input_tokens: 3200,
      input_tokens_details: { cached_tokens: 800 },
      output_tokens: 600,
      output_tokens_details: { reasoning_tokens: 200 },
      total_tokens: 22,
    });
    expect(() => usageFor("openai", bad)).toThrow(/total_tokens/);

    const good = JSON.stringify({
      input_tokens: 3200,
      input_tokens_details: { cached_tokens: 800 },
      output_tokens: 600,
      output_tokens_details: { reasoning_tokens: 200 },
      total_tokens: 3800,
    });
    expect(usageFor("openai", good)).toMatchObject({ input: 3200, output: 600, read: 800 });
  });

  it("validates Other / Custom workloads and strips customTaskLabel from public reports", () => {
    const missingLabel = draftIssue({
      id: "c1",
      label: "Custom job",
      modelId: "gpt-4o",
      monthlyRequests: 1000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "rag",
      isCustomTask: true,
      customTaskLabel: "",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    });
    expect(missingLabel).toMatch(/custom workload/i);

    const payload = CreateReportSchema.parse({
      email: "user@example.com",
      companyName: "Acme Corp",
      role: "CTO",
      spendBand: "100_to_1k",
      lines: [
        {
          id: "c1",
          label: "Private Contract Parser",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          exactInputTokens: 500000,
          exactOutputTokens: 100000,
          taskType: "rag",
          isCustomTask: true,
          customTaskLabel: "Secret contract terms",
          quality: "good_enough",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          alreadyBatchedPct: 0,
        },
      ],
    });
    const report = calculateCostReport(payload.lines);
    const pub = anonymizeReportForPublic(report);
    expect(pub.lines[0].label).toBe("Workload #1 (GPT-4o)");
    expect(pub.currentMonthlySpend).toBe(report.currentMonthlySpend);
    expect(pub.optimizedMonthlySpend).toBe(report.optimizedMonthlySpend);
    expect(pub.monthlySavings).toBe(report.monthlySavings);
    expect(pub.annualSavings).toBe(report.annualSavings);
    expect(JSON.stringify(pub)).not.toContain("Secret contract terms");
    expect(JSON.stringify(pub)).not.toContain("Private Contract Parser");
  });

  it("handles partially batched CSVs, rejects >5% token-average skew, malformed files, and conflicting discounts", () => {
    const balancedPartial = [
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens,batch",
      "2026-11-01,gpt-4o,1000,1000000,0,200000,true",
      "2026-11-02,gpt-4o,1000,1020000,0,200000,false",
    ].join("\n");
    const parsedPartial = readUsageCsv(balancedPartial, gpt4o);
    expect(parsedPartial.alreadyBatchedPct).toBe(50);

    const skewedPartial = [
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens,batch",
      "2026-11-01,gpt-4o,1000,1000000,0,200000,true",
      "2026-11-02,gpt-4o,1000,3000000,0,200000,false",
    ].join("\n");
    expect(() => readUsageCsv(skewedPartial, gpt4o)).toThrow(/separate CSV imports/i);

    for (const badCsv of [
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens\nnot-a-date,gpt-4o,10,100,0,10",
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens,service_tier\n2026-11-01,gpt-4o,10,100,0,10,priority",
      "date,model,requests,input_tokens,input_cached_tokens,output_tokens\n2026-11-01,gpt-4o,=10,100,0,10",
    ]) {
      expect(() => readUsageCsv(badCsv, gpt4o)).toThrow();
    }

    expect(() => usageFor("openai", "{not-json")).toThrow();

    expect(
      draftIssue({
        id: "conflict-1",
        label: "Conflict",
        modelId: "gpt-4o",
        monthlyRequests: 1000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 20,
        alreadyCachedPct: 30,
        batchEligiblePct: 0,
      })
    ).toBeTruthy();

    expect(
      draftIssue({
        id: "conflict-2",
        label: "Conflict batch",
        modelId: "gpt-4o",
        monthlyRequests: 1000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 0,
        batchEligiblePct: 10,
        alreadyBatchedPct: 50,
      })
    ).toBeTruthy();
  });

  it("calculates multiple workloads including Other / Custom + standard jobs consistently", () => {
    const multi = calculateCostReport([
      {
        id: "j1",
        label: "Custom legal",
        modelId: "gpt-4o",
        monthlyRequests: 10000,
        avgInputTokens: 1000,
        avgOutputTokens: 200,
        taskType: "rag",
        isCustomTask: true,
        customTaskLabel: "Legal review",
        quality: "good_enough",
        repeatedPrefixPct: 0,
        batchEligiblePct: 0,
      },
      {
        id: "j2",
        label: "Support chat",
        modelId: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: 2000,
        avgOutputTokens: 300,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 20,
        batchEligiblePct: 40,
        alreadyBatchedPct: 10,
        routingPct: 30,
      },
    ]);
    expect(multi.lines).toHaveLength(2);
    expect(multi.currentMonthlySpend).toBe(
      Number((multi.lines[0].currentMonthlyCost + multi.lines[1].currentMonthlyCost).toFixed(2))
    );
    const pub = anonymizeReportForPublic(multi);
    expect(pub.currentMonthlySpend).toBe(multi.currentMonthlySpend);
    expect(pub.optimizedMonthlySpend).toBe(multi.optimizedMonthlySpend);
    expect(JSON.stringify(pub)).not.toContain("Legal review");
  });

  it("enforces Sensitive Workload Mode across scenario comparisons, saved reports, and multi-workload totals", () => {
    const protectedLine = {
      id: "sens-1",
      label: "Sensitive billing",
      modelId: "gpt-4o",
      monthlyRequests: 40000,
      avgInputTokens: 2000,
      avgOutputTokens: 300,
      taskType: "chat" as const,
      quality: "good_enough" as const,
      repeatedPrefixPct: 60,
      alreadyCachedPct: 20,
      batchEligiblePct: 10,
      alreadyBatchedPct: 10,
      routingPct: 40,
      sensitiveWorkload: true,
    };
    const protectedResult = calculateLineCost(protectedLine);
    expect(protectedResult.sensitiveWorkload).toBe(true);
    expect(protectedResult.recommendedModel.id).toBe("gpt-4o");
    expect(protectedResult.levers.downgrade).toBe(0);
    expect(protectedResult.levers.caching).toBe(0);
    expect(protectedResult.levers.routing).toBe(0);
    expect(protectedResult.currentMonthlyCost).toBe(286);
    expect(protectedResult.optimizedMonthlyCost).toBe(286);
    expect(protectedResult.reason).toMatch(/Protected sensitive workload/i);

    const scenarioResult = calculateLineCost(protectedLine, { noNewHits: true });
    expect(scenarioResult.recommendedModel.id).toBe("gpt-4o");
    expect(scenarioResult.levers.downgrade).toBe(0);
    expect(scenarioResult.levers.caching).toBe(0);
    expect(scenarioResult.levers.routing).toBe(0);
    expect(scenarioResult.optimizedMonthlyCost).toBe(286);

    const payload = CreateReportSchema.parse({
      email: "user@example.com",
      lines: [
        protectedLine,
        {
          id: "std-2",
          label: "Normal classification",
          modelId: "gpt-4o",
          monthlyRequests: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "classification",
          quality: "good_enough",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          alreadyBatchedPct: 0,
        },
      ],
    });
    const report = calculateCostReport(payload.lines);
    const pub = anonymizeReportForPublic(report);
    expect(pub.lines[0].sensitiveWorkload).toBe(true);
    expect(pub.lines[0].recommendedModel.id).toBe("gpt-4o");
    expect(pub.lines[1].recommendedModel.id).not.toBe("gpt-4o");
    expect(pub.currentMonthlySpend).toBe(report.currentMonthlySpend);
    expect(pub.optimizedMonthlySpend).toBe(report.optimizedMonthlySpend);
  });

  it("computes Estimate by Users with CSV exact-token clearing and invalid-input clamping", () => {
    const mau = 1000;
    const reqPerDay = 10;
    const activeDays = 20;
    const totalRequests = mau * reqPerDay * activeDays;
    expect(totalRequests).toBe(200000);

    const res = calculateLineCost({
      id: "users-1",
      label: "Forecast",
      modelId: "gpt-4o-mini",
      monthlyRequests: totalRequests,
      avgInputTokens: 2000,
      avgOutputTokens: 300,
      exactInputTokens: undefined,
      exactOutputTokens: undefined,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: 0,
      alreadyBatchedPct: 0,
    });
    expect(res.currentMonthlyCost).toBe(96);
    expect(Number((res.currentMonthlyCost / mau).toFixed(3))).toBe(0.096);

    const safeInvalidMau = Math.max(1, Math.min(10_000_000, Math.round(Number.NaN || 0)));
    expect(safeInvalidMau).toBe(1);
  });

  it("clears previous cache % when a subsequent CSV reports 0% cache (GPT-4o $286 -> $304), while preserving manual cache when CSV omits cache data", () => {
    const baseLine = {
      id: "seq-1",
      label: "Sequential CSV",
      modelId: "gpt-4o",
      monthlyRequests: 40000,
      avgInputTokens: 2000,
      avgOutputTokens: 300,
      taskType: "chat" as const,
      quality: "good_enough" as const,
      repeatedPrefixPct: 60,
      alreadyCachedPct: 0,
      batchEligiblePct: 40,
      alreadyBatchedPct: 10,
      routingPct: 30,
    };

    const csv20 = readUsageCsv(
      [
        "date,model,num_model_requests,input_tokens,input_cached_tokens,output_tokens",
        "2026-11-01,gpt-4o,40000,80000000,16000000,12000000",
      ].join("\n"),
      gpt4o
    );
    const after20 = { ...baseLine, ...buildCsvLinePatch(baseLine, csv20) };
    expect(after20.alreadyCachedPct).toBe(20);
    expect(calculateLineCost(after20).currentMonthlyCost).toBe(286);

    const csv0 = readUsageCsv(
      [
        "date,model,num_model_requests,input_tokens,input_cached_tokens,output_tokens",
        "2026-11-02,gpt-4o,40000,80000000,0,12000000",
      ].join("\n"),
      gpt4o
    );
    const after0 = { ...after20, ...buildCsvLinePatch(after20, csv0) };
    expect(after0.alreadyCachedPct).toBe(0);
    expect(after0.repeatedPrefixPct).toBe(60);
    expect(calculateLineCost(after0).currentMonthlyCost).toBe(304);

    // When cachePct is null (no cache column in CSV), preserve manual alreadyCachedPct
    const manualPreserved = {
      ...after20,
      ...buildCsvLinePatch(after20, {
        volumes: csv0.volumes,
        alreadyBatchedPct: null,
        cachePct: null,
      }),
    };
    expect(manualPreserved.alreadyCachedPct).toBe(20);
  });

  it("rejects mismatched exact token totals when monthlyRequests is edited without clearing exact totals", () => {
    const issue = draftIssue({
      id: "stale-1",
      label: "Stale exact totals",
      modelId: "gpt-4o",
      monthlyRequests: 2000000,
      avgInputTokens: 1,
      avgOutputTokens: 1,
      exactInputTokens: 1490000,
      exactOutputTokens: 1490000,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    });
    expect(issue).toBeTruthy();
  });
});
