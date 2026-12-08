// Email templates (Uzbek, the link in both parts, HTML escaped) and the senders (mock never logs a link in production; Resend
// posts the right request; a missing key falls back to the mock).
import { afterEach, describe, expect, it, vi } from "vitest";
import { parentConsent, passwordReset, verifyEmail } from "./templates";

vi.mock("@/lib/env", () => ({ getEnv: () => ({}) }));
const { emailMode, emailSenderFor, MockEmailSender, ResendEmailSender, devOutbox } = await import("./sender");

afterEach(() => vi.restoreAllMocks());

describe("templates", () => {
  it("each message carries its link in the text and the HTML", () => {
    for (const m of [verifyEmail("a@b.uz", "Aziz", "https://x/v?t=1"), parentConsent("p@b.uz", "Lola", 11, "https://x/c?t=2", "https://x/maxfiylik"), passwordReset("a@b.uz", "Aziz", "https://x/r?t=3")]) {
      expect(m.text).toContain(m.link);
      expect(m.html).toContain(m.link);
      expect(m.subject.length).toBeGreaterThan(5);
    }
  });

  it("the consent email says what is stored and what is not, and how to refuse", () => {
    const m = parentConsent("p@b.uz", "Lola", 11, "https://x/c?t=2", "https://x/maxfiylik");
    expect(m.text).toContain("«Lola» (11 yosh)");
    expect(m.text).toMatch(/Ovoz yozuvlari, suratlar, telefon raqami va manzil saqlanmaydi/);
    expect(m.text).toMatch(/Rad etsangiz/);
    expect(m.text).toContain("https://x/maxfiylik");
  });

  it("escapes HTML in names", () => {
    const m = verifyEmail("a@b.uz", "<script>x</script>", "https://x/v?t=1&a=2");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.html).toContain("t=1&amp;a=2");
  });
});

describe("senders", () => {
  it("mock on the dev server: logs the link and keeps it for /dev/mail", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await new MockEmailSender(false).send(verifyEmail("a@b.uz", "A", "https://x/v?t=secret"));
    expect(log.mock.calls[0][0]).toContain("https://x/v?t=secret");
    expect(devOutbox[0].link).toBe("https://x/v?t=secret");
  });

  it("mock in a production build: never claims it sent, never logs the link or the full address", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    devOutbox.length = 0;
    expect(await new MockEmailSender(true).send(verifyEmail("aziz@gmail.com", "A", "https://x/v?t=secret"))).toEqual({ ok: false });
    expect(log.mock.calls[0][0]).not.toContain("secret");
    expect(log.mock.calls[0][0]).not.toContain("aziz@");
    expect(devOutbox).toHaveLength(0);
  });

  it("Resend: one POST with the key, sender and message", async () => {
    const calls: [string, RequestInit][] = [];
    const s = new ResendEmailSender("re_key", "Buddy <no-reply@x.uz>", (async (u: string, init: RequestInit) => (calls.push([u, init]), new Response("{}", { status: 200 }))) as unknown as typeof fetch);
    expect(await s.send(passwordReset("a@b.uz", "A", "https://x/r?t=3"))).toEqual({ ok: true });
    expect(calls[0][0]).toBe("https://api.resend.com/emails");
    expect((calls[0][1].headers as Record<string, string>).authorization).toBe("Bearer re_key");
    expect(JSON.parse(String(calls[0][1].body))).toMatchObject({ from: "Buddy <no-reply@x.uz>", to: ["a@b.uz"] });
  });

  it("email mode: real only with a full provider config; else mock on the dev server, off in production", () => {
    const full = { EMAIL_PROVIDER: "resend", RESEND_API_KEY: "k", EMAIL_FROM: "a@b.uz" };
    expect(emailMode(full, true)).toBe("real");
    expect(emailMode(full, false)).toBe("real");
    expect(emailMode({}, false)).toBe("mock");
    expect(emailMode({}, true)).toBe("off");
    expect(emailMode({ EMAIL_PROVIDER: "resend", EMAIL_FROM: "a@b.uz" }, true)).toBe("off"); // no key
  });

  it("picks the sender from the env; resend without a key falls back to the mock", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(emailSenderFor({}).name).toBe("mock");
    expect(emailSenderFor({ EMAIL_PROVIDER: "resend" }).name).toBe("mock");
    expect(emailSenderFor({ EMAIL_PROVIDER: "resend", RESEND_API_KEY: "k", EMAIL_FROM: "a@b.uz" }).name).toBe("resend");
  });
});
