"use client";

import { useState } from "react";

export function CopyShareButton({ url }: { url: string }) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      window.setTimeout(() => setStatus("ready"), 2500);
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div className="min-w-0 space-y-1" aria-live="polite">
      <button type="button" onClick={copy} className="rounded border border-[#D1D3CB] bg-white hover:border-[#111827] px-3 py-1.5 font-mono text-xs font-medium transition">
        {status === "copied" ? "Copied Share URL ✓" : "Copy Share URL"}
      </button>
      {status === "manual" && (
        <label className="block text-xs">Select and copy this link
          <input className="block w-full max-w-52 rounded border p-1" readOnly value={url}
            onFocus={event => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
