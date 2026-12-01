// POST /api/parent/lock → close the parent panel (drop the parent cookie).
import { closeParentSession } from "@/lib/progress/parentSession";
import { json } from "@/lib/server/session";

export async function POST(req: Request) {
  return json({ ok: true }, { cookie: await closeParentSession(req) });
}
