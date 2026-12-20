"use client";
import {useRef, useState} from "react";
import type {ModelSpec} from "@/lib/pricing";
import {readUsageCsv,importLimit,type JobVolumes} from "@/lib/usage-import";

export function UsageImport({model,apply}:{model:ModelSpec; apply:(fields:JobVolumes)=>void}){
  const [csv,setCsv]=useState<ReturnType<typeof readUsageCsv>|null>(null);
  const [status,setStatus]=useState("");
  const seq=useRef(0);
  if(!["openai","anthropic"].includes(model.provider))return null;
  async function preview(file?:File) {
    const id=++seq.current;
    setCsv(null);setStatus("");
    if(!file)return;
    if(file.size>importLimit){setStatus("The CSV limit is 512 KiB.");return;}
    try {
      const text=await file.text();
      if(seq.current===id)setCsv(readUsageCsv(text,model));
    }catch(e){if(seq.current===id)setStatus(e instanceof Error?e.message:"Could not read this CSV.");}
  }
  return <details className="rounded-lg border border-[#C4D3C7] bg-[#F7F9F5] p-3 text-sm" onToggle={e=>{if(!e.currentTarget.open){seq.current++;setCsv(null);setStatus("");}}}>
    <summary className="font-semibold text-[#175139] cursor-pointer">Import monthly text usage from CSV</summary>
    <p className="mt-2">Choose one month for <code>{model.id}</code>. The file stays in your browser. Include only text usage. Check the period before applying. The file may include a date column.</p>
    <p className="my-2">Use these columns</p>
    <code className="block text-xs select-all">{model.provider==="anthropic"?"model,requests,uncached_input_tokens,cache_read_input_tokens,cache_creation_input_tokens,output_tokens":"model,num_model_requests,input_tokens,input_cached_tokens,output_tokens"}</code>
    <input type="file" aria-label="Monthly usage CSV" accept=".csv,text/csv" className="block mt-3" onChange={e=>{void preview(e.target.files?.[0]);e.target.value="";}}/>
    <div role="status">{status}
      {csv&&<><b>{csv.volumes.monthlyRequests.toLocaleString("en-US")} calls · {csv.volumes.avgInputTokens} input · {csv.volumes.avgOutputTokens} output per call</b>
        <p>Cache reads {csv.cachePct===null?"unknown":csv.cachePct.toFixed(2)+"%"} · averages rounded. Check the discount fields separately. Write premiums are excluded.</p>
        <button type="button" className="font-semibold text-[#15573a] underline py-2" onClick={()=>{apply(csv.volumes);setCsv(null);setStatus("Applied the three usage values. Check existing discounts before confirming.");}}>Use these monthly totals</button></>}
    </div>
  </details>;
}
