import { z } from "zod";
import { MODELS, ProviderId, WORKLOAD_LIMITS, getModelById } from "./pricing";

export const MAX_INTAKE_CHARS = 1500;
export const IP_RATE_LIMIT_MAX = 10;
export const IP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const MAX_DAILY_AI_SPEND_USD = 5.0;
export const ESTIMATED_COST_PER_PARSE_USD = 0.002;
export const DAILY_REQUEST_CAP = Math.min(
  500,
  Math.floor(MAX_DAILY_AI_SPEND_USD / ESTIMATED_COST_PER_PARSE_USD)
); // 500 calls/day <= $1.00/day worst-case, strictly under $5/day cap

const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];

export const INFERABLE_FIELDS = [
  "modelId",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "repeatedPrefixPct",
  "alreadyCachedPct",
  "batchEligiblePct",
] as const;

export type InferableField = (typeof INFERABLE_FIELDS)[number];

export const IntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  modelId: z.enum(MODEL_IDS),
  monthlyRequests: z.number().finite().min(WORKLOAD_LIMITS.MIN_REQUESTS).max(WORKLOAD_LIMITS.MAX_REQUESTS),
  avgInputTokens: z.number().finite().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_INPUT_TOKENS),
  avgOutputTokens: z.number().finite().min(WORKLOAD_LIMITS.MIN_TOKENS).max(WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS),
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
  alreadyCachedPct: z.number().finite().min(0).max(WORKLOAD_LIMITS.MAX_PREFIX_PCT).default(0),
  batchEligiblePct: z.number().finite().min(0).max(WORKLOAD_LIMITS.MAX_BATCH_PCT),
  inferredFields: z.array(z.enum(INFERABLE_FIELDS)).default([]),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(WORKLOAD_LIMITS.MAX_LINES),
});

export type ValidatedIntakeLine = z.infer<typeof IntakeLineSchema> & {
  id: string;
  provider: ProviderId;
};

export const INTAKE_SYSTEM_PROMPT = `You convert plain-English LLM workload descriptions into structured JSON for a cost calculator.
Return ONLY a single JSON object (NOT an array) matching this exact schema:
{
  "lines": [
    {
      "label": "short job name (string)",
      "modelId": "one of Allowed modelId values below",
      "monthlyRequests": 40000,
      "avgInputTokens": 1200,
      "avgOutputTokens": 300,
      "taskType": "chat | classification | summarisation | code | rag | agentic",
      "quality": "frontier | good_enough | cheapest",
      "repeatedPrefixPct": 50,
      "alreadyCachedPct": 0,
      "batchEligiblePct": 0,
      "inferredFields": ["avgInputTokens", "avgOutputTokens"]
    }
  ]
}

Allowed modelId values:
${MODELS.map((m) => `- "${m.id}" (${m.providerName} ${m.name}, ${m.tier})`).join("\n")}

Rules:
1. Split distinct jobs (e.g. support bot + nightly ticket tagger) into separate items in "lines" (max 6).
2. Map vague model names sensibly (e.g. "GPT-4" -> "gpt-4o", "Claude Sonnet" -> "claude-sonnet-5.5", "Gemini Flash" -> "gemini-flash").
3. If the user omits token counts, prefix %, alreadyCachedPct, or batch %, estimate realistic defaults and list EVERY estimated field name in "inferredFields" (allowed values: modelId, monthlyRequests, avgInputTokens, avgOutputTokens, taskType, quality, repeatedPrefixPct, alreadyCachedPct, batchEligiblePct).
4. "alreadyCachedPct" must be <= "repeatedPrefixPct" (default 0 unless user mentions existing cache hits).
5. Batch/nightly/offline jobs should have batchEligiblePct = 100 and quality = "cheapest" unless stated otherwise.`;

export function buildIntakeUserPrompt(description: string): string {
  return `Workload description:\n"""\n${description.trim()}\n"""\nExtract structured JSON lines now.`;
}

