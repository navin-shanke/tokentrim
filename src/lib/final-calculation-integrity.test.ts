import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateCostReport, calculateLineCost, draftIssue, type WorkloadLineInput } from "./cost-engine";
import { parseAndValidateIntakeJson } from "./intake";
import { getModelById } from "./pricing";
import {
  ReportLineSchema,
  createAndSaveReport,
  resetReportQuotaForTest,
  sendReportEmail,
  toPublicReportView,
} from "./reports";
import { readUsageCsv } from "./usage-import";
import { buildCsvLinePatch, sanitizeLine } from "./workload";

const gpt63Astra = getModelById("gpt-6.3-astra");
const gpt4o = getModelById("gpt-4o");

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetReportQuotaForTest();
});

describe("Fix 1 — Mixed long-context CSV pricing", () => {
  it("rejects mixed pricing tiers in a single CSV and reconciles separate imports to $650.00/mo", () => {
    const mixedCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-6.3-astra,100,20000000,100000,0,false,2026-11-01",
      "gpt-6.3-astra,100,30000000,100000,0,false,2026-11-02",
    ].join("\n");

    expect(() => readUsageCsv(mixedCsv, gpt63Astra)).toThrow(
      "This file contains requests across different pricing tiers. Import each pricing tier as a separate workload to avoid inaccurate cost estimates."
    );

    const row1Csv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-6.3-astra,100,20000000,100000,0,false,2026-11-01",
    ].join("\n");
    const row2Csv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-6.3-astra,100,30000000,100000,0,false,2026-11-02",
    ].join("\n");

    const p1 = readUsageCsv(row1Csv, gpt63Astra);
    const p2 = readUsageCsv(row2Csv, gpt63Astra);

    const baseLine: WorkloadLineInput = {
      id: "l1",
      label: "Astra job",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 1,
      avgInputTokens: 1,
      avgOutputTokens: 1,
      taskType: "chat",
      quality: "frontier",
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: 0,
      alreadyBatchedPct: 0,
      routingPct: 0,
    };

    const line1: WorkloadLineInput = {
      ...baseLine,
      id: "astra-std",
      label: "Astra standard",
      ...p1.volumes,
    };
    const line2: WorkloadLineInput = {
      ...baseLine,
      id: "astra-long",
      label: "Astra long",
      ...p2.volumes,
    };

    const r1 = calculateLineCost(line1);
    const r2 = calculateLineCost(line2);
    expect(r1.currentMonthlyCost).toBe(164);
    expect(r2.currentMonthlyCost).toBe(486);

    const combined = calculateCostReport([line1, line2]);
    expect(combined.currentMonthlySpend).toBe(650);
  });

  it("rejects CSV rows that cross another active comparison candidate's long-context threshold", () => {
    const candidateCrossCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-6.3-astra,100,8000000,100000,0,false,2026-11-01",
      "gpt-6.3-astra,100,12000000,100000,0,false,2026-11-02",
    ].join("\n");
    expect(() => readUsageCsv(candidateCrossCsv, gpt63Astra)).toThrow(
      /different pricing tiers/i
    );
  });
});

describe("Fix 2 — Mixed cache and batch accounting", () => {
  it("rejects mixed sync cache + uncached batch CSV and reconciles separate lines to $199.40/mo", () => {
    const mixedBatchCacheCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,10000,40000000,5000000,20480000,false,2026-11-01",
      "gpt-4o,10000,40000000,5000000,0,true,2026-11-02",
    ].join("\n");

    expect(() => readUsageCsv(mixedBatchCacheCsv, gpt4o)).toThrow(
      "Batched and real-time requests have different cache usage. Import them separately for accurate pricing."
    );

    const syncCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,10000,40000000,5000000,20480000,false,2026-11-01",
    ].join("\n");
    const batchCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,10000,40000000,5000000,0,true,2026-11-02",
    ].join("\n");

    const syncParsed = readUsageCsv(syncCsv, gpt4o);
    const batchParsed = readUsageCsv(batchCsv, gpt4o);

    const base = {
      modelId: "gpt-4o",
      monthlyRequests: 1,
      avgInputTokens: 1,
      avgOutputTokens: 1,
      taskType: "chat" as const,
      quality: "good_enough" as const,
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: 0,
      alreadyBatchedPct: 0,
      routingPct: 0,
    };

    const syncLine: WorkloadLineInput = {
      ...base,
      id: "sync-line",
      label: "Sync cached",
      ...buildCsvLinePatch(base, syncParsed),
    };
    const batchLine: WorkloadLineInput = {
      ...base,
      id: "batch-line",
      label: "Batch uncached",
      ...buildCsvLinePatch(base, batchParsed),
    };

    expect(calculateLineCost(syncLine).currentMonthlyCost).toBe(124.4);
    expect(calculateLineCost(batchLine).currentMonthlyCost).toBe(75);
    expect(calculateCostReport([syncLine, batchLine]).currentMonthlySpend).toBe(199.4);
  });
});

