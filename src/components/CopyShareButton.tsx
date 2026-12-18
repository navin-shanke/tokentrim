"use client";

import { useState } from "react";

export function CopyShareButton({ urlPath }: { urlPath: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${urlPath}`
          : urlPath;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded border border-[#D1D3CB] bg-white hover:border-[#111827] px-3 py-1.5 font-mono text-xs font-medium text-[#111827] transition"
    >
      {copied ? "Copied Share URL ✓" : "Copy Share URL"}
    </button>
  );
}
