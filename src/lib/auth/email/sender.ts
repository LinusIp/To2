// EmailSender adapter. No provider is chosen yet (owner's call, see docs/plan/registration/build-report.md), so:
//   - "mock" (default): nothing leaves the Worker. On the dev server the link is printed to the log and kept for /dev/mail;
//     in a production build only "[email:mock] not sent (consent → a•••@gmail.com)" is logged — never the link (it is a secret).
//   - "resend": Resend's REST API with plain fetch (works on Workers). Needs EMAIL_PROVIDER=resend, EMAIL_FROM (a verified
//     sender, e.g. "Buddy <no-reply@your-domain>") and the secret RESEND_API_KEY. Missing pieces → falls back to mock + a warning.
// Another provider = one more small class here; the routes only see `EmailSender`.
import { getEnv } from "@/lib/env";
import { isProductionBuild } from "@/lib/server/devKey";
import { maskEmail } from "../crypto";
import type { EmailMessage } from "./templates";

export interface EmailSender {
  readonly name: string;
  send(msg: EmailMessage): Promise<{ ok: boolean }>;
}

/** Last mock messages on the dev server (for /dev/mail and the browser check). Per isolate, in memory. */
export const devOutbox: EmailMessage[] = [];

export class MockEmailSender implements EmailSender {
  readonly name = "mock";
  constructor(private readonly production = isProductionBuild()) {}
  async send(msg: EmailMessage) {
    if (this.production) {
      // never pretend: the routes refuse first (emailMode "off" → 503), this is only the last line of defence
      console.info(`[email:mock] not sent (${msg.kind} → ${maskEmail(msg.to)}): no email provider configured`);
      return { ok: false };
    }
    devOutbox.unshift(msg);
    devOutbox.length = Math.min(devOutbox.length, 20);
    console.info(`[email:mock] ${msg.kind} → ${msg.to}: ${msg.link}`);
    return { ok: true };
  }
}

export class ResendEmailSender implements EmailSender {
  readonly name = "resend";
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}
  async send(msg: EmailMessage) {
    try {
      const r = await this.fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
      });
      if (!r.ok) console.warn(`[email:resend] ${msg.kind} → ${maskEmail(msg.to)} failed: HTTP ${r.status}`);
      return { ok: r.ok };
    } catch (e) {
      console.warn(`[email:resend] ${msg.kind} → ${maskEmail(msg.to)} failed: ${(e as Error).message}`);
      return { ok: false };
    }
  }
}

export interface EmailEnv {
  EMAIL_PROVIDER?: string;
  EMAIL_FROM?: string;
  RESEND_API_KEY?: string;
}

export type EmailMode = "real" | "mock" | "off";

/** real = a provider is fully configured; mock = dev server (links at /dev/mail); off = production build with no provider. */
export function emailMode(env: EmailEnv, production = isProductionBuild()): EmailMode {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY && env.EMAIL_FROM) return "real";
  return production ? "off" : "mock";
}

export function emailSenderFor(env: EmailEnv): EmailSender {
  if (env.EMAIL_PROVIDER === "resend") {
    if (env.RESEND_API_KEY && env.EMAIL_FROM) return new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM);
    console.warn("[email] EMAIL_PROVIDER=resend but RESEND_API_KEY or EMAIL_FROM is missing: using the mock sender");
  }
  return new MockEmailSender();
}

let override: EmailSender | null = null;
/** tests: replace the sender */
export function setEmailSender(s: EmailSender | null) {
  override = s;
}

export function emailSender(): EmailSender {
  return override ?? emailSenderFor(getEnv() as unknown as EmailEnv);
}
