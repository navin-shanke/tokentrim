"use client";

export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  function handleRecover() {
    try {
      window.localStorage.removeItem("tokentrim.workload.v2");
    } catch {
      // Ignore storage errors
    }
    reset();
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FDFDF8] px-4">
      <div className="max-w-md w-full rounded border border-[#D1D3CB] bg-white p-6 space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-[#C2410C]">
          RECOVERY // TOKENTRIM
        </p>
        <h1 className="text-xl font-bold text-[#111827]">
          Something unexpected happened.
        </h1>
        <p className="text-sm text-[#374151]">
          Your ledger hit a temporary client error. Resetting the local state
          restores the calculator immediately.
        </p>
        <button
          type="button"
          onClick={handleRecover}
          className="rounded bg-[#C2410C] hover:bg-[#9A3412] px-4 py-2 text-sm font-semibold text-white"
        >
          Reset Ledger &amp; Reload
        </button>
      </div>
    </main>
  );
}
