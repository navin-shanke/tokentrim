import { CostReport, costChange } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/formatting";
import { DEFAULT_LINES } from "@/lib/workload";
import React from "react";

export interface DemoOverlayProps {
  demoRunning: boolean;
  demoCallout: { title: string; detail: string } | null;
  demoToast: string | null;
  demoVideoOpen: boolean;
  videoScene: number;
  videoPlaying: boolean;
  exitDemoRef: React.RefObject<HTMLButtonElement | null>;
  report: CostReport;
  net: ReturnType<typeof costChange>;
  onStopDemo: (restore?: boolean) => void;
  onStartDemo: () => void;
  onCloseVideoForReplay: () => void;
  onSelectScene: (idx: number) => void;
  onTogglePlay: () => void;
}

export function DemoOverlay({
  demoRunning,
  demoCallout,
  demoToast,
  demoVideoOpen,
  videoScene,
  videoPlaying,
  exitDemoRef,
  report,
  net,
  onStopDemo,
  onStartDemo,
  onCloseVideoForReplay,
  onSelectScene,
  onTogglePlay,
}: DemoOverlayProps) {
  return (
    <>
      {demoRunning && (
        <>
          {demoCallout && (
            <div className="fixed top-17 sm:top-22 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[94%] sm:w-[90%] rounded-xl border border-[#B44314]/35 bg-[#FDFCF7]/98 px-4 py-3 sm:px-6 sm:py-4 shadow-2xl animate-demo-pop print:hidden">
              <div className="flex items-start gap-3.5">
                <span className="h-8 w-8 rounded-full bg-[#B44314] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0 animate-float-arrow">
                  &darr;
                </span>
                <div>
                  <strong className="font-serif-display text-lg text-[#1A1C19] block leading-tight">
                    {demoCallout.title}
                  </strong>
                  <span className="text-sm text-[#374151]">{demoCallout.detail}</span>
                </div>
              </div>
            </div>
          )}
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border border-[#B44314]/30 bg-[#1A1C19] text-[#FDFDF8] px-5 py-3 shadow-2xl animate-demo-pop print:hidden">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3A7D5C] animate-pulse" />
            <span className="text-sm font-medium">{demoToast || "Running guided demo..."}</span>
            <button
              type="button"
              ref={exitDemoRef}
              onClick={() => onStopDemo(true)}
              className="ml-2 rounded border border-white/25 px-2.5 py-1 text-xs font-mono hover:bg-white/10 cursor-pointer"
            >
              Skip
            </button>
          </div>
        </>
      )}

      {demoVideoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sample report walkthrough"
          className="fixed inset-0 z-50 bg-[#1A1C19]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto paper-card rounded-2xl p-5 sm:p-8 relative space-y-4 sm:space-y-5 animate-demo-pop">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2DDD0] pb-4">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#B44314] font-semibold">
                  GUIDED PRODUCT WALKTHROUGH
                </span>
                <h3 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#1A1C19]">
                  How TokenTrim Cuts Your LLM Bill
                </h3>
              </div>
              <button
                type="button"
                ref={exitDemoRef}
                onClick={() => onStopDemo(true)}
                aria-label="Close walkthrough"
                className="h-9 w-9 rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] flex items-center justify-center text-lg font-bold text-[#1A1C19] cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="rounded-xl border border-[#D8D4C8] bg-[#FAF8F2] p-6 min-h-[240px] flex flex-col justify-between space-y-4">
              {videoScene === 0 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">
                      SCENE 1 OF 4
                    </span>
                    <span>PLAIN-ENGLISH WORKLOAD INPUT</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Describe your stack naturally — no spreadsheet needed
                  </h4>
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5 text-sm text-[#374151]">
                    &ldquo;We run 40k support chats/mo on GPT-4o (2,000 in / 500 out) + a 200k nightly tagging job.&rdquo;
                  </div>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Clicks Parse My Workload to extract models, volumes &amp; caching signals.
                  </p>
                </div>
              )}
              {videoScene === 1 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">
                      SCENE 2 OF 4
                    </span>
                    <span>AI EXTRACTION &amp; EDITABLE REVIEW</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Every inferred number is transparent and editable
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="rounded border border-[#D5D0C3] bg-white p-3">
                      <strong>{DEFAULT_LINES[0].monthlyRequests.toLocaleString("en-US")}</strong>
                      <span className="block text-[#6B7280]">Monthly reqs</span>
                    </div>
                    <div className="rounded border border-[#1B5E3F] bg-[#ECFDF5] p-3">
                      <strong>{DEFAULT_LINES[0].repeatedPrefixPct}%</strong>
                      <span className="block text-[#1B5E3F]">Cacheable prefix</span>
                    </div>
                    <div className="rounded border border-[#D5D0C3] bg-white p-3">
                      <strong>{DEFAULT_LINES[1].batchEligiblePct}%</strong>
                      <span className="block text-[#6B7280]">Nightly batch</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Adjust any parameter live before running the deterministic cost engine.
                  </p>
                </div>
              )}
              {videoScene === 2 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">
                      SCENE 3 OF 4
                    </span>
                    <span>COST ESTIMATE</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Four independent changes and an optional discount
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">1. Model Switch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">2. Prompt Caching</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">3. 24h Batch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">4. Optional routing</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-[#ECFDF5] border border-[#1B5E3F] text-[#1B5E3F] px-2.5 py-1">
                      5. Meterline -20%
                    </span>
                  </div>
                  <p className="text-sm text-[#1B5E3F] font-semibold">
                    &rarr; Cuts {formatUsd(report.currentMonthlySpend)}/mo down to{" "}
                    {formatUsd(report.optimizedMonthlySpend)}/mo ({formatUsd(net.annual)}/yr saved).
                  </p>
                </div>
              )}
              {videoScene === 3 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">
                      SCENE 4 OF 4
                    </span>
                    <span>SAVE, EMAIL &amp; SHARE PII-FREE</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Share clean reports with your team in one click
                  </h4>
                  <p className="text-sm text-[#374151]">
                    Public links (
                    <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-[#D5D0C3]">
                      /report/[id]
                    </code>
                    ) automatically strip email &amp; company name, and generate a dynamic 1200&times;630 OpenGraph preview card.
                  </p>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Close the walkthrough to return to your own audit.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D4]">
                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSelectScene(idx)}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        videoScene === idx ? "w-8 bg-[#B44314]" : "w-2.5 bg-[#D5D0C3]"
                      }`}
                      aria-label={`Scene ${idx + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="text-xs font-mono text-[#4B5563] hover:text-[#1A1C19] cursor-pointer"
                >
                  {videoPlaying ? "Pause" : "Play"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onCloseVideoForReplay();
                  onStartDemo();
                }}
                className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-4 py-2 text-sm font-medium cursor-pointer"
              >
                &#8635; Replay Demo
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onStopDemo(true)}
                  className="rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Return to my audit &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
