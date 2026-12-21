"use client";
import {useState} from "react";
import {type WorkloadLineInput, type CostReport, type LineCostResult, costChange} from "@/lib/cost-engine";
import {invoiceGap, scenarioFor, compareOutcomeCosts} from "@/lib/plan-checks";

const usd = (v:number) => v.toLocaleString("en-US",{style:"currency",currency:"USD"});
const unit = (v:number|null) => v===null?"No accepted answers":v>0&&v<0.000001?"< $0.000001":v.toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:6});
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
  const [tasks,setTasks]=useState("");
  const [curAccepted,setCurAccepted]=useState("");
  const [propAccepted,setPropAccepted]=useState("");
  const [curApi,setCurApi]=useState("");
  const [propApi,setPropApi]=useState("");
  const [curTool,setCurTool]=useState("0");
  const [propTool,setPropTool]=useState("0");
  const [curRetries,setCurRetries]=useState("");
  const [propRetries,setPropRetries]=useState("");
  const [curLatency,setCurLatency]=useState("");
  const [propLatency,setPropLatency]=useState("");

  const isInt = (s:string) => /^\d+$/.test(s.trim());
  const isDec = (s:string) => /^\d+(?:\.\d{1,9})?$/.test(s.trim());
  const hasCore = [tasks,curAccepted,propAccepted].every(isInt) && [curApi,propApi].every(isDec);
  const optOk =
    isDec(curTool) &&
    isDec(propTool) &&
    (!curRetries.trim() || isInt(curRetries)) &&
    (!propRetries.trim() || isInt(propRetries)) &&
    (!curLatency.trim() || isDec(curLatency)) &&
    (!propLatency.trim() || isDec(propLatency));

  const comparison = hasCore && optOk
    ? compareOutcomeCosts(
        {
          tasks: +tasks,
          accepted: +curAccepted,
          apiSpend: +curApi,
          toolSpend: +curTool,
          retries: curRetries.trim() ? +curRetries : undefined,
          latencyMs: curLatency.trim() ? +curLatency : undefined,
        },
        {
          tasks: +tasks,
          accepted: +propAccepted,
          apiSpend: +propApi,
          toolSpend: +propTool,
          retries: propRetries.trim() ? +propRetries : undefined,
          latencyMs: propLatency.trim() ? +propLatency : undefined,
        }
      )
    : null;

  const anyEntered = [tasks,curAccepted,propAccepted,curApi,propApi,curRetries,propRetries,curLatency,propLatency].some(s=>s.trim()!=="");
  const isCheaperEffective = Boolean(comparison && comparison.effectiveDiffPct !== null && comparison.effectiveDiffPct > 0);
  const isHigherEffective = Boolean(comparison && comparison.effectiveDiffPct !== null && comparison.effectiveDiffPct < 0);

  return <details>
    <summary>Real-world cost comparison · {result.label}</summary>
    <p>A cheaper model can cost more when retries, tool calls and failed tasks are included. Compare results from the same set of test tasks on <strong>{result.currentModel.name}</strong> and <strong>{result.recommendedModel.name}</strong>. Total API spend includes all LLM calls, retries and failed attempts.</p>
    <div className="comparison-fields">
      <label>Number of test tasks<input value={tasks} autoComplete="off" inputMode="numeric" maxLength={10} onChange={e=>setTasks(e.target.value)}/></label>
      <label>Accepted answers ({result.currentModel.name})<input value={curAccepted} autoComplete="off" inputMode="numeric" maxLength={10} onChange={e=>setCurAccepted(e.target.value)}/></label>
      <label>Accepted answers ({result.recommendedModel.name})<input value={propAccepted} autoComplete="off" inputMode="numeric" maxLength={10} onChange={e=>setPropAccepted(e.target.value)}/></label>
      <label>Total API spend — current (USD, incl. retries)<input value={curApi} autoComplete="off" inputMode="decimal" maxLength={15} onChange={e=>setCurApi(e.target.value)}/></label>
      <label>Total API spend — proposed (USD, incl. retries)<input value={propApi} autoComplete="off" inputMode="decimal" maxLength={15} onChange={e=>setPropApi(e.target.value)}/></label>
    </div>
    <details className="mt-2">
      <summary>Optional: Retries, external tool costs &amp; latency</summary>
      <p className="text-xs">Retry count is diagnostic only (not multiplied into API spend). Tool spend defaults to $0 (assuming no external tool fees outside API spend). Leave unmeasured fields blank.</p>
      <div className="comparison-fields">
        <label>Total retry attempts (current)<input value={curRetries} autoComplete="off" inputMode="numeric" maxLength={10} placeholder="Not measured" onChange={e=>setCurRetries(e.target.value)}/></label>
        <label>Total retry attempts (proposed)<input value={propRetries} autoComplete="off" inputMode="numeric" maxLength={10} placeholder="Not measured" onChange={e=>setPropRetries(e.target.value)}/></label>
        <label>Additional tool cost — current (USD)<input value={curTool} autoComplete="off" inputMode="decimal" maxLength={15} onChange={e=>setCurTool(e.target.value)}/></label>
        <label>Additional tool cost — proposed (USD)<input value={propTool} autoComplete="off" inputMode="decimal" maxLength={15} onChange={e=>setPropTool(e.target.value)}/></label>
        <label>Average latency — current (ms)<input value={curLatency} autoComplete="off" inputMode="decimal" maxLength={10} placeholder="Not measured" onChange={e=>setCurLatency(e.target.value)}/></label>
        <label>Average latency — proposed (ms)<input value={propLatency} autoComplete="off" inputMode="decimal" maxLength={10} placeholder="Not measured" onChange={e=>setPropLatency(e.target.value)}/></label>
      </div>
    </details>
    <div role="status" className="mt-3 space-y-2">
      {comparison ? (
        <>
          <div className="overflow-x-auto rounded border border-[#dedbce] bg-white">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#f5f4ee] text-[#33463A]">
                <tr>
                  <th className="p-2">Metric</th>
                  <th className="p-2">Current</th>
                  <th className="p-2">Proposed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae0]">
                <tr><td className="p-2">API spend</td><td className="p-2 font-mono">{usd(+curApi)}</td><td className="p-2 font-mono">{usd(+propApi)}</td></tr>
                <tr><td className="p-2">Additional tool costs</td><td className="p-2 font-mono">{usd(+curTool)}</td><td className="p-2 font-mono">{usd(+propTool)}</td></tr>
                <tr><td className="p-2 font-semibold">Total effective cost</td><td className="p-2 font-mono font-semibold">{usd(comparison.current.totalCost)}</td><td className="p-2 font-mono font-semibold">{usd(comparison.proposed.totalCost)}</td></tr>
                <tr><td className="p-2">Successful tasks</td><td className="p-2 font-mono">{curAccepted} / {tasks}</td><td className="p-2 font-mono">{propAccepted} / {tasks}</td></tr>
                <tr><td className="p-2">Success rate</td><td className="p-2 font-mono">{comparison.current.successRate.toFixed(1)}%</td><td className="p-2 font-mono">{comparison.proposed.successRate.toFixed(1)}%</td></tr>
                <tr><td className="p-2">Retry attempts</td><td className="p-2 font-mono">{curRetries.trim() || "Not measured"}</td><td className="p-2 font-mono">{propRetries.trim() || "Not measured"}</td></tr>
                <tr><td className="p-2">Retries per task</td><td className="p-2 font-mono">{comparison.current.retriesPerTask === null ? "Not measured" : comparison.current.retriesPerTask.toFixed(2)}</td><td className="p-2 font-mono">{comparison.proposed.retriesPerTask === null ? "Not measured" : comparison.proposed.retriesPerTask.toFixed(2)}</td></tr>
                <tr><td className="p-2">Average latency</td><td className="p-2 font-mono">{comparison.current.latencyMs === null ? "Not measured" : `${comparison.current.latencyMs} ms`}</td><td className="p-2 font-mono">{comparison.proposed.latencyMs === null ? "Not measured" : `${comparison.proposed.latencyMs} ms`}</td></tr>
                <tr className={isCheaperEffective ? "bg-[#ECFDF5] text-[#047857] font-bold" : isHigherEffective ? "bg-[#FFF7ED] text-[#9A3412] font-bold" : "font-bold"}>
                  <td className="p-2">Cost per successful task</td>
                  <td className="p-2 font-mono">{unit(comparison.current.costPerSuccessfulTask)}</td>
                  <td className="p-2 font-mono">
                    {unit(comparison.proposed.costPerSuccessfulTask)}
                    {comparison.effectiveDiffPct !== null && comparison.effectiveDiffPct !== 0 && (
                      <span className="ml-1 text-xs">
                        ({Math.abs(comparison.effectiveDiffPct).toFixed(2)}% {comparison.effectiveDiffPct > 0 ? "lower" : "higher"})
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          {comparison.zeroAccepted && (
            <p className="rounded border-l-4 border-[#9A3412] bg-[#FFF7ED] p-2.5 text-xs text-[#9A3412]">
              No successful tasks recorded. Effective cost cannot be calculated.
            </p>
          )}
          {comparison.lowerApiHigherEffective && (
            <p className="rounded border-l-4 border-[#9A3412] bg-[#FFF7ED] p-2.5 text-xs text-[#9A3412]">
              Lower API spending, but higher cost per successful task. Review retries, tool expenses and failed responses before switching.
            </p>
          )}
          {comparison.lowerSuccessRate && (
            <p className="rounded border-l-4 border-[#9A3412] bg-[#FFF7ED] p-2.5 text-xs text-[#9A3412]">
              The proposed model completed fewer tasks successfully. Validate output quality before switching.
            </p>
          )}
          {comparison.latencyDeltaMs !== null && (
            <p className="rounded border-l-4 border-[#9A3412] bg-[#FFF7ED] p-2.5 text-xs text-[#9A3412]">
              Higher measured latency on proposed model: +{comparison.latencyDeltaMs.toFixed(0)} ms average end-to-end latency.
            </p>
          )}
          <p className="text-xs text-[#43564a]">
            Based on your entered trial measurements. TokenTrim does not automatically execute or benchmark these models.
          </p>
        </>
      ) : anyEntered ? (
        <p className="text-xs text-[#9A3412]">Enter valid nonnegative test values. Accepted tasks must be whole numbers from zero to the number tested.</p>
      ) : null}
    </div>
    <button type="button" onClick={()=>{setTasks("");setCurAccepted("");setPropAccepted("");setCurApi("");setPropApi("");setCurTool("0");setPropTool("0");setCurRetries("");setPropRetries("");setCurLatency("");setPropLatency("");}}>Clear test data</button>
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
