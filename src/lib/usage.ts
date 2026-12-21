// Read a single provider's usage object locally. The parent receives only numeric fields.
// Different providers disagree about whether cache reads and reasoning are included.
import { z } from "zod";
import { WORKLOAD_LIMITS, type ProviderId } from "./pricing";

const count = z.number().int().nonnegative().max(100_000_000);
const openAI = z.object({
  input_tokens: count,
  output_tokens: count,
  total_tokens: count.optional(),
  input_tokens_details: z.object({cached_tokens:count.optional(),cache_write_tokens:count.optional()}).nullish(),
  output_tokens_details:z.object({reasoning_tokens:count.optional()}).nullish()
});
const chat = z.object({
  prompt_tokens:count,
  completion_tokens:count,
  total_tokens: count.optional(),
  prompt_tokens_details:z.object({cached_tokens:count.optional()}).nullish(),
  completion_tokens_details:z.object({reasoning_tokens:count.optional()}).nullish()
});
const anthropic = z.object({
  input_tokens:count,output_tokens:count,
  cache_creation_input_tokens:count.optional(),cache_read_input_tokens:count.optional(),
  cache_creation:z.object({ephemeral_5m_input_tokens:count.optional(),ephemeral_1h_input_tokens:count.optional()}).nullish()
});
const google = z.object({
  promptTokenCount:count, candidatesTokenCount:count, thoughtsTokenCount:count.default(0),
  cachedContentTokenCount:count.optional(),totalTokenCount:count.optional(),
  toolUsePromptTokenCount:count.default(0)
});
export type UsageSample = {input:number;output:number;read?:number;writes?:number};
export function usageFor(provider:ProviderId, text:string):UsageSample {
  if(text.length>8192)throw Error("Paste only the usage section of one text response.");
  const value = JSON.parse(text);
  const obj = z.record(z.string(), z.unknown()).parse(value);
  if (["messages","content","choices","output","usage","usageMetadata","prompt"].some(k=>k in obj))
    throw Error("Paste only the usage fields, without the request or response body.");
  let input:number,output:number,read:number|undefined,writes:number|undefined;
  if(provider==="anthropic"){
    if("input_tokens_details" in obj)throw Error("Check provider. These look like OpenAI counters.");
    const a=anthropic.parse(obj);
    read=a.cache_read_input_tokens;
    const parts=a.cache_creation;
    const ttl=parts ? (parts.ephemeral_5m_input_tokens??0)+(parts.ephemeral_1h_input_tokens??0) : undefined;
    if(ttl!==undefined && a.cache_creation_input_tokens!==undefined && ttl!==a.cache_creation_input_tokens)
      throw Error("The cache write breakdown disagrees with its total.");
    writes=a.cache_creation_input_tokens??ttl;
    input=a.input_tokens+(read??0)+(writes??0);
    output=a.output_tokens;
  } else if(provider==="google"){
    const a=google.parse(obj);
    if(a.toolUsePromptTokenCount)throw Error("Tool-use counters require a separate invoice check.");
    input=a.promptTokenCount;output=a.candidatesTokenCount+a.thoughtsTokenCount;
    read=a.cachedContentTokenCount;
    if(a.totalTokenCount!==undefined && a.totalTokenCount!==input+output)throw Error("Check the Gemini token total. Mixed usage requires manual entry.");
  } else if(provider==="openai"){
    if("cache_read_input_tokens" in obj || "cache_creation_input_tokens" in obj || "cache_creation" in obj)
      throw Error("Check provider. These look like Claude counters.");
    if("prompt_tokens" in obj && "input_tokens" in obj)throw Error("Choose one response format.");
    const a="prompt_tokens" in obj?chat.parse(obj):openAI.parse(obj);
    const isChat="prompt_tokens" in a;
    input=isChat?a.prompt_tokens:a.input_tokens;
    output=isChat?a.completion_tokens:a.output_tokens;
    if (a.total_tokens !== undefined && a.total_tokens !== input + output) {
      throw Error("OpenAI total_tokens disagrees with input + output tokens.");
    }
    read=isChat?a.prompt_tokens_details?.cached_tokens:a.input_tokens_details?.cached_tokens;
    writes=isChat?undefined:a.input_tokens_details?.cache_write_tokens;
    const reasoning=isChat?a.completion_tokens_details?.reasoning_tokens:a.output_tokens_details?.reasoning_tokens;
    if((reasoning??0)>output)throw Error("Reasoning tokens exceed output tokens.");
  }else throw Error("This provider requires manual entry.");
  if((read??0)+(writes??0)>input || !input || !output || input>WORKLOAD_LIMITS.MAX_INPUT_TOKENS || output>WORKLOAD_LIMITS.MAX_OUTPUT_TOKENS)
    throw Error("Check the reported token counts and cached portion.");
  return {input,output,read,writes};
}
