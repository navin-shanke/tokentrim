"use client";
import { useEffect, useMemo, useState } from "react";
import { rankMarket, type Market as Feed } from "@/lib/market";
import type { WorkloadLineInput } from "@/lib/cost-engine";

const money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2});
export function Market({line}:{line:WorkloadLineInput}) {
  const [feed,setFeed]=useState<Feed|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [query,setQuery]=useState("");
  const [mode,setMode]=useState("graded");
  const [limit,setLimit]=useState(5);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>{controller.abort();setFailed(true);},10000);
    fetch("/api/market",{signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<Feed>;})
      .then(v=>{if (!Array.isArray(v?.models) || typeof v.asOf!=="string")throw Error();if (!controller.signal.aborted)setFeed(v);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);}).finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);controller.abort();};
  },[attempt]);
  const rows=useMemo(()=>feed ? rankMarket(feed.models,line,new Date().toISOString().slice(0,10)) : [],[feed,line]);
  const matches=rows.filter(m=>(mode!=="graded" || m.qualified) && (m.id.startsWith("qwen/") ? "alibaba "+m.id : m.id).toLowerCase().includes(query.trim().toLowerCase()));
  if(mode==="new")matches.sort((a,b)=>b.created-a.created);
  return <section className="rounded-xl border border-[#C4D3C7] bg-white p-5 sm:p-6 space-y-3 print:hidden">
    <div className="flex flex-wrap justify-between gap-2 items-center">
      <h3 className="font-serif-display text-xl font-bold">Market prices for {line.label}</h3>
      <span role="status" className="font-mono text-xs text-[#385746]">{feed?
        (feed.source==="feed"?"OpenRouter feed":feed.source==="stale"?"Last successful feed":"Offline snapshot")+" · "+feed.asOf.slice(0,10)
        :failed?"Market unavailable":"Checking market prices…"}</span>
    </div>
    <p className="text-sm text-[#46524B]">Compare text input and output at OpenRouter list rates. These estimates exclude caching, batching and routing. They stay separate from your saved plan and provider settings. No workload data goes to OpenRouter.</p>
    {failed && <button type="button" className="text-sm underline" onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>Retry market prices</button>}
    {feed && <>
      <div className="flex flex-col sm:flex-row gap-2">
        <select aria-label="Market view" value={mode} onChange={e=>{setMode(e.target.value);setLimit(5);}} className="rounded-md border border-[#BACABD] p-2 text-sm bg-[#F5F8F4]">
          <option value="graded">Meets reviewed tier</option><option value="all">All prices, lowest first</option><option value="new">Newest listings</option>
        </select>
        <input type="search" aria-label="Search market" className="flex-1 min-w-0 border border-[#BACABD] rounded-md p-2 text-sm" placeholder="Search Qwen, NVIDIA, Mistral…" value={query} onChange={e=>{setQuery(e.target.value);setLimit(5);}}/>
      </div>
      <p className="text-xs text-[#46524B]">{matches.length} matches · {rows.length} fit the token limits · {feed.models.length} priced text listings. New listings need a task review before they can be recommended.</p>
      {!matches.length && <p className="text-sm">No matches in this view. Switch to All prices or clear the search.</p>}
      <ul className="divide-y divide-[#E5E8DF]">{matches.slice(0,limit).map(m=><li key={m.id} className="py-3 flex flex-wrap justify-between gap-2 items-center">
        <div className="min-w-0 flex-1 basis-64">
          <a className="text-sm font-bold text-[#145139] underline underline-offset-2 [overflow-wrap:anywhere]" href={"https://openrouter.ai/"+m.id} target="_blank" rel="noopener noreferrer">{m.id}</a>
          <div className="text-xs text-[#46524B] mt-1">${m.input} in · ${m.output} out per 1M · {m.ctx.toLocaleString("en-US")} context</div>
          <div className="text-xs text-[#46524B] mt-1">{m.qualified?"Meets estimated tier":m.grade?"Below selected tier":"Unrated for this task"} · Listed {new Date(m.created*1000).toISOString().slice(0,10)}</div>
        </div>
        <strong className="tabular-nums text-sm">{money.format(m.monthly)}/mo</strong>
      </li>)}</ul>
      {matches.length>limit && <button type="button" className="text-sm text-[#15573A] underline cursor-pointer" onClick={()=>setLimit(l=>l+15)}>Show more listings</button>}
    </>}
  </section>;
}
