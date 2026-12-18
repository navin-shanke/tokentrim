import { beforeEach, describe, expect, it } from "vitest";
import {
  CreateReportSchema,
  REPORT_RATE_LIMIT_MAX,
  checkReportRateLimit,
  createAndSaveReport,
  getPublicReportById,
  resetReportQuotaForTest,
} from "./reports";

describe("lead capture & public report store", () => {
  beforeEach(() => {
    resetReportQuotaForTest();
  });

  it("validates lead email and strips PII (email, companyName) from public report view", async () => {
    const parsed = CreateReportSchema.parse({
      email: "founder@secretcorp.ai",
      companyName: "SecretCorp AI",
      role: "CTO",
      spendBand: "1k_to_10k",
      lines: [
        {
          id: "l1",
          label: "Support bot",
          modelId: "gpt-4o",
          monthlyRequests: 40_000,
          avgInputTokens: 1_200,
          avgOutputTokens: 300,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 50,
          alreadyCachedPct: 0,
          batchEligiblePct: 0,
        },
      ],
    });

    const { record } = await createAndSaveReport(parsed);
    const pub = await getPublicReportById(record.id);
    expect(pub).not.toBeNull();
    if (!pub) return;

    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain("founder@secretcorp.ai");
    expect(serialized).not.toContain("SecretCorp AI");
    expect(pub.report.currentMonthlySpend).toBeGreaterThan(0);
  });

  it("enforces per-IP rate limit on report creation", () => {
    const t0 = Date.UTC(2026, 11, 18, 17, 0, 0);
    for (let i = 0; i < REPORT_RATE_LIMIT_MAX; i++) {
      expect(checkReportRateLimit("5.6.7.8", t0)).toBe(true);
    }
    expect(checkReportRateLimit("5.6.7.8", t0)).toBe(false);
  });
});
