import { Market } from "@/components/Market";
import { PlanChecks } from "@/components/PlanChecks";
import { revealElement } from "@/hooks/useNavigation";
import { CostReport, LineCostResult, costChange, describePercent } from "@/lib/cost-engine";
import { formatCompact, formatEffect, formatUsd } from "@/lib/formatting";
import { CATALOG_DATE, rateFor } from "@/lib/pricing";
import { PanelView, UIWorkloadLine } from "@/lib/workload";
import React from "react";

export interface LeverSlice {
  label: string;
  detail: string;
  amount: number;
  pct: number;
  color: string;
  len?: number;
  offset?: number;
}

export interface ResultsPanelProps {
  lines: UIWorkloadLine[];
  safeLineIdx: number;
  currentLine: UIWorkloadLine;
  report: CostReport;
  currentLineResult: LineCostResult | undefined;
  net: ReturnType<typeof costChange>;
  changeLabel: string;
  amountTone: string;
  summaryTone: string;
  changePct: string;
  upgrade: boolean;
  leverBreakdown: LeverSlice[];
  donutSlices: Array<LeverSlice & { len: number; offset: number }>;
  donutCircumference: number;
  panel3Skeleton: boolean;
  chartReveal: boolean;
  demoRunning: boolean;
  showComparisonOnPanel3: boolean;
  savedReport: boolean;
  isSavingReport: boolean;
  totalMonthlyTokens: number;
  demoChartRef: React.RefObject<HTMLDivElement | null>;
  onSelectLineIdx: (idx: number) => void;
  onToggleComparison: () => void;
  onGoView: (view: PanelView) => void;
  onRequestCall: () => void;
  onJoinWaitlist: () => void;
}

