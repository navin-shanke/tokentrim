import { randomUUID } from "node:crypto";
import { z } from "zod";
import { CostReport, calculateCostReport } from "./cost-engine";
import { MODELS } from "./pricing";

const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];

export const REPORT_RATE_LIMIT_MAX = 10;
export const REPORT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export const ReportLineSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  modelId: z.enum(MODEL_IDS),
  monthlyRequests: z.number().finite().min(0).max(100_000_000),
  avgInputTokens: z.number().finite().min(0).max(2_000_000),
  avgOutputTokens: z.number().finite().min(0).max(200_000),
  taskType: z.enum([
    "chat",
    "classification",
    "summarisation",
    "code",
    "rag",
    "agentic",
  ]),
  quality: z.enum(["frontier", "good_enough", "cheapest"]),
  repeatedPrefixPct: z.number().finite().min(0).max(95),
  alreadyCachedPct: z.number().finite().min(0).max(95).optional().default(0),
  batchEligiblePct: z.number().finite().min(0).max(100),
});

export const CreateReportSchema = z.object({
  email: z.string().trim().email().max(160),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  spendBand: z
    .enum(["under_100", "100_to_1k", "1k_to_10k", "over_10k", ""])
    .optional()
    .default(""),
  alertOnly: z.boolean().optional().default(false),
  lines: z.array(ReportLineSchema).min(1).max(10),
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

/** Public view explicitly omits email and companyName */
export interface PublicReportView {
  id: string;
  createdAt: string;
  alertOnly: boolean;
  linesCount: number;
  report: CostReport;
}

export function toPublicReportView(
  record: StoredReportRecord
): PublicReportView {
  return {
    id: record.id,
    createdAt: record.createdAt,
    alertOnly: record.alertOnly,
    linesCount: record.lines.length,
    report: record.report,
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

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export async function createAndSaveReport(
  input: CreateReportInput
): Promise<{ record: StoredReportRecord; storage: "supabase" | "memory" }> {
  // Always recompute cost report deterministically on the server
  const report = calculateCostReport(input.lines);
  const id = randomUUID().split("-")[0] + randomUUID().split("-")[1];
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

  memoryReports.set(id, record);

  const supa = getSupabaseConfig();
  if (!supa) {
    return { record, storage: "memory" };
  }

  try {
    const res = await fetch(`${supa.url}/rest/v1/tokentrim_reports`, {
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
        alert_only: record.alertOnly,
        lines_json: record.lines,
        report_json: record.report,
      }),
    });

    if (res.ok) {
      return { record, storage: "supabase" };
    }
  } catch {
    // Fall back to in-memory store if Supabase is unreachable
  }

  return { record, storage: "memory" };
}

export async function getPublicReportById(
  id: string
): Promise<PublicReportView | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  const mem = memoryReports.get(cleanId);
  if (mem) return toPublicReportView(mem);

  const supa = getSupabaseConfig();
  if (!supa) return null;

  try {
    const res = await fetch(
      `${supa.url}/rest/v1/tokentrim_reports?id=eq.${encodeURIComponent(cleanId)}&select=id,created_at,alert_only,lines_json,report_json&limit=1`,
      {
        headers: {
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: string;
      created_at: string;
      alert_only: boolean;
      lines_json: unknown[];
      report_json: CostReport;
    }>;
    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      createdAt: row.created_at,
      alertOnly: Boolean(row.alert_only),
      linesCount: Array.isArray(row.lines_json) ? row.lines_json.length : 1,
      report: row.report_json,
    };
  } catch {
    return null;
  }
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  annualSavings: number;
  monthlySavings: number;
  alertOnly: boolean;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured yet" };
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || "TokenTrim <onboarding@resend.dev>";

  const subject = params.alertOnly
    ? "Your TokenTrim LLM Cost Audit + Price-Drop Alerts"
    : `Your TokenTrim Report: Save $${Math.round(params.annualSavings).toLocaleString()}/yr`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #111827; max-width: 560px; margin: 0 auto; padding: 24px; background: #FDFDF8; border: 1px solid #D1D3CB;">
      <p style="font-family: monospace; font-size: 12px; color: #C2410C; margin: 0 0 8px 0;">TOKENTRIM // METERLINE</p>
      <h2 style="margin: 0 0 12px 0;">Your LLM Cost Audit Is Ready</h2>
      <p style="font-size: 15px; line-height: 1.5; color: #374151;">
        Estimated savings: <strong>$${Math.round(params.monthlySavings).toLocaleString()}/month</strong> ($${Math.round(params.annualSavings).toLocaleString()}/year).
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
