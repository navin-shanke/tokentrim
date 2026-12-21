import { CopyShareButton } from "@/components/CopyShareButton";
import { SavedReportInfo, SpendBand } from "@/hooks/useReport";
import { CostReport, costChange } from "@/lib/cost-engine";
import { formatEffect, formatUsd } from "@/lib/formatting";
import { CATALOG_DATE } from "@/lib/pricing";
import { PanelView, TASK_LABELS, UIWorkloadLine } from "@/lib/workload";
import Link from "next/link";
import React from "react";
import { LeverSlice } from "./ResultsPanel";

export interface SharePanelProps {
  lines: UIWorkloadLine[];
  report: CostReport;
  net: ReturnType<typeof costChange>;
  changeLabel: string;
  amountTone: string;
  summaryTone: string;
  changePct: string;
  upgrade: boolean;
  leverBreakdown: LeverSlice[];
  email: string;
  companyName: string;
  role: string;
  spendBand: SpendBand;
  alertOnly: boolean;
  reviewRequested: boolean;
  isSavingReport: boolean;
  saveError: string | null;
  savedReport: SavedReportInfo | null;
  onEmailChange: (v: string) => void;
  onCompanyChange: (v: string) => void;
  onRoleChange: (v: string) => void;
  onSpendBandChange: (v: SpendBand) => void;
  onAlertOnlyChange: (v: boolean) => void;
  onReviewRequestedChange: (v: boolean) => void;
  onInvalidateReport: () => void;
  onSaveReport: (e: React.FormEvent) => void;
  onCreateSeparateLink: () => void;
  onGoView: (view: PanelView) => void;
}

