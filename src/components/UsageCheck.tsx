"use client";

import { useState } from "react";
import { usageFor, type UsageSample } from "@/lib/usage";
import type { ProviderId } from "@/lib/pricing";
import type { InputSource } from "@/lib/workload";

export function UsageCheck({
  provider,
  monthlyRequests,
  currentInputTokens,
  currentOutputTokens,
  inputSource,
  apply,
  onUndo,
}: {
  provider: ProviderId;
  monthlyRequests: number;
  currentInputTokens: number;
  currentOutputTokens: number;
  inputSource?: InputSource;
  apply: (u: UsageSample) => void;
  onUndo?: () => void;
}) {
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState("");
  const [canUndo, setCanUndo] = useState(false);

  let usage: UsageSample | undefined;
  let message = "";
  if (!["openai", "anthropic", "google"].includes(provider)) return null;
  if (text.trim()) {
    try {
      usage = usageFor(provider, text);
    } catch (e) {
      message =
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Check the JSON and selected provider. Paste a single usage object.";
    }
  }
  const sample = usage;
  const hasExisting = currentInputTokens > 0 || currentOutputTokens > 0 || inputSource === "csv";

  return (
    <details
      className="rounded-lg border border-[#C4D3C7] bg-[#F7F9F5] p-3 text-sm"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          setText("");
          setFeedback("");
          setCanUndo(false);
        }
      }}
    >
      <summary className="font-semibold text-[#175139] cursor-pointer">
        Check tokens from one API response
      </summary>
      <p className="mt-2">
        Paste just the <code>{provider === "google" ? "usageMetadata" : "usage"}</code> JSON from a
        representative text call. Leave out messages and keys. This check runs in your browser. A
        single call may differ from your average.
      </p>
      <textarea
        aria-label="Usage JSON"
        autoComplete="off"
        spellCheck={false}
        maxLength={8192}
        rows={3}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setFeedback("");
          setCanUndo(false);
        }}
        className="my-2 block w-full border border-[#BACABD] rounded bg-white p-2 font-mono text-xs"
        placeholder={
          provider === "google"
            ? '{"promptTokenCount":1200,"candidatesTokenCount":200}'
            : '{"input_tokens":1200,"output_tokens":200}'
        }
      />
      <div role="status" className="space-y-1.5">
        {feedback && (!canUndo || Boolean(onUndo)) && (
          <p className="text-xs text-[#15573A]">
            {feedback}{" "}
            {canUndo && onUndo && (
              <button
                type="button"
                className="underline font-semibold ml-1 cursor-pointer"
                onClick={() => {
                  onUndo();
                  setFeedback("Restored previous token averages.");
                  setCanUndo(false);
                }}
              >
                Undo
              </button>
            )}
          </p>
        )}
        {!feedback && message && <p className="text-xs text-[#9A3412]">{message}</p>}
        {sample && (
          <>
            <p>
              <strong>
                {sample.input.toLocaleString("en-US")} input ·{" "}
                {sample.output.toLocaleString("en-US")} output
              </strong>{" "}
              · cache reads {sample.read === undefined ? "unknown" : sample.read} · writes{" "}
              {sample.writes === undefined ? "unknown" : sample.writes}
            </p>
            {hasExisting && (
              <p className="text-xs text-[#9A3412]">
                Current averages ({currentInputTokens.toLocaleString("en-US")} in /{" "}
                {currentOutputTokens.toLocaleString("en-US")} out
                {inputSource === "csv" ? ", imported from CSV" : ""}) will be replaced for all{" "}
                {(monthlyRequests || 0).toLocaleString("en-US")} monthly calls. Monthly cache and
                batch assumptions stay separate.
              </p>
            )}
            <p className="text-xs text-[#33463A]">
              {provider === "google"
                ? "Thoughts count toward output."
                : provider === "anthropic"
                  ? "Reads and writes count toward total input once."
                  : "Cached input and reasoning are already inside the totals."}{" "}
              Only input and output averages will change. Review cache shares separately. Write
              premiums are excluded.
            </p>
            <button
              type="button"
              className="mt-1 underline font-semibold text-[#15573A] cursor-pointer"
              onClick={() => {
                if (
                  hasExisting &&
                  !window.confirm(
                    `Replace current averages (${currentInputTokens} in / ${currentOutputTokens} out) with this single sample (${sample.input} in / ${sample.output} out) across ${(monthlyRequests || 0).toLocaleString("en-US")} calls?`
                  )
                ) {
                  return;
                }
                apply(sample);
                setText("");
                setCanUndo(true);
                setFeedback(
                  "Applied both token counts. Check the monthly volume and discount fields."
                );
              }}
            >
              Use these token counts
            </button>
          </>
        )}
      </div>
    </details>
  );
}
