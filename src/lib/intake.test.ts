import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_REQUEST_CAP,
  IP_RATE_LIMIT_MAX,
  checkIntakeQuota,
  checkPersistentIntakeQuota,
  parseAndValidateIntakeJson,
  resetIntakeQuotaForTest,
} from "./intake";

describe("LLM intake schema validation", () => {
  beforeEach(() => {
    resetIntakeQuotaForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("parses valid structured JSON (including markdown fences) and preserves inconsistent cache figures for review", () => {
    const raw = `\`\`\`json
    {
      "lines": [
        {
          "label": "Support bot",
          "modelId": "gpt-4o",
          "monthlyRequests": 40000,
          "avgInputTokens": 1200,
          "avgOutputTokens": 300,
          "taskType": "chat",
          "quality": "good_enough",
          "repeatedPrefixPct": 40,
          "alreadyCachedPct": 70,
          "batchEligiblePct": 0,
          "inferredFields": ["avgInputTokens", "avgOutputTokens"]
        }
      ]
    }
    \`\`\``;

    const result = parseAndValidateIntakeJson(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].provider).toBe("openai");
    expect(result.lines[0].alreadyCachedPct).toBe(70);
    expect(result.lines[0].inferredFields).toEqual([
      "avgInputTokens",
      "avgOutputTokens",
      "alreadyBatchedPct","routingPct","alreadyCachedPct",
    ]);
  });

  it("unwraps single-element array-wrapped Gemini responses [{ lines: [...] }]", () => {
    const raw = JSON.stringify([
      {
        lines: [
          {
            label: "Nightly tagger",
            modelId: "gpt-4o-mini",
            monthlyRequests: 200000,
            avgInputTokens: 500,
            avgOutputTokens: 50,
            taskType: "classification",
            quality: "cheapest",
            repeatedPrefixPct: 20,
            alreadyCachedPct: 0,
            batchEligiblePct: 100,
            inferredFields: ["avgInputTokens"],
          },
        ],
      },
    ]);
    const result = parseAndValidateIntakeJson(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].modelId).toBe("gpt-4o-mini");
  });

  it("rejects non-JSON and invalid-schema LLM responses cleanly for manual fallback", () => {
    const nonJson = parseAndValidateIntakeJson("Here is your workload: GPT-4o");
    expect(nonJson.ok).toBe(false);

    const badSchema = parseAndValidateIntakeJson(
      JSON.stringify({
        lines: [
          {
            label: "Bad model",
            modelId: "non-existent-model",
            monthlyRequests: -5,
          },
        ],
      })
    );
    expect(badSchema.ok).toBe(false);
  });

  it("enforces per-IP rate limit and hard daily request cap", () => {
    const t0 = Date.UTC(2026, 11, 17, 12, 0, 0);
    for (let i = 0; i < IP_RATE_LIMIT_MAX; i++) {
      expect(checkIntakeQuota("1.2.3.4", t0).allowed).toBe(true);
    }
    const blockedIp = checkIntakeQuota("1.2.3.4", t0);
    expect(blockedIp.allowed).toBe(false);
    if (!blockedIp.allowed) {
      expect(blockedIp.reason).toBe("rate_limit");
    }

    // Exhaust daily cap across distinct IPs
    resetIntakeQuotaForTest();
    for (let i = 0; i < DAILY_REQUEST_CAP; i++) {
      expect(checkIntakeQuota(`10.0.${Math.floor(i / 250)}.${i % 250}`, t0).allowed).toBe(true);
    }
    const blockedDaily = checkIntakeQuota("9.9.9.9", t0);
    expect(blockedDaily.allowed).toBe(false);
    if (!blockedDaily.allowed) {
      expect(blockedDaily.reason).toBe("daily_cap");
    }
  });

  it("fails closed in production when Supabase quota tracking is unavailable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const res = await checkPersistentIntakeQuota("1.2.3.4");
    expect(res.allowed).toBe(false);
    if (!res.allowed) {
      expect(res.reason).toBe("quota_unavailable");
    }
  });
});
