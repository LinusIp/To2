import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "./canonical";

describe("canonicalRedirect", () => {
  it("www.buddyapp.uz → https://buddyapp.uz, same path and query", () => {
    expect(canonicalRedirect("https://www.buddyapp.uz/")).toBe("https://buddyapp.uz/");
    expect(canonicalRedirect("https://www.buddyapp.uz/lesson/frac-add?x=1&y=2")).toBe("https://buddyapp.uz/lesson/frac-add?x=1&y=2");
    expect(canonicalRedirect("http://WWW.buddyapp.uz/api/auth/config")).toBe("https://buddyapp.uz/api/auth/config");
  });
  it("http://buddyapp.uz → https (the Google redirect URI must be https)", () => {
    expect(canonicalRedirect("http://buddyapp.uz/onboarding?s=signin")).toBe("https://buddyapp.uz/onboarding?s=signin");
  });
  it("leaves every other host alone", () => {
    for (const u of ["https://buddyapp.uz/", "https://to2.locallabs-io.workers.dev/home", "http://localhost:5173/onboarding"]) expect(canonicalRedirect(u)).toBeNull();
  });
});
