import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CreateReportSchema,
  REPORT_RATE_LIMIT_MAX,
  checkReportRateLimit,
  createAndSaveReport,
  getPublicReportById,
  getTrustedAppOrigin,
  resetReportQuotaForTest,
} from "./reports";

describe("lead capture & public report store", () => {
  beforeEach(() => {
    resetReportQuotaForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("validates lead email and strips PII + custom workload labels from public report view", async () => {
    const parsed = CreateReportSchema.parse({
      email: "founder@secretcorp.ai",
      companyName: "SecretCorp AI",
      role: "CTO",
      spendBand: "1k_to_10k",
      lines: [
        {
          id: "l1",
          label: "SecretCorp Internal Payroll Bot",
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
    expect(serialized).not.toContain("SecretCorp Internal Payroll Bot");
    expect(pub.report.lines[0].label).toBe("Workload #1 (GPT-4o)");
    expect(pub.report.currentMonthlySpend).toBeGreaterThan(0);
  });

  it("enforces per-IP rate limit on report creation", () => {
    const t0 = Date.UTC(2026, 11, 18, 17, 0, 0);
    for (let i = 0; i < REPORT_RATE_LIMIT_MAX; i++) {
      expect(checkReportRateLimit("5.6.7.8", t0)).toBe(true);
    }
    expect(checkReportRateLimit("5.6.7.8", t0)).toBe(false);
  });

  it("refuses silent in-memory fallback in production when Supabase is unconfigured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const parsed = CreateReportSchema.parse({
      email: "prod@example.com",
      lines: [
        {
          id: "l1",
          label: "Chat",
          modelId: "gpt-4o",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 20,
          batchEligiblePct: 0,
        },
      ],
    });

    await expect(createAndSaveReport(parsed)).rejects.toThrow(
      /not configured in production/i
    );
  });

  it("derives trusted origin from server env instead of spoofable request headers", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim-opal.vercel.app/");
    expect(getTrustedAppOrigin()).toBe("https://tokentrim-opal.vercel.app");
  });
});