export function SharePanel({
  lines,
  report,
  net,
  changeLabel,
  amountTone,
  summaryTone,
  changePct,
  upgrade,
  leverBreakdown,
  email,
  companyName,
  role,
  spendBand,
  alertOnly,
  reviewRequested,
  isSavingReport,
  saveError,
  savedReport,
  onEmailChange,
  onCompanyChange,
  onRoleChange,
  onSpendBandChange,
  onAlertOnlyChange,
  onReviewRequestedChange,
  onInvalidateReport,
  onSaveReport,
  onCreateSeparateLink,
  onGoView,
}: SharePanelProps) {
  return (
    <section id="share-sheet" className="w-full grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
      {/* Left: 3-Sheet Stacked Paperclip Report Sheet */}
      <div className="lg:col-span-8 relative py-2 pl-2">
        <div className="hidden sm:block sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#EAE4D4] border border-[#C9C3B3] rounded-md -rotate-2 -translate-x-2 translate-y-2 print:hidden" />
        <div className="hidden sm:block sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#F3EFE2] border border-[#D2CCC0] rounded-md rotate-1 translate-x-1 translate-y-1 print:hidden" />

        <div className="paper-card rounded-md p-8 sm:p-10 relative z-10 space-y-6">
          <div className="hidden print:flex items-center justify-between border-b border-[#D5D0C3] pb-3 mb-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="TokenTrim" className="h-7 w-7 rounded" />
              <div>
                <span className="font-bold text-base text-[#1A1C19] block leading-none">
                  TokenTrim by Meterline
                </span>
                <span className="font-mono text-[10px] text-[#5C5E58] uppercase tracking-wider">
                  LLM Cost Optimization Audit
                </span>
              </div>
            </div>
            <div className="text-right font-mono text-[10px] text-[#5C5E58]">
              <div>Pricing snapshot: {CATALOG_DATE}</div>
              <div>https://tokentrim-opal.vercel.app</div>
            </div>
          </div>
          <svg
            viewBox="0 0 36 74"
            fill="none"
            className="w-8 h-16 absolute -top-6 left-12 z-20 drop-shadow-sm print:hidden"
          >
            <path
              d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1C23.7 1 30 7.3 30 15V43C30 47.4 26.4 51 22 51C17.6 51 14 47.4 14 43V17"
              stroke="#A64B17"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>

          <span className="inline-block font-mono text-xs uppercase tracking-wider bg-[#FFF7ED] text-[#B44314] px-3.5 py-1 rounded-full font-semibold">
            YOUR OPTIMIZATION REPORT
          </span>
          <div className="hidden sm:flex items-center gap-2 absolute top-8 right-9 -rotate-12">
            <svg viewBox="0 0 42 20" fill="none" className="w-10 h-5 text-[#B44314]/45">
              <path d="M2 5C9 2 16 8 23 5C30 2 35 7 40 5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M2 10C9 7 16 13 23 10C30 7 35 12 40 10" stroke="currentColor" strokeWidth="1.5" />
              <path d="M2 15C9 12 16 18 23 15C30 12 35 17 40 15" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="border-2 border-[#B44314]/65 text-[#B44314] font-mono text-xs font-bold px-3.5 py-1 rounded-xs bg-[#FDFCF7]">
              {net.increase ? (upgrade ? "QUALITY UPGRADE" : "COST INCREASE") : net.monthly ? "OPTIMIZED" : "REVIEWED"}
            </span>
          </div>

          <div>
            <h2 className="font-serif-display text-4xl sm:text-[44px] font-bold text-[#1A1C19] leading-tight">
              {net.increase ? "Estimated increase of " : net.monthly ? "Save " : "Estimated change of "}
              <span
                className={`font-sans font-extrabold tracking-tight tabular-nums ${
                  net.increase ? "text-[#B44314]" : "text-[#1B5E3F]"
                }`}
              >
                {formatUsd(net.annual)}
              </span>{" "}
              per year
            </h2>
            <p className="text-[15px] text-[#4B5563] mt-1">
              Estimated {changePct} cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"}{" "}
              across {lines.length} workload(s).
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-sm">
            <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
              <span className="text-[#6B7280] block text-xs">Current monthly cost</span>
              <strong className="font-sans text-2xl font-extrabold">
                {formatUsd(report.currentMonthlySpend)}
              </strong>
            </div>
            <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
              <span className="text-[#6B7280] block text-xs">
                {net.increase ? "Proposed monthly cost" : "Optimized monthly cost"}
              </span>
              <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>
                {formatUsd(report.optimizedMonthlySpend)}
              </strong>
            </div>
            <div className={`rounded-lg border ${summaryTone} p-3.5`}>
              <span className={`${amountTone} block text-xs`}>Annual {changeLabel}</span>
              <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>
                {formatUsd(net.annual)}
              </strong>
            </div>
            <div className={`rounded-lg border ${summaryTone} p-3.5`}>
              <span className={`${amountTone} block text-xs`}>
                Cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"}
              </span>
              <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>
                {changePct}
              </strong>
            </div>
          </div>

          <div className="hidden print:block rounded-lg border border-[#D5D0C3] bg-white p-3.5 space-y-2">
            <div className="flex justify-between text-xs font-mono text-[#4B5563]">
              <span>Current vs. Proposed Monthly Spend</span>
              <span>
                {formatUsd(report.currentMonthlySpend)} &rarr; {formatUsd(report.optimizedMonthlySpend)}/mo
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-16 font-mono text-[#4B5563]">Current</span>
                <div className="flex-1 h-2.5 bg-[#EEEFE9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#374151] rounded-full"
                    style={{
                      width: `${
                        report.currentMonthlySpend >= report.optimizedMonthlySpend
                          ? 100
                          : Math.max(
                              4,
                              Math.round(
                                (report.currentMonthlySpend / Math.max(1, report.optimizedMonthlySpend)) *
                                  100
                              )
                            )
                      }%`,
                    }}
                  />
                </div>
                <span className="w-20 text-right font-mono font-semibold tabular-nums">
                  {formatUsd(report.currentMonthlySpend)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 font-mono text-[#4B5563]">Proposed</span>
                <div className="flex-1 h-2.5 bg-[#EEEFE9] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${net.increase ? "bg-[#B44314]" : "bg-[#1B5E3F]"}`}
                    style={{
                      width: `${
                        report.optimizedMonthlySpend >= report.currentMonthlySpend
                          ? 100
                          : Math.max(
                              4,
                              Math.round(
                                (report.optimizedMonthlySpend / Math.max(1, report.currentMonthlySpend)) *
                                  100
                              )
                            )
                      }%`,
                    }}
                  />
                </div>
                <span className="w-20 text-right font-mono font-semibold tabular-nums">
                  {formatUsd(report.optimizedMonthlySpend)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-serif-display text-xl font-bold">How the monthly bill changes</h3>
            {leverBreakdown.map((item) => (
              <div key={item.label} className="flex justify-between gap-3 text-sm">
                <span>{item.label}</span>
                <strong>{formatEffect(item.amount)}/mo</strong>
              </div>
            ))}
            <p className="text-sm">
              Optional Meterline price after 20% off the proposed bill:{" "}
              {formatUsd(report.withMeterlineMonthlySpend)}/mo. Excluded from the headline.
            </p>
          </div>
          <div className="space-y-3">
            {report.lines.map((line, i) => {
              const job = lines[i];
              return (
                <article
                  key={line.id}
                  className="border border-[#D5D0C3] bg-white rounded-lg p-4 space-y-2 text-sm break-inside-avoid"
                >
                  <h3 className="font-semibold flex flex-wrap items-center gap-2">
                    <span>
                      Job {i + 1}
                      <span className="print:hidden"> · {line.label}</span>
                    </span>
                    {line.sensitiveWorkload && (
                      <span className="rounded bg-[#ECFDF5] border border-[#1B5E3F]/30 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#1B5E3F]">
                        Protected workload
                      </span>
                    )}
                  </h3>
                  {job.exactInputTokens || job.exactOutputTokens ? (
                    <div className="space-y-0.5">
                      <p>Monthly requests: {job.monthlyRequests.toLocaleString("en-US")}</p>
                      {job.exactInputTokens && (
                        <p>Exact imported input tokens: {job.exactInputTokens.toLocaleString("en-US")}</p>
                      )}
                      {job.exactOutputTokens && (
                        <p>Exact imported output tokens: {job.exactOutputTokens.toLocaleString("en-US")}</p>
                      )}
                      <p>
                        Average input per request:{" "}
                        {((job.exactInputTokens ?? job.monthlyRequests * job.avgInputTokens) / job.monthlyRequests).toFixed(2)}{" "}
                        · Average output per request:{" "}
                        {((job.exactOutputTokens ?? job.monthlyRequests * job.avgOutputTokens) / job.monthlyRequests).toFixed(2)}
                      </p>
                      <p className="text-xs text-[#374151]">
                        Calculated from exact imported totals. Average tokens per request are shown for reference.
                      </p>
                    </div>
                  ) : (
                    <p>
                      {job.monthlyRequests.toLocaleString("en-US")} requests/mo · {job.avgInputTokens}{" "}
                      input / {job.avgOutputTokens} output tokens per request
                    </p>
                  )}
                  <p>
                    {job.isCustomTask ? (
                      <>
                        Other / Custom (mapped to {TASK_LABELS[job.taskType]})
                        {job.customTaskLabel && (
                          <span className="print:hidden"> · {job.customTaskLabel}</span>
                        )}
                      </>
                    ) : (
                      TASK_LABELS[job.taskType]
                    )}{" "}
                    · {job.quality.replace("_", " ")} ·{" "}
                    {job.scope === "current"
                      ? "same host and provider"
                      : job.scope === "direct"
                        ? "excluding OpenRouter"
                        : "all reviewed hosts"}
                  </p>
                  <p>
                    {job.repeatedPrefixPct}% prefix ({job.alreadyCachedPct ?? 0}% cached) ·{" "}
                    {job.batchEligiblePct}% batch eligible ({job.alreadyBatchedPct ?? 0}% already
                    batched)
                  </p>
                  <p>
                    <strong>
                      {line.currentModel.name} {formatUsd(line.currentMonthlyCost)} →{" "}
                      {line.recommendedModel.name} {formatUsd(line.optimizedMonthlyCost)}
                    </strong>{" "}
                    ({formatEffect(line.currentMonthlyCost - line.optimizedMonthlyCost)}/mo)
                  </p>
                  <p>{line.reason}</p>
                  {line.routingSplitNote && <p>{line.routingSplitNote}</p>}
                  {line.cacheNote && <p>{line.cacheNote}</p>}
                  {job.batchEligiblePct > 0 && line.levers.batch === 0 && (
                    <p className="hidden print:block text-xs text-[#5C5E58]">
                      Note: {line.recommendedModel.name} has no additional 24h batch discount on this
                      route, so batch savings are $0.
                    </p>
                  )}
                  {line.topThreeOptions.length > 1 && (
                    <div className="pt-2 border-t border-[#D5D0C3]">
                      Other eligible plans
                      {line.topThreeOptions.slice(1).map((opt) => (
                        <p key={opt.modelId}>
                          {opt.name}
                          {opt.routedTo ? ` + ${opt.routedTo}` : ""} ·{" "}
                          {opt.qualityTier.replace("_", " ")} · {formatUsd(opt.monthlyCost)}/mo
                        </p>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <div className="hidden print:block rounded-lg border border-[#D5D0C3] bg-[#FFF7ED]/50 p-3.5 text-xs text-[#374151] space-y-1.5 break-inside-avoid">
            <strong className="block text-[#1A1C19]">Before switching models</strong>
            <p>
              These savings are estimates based on published token pricing ({CATALOG_DATE}) and your
              workload assumptions. Validate response quality, latency, and tool compatibility using
              representative production requests before migrating.
            </p>
            <p className="font-mono text-[10px] text-[#5C5E58]">
              Sources checked:{" "}
              {Array.from(
                new Set(
                  report.lines.map(
                    (l) => `${l.recommendedModel.providerName}: ${l.recommendedModel.source}`
                  )
                )
              ).join(" · ")}
            </p>
          </div>
          <p className="text-xs">
            Rates dated {CATALOG_DATE}. Each plan applies a model choice, additional cache hits,
            eligible deferred work and optional routing in order. Validate quality, cache fees and
            service availability before switching. Only explicitly separable work may use a lower
            tier.
          </p>
        </div>
      </div>

      {/* Right: Save & Share Lead Form */}
      <div className="order-first lg:order-last lg:col-span-4 paper-card rounded-xl p-5 sm:p-8 space-y-5 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onGoView("panel3")}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-3 py-1.5 text-xs font-semibold text-[#1A1C19] transition-colors duration-200 cursor-pointer"
          >
            &larr; Back to Results
          </button>
        </div>
        <div>
          <h3 className="font-serif-display text-2xl font-bold text-[#1A1C19]">
            Save or share your report
          </h3>
          <p className="text-[14.5px] text-[#4B5563] mt-1">
            Save a PDF without email. To share a link, enter your email below.
          </p>
        </div>

        <div className="pt-1 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] py-2.5 text-sm font-medium cursor-pointer"
          >
            Print or save all jobs as PDF
          </button>
        </div>
        <form onChange={onInvalidateReport} onSubmit={onSaveReport} className="text-[14px]">
          <fieldset
            className="space-y-4 min-w-0 saved-fields"
            data-saved={!!savedReport}
            disabled={isSavingReport || !!savedReport}
          >
            <div hidden={!!savedReport}>
              <label htmlFor="contact-email" className="block font-medium text-[#374151] mb-1.5">
                Email address *
              </label>
              <input
                maxLength={160}
                type="email"
                required
                id="contact-email"
                aria-label="Email address"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                placeholder="founder@company.com"
                className="w-full h-11 rounded-md border border-[#1B5E3F] bg-white px-3.5 text-[15px]"
              />
            </div>
            <div className="share-contact grid gap-3">
              <div>
                <label htmlFor="contact-company" className="block font-medium text-[#374151] mb-1.5">
                  Company (optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  id="contact-company"
                  aria-label="Company name"
                  value={companyName}
                  onChange={(e) => onCompanyChange(e.target.value)}
                  placeholder="Acme AI"
                  className="w-full h-11 rounded-md border border-[#D5D0C3] bg-white px-3.5 text-[15px]"
                />
              </div>
              <div>
                <label htmlFor="contact-role" className="block font-medium text-[#374151] mb-1.5">
                  Role (optional)
                </label>
                <select
                  id="contact-role"
                  aria-label="Role"
                  value={role}
                  onChange={(e) => onRoleChange(e.target.value)}
                  className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
                >
                  <option value="">Select role</option>
                  <option value="Eng Lead">Eng Lead</option>
                  <option value="Founder">Founder</option>
                  <option value="ML Engineer">ML Engineer</option>
                  <option value="Student">Student</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="contact-spend" className="block font-medium text-[#374151] mb-1.5">
                Monthly LLM spend (optional)
              </label>
              <select
                id="contact-spend"
                aria-label="Monthly spend"
                value={spendBand}
                onChange={(e) => onSpendBandChange(e.target.value as SpendBand)}
                className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
              >
                <option value="">Select a range (USD)</option>
                <option value="under_100">Under $100 / mo</option>
                <option value="100_to_1k">$100 – $1,000 / mo</option>
                <option value="1k_to_10k">$1,000 – $10,000 / mo</option>
                <option value="over_10k">$10,000+ / mo</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer">
              <input
                type="checkbox"
                checked={alertOnly}
                onChange={(e) => onAlertOnlyChange(e.target.checked)}
                className="rounded border-[#D5D0C3]"
              />
              Join the price-drop alert waitlist
            </label>

            {report.savingsTier === "high_savings" && (
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={reviewRequested}
                  onChange={(e) => onReviewRequestedChange(e.target.checked)}
                />
                Request a Meterline call by email when I save this report
              </label>
            )}
            <p className="text-xs text-[#4B5563]">
              Anyone with the link can see models, usage volumes and cost estimates. Your email,
              company and workload names stay private.
            </p>
            {saveError && <p className="text-xs text-[#B44314] font-medium">{saveError}</p>}

            <button
              type="submit"
              disabled={isSavingReport || Boolean(savedReport)}
              className="w-full rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-60 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer"
            >
              {savedReport
                ? "Report saved"
                : isSavingReport
                  ? "Generating Share Link..."
                  : "Generate Shareable Link →"}
            </button>
          </fieldset>
        </form>

        {savedReport && (
          <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 p-4 space-y-2.5 text-[13px]">
            <span className="font-semibold text-[#1B5E3F] block">
              Public report saved ({savedReport.storage}) · contact details hidden
            </span>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#D5D0C3] rounded-md px-3 py-2 font-mono text-xs">
              <span className="break-all select-all">{savedReport.publicUrl}</span>
              <CopyShareButton url={savedReport.publicUrl} />
            </div>
            <div className="flex items-center justify-between text-xs">
              <Link href={savedReport.publicPath} className="font-semibold text-[#B44314] underline">
                Open Public Report &rarr;
              </Link>
              <span className="text-[#4B5563]">
                {savedReport.emailSent ? "Email accepted" : savedReport.emailNote ?? "Link ready"}
              </span>
            </div>
          </div>
        )}

        {savedReport && (
          <button
            className="text-sm underline"
            type="button"
            onClick={onCreateSeparateLink}
          >
            Create a separate link
          </button>
        )}
      </div>
    </section>
  );
}
