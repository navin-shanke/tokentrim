import { formatUsd } from "@/lib/formatting";
import { MAX_INTAKE_CHARS } from "@/lib/intake-limit";
import {
  BLANK_MANUAL_LINE,
  EXAMPLES,
  PanelView,
  SAMPLE_LEVERS,
  SAMPLE_REPORT,
  UIWorkloadLine,
  samplePercent,
} from "@/lib/workload";
import React from "react";
import dynamic from "next/dynamic";

const ModelFinder = dynamic(() => import("../ModelFinder"), {
  loading: () => <p role="status">Loading model finder…</p>,
});

export interface DescribePanelProps {
  plainText: string;
  activeExample: string;
  edited: boolean;
  confirmed: boolean;
  isParsing: boolean;
  intakeNotice: string | null;
  lines: UIWorkloadLine[];
  currentLine: UIWorkloadLine;
  demoStep: string;
  analyzeCardRef: React.RefObject<HTMLDivElement | null>;
  demoTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  demoParseBtnRef: React.RefObject<HTMLButtonElement | null>;
  onPlainTextChange: (val: string) => void;
  onSelectExample: (exId: string) => void;
  onParseWorkload: () => void;
  onEnterManually: () => void;
  onResumeReview: () => void;
  onGoView: (view: PanelView) => void;
}

