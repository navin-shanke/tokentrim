import { z } from "zod";
import { MODELS, type QualityTier, type TaskType } from "./pricing";

export type Listing = {
  id: string;
  ctx: number;
  output: number;
  inputPrice: number;
  outputPrice: number;
  created: number;
  expires?: string;
  tiers: [number,number,number][];
};
export type Market = {
  source: "feed" | "snapshot" | "stale";
  asOf: string;
  models: Listing[];
};
const price = z.union([z.number(),z.string().regex(/^\d+(?:\.\d+)?(?:[eE]-?\d+)?$/)])
  .transform(Number).pipe(z.number().positive().max(0.01));
const tokens = z.number().int().positive().max(100_000_000);
const tier = z.object({min_prompt_tokens:tokens,prompt:price,completion:price});
const schema = z.object({
  id:z.string().max(120).regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/),
  architecture:z.object({input_modalities:z.array(z.string()),output_modalities:z.array(z.string())}),
  context_length:tokens,
  top_provider:z.object({max_completion_tokens:tokens,context_length:tokens.nullish()}),
  created:z.number().int().positive().max(4_102_444_800),
  expiration_date:z.string().regex(/^\d{4}-\d\d-\d\d$/).nullish(),
  pricing:z.object({
    prompt:price,completion:price,request:z.union([z.literal(0),z.literal("0")]).optional(),
    overrides:z.array(tier).max(10).optional(),
  })
});
const perM = (v:number) => Math.round(v * 1e12) / 1e6;

export function readMarket(payload: unknown, now:number): Listing[] {
  const items = (payload as {data?:unknown})?.data;
  if (!Array.isArray(items) || items.length>5000) throw Error("Invalid provider response");
  const byId = new Map<string,Listing>();
  const today=new Date(now).toISOString().slice(0,10);
  for (const raw of items) {
    const result = schema.safeParse(raw);
    if (!result.success) continue;
    const item = result.data;
    if (byId.has(item.id) || item.created > now/1000+86400 ||
        (item.expiration_date && item.expiration_date<=today) ||
        !item.architecture.input_modalities.includes("text") ||
        !item.architecture.output_modalities.includes("text") ||
        /(?:^|[-/])(auto|free|router|switchyard|embedding|moderation|image|audio|search|realtime|tts)(?:[-/]|$)/i.test(item.id)) continue;
    const r=item.pricing;
    if (!perM(r.prompt) || !perM(r.completion)) continue;
    byId.set(item.id,{
      id:item.id,ctx:Math.min(item.context_length,item.top_provider.context_length ?? item.context_length),
      output:item.top_provider.max_completion_tokens, created:item.created, expires:item.expiration_date ?? undefined,
      inputPrice:perM(r.prompt),outputPrice:perM(r.completion),
      tiers:(r.overrides ?? []).sort((a,b)=>b.min_prompt_tokens-a.min_prompt_tokens)
        .map(t=>[t.min_prompt_tokens,perM(t.prompt),perM(t.completion)]),
    });
  }
  return Array.from(byId.values());
}
const reviewed = new Map(MODELS.filter(m=>m.slug && !m.baselineOnly).map(m=>[m.slug,m]));
const level={cheapest:1,good_enough:2,frontier:3};
type Usage={avgInputTokens:number;avgOutputTokens:number;monthlyRequests:number;taskType:TaskType;quality:QualityTier};
export function rankMarket(models:Listing[], usage:Usage, today:string) {
  const {avgInputTokens:i,avgOutputTokens:o,monthlyRequests:n}=usage;
  return models.filter(m=>i+o<=m.ctx && o<=m.output && (!m.expires||m.expires>today))
    .map(m=>{
      const tier=m.tiers.find(t=>i>t[0]);
      const input=tier?.[1]??m.inputPrice, output=tier?.[2]??m.outputPrice;
      const grade=reviewed.get(m.id)?.taskSupport[usage.taskType];
      return {...m,input,output,monthly:(i*input+o*output)*n/1e6,
        grade,qualified:Boolean(grade && level[grade]>=level[usage.quality])};
    }).sort((a,b)=>a.monthly-b.monthly||a.id.localeCompare(b.id));
}