export function ResultsPanel({
  lines,
  safeLineIdx,
  currentLine,
  report,
  currentLineResult,
  net,
  changeLabel,
  amountTone,
  summaryTone,
  changePct,
  upgrade,
  leverBreakdown,
  donutSlices,
  donutCircumference,
  panel3Skeleton,
  chartReveal,
  demoRunning,
  showComparisonOnPanel3,
  savedReport,
  isSavingReport,
  totalMonthlyTokens,
  demoChartRef,
  onSelectLineIdx,
  onToggleComparison,
  onGoView,
  onRequestCall,
  onJoinWaitlist,
}: ResultsPanelProps) {
  if (panel3Skeleton) {
    return (
      <section className="w-full paper-card rounded-xl p-8 sm:p-10 space-y-7 animate-pulse">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div className="min-w-0 space-y-3">
            <div className="h-3 w-44 bg-[#E5E0D4] rounded" />
            <div className="h-12 w-96 max-w-full bg-[#E5E0D4] rounded" />
            <div className="h-4 w-72 bg-[#EEEAE0] rounded" />
          </div>
          <div className="flex gap-4">
            <div className="h-20 w-36 bg-[#ECFDF5] border border-[#D8D4C8] rounded-xl" />
            <div className="h-20 w-36 bg-white border border-[#D8D4C8] rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-24 bg-white border border-[#D8D4C8] rounded-xl" />
          <div className="h-24 bg-white border border-[#D8D4C8] rounded-xl" />
          <div className="h-24 bg-[#ECFDF5] border border-[#D8D4C8] rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-6 h-64 bg-white border border-[#D8D4C8] rounded-xl" />
          <div className="lg:col-span-6 h-64 bg-white border border-[#D8D4C8] rounded-xl" />
        </div>
      </section>
    );
  }

  return (
    <section className="w-full paper-card rounded-xl p-5 sm:p-10 space-y-6 sm:space-y-7 animate-demo-pop">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#B44314] font-semibold">
            YOUR OPTIMIZATION REPORT
          </p>
          <h2 className="font-serif-display text-3xl sm:text-[52px] font-bold text-[#1A1C19] mt-1 leading-tight">
            {report.optimizedMonthlySpend > report.currentMonthlySpend ? (
              <>
                {upgrade ? "Quality upgrade" : "Estimated increase"}{" "}
                <span className="text-[#B44314] font-sans font-extrabold tracking-tight tabular-nums">
                  +{formatUsd(report.optimizedMonthlySpend - report.currentMonthlySpend)}
                </span>{" "}
                / mo
              </>
            ) : net.monthly === 0 ? (
              "No estimated cost change"
            ) : (
              <>
                Save{" "}
                <span className="text-[#1B5E3F] font-sans font-extrabold tracking-tight tabular-nums">
                  {formatUsd(net.annual)}
                </span>{" "}
                per year
              </>
            )}
          </h2>
          <p className="text-sm sm:text-[16px] text-[#4B5563] mt-1">
            {report.optimizedMonthlySpend > report.currentMonthlySpend
              ? upgrade
                ? "Some jobs need a higher quality tier. Check the cost of each job."
                : "The selected plans cost more. Keep your current setup unless you need these restrictions."
              : net.monthly === 0
                ? "The current and proposed bills are equal before the optional Meterline discount."
                : `Estimated ${changePct} reduction. Validate model quality on your own tasks.`}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-3 sm:gap-4 w-full sm:w-auto">
          <div
            className={`rounded-xl ${summaryTone} border px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5`}
          >
            <span className={`text-xl sm:text-2xl ${amountTone}`}>
              {net.increase ? "↑" : net.monthly ? "↓" : "="}
            </span>
            <div>
              <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">
                Cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"}
              </span>
              <strong className={`font-sans text-2xl sm:text-3xl font-extrabold ${amountTone}`}>
                {changePct}
              </strong>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-[#D5D0C3] px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5">
            <span className="text-xl sm:text-2xl text-[#1B5E3F]">&#9643;&#9641;</span>
            <div>
              <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">
                Workloads
              </span>
              <strong className="text-xl sm:text-2xl font-bold text-[#1A1C19]">
                {report.lines.length}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
        <div className="md:col-span-3 rounded-xl border border-[#D5D0C3] bg-white p-5">
          <span className="text-sm text-[#4B5563] block">Current monthly cost</span>
          <strong className="font-sans text-3xl font-extrabold tabular-nums text-[#1A1C19] mt-1 block">
            {formatUsd(report.currentMonthlySpend)}
          </strong>
        </div>
        <div className="hidden md:flex md:col-span-1 justify-center text-2xl text-[#4B5563] font-bold">
          &rarr;
        </div>
        <div className="md:col-span-3 rounded-xl border border-[#D5D0C3] bg-white p-5">
          <span className="text-sm text-[#4B5563] block">
            {net.increase ? "Proposed monthly cost" : "Optimized monthly cost"}
          </span>
          <strong className={`font-sans text-3xl font-extrabold tabular-nums ${amountTone} mt-1 block`}>
            {formatUsd(report.optimizedMonthlySpend)}
          </strong>
        </div>
        <div className={`md:col-span-4 rounded-xl border ${summaryTone} p-5 relative`}>
          <span className="text-sm text-[#1A1C19] font-medium block">Annual {changeLabel}</span>
          <strong
            className={`font-sans text-3xl font-extrabold tabular-nums ${amountTone} mt-1 inline-block border-b-2 border-[#B44314]/60 pb-0.5`}
          >
            {formatUsd(net.annual)}
          </strong>
        </div>
      </div>

      <div className="plan-breakdown grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div
          ref={demoChartRef}
          className="cost-contributions lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-5"
        >
          <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
            What changes your bill
          </h3>
          <p className="text-sm text-[#46524B]">
            The center shows the net bill change. Bars show each change’s share of total dollar movement.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-7">
            <svg viewBox="0 0 120 120" className="w-44 h-44 shrink-0">
              <circle cx="60" cy="60" r="46" fill="none" stroke="#EEEFE9" strokeWidth="15" />
              {donutSlices.map((s) => (
                <circle
                  key={s.label}
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="15"
                  strokeDasharray={`${chartReveal ? s.len : 0} ${donutCircumference}`}
                  strokeDashoffset={-s.offset}
                  transform="rotate(-90 60 60)"
                  className="transition-all duration-700 ease-out"
                />
              ))}
              <text
                x="60"
                y="56"
                textAnchor="middle"
                fontFamily="IBM Plex Sans, sans-serif"
                fontSize="18"
                fontWeight="800"
                fill={net.increase ? "#B44314" : "#1B5E3F"}
              >
                {chartReveal ? changePct : "0%"}
              </text>
              <text
                x="60"
                y="69"
                textAnchor="middle"
                fontFamily="IBM Plex Sans, sans-serif"
                fontSize="8"
                fill="#4B5563"
              >
                Total
              </text>
              <text
                x="60"
                y="79"
                textAnchor="middle"
                fontFamily="IBM Plex Sans, sans-serif"
                fontSize="8"
                fill="#4B5563"
              >
                {net.increase ? "Increase" : net.monthly ? "Reduction" : "Change"}
              </text>
            </svg>

            <div className="flex-1 w-full space-y-3 text-[14.5px]">
              {leverBreakdown.map((item) => (
                <div key={item.label}>
                  <div className="flex flex-wrap justify-between gap-x-2 mb-1">
                    <span>{item.label}</span>
                    <strong className="font-mono">
                      {formatEffect(item.amount)}/mo ({item.pct}%)
                    </strong>
                  </div>
                  <div className="h-2.5 bg-[#EEEFE9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: chartReveal ? `${item.pct}%` : "0%",
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="recommendation-panel lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
              Recommended model setup
            </h3>
            {report.lines.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {report.lines.map((l, idx) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={idx === safeLineIdx}
                    onClick={() => onSelectLineIdx(idx)}
                    className={`rounded-md px-2.5 py-1 text-xs font-mono transition cursor-pointer ${
                      idx === safeLineIdx
                        ? "bg-[#1B5E3F] text-white font-semibold"
                        : "border border-[#D5D0C3] bg-[#FDFDF8] text-[#4B5563] hover:border-[#1A1C19]"
                    }`}
                  >
                    {idx + 1}. {l.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="text-sm text-[#46524B]">
            {currentLineResult?.eligibleCount} eligible plans · Prices checked {CATALOG_DATE}.
            Quality tiers are estimates. Test representative prompts before switching.
          </p>
          {currentLineResult?.sensitiveWorkload && (
            <div
              role="status"
              className="rounded-lg border border-[#1B5E3F]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs text-[#1B5E3F] flex flex-wrap items-center gap-2"
            >
              <span className="rounded bg-[#1B5E3F] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                Protected workload
              </span>
              <span>
                Sensitive Workload Mode active: kept current model &amp; provider, disabled smart
                routing and new caching assumptions, and preserved existing discounts.
              </span>
            </div>
          )}
          <button
            type="button"
            aria-pressed={showComparisonOnPanel3}
            onClick={() => {
              onToggleComparison();
              if (!showComparisonOnPanel3) requestAnimationFrame(() => revealElement("model-comparison"));
            }}
            className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold transition-colors duration-200 cursor-pointer"
          >
            {showComparisonOnPanel3 ? "Show model cards" : "Model Comparison"}
          </button>
          {showComparisonOnPanel3 && currentLineResult && (
            <div id="model-comparison" tabIndex={-1} className="min-w-0 space-y-3 transition-all duration-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif-display text-lg font-bold text-[#1A1C19]">
                  Top {Math.min(3, currentLineResult.eligibleCount)} Eligible Models &mdash;{" "}
                  {currentLineResult.label}
                </h3>
                <span className="font-mono text-xs text-[#6B7280]">
                  Current: {currentLineResult.currentModel.name} (
                  {formatUsd(currentLineResult.currentMonthlyCost)}/mo)
                </span>
              </div>
              <div className="comparison-body">
                <table aria-label="Model prices and trade-offs" className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#D8D4C8] font-mono text-[#6B7280]">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Tier</th>
                      <th className="py-2 pr-3">Monthly cost</th>
                      <th className="py-2">Trade-off</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentLineResult.topThreeOptions.map((opt) => (
                      <tr key={opt.modelId} className="border-b border-dashed border-[#E2DDD0] last:border-0">
                        <td className="py-2.5 pr-3 font-semibold text-[#1A1C19]">{opt.name}</td>
                        <td className="py-2.5 pr-3 text-[#4B5563]">
                          <span className="compact-label">Provider · </span>
                          {opt.providerName}
                        </td>
                        <td className="py-2.5 pr-3 text-sm">
                          <span className="compact-label">Quality · </span>
                          {opt.qualityTier.replace("_", " ")}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#1B5E3F] tabular-nums">
                          {formatUsd(opt.monthlyCost)}/mo
                          {opt.routedTo && (
                            <span className="block font-normal text-xs">With {opt.routedTo}</span>
                          )}
                        </td>
                        <td className="py-2.5 text-[#4B5563]">
                          <span className="compact-label">Trade-off · </span>
                          {opt.tradeOff}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div hidden={showComparisonOnPanel3} className="space-y-3 text-[14.5px]">
            {(currentLineResult?.topThreeOptions ?? []).map((opt) => {
              const base = currentLineResult?.currentMonthlyCost ?? 0;
              const option = costChange(base, opt.monthlyCost);
              const isBest = opt.modelId === currentLineResult?.recommendedModel.id;
              return (
                <div
                  key={opt.modelId}
                  className={`rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative ${
                    isBest
                      ? "border-2 border-[#1B5E3F] bg-[#ECFDF5]/60"
                      : "border border-[#D5D0C3] bg-[#FDFDF8]"
                  }`}
                >
                  {isBest && (
                    <span className="absolute -top-2.5 right-4 rounded-full bg-[#1B5E3F] text-white text-[10.5px] font-semibold px-2.5 py-0.5">
                      Lowest eligible cost
                    </span>
                  )}
                  <div>
                    <strong className="text-base text-[#1A1C19] block">
                      <a
                        className="underline underline-offset-2"
                        href={opt.source}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {opt.name}
                      </a>
                    </strong>
                    <span className="text-[#4B5563] text-xs">
                      {opt.providerName} &middot; {opt.qualityTier.replace("_", " ")} &middot;{" "}
                      {opt.tradeOff}
                    </span>
                  </div>
                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <span className="text-xs text-[#6B7280] block">Plan / month</span>
                      <strong className="font-mono text-base">{formatUsd(opt.monthlyCost)}</strong>
                      {opt.routedTo && (
                        <span className="block text-xs">
                          Before routing {formatUsd(opt.beforeRoutingCost ?? opt.monthlyCost)} · with{" "}
                          {opt.routedTo}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono font-bold text-base ${
                        option.increase ? "text-[#B44314]" : "text-[#1B5E3F]"
                      }`}
                    >
                      {option.pct === null
                        ? "—"
                        : `${option.increase ? "↑" : option.monthly ? "↓" : ""} ${describePercent(
                            base,
                            opt.monthlyCost
                          )}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {currentLineResult && !demoRunning && (
        <PlanChecks
          line={currentLine}
          result={currentLineResult}
          report={report}
          inferredCount={currentLine.inferredFields?.length ?? 0}
        />
      )}

      <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl ${summaryTone} border p-5`}>
        <div className="max-w-3xl text-[15px] text-[#1A1C19]">
          <strong className="text-base block mb-0.5">
            Estimated {changeLabel} across all workloads of {formatUsd(net.monthly)}/mo (
            {formatUsd(net.annual)}/yr)
          </strong>
          {currentLineResult && (
            <div>
              <strong>
                {currentLineResult.label} · {formatUsd(currentLineResult.optimizedMonthlyCost)}/mo{" "}
                {currentLineResult.routingSplitNote ? "after routing" : "estimated"}
              </strong>
              <p>
                {currentLineResult.currentModel.name} at{" "}
                {formatUsd(currentLineResult.currentMonthlyCost)}/mo {" → "}
                {currentLineResult.recommendedModel.name} ·{" "}
                {formatEffect(
                  currentLineResult.currentMonthlyCost - currentLineResult.optimizedMonthlyCost
                )}
                /mo net
              </p>
              <p>{currentLineResult.reason}</p>
              <details className="mt-2 max-w-full text-sm">
                <summary className="cursor-pointer font-semibold text-[#175139]">
                  How this job was priced
                </summary>
                {currentLine.exactInputTokens || currentLine.exactOutputTokens ? (
                  <div className="mt-2 space-y-0.5">
                    <p>Monthly requests: {currentLine.monthlyRequests.toLocaleString("en-US")}</p>
                    {currentLine.exactInputTokens && (
                      <p>Exact imported input tokens: {currentLine.exactInputTokens.toLocaleString("en-US")}</p>
                    )}
                    {currentLine.exactOutputTokens && (
                      <p>Exact imported output tokens: {currentLine.exactOutputTokens.toLocaleString("en-US")}</p>
                    )}
                    <p>
                      Average input per request:{" "}
                      {((currentLine.exactInputTokens ?? currentLine.monthlyRequests * currentLine.avgInputTokens) / currentLine.monthlyRequests).toFixed(2)}{" "}
                      · Average output per request:{" "}
                      {((currentLine.exactOutputTokens ?? currentLine.monthlyRequests * currentLine.avgOutputTokens) / currentLine.monthlyRequests).toFixed(2)}
                    </p>
                    <p className="text-xs text-[#374151]">
                      Calculated from exact imported totals. Average tokens per request are shown for reference.
                    </p>
                  </div>
                ) : (
                  <p className="mt-2">
                    {currentLine.monthlyRequests.toLocaleString("en-US")} requests × (
                    {currentLine.avgInputTokens.toLocaleString("en-US")} input +{" "}
                    {currentLine.avgOutputTokens.toLocaleString("en-US")} output tokens), at the
                    prices below per million.
                  </p>
                )}
                {[currentLineResult.currentModel, currentLineResult.recommendedModel].map((m, i) => {
                  const r = rateFor(m, currentLine.avgInputTokens);
                  return (
                    <p key={i} className="mt-1">
                      <a
                        href={m.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {i ? "Proposed" : "Current"} · {m.name}
                      </a>{" "}
                      — ${r.input} in, ${r.output} out, ${r.read} cached input.{" "}
                      {m.batchDiscount
                        ? m.stack
                          ? "Deferred and cache discounts combine."
                          : "No cache discount on the batch share."
                        : "No extra batch discount."}
                    </p>
                  );
                })}
                <p className="mt-2 text-xs text-[#374151]">
                  Catalog rates verified {report.catalogDate}. Live market listings are discovery-only and do not alter ranked reviewed plans. Quality tiers are estimates requiring real workload evaluation; a 99% estimated reduction does not guarantee equivalent accuracy, latency, or production reliability. Smart routing is a user-configured financial simulation (this app does not route live traffic). Cache writes, storage, taxes, regional markups, tool usage, and unsupported charges may cause actual invoices to differ.
                </p>
              </details>
              {currentLineResult.cacheNote && <p>{currentLineResult.cacheNote}</p>}
              {currentLineResult.recommendedModel.offPeak && (
                <p>Any deferred discount assumes scheduling in DeepSeek’s off-peak window.</p>
              )}
              {currentLineResult.routingSplitNote && <p>{currentLineResult.routingSplitNote}</p>}
            </div>
          )}
          <span className="block text-xs text-[#1B5E3F] font-semibold mt-1">
            Optional Meterline estimate · 20% off the combined proposed bill saves{" "}
            {formatUsd(report.meterlineMonthlySavings)}/mo &rarr;{" "}
            {formatUsd(report.withMeterlineMonthlySpend)}/mo. Excluded from the headline.
          </span>
        </div>
        <div className="flex flex-wrap gap-3 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => onGoView("panel2")}
            className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold cursor-pointer"
          >
            &#9998; Edit Workload
          </button>
          {!savedReport && !isSavingReport && report.savingsTier === "high_savings" && (
            <button type="button" className="rounded-lg border px-4 py-3 cursor-pointer" onClick={onRequestCall}>
              Request a Meterline call
            </button>
          )}
          {!savedReport && !isSavingReport && report.savingsTier === "already_efficient" && (
            <button type="button" className="rounded-lg border px-4 py-3 cursor-pointer" onClick={onJoinWaitlist}>
              Already lean or saving under $50/mo · Join price-drop waitlist
            </button>
          )}
          <button
            type="button"
            onClick={() => onGoView("panel4")}
            className="w-full sm:w-auto rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm transition-colors duration-200 cursor-pointer"
          >
            Save &amp; Share Report &rarr;
          </button>
        </div>
      </div>

      {currentLineResult && <Market line={currentLine} />}

      <div className="border-t border-[#E2DDD0] pt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#4B5563]">
        <strong className="text-[#1A1C19]">&#9432; Assumptions &amp; Details</strong>
        <span>
          {lines.length} workload line{lines.length > 1 ? "s" : ""}
        </span>
        <span>{formatCompact(totalMonthlyTokens)} monthly tokens</span>
        <span>5 sequential optimization levers</span>
        <span>Routing applies only to separable work</span>
      </div>
    </section>
  );
}
