// Buttons. v5 "Playful Bento" (docs/design/buddy-v5/Buddy-DESIGN.md): every action is black.
//   v5 — new screens use these:
//     <PrimaryButton> the ONE main action per view: 56 px black pill, white Outfit 600 17, a 42 px teal circle at the
//                     end with an arrow (default) or a play icon (end="play"), or none (end="none", label centred).
//                     Full width unless block={false}. `href` renders a next/link.
//     <SmallButton>   44 px black pill (secondary actions in a card: "Kirish", "Eshit"); optional leading icon.
//   v4 — kept, restyled by the v5 tokens (black pill, Outfit, sentence case, flat):
//     <MainButton>   the old main button (.v2-main): tone "green" (= black now), "blue" (= black), "amber" (after a
//                    wrong answer: "Tushundim"), "red" only for Qizil avtobus. Disabled = line fill.
//     <GhostButton>  tone "secondary" (white + 1 px line) or "text" (no box, ink text). Content width unless `block`.
//   v1 — <Button variant> / <LinkButton variant> (globals.css .btn*), kept for screens not rebuilt yet.
// All of them: ≥ 44 px targets, a visible focus ring (.ui-ring), press = scale 0.97, no motion under
// prefers-reduced-motion / calm mode (globals.css). `data-force="hover|pressed|focus"` shows a state without the pointer
// (only for the /dev gallery pages).
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon5 } from "./icons5";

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

/* ───────────── v5 ───────────── */

type V5Props = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  /** render a link (next/link, client navigation) instead of a button; ignored while `disabled` */
  href?: string;
};

/** a button, or a next/link when `href` is set (passes id / title / style / onClick / aria-* / data-* to the link) */
function V5Base({ href, className, children, type = "button", disabled, ...rest }: V5Props & { className: string }) {
  if (href && !disabled) {
    const { onClick, id, title, style, ...aria } = rest;
    const pass = Object.fromEntries(Object.entries(aria).filter(([k]) => k.startsWith("aria-") || k.startsWith("data-")));
    return (
      <Link href={href} className={className} onClick={onClick as ComponentProps<typeof Link>["onClick"]} id={id} title={title} style={style} {...pass}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={className} disabled={disabled} {...rest}>
      {children}
    </button>
  );
}

export type PrimaryEnd = "arrow" | "play" | "none";

/**
 * v5 primary (.btn): the one black pill per view (56 px). `end` = the teal circle's icon ("arrow" →, "play" ▶) or "none"
 * (then the label is centred). Full width by default; block={false} = content width. size="md" = the hero card's
 * compact pill (.s-home .hero .btn: 46 px, end 34).
 *   <PrimaryButton href="/lesson/x" end="play">Davom etish</PrimaryButton>
 */
export function PrimaryButton({ end = "arrow", block = true, size = "lg", className = "", children, ...rest }: V5Props & { end?: PrimaryEnd; block?: boolean; /** "lg" = .btn (56 px, end 42); "md" = the hero card's pill (46 px, end 34) */ size?: "lg" | "md" }) {
  const c = ["v5-btn ui-ring no-underline", size === "md" && "md", block && "block", end === "none" && "center", className].filter(Boolean).join(" ");
  return (
    <V5Base className={c} {...rest}>
      <span className="min-w-0 truncate">{children}</span>
      {end !== "none" && (
        <span className="v5-btn-end" aria-hidden>
          {/* mockup icon sizes: arrow 20 (Davom etish, picker), play 16 (hero) */}
          <Icon5 name={end === "play" ? "play" : "arrowRight"} size={end === "play" ? 16 : 20} />
        </span>
      )}
    </V5Base>
  );
}

/** v5 small black pill (44 px): a secondary action inside a card. Optional leading `icon` (aria-hidden). */
export function SmallButton({ icon, className = "", children, ...rest }: V5Props & { icon?: ReactNode }) {
  return (
    <V5Base className={`v5-btn sm ui-ring no-underline ${className}`.trim()} {...rest}>
      {icon}
      <span>{children}</span>
    </V5Base>
  );
}
