import { EstimateByUsers } from "@/components/EstimateByUsers";
import { UsageCheck } from "@/components/UsageCheck";
import { UsageImport } from "@/components/UsageImport";
import { WorkloadLineInput } from "@/lib/cost-engine";
import type { InferableField } from "@/lib/intake";
import {
  CATALOG_DATE,
  MODELS,
  PROVIDERS,
  ProviderId,
  QualityTier,
  TaskType,
  WORKLOAD_LIMITS,
  getModelById,
  rateFor,
} from "@/lib/pricing";
import { PanelView, TASK_LABELS, UIWorkloadLine, buildCsvLinePatch } from "@/lib/workload";
import React from "react";

const FIELD_NAMES: Record<InferableField, string> = {
  modelId: "model",
  taskType: "task",
  quality: "quality floor",
  monthlyRequests: "monthly requests",
  avgInputTokens: "input tokens",
  avgOutputTokens: "output tokens",
  repeatedPrefixPct: "repeated prefix",
  alreadyCachedPct: "already cached",
  batchEligiblePct: "batch eligibility",
  alreadyBatchedPct: "already batched",
  routingPct: "separable work",
};

export interface ReviewPanelProps {
  lines: UIWorkloadLine[];
  safeLineIdx: number;
  currentLine: UIWorkloadLine;
  plainText: string;
  isParsing: boolean;
  demoRunning: boolean;
  demoStep: string;
  demoChecklistCount: number;
  intakeNotice: string | null;
  validationError: string | null;
  demoChecklistRef: React.RefObject<HTMLDivElement | null>;
  demoExtractedRef: React.RefObject<HTMLDivElement | null>;
  demoCalcBtnRef: React.RefObject<HTMLButtonElement | null>;
  onSelectLineIdx: (idx: number) => void;
  onAddLine: () => void;
  onRemoveLine: (idx: number) => void;
  onUpdateLine: (idx: number, patch: Partial<UIWorkloadLine>) => void;
  onReparse: () => void;
  onCancelParsing: () => void;
  onGoView: (view: PanelView) => void;
  onConfirm: () => void;
}

