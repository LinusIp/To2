"use client";
// Client side of accounts: calls to /api/auth/*, the per-device install id, the Android-app check, and when to show the
// "Yutuqlaringni saqlaymizmi?" card. No secrets here: the session is an HttpOnly cookie the page never sees.
import type { MergeSummary } from "@/lib/auth/merge";
import { ax } from "@/i18n/uz-auth";
import { inAppBrowserNow } from "./inAppBrowser";

const INSTALL_KEY = "to2-install";

/** A random id per device (localStorage), sent on auth calls and stored on the session row only. */
export function installId(): string | null {
  try {
    let v = localStorage.getItem(INSTALL_KEY);
    if (!v) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      v = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      localStorage.setItem(INSTALL_KEY, v);
    }
    return v;
  } catch {
    return null;
  }
}

/** Inside the Capacitor Android shell? Google blocks its sign-in in embedded WebViews, so the app offers no Google sign-in
 *  (and, while email is off, no accounts at all: the app keeps the guest path). */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}

export type AuthResult<T> = ({ ok: true } & T) | { ok: false; error: string; code?: string; status: number };

export async function authCall<T = Record<string, never>>(path: string, body: unknown, method = "POST"): Promise<AuthResult<T>> {
  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    const inst = installId();
    if (inst) headers["x-install-id"] = inst;
    const r = await fetch(path, { method, headers, body: JSON.stringify(body ?? {}), cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok) return { ok: false, error: String(j.error ?? ""), code: j.code as string | undefined, status: r.status };
    return { ok: true, ...(j as T) };
  } catch {
    return { ok: false, error: "", status: 0 };
  }
}

export type GoogleMode = "real" | "mock" | "off";
export type EmailMode = "real" | "mock" | "off";
export interface AuthConfig {
  google: GoogleMode;
  email: EmailMode;
}

let configP: Promise<AuthConfig> | null = null;
/** /api/auth/config, once per page load. Google-only for now: email is "off" (src/config/auth.ts EMAIL_ACCOUNTS). */
export function authConfig(): Promise<AuthConfig> {
  configP ??= fetch("/api/auth/config", { cache: "no-store" })
    .then((r) => r.json() as Promise<Partial<AuthConfig>>)
    .then((j) => ({ google: j.google ?? "off", email: j.email ?? "off" }))
    .catch(() => {
      configP = null; // a network blip: ask again next time
      return { google: "off", email: "off" } as AuthConfig;
    });
  return configP;
}

/** The pure rule behind accountsOn: Google on the web (real, or mock on the dev server), or email once it is back. */
export const accountsOnFor = (c: AuthConfig, native: boolean) => (!native && c.google !== "off") || c.email !== "off";

/**
 * Can a learner create or open an account here at all? Google-only for now: yes on the web where Google is real (only on
 * buddyapp.uz, with the client id set) or mocked (dev server); no in the Android app (Google blocks WebViews) and nowhere
 * while Google is not configured. Email + password counts again once EMAIL_ACCOUNTS is on.
 */
export async function accountsOn(): Promise<boolean> {
  return accountsOnFor(await authConfig(), isNativeApp());
}

export async function googleModeNow(): Promise<GoogleMode> {
  if (isNativeApp()) return "off";
  return (await authConfig()).google;
}

/** Email + password screens (sign-up form, log-in form, «Parolni unutdim»)? Off until an email provider is set. */
export async function emailOn(): Promise<boolean> {
  return (await authConfig()).email !== "off";
}

/**
 * Start "Google bilan davom etish": the server keeps the state (and `next`, where to land afterwards); we only navigate to
 * the URL it returns. age / displayName / parentEmail are only read while the consent email is on.
 */
export async function startGoogle(body: { intent: "signup" | "login"; next?: string; age?: number; displayName?: string; parentEmail?: string | null }): Promise<AuthResult<{ url: string }>> {
  // Instagram & co.: Google would show its own error page, so say it here (the sign-in screen shows <OpenInBrowser>)
  if (inAppBrowserNow()) return { ok: false, error: ax.google.inApp.short, code: "in-app", status: 0 };
  const r = await authCall<{ url: string }>("/api/auth/google/start", body);
  if (r.ok) window.location.assign(r.url);
  return r;
}

export type LoginResult = AuthResult<{ name: string; merged: MergeSummary | null }>;

// ── the soft "save your progress" card ───────────────────────────────────────────────────────────────────────────
const ASK_KEY = "to2-save-ask";
const ASK_MAX = 3;
const ASK_SNOOZE_MS = 3 * 86_400_000;

interface AskState {
  n: number;
  until: number;
}

function readAsk(): AskState {
  try {
    const j = JSON.parse(localStorage.getItem(ASK_KEY) ?? "null") as AskState | null;
    return j && typeof j.n === "number" ? j : { n: 0, until: 0 };
  } catch {
    return { n: 0, until: 0 };
  }
}

/** Show the card? Only for a guest who has finished a lesson, at most 3 times, not within 3 days of "Keyinroq". */
export function shouldAskToSave(isGuest: boolean, now = Date.now()): boolean {
  if (!isGuest) return false;
  const s = readAsk();
  return s.n < ASK_MAX && now >= s.until;
}

/** The card was shown (counts towards the 3 asks). */
export function markSaveAskShown() {
  const s = readAsk();
  writeAsk({ n: s.n + 1, until: s.until });
}

/** "Keyinroq" (or "Profil yarat", in case it is abandoned): not again for 3 days. */
export function snoozeSaveAsk(now = Date.now()) {
  writeAsk({ ...readAsk(), until: now + ASK_SNOOZE_MS });
}

function writeAsk(s: AskState) {
  try {
    localStorage.setItem(ASK_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
