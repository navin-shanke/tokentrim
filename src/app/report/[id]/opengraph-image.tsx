import { costChange } from "@/lib/cost-engine";
import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/reports";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPublicReportById(id);

  if (!data) return new Response("Report not found", { status: 404 });
  const net = costChange(data.report.currentMonthlySpend, data.report.optimizedMonthlySpend);
  const annualChange = net ? formatUsd(net.annual) : "—";
  const currentMonthly = data
    ? formatUsd(data.report.currentMonthlySpend)
    : "$0";
  const optimizedMonthly = data
    ? formatUsd(data.report.optimizedMonthlySpend)
    : "$0";
  const linesCount = data?.linesCount ?? 1;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FDFDF8",
          color: "#111827",
          padding: "56px 64px",
          border: "12px solid #111827",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "6px",
                backgroundColor: "#111827",
                color: "#FDFDF8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "24px",
              }}
            >
              TT
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700 }}>
              TokenTrim by Meterline
            </div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "20px",
              color: "#4B5563",
              border: "2px solid #D1D3CB",
              backgroundColor: "#EEEFE9",
              padding: "8px 16px",
              borderRadius: "6px",
            }}
          >
            {`${linesCount} ${linesCount === 1 ? "WORKLOAD" : "WORKLOADS"} AUDITED`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "22px",
              color: "#C2410C",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            ESTIMATED ANNUAL LLM API {net.increase ? "INCREASE" : net.monthly ? "SAVINGS" : "CHANGE"}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: annualChange.length > 12 ? "66px" : "98px",
              fontWeight: 800,
              color: net.increase ? "#C2410C" : "#047857",
              lineHeight: 1,
            }}
          >
            {`${annualChange}/yr`}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px dashed #D1D3CB",
            paddingTop: "24px",
            fontSize: currentMonthly.length > 10 || optimizedMonthly.length > 10 ? "18px" : "24px",
          }}
        >
          <div style={{ display: "flex", gap: "12px" }}>
            <span style={{ color: "#6B7280" }}>Current:</span>
            <span style={{ fontWeight: 700 }}>{`${currentMonthly}/mo`}</span>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <span style={{ color: "#6B7280" }}>{net.increase ? "Proposed:" : "Optimized:"}</span>
            <span style={{ fontWeight: 700, color: net.increase ? "#C2410C" : "#047857" }}>
              {`${optimizedMonthly}/mo`}
            </span>
          </div>
          <div style={{ color: "#C2410C", fontWeight: 700 }}>
            Deterministic 5-Lever Audit
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
