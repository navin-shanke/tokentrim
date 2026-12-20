import { it,expect } from "vitest";
import { usageFor } from "./usage";
import { calculateLineCost, describePercent, draftIssue, type WorkloadLineInput } from "./cost-engine";
import { getModelById } from "./pricing";
import { parseAndValidateIntakeJson } from "./intake";

const job:WorkloadLineInput={id:"a",label:"Billing",modelId:"gemini-4-neon",taskType:"chat",quality:"frontier",
  monthlyRequests:1000,avgInputTokens:8192,avgOutputTokens:150,repeatedPrefixPct:50,batchEligiblePct:0,scope:"current"};

it("does not add cached or reasoning tokens to inclusive OpenAI totals",()=>{
  const sample=usageFor("openai",JSON.stringify({input_tokens:2200,input_tokens_details:{cached_tokens:1200},
    output_tokens:350,output_tokens_details:{reasoning_tokens:180}}));
  expect(sample).toMatchObject({input:2200,output:350,read:1200});
});
it("handles Chat Completions and keeps unknown reads distinct from zero",()=>{
  const sample=usageFor("openai",JSON.stringify({prompt_tokens:800,completion_tokens:90,completion_tokens_details:{reasoning_tokens:30}}));
  expect(sample).toMatchObject({input:800,output:90}); expect(sample.read).toBeUndefined();
});
it("combines separate Claude cache reads and writes once even with a TTL breakdown",()=>{
 const sample=usageFor("anthropic",JSON.stringify({input_tokens:100,cache_read_input_tokens:1200,
   cache_creation_input_tokens:600,cache_creation:{ephemeral_5m_input_tokens:500,ephemeral_1h_input_tokens:100},output_tokens:55}));
 expect(sample).toEqual({input:1900,output:55,read:1200,writes:600});
});
it("adds Gemini thoughts once, verifies total, and treats cache reads as a subset",()=>{
 const u={promptTokenCount:5100,candidatesTokenCount:40,cachedContentTokenCount:4096,thoughtsTokenCount:60,totalTokenCount:5200};
 expect(usageFor("google",JSON.stringify(u))).toMatchObject({input:5100,output:100,read:4096});
 expect(()=>usageFor("google",JSON.stringify({...u,totalTokenCount:5140}))).toThrow();
});
it("rejects missing counters, wrong formats, impossible counts and full responses",()=>{
 for(const u of [{},{input_tokens:30,output_tokens:20,cache_read_input_tokens:10},
   {input_tokens:30,output_tokens:20,output_tokens_details:{reasoning_tokens:40}},
   {prompt_tokens:10,completion_tokens:20,prompt_tokens_details:{cached_tokens:11}},
   {usage:{prompt_tokens:20,completion_tokens:30},choices:[]}])
   expect(()=>usageFor("openai",JSON.stringify(u))).toThrow();
});
it("validates discount relationships without silently reducing them",()=>{
 const draft={...job,alreadyCachedPct:20,alreadyBatchedPct:50,repeatedPrefixPct:7,batchEligiblePct:8};
 expect(draftIssue(draft)).toMatch(/cached/);
 expect(draftIssue({...draft,repeatedPrefixPct:70})).toMatch(/batched/);
 expect(draftIssue({...draft,repeatedPrefixPct:70,batchEligiblePct:80})).toBeNull();
 expect(draft.alreadyCachedPct).toBe(20);expect(draft.alreadyBatchedPct).toBe(50);
});
it("rejects fractional volumes and oversized inputs",()=>{
 for(const monthlyRequests of [0,1.1,100000001])expect(draftIssue({...job,monthlyRequests})).toBeTruthy();
 expect(draftIssue({...job,avgOutputTokens:200001})).toBeTruthy();
});
it("keeps fractional shares from AI output",()=>{
 const res=parseAndValidateIntakeJson(JSON.stringify({lines:[{...job,repeatedPrefixPct:40.7,alreadyCachedPct:10.5,batchEligiblePct:12.2,alreadyBatchedPct:4.8,routingPct:5.5}]}));
 expect(res.ok && res.lines[0]).toMatchObject({repeatedPrefixPct:40.7,alreadyCachedPct:10.5,batchEligiblePct:12.2,alreadyBatchedPct:4.8,routingPct:5.5});
});
it("uses the Google 4096-token floor and prices the threshold inclusively",()=>{
 for(const id of ["gemini-4-neon","gemini-helium"])expect(getModelById(id).minCache).toBe(4096);
 expect(calculateLineCost({...job,avgInputTokens:8190}).levers.caching).toBe(0);
 expect(calculateLineCost(job).levers.caching).toBeGreaterThan(0);
});
it("shows the no-new-hits case without losing existing measured reads",()=>{
 const cold=calculateLineCost({...job,alreadyCachedPct:20},{noNewHits:true});
 expect(cold.levers.caching).toBe(0);
 expect(cold.currentMonthlyCost).toBe(calculateLineCost({...job,alreadyCachedPct:20}).currentMonthlyCost);
 expect(cold.optimizedMonthlyCost).toBeGreaterThan(calculateLineCost(job).optimizedMonthlyCost);
});
it("does not claim zero or 100% when rounded percentages mask real costs",()=>{
 expect(describePercent(100,0.01)).toBe(">99%");
 expect(describePercent(100,99.99)).toBe("<1%");
 expect(describePercent(100,0)).toBe("100%");
 expect(describePercent(10,10)).toBe("0%");
});
it("does not call a provider restriction a quality failure",()=>{
 const alternative=calculateLineCost({...job,modelId:"nemotron-3.5-lightning",quality:"cheapest",taskType:"classification",scope:"direct",repeatedPrefixPct:0});
 expect(alternative.optimizedMonthlyCost).toBeGreaterThan(alternative.currentMonthlyCost);
 expect(alternative.qualityWarning).toBeNull();expect(alternative.reason).toContain("costs less");
});
