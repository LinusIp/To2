// Buttons.
//   v2 (docs/mockups/v2) — use these in new / restyled screens:
//     <MainButton>   the ONE green main button per screen (.v2-main): 60 px, chunky 5 px edge that presses in.
//                    tone="red" only for Qizil avtobus (mockup 9). `href` renders a next/link.
//     <GhostButton>  the quiet white button next to it (.v2-ghost), ≥ 56 px.
//   v1 — <Button variant> / <LinkButton variant> (globals.css .btn*), kept for screens not restyled yet.
// All of them: ≥ 44 px targets, a visible focus ring (.ui-ring), press-in on :active, no motion under
// prefers-reduced-motion / calm mode (globals.css kills transitions there). `data-force="hover|pressed|focus"` shows a
// state without the pointer (only for the /dev/ui gallery).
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

/* ───────────── v2 ───────────── */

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

/** The ONE green main button of a screen. Full width unless `block={false}`. */
export function MainButton({ tone = "green", block = true, className = "", ...rest }: V2Props & { tone?: "green" | "red"; block?: boolean }) {
  return <V2Button base={`v2-main ${tone === "red" ? "red" : ""} ${block ? "" : "w-auto! px-7"}`} className={className} {...rest} />;
}

/** The quiet secondary button (white, 2 px line, 4 px edge). Content width unless `block`. */
export function GhostButton({ block = false, className = "", ...rest }: V2Props & { block?: boolean }) {
  return <V2Button base={`v2-ghost inline-flex items-center justify-center gap-2 px-5 ${block ? "w-full" : ""}`} className={className} {...rest} />;
}
