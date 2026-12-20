import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateCostReport, calculateLineCost, costChange, type WorkloadLineInput } from "./cost-engine";
import { MODELS, type ModelSpec, type TaskType } from "./pricing";
import { checkPersistentIntakeQuota } from "./intake";
import { checkPersistentReportRateLimit, sendReportEmail } from "./reports";

const workload: WorkloadLineInput = {
  id: "sample", label: "Support", modelId: "gpt-oss-20b",
  monthlyRequests: 40_000, avgInputTokens: 2_000, avgOutputTokens: 500,
  taskType: "chat", quality: "frontier",
  routingPct:40, repeatedPrefixPct: 0, alreadyCachedPct: 0, batchEligiblePct: 0,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("submission regressions", () => {
  it("shows net increases consistently in the warning, report and email", async () => {
    const report = calculateCostReport([workload]);
    const change = costChange(report.currentMonthlySpend, report.optimizedMonthlySpend);
    expect(change).toEqual({ increase: true, pct: 440, monthly: 91.49, annual: 1097.88 });
    expect(report.savingsTier).toBe("quality_upgrade");
    expect(report.lines[0].qualityWarning).toContain("+$91.49/mo");
    vi.stubEnv("RESEND_API_KEY", "test-only");
    const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: "test" }));
    vi.stubGlobal("fetch", send);
    await sendReportEmail({ to: "test@example.org", reportUrl: "https://example.org/report/test", change, alertOnly: false });
    const message = JSON.parse(String(send.mock.calls[0][1].body));
    expect(message.subject).toContain("increase");
    expect(message.html).toContain("$91.49/month");
  });

  it("reconstructs 1080 baseline, primary and routed prices independently", () => {
    const rank = { cheapest: 1, good_enough: 2, frontier: 3 };
    const tasks = Object.keys(MODELS[0].taskSupport) as TaskType[];
    let count = 0;
    for (const current of MODELS) for (const taskType of tasks) {
      for (const quality of ["cheapest", "good_enough", "frontier"] as const) {
        for (const [prefix, cached, batch] of [[0, 0, 0], [0.6, 0.2, 0.2]]) {
          const row = calculateLineCost({ ...workload, modelId: current.id, taskType, quality,
            repeatedPrefixPct: prefix * 100, alreadyCachedPct: cached * 100, batchEligiblePct: batch * 100 });
          // The fixture has 80M input tokens and 20M output tokens per month.
          const price = (m:ModelSpec, hits:number) =>
            80 * ((1-hits)*m.inputPer1M + hits*m.cacheReadPer1M) + 20*m.outputPer1M;
          const sync=(m:ModelSpec)=>price(m, prefix*2000>=m.minCache ? prefix : m.id===current.id ? cached : 0);
          const operators=MODELS.filter(m=>!m.baselineOnly && m.tier==="smallest" &&
            ["good_enough","frontier"].includes(m.taskSupport.classification ?? ""));
          const plans = MODELS.filter(m => {
            const tier=m.taskSupport[taskType];
            return !m.baselineOnly && tier && rank[tier]>=rank[quality];
          }).map(m=>{
            const unit=sync(m);
            const batchPrice=(m.stack ? unit : price(m,0)) * (1-m.batchDiscount);
            const deferred=m.batchDiscount ? Math.min(unit,batchPrice) : unit;
            const primary=batch*deferred+(1-batch)*unit;
            const route=m.tier!=="smallest" && ["chat","code","rag","agentic"].includes(taskType);
            const helper=route?Math.min(unit,...operators.map(sync)):unit;
            const final=batch*deferred+(1-batch)*(.6*unit+.4*helper);
            return {m,primary,final};
          }).sort((a,b)=>a.final-b.final);
          const distinct=plans;
          const tier = row.recommendedModel.taskSupport[taskType];
          expect(tier && rank[tier] >= rank[quality]).toBe(true);
          expect(Math.abs(price(current, cached) - row.currentMonthlyCost)).toBeLessThan(0.00501);
          expect(row.topThreeOptions).toHaveLength(3);
          expect(row.topThreeOptions[0].modelId).toBe(row.recommendedModel.id);
          row.topThreeOptions.forEach((opt,i) => {
            const option = plans.find(p => p.m.id === opt.modelId)!;
            expect(Math.abs(opt.beforeRoutingCost! - option.primary)).toBeLessThan(0.00501);
            expect(Math.abs(opt.monthlyCost - option.final)).toBeLessThan(0.00501);
            expect(Math.abs(opt.monthlyCost - distinct[i].final)).toBeLessThan(0.00501);
          });
          expect(Math.abs(row.optimizedMonthlyCost - plans[0].final)).toBeLessThan(0.00501);
          count++;
        }
      }
    }
    expect(count).toBe(1080);
  });

  it("prevents off-peak rates for interactive traffic", () => {
    const result = calculateLineCost({ ...workload, modelId: "gpt-4o", quality: "cheapest" });
    expect(result.topThreeOptions.some(m => m.modelId.endsWith("-offpeak"))).toBe(false);
  });

  it("denies ambiguous quota replies before the global AI budget is touched", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only");
    const request = vi.fn(async () => Response.json([{ allowed: true }, { allowed: false }]));
    vi.stubGlobal("fetch", request);
    expect(await checkPersistentIntakeQuota("test")).toEqual({ allowed: false, reason: "quota_unavailable" });
    expect(request).toHaveBeenCalledTimes(1);
    expect(await checkPersistentReportRateLimit("test")).toBe(false);
  });
});