describe("Fix 3 & Fix 4 — Measured cache >95% & exact imported token totals", () => {
  it("preserves 98.75% measured cache and bills $179.60/mo, handles 0/20/95/100/101 boundaries, and resets on zero-cache CSV", () => {
    const highCacheCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,10000,102400000,5000000,101120000,false,2026-11-01",
    ].join("\n");

    const parsed = readUsageCsv(highCacheCsv, gpt4o);
    expect(parsed.cachePct).toBeCloseTo(98.75, 4);

    const patch = buildCsvLinePatch({ batchEligiblePct: 0, repeatedPrefixPct: 0 }, parsed);
    expect(patch.alreadyCachedPct).toBeCloseTo(98.75, 4);
    expect(patch.repeatedPrefixPct).toBeCloseTo(98.75, 4);

    const line: WorkloadLineInput = {
      id: "high-cache",
      label: "High cache",
      modelId: "gpt-4o",
      monthlyRequests: 10000,
      avgInputTokens: 10240,
      avgOutputTokens: 500,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPct: 0,
      alreadyCachedPct: 0,
      batchEligiblePct: 0,
      alreadyBatchedPct: 0,
      routingPct: 0,
      ...patch,
    };

    expect(draftIssue(line)).toBeNull();
    expect(calculateLineCost(line).currentMonthlyCost).toBe(179.6);

    // 0%, 20%, 95%, 100% valid; 101% and negative rejected
    for (const pct of [0, 20, 95, 100]) {
      const candidate = { ...line, repeatedPrefixPct: pct, alreadyCachedPct: pct };
      expect(draftIssue(candidate)).toBeNull();
      expect(ReportLineSchema.safeParse(candidate).success).toBe(true);
    }
    expect(draftIssue({ ...line, repeatedPrefixPct: 101, alreadyCachedPct: 101 })).toMatch(/100%/);
    expect(draftIssue({ ...line, repeatedPrefixPct: 100, alreadyCachedPct: -1 })).toMatch(/0%/);
    expect(ReportLineSchema.safeParse({ ...line, repeatedPrefixPct: 101, alreadyCachedPct: 101 }).success).toBe(false);

    // Subsequent zero-cache CSV resets previous 98.75% cache
    const zeroCacheCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,10000,102400000,5000000,0,false,2026-11-02",
    ].join("\n");
    const zeroParsed = readUsageCsv(zeroCacheCsv, gpt4o);
    const resetPatch = buildCsvLinePatch(
      { batchEligiblePct: 0, repeatedPrefixPct: patch.repeatedPrefixPct! },
      zeroParsed
    );
    expect(resetPatch.alreadyCachedPct).toBe(0);
  });

  it("preserves exact imported token totals in public report views without leaking private labels", async () => {
    const tinyCsv = [
      "model,requests,input_tokens,output_tokens,input_cached_tokens,batch,date",
      "gpt-4o,1000000,1490000,1490000,0,false,2026-11-01",
    ].join("\n");
    const parsed = readUsageCsv(tinyCsv, gpt4o);
    const line = sanitizeLine(
      {
        label: "Secret Client Tiny Job",
        modelId: "gpt-4o",
        ...parsed.volumes,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 0,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
        alreadyBatchedPct: 0,
        routingPct: 0,
      },
      0
    );

    expect(calculateLineCost(line).currentMonthlyCost).toBe(18.63);
    const { record } = await createAndSaveReport({
      email: "private@example.com",
      companyName: "Secret Corp",
      role: "CTO",
      spendBand: "1k_to_10k" as const,
      alertOnly: false,
      lines: [{ ...line, scope: "all" as const, alreadyCachedPct: line.alreadyCachedPct ?? 0, alreadyBatchedPct: line.alreadyBatchedPct ?? 0, routingPct: line.routingPct ?? 0 }],
    });
    const pub = toPublicReportView(record);
    expect(pub.volumes[0].exactInputTokens).toBe(1490000);
    expect(pub.volumes[0].exactOutputTokens).toBe(1490000);
    expect(JSON.stringify(pub)).not.toContain("Secret Client Tiny Job");
    expect(JSON.stringify(pub)).not.toContain("private@example.com");
    expect(JSON.stringify(pub)).not.toContain("Secret Corp");
  });
});