export function DescribePanel({
  plainText,
  activeExample,
  edited,
  confirmed,
  isParsing,
  intakeNotice,
  demoStep,
  analyzeCardRef,
  demoTextareaRef,
  demoParseBtnRef,
  onPlainTextChange,
  onSelectExample,
  onParseWorkload,
  onEnterManually,
  onResumeReview,
}: DescribePanelProps) {
  const [finding, setFinding] = React.useState(false);
  return (
    <section>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-8 lg:pb-4">
        <div className="lg:col-span-6 space-y-4 lg:space-y-7">
          <h1 className="font-serif-display text-5xl lg:text-[62px] 2xl:text-[74px] font-bold tracking-tight text-[#1A1C19] leading-[1.04]">
            Find out how much
            <br />
            your LLM costs{" "}
            <span className="relative inline-block text-[#B44314]">
              could drop.
              <svg viewBox="0 0 240 16" fill="none" className="absolute -bottom-2.5 left-0 w-full h-4">
                <path
                  d="M3 11.5C68 3.5 168 2.5 236 8.5"
                  stroke="#B44314"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="text-base lg:text-[19px] 2xl:text-[21px] text-[#2D302C] leading-[1.58] max-w-[620px]">
            Paste your workload in plain English. Get a data-backed optimization plan with model
            recommendations, cost breakdown and actionable savings.
          </p>
          <div className="hidden lg:grid grid-cols-3 gap-6 pt-1">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-6 h-6 text-[#B44314]"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
              </div>
              <div>
                <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">
                  Optimize costs
                </strong>
                <span className="text-[#4B5563] text-[13.5px]">with estimated quality tiers</span>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-6 h-6 text-[#B44314]"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">
                  Data-driven
                </strong>
                <span className="text-[#4B5563] text-[13.5px]">recommendations</span>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-6 h-6 text-[#B44314]"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 3v18h18" />
                  <rect x="7" y="13" width="3" height="5" />
                  <rect x="12" y="9" width="3" height="9" />
                  <rect x="17" y="5" width="3" height="13" />
                </svg>
              </div>
              <div>
                <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">
                  Actionable savings
                </strong>
                <span className="text-[#4B5563] text-[13.5px]">for your team</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live 3-Sheet Stacked Paperclip Report Preview */}
        <div className="lg:col-span-6 hidden lg:flex justify-center lg:justify-end">
          <div className="relative w-full max-w-[620px] py-4 sm:py-5 px-1 sm:pr-3 group">
            <div className="sheet-shadow absolute inset-x-1 sm:inset-x-0 top-4 sm:top-5 bottom-4 sm:bottom-5 bg-[#EAE4D4] border border-[#C9C3B3] rounded -rotate-2 -translate-x-1 sm:-rotate-6 sm:-translate-x-4 translate-y-2 sm:translate-y-3 transition-transform duration-300 group-hover:-rotate-5" />
            <div className="sheet-shadow absolute inset-x-1 sm:inset-x-0 top-4 sm:top-5 bottom-4 sm:bottom-5 bg-[#F3EFE2] border border-[#D2CCC0] rounded -rotate-1 sm:-rotate-2 -translate-x-0.5 sm:-translate-x-2 translate-y-1 sm:translate-y-1.5 transition-transform duration-300 group-hover:-rotate-1" />

            <div className="paper-card rounded-md p-5 sm:p-10 rotate-1 sm:rotate-2 relative z-10 transition-transform duration-300 group-hover:rotate-1">
              <svg viewBox="0 0 36 74" fill="none" className="w-9 h-18 absolute -top-7 right-12 z-20 drop-shadow-sm">
                <path
                  d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1C23.7 1 30 7.3 30 15V43C30 47.4 26.4 51 22 51C17.6 51 14 47.4 14 43V17"
                  stroke="#A64B17"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1"
                  stroke="#D97B43"
                  strokeWidth="1"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </svg>

              <div className="pb-3.5 border-b border-[#E5E0D4] flex items-center justify-between gap-2">
                <h2 className="font-serif-display text-[30px] font-bold text-[#1A1C19] leading-none">
                  Optimization Report
                </h2>
                <span className="whitespace-nowrap shrink-0 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#F5F2E9] border border-[#D5D0C3] text-[#5C5E58]">
                  SAMPLE
                </span>
              </div>
              <p className="font-mono text-xs uppercase tracking-wider text-[#5C5E58] mt-4">
                SUPPORT + TAGGING EXAMPLE
              </p>
              <div className="flex items-center justify-between mt-1.5 pb-5 border-b border-[#E2DDD0]">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-3xl sm:text-[43px] font-extrabold tracking-tight tabular-nums text-[#1B5E3F] leading-none">
                    {formatUsd(SAMPLE_REPORT.annualSavings)}
                  </span>
                  <span className="text-[20px] font-medium text-[#4B5563]">/ year</span>
                </div>
                <span className="rounded-md bg-[#FBEAE0] border border-[#F3C6AA] px-3.5 py-1.5 font-mono text-base font-bold text-[#B44314]">
                  &darr; {Math.round((SAMPLE_REPORT.monthlySavings * 100) / SAMPLE_REPORT.currentMonthlySpend)}%
                </span>
              </div>

              <div className="mt-5 space-y-3 text-[15px]">
                {[
                  { label: "Model switch", pct: samplePercent(SAMPLE_LEVERS.downgrade) },
                  { label: "Prompt caching", pct: samplePercent(SAMPLE_LEVERS.caching) },
                  { label: "Batch processing", pct: samplePercent(SAMPLE_LEVERS.batch) },
                  { label: "Smart routing", pct: samplePercent(SAMPLE_LEVERS.routing) },
                ].map((item) => (
                  <div key={item.label} className="grid grid-cols-12 items-center gap-3">
                    <span className="col-span-5 text-[#2D302C] font-medium">{item.label}</span>
                    <div className="col-span-5 h-3 bg-[#EAE6DA] rounded-full overflow-hidden">
                      <div className="h-full bg-[#3A7D5C] rounded-full" style={{ width: `${item.pct}%` }} />
                    </div>
                    <span className="col-span-2 text-right font-mono font-bold text-[#1A1C19]">
                      {item.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Analyze Card */}
      <div
        ref={analyzeCardRef}
        className={`max-w-[1480px] mx-auto -mt-2 relative z-20 paper-card rounded-xl p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-9 items-center transition-all duration-500 ${
          demoStep === "typing" ? "demo-zoom-soft" : ""
        }`}
      >
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="text-[#B44314] text-2xl leading-none mt-0.5">&#10022;</span>
              <div>
                <h2 className="font-serif-display text-[25px] font-bold text-[#1A1C19] leading-tight">
                  Analyze your AI workload
                </h2>
                <p className="text-[14.5px] text-[#4B5563] mt-0.5">
                  Tell us about your use case, models, request volumes, or just describe what you&apos;re building.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[#6B7280] shrink-0">
              {plainText.length}/{MAX_INTAKE_CHARS}
            </span>
          </div>

          <textarea
            id="description-entry"
            aria-label="Workload description"
            ref={demoTextareaRef}
            rows={3}
            maxLength={MAX_INTAKE_CHARS}
            value={plainText}
            onChange={(e) => onPlainTextChange(e.target.value)}
            placeholder="Describe your models, monthly requests, and avg input/output tokens..."
            className="w-full rounded-lg border border-[#D5D0C3] bg-white p-4 text-[15.5px] leading-relaxed text-[#1A1C19] shadow-xs focus:border-[#B44314] focus:ring-2 focus:ring-[#B44314]/15 focus:outline-none transition"
          />

          <p className="text-sm text-[#415247]">
            {activeExample && !edited ? "Example selected. Get Started uses sample values. " : ""}
            Parsing sends this description to Google Gemini. Leave out confidential details. Manual entry stays in your browser until you save.
          </p>
          <div
            id="example-presets"
            tabIndex={-1}
            role="region"
            aria-label="example presets"
            className="flex flex-wrap items-center gap-2.5 text-sm"
          >
            <span className="text-[#4B5563] font-semibold">&#128161; Try an example:</span>
            {EXAMPLES.map((ex) => {
              const active = activeExample === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onSelectExample(ex.id)}
                  className={`rounded-md border px-3.5 py-1.5 text-[13.5px] font-medium transition cursor-pointer ${
                    active
                      ? "border-[#B44314] bg-[#FBEAE0] text-[#9A3412]"
                      : "border-[#D5D0C3] bg-[#F5F2E9] hover:border-[#1A1C19]"
                  }`}
                >
                  {ex.label}
                </button>
              );
            })}
          </div>

          {intakeNotice && <p className="text-sm text-[#B44314] font-medium">{intakeNotice}</p>}

          <div className="flex flex-wrap justify-center sm:justify-start gap-3.5 pt-1">
            <button
              ref={demoParseBtnRef}
              type="button"
              onClick={onParseWorkload}
              disabled={isParsing}
              className={`rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-60 px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm hover:shadow transition cursor-pointer ${
                demoStep === "zoom-parse" ? "demo-spotlight" : ""
              } ${demoStep === "click-parse" ? "demo-click-press" : ""}`}
            >
              &#10022; {isParsing ? "Parsing Workload..." : "Parse My Workload →"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (edited || confirmed) {
                  onResumeReview();
                } else {
                  onEnterManually();
                }
              }}
              className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-7 py-3 text-[15.5px] font-semibold text-[#1A1C19] shadow-xs transition cursor-pointer"
            >
              &#9998; {edited || confirmed ? "Resume review" : "Enter Manually"}
            </button>
          </div>
          <button type="button" disabled={isParsing} aria-haspopup="dialog"
            className="mt-4 text-sm text-[#155438] underline underline-offset-4 cursor-pointer"
            onClick={() => setFinding(true)}>Starting a new project? Find my model</button>
          {finding && <ModelFinder onClose={() => setFinding(false)} />}
        </div>

        <div
          id="how-it-works"
          tabIndex={-1}
          role="region"
          aria-label="how it works"
          className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E2DDD0] pt-5 lg:pt-0 lg:pl-8"
        >
          <div className="relative space-y-6 text-sm">
            <div className="absolute left-3.5 top-3.5 bottom-5 w-px bg-[#D8D4C8]" aria-hidden="true" />
            <div className="relative flex gap-4">
              <span className="relative z-10 h-7 w-7 shrink-0 rounded-full bg-[#1B5E3F] text-white font-mono text-xs font-bold flex items-center justify-center shadow-xs">
                1
              </span>
              <div>
                <strong className="text-[#1A1C19] text-[15px] block">Describe your workload</strong>
                <span className="text-[#4B5563] text-[13.5px]">Paste in plain English or use an example.</span>
              </div>
            </div>
            <div className="relative flex gap-4">
              <span className="relative z-10 h-7 w-7 shrink-0 rounded-full border border-[#C9C3B3] bg-white text-[#374151] font-mono text-xs font-bold flex items-center justify-center">
                2
              </span>
              <div>
                <strong className="text-[#1A1C19] text-[15px] block">Review &amp; confirm</strong>
                <span className="text-[#4B5563] text-[13.5px]">We extract key details and you can edit them.</span>
              </div>
            </div>
            <div className="relative flex gap-4">
              <span className="relative z-10 h-7 w-7 shrink-0 rounded-full border border-[#C9C3B3] bg-white text-[#374151] font-mono text-xs font-bold flex items-center justify-center">
                3
              </span>
              <div>
                <strong className="text-[#1A1C19] text-[15px] block">Get your optimization plan</strong>
                <span className="text-[#4B5563] text-[13.5px]">
                  See potential savings, model recommendations and next steps.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export { BLANK_MANUAL_LINE };
