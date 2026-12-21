import { fitsModel, MODELS, rateFor, WORKLOAD_LIMITS as limits, type ModelSpec } from "./pricing";

export const importLimit = 512 * 1024;
export type JobVolumes = {
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  exactInputTokens: number;
  exactOutputTokens: number;
};

export interface CsvImportResult {
  volumes: JobVolumes;
  writes: number;
  cachePct: number | null;
  alreadyBatchedPct: number | null;
  period: string | null;
}

// Only flat, single-period text usage exports. Unknown or mixed schemas require review.
function fields(line: string) {
  const values: string[] = [];
  let val = "",
    quoted = false,
    end = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch !== '"') val += ch;
      else if (line[i + 1] === '"') {
        val += '"';
        i++;
      } else {
        quoted = false;
        end = true;
      }
    } else if (ch === ",") {
      values.push(val.trim());
      val = "";
      end = false;
    } else if (ch === '"' && !val && !end) quoted = true;
    else if (ch === '"' || (end && ch.trim())) throw Error("Invalid CSV quoting.");
    else val += ch;
  }
  if (quoted) throw Error("Use a flat CSV without multiline fields.");
  return [...values, val.trim()];
}

function parseUtcTimestamp(raw: string, rowNum: number, isEnd: boolean, startMs?: number): number {
  const trimmed = raw.trim();
  if (!trimmed) throw Error(`Row ${rowNum}: empty date or timestamp.`);
  let ms: number;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    ms = Date.UTC(y, m - 1, d);
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== y ||
      check.getUTCMonth() !== m - 1 ||
      check.getUTCDate() !== d
    ) {
      throw Error(`Row ${rowNum}: invalid calendar date "${trimmed}".`);
    }
  } else if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    ms = trimmed.length <= 10 ? num * 1000 : num;
  } else {
    // Require explicit timezone offset or Z for ISO datetimes so parsing is strictly UTC
    const normalized =
      /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmed)
        ? `${trimmed.replace(" ", "T")}Z`
        : trimmed;
    ms = Date.parse(normalized);
    if (!Number.isFinite(ms)) {
      throw Error(`Row ${rowNum}: invalid timestamp "${trimmed}".`);
    }
  }

  // Exclusive midnight end timestamps (e.g. 2026-12-01T00:00:00Z) belong to the preceding instant
  if (isEnd) {
    const d = new Date(ms);
    const isMidnight =
      d.getUTCHours() === 0 &&
      d.getUTCMinutes() === 0 &&
      d.getUTCSeconds() === 0 &&
      d.getUTCMilliseconds() === 0;
    if (isMidnight && (startMs === undefined || ms > startMs)) {
      ms -= 1;
    }
  }
  return ms;
}

function utcMonth(ms: number): string {
  return new Date(ms).toISOString().slice(0, 7);
}

function parseRowMonth(m: Record<string, string>, keys: string[], rowNum: number): string | null {
  const startKey = ["start_time_iso8601", "start_time_iso", "start_time"].find((k) =>
    keys.includes(k)
  );
  const endKey = ["end_time_iso8601", "end_time_iso", "end_time"].find((k) => keys.includes(k));
  const dateKey = keys.includes("date") ? "date" : undefined;

  if (!startKey && !endKey && !dateKey) return null;

  const months = new Set<string>();
  let startMs: number | undefined;
  if (dateKey) {
    months.add(utcMonth(parseUtcTimestamp(m[dateKey], rowNum, false)));
  }
  if (startKey) {
    startMs = parseUtcTimestamp(m[startKey], rowNum, false);
    months.add(utcMonth(startMs));
  }
  if (endKey) {
    const endMs = parseUtcTimestamp(m[endKey], rowNum, true, startMs);
    if (startMs !== undefined && endMs < startMs) {
      throw Error(`Row ${rowNum}: end_time is before start_time.`);
    }
    months.add(utcMonth(endMs));
  }
  if (months.size > 1) {
    throw Error(
      `Row ${rowNum}: timestamps span multiple months (${Array.from(months).join(" and ")}). Split into single-month exports.`
    );
  }
  return Array.from(months)[0] ?? null;
}

function parseBatchFlag(raw: string, rowNum: number): boolean {
  const v = raw.trim().toLowerCase();
  if (v === "true" || v === "1") return true;
  if (v === "false" || v === "0") return false;
  throw Error(`Row ${rowNum}: invalid batch flag "${raw}". Use true/false or 1/0.`);
}

