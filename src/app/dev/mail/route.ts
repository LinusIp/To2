// GET /dev/mail → the last account emails the MOCK sender "sent" on this dev server (newest first), so sign-up, consent and
// reset links can be clicked locally without an email provider. 404 in a production build (never shows anything there).
import { isProductionBuild } from "@/lib/server/devKey";
import { devOutbox } from "@/lib/auth/email/sender";

export async function GET() {
  if (isProductionBuild()) return new Response("Not found", { status: 404 });
  return Response.json({ mail: devOutbox.map((m) => ({ kind: m.kind, to: m.to, subject: m.subject, link: m.link })) }, { headers: { "cache-control": "no-store" } });
}
