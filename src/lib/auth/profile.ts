// Checks shared by both sign-up routes (email + password, Google): age, name, parent email.
import { ax } from "@/i18n/uz-auth";
import { normalizeEmail } from "./crypto";
import { needsConsent, validAge } from "./consent";
import { fail } from "./http";

/** Shared checks for both sign-up routes: age, name, parent email. */
export function checkProfile(b: { age?: unknown; displayName?: unknown; parentEmail?: unknown }, childEmail: string | null) {
  if (!validAge(b.age)) return { error: fail("age", ax.errors.age) };
  const name = typeof b.displayName === "string" ? b.displayName.trim().replace(/\s+/g, " ") : "";
  if (name.length < 1 || name.length > 40) return { error: fail("name", ax.errors.name) };
  let parentEmail: string | null = null;
  if (needsConsent(b.age)) {
    if (!b.parentEmail) return { error: fail("parent-email-needed", ax.errors.parentNeeded) };
    parentEmail = normalizeEmail(b.parentEmail);
    if (!parentEmail) return { error: fail("parent-email", ax.errors.parentEmail) };
    if (childEmail && parentEmail === childEmail) return { error: fail("parent-email-same", ax.errors.parentSame) };
  }
  return { age: b.age, name, parentEmail };
}

