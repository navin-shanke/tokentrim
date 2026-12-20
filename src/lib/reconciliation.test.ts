import { describe, expect, it, vi, afterEach } from "vitest";
import { calculateCostReport, calculateLineCost, type WorkloadLineInput } from "./cost-engine";
import { MODELS, type TaskType } from "./pricing";
import { parseAndValidateIntakeJson, checkPersistentIntakeQuota } from "./intake";
import { CreateReportSchema, createAndSaveReport, getPublicReportById, resetReportQuotaForTest } from "./reports";

const row: WorkloadLineInput = {
  id:"one", label:"Private job", modelId:"gpt-oss-20b", quality:"cheapest", taskType:"classification",
  monthlyRequests:200000, avgInputTokens:1000, avgOutputTokens:100, repeatedPrefixPct:0,
  alreadyCachedPct:0, batchEligiblePct:100, alreadyBatchedPct:100, routingPct:0,
};
const cents = (x: number) => Math.round(x * 100);
const form = {email:"owner@example.org", lines:[row]};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetReportQuotaForTest();
});

describe("billing, retries and input boundaries", () => {
  it("never sells the same batch discount twice", () => {
    const full = calculateLineCost({...row,scope:"current"});
    expect([full.currentMonthlyCost,full.optimizedMonthlyCost,full.levers.batch,full.monthlySavings]).toEqual([20.6,20.6,0,0]);
    const half = calculateLineCost({...row,scope:"current",alreadyBatchedPct:50});
    expect([half.currentMonthlyCost,half.optimizedMonthlyCost,half.levers.batch]).toEqual([30.9,20.6,10.3]);
    expect(calculateLineCost({...row,alreadyBatchedPct:0}).currentMonthlyCost).toBe(41.2);
  });
  it("applies caching and batching to the correct share when both are partially active", () => {
    // Groq has $41.20 list, $38 with measured 20% hits, $20.60 batch. Short prefixes earn no new hits.
    const x=calculateLineCost({...row,scope:"current",repeatedPrefixPct:40,alreadyCachedPct:20,alreadyBatchedPct:20,batchEligiblePct:60});
    expect([x.currentMonthlyCost,x.levers.caching,x.levers.batch,x.optimizedMonthlyCost]).toEqual([34.52,0,6.96,27.56]);
  });
  it("lets the user exclude every helper step and nets increases against savings across jobs", () => {
    const strict = {...row,taskType:"chat" as const,quality:"frontier" as const,monthlyRequests:40000,
      avgInputTokens:2000,avgOutputTokens:500,batchEligiblePct:0,alreadyBatchedPct:0};
    expect(calculateLineCost(strict).optimizedMonthlyCost).toBe(184.8);
    const split = {...strict,routingPct:40};
    expect(calculateLineCost(split).optimizedMonthlyCost).toBe(112.29);
    const mixed = calculateCostReport([split,{...row,id:"two",label:"Second",modelId:"gpt-4o",alreadyBatchedPct:0}]);
    expect([mixed.currentMonthlySpend,mixed.optimizedMonthlySpend,mixed.monthlySavings,mixed.annualSavings]).toEqual([720.8,118.21,602.59,7231.08]);
  });
  it("reconciles every cent and returns three distinct ranked families in 19,440 cases", () => {
    let count = 0;
    for (const m of MODELS) for (const taskType of Object.keys(m.taskSupport) as TaskType[]) {
      for (const quality of ["cheapest","good_enough","frontier"] as const) for (const repeatedPrefixPct of [0,35,60,95]) {
        for (const batchEligiblePct of [0,20,100]) for (const avgOutputTokens of [1,50,500]) {
          const x=calculateLineCost({...row,modelId:m.id,taskType,quality,monthlyRequests:40000,avgInputTokens:2000,
            avgOutputTokens,repeatedPrefixPct,batchEligiblePct,alreadyBatchedPct:0,routingPct:40});
          const {downgrade,caching,batch,routing,meterline}=x.levers;
          const opts=x.topThreeOptions;
          expect(cents(x.currentMonthlyCost)-cents(x.optimizedMonthlyCost)).toBe([downgrade,caching,batch,routing].map(cents).reduce((a,b)=>a+b));
          expect(cents(x.optimizedMonthlyCost)-cents(x.withMeterlineMonthlyCost)).toBe(cents(meterline));
          expect(new Set(opts.map(o=>o.modelId.replace("-offpeak",""))).size).toBe(3);
          expect(opts.length).toBe(3);
          expect(opts[0].monthlyCost).toBe(x.optimizedMonthlyCost);
          expect(opts[0].modelId).toBe(x.recommendedModel.id);
          expect(opts.every((o,i)=>!i || opts[i-1].monthlyCost<=o.monthlyCost)).toBe(true);
          count++;
        }
      }
    }
    expect(count).toBe(19440);
  },30000);
  it("rejects fractional volumes, inconsistent coverage, repeated IDs and repeated jobs", () => {
    for (const changes of [{monthlyRequests:1.5},{alreadyCachedPct:30},{batchEligiblePct:50},{modelId:"discontinued"}]) {
      expect(CreateReportSchema.safeParse({...form,lines:[{...row,...changes}]}).success).toBe(false);
    }
    for(const changes of [{label:"Other"},{id:"two"}]) {
      expect(CreateReportSchema.safeParse({...form,lines:[row,{...row,...changes}]}).success).toBe(false);
    }
    expect(CreateReportSchema.safeParse({...form,lines:[row,{...row,id:"two",label:"Second"}]}).success).toBe(true);
  });
  it("keeps multiple wrapped jobs and rejects impossible existing batch coverage", () => {
    const v=parseAndValidateIntakeJson(JSON.stringify([{lines:[row]},{lines:[{...row,label:"Second"}]}]));
    expect(v.ok && v.lines.map(x=>x.label)).toEqual(["Private job","Second"]);
    expect(parseAndValidateIntakeJson(JSON.stringify({lines:[{...row,batchEligiblePct:30}]})).ok).toBe(false);
  });
  it("reuses the same intent once and removes line IDs and communication preferences from public data", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","");
    const parsed=CreateReportSchema.parse({...form,alertOnly:true,lines:[{...row,id:"owner-private-id"}]});
    const key="6413044a-babd-4c64-b71a-76e458c41199";
    const first=await createAndSaveReport(parsed,key);
    const again=await createAndSaveReport(parsed,key);
    expect(again.record.id).toBe(first.record.id);
    expect(again.replay).toBe(true);
    expect((await createAndSaveReport({...parsed,email:"other@example.org"},key)).record.id).not.toBe(first.record.id);
    const pub=await getPublicReportById(first.record.id);
    expect(pub?.volumes[0].monthlyRequests).toBe(200000);
    expect(JSON.stringify(pub)).not.toMatch(/owner-private-id|owner@example|alertOnly|Private job/);
  });
  it("checks IP first and stops when a production quota RPC is denied or returns malformed data", async () => {
    vi.stubEnv("NODE_ENV","production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","synthetic");
    const request=vi.fn().mockResolvedValueOnce(Response.json([{allowed:false}]))
      .mockResolvedValueOnce(Response.json([{allowed:true}])).mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null,{status:503}));
    vi.stubGlobal("fetch",request);
    expect(await checkPersistentIntakeQuota("example")).toEqual({allowed:false,reason:"rate_limit"});
    expect(request).toHaveBeenCalledTimes(1);
    expect(await checkPersistentIntakeQuota("example")).toEqual({allowed:false,reason:"quota_unavailable"});
    expect(await checkPersistentIntakeQuota("example")).toEqual({allowed:false,reason:"quota_unavailable"});
    expect(request.mock.calls.map(call=>JSON.parse(call[1].body).p_bucket_key.split(":")[1])).toEqual(["ip","ip","daily","ip"]);
  });
});
