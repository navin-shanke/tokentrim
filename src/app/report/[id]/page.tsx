import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyShareButton } from "@/components/CopyShareButton";
import { getPublicReportById } from "@/lib/reports";

export const instant = false;

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n < 10 ? 2 : 0,
    maximumFractionDigits: n < 10 ? 2 : 0,
  }).format(n);
}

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

  const savings = formatUsd(data.report.annualSavings);
  const title = `Save ${savings}/yr on LLM APIs — TokenTrim Cost Audit`;
  const description = `Current: ${formatUsd(data.report.currentMonthlySpend)}/mo → Optimized: ${formatUsd(data.report.optimizedMonthlySpend)}/mo across ${data.linesCount} workload(s).`;

  return {
    title,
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

  const { report } = data;
  const leverRows = [
    { label: "01. Model Downgrade", value: report.leverTotals.downgrade },
    { label: "02. Prompt Caching", value: report.leverTotals.caching },
    { label: "03. 24h Batch Pricing", value: report.leverTotals.batch },
    { label: "04. Smart Routing (40%)", value: report.leverTotals.routing },
    { label: "05. Meterline Committed (-20%)", value: report.leverTotals.meterline },
  ];
  const maxLever = Math.max(1, ...leverRows.map((l) => l.value));

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFDF8] text-[#111827]">
      <header className="border-b border-[#D1D3CB] bg-[#FDFDF8]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-[#111827] text-[#FDFDF8] font-mono text-xs font-bold">
              TT
            </span>
            <span className="font-semibold tracking-tight">TokenTrim</span>
            <span className="hidden sm:inline font-mono text-xs text-[#6B7280]">
              / PUBLIC REPORT
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <CopyShareButton urlPath={`/report/${data.id}`} />
            <Link
              href="/"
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
            PUBLIC COST AUDIT // PII STRIPPED (ID: {data.id})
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
            <div className="rounded border border-[#047857] bg-white p-4">
              <p className="font-mono text-[11px] uppercase text-[#047857]">
                Optimized Monthly Spend
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#047857]">
                {formatUsd(report.optimizedMonthlySpend)}
              </p>
            </div>
            <div className="rounded border border-[#C2410C] bg-[#FFF7ED] p-4">
              <p className="font-mono text-[11px] uppercase text-[#9A3412]">
                Annual Savings
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#C2410C]">
                {formatUsd(report.annualSavings)}/yr
              </p>
            </div>
          </div>
        </section>

        {/* Lever Contribution Chart */}
        <section className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
              Savings Contribution by Lever (Sequential, No Double-Counting)
            </h2>
            <span className="font-mono text-xs text-[#047857] font-semibold">
              -{formatUsd(report.monthlySavings)}/mo total
            </span>
          </div>
          <div className="space-y-2.5">
            {leverRows.map((row) => {
              const pctWidth = Math.round((row.value / maxLever) * 100);
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-xs">
                    <span>{row.label}</span>
                    <span className="font-semibold tabular-nums">
                      -{formatUsd(row.value)}/mo
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-sm border border-[#D1D3CB] bg-[#FDFDF8] overflow-hidden">
                    <div
                      style={{ width: `${pctWidth}%` }}
                      className="h-full bg-[#047857]"
                    />
                  </div>
                </div>
              );
            })}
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
                  <span className="font-mono text-xs text-[#6B7280]">
                    LINE_0{i + 1}
                  </span>
                  <h3 className="text-base font-bold">{line.label}</h3>
                </div>
                <div className="font-mono text-sm font-semibold text-[#047857]">
                  {line.currentModel.name} ({formatUsd(line.currentMonthlyCost)})
                  &rarr; {line.recommendedModel.name} (
                  {formatUsd(line.optimizedMonthlyCost)}/mo)
                </div>
              </div>

              <p className="text-sm text-[#374151]">{line.reason}</p>
              {line.routingSplitNote && (
                <p className="font-mono text-xs text-[#047857]">
                  Routing split: {line.routingSplitNote}
                </p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D1D3CB] font-mono text-[#6B7280]">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Quality Tier</th>
                      <th className="py-2 pr-3">Est. Monthly</th>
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
                        <td className="py-2 pr-3">{opt.providerName}</td>
                        <td className="py-2 pr-3 font-mono">
                          {opt.qualityTier}
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold tabular-nums">
                          {formatUsd(opt.monthlyCost)}
                        </td>
                        <td className="py-2 text-[#4B5563]">{opt.tradeOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>

        {/* Honest Meterline CTA */}
        <section className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5">
          {report.savingsTier === "high_savings" ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#9A3412]">
                  High-Savings Workload (&ge;$1,000/mo)
                </h2>
                <p className="text-sm text-[#374151] mt-1">
                  Meterline&apos;s committed-capacity &amp; routing gateway can
                  lock in an extra 20% off list rates on top of model downgrades.
                </p>
              </div>
              <Link
                href="/"
                className="rounded bg-[#C2410C] hover:bg-[#9A3412] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Book Meterline Review &rarr;
              </Link>
            </div>
          ) : report.savingsTier === "already_efficient" ? (
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Already Lean (&lt;$50/mo potential savings)
              </h2>
              <p className="text-sm text-[#374151] mt-1">
                We won&apos;t invent fake savings—your setup is already
                well-optimized. Price-drop alerts notify you whenever providers
                cut rates for this stack.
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
