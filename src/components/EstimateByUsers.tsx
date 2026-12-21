"use client";

import { useState } from "react";
import { calculateLineCost, type WorkloadLineInput } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/formatting";
import { WORKLOAD_LIMITS } from "@/lib/pricing";

export function EstimateByUsers({
  line,
  applyRequests,
}: {
  line: WorkloadLineInput;
  applyRequests: (monthlyRequests: number) => void;
}) {
  const [mau, setMau] = useState(1000);
  const [reqPerDay, setReqPerDay] = useState(10);
  const [activeDays, setActiveDays] = useState(20);
  const [appliedNote, setAppliedNote] = useState("");

  const safeMau = Math.max(1, Math.min(10_000_000, Math.round(mau || 0)));
  const safeReq = Math.max(1, Math.min(10_000, Math.round(reqPerDay || 0)));
  const safeDays = Math.max(1, Math.min(31, Math.round(activeDays || 0)));
  const totalRequests = Math.min(WORKLOAD_LIMITS.MAX_REQUESTS, safeMau * safeReq * safeDays);
  const overLimit = safeMau * safeReq * safeDays > WORKLOAD_LIMITS.MAX_REQUESTS;

  const canPrice =
    line.avgInputTokens >= 1 &&
    line.avgOutputTokens >= 1 &&
    line.avgInputTokens <= WORKLOAD_LIMITS.MAX_INPUT_TOKENS &&
    line.avgOutputTokens <= WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS;

  let currentMonthly = 0;
  let optimizedMonthly = 0;
  if (canPrice) {
    try {
      const res = calculateLineCost({
        ...line,
        monthlyRequests: totalRequests,
        exactInputTokens: undefined,
        exactOutputTokens: undefined,
      });
      currentMonthly = res.currentMonthlyCost;
      optimizedMonthly = res.optimizedMonthlyCost;
    } catch {
      currentMonthly = 0;
      optimizedMonthly = 0;
    }
  }
  const perUserCurrent = currentMonthly / safeMau;
  const perUserOptimized = optimizedMonthly / safeMau;

  return (
    <details
      className="rounded-lg border border-[#C4D3C7] bg-[#F7F9F5] p-3 text-sm"
      onToggle={(e) => {
        if (!e.currentTarget.open) setAppliedNote("");
      }}
    >
      <summary className="font-semibold text-[#175139] cursor-pointer">
        Estimate by users (pre-launch forecast)
      </summary>
      <p className="mt-2 text-xs text-[#33463A]">
        Forecast monthly requests and cost per active user before launch using your per-request
        token averages and current pricing catalog.
      </p>
      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <label className="block font-medium text-[#374151]">
          Monthly active users
          <input
            type="number"
            min={1}
            max={10000000}
            aria-label="Expected monthly active users"
            value={mau || ""}
            onChange={(e) => {
              setMau(Number(e.target.value));
              setAppliedNote("");
            }}
            className="mt-1 block w-full rounded border border-[#BACABD] bg-white px-2.5 py-1.5 font-mono tabular-nums text-[13px]"
          />
        </label>
        <label className="block font-medium text-[#374151]">
          Requests / user / day
          <input
            type="number"
            min={1}
            max={10000}
            aria-label="Requests per user per day"
            value={reqPerDay || ""}
            onChange={(e) => {
              setReqPerDay(Number(e.target.value));
              setAppliedNote("");
            }}
            className="mt-1 block w-full rounded border border-[#BACABD] bg-white px-2.5 py-1.5 font-mono tabular-nums text-[13px]"
          />
        </label>
        <label className="block font-medium text-[#374151]">
          Active days / month
          <input
            type="number"
            min={1}
            max={31}
            aria-label="Active days per month"
            value={activeDays || ""}
            onChange={(e) => {
              setActiveDays(Number(e.target.value));
              setAppliedNote("");
            }}
            className="mt-1 block w-full rounded border border-[#BACABD] bg-white px-2.5 py-1.5 font-mono tabular-nums text-[13px]"
          />
        </label>
      </div>
      <div className="mt-2.5 rounded border border-[#D9E1D7] bg-white p-2.5 text-xs space-y-1">
        <div className="flex flex-wrap justify-between gap-2">
          <span className="text-[#4B5563]">Total monthly requests</span>
          <strong className="font-mono tabular-nums">
            {totalRequests.toLocaleString("en-US")} requests/mo
          </strong>
        </div>
        {canPrice ? (
          <>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[#4B5563]">Est. monthly cost (current → proposed)</span>
              <strong className="font-mono tabular-nums text-[#15573A]">
                {formatUsd(currentMonthly)} → {formatUsd(optimizedMonthly)}
              </strong>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[#4B5563]">Cost per active user (current → proposed)</span>
              <strong className="font-mono tabular-nums">
                {formatUsd(perUserCurrent)} → {formatUsd(perUserOptimized)} / user
              </strong>
            </div>
          </>
        ) : (
          <p className="text-[#9A3412]">
            Enter input and output tokens per request below to preview monthly cost per user.
          </p>
        )}
        {overLimit && (
          <p className="text-[#9A3412]">
            Capped at {WORKLOAD_LIMITS.MAX_REQUESTS.toLocaleString("en-US")} monthly requests.
          </p>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="underline font-semibold text-[#15573A] cursor-pointer text-xs"
          onClick={() => {
            applyRequests(totalRequests);
            setAppliedNote(`Applied ${totalRequests.toLocaleString("en-US")} monthly requests.`);
          }}
        >
          Apply to monthly requests
        </button>
        {appliedNote && (
          <span role="status" className="text-xs text-[#15573A]">
            {appliedNote}
          </span>
        )}
      </div>
    </details>
  );
}