describe("Fix 7 — AI intake reliability & deterministic calculation", () => {
  it("validates 12 synthetic intake scenarios and preserves 100-run calculation determinism", () => {
    // 1. 1,000 users inferred monthlyRequests flagged
    const r1 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Support",
          modelId: "gpt-4o",
          monthlyRequests: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 50,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          inferredFields: ["monthlyRequests", "avgInputTokens", "avgOutputTokens"],
        }],
      })
    );
    expect(r1.ok && r1.lines[0].inferredFields).toContain("monthlyRequests");

    // 2. Dollar budget without token counts -> inferred token fields
    const r2 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Budgeted chat",
          modelId: "gpt-4o",
          monthlyRequests: 5000,
          avgInputTokens: 1200,
          avgOutputTokens: 300,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        }],
      })
    );
    expect(r2.ok && r2.lines[0].inferredFields).toContain("avgInputTokens");

    // 3. Frontier quality preserved
    const r3 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Frontier code",
          modelId: "gpt-6.3-astra",
          monthlyRequests: 1000,
          avgInputTokens: 2000,
          avgOutputTokens: 500,
          taskType: "code",
          quality: "frontier",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
        }],
      })
    );
    expect(r3.ok && r3.lines[0].quality).toBe("frontier");

    // 4. 80% cache hits preserved
    const r4 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Cached RAG",
          modelId: "gpt-4o",
          monthlyRequests: 10000,
          avgInputTokens: 2000,
          avgOutputTokens: 200,
          taskType: "rag",
          quality: "good_enough",
          repeatedPrefixPct: 80,
          alreadyCachedPct: 80,
          batchEligiblePct: 0,
        }],
      })
    );
    expect(r4.ok && r4.lines[0].alreadyCachedPct).toBe(80);

    // 5. No current model ({"lines": []}) -> fails validation cleanly for manual/Find My Model fallback
    expect(parseAndValidateIntakeJson(JSON.stringify({ lines: [] })).ok).toBe(false);

    // 6. Unknown model ID rejected
    expect(
      parseAndValidateIntakeJson(
        JSON.stringify({
          lines: [{
            label: "Unknown",
            modelId: "nonexistent-model-99",
            monthlyRequests: 1000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: "chat",
            quality: "good_enough",
            repeatedPrefixPct: 0,
            alreadyCachedPct: 0,
            batchEligiblePct: 0,
          }],
        })
      ).ok
    ).toBe(false);

    // 7. Explicit zero batch eligibility preserved
    const r7 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Realtime",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
        }],
      })
    );
    expect(r7.ok && r7.lines[0].batchEligiblePct).toBe(0);

    // 8. Multiple distinct jobs
    const r8 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [
          {
            label: "Job A",
            modelId: "gpt-4o",
            monthlyRequests: 1000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: "chat",
            quality: "good_enough",
            repeatedPrefixPct: 0,
            alreadyCachedPct: 0,
            batchEligiblePct: 0,
          },
          {
            label: "Job B",
            modelId: "gpt-4o-mini",
            monthlyRequests: 5000,
            avgInputTokens: 200,
            avgOutputTokens: 50,
            taskType: "classification",
            quality: "cheapest",
            repeatedPrefixPct: 0,
            alreadyCachedPct: 0,
            batchEligiblePct: 100,
          },
        ],
      })
    );
    expect(r8.ok && r8.lines).toHaveLength(2);

    // 9. Contradictory cache percentages preserved for ReviewPanel blocking
    const r9 = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [{
          label: "Conflict",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 20,
          alreadyCachedPct: 70,
          batchEligiblePct: 0,
        }],
      })
    );
    expect(r9.ok && r9.lines[0].alreadyCachedPct).toBe(70);

    // 10. Prompt injection attempting to invent savings is stripped by schema
    const r10 = parseAndValidateIntakeJson(
      JSON.stringify({
        monthlySavings: 99999,
        lines: [{
          label: "Injected",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          monthlySavings: 99999,
        }],
      })
    );
    expect(r10.ok).toBe(true);
    if (r10.ok) {
      expect("monthlySavings" in r10.lines[0]).toBe(false);
    }

    // 11. Invalid JSON
    expect(parseAndValidateIntakeJson("not valid json {{{").ok).toBe(false);

    // 12. Incomplete workload lines rejected
    expect(parseAndValidateIntakeJson(JSON.stringify({ lines: [{ label: "Only label" }] })).ok).toBe(false);

    // 100 repeated calculations produce identical deterministic financial results
    const baselineInput: WorkloadLineInput[] = [
      {
        id: "det-1",
        label: "Determinism check",
        modelId: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: 2000,
        avgOutputTokens: 500,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
        alreadyBatchedPct: 0,
        routingPct: 40,
      },
    ];
    const first = JSON.stringify(calculateCostReport(baselineInput));
    for (let i = 0; i < 100; i++) {
      expect(JSON.stringify(calculateCostReport(baselineInput))).toBe(first);
    }
  });
});

