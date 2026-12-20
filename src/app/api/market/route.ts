import { type Market, readMarket } from "../../../lib/market";
import snapshot from "../../../lib/market-snapshot.json";

// One fixed public API. No inbound data or account identifiers are forwarded.
const URL_MODELS = "https://openrouter.ai/api/v1/models";
let last: Market | null = null;
let retryAt = 0;
let flight: Promise<Market> | null = null;
const hour = 3600_000;
async function load():Promise<Market> {
  try {
    const response=await fetch(URL_MODELS,{signal:AbortSignal.timeout(5500),cache:"no-store",redirect:"error"});
    if(!response.ok || Number(response.headers.get("content-length"))>6_000_000) throw Error();
    const models=readMarket(await response.json(),Date.now());
    if(models.length<25) throw Error();
    last={source:"feed",asOf:new Date().toISOString(),models};
    retryAt=Date.now()+hour;
  } catch {
    last=last && last.source!=="snapshot" && Date.now()-Date.parse(last.asOf)<24*hour
      ? {...last,source:"stale"} : {source:"snapshot",asOf:snapshot.asOf,models:snapshot.models as Market["models"]};
    retryAt=Date.now()+5*60_000;
  }
  return last;
}
export async function GET() {
  const data=last && Date.now()<retryAt ? last :
    await (flight ??=load().finally(()=>{flight=null;}));
  return Response.json(data, {headers:{"Cache-Control":"public, max-age=60, s-maxage=300"}});
}
