import { useEffect, useRef, useState } from "react";
import { findModels } from "@/lib/model-finder";
import { TASK_LABELS } from "@/lib/workload";
import { CATALOG_DATE } from "@/lib/pricing";
import { formatUsd } from "@/lib/formatting";

const initial = { task: "chat", quality: "good_enough", users: "1000", calls: "10",
  input: "2000", output: "500", budget: "" };
const labels = { users: "Monthly active users", calls: "Calls per user per month",
  input: "Input tokens per call", output: "Output tokens per call", budget: "Monthly budget (USD, optional)" };
const control = "mt-1 block w-full min-w-0 rounded-lg border border-[#ADAFA4] bg-white p-2 text-base font-normal";
const money = (n: number) => n > 0 && n < 0.01 ? "< $0.01" : formatUsd(n);

export default function ModelFinder({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, set] = useState(initial);
  const result = findModels(values);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="finder-title" onCancel={onClose}
      className="m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-auto overscroll-contain rounded-2xl bg-[#FFFEF8] p-5 text-[#192D24] shadow-xl backdrop:bg-black/50">
      <div className="flex items-center justify-between gap-2">
        <h2 id="finder-title" className="font-serif-display text-2xl font-bold">Find my model</h2>
        <button type="button" className="cursor-pointer rounded-lg border px-3 py-2" onClick={onClose}>Close</button>
      </div>
      <p className="my-3 text-sm">Start with these example numbers or enter your own. This estimate stays separate from your audit and resets on close.</p>
      <div className="grid grid-cols-1 gap-3 text-sm font-semibold sm:grid-cols-2">
        <label>Task<select className={control} value={values.task} onChange={e=>set({...values,task:e.target.value})}>
          {Object.entries(TASK_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>Minimum quality<select className={control} value={values.quality} onChange={e=>set({...values,quality:e.target.value})}>
          <option value="cheapest">Basic</option><option value="good_enough">Balanced</option><option value="frontier">Frontier</option>
        </select></label>
        {(Object.keys(labels) as (keyof typeof labels)[]).map(key=>
          <label key={key}>{labels[key]}<input className={control} type="number" min={key==="budget"?0:1}
            step={key==="budget"?"0.01":1} value={values[key]} placeholder={key==="budget"?"No limit":undefined}
            onChange={e=>set({...values,[key]:e.target.value})}/></label>)}
      </div>
      <p className="my-4 text-sm">Estimates use reviewed standard text rates checked {CATALOG_DATE} (excluding cache writes, storage, taxes, regional markups, and tool usage). No cache, batch or routing discounts are applied. Quality tiers are estimates—not guaranteed accuracy, latency, or reliability. TokenTrim ranks reviewed plans and does not route live production traffic.</p>
      <div aria-live="polite" className="space-y-2">
        {"error" in result ? <p>{result.error}</p> : <>
          <h3 className="font-semibold">{result.monthlyRequests.toLocaleString("en-US")} calls/month · Lowest eligible costs</h3>
          {!result.options.length && <p>{result.cheapest === undefined ? "No reviewed model fits these token and quality requirements." :
            "No plan fits this budget. Lowest eligible estimate: " + money(result.cheapest) + "/month."}</p>}
          {result.options.map(({model,monthly,perUser})=>
            <article key={model.id} className="rounded-lg border border-[#B8D7C5] bg-[#F0FAF4] p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-1 text-base font-bold">
                <a className="underline" href={model.source} target="_blank" rel="noreferrer">{model.name}</a>
                <span>{money(monthly)}/mo</span>
              </div>
              <p>{model.providerName} · {money(perUser)}/user/month</p>
              <p>Fits the task, quality floor and token limits. {model.tradeOff}</p>
            </article>)}
        </>}
      </div>
    </dialog>
  );
}