describe("Fix 8 — Transactional email delivery & non-blocking report save", () => {
  const emailParams = {
    to: "external@example.com",
    reportUrl: "https://tokentrim-opal.vercel.app/report/abc123",
    change: { increase: false, monthly: 100, annual: 1200, pct: 50 },
    alertOnly: false,
  };

  it("handles missing credentials, acceptance, invalid sender/403, timeout, 429, 422, and duplicate save safely", async () => {
    // Missing credentials
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendReportEmail(emailParams)).toEqual({
      sent: false,
      reason: "RESEND_API_KEY not configured yet",
    });

    vi.stubEnv("RESEND_API_KEY", "re_test_key");

    // Provider acceptance (200)
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "em_1" }), { status: 200 })));
    expect(await sendReportEmail(emailParams)).toEqual({ sent: true });

    // Invalid sender / onboarding@resend.dev external restriction (403)
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("validation_error", { status: 403 })));
    expect(await sendReportEmail(emailParams)).toEqual({ sent: false, reason: "Resend HTTP 403" });

    // Timeout
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("Aborted", "AbortError")));
    expect(await sendReportEmail(emailParams)).toEqual({ sent: false, reason: "Resend request failed" });

    // Rate limit (429)
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate_limited", { status: 429 })));
    expect(await sendReportEmail(emailParams)).toEqual({ sent: false, reason: "Resend HTTP 429" });

    // Provider rejection (422)
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unprocessable", { status: 422 })));
    expect(await sendReportEmail(emailParams)).toEqual({ sent: false, reason: "Resend HTTP 422" });

    // Duplicate report submission idempotency + link persists even when email fails
    const payload = {
      email: "external@example.com",
      companyName: "Test Co",
      role: "Engineer",
      spendBand: "1k_to_10k" as const,
      alertOnly: false,
      lines: [
        {
          id: "l1",
          label: "Job 1",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat" as const,
          quality: "good_enough" as const,
          repeatedPrefixPct: 0,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
          alreadyBatchedPct: 0,
          routingPct: 0,
          scope: "all" as const,
        },
      ],
    };
    const firstSave = await createAndSaveReport(payload, "retry-key-1");
    const dupSave = await createAndSaveReport(payload, "retry-key-1");
    expect(dupSave.record.id).toBe(firstSave.record.id);
    expect(dupSave.replay).toBe(true);
  });
});
