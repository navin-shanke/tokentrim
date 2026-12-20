"use client";

import { useState } from "react";
import { usageFor, type UsageSample } from "@/lib/usage";
import type { ProviderId } from "@/lib/pricing";

export function UsageCheck({provider,apply}:{provider:ProviderId; apply:(u:UsageSample)=>void}) {
  const [text,setText]=useState("");
  const [feedback,setFeedback]=useState("");
  let usage:UsageSample|undefined;
  let message="";
  if(!["openai","anthropic","google"].includes(provider))return null;
  if(text.trim()){
    try { usage=usageFor(provider,text); }
    catch(e){ message=e instanceof Error && e.name==="Error"?e.message:"Check the JSON and selected provider. Paste a single usage object."; }
  }
  const sample=usage;
  return <details className="rounded-lg border border-[#C4D3C7] bg-[#F7F9F5] p-3 text-sm" onToggle={e=>{if(!e.currentTarget.open){setText("");setFeedback("");}}}>
    <summary className="font-semibold text-[#175139] cursor-pointer">Check tokens from one API response</summary>
    <p className="mt-2">Paste just the <code>{provider==="google"?"usageMetadata":"usage"}</code> JSON from a representative text call. Leave out messages and keys. This check runs in your browser. A single call may differ from your average.</p>
    <textarea aria-label="Usage JSON" autoComplete="off" spellCheck={false} maxLength={8192} rows={3} value={text}
      onChange={e=>{setText(e.target.value);setFeedback("");}}
      className="my-2 block w-full border border-[#BACABD] rounded bg-white p-2 font-mono text-xs"
      placeholder={provider==="google"?'{"promptTokenCount":1200,"candidatesTokenCount":200}':'{"input_tokens":1200,"output_tokens":200}'} />
    <div role="status">{feedback || message}
      {sample && <><p><strong>{sample.input} input · {sample.output} output</strong> · cache reads {sample.read===undefined?"unknown":sample.read} · writes {sample.writes===undefined?"unknown":sample.writes}</p>
      <p>{provider==="google"?"Thoughts count toward output.":provider==="anthropic"?"Reads and writes count toward total input once.":"Cached input and reasoning are already inside the totals."} Only input and output averages will change. Review cache shares separately. Write premiums are excluded.</p>
      <button type="button" className="mt-2 underline font-semibold text-[#15573A]" onClick={()=>{apply(sample);setText("");setFeedback("Applied both token counts. Check the monthly volume and discount fields.");}}>Use these token counts</button></>}
    </div>
  </details>;
}