export function ReviewPanel({
  lines,
  safeLineIdx,
  currentLine,
  plainText,
  isParsing,
  demoRunning,
  demoStep,
  demoChecklistCount,
  intakeNotice,
  validationError,
  demoChecklistRef,
  demoExtractedRef,
  demoCalcBtnRef,
  onSelectLineIdx,
  onAddLine,
  onRemoveLine,
  onUpdateLine,
  onReparse,
  onCancelParsing,
  onGoView,
  onConfirm,
}: ReviewPanelProps) {
  const selectedModel = getModelById(currentLine.modelId);
  const selectedRate = rateFor(selectedModel, currentLine.avgInputTokens);
  const [sampleBackup, setSampleBackup] = React.useState<{
    lineId: string;
    modelId: string;
    monthlyRequests: number;
    avgInputTokens: number;
    avgOutputTokens: number;
    exactInputTokens?: number;
    exactOutputTokens?: number;
    inputSource?: UIWorkloadLine["inputSource"];
  } | null>(null);
  const isInferred = (field: InferableField) =>
    Boolean(currentLine?.inferredFields?.includes(field));

  return (
    <section className="review-sheet w-full mx-auto">
      <div className="paper-card rounded-xl p-7 sm:p-9 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD0] pb-5">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] flex items-center justify-center shrink-0 text-[#B44314] font-bold text-lg">
              &#128203;
            </div>
            <div>
              <h2 className="font-serif-display text-[28px] font-bold text-[#1A1C19] leading-tight">
                Review your workload
              </h2>
              <p className="text-[14.5px] text-[#4B5563] mt-0.5">
                Check the model, volumes and assumptions for each job before calculating.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lines.map((l, idx) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={idx === safeLineIdx}
                onClick={() => onSelectLineIdx(idx)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  idx === safeLineIdx
                    ? "border-[#1B5E3F] bg-[#ECFDF5] text-[#1B5E3F]"
                    : "border-[#D5D0C3] bg-white text-[#4B5563]"
                }`}
              >
                {idx + 1}. {l.label || "Untitled job"}
              </button>
            ))}
            {lines.length < WORKLOAD_LIMITS.MAX_LINES && (
              <button
                type="button"
                disabled={isParsing}
                onClick={onAddLine}
                className="rounded-md border border-dashed border-[#B44314] px-3 py-1.5 text-xs font-semibold text-[#B44314] cursor-pointer"
              >
                + Add workload
              </button>
            )}
          </div>
        </div>

        {intakeNotice && (
          <div role="status" className="rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] px-4 py-3 text-sm text-[#9A3412]">
            {intakeNotice}
          </div>
        )}

        <div className="review-layout grid gap-5 items-start">
          {/* Left sub-card: Parsing Checklist */}
          <div
            ref={demoChecklistRef}
            data-compact={!isParsing && !demoRunning}
            className="review-status rounded-xl border border-[#D8D4C8] bg-[#FAF8F2]/80 p-6 flex flex-col gap-3 space-y-5"
          >
            <div className="text-center space-y-3 pt-2">
              <div className="relative mx-auto h-16 w-16 flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full border-[3px] border-[#EAE4D4] ${
                    isParsing ? "border-t-[#B44314] spin-ring" : "border-[#1B5E3F]"
                  }`}
                />
                <span className={`text-2xl ${isParsing ? "text-[#B44314]" : "text-[#1B5E3F]"}`}>
                  {isParsing ? "✦" : validationError || intakeNotice ? "✎" : "✓"}
                </span>
              </div>
              <h3 className="font-serif-display font-bold text-xl text-[#1A1C19]">
                {isParsing
                  ? "Parsing your workload..."
                  : validationError || intakeNotice
                    ? "Review manually"
                    : "Workload ready"}
              </h3>
              <p className="text-[13.5px] text-[#4B5563]">
                {isParsing
                  ? "Analyzing your description to extract usage, tokens, caching and batching signals."
                  : validationError || intakeNotice
                    ? "Check the model and enter your real request and token counts."
                    : "Usage, token ratios, caching, and batching signals are ready for review."}
              </p>
            </div>

            {!isParsing && !demoRunning && (
              <ul className="hidden md:block space-y-3 border-t border-[#D5D0C3] pt-4 text-sm text-[#45544B]">
                <li>
                  <strong>1. Check the baseline.</strong> Use the rate and host from your invoice.
                </li>
                <li>
                  <strong>2. Protect quality.</strong> Keep easy work at 0% if every request needs the same tier.
                </li>
                <li>
                  <strong>3. Check discounts.</strong> Enter the share already cached or batched today.
                </li>
              </ul>
            )}
            <ul hidden={!demoRunning} className="space-y-3 text-[14px] text-[#374151]">
              {[
                "Understanding use case",
                "Extracting usage and token volumes",
                "Detecting caching and batching",
                "Estimating cost inputs",
                "Ready for your review",
              ].map((label, idx) => {
                const activeStep = demoRunning ? demoChecklistCount : 0;
                const done = idx + 1 <= activeStep;
                const current = idx + 1 === activeStep + 1;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-3 transition-all duration-300 ${
                      done || current ? "font-medium text-[#1A1C19]" : "text-[#6B7280]"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center transition-all ${
                        done
                          ? "bg-[#1B5E3F] text-white"
                          : current
                            ? "border-2 border-[#B44314] border-t-transparent spin-ring"
                            : "border border-[#D5D0C3] bg-white"
                      }`}
                    >
                      {done ? "✓" : ""}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right sub-card: Extracted Workload Details */}
          <div
            inert={isParsing}
            ref={demoExtractedRef}
            className={`review-editor rounded-xl border border-[#D8D4C8] bg-white p-6 space-y-4 relative transition-all duration-500 ${
              demoStep === "extracting" ? "demo-zoom-soft" : ""
            }`}
          >
            <span
              className="hidden lg:flex absolute -left-4 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border border-[#D8D4C8] bg-[#FAF8F2] items-center justify-center font-mono text-xs font-bold text-[#B44314] shadow-xs"
              aria-hidden="true"
            >
              &raquo;
            </span>
            <div className="flex flex-wrap gap-2 items-center justify-between border-b border-[#E5E0D4] pb-3">
              <strong className="font-serif-display text-lg text-[#1A1C19] flex items-center gap-2">
                <span className="text-[#B44314]">&#9776;</span> Workload details
              </strong>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onReparse}
                  hidden={!plainText.trim()}
                  disabled={isParsing || !plainText.trim()}
                  className="rounded-md border border-[#D5D0C3] bg-[#FAF8F2] hover:border-[#1A1C19] px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  &#8635; Re-parse
                </button>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLine(safeLineIdx)}
                    className="rounded-md border border-[#D5D0C3] bg-[#FAF8F2] hover:border-[#B44314] hover:text-[#B44314] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {currentLine && (
              <div className="review-fields space-y-4 text-[14px]">
                {Boolean(currentLine.inferredFields?.length) && (
                  <p className="text-sm text-[#9A3412]" role="status">
                    Check these estimates —{" "}
                    {currentLine.inferredFields?.map((field) => FIELD_NAMES[field]).join(", ")}.
                  </p>
                )}
                <div className="review-row">
                  <label htmlFor="job-name" className="text-[#374151] font-medium">
                    Workload name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    id="job-name"
                    aria-label="Workload name"
                    value={currentLine.label}
                    onChange={(e) => onUpdateLine(safeLineIdx, { label: e.target.value })}
                    className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                  />
                  <span className="w-fit text-center rounded bg-[#F5F2E9] border border-[#D5D0C3] px-2 py-1 font-mono text-[10px] font-semibold text-[#5C5E58]">
                    {lines.length} LINE{lines.length > 1 ? "S" : ""}
                  </span>
                </div>

                <div className="review-row">
                  <label htmlFor="current-provider" className="text-[#374151] font-medium">
                    Current provider &amp; model
                  </label>
                  <div className="grid gap-1.5 [&>select]:w-full [&>select]:min-w-0">
                    <select
                      id="current-provider"
                      aria-label="Current provider"
                      value={currentLine.provider}
                      onChange={(e) => {
                        const prov = e.target.value as ProviderId;
                        const firstModel = MODELS.find((m) => m.provider === prov) ?? MODELS[0];
                        setSampleBackup(null);
                        onUpdateLine(safeLineIdx, { provider: prov, modelId: firstModel.id });
                      }}
                      className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 text-[13px]"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Current model"
                      value={currentLine.modelId}
                      onChange={(e) => {
                        setSampleBackup(null);
                        onUpdateLine(safeLineIdx, { modelId: e.target.value });
                      }}
                      className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 text-[13px]"
                    >
                      {MODELS.filter((m) => m.provider === currentLine.provider).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("modelId") ? "INFERRED" : "MODEL"}
                  </span>
                </div>
                <div className="rounded-lg border border-[#D9E1D7] bg-[#F6F8F3] p-3 text-xs text-[#33463A] space-y-2">
                  <div>
                    <a
                      className="font-semibold underline"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={selectedModel.source}
                    >
                      {selectedModel.providerName} rates
                    </a>{" "}
                    · {CATALOG_DATE}
                  </div>
                  <p>
                    ${selectedRate.input} input · ${selectedRate.output} output per million tokens{" "}
                    {selectedRate.long && "(long prompt rate)"} ·{" "}
                    {selectedModel.context.toLocaleString("en-US")} context
                  </p>
                  {selectedModel.baselineOnly && (
                    <p>Existing bills only. This price is excluded from new recommendations.</p>
                  )}
                  {selectedModel.offPeak && (
                    <p>
                      Deferred traffic assumes the off-peak window. Set eligibility to zero if that
                      schedule is impossible.
                    </p>
                  )}
                  <label className="block font-semibold">
                    Compare against
                    <select
                      aria-label="Comparison scope"
                      className="mt-1 block rounded border border-[#B5BDB1] p-2 font-normal w-full bg-white text-sm"
                      value={currentLine.scope ?? "all"}
                      onChange={(e) =>
                        onUpdateLine(safeLineIdx, {
                          scope: e.target.value as WorkloadLineInput["scope"],
                        })
                      }
                    >
                      <option value="all">All reviewed plans</option>
                      <option value="direct">Exclude OpenRouter</option>
                      <option value="current">Same provider and host</option>
                    </select>
                  </label>
                </div>

                <div className="review-row">
                  <label htmlFor="job-task" className="text-[#374151] font-medium">
                    Workload type
                  </label>
                  <select
                    id="job-task"
                    aria-label="Task type"
                    value={currentLine.isCustomTask ? "custom" : currentLine.taskType}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "custom") {
                        onUpdateLine(safeLineIdx, {
                          isCustomTask: true,
                          customTaskNeedsTarget: true,
                          customTaskLabel: currentLine.customTaskLabel ?? "",
                        });
                      } else {
                        onUpdateLine(safeLineIdx, {
                          taskType: val as TaskType,
                          isCustomTask: false,
                          customTaskLabel: undefined,
                          customTaskNeedsTarget: false,
                        });
                      }
                    }}
                    className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                  >
                    {(Object.keys(TASK_LABELS) as TaskType[]).map((t) => (
                      <option key={t} value={t}>
                        {TASK_LABELS[t]}
                      </option>
                    ))}
                    <option value="custom">Other / Custom</option>
                  </select>
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("taskType") ? "INFERRED" : "TASK"}
                  </span>
                </div>

                {currentLine.isCustomTask && (
                  <div className="rounded-lg border border-[#D5D0C3] bg-[#FAF8F2] p-3.5 space-y-3 text-[13px]">
                    <label className="block">
                      <span className="font-medium text-[#374151]">
                        Custom workload description (private)
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        aria-label="Custom workload description"
                        placeholder="e.g. Legal contract extraction"
                        value={currentLine.customTaskLabel ?? ""}
                        onChange={(e) =>
                          onUpdateLine(safeLineIdx, { customTaskLabel: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border border-[#D5D0C3] bg-white px-3 py-2 text-[13px]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium text-[#374151]">
                        Closest supported category for model comparison
                      </span>
                      <select
                        aria-label="Closest supported task"
                        value={currentLine.customTaskNeedsTarget ? "" : currentLine.taskType}
                        onChange={(e) => {
                          const target = e.target.value;
                          onUpdateLine(safeLineIdx, {
                            taskType: (target || currentLine.taskType) as TaskType,
                            customTaskNeedsTarget: !target,
                          });
                        }}
                        className="mt-1 block w-full rounded-md border border-[#D5D0C3] bg-white px-3 py-2 text-[13px]"
                      >
                        <option value="">Select closest task for model comparison</option>
                        {(Object.keys(TASK_LABELS) as TaskType[]).map((t) => (
                          <option key={t} value={t}>
                            {TASK_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="text-xs text-[#4B5563]">
                      Your custom description stays private and is excluded from public share links and PDF exports. Model comparison uses the closest supported category you select.
                    </p>
                  </div>
                )}

                <UsageImport
                  key={"usage-" + currentLine.id + "-" + currentLine.modelId}
                  model={selectedModel}
                  currentBatchEligiblePct={currentLine.batchEligiblePct}
                  currentRepeatedPrefixPct={currentLine.repeatedPrefixPct}
                  apply={(payload) => {
                    setSampleBackup(null);
                    onUpdateLine(safeLineIdx, buildCsvLinePatch(currentLine, payload));
                  }}
                />
                <UsageCheck
                  key={currentLine.id + ":" + currentLine.modelId}
                  provider={currentLine.provider}
                  monthlyRequests={currentLine.monthlyRequests}
                  currentInputTokens={currentLine.avgInputTokens}
                  currentOutputTokens={currentLine.avgOutputTokens}
                  inputSource={currentLine.inputSource}
                  apply={(usage) => {
                    setSampleBackup({
                      lineId: currentLine.id,
                      modelId: currentLine.modelId,
                      monthlyRequests: currentLine.monthlyRequests,
                      avgInputTokens: currentLine.avgInputTokens,
                      avgOutputTokens: currentLine.avgOutputTokens,
                      exactInputTokens: currentLine.exactInputTokens,
                      exactOutputTokens: currentLine.exactOutputTokens,
                      inputSource: currentLine.inputSource,
                    });
                    onUpdateLine(safeLineIdx, {
                      avgInputTokens: usage.input,
                      avgOutputTokens: usage.output,
                      exactInputTokens: undefined,
                      exactOutputTokens: undefined,
                      inputSource: "sample",
                    });
                  }}
                  onUndo={
                    sampleBackup &&
                    sampleBackup.lineId === currentLine.id &&
                    sampleBackup.modelId === currentLine.modelId &&
                    sampleBackup.monthlyRequests === currentLine.monthlyRequests
                      ? () => {
                          onUpdateLine(safeLineIdx, {
                            avgInputTokens: sampleBackup.avgInputTokens,
                            avgOutputTokens: sampleBackup.avgOutputTokens,
                            exactInputTokens: sampleBackup.exactInputTokens,
                            exactOutputTokens: sampleBackup.exactOutputTokens,
                            inputSource: sampleBackup.inputSource,
                          });
                          setSampleBackup(null);
                        }
                      : undefined
                  }
                />
                <EstimateByUsers
                  key={"users-" + currentLine.id}
                  line={currentLine}
                  applyRequests={(monthlyRequests) => {
                    setSampleBackup(null);
                    onUpdateLine(safeLineIdx, {
                      monthlyRequests,
                      exactInputTokens: undefined,
                      exactOutputTokens: undefined,
                      inputSource: "manual",
                    });
                  }}
                />
                <div className="review-row">
                  <label htmlFor="job-volume" className="text-[#374151] font-medium">
                    Monthly requests
                  </label>
                  <input
                    type="number"
                    min={1}
                    id="job-volume"
                    aria-label="Monthly requests"
                    value={currentLine.monthlyRequests || ""}
                    onChange={(e) => {
                      setSampleBackup(null);
                      onUpdateLine(safeLineIdx, { monthlyRequests: Number(e.target.value) });
                    }}
                    className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 font-mono tabular-nums text-[14px]"
                  />
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("monthlyRequests") ? "INFERRED" : "VOL"}
                  </span>
                </div>

                <div className="review-row">
                  <div className="text-[#374151] font-medium">Tokens per request</div>
                  <div className="measure-group token-pair">
                    <label>
                      <span>Input</span>
                      <input
                        type="number"
                        min={1}
                        aria-label="Input tokens per request"
                        value={currentLine.avgInputTokens || ""}
                        onChange={(e) => {
                          setSampleBackup(null);
                          onUpdateLine(safeLineIdx, { avgInputTokens: Number(e.target.value) });
                        }}
                        className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                        title="Avg input tokens per request"
                      />
                    </label>
                    <label>
                      <span>Output</span>
                      <input
                        type="number"
                        min={1}
                        aria-label="Output tokens per request"
                        value={currentLine.avgOutputTokens || ""}
                        onChange={(e) => {
                          setSampleBackup(null);
                          onUpdateLine(safeLineIdx, { avgOutputTokens: Number(e.target.value) });
                        }}
                        className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                        title="Avg output tokens per request"
                      />
                    </label>
                  </div>
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("avgInputTokens") || isInferred("avgOutputTokens")
                      ? "INFERRED"
                      : "TOKENS"}
                  </span>
                </div>

                <p className="text-xs text-[#46524B]">
                  Count cached tokens within input and billable reasoning within output, once. Include
                  all model calls for multi-step jobs. Check standard USD rates against your host,
                  region and invoice.
                </p>
                <div className="review-row">
                  <div className="text-[#374151] font-medium">Discount assumptions</div>
                  <div className="measure-group discount-trio">
                    <label>
                      <span>Repeated prefix %</span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={100}
                        value={currentLine.repeatedPrefixPct}
                        onChange={(e) =>
                          onUpdateLine(safeLineIdx, { repeatedPrefixPct: Number(e.target.value) })
                        }
                        className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                        title="Repeated prefix % (cacheable)"
                        aria-label="Repeated prefix percent"
                      />
                    </label>
                    <label>
                      <span>Already cached %</span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={currentLine.repeatedPrefixPct}
                        value={currentLine.alreadyCachedPct ?? 0}
                        onChange={(e) =>
                          onUpdateLine(safeLineIdx, { alreadyCachedPct: Number(e.target.value) })
                        }
                        className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                        title="Already cached % today (avoids double-counting)"
                        aria-label="Already cached percent"
                      />
                    </label>
                    <label>
                      <span>Batch eligible %</span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={100}
                        value={currentLine.batchEligiblePct}
                        onChange={(e) =>
                          onUpdateLine(safeLineIdx, { batchEligiblePct: Number(e.target.value) })
                        }
                        className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                        title="24h batch eligible %"
                        aria-label="Batch eligible percent"
                      />
                    </label>
                  </div>
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("repeatedPrefixPct") ||
                    isInferred("alreadyCachedPct") ||
                    isInferred("batchEligiblePct")
                      ? "INFERRED"
                      : "LEVERS"}
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2 rounded-md bg-[#F5F4EF] p-3 text-[13px]">
                  <label className="min-w-0 font-medium">
                    Already batched %
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={currentLine.batchEligiblePct}
                      aria-label="Already batched percent"
                      value={currentLine.alreadyBatchedPct ?? 0}
                      onChange={(e) =>
                        onUpdateLine(safeLineIdx, { alreadyBatchedPct: Number(e.target.value) })
                      }
                      className="block w-full rounded-md border border-[#D5D0C3] bg-white px-2 py-1.5 font-mono"
                    />
                    <span className="block font-normal text-xs mt-1">
                      Of all requests, how many receive batch rates today? Limited to eligible traffic.
                    </span>
                  </label>
                  {["chat", "code", "rag", "agentic"].includes(currentLine.taskType) &&
                    currentLine.batchEligiblePct < 100 && (
                    <label className="min-w-0 font-medium">
                      Easy non-batch work %
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={99}
                        disabled={Boolean(currentLine.sensitiveWorkload)}
                        aria-label="Routing percent"
                        value={currentLine.sensitiveWorkload ? 0 : (currentLine.routingPct ?? 0)}
                        onChange={(e) =>
                          onUpdateLine(safeLineIdx, { routingPct: Number(e.target.value) })
                        }
                        className="block w-full rounded-md border border-[#D5D0C3] bg-white disabled:bg-[#F3F4F6] px-2 py-1.5 font-mono"
                      />
                      <span className="block font-normal text-xs mt-1">
                        {currentLine.sensitiveWorkload
                          ? "Disabled in Protected Sensitive Workload Mode."
                          : "Only separate operations may use a cheaper model. Use 0 for a strict floor on every step."}
                      </span>
                    </label>
                  )}
                </div>

                <label className="flex items-start gap-2.5 rounded-lg border border-[#D5D0C3] bg-[#FAF8F2] p-3 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label="Protect sensitive workloads"
                    checked={Boolean(currentLine.sensitiveWorkload)}
                    onChange={(e) =>
                      onUpdateLine(safeLineIdx, { sensitiveWorkload: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[#1B5E3F]"
                  />
                  <span>
                    <strong className="block text-[#1A1C19]">Protect sensitive workloads</strong>
                    <span className="text-xs text-[#4B5563]">
                      Prevent model downgrades, cross-provider routing and additional caching assumptions for sensitive operations. Existing discounts stay intact.
                    </span>
                  </span>
                </label>

                <div className="review-row">
                  <label htmlFor="job-quality" className="text-[#374151] font-medium">
                    Minimum quality
                  </label>
                  <select
                    id="job-quality"
                    aria-label="Quality floor"
                    value={currentLine.quality}
                    onChange={(e) =>
                      onUpdateLine(safeLineIdx, { quality: e.target.value as QualityTier })
                    }
                    className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                  >
                    <option value="frontier">Frontier</option>
                    <option value="good_enough">Balanced</option>
                    <option value="cheapest">Cheapest</option>
                  </select>
                  <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                    {isInferred("quality") ? "INFERRED" : "TIER"}
                  </span>
                </div>
              </div>
            )}

            {validationError ? (
              <div className="rounded-lg bg-[#FFF7ED] border border-[#B44314]/40 px-4 py-2.5 text-[13.5px] text-[#9A3412] flex items-center gap-2.5">
                <span className="font-bold">!</span>
                <span>{validationError}</span>
              </div>
            ) : (
              <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 px-4 py-2.5 text-[13.5px] text-[#1B5E3F] flex items-center gap-2.5">
                <span className="h-5 w-5 rounded-full bg-[#1B5E3F] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  &#10003;
                </span>
                <span>
                  <strong>All values look valid.</strong> Confirm below to reveal your cost optimization report.
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onGoView("panel1")}
              className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-6 py-2.5 text-[15px] font-medium cursor-pointer"
            >
              &larr; Back
            </button>
            {isParsing && (
              <button
                type="button"
                onClick={onCancelParsing}
                className="rounded-lg border border-[#B44314]/50 bg-[#FFF7ED] hover:bg-[#FBEAE0] px-4 py-2.5 text-sm font-semibold text-[#9A3412] cursor-pointer"
              >
                Cancel Parsing
              </button>
            )}
          </div>
          <button
            ref={demoCalcBtnRef}
            type="button"
            disabled={isParsing || Boolean(validationError)}
            onClick={onConfirm}
            className={`rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-50 px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer transition ${
              demoStep === "zoom-calc" ? "demo-spotlight" : ""
            } ${demoStep === "click-calc" ? "demo-click-press" : ""}`}
          >
            Confirm &amp; Calculate Costs &rarr;
          </button>
        </div>
      </div>
    </section>
  );
}
