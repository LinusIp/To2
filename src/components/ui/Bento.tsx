// v5 bento building blocks (docs/design/buddy-v5/Buddy-DESIGN.md "Components"; CSS: globals.css .v5-*).
//   <BentoCard>   r28 colour card, 14 px padding. Top row: <IconChip> left, <ArrowCircle> ↗ right (shown when the card
//                 is tappable), then title (Outfit 17/600) + meta (13/800, 72 % ink), then children, then `art` (an island /
//                 tutor image that sits on the bottom edge). `href` = the whole card is one link; `locked` = white card
//                 with a lock in a light ↗ circle and the art at 55 % / desaturated (mockup Kimyo). Text is always ink.
//   <ArrowCircle> 38 px ink circle with ↗ (light = white 70 % with an ink arrow). Decorative inside a tappable card;
//                 a real button / link (44 px hit area) when given `href` / `onClick` + `label`.
//                 variant="subject" (Dunyo .subj): 170 px, `art` = the island centred on the bottom edge, 140 px wide.
//                 variant="topic" (Darslar .topic): 152 px column, the title (16 px) pinned to the bottom, then a row of
//                 <Stars> + `meta` (12.5/900, 66 % ink). Pass `stars={n}` (of 3).
//   <Stars>       14 px stars, earned ones ink, the rest ink 66 % (as rendered in the mockup); one accessible label ("2 / 3 yulduz").
//   <IconChip>    38 px white-78 % circle holding a glyph ("½", "Aa", "123") or an icon (size="sm" = 32 px).
//   bentoTone(i, cols) / bentoTones(n, cols)  the cyan → mint → sand → teal-soft rotation (./bentoTone.ts).
import Link from "next/link";
import type { CSSProperties, MouseEventHandler, ReactNode } from "react";
import { Icon5 } from "./icons5";
import type { BentoTone } from "./bentoTone";

export { bentoTone, bentoTones, type BentoTone } from "./bentoTone";

export function IconChip({ children, size = "md", label, className = "", style }: { children: ReactNode; /** "md" 38 px (.chip-ic), "sm" 32 px (.stat .chip-ic) */ size?: "md" | "sm"; /** a name for screen readers; otherwise decorative */ label?: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`v5-chip ${size === "sm" ? "sm" : ""} ${className}`.trim()} style={style} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {children}
    </span>
  );
}

type ArrowCircleProps = { light?: boolean; className?: string } & (
  | { href: string; label: string; onClick?: MouseEventHandler<HTMLElement> }
  | { onClick: MouseEventHandler<HTMLElement>; label: string; href?: undefined }
  | { href?: undefined; onClick?: undefined; label?: undefined }
);

export function ArrowCircle({ light, size = 18, className = "", href, onClick, label }: ArrowCircleProps & { /** the arrow glyph: 18 (subject cards) or 16 (topic cards) */ size?: number }) {
  const c = `v5-go ${light ? "light" : ""} ${className}`.trim();
  const icon = <Icon5 name="go" size={size} />;
  if (href)
    return (
      <Link href={href} onClick={onClick} aria-label={label} title={label} className={`${c} ui-ring no-underline`}>
        {icon}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} aria-label={label} title={label} className={`${c} ui-ring`}>
        {icon}
      </button>
    );
  return (
    <span className={c} aria-hidden>
      {icon}
    </span>
  );
}

export function Stars({ value, max = 3, label, size = 14 }: { value: number; max?: number; /** e.g. t.…stars(value, max) */ label: string; size?: number }) {
  return (
    <span className="v5-stars" role="img" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <Icon5 key={i} name="star" size={size} className={i < value ? "on" : undefined} />
      ))}
    </span>
  );
}

export type BentoCardProps = {
  tone?: BentoTone;
  /** "subject" = Dunyo subject card (170 px, island art), "topic" = Darslar topic card (152 px, stars row) */
  variant?: "subject" | "topic";
  /** topic cards: the stars row (<Stars>), shown left of `meta` */
  stars?: ReactNode;
  /** the icon chip's content (top-left) */
  icon?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
  /** the whole card is a link (client navigation) */
  href?: string;
  /** the whole card is a button */
  onClick?: MouseEventHandler<HTMLElement>;
  /** show the ↗ circle (default: when the card is tappable and not locked) */
  go?: boolean;
  /** white card, a lock in a light circle top-right, art at 55 % (mockup Kimyo card) */
  locked?: boolean;
  /** an image that sits on the card's bottom edge (island cut-out, tutor render); give it its own size / position */
  art?: ReactNode;
  /** heading level for the title when the card is not a link/button (default: a plain span) */
  titleAs?: "h2" | "h3" | "span";
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** the accessible name when the visible title isn't enough ("Matematika, 14 %, ochish") */
  "aria-label"?: string;
  "data-testid"?: string;
};

export function BentoCard({ tone = "cyan", variant, stars, icon, title, meta, href, onClick, go, locked, art, titleAs = "span", children, className = "", style, ...aria }: BentoCardProps) {
  const tappable = !!(href || onClick);
  const showGo = go ?? (tappable && !locked);
  const T = tappable ? "span" : titleAs;
  const inner = (
    <>
      {(icon || showGo || locked) && (
        <span className="v5-bento-top">
          {icon ? <IconChip>{icon}</IconChip> : <span />}
          {locked ? (
            <span className="v5-go light" aria-hidden>
              <Icon5 name="lock" size={16} />
            </span>
          ) : (
            showGo && <ArrowCircle size={variant === "topic" ? 16 : 18} />
          )}
        </span>
      )}
      {title && <T className="v5-bento-title">{title}</T>}
      {variant === "topic" ? (
        (stars || meta) && (
          <span className="v5-bento-row">
            {stars ?? <span />}
            {meta && <span className="v5-bento-note">{meta}</span>}
          </span>
        )
      ) : (
        meta && (
          <span className="v5-bento-meta">
            <span>{meta}</span>
          </span>
        )
      )}
      {children}
      {art && <span className="v5-bento-art">{art}</span>}
    </>
  );
  const props = { className: `v5-bento ${variant ?? ""} ${tappable ? "ui-ring no-underline" : ""} ${className}`.trim(), "data-tone": locked ? "white" : tone, "data-locked": locked ? "" : undefined, style, ...aria };
  if (href)
    return (
      <Link href={href} onClick={onClick} {...props}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} {...props}>
        {inner}
      </button>
    );
  return <div {...props}>{inner}</div>;
}
