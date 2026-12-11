// Client side of a conversation turn the script did not expect: POST /api/converse → the server runs converseTurn
// with the live AI (src/app/api/converse/route.ts). Any failure throws: the runner then takes the scripted path.
import type { ConverseRequest } from "./runner";
import type { TurnResult } from "./converse";

export async function converseVia(req: ConverseRequest, fetchImpl: typeof fetch = fetch): Promise<TurnResult> {
  const res = await fetchImpl("/api/converse", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(req),
    signal: AbortSignal.timeout(9_000),
  });
  if (!res.ok) throw new Error(`converse ${res.status}`);
  const r = (await res.json()) as Partial<TurnResult>;
  if (!r || !r.state || !Array.isArray(r.say) || typeof r.done !== "boolean") throw new Error("converse: bad reply");
  return r as TurnResult;
}
