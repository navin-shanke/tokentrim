import {fitsModel,WORKLOAD_LIMITS as limits,type ModelSpec} from "./pricing";

export const importLimit=512*1024;
export type JobVolumes={monthlyRequests:number;avgInputTokens:number;avgOutputTokens:number};
// Only flat, single-period text usage exports. Unknown or mixed schemas require review.
function fields(line:string) {
  const values:string[]=[];
  let val="",quoted=false,end=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(quoted){
      if(ch!=='"') val+=ch;
      else if(line[i+1]==='"'){val+='"';i++;}
      else{quoted=false;end=true;}
    }else if(ch===','){values.push(val.trim());val="";end=false;}
    else if(ch==='"'&&!val&&!end)quoted=true;
    else if(ch==='"'||(end&&ch.trim()))throw Error("Invalid CSV quoting.");
    else val+=ch;
  }
  if(quoted)throw Error("Use a flat CSV without multiline fields.");
  return [...values,val.trim()];
}
export function readUsageCsv(text:string, model:ModelSpec) {
  if(text.length>importLimit)throw Error("The CSV limit is 512 KiB.");
  const rows=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  if(rows.length<2||rows.length>5001)throw Error("Provide one header and 1–5,000 usage rows.");
  const keys=fields(rows.shift()!).map(x=>x.toLowerCase().replaceAll(" ","_"));
  if(keys.some(x=>!x)||new Set(keys).size!==keys.length)throw Error("Missing or repeated header.");
  const claude=model.provider==="anthropic";
  if(!claude&&model.provider!=="openai")throw Error("Choose OpenAI or Anthropic for CSV import.");
  const required=claude?["model","uncached_input_tokens","cache_read_input_tokens","cache_creation_input_tokens","output_tokens"]:
    ["model","input_tokens","output_tokens"];
  const counts=keys.filter(x=>["num_model_requests","requests","request_count"].includes(x));
  const allowed=[...required,...counts,"start_time","end_time","date","organization_id","project_id","api_key_id","workspace_id","user_id","service_tier","batch","start_time_iso","end_time_iso","start_time_iso8601","end_time_iso8601",...(claude?[]:["input_cached_tokens"])];
  if(counts.length!==1||required.some(k=>!keys.includes(k))||keys.some(k=>!allowed.includes(k)))
    throw Error("Use the listed text columns, a model ID and one request count column. Remove unsupported fields.");
  let total=0,input=0,output=0,hits=0,writes=0;
  const seen=new Set<string>();
  for(const row of rows){
    const data=fields(row);
    if(data.length!==keys.length)throw Error("Column counts differ. Check the file.");
    const m=Object.fromEntries(keys.map((k,i)=>[k,data[i]]));
    if(m.model!==model.id)throw Error("The file must match the selected model ID exactly. Split mixed exports first.");
    const id=JSON.stringify(data);
    if(seen.has(id))throw Error("Repeated row. Verify dates and totals before importing.");
    seen.add(id);
    const n=(k:string)=>{
      if(!/^\d+$/.test(m[k])||!Number.isSafeInteger(Number(m[k])))throw Error("Usage totals must be nonnegative whole numbers.");
      return Number(m[k]);
    };
    const count=n(counts[0]);
    const read=claude?n("cache_read_input_tokens"):keys.includes("input_cached_tokens")?n("input_cached_tokens"):0;
    const create=claude?n("cache_creation_input_tokens"):0;
    const tin=claude?n("uncached_input_tokens")+read+create:n("input_tokens"),tout=n("output_tokens");
    if(!count||read>tin||!Number.isSafeInteger(tin)||!fitsModel(model,tin/count,tout/count))
      throw Error("Check request counts, existing cache hits and per-request limits.");
    input+=tin;output+=tout;total+=count;hits+=read;writes+=create;
    if(total>limits.MAX_REQUESTS||!Number.isSafeInteger(input)||!Number.isSafeInteger(output))throw Error("Totals exceed supported limits.");
  }
  const avgInputTokens=Math.round(input/total),avgOutputTokens=Math.round(output/total);
  if(!avgInputTokens||!avgOutputTokens||avgInputTokens>limits.MAX_INPUT_TOKENS||avgOutputTokens>limits.MAX_OUTPUT_TOKENS||!fitsModel(model,avgInputTokens,avgOutputTokens))
    throw Error("Average token counts are outside supported limits.");
  return {volumes:{monthlyRequests:total,avgInputTokens,avgOutputTokens},writes,
    cachePct:claude||keys.includes("input_cached_tokens")?100*hits/input:null};
}
