"use client";
// Form pieces for the account screens: labelled email / password / text fields (56 px, the onboarding input look), the
// password show/hide toggle, an error line read out by screen readers, and the "Google bilan davom etish" button.
import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { ax } from "@/i18n/uz-auth";

export function Field({ label, hint, children, id }: { label: string; hint?: ReactNode; children: ReactNode; id: string }) {
  return (
    <div className="mt-4 block">
      <label htmlFor={id} className="mb-2 block text-[14px] font-black text-ink-2">
        {label}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="m-0 mt-1.5 text-[13px] font-bold text-mut">{hint}</p>}
    </div>
  );
}

export function TextField({ label, value, onChange, type = "text", autoComplete, placeholder, hint, testId, maxLength = 254, autoFocus }: { label: string; value: string; onChange: (v: string) => void; type?: "text" | "email"; autoComplete?: string; placeholder?: string; hint?: ReactNode; testId?: string; maxLength?: number; autoFocus?: boolean }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} id={id}>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="v4s-input" type={type} inputMode={type === "email" ? "email" : undefined} value={value} maxLength={maxLength} autoComplete={autoComplete} autoCapitalize={type === "email" ? "none" : undefined} spellCheck={false} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} data-testid={testId} autoFocus={autoFocus} />
    </Field>
  );
}

export function PasswordField({ label = ax.create.password, value, onChange, autoComplete, testId, hint }: { label?: string; value: string; onChange: (v: string) => void; autoComplete: "new-password" | "current-password"; testId?: string; hint?: ReactNode }) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <Field label={label} hint={hint} id={id}>
      <div className="relative">
        <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="v4s-input pr-[64px]!" type={show ? "text" : "password"} value={value} maxLength={128} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} data-testid={testId} />
        <button type="button" className="ui-ring absolute top-1/2 right-2 grid min-h-tap min-w-tap -translate-y-1/2 place-items-center rounded-tile px-2 text-[13px] font-black text-brand" aria-pressed={show} aria-label={show ? ax.create.hidePassword : ax.create.showPassword} onClick={() => setShow((s) => !s)}>
          {show ? <span className="relative inline-grid place-items-center"><Icon name="eye" size={22} /><span className="absolute h-[3px] w-[26px] rotate-45 rounded bg-current" /></span> : <Icon name="eye" size={22} />}
        </button>
      </div>
    </Field>
  );
}

export function ErrorLine({ text }: { text: string | null }) {
  return (
    <p role="alert" aria-live="polite" className={`m-0 mt-3 min-h-[20px] text-[14px] leading-snug font-extrabold text-wrong-ink ${text ? "" : "sr-only"}`} data-testid="auth-error">
      {text ?? ""}
    </p>
  );
}

/** Google's "G" mark (its brand guidelines ask for the multicolour mark on a white button). */
export function GoogleMark() {
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="v2-ghost ui-ring ui-hover inline-flex w-full items-center justify-center gap-3 px-5" onClick={onClick} disabled={disabled} data-testid="auth-google">
      <GoogleMark />
      <span>{ax.create.google}</span>
    </button>
  );
}

export function OrLine() {
  return (
    <div className="my-5 flex items-center gap-3 text-[13px] font-black text-mut" aria-hidden>
      <span className="h-0.5 flex-1 rounded bg-edge" />
      {ax.create.or}
      <span className="h-0.5 flex-1 rounded bg-edge" />
    </div>
  );
}
