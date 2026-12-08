// Server-only access to Cloudflare bindings + vars.
import { env as cfEnv } from "cloudflare:workers";

export interface AppEnv {
  DB: D1Database;
  KV: KVNamespace;
  AUDIO?: R2Bucket;
  MOCK_AI?: string;
  DEFAULT_LOCALE?: string;
  VOICELAB_API_KEY?: string;
  VOICELAB_BASE_URL?: string;
  VOICELAB_LLM_MODEL?: string;
  VOICELAB_LANG?: string;
  VOICE_IDS?: string;
  /** secret: opens /dev/reports in production (`pnpm wrangler secret put DEV_REPORTS_KEY`); unset = 404 there */
  DEV_REPORTS_KEY?: string;
  // accounts (docs/plan/registration/build-report.md has the owner's setup steps)
  /** var: the OAuth client id from Google Cloud Console; unset = no Google button in production (a local mock on the dev server) */
  GOOGLE_CLIENT_ID?: string;
  /** secret: `pnpm wrangler secret put GOOGLE_CLIENT_SECRET` */
  GOOGLE_CLIENT_SECRET?: string;
  /** var: "resend" to really send email; anything else = the mock sender (nothing is sent) */
  EMAIL_PROVIDER?: string;
  /** var: the verified sender, e.g. "Buddy <no-reply@example.uz>" */
  EMAIL_FROM?: string;
  /** secret: `pnpm wrangler secret put RESEND_API_KEY` */
  RESEND_API_KEY?: string;
}

export function getEnv(): AppEnv {
  return cfEnv as unknown as AppEnv;
}

/** Mock mode: explicit MOCK_AI=1, or no API key configured. */
export function isMock(e: AppEnv = getEnv()): boolean {
  return e.MOCK_AI === "1" || !e.VOICELAB_API_KEY;
}
