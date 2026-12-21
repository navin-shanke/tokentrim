import { z } from "zod";
import { MODELS, WORKLOAD_LIMITS as limits, fitsModel } from "./pricing";
import { meetsQuality, quote, roundMoney } from "./cost-engine";

const count = (max: number) => z.coerce.number().int().min(1).max(max);
const inputs = z.object({
  task: z.enum(["classification", "code", "chat", "agentic", "rag", "summarisation"]),
  quality: z.enum(["cheapest", "good_enough", "frontier"]),
  users: count(limits.MAX_REQUESTS),
  calls: count(limits.MAX_REQUESTS),
  input: count(limits.MAX_INPUT_TOKENS),
  output: count(limits.MAX_OUTPUT_TOKENS),
  budget: z.union([z.literal(""), z.coerce.number().nonnegative().max(1e12)]),
});

export function findModels(values: unknown) {
  const parsed = inputs.safeParse(values);
  if (!parsed.success) return { error: "Enter positive whole counts and a nonnegative budget." } as const;
  const { task, quality, users, calls, input, output, budget } = parsed.data;
  const monthlyRequests = users * calls;
  if (monthlyRequests > limits.MAX_REQUESTS)
    return { error: "Reduce usage to at most 100 million monthly calls." } as const;

  const ranked = MODELS.filter(m => !m.baselineOnly &&
    fitsModel(m, input, output) && meetsQuality(m, task, quality))
    .map(model => {
      const raw = quote(model, {
        id: model.id, label: task, modelId: model.id, monthlyRequests,
        avgInputTokens: input, avgOutputTokens: output, taskType: task, quality,
        repeatedPrefixPct: 0, batchEligiblePct: 0,
      }, 0, 0);
      return { model, raw, monthly: roundMoney(raw), perUser: raw / users };
    })
    .sort((a,b) => a.raw - b.raw || a.model.id.localeCompare(b.model.id));
  const matches = ranked.filter(item => budget === "" || item.raw <= budget);
  return { monthlyRequests, options: matches.slice(0,3), cheapest: ranked[0]?.monthly };
}
