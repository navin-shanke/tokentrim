"use client";
import { useRef, useState } from "react";
import type { ModelSpec } from "@/lib/pricing";
import { readUsageCsv, importLimit, type CsvImportResult, type JobVolumes } from "@/lib/usage-import";

export interface CsvApplyPayload {
  volumes: JobVolumes;
  alreadyBatchedPct: number | null;
  cachePct: number | null;
}

export function UsageImport({
  model,
  currentBatchEligiblePct,
  currentRepeatedPrefixPct,
  apply,
}: {
  model: ModelSpec;
  currentBatchEligiblePct: number;
  currentRepeatedPrefixPct: number;
  apply: (payload: CsvApplyPayload) => void;
}) {
  const [csv, setCsv] = useState<CsvImportResult | null>(null);
  const [status, setStatus] = useState("");
  const seq = useRef(0);
  if (!["openai", "anthropic"].includes(model.provider)) return null;

  async function preview(file?: File) {
    const id = ++seq.current;
    setCsv(null);
    setStatus("");
    if (!file) return;
    if (file.size > importLimit) {
      setStatus("The CSV limit is 512 KiB.");
      return;
    }
    try {
      const text = await file.text();
      if (seq.current === id) setCsv(readUsageCsv(text, model));
    } catch (e) {
      if (seq.current === id) setStatus(e instanceof Error ? e.message : "Could not read this CSV.");
    }
  }

  const batchConflict =
    csv && csv.alreadyBatchedPct !== null && csv.alreadyBatchedPct > currentBatchEligiblePct;
  const cacheConflict =
    csv && csv.cachePct !== null && csv.cachePct > currentRepeatedPrefixPct;
  const roundingGap =
    csv &&
    (csv.volumes.exactInputTokens !== csv.volumes.monthlyRequests * csv.volumes.avgInputTokens ||
      csv.volumes.exactOutputTokens !== csv.volumes.monthlyRequests * csv.volumes.avgOutputTokens);

  return (
    <details
      className="rounded-lg border border-[#C4D3C7] bg-[#F7F9F5] p-3 text-sm"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          seq.current++;
          setCsv(null);
          setStatus("");
        }
      }}
    >
      <summary className="font-semibold text-[#175139] cursor-pointer">
        Import monthly text usage from CSV
      </summary>
      <p className="mt-2">
        Choose one month for <code>{model.id}</code>. The file stays in your browser. Include only
        text usage. Check the period before applying. The file may include a date column.
      </p>
      <p className="my-2">Use these columns</p>
      <code className="block text-xs select-all">
        {model.provider === "anthropic"
          ? "model,requests,uncached_input_tokens,cache_read_input_tokens,cache_creation_input_tokens,output_tokens"
          : "model,num_model_requests,input_tokens,input_cached_tokens,output_tokens"}
      </code>
      <input
        type="file"
        aria-label="Monthly usage CSV"
        accept=".csv,text/csv"
        className="block mt-3"
        onChange={(e) => {
          void preview(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div role="status" className="mt-2 space-y-1.5">
        {status}
        {csv && (
          <>
            <b className="block">
              {csv.volumes.monthlyRequests.toLocaleString("en-US")} calls ·{" "}
              {csv.volumes.avgInputTokens.toLocaleString("en-US")} input ·{" "}
              {csv.volumes.avgOutputTokens.toLocaleString("en-US")} output per call
            </b>
            <p className="text-xs text-[#33463A]">
              Billing month: <strong>{csv.period ?? "No date column"}</strong> · Measured cache
              reads: <strong>{csv.cachePct === null ? "unknown" : `${csv.cachePct.toFixed(2)}%`}</strong>{" "}
              · Already batched:{" "}
              <strong>
                {csv.alreadyBatchedPct === null ? "not in CSV" : `${csv.alreadyBatchedPct}%`}
              </strong>
              . Write premiums are excluded.
            </p>
            {roundingGap && (
              <p className="text-xs text-[#33463A]">
                Exact imported totals ({csv.volumes.exactInputTokens.toLocaleString("en-US")} in /{" "}
                {csv.volumes.exactOutputTokens.toLocaleString("en-US")} out) are preserved for cost
                calculation; per-request averages are rounded for display.
              </p>
            )}
            {(batchConflict || cacheConflict) && (
              <p className="text-xs text-[#9A3412]">
                Existing form assumptions differ ({batchConflict ? `already batched ${csv.alreadyBatchedPct}% > eligible ${currentBatchEligiblePct}%` : ""}
                {batchConflict && cacheConflict ? "; " : ""}
                {cacheConflict ? `measured cache ${csv.cachePct!.toFixed(1)}% > repeated prefix ${currentRepeatedPrefixPct}%` : ""}
                ). Review discount fields after applying.
              </p>
            )}
            {csv.period === null && (
              <p className="text-xs text-[#9A3412]">
                No date column in CSV — make sure this file covers one billing month before applying.
              </p>
            )}
            <button
              type="button"
              className="font-semibold text-[#15573a] underline py-1 cursor-pointer"
              onClick={() => {
                apply({
                  volumes: csv.volumes,
                  alreadyBatchedPct: csv.alreadyBatchedPct,
                  cachePct: csv.cachePct,
                });
                setCsv(null);
                setStatus("Applied monthly totals. Check existing discounts before confirming.");
              }}
            >
              Use these monthly totals
            </button>
          </>
        )}
      </div>
    </details>
  );
}
