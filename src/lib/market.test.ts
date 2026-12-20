import { it, expect, vi, afterEach } from "vitest";
import { readMarket, rankMarket, type Listing } from "./market";
import { calculateLineCost, constraintIssue, quote, type WorkloadLineInput } from "./cost-engine";
import { rateFor,getModelById } from "./pricing";
import snapshot from "./market-snapshot.json";
import { CreateReportSchema } from "./reports";

const job:WorkloadLineInput={id:"t1",label:"test",modelId:"gpt-oss-20b",monthlyRequests:40000,avgInputTokens:2000,avgOutputTokens:500,quality:"cheapest",taskType:"classification",repeatedPrefixPct:0,batchEligiblePct:0};
const entry={id:"lab/new-model",architecture:{input_modalities:["text"],output_modalities:["text"]},pricing:{prompt:"0.000001",completion:"0.000002"},created:1776483022,context_length:32768,top_provider:{max_completion_tokens:2048}};
const date="2026-12-20";
const parse=(data:unknown[])=>readMarket({data},Date.parse(date));
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});
it("prices an unknown paid model but never assigns it a reviewed quality tier",()=>{
 const quotes=rankMarket(parse([entry]),job,date);
 expect(quotes[0]).toMatchObject({qualified:false,monthly:120});
 expect(CreateReportSchema.safeParse({email:"someone@example.org",lines:[{...job,modelId:entry.id}]}).success).toBe(false);
});
it("drops duplicate, free, malformed, expired, image-only and non-text listings",()=>{
 const list=parse([entry,entry,{...entry,id:"lab/free"},{...entry,id:"lab/model-2",pricing:{prompt:"0",completion:"0"}},
 {...entry,id:"lab/image",architecture:{input_modalities:["text"],output_modalities:["image"]}},
 {...entry,id:"bad/expired",expiration_date:"2026-01-01"},{...entry,id:"../bad"},
 {...entry,id:"lab/fake",pricing:{prompt:"NaN",completion:"1"}}]);
 expect(list.map(x=>x.id)).toEqual([entry.id]);
});
it("recalculates prices for long prompts and excludes insufficient context and output capacity",()=>{
 const rows=parse([{...entry,pricing:{...entry.pricing,overrides:[{min_prompt_tokens:1500,prompt:"0.000002",completion:"0.000003"}]}}]);
 expect(rankMarket(rows,job,date)[0].monthly).toBe(220);
 expect(rankMarket(rows,{...job,avgOutputTokens:3000},date)).toHaveLength(0);
 expect(rankMarket(rows,{...job,avgInputTokens:32500},date)).toHaveLength(0);
 expect(rateFor(getModelById("claude-haiku-5.5"),100001).input).toBe(.5);
 expect(rateFor(getModelById("gpt-6-luna"),272001).output).toBe(.75);
});
it("uses the stored market snapshot for Alibaba and NVIDIA, with different winners by task",()=>{
 const rows=snapshot.models as Listing[];
 for(const task of ["classification","code"] as const){
  const list=rankMarket(rows,{...job,taskType:task},date);
  expect(list.some(x=>x.id.startsWith("qwen/"))).toBe(true);
  expect(list.some(x=>x.id.startsWith("nvidia/"))).toBe(true);
 }
 const cheap=calculateLineCost(job);
 const code=calculateLineCost({...job,taskType:"code",quality:"good_enough"});
 expect(cheap.recommendedModel.provider).toBe("nvidia");
 expect(code.recommendedModel.provider).toBe("alibaba");
 expect(calculateLineCost({...job,taskType:"chat",quality:"frontier"}).recommendedModel.provider).toBe("deepseek");
 expect(calculateLineCost(job)).toEqual(cheap);
});
it("enforces restrictions on the helper and primary, and reports impossible reviews",()=>{
 const only=calculateLineCost({...job,scope:"current"});
 expect(only.topThreeOptions.every(o=>o.providerName==="Groq")).toBe(true);
 const direct=calculateLineCost({...job,taskType:"chat",quality:"frontier",scope:"direct",routingPct:40});
 expect(direct.routingSplitNote).not.toMatch(/Nemotron|Qwen4/);
 expect(constraintIssue({...job,quality:"frontier",scope:"current"})).toMatch(/No reviewed/);
 expect(constraintIssue({...job,avgInputTokens:131000})).toMatch(/total tokens/);
 expect(constraintIssue({...job,avgOutputTokens:66000})).toMatch(/output tokens/);
});
it("excludes legacy baselines and never charges below Groq batch list by stacking cache discounts",()=>{
 const m=getModelById("gpt-oss-20b");
 expect(quote(m,job,80,1)).toBeCloseTo(10.4);
 expect(quote(m,job,80,0)).toBeCloseTo(15.68);
 expect(calculateLineCost({...job,modelId:"gpt-4o"}).topThreeOptions.map(o=>o.modelId)).not.toContain("gpt-4o");
});
it("coalesces simultaneous feed reads and never sends a workload upstream",async()=>{
 const stub=vi.fn(async()=>Response.json({data:Array.from({length:30},(_,i)=>({...entry,id:"lab/m"+i}))}));
 vi.stubGlobal("fetch",stub);
 const {GET}=await import("../app/api/market/route");
 const [a,b]=await Promise.all([GET(),GET()]);
 expect((await a.json()).source).toBe("feed");
 expect((await b.json()).models).toHaveLength(30);
 expect(stub).toHaveBeenCalledTimes(1);
 expect(stub.mock.calls[0]).toEqual(["https://openrouter.ai/api/v1/models",expect.objectContaining({redirect:"error"})]);
});
it("labels a failed market request as a snapshot with a real date",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(null,{status:503})));
 const {GET}=await import("../app/api/market/route");
 const body=await (await GET()).json();
 expect(body.source).toBe("snapshot");expect(body.asOf).toBe(date);
 expect(body.models.length).toBeGreaterThan(200);
});
