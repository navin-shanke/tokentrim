"use client";
import {useState} from "react";
import {type WorkloadLineInput, type CostReport, type LineCostResult, costChange} from "@/lib/cost-engine";
import {invoiceGap, scenarioFor, compareTrials} from "@/lib/plan-checks";

const usd = (v:number) => v.toLocaleString("en-US",{style:"currency",currency:"USD"});
const unit = (v:number|null) => v===null?"No accepted answers":v>0&&v<0.000001?"< $0.000001":v.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:6});
type Job = {line:WorkloadLineInput;result:LineCostResult;inferredCount:number};

function TryPlan({line,result,inferredCount}:Job){
  const [parts,setParts]=useState([100,100,100]);
  const estimate=scenarioFor(line,parts[0],parts[1],parts[2]);
  const diff=costChange(result.currentMonthlyCost,estimate.optimizedMonthlyCost);
  const keys=["New cache hits","New batch coverage","Easy work routed"];
  const available=[line.repeatedPrefixPct-(line.alreadyCachedPct??0),line.batchEligiblePct-(line.alreadyBatchedPct??0),
    ["chat","rag","code","agentic"].includes(line.taskType)?line.routingPct??0:0];
  return <details>
    <summary>Test the assumptions for {line.label}</summary>
    <p><b>{inferredCount?inferredCount+" estimated fields to check":"No fields marked as inferred"}</b> · {result.eligibleCount} eligible plans. Quality is a task rating based on published evidence. It has not been measured on your workload.</p>
    <p>Choose how much of each new opportunity actually works. Zero keeps existing discounts on the current bill. Each change reranks the eligible plans for this job only.</p>
    {keys.map((key,i)=><label className="check-range" key={key}>
      <span>{key} <b>{available[i]>0?parts[i]+"% of opportunity":"No added share"}</b></span>
      <input aria-label={key} type="range" min={0} max={100} step={5} disabled={available[i]<=0}
        value={available[i]>0?parts[i]:0} onChange={e=>setParts(parts.map((p,j)=>i===j?Number(e.target.value):p))} />
    </label>)}
    <p className="check-output" role="status"><strong>{estimate.recommendedModel.name} · {usd(estimate.optimizedMonthlyCost)}/mo</strong><br/>
      {diff.monthly?usd(diff.monthly)+(diff.increase?" more":" less")+" than today per month":"Same estimated bill"}
      {estimate.routingSplitNote&&<> · {estimate.routingSplitNote}</>}
    </p>
    <button type="button" onClick={()=>setParts([0,0,0])}>No new discounts or routing</button>
    <button type="button" onClick={()=>setParts([100,100,100])}>Reset scenario</button>
  </details>;
}
function Trial({result}: {result:LineCostResult}){
  const [fields,setFields]=useState(["","","","",""]);
  const data=fields.every((v,i)=>(i<3?/^\d+$/:/^\d+(?:\.\d{1,9})?$/).test(v))
    ?compareTrials(+fields[0],+fields[1],+fields[2],+fields[3],+fields[4]):null;
  return <details>
    <summary>Compare real test results for {result.label}</summary>
    <p>Test the same prompts on <strong>{result.currentModel.name}</strong> and the proposed <strong>{result.recommendedModel.name}</strong> plan. Use one grading rule. Include failed calls and retries in each total. This worksheet makes no model calls.</p>
    <div className="comparison-fields">{["Prompts per plan","Accepted today","Accepted on proposal","Current test cost (USD)","Proposed test cost (USD)"].map((name,i)=>
      <label key={name}>{name}<input value={fields[i]} autoComplete="off" inputMode={i<3?"numeric":"decimal"} maxLength={20} onChange={e=>setFields(fields.map((s,j)=>i===j?e.target.value:s))}/></label>)}</div>
    <div role="status">{data?<p className="check-output"><strong>{data.status}</strong><br/>Per accepted answer · today {unit(data.oldUnit)} · proposal {unit(data.newUnit)}. Check response times and critical failures separately.</p>:
      fields.some(Boolean)?"Enter five valid values. Accepted counts must be whole numbers from zero to the number tested.":null}</div>
    <button type="button" onClick={()=>setFields(["","","","",""])}>Clear test data</button>
  </details>;
}

export function PlanChecks({line,result,report,inferredCount}:Job & {report:CostReport}){
  const [bill,setBill]=useState("");
  const gap=invoiceGap(bill,report.currentMonthlySpend);
  return <section className="plan-checks print:hidden" aria-label="Verify the estimate">
    <div><h3 className="font-serif-display text-xl font-bold">Check before switching</h3>
      <p>Private to this screen. These entries clear when you leave Results and stay out of public reports. Job checks reset when you switch jobs.</p></div>
    <details>
      <summary>Compare your invoice with the estimate</summary>
      <p>Use the same month and all {report.lines.length} jobs. Enter the token subtotal before tax, credits, tools and subscriptions. Current estimate <strong>{usd(report.currentMonthlySpend)}</strong>.</p>
      <label>Invoice subtotal (USD)<input value={bill} autoComplete="off" inputMode="decimal" maxLength={15} placeholder="0.00" onChange={e=>setBill(e.target.value)}/></label>
      <div role="status">{bill.trim()&&(!gap?"Enter a nonnegative USD amount with up to two decimals.":<p className="check-output">{gap.direction==="equal"?"The amounts match to the cent.":<><strong>{usd(gap.amount)} {gap.direction} the estimate.</strong> Check cache writes, retries, regional prices, long prompts and negotiated rates. Review the inputs before using the savings figure.</>}</p>)}</div>
    </details>
    <TryPlan key={"scenario-"+line.id} line={line} result={result} inferredCount={inferredCount}/>
    <Trial key={"trial-"+line.id} result={result}/>
  </section>;
}
const guide = {
  panel1:["Describe one job per model. Remove secrets first. Manual entry stays in your browser until you save.",
    "हर मॉडल का काम अलग लिखें। पासवर्ड या एपीआई कुंजी न लिखें। मैन्युअल जानकारी रिपोर्ट सहेजने तक आपके ब्राउज़र में रहती है।"],
  panel2:["Check each job. Already cached and already batched are parts of existing usage. Only confirm when the figures match your records.",
    "हर काम की संख्या जाँचें। पहले से कैश या बैच में शामिल हिस्से को दोबारा न जोड़ें। बिल से मिलाने के बाद ही पुष्टि करें।"],
  panel3:["Compare monthly prices for each job. Try fewer cache hits and test real answers before switching. The extra 20% is optional.",
    "हर काम की मासिक कीमत मिलाएँ। कम कैश हिट के साथ भी हिसाब देखें। मॉडल बदलने से पहले उसके उत्तर जाँचें। अतिरिक्त 20% छूट वैकल्पिक है।"],
  panel4:["Save a PDF without an email. Anyone with a public link can see usage figures, models and costs.",
    "ईमेल दिए बिना पीडीएफ सहेजें। सार्वजनिक लिंक पाने वाला कोई भी व्यक्ति इस्तेमाल की मात्रा, मॉडल और खर्च देख सकता है।"]
};
export function StageGuide({view}:{view:keyof typeof guide}){
  return <details key={view} className="stage-guide print:hidden">
    <summary>Quick help · <span lang="hi">हिंदी में मदद</span></summary>
    <p>{guide[view][0]}</p><p lang="hi">{guide[view][1]}</p>
  </details>;
}
