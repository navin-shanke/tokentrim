"use client";

export default function ReportError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg p-8 space-y-4" role="alert">
      <h1 className="text-2xl font-bold">Report temporarily unavailable</h1>
      <p>We could not load your saved report. Keep the link and try again shortly.</p>
      <button className="rounded border px-4 py-2" onClick={() => reset()}>Try again</button>
    </main>
  );
}
