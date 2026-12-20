import { describe, expect, it } from "vitest";
import { formatCompact, formatEffect, formatUsd } from "./formatting";
import { MODELS } from "./pricing";
import { DEFAULT_LINES, EXAMPLES, sanitizeLine } from "./workload";

describe("shared formatting utilities", () => {
  it("formats USD currency and signed effect strings consistently", () => {
    expect(formatUsd(1500)).toBe("$1,500.00");
    expect(formatUsd(15.44)).toBe("$15.44");
    expect(formatEffect(834.56)).toBe("−$834.56");
    expect(formatEffect(-91.49)).toBe("+$91.49");
    expect(formatEffect(0)).toBe("$0.00");
  });

  it("formats compact token counts", () => {
    expect(formatCompact(1_500_000_000)).toBe("1.50B");
    expect(formatCompact(2_500_000)).toBe("2.5M");
    expect(formatCompact(40_000)).toBe("40.0K");
    expect(formatCompact(500)).toBe("500");
  });

  it("sanitizes workload lines safely without mutating valid defaults", () => {
    expect(EXAMPLES).toHaveLength(4);
    expect(DEFAULT_LINES).toHaveLength(2);
    const cleaned = sanitizeLine({ modelId: "unknown-model", monthlyRequests: 5000 }, 0);
    expect(cleaned.modelId).toBe(MODELS[0].id);
    expect(cleaned.monthlyRequests).toBe(5000);
    expect(cleaned.scope).toBe("all");
  });
});
