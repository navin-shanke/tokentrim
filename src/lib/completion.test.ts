import {expect,it} from "vitest";
import { calculateCostReport,calculateLineCost, draftIssue, hasRepeatedJob, type WorkloadLineInput } from "./cost-engine";
import {getModelById} from "./pricing";
import {invoiceGap,scenarioFor,compareTrials} from "./plan-checks";
import {readUsageCsv} from "./usage-import";
import {parseAndValidateIntakeJson} from "./intake";
import {ReportLineSchema} from "./reports";

const job:WorkloadLineInput={id:"alpha",label:"Tags",modelId:"gpt-oss-20b",quality:"cheapest",taskType:"classification",
  monthlyRequests:200000,avgInputTokens:1000,avgOutputTokens:100,alreadyCachedPct:0,repeatedPrefixPct:0,
  batchEligiblePct:100,alreadyBatchedPct:50,scope:"current"};
const current=getModelById("gpt-4o");
const csv="model,num_model_requests,input_tokens,input_cached_tokens,output_tokens\n";
const row="gpt-4o,2,3000,1200,160";
it("rounds optional capacity on the whole invoice and distributes cents",()=>{
 const small=[0,1,2,3,4,5].map(i=>({...job,monthlyRequests:200,id:String(i),label:"Group "+i}));
 const r=calculateCostReport(small);
 expect(r.optimizedMonthlySpend).toBe(.12);
 expect(r.meterlineMonthlySavings).toBe(.02);
 expect(r.withMeterlineMonthlySpend).toBe(.10);
 expect(r.leverTotals.meterline).toBe(.02);
 expect(r.lines.reduce((sum,l)=>sum+Math.round(l.withMeterlineMonthlyCost*100),0)).toBe(10);
 for(const line of r.lines)expect(line.levers.meterline).toBe(line.meterlineMonthlySavings);
});
it("does not double usage when only comparison assumptions change",()=>{
 expect(hasRepeatedJob([job,{...job,id:"b",scope:"all",quality:"frontier",batchEligiblePct:75}])).toBe(true);
 expect(hasRepeatedJob([job,{...job,id:"b",label:"Separate job"}])).toBe(false);
});
it("keeps cache conflicts visible and blocks them in both reviews and saves",()=>{
 const x={...job,repeatedPrefixPct:40,alreadyCachedPct:70};
 const r=parseAndValidateIntakeJson(JSON.stringify({lines:[x]}));
 expect(r.ok&&r.lines[0].alreadyCachedPct).toBe(70);
 expect(draftIssue(x)).toContain("Already cached");
 expect(ReportLineSchema.safeParse(x).success).toBe(false);
});
it("prevents a 100 percent routing split for every task and entry path",()=>{
 const x={...job,routingPct:100};
 expect(ReportLineSchema.safeParse(x).success).toBe(false);
 expect(draftIssue(x)).toContain("99%");
 expect(parseAndValidateIntakeJson(JSON.stringify({lines:[x]})).ok).toBe(false);
});
it("compares invoice amounts in cents and rejects invalid text",()=>{
 expect(invoiceGap("65.01",65)).toEqual({direction:"above",amount:.01});
 expect(invoiceGap("0",2)).toEqual({direction:"below",amount:2});
 expect(invoiceGap("19.90",19.9)?.direction).toBe("equal");
 for(const s of ["12.345","-1","3e2","", "Infinity"])expect(invoiceGap(s,4)).toBeNull();
});
it("recalculates only the additional eligible batch work without changing the original line",()=>{
 const before={...job};
 const costs=[0,50,100].map(x=>scenarioFor(job,100,x,0).optimizedMonthlyCost);
 expect(costs).toEqual([30.9,25.75,20.6]);
 expect(calculateLineCost(job).optimizedMonthlyCost).toBe(20.6);
 expect(job).toEqual(before);
});
it("reranks the proposal while keeping each quality constraint and baseline intact",()=>{
 const j={...job,taskType:"chat" as const,quality:"frontier" as const,scope:"all" as const,routingPct:40,
  monthlyRequests:40000,avgInputTokens:2000,avgOutputTokens:500,batchEligiblePct:0,alreadyBatchedPct:0};
 const a=scenarioFor(j,0,0,0),b=scenarioFor(j,100,100,100);
 expect([a.optimizedMonthlyCost,b.optimizedMonthlyCost]).toEqual([184.8,112.29]);
 expect(a.currentMonthlyCost).toBe(b.currentMonthlyCost);
 expect(b.recommendedModel.taskSupport.chat).toBe("frontier");
 expect(()=>scenarioFor(j,101,0,0)).toThrow();
});
it("compares cost per accepted answer and warns when quality declines",()=>{
 expect(compareTrials(10,9,7,9,3.5)).toEqual({oldUnit:1,newUnit:.5,status:"Fewer acceptable answers"});
 expect(compareTrials(20,19,19,9.5,2.85)?.status).toContain("Lower");
 expect(compareTrials(5,4,0,1,0)?.newUnit).toBeNull();
 expect(compareTrials(1,2,1,3,3)).toBeNull();
 expect(compareTrials(0,0,0,0,0)).toBeNull();
});
it("imports OpenAI text rows by weighted average with included reads counted once",()=>{
 const x=readUsageCsv("\uFEFF"+csv+row+'\r\n"gpt-4o",1,6000,3300,20',current);
 expect(x.volumes).toEqual({monthlyRequests:3,avgInputTokens:3000,avgOutputTokens:60,exactInputTokens:9000,exactOutputTokens:180});
 expect(x.cachePct).toBe(50);
});
it("imports Claude regular input, cache creation and read tokens exactly once",()=>{
 const x=readUsageCsv("model,requests,uncached_input_tokens,cache_read_input_tokens,cache_creation_input_tokens,output_tokens\nclaude-sonnet-5.5,2,200,1400,400,80",getModelById("claude-sonnet-5.5"));
 expect(x.volumes).toEqual({monthlyRequests:2,avgInputTokens:1000,avgOutputTokens:40,exactInputTokens:2000,exactOutputTokens:80});
 expect(x.writes).toBe(400);expect(x.cachePct).toBe(70);
});
it("refuses duplicate, mixed-model or broken CSV rows instead of partial imports",()=>{
 for(const invalid of [csv+row+"\n"+row,csv+row.replace("gpt-4o","other"),csv+row.replace("1200","4000"),
 csv+row.replace(",2,",",0,"),csv+row+"\\nmore",csv+row.replace("160","=80+80"),csv+'"'+row,csv+"x".repeat(524289)])
  expect(()=>readUsageCsv(invalid,current)).toThrow();
});