export function parseAndValidateIntakeJson(rawText: string): {
  ok: true;
  lines: ValidatedIntakeLine[];
} | {
  ok: false;
  error: string;
} {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: "LLM returned non-JSON output." };
  }

  // Some Gemini responses wrap the object in a single-element array: [{ lines: [...] }]
  if (Array.isArray(parsedJson)) {
    const first = parsedJson[0] as { lines?: unknown } | undefined;
    parsedJson =
      first && typeof first === "object" && "lines" in first
        ? first
        : { lines: parsedJson };
  }

  const result = IntakeResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    return {
      ok: false,
      error: "LLM JSON failed schema validation.",
    };
  }

  const normalized: ValidatedIntakeLine[] = result.data.lines.map(
    (line, idx) => {
      const spec = getModelById(line.modelId);
      const repeatedPrefixPct = Math.round(line.repeatedPrefixPct);
      const alreadyCachedPct = Math.min(
        repeatedPrefixPct,
        Math.round(line.alreadyCachedPct)
      );
      return {
        ...line,
        id: `ai-${Date.now()}-${idx + 1}`,
        provider: spec.provider,
        monthlyRequests: Math.round(line.monthlyRequests),
        avgInputTokens: Math.round(line.avgInputTokens),
        avgOutputTokens: Math.round(line.avgOutputTokens),
        repeatedPrefixPct,
        alreadyCachedPct,
        batchEligiblePct: Math.round(line.batchEligiblePct),
      };
    }
  );

  return { ok: true, lines: normalized };
}

// In-memory rate limit & daily spend-cap guard (resets per UTC day / window)
const ipHits = new Map<string, number[]>();
let dailyTracker = { date: "", count: 0 };

export function resetIntakeQuotaForTest() {
  ipHits.clear();
  dailyTracker = { date: "", count: 0 };
}

export function checkIntakeQuota(
  ip: string,
  nowMs = Date.now()
): { allowed: true } | { allowed: false; reason: "daily_cap" | "rate_limit" } {
  const utcDate = new Date(nowMs).toISOString().slice(0, 10);
  if (dailyTracker.date !== utcDate) {
    dailyTracker = { date: utcDate, count: 0 };
  }

  if (dailyTracker.count >= DAILY_REQUEST_CAP) {
    return { allowed: false, reason: "daily_cap" };
  }

  const recent = (ipHits.get(ip) ?? []).filter(
    (ts) => nowMs - ts < IP_RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= IP_RATE_LIMIT_MAX) {
    ipHits.set(ip, recent);
    return { allowed: false, reason: "rate_limit" };
  }

  recent.push(nowMs);
  ipHits.set(ip, recent);
  dailyTracker.count += 1;
  return { allowed: true };
}

/**
 * Atomic cross-instance quota check via Supabase RPC `check_and_increment_quota`.
 * Fails CLOSED in production when Supabase is unconfigured or unreachable so
 * the $5/day AI spending cap cannot be bypassed across serverless instances.
 */
export async function checkPersistentIntakeQuota(
  ip: string,
  nowMs = Date.now()
): Promise<
  | { allowed: true }
  | { allowed: false; reason: "daily_cap" | "rate_limit" | "quota_unavailable" }
> {
  const isProd = process.env.NODE_ENV === "production";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) {
    if (isProd) {
      return { allowed: false, reason: "quota_unavailable" };
    }
    return checkIntakeQuota(ip, nowMs);
  }

  if (process.env.NODE_ENV !== "test") {
    const utcDate = new Date(nowMs).toISOString().slice(0, 10);
    try {
      const dailyRes = await fetch(`${url}/rest/v1/rpc/check_and_increment_quota`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          p_bucket_key: `intake:daily:${utcDate}`,
          p_window_seconds: 86400,
          p_max_hits: DAILY_REQUEST_CAP,
        }),
      });
      if (!dailyRes.ok) {
        return isProd
          ? { allowed: false, reason: "quota_unavailable" }
          : checkIntakeQuota(ip, nowMs);
      }
      const rows = (await dailyRes.json()) as Array<{ allowed?: boolean }>;
      if (rows[0]?.allowed === false) {
        return { allowed: false, reason: "daily_cap" };
      }
      const ipRes = await fetch(`${url}/rest/v1/rpc/check_and_increment_quota`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          p_bucket_key: `intake:ip:${ip}`,
          p_window_seconds: Math.round(IP_RATE_LIMIT_WINDOW_MS / 1000),
          p_max_hits: IP_RATE_LIMIT_MAX,
        }),
      });
      if (!ipRes.ok) {
        return isProd
          ? { allowed: false, reason: "quota_unavailable" }
          : checkIntakeQuota(ip, nowMs);
      }
      const ipRows = (await ipRes.json()) as Array<{ allowed?: boolean }>;
      if (ipRows[0]?.allowed === false) {
        return { allowed: false, reason: "rate_limit" };
      }
      return { allowed: true };
    } catch {
      return isProd
        ? { allowed: false, reason: "quota_unavailable" }
        : checkIntakeQuota(ip, nowMs);
    }
  }

  return checkIntakeQuota(ip, nowMs);
}
