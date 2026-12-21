import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { CostReport, calculateCostReport, constraintIssue, hasRepeatedJob, type costChange } from "./cost-engine";
import { MODELS, WORKLOAD_LIMITS } from "./pricing";

const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];

export const REPORT_RATE_LIMIT_MAX = 10;
export const REPORT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export const ReportLineSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  modelId: z.enum(MODEL_IDS),
  monthlyRequests: z.number().int().min(WORKLOAD_LIMITS.MIN_REQUESTS).max(WORKLOAD_LIMITS.MAX_REQUESTS),
  avgInputTokens: z.number().int().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_INPUT_TOKENS),
  avgOutputTokens: z.number().int().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS),
  exactInputTokens: z.number().int().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_REQUESTS * WORKLOAD_LIMITS.MAX_INPUT_TOKENS).optional(),
  exactOutputTokens: z.number().int().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_REQUESTS * WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS).optional(),
  isCustomTask: z.boolean().optional(),
  customTaskLabel: z.string().trim().max(80).optional(),
  sensitiveWorkload: z.boolean().optional(),
  taskType: z.enum([
    "chat",
    "classification",
    "summarisation",
    "code",
    "rag",
    "agentic",
  ]),
  quality: z.enum(["frontier", "good_enough", "cheapest"]),
  repeatedPrefixPct: z.number().finite().min(0).max(WORKLOAD_LIMITS.MAX_PREFIX_PCT),
  alreadyCachedPct: z.number().finite().min(0).max(WORKLOAD_LIMITS.MAX_PREFIX_PCT).optional().default(0),
  batchEligiblePct: z.number().finite().min(0).max(WORKLOAD_LIMITS.MAX_BATCH_PCT),
  alreadyBatchedPct: z.number().min(0).max(100).optional().default(0),
  routingPct: z.number().min(0).max(99).optional().default(0),
  scope: z.enum(["all","direct","current"]).default("all"),
}).refine(line => line.alreadyCachedPct <= line.repeatedPrefixPct &&
  line.alreadyBatchedPct <= line.batchEligiblePct, "Existing discounts exceed eligible traffic.")
  .refine(line => !line.isCustomTask || Boolean(line.customTaskLabel?.trim()), "Custom workload requires a description.")
  .refine(line => line.exactInputTokens === undefined || Math.abs(line.exactInputTokens - line.monthlyRequests * line.avgInputTokens) <= line.monthlyRequests, "Exact input tokens inconsistent with average.")
  .refine(line => line.exactOutputTokens === undefined || Math.abs(line.exactOutputTokens - line.monthlyRequests * line.avgOutputTokens) <= line.monthlyRequests, "Exact output tokens inconsistent with average.")
  .refine(line => !constraintIssue(line), "Check token limits, existing rates and comparison scope.");

export const CreateReportSchema = z.object({
  email: z.string().trim().email().max(160),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  spendBand: z
    .enum(["under_100", "100_to_1k", "1k_to_10k", "over_10k", ""])
    .optional()
    .default(""),
  reviewRequested: z.boolean().optional(),
  alertOnly: z.boolean().optional().default(false),
  lines: z.array(ReportLineSchema).min(1).max(WORKLOAD_LIMITS.MAX_LINES)
    .refine(items => new Set(items.map(l => l.id)).size === items.length, "Duplicate workload ID.")
    .refine(items => !hasRepeatedJob(items), "Duplicate workload. Name separate jobs distinctly."),
});

export type CreateReportInput = z.infer<typeof CreateReportSchema>;

export interface StoredReportRecord {
  id: string;
  createdAt: string;
  email: string;
  companyName: string;
  role: string;
  spendBand: string;
  alertOnly: boolean;
  lines: z.infer<typeof ReportLineSchema>[];
  report: CostReport;
}

export interface PublicWorkloadVolume {
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  exactInputTokens?: number;
  exactOutputTokens?: number;
}

/** Public view explicitly omits email and companyName */
export interface PublicReportView {
  id: string;
  createdAt: string;
  linesCount: number;
  volumes: PublicWorkloadVolume[];
  report: CostReport;
}

/** Strip user-entered workload labels so internal project/client names never leak publicly */
export function anonymizeReportForPublic(report: CostReport): CostReport {
  return {
    ...report,
    lines: report.lines.map((line, idx) => ({
      ...line,
      id: `line-${idx + 1}`,
      label: `Workload #${idx + 1} (${line.currentModel.name})`,
    })),
  };
}

