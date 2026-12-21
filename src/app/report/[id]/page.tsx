import { costChange } from "@/lib/cost-engine";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyShareButton } from "@/components/CopyShareButton";
import { getPublicReportById, getTrustedAppOrigin } from "@/lib/reports";

import { formatUsd } from "@/lib/formatting";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getPublicReportById(id);

  if (!data) {
    return {
      title: "Report Not Found — TokenTrim by Meterline",
    };
  }

  const net = costChange(data.report.currentMonthlySpend, data.report.optimizedMonthlySpend);
  const title = net.monthly
    ? `${formatUsd(net.annual)}/yr estimated ${net.increase ? "increase" : net.monthly ? "savings" : "change"} — TokenTrim Cost Audit`
    : "No estimated cost change — TokenTrim Cost Audit";
  const description = `Current: ${formatUsd(data.report.currentMonthlySpend)}/mo → ${net.increase ? "Proposed" : "Optimized"}: ${formatUsd(data.report.optimizedMonthlySpend)}/mo across ${data.linesCount} workload(s).`;

  return {
    title,
    robots: { index: false, follow: false },
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPublicReportById(id);

  if (!data) {
    notFound();
  }

  const { report, volumes } = data;
  const net = costChange(report.currentMonthlySpend, report.optimizedMonthlySpend);
  const leverRows = [
    { label: "01. Model Change", value: report.leverTotals.downgrade },
    { label: "02. Prompt Caching", value: report.leverTotals.caching },
    { label: "03. 24h Batch Pricing", value: report.leverTotals.batch },
    { label: "04. Smart Routing", value: report.leverTotals.routing },
  ];
  const maxLever = Math.max(1, ...leverRows.map((l) => Math.abs(l.value)));

  return (
    <div className="[overflow-wrap:anywhere] min-h-screen flex flex-col bg-[#FDFDF8] text-[#111827]">
      <header className="border-b border-[#D1D3CB] bg-[#FDFDF8]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-[#111827] text-[#FDFDF8] font-mono text-xs font-bold">
              TT
            </span>
            <span className="font-semibold tracking-tight">TokenTrim</span>
            <span className="hidden sm:inline font-mono text-xs text-[#6B7280]">
              / PUBLIC REPORT
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CopyShareButton url={`${getTrustedAppOrigin()}/report/${data.id}`} />
            <Link
              href="/#/panel1"
              className="rounded bg-[#C2410C] hover:bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Run Your Own Audit &rarr;
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-8">
        <section className="border-b border-[#D1D3CB] pb-6">
          <p className="font-mono text-xs uppercase tracking-widest text-[#C2410C] mb-2">
            PUBLIC COST AUDIT · {report.catalogDate ? `Rate snapshot ${report.catalogDate}` : "Archived estimate"}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <p className="font-mono text-[11px] uppercase text-[#6B7280]">
                Current Monthly Spend
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums">
                {formatUsd(report.currentMonthlySpend)}
              </p>
            </div>
            <div className={`rounded border bg-white p-4 ${net.increase ? "border-[#C2410C]" : "border-[#047857]"}`}>
              <p className={`font-mono text-[11px] uppercase ${net.increase ? "text-[#C2410C]" : "text-[#047857]"}`}>
                {net.increase ? "Proposed Monthly Spend" : "Optimized Monthly Spend"}
              </p>
              <p className={`mt-1 font-mono text-3xl font-bold tabular-nums ${net.increase ? "text-[#C2410C]" : "text-[#047857]"}`}>
                {formatUsd(report.optimizedMonthlySpend)}
              </p>
            </div>
            <div className="rounded border border-[#C2410C] bg-[#FFF7ED] p-4">
              <p className="font-mono text-[11px] uppercase text-[#9A3412]">
                Annual {net.increase ? "Increase" : net.monthly ? "Savings" : "Change"}
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#C2410C]">
                {formatUsd(net.annual)}/yr
              </p>
            </div>
          </div>
        </section>

        <p className="text-sm text-[#374151]">
          Catalog rates verified {report.catalogDate}. Live market listings are discovery-only; recommendations rank reviewed eligible plans. Quality tiers are estimates requiring real workload evaluation, and a 99% estimated reduction does not guarantee equivalent accuracy, latency, or production reliability. Smart routing is a simulation only—this tool does not route live traffic. Cache writes, storage, taxes, regional markups, and tool usage are excluded and may cause actual invoices to differ.
        </p>

        {/* Lever Contribution Chart */}
        <section className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
              Monthly cost changes by lever
            </h2>
            <span className={`font-mono text-xs ${net.increase ? "text-[#C2410C]" : "text-[#047857]"} font-semibold`}>
              {net.increase ? "+" : net.monthly ? "−" : ""}{formatUsd(net.monthly)}/mo total
            </span>
          </div>
          <div className="space-y-2.5">
            {leverRows.map((row) => {
              const pctWidth = Math.max(0, Math.round((Math.abs(row.value) / maxLever) * 100));
              const isUpgrade = row.value < 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-xs">
                    <span>{row.label}</span>
                    <span className="font-semibold tabular-nums">
                      {row.value === 0 ? "$0/mo" : isUpgrade ? `+${formatUsd(Math.abs(row.value))}/mo` : `-${formatUsd(row.value)}/mo`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-sm border border-[#D1D3CB] bg-[#FDFDF8] overflow-hidden">
                    <div
                      style={{ width: `${pctWidth}%` }}
                      className={isUpgrade ? "h-full bg-[#C2410C]" : "h-full bg-[#047857]"}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-2 border-t border-dashed border-[#D1D3CB] flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#374151]">
            <span>Optional Meterline Committed Capacity (-20% off remaining spend)</span>
            <span className="font-semibold text-[#C2410C]">
              -{formatUsd(report.leverTotals.meterline)}/mo &rarr; {formatUsd(report.withMeterlineMonthlySpend)}/mo
            </span>
          </div>
        </section>

        {/* Per-Line Breakdown & Top 3 Options */}
        <section className="space-y-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Per-Line Breakdown &amp; Top 3 Model Options
          </h2>
          {report.lines.map((line, i) => (
            <div
              key={line.id}
              className="rounded border border-[#D1D3CB] bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#D1D3CB] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#6B7280]">
                      LINE_0{i + 1}
                    </span>
                    {line.sensitiveWorkload && (
                      <span className="rounded bg-[#ECFDF5] border border-[#047857]/30 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#047857]">
                        Protected workload
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold">{line.label}</h3>
                  {volumes?.[i] && (
                    volumes[i].exactInputTokens || volumes[i].exactOutputTokens ? (
                      <div className="font-mono text-[11px] text-[#6B7280] space-y-0.5">
                        <p>Monthly requests: {volumes[i].monthlyRequests.toLocaleString("en-US")}</p>
                        {volumes[i].exactInputTokens && (
                          <p>Exact imported input tokens: {volumes[i].exactInputTokens!.toLocaleString("en-US")}</p>
                        )}
                        {volumes[i].exactOutputTokens && (
                          <p>Exact imported output tokens: {volumes[i].exactOutputTokens!.toLocaleString("en-US")}</p>
                        )}
                        <p>
                          Avg in/req:{" "}
                          {((volumes[i].exactInputTokens ?? volumes[i].monthlyRequests * volumes[i].avgInputTokens) / volumes[i].monthlyRequests).toFixed(2)}{" "}
                          &middot; Avg out/req:{" "}
                          {((volumes[i].exactOutputTokens ?? volumes[i].monthlyRequests * volumes[i].avgOutputTokens) / volumes[i].monthlyRequests).toFixed(2)}{" "}
                          (Calculated from exact imported totals; averages shown for reference.)
                        </p>
                      </div>
                    ) : (
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {volumes[i].monthlyRequests.toLocaleString("en-US")} req/mo &middot;{" "}
                        {volumes[i].avgInputTokens.toLocaleString("en-US")} in /{" "}
                        {volumes[i].avgOutputTokens.toLocaleString("en-US")} out tok
                      </p>
                    )
                  )}
                </div>
                <div className={`font-mono text-sm font-semibold ${line.optimizedMonthlyCost > line.currentMonthlyCost ? "text-[#93400B]" : "text-[#047857]"}`}>
                  {line.currentModel.name} ({formatUsd(line.currentMonthlyCost)}/mo)
                  &rarr; {line.recommendedModel.name} (
                  {formatUsd(line.optimizedMonthlyCost)}/mo)
                  <div>
                    {line.optimizedMonthlyCost === line.currentMonthlyCost ? "No change" : <>{line.optimizedMonthlyCost > line.currentMonthlyCost ? "Increase" : "Savings"} of{" "}
                    {formatUsd(Math.abs(line.optimizedMonthlyCost - line.currentMonthlyCost))}/mo</>}
                  </div>
                </div>
              </div>

              <p className="text-sm text-[#374151]">{line.reason}</p>
              {line.routingSplitNote && (
                <p className="font-mono text-xs text-[#047857]">
                  Routing split: {line.routingSplitNote}
                </p>
              )}

              <p className="mb-2 text-xs text-[#47574D]">{line.eligibleCount ? `${line.eligibleCount} eligible plans. ` : ""}{line.cacheNote} {line.recommendedModel.offPeak ? "Deferred work assumes DeepSeek off-peak scheduling." : ""}</p>
              <div className="public-prices recommendation-panel"><div className="comparison-body">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D1D3CB] font-mono text-[#6B7280]">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Quality Tier</th>
                      <th className="py-2 pr-3">{line.topThreeOptions[0]?.beforeRoutingCost == null ? "Before routing" : "Plan / month"}</th>
                      <th className="py-2">Trade-off</th>
                    </tr>
                  </thead>
                  <tbody>
                    {line.topThreeOptions.map((opt) => (
                      <tr
                        key={opt.modelId}
                        className="border-b border-dashed border-[#D1D3CB]"
                      >
                        <td className="py-2 pr-3 font-semibold">{opt.name}</td>
                        <td className="py-2 pr-3"><span className="compact-label">Provider · </span>{opt.providerName}</td>
                        <td className="py-2 pr-3 font-mono">
                          <span className="compact-label">Quality · </span>{opt.qualityTier.replace("_"," ")}
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold tabular-nums">
                          {formatUsd(opt.monthlyCost)}<span className="compact-label">{opt.beforeRoutingCost == null ? "/mo before routing" : "/mo"}</span>
                          {opt.routedTo && <span className="block text-xs font-normal">Includes {opt.routedTo}</span>}
                        </td>
                        <td className="py-2 text-[#4B5563]"><span className="compact-label">Trade-off · </span>{opt.tradeOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </div>
          ))}
        </section>

        {/* Honest Meterline CTA */}
        <section className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5">
          {net.increase ? (
            <div>
              <h2 className="text-base font-bold text-[#9A3412]">The proposed plan costs more</h2>
              <p>Test the proposed model on a small sample before committing to the higher spend.</p>
            </div>
          ) : report.savingsTier === "high_savings" ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#9A3412]">
                  High-Savings Workload (&gt;$1,000/mo)
                </h2>
                <p className="text-sm text-[#374151] mt-1">
                  To request a Meterline call, open Share in your audit and select the callback option.
                </p>
              </div>

            </div>
          ) : report.savingsTier === "already_efficient" ? (
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Already Lean (&lt;$50/mo potential savings)
              </h2>
              <p className="text-sm text-[#374151] mt-1">
                Check your usage again when prices change. You can join the price-drop waitlist when saving your own audit.
              </p>
            </div>
          ) : (
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Capture These Savings with Meterline
              </h2>
              <p className="text-sm text-[#374151] mt-1">
                Start with the top model downgrade and prompt caching above, then
                layer Meterline&apos;s 20% committed discount as volume grows.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
