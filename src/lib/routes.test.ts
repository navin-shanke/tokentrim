import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as intake } from "../app/api/intake/route";
import { POST as save } from "../app/api/reports/route";
import { resetReportQuotaForTest } from "./reports";
import { resetIntakeQuotaForTest } from "./intake";
import { calculateCostReport, calculateLineCost } from "./cost-engine";
import { getModelById } from "./pricing";

const row = {
  id:"one", label:"Tickets", modelId:"gpt-oss-20b", taskType:"classification" as const,
  monthlyRequests:200000, avgInputTokens:1000, avgOutputTokens:100, quality:"cheapest" as const,
  repeatedPrefixPct:0, batchEligiblePct:100, alreadyBatchedPct:100, routingPct:0,
};
function request(payload: unknown) {
  return new NextRequest("http://localhost/api/test", {method:"POST",
    headers:{"Content-Type":"application/json","Idempotency-Key":"daab1225-283f-4279-a958-0f82def6933f"},
    body: JSON.stringify(payload)});
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetReportQuotaForTest();
  resetIntakeQuotaForTest();
});

describe("HTTP handlers and pricing boundaries", () => {
  it("returns one link and attempts one email when retrying a completed save", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","");
    vi.stubEnv("RESEND_API_KEY","synthetic");
    const mail=vi.fn(async () => Response.json({id:"synthetic"}));
    vi.stubGlobal("fetch",mail);
    const message={email:"synthetic@example.org",lines:[row]};
    const first=await (await save(request(message))).json();
    const retry=await (await save(request(message))).json();
    expect(first.emailSent).toBe(true);
    expect(retry).toMatchObject({id:first.id,publicUrl:first.publicUrl,replay:true,emailSent:false});
    expect(mail).toHaveBeenCalledTimes(1);
  });
  it("limits request bytes even without a content-length header", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","");
    const req=request({description:"Ok",padding:"x".repeat(17000)});
    expect(req.headers.has("content-length")).toBe(false);
    expect((await intake(req)).status).toBe(413);
    expect((await save(request({padding:"x".repeat(66000)}))).status).toBe(413);
  });
  it("reviews six synthetic AI jobs and refuses a truncated result even if its JSON is valid", async () => {
    vi.stubEnv("GEMINI_API_KEY","synthetic");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","");
    const lines=Array.from({length:6},(_,i)=>({...row,label:"Job "+i}));
    const result=(finishReason:string)=>Response.json({candidates:[{finishReason,
      content:{parts:[{text:JSON.stringify({lines})}]}}]});
    const send=vi.fn().mockResolvedValueOnce(result("STOP")).mockResolvedValueOnce(result("MAX_TOKENS"));
    vi.stubGlobal("fetch",send);
    const first=await intake(request({description:"Six daily jobs"}));
    expect(first.status).toBe(200);
    expect((await first.json()).lines).toHaveLength(6);
    expect(JSON.parse(send.mock.calls[0][1].body).generationConfig.maxOutputTokens).toBe(2048);
    expect((await intake(request({description:"Six daily jobs"}))).status).toBe(422);
  });
  it("keeps Flash capabilities identical across windows and never stacks two off-peak discounts", () => {
    const alternate=getModelById("deepseek-v4.1-flash-offpeak");
    expect(alternate.taskSupport).toEqual(getModelById("deepseek-v4.1-flash").taskSupport);
    expect(alternate.batchDiscount).toBe(0);
    const plan=calculateLineCost({...row,quality:"good_enough",modelId:alternate.id});
    expect(plan.qualityWarning).toBeNull();
    expect(plan.currentMonthlyCost).toBe(42);
  });
  it("treats exactly one thousand saved dollars as standard and a higher amount as high savings", () => {
    const run=(monthlyRequests:number)=>calculateCostReport([{...row,monthlyRequests,avgOutputTokens:50,
      alreadyBatchedPct:0,avgInputTokens:200,scope:"current"}]);
    // $0.034 input + $0.018 output per thousand with a 50% batch cut.
    expect(run(38461538)).toMatchObject({monthlySavings:1000,savingsTier:"standard"});
    expect(run(38462000).savingsTier).toBe("high_savings");
  });
});