function parseServiceTierBatch(raw: string, rowNum: number): boolean {
  const v = raw.trim().toLowerCase();
  if (!v || v === "default" || v === "standard" || v === "auto") return false;
  if (v === "batch") return true;
  throw Error(`Row ${rowNum}: unsupported service_tier "${raw}". Manual pricing is required.`);
}

export function readUsageCsv(text: string, model: ModelSpec): CsvImportResult {
  if (text.length > importLimit) throw Error("The CSV limit is 512 KiB.");
  const rows = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (rows.length < 2 || rows.length > 5001)
    throw Error("Provide one header and 1–5,000 usage rows.");
  const keys = fields(rows.shift()!).map((x) => x.toLowerCase().replaceAll(" ", "_"));
  if (keys.some((x) => !x) || new Set(keys).size !== keys.length)
    throw Error("Missing or repeated header.");
  const claude = model.provider === "anthropic";
  if (!claude && model.provider !== "openai")
    throw Error("Choose OpenAI or Anthropic for CSV import.");
  const required = claude
    ? [
        "model",
        "uncached_input_tokens",
        "cache_read_input_tokens",
        "cache_creation_input_tokens",
        "output_tokens",
      ]
    : ["model", "input_tokens", "output_tokens"];
  const counts = keys.filter((x) => ["num_model_requests", "requests", "request_count"].includes(x));
  const allowed = [
    ...required,
    ...counts,
    "start_time",
    "end_time",
    "date",
    "organization_id",
    "project_id",
    "api_key_id",
    "workspace_id",
    "user_id",
    "service_tier",
    "batch",
    "start_time_iso",
    "end_time_iso",
    "start_time_iso8601",
    "end_time_iso8601",
    ...(claude ? [] : ["input_cached_tokens"]),
  ];
  if (counts.length !== 1 || required.some((k) => !keys.includes(k)) || keys.some((k) => !allowed.includes(k)))
    throw Error(
      "Use the listed text columns, a model ID and one request count column. Remove unsupported fields."
    );

  let total = 0,
    input = 0,
    output = 0,
    hits = 0,
    writes = 0;
  let syncRequests = 0,
    syncInputTokens = 0,
    syncOutputTokens = 0,
    syncCachedTokens = 0;
  let batchRequests = 0,
    batchInputTokens = 0,
    batchOutputTokens = 0,
    batchCachedTokens = 0;
  const rowSummaries: Array<{
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
    batched: boolean;
    avgInputTokens: number;
    avgOutputTokens: number;
    longTier: boolean;
  }> = [];
  let detectedMonth: string | null = null;
  const hasBatchColumn = keys.includes("batch") || keys.includes("service_tier");
  const seen = new Set<string>();

  for (let idx = 0; idx < rows.length; idx++) {
    const rowNum = idx + 2;
    const row = rows[idx];
    const data = fields(row);
    if (data.length !== keys.length) throw Error(`Row ${rowNum}: column counts differ.`);
    const m = Object.fromEntries(keys.map((k, i) => [k, data[i]]));
    if (m.model !== model.id)
      throw Error("The file must match the selected model ID exactly. Split mixed exports first.");
    const id = JSON.stringify(data);
    if (seen.has(id)) throw Error("Repeated row. Verify dates and totals before importing.");
    seen.add(id);

    const rowMonth = parseRowMonth(m, keys, rowNum);
    if (rowMonth) {
      if (detectedMonth && detectedMonth !== rowMonth) {
        throw Error(
          `Row ${rowNum}: mixes billing month ${rowMonth} with ${detectedMonth}. Import one month at a time.`
        );
      }
      detectedMonth = rowMonth;
    }

    const n = (k: string) => {
      if (!/^\d+$/.test(m[k]) || !Number.isSafeInteger(Number(m[k])))
        throw Error(`Row ${rowNum}: usage totals must be nonnegative whole numbers.`);
      return Number(m[k]);
    };
    const count = n(counts[0]);
    const read = claude
      ? n("cache_read_input_tokens")
      : keys.includes("input_cached_tokens")
        ? n("input_cached_tokens")
        : 0;
    const create = claude ? n("cache_creation_input_tokens") : 0;
    const tin = claude ? n("uncached_input_tokens") + read + create : n("input_tokens");
    const tout = n("output_tokens");
    if (!count || read > tin || !Number.isSafeInteger(tin) || !fitsModel(model, tin / count, tout / count))
      throw Error(`Row ${rowNum}: check request counts, existing cache hits and per-request limits.`);

    let rowBatched = false;
    if (keys.includes("batch") && keys.includes("service_tier")) {
      const bFlag = parseBatchFlag(m.batch, rowNum);
      const tFlag = parseServiceTierBatch(m.service_tier, rowNum);
      if (bFlag !== tFlag) {
        throw Error(`Row ${rowNum}: batch column conflicts with service_tier.`);
      }
      rowBatched = bFlag;
    } else if (keys.includes("batch")) {
      rowBatched = parseBatchFlag(m.batch, rowNum);
    } else if (keys.includes("service_tier")) {
      rowBatched = parseServiceTierBatch(m.service_tier, rowNum);
    }

    const avgRowIn = tin / count;
    const avgRowOut = tout / count;
    const rowTier = rateFor(model, avgRowIn);
    rowSummaries.push({
      requests: count,
      inputTokens: tin,
      outputTokens: tout,
      cachedTokens: read,
      batched: rowBatched,
      avgInputTokens: avgRowIn,
      avgOutputTokens: avgRowOut,
      longTier: rowTier.long,
    });

    if (rowBatched) {
      batchRequests += count;
      batchInputTokens += tin;
      batchOutputTokens += tout;
      batchCachedTokens += read;
    } else {
      syncRequests += count;
      syncInputTokens += tin;
      syncOutputTokens += tout;
      syncCachedTokens += read;
    }

    input += tin;
    output += tout;
    total += count;
    hits += read;
    writes += create;
    if (total > limits.MAX_REQUESTS || !Number.isSafeInteger(input) || !Number.isSafeInteger(output))
      throw Error("Totals exceed supported limits.");
  }

  // Fix 1: Reject CSVs whose rows cross any applicable long-context pricing threshold
  if (rowSummaries.length > 1) {
    const selectedTiers = new Set(rowSummaries.map((r) => r.longTier));
    const candidateSpansTier = MODELS.some((m) => {
      if (m.baselineOnly || !m.longRate) return false;
      const allFit = rowSummaries.every((r) => fitsModel(m, r.avgInputTokens, r.avgOutputTokens));
      if (!allFit) return false;
      const tiers = new Set(rowSummaries.map((r) => rateFor(m, r.avgInputTokens).long));
      return tiers.size > 1;
    });
    if (selectedTiers.size > 1 || candidateSpansTier) {
      throw Error(
        "This file contains requests across different pricing tiers. Import each pricing tier as a separate workload to avoid inaccurate cost estimates."
      );
    }
  }

  // Fix 2: Track sync and batch cache ratios independently and reject mixed distributions
  if (batchRequests > 0 && syncRequests > 0) {
    const syncCacheRatio = syncInputTokens > 0 ? syncCachedTokens / syncInputTokens : 0;
    const batchCacheRatio = batchInputTokens > 0 ? batchCachedTokens / batchInputTokens : 0;
    if (Math.abs(syncCacheRatio - batchCacheRatio) > 1e-9) {
      throw Error(
        "Batched and real-time requests have different cache usage. Import them separately for accurate pricing."
      );
    }
    const avgSyncIn = syncInputTokens / syncRequests;
    const avgBatchIn = batchInputTokens / batchRequests;
    const avgSyncOut = syncOutputTokens / syncRequests;
    const avgBatchOut = batchOutputTokens / batchRequests;
    const inDiff = Math.abs(avgSyncIn - avgBatchIn) / Math.max(1, avgSyncIn, avgBatchIn);
    const outDiff = Math.abs(avgSyncOut - avgBatchOut) / Math.max(1, avgSyncOut, avgBatchOut);
    if (inDiff > 0.05 || outDiff > 0.05) {
      throw Error(
        "Mixed batched and synchronous rows with different token averages require separate CSV imports for exact pricing."
      );
    }
  }

  const avgInputTokens = Math.round(input / total);
  const avgOutputTokens = Math.round(output / total);
  if (
    !avgInputTokens ||
    !avgOutputTokens ||
    avgInputTokens > limits.MAX_INPUT_TOKENS ||
    avgOutputTokens > limits.MAX_OUTPUT_TOKENS ||
    !fitsModel(model, avgInputTokens, avgOutputTokens)
  )
    throw Error("Average token counts are outside supported limits.");

  return {
    volumes: {
      monthlyRequests: total,
      avgInputTokens,
      avgOutputTokens,
      exactInputTokens: input,
      exactOutputTokens: output,
    },
    writes,
    cachePct: claude || keys.includes("input_cached_tokens") ? (100 * hits) / input : null,
    alreadyBatchedPct: hasBatchColumn ? Math.round((10000 * batchRequests) / total) / 100 : null,
    period: detectedMonth,
  };
}
