// Buttons (design v4: 52 px, r16, UPPERCASE 16/900 .06em, a 4 px bottom edge that the button sinks into on press).
//     <MainButton>   the ONE main button per screen (.v2-main). tone: "green" (continue / check — the default),
//                    "blue" (brand: a sheet's "Davom etish", "Yuborish"), "amber" (after a wrong answer: "Tushundim"),
//                    "red" only for Qizil avtobus. Disabled = grey (line fill, faint text). `href` renders a next/link.
//     <GhostButton>  tone "secondary" (white, edge border + edge — "Menda hisob bor") or "text" (no box, brand text —
//                    "Eslatmani sozlash"). Content width unless `block`.
//   v1 — <Button variant> / <LinkButton variant> (globals.css .btn*), restyled to v4, kept for screens not rebuilt yet.
// All of them: ≥ 44 px targets, a visible focus ring (.ui-ring), press-in on :active, no motion under
// prefers-reduced-motion / calm mode (globals.css). `data-force="hover|pressed|focus"` shows a state without the pointer
// (only for the /dev/ui gallery).
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "green" | "white" | "soft" | "danger" | "default";

const cls = (variant: ButtonVariant, block?: boolean, extra?: string) =>
  ["btn", variant !== "default" && `btn-${variant}`, block && "w-full", extra].filter(Boolean).join(" ");

export function Button({ variant = "default", block, className, type = "button", ...rest }: ComponentProps<"button"> & { variant?: ButtonVariant; block?: boolean }) {
  return <button type={type} className={cls(variant, block, className)} {...rest} />;
}

export function LinkButton({ variant = "default", block, className, ...rest }: ComponentProps<typeof Link> & { variant?: ButtonVariant; block?: boolean }) {
  return <Link className={cls(variant, block, className)} {...rest} />;
}

/* ───────────── v4 ───────────── */

type V2Props = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  /** leading icon (an icon from ./icons; it is aria-hidden) */
  icon?: ReactNode;
  /** render a link (next/link, client navigation) instead of a button; ignored while `disabled` */
  href?: string;
};

function V2Button({ base, href, icon, children, className = "", type = "button", disabled, ...rest }: V2Props & { base: string }) {
  const c = `${base} ui-ring ui-hover no-underline ${className}`.trim();
  const inner = (
    <>
      {icon}
      <span>{children}</span>
    </>
  );
  if (href && !disabled) {
    const { onClick, id, title, style, ...aria } = rest;
    const pass = Object.fromEntries(Object.entries(aria).filter(([k]) => k.startsWith("aria-") || k.startsWith("data-")));
    return (
      <Link href={href} className={c} onClick={onClick as ComponentProps<typeof Link>["onClick"]} id={id} title={title} style={style} {...pass}>
        {inner}
      </Link>
    );
  }
  return (
    <button type={type} className={c} disabled={disabled} {...rest}>
      {inner}
    </button>
  );
}

export type MainTone = "green" | "blue" | "amber" | "red";

/** The ONE main button of a screen. Full width unless `block={false}`. */
export function MainButton({ tone = "green", block = true, className = "", ...rest }: V2Props & { tone?: MainTone; block?: boolean }) {
  return <V2Button base={`v2-main ${tone === "green" ? "" : tone} ${block ? "" : "w-auto! px-7"}`} className={className} {...rest} />;
}

export type GhostTone = "secondary" | "text";

/** The quiet button next to it: "secondary" (white, edge border + 4 px edge) or "text" (no box, brand text). */
export function GhostButton({ block = false, tone = "secondary", className = "", ...rest }: V2Props & { block?: boolean; tone?: GhostTone }) {
  return <V2Button base={`v2-ghost ${tone === "text" ? "text" : ""} inline-flex items-center justify-center gap-2 px-5 ${block ? "w-full" : ""}`} className={className} {...rest} />;
}
