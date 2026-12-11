// Account switches (owner decisions 10–11 Dec 2026, docs/plan/registration/google-only-report.md).
// Accounts are Google-only for now: there is no email provider yet, so email + password sign-up / log-in, password reset,
// email verification and the under-16 parent-consent email are switched off. Their code stays; flip these when an email
// provider is set (EMAIL_PROVIDER / RESEND_API_KEY / EMAIL_FROM, see docs/plan/registration/build-report.md).

/** Email + password accounts (sign-up, log-in, «Parolni unutdim», verify). false → /api/auth/config says email "off". */
export const EMAIL_ACCOUNTS = false;

/**
 * The under-16 parent-consent email. false → a Google sign-up asks no age and no parent email; the account is created with
 * consent "not_asked" (and no birth year), so consent can be required later, once email works.
 */
export const CONSENT_EMAIL = false;

/**
 * Production hosts where "Google bilan davom etish" is offered: the address registered with Google (its redirect URI is
 * https://buddyapp.uz/api/auth/google/callback). www.buddyapp.uz is redirected here (src/proxy.ts). On any other host
 * (to2.locallabs-io.workers.dev, which the Android app loads) Google is "off", so a sign-in never starts on one address
 * and comes back to another. The dev server is not limited (mock).
 */
export const GOOGLE_HOSTS: readonly string[] = ["buddyapp.uz"];

/** The one address: www.buddyapp.uz → buddyapp.uz (301, same path and query). */
export const CANONICAL_REDIRECTS: Readonly<Record<string, string>> = { "www.buddyapp.uz": "buddyapp.uz" };