export function toPublicReportView(
  record: StoredReportRecord
): PublicReportView {
  return {
    id: record.id,
    createdAt: record.createdAt,
    linesCount: record.lines.length,
    volumes: record.lines.map((l) => ({
      monthlyRequests: l.monthlyRequests,
      avgInputTokens: l.avgInputTokens,
      avgOutputTokens: l.avgOutputTokens,
      ...(l.exactInputTokens ? { exactInputTokens: l.exactInputTokens } : {}),
      ...(l.exactOutputTokens ? { exactOutputTokens: l.exactOutputTokens } : {}),
    })),
    report: anonymizeReportForPublic(record.report),
  };
}

// In-memory fallback store when Supabase env vars are not yet configured
const globalStore = globalThis as typeof globalThis & {
  __tokentrimReports?: Map<string, StoredReportRecord>;
};
const memoryReports =
  globalStore.__tokentrimReports ??
  (globalStore.__tokentrimReports = new Map<string, StoredReportRecord>());

const reportIpHits = new Map<string, number[]>();

export function resetReportQuotaForTest() {
  reportIpHits.clear();
  memoryReports.clear();
}

export function checkReportRateLimit(ip: string, nowMs = Date.now()): boolean {
  const recent = (reportIpHits.get(ip) ?? []).filter(
    (ts) => nowMs - ts < REPORT_RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= REPORT_RATE_LIMIT_MAX) {
    reportIpHits.set(ip, recent);
    return false;
  }
  recent.push(nowMs);
  reportIpHits.set(ip, recent);
  return true;
}

export async function checkPersistentReportRateLimit(
  ip: string,
  nowMs = Date.now()
): Promise<boolean> {
  return (await reportQuotaStatus(ip, nowMs)) === true;
}

export async function reportQuotaStatus(
  ip: string,
  nowMs = Date.now()
): Promise<boolean | null> {
  const isProd = process.env.NODE_ENV === "production";
  const supa = getSupabaseConfig();
  if (!supa) {
    return isProd ? null : checkReportRateLimit(ip, nowMs);
  }
  if (process.env.NODE_ENV !== "test") {
    try {
      const res = await fetch(`${supa.url}/rest/v1/rpc/check_and_increment_quota`, {
        signal: AbortSignal.timeout(3500),
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
        },
        body: JSON.stringify({
          p_bucket_key: `reports:ip:${ip}`,
          p_window_seconds: Math.round(REPORT_RATE_LIMIT_WINDOW_MS / 1000),
          p_max_hits: REPORT_RATE_LIMIT_MAX,
        }),
      });
      if (!res.ok) {
        return isProd ? null : checkReportRateLimit(ip, nowMs);
      }
      const rows = (await res.json()) as unknown;
      if (
        !Array.isArray(rows) ||
        rows.length !== 1 ||
        typeof (rows[0] as { allowed?: unknown })?.allowed !== "boolean"
      ) {
        return isProd ? null : checkReportRateLimit(ip, nowMs);
      }
      return (rows[0] as { allowed: boolean }).allowed;
    } catch {
      return isProd ? null : checkReportRateLimit(ip, nowMs);
    }
  }
  return checkReportRateLimit(ip, nowMs);
}

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export async function createAndSaveReport(
  input: CreateReportInput,
  retryKey?: string
): Promise<{ record: StoredReportRecord; storage: "supabase" | "memory"; replay?: boolean }> {
  // Always recompute cost report deterministically on the server
  const report = calculateCostReport(input.lines);
  // A fresh client UUID identifies one save intent. Bind it to normalized input
  // so changing email, consent or lines cannot reuse another report link.
  const id = retryKey
    ? createHash("sha256").update(JSON.stringify([retryKey, input])).digest("hex").slice(0,32)
    : randomUUID().replaceAll("-", "");
  const record: StoredReportRecord = {
    id,
    createdAt: new Date().toISOString(),
    email: input.email,
    companyName: input.companyName,
    role: input.role,
    spendBand: input.spendBand,
    alertOnly: input.alertOnly,
    lines: input.lines,
    report,
  };

  const isProd = process.env.NODE_ENV === "production";
  const supa = getSupabaseConfig();
  if (!isProd && memoryReports.has(id)) {
    return { record: memoryReports.get(id)!, storage: supa ? "supabase" : "memory", replay: true };
  }
  if (!supa) {
    if (isProd) {
      throw new Error("Report database is not configured in production.");
    }
    memoryReports.set(id, record);
    return { record, storage: "memory" };
  }

  try {
    const res = await fetch(`${supa.url}/rest/v1/tokentrim_reports`, {
      signal: AbortSignal.timeout(6000),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supa.key,
        Authorization: `Bearer ${supa.key}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        id: record.id,
        created_at: record.createdAt,
        email: record.email,
        company_name: record.companyName || null,
        role: record.role || null,
        spend_band: record.spendBand || null,
        ...(input.reviewRequested && record.report.savingsTier === "high_savings"
          ? { review_requested: true } : {}),
        alert_only: record.alertOnly,
        lines_json: record.lines,
        report_json: record.report,
      }),
    });

    if (res.ok) {
      if (!isProd) memoryReports.set(id, record);
      return { record, storage: "supabase" };
    }
    // Concurrent retries race on the database primary key. Only the winner can send mail.
    if (retryKey && res.status === 409) {
      const problem = await res.json();
      if (problem?.code === "23505" && await getPublicReportById(id)) {
        return { record, storage: "supabase", replay: true };
      }
    }
    if (isProd) {
      throw new Error(`Supabase report insert failed (${res.status}).`);
    }
  } catch (err) {
    if (isProd) {
      throw err instanceof Error ? err : new Error("Supabase report insert failed.");
    }
  }

  memoryReports.set(id, record);
  return { record, storage: "memory" };
}

export async function getPublicReportById(
  id: string
): Promise<PublicReportView | null> {
  const cleanId = id.trim();
  if (!/^(?:[a-f0-9]{12}|[a-f0-9]{32})$/i.test(cleanId)) return null;

  const mem = memoryReports.get(cleanId);
  if (mem) return toPublicReportView(mem);

  const supa = getSupabaseConfig();
  if (!supa) {
    if (process.env.NODE_ENV === "production") throw new Error("Report storage unavailable.");
    return null;
  }

  try {
    const res = await fetch(
      `${supa.url}/rest/v1/tokentrim_reports?id=eq.${encodeURIComponent(cleanId)}&select=id,created_at,lines_json,report_json&limit=1`,
      {
        signal: AbortSignal.timeout(6000),
        headers: {
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) throw new Error("Report storage unavailable.");
    const rows = (await res.json()) as Array<{
      id: string;
      created_at: string;
      lines_json: unknown[];
      report_json: CostReport;
    }>;
    if (!Array.isArray(rows)) throw new Error("Unexpected report data.");
    const row = rows[0];
    if (!row) return null;

    const rawLines = Array.isArray(row.lines_json) ? row.lines_json : [];
    const volumes: PublicWorkloadVolume[] = rawLines
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        monthlyRequests: Number(item.monthlyRequests) || 0,
        avgInputTokens: Number(item.avgInputTokens) || 0,
        avgOutputTokens: Number(item.avgOutputTokens) || 0,
      }));

    return {
      id: row.id,
      createdAt: row.created_at,
      linesCount: rawLines.length || 1,
      volumes,
      report: anonymizeReportForPublic(row.report_json),
    };
  } catch {
    throw new Error("Report storage temporarily unavailable.");
  }
}

export function getTrustedAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodHost) return `https://${prodHost.replace(/^https?:\/\//, "")}`;
  const vercelHost = process.env.VERCEL_URL?.trim();
  if (vercelHost) return `https://${vercelHost.replace(/^https?:\/\//, "")}`;
  return "http://localhost:3000";
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  change: ReturnType<typeof costChange>;
  alertOnly: boolean;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured yet" };
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || "TokenTrim <onboarding@resend.dev>";

  const { increase, monthly, annual } = params.change;
  const direction = increase ? "increase" : "savings";
  const subject = monthly
    ? `Your TokenTrim report • $${annual.toFixed(2)}/yr estimated ${direction}`
    : "Your TokenTrim report • No estimated change";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #111827; max-width: 560px; margin: 0 auto; padding: 24px; background: #FDFDF8; border: 1px solid #D1D3CB;">
      <p style="font-family: monospace; font-size: 12px; color: #C2410C; margin: 0 0 8px 0;">TOKENTRIM // METERLINE</p>
      <h2 style="margin: 0 0 12px 0;">Your LLM Cost Audit Is Ready</h2>
      <p style="font-size: 15px; line-height: 1.5; color: #374151;">
        Estimated ${direction} of <strong>$${monthly.toFixed(2)}/month</strong> ($${annual.toFixed(2)}/year).
        ${params.alertOnly ? "You joined the price-drop waitlist." : ""}
      </p>
      <p style="margin: 20px 0;">
        <a href="${params.reportUrl}" style="background: #C2410C; color: #FFFFFF; padding: 12px 20px; text-decoration: none; font-weight: 600; border-radius: 4px; display: inline-block;">
          View Your Shareable Report &rarr;
        </a>
      </p>
      <p style="font-size: 12px; color: #6B7280;">
        Public report links strip your email and company name automatically.
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      signal: AbortSignal.timeout(6000),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Resend HTTP ${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "Resend request failed" };
  }
}
