// Small v4 building blocks used by several screens:
//   <Eyebrow>       UPPERCASE 12/900 .06em label ("KASRLAR · 3-DARS", "YANGI MASHQ") in a token colour.
//   <Avatar>        a round tutor face on ground-2 (speech bubbles, feedback sheets, Profil).
//   <SpeechBubble>  the tutor's line: avatar + a white bubble with a 2 px line and a tail (OnbTutor, AskTutor).
//   <ListGroup>     a settings-style group: UPPERCASE label + a bordered card; <ListRow> = icon · title / subtitle · right.
//   <OptionRow>     a selectable row (grade, goal, report reasons): aria-pressed → brand-soft + brand-line edge.
//   <Stepper>       − value + (Yozuv o‘lchami).
import Link from "next/link";
import type { ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { Icon, type IconName } from "../icons";

export type EyebrowTone = "brand" | "purple" | "mut" | "ink" | "success" | "wrong" | "white";
const EYEBROW: Record<EyebrowTone, string> = {
  brand: "text-brand",
  purple: "text-purple",
  mut: "text-mut",
  ink: "text-ink",
  success: "text-success-ink",
  wrong: "text-wrong-ink",
  white: "text-white",
};

export function Eyebrow({ tone = "brand", as: Tag = "div", className = "", children }: { tone?: EyebrowTone; as?: "div" | "span" | "p" | "h2"; className?: string; children: ReactNode }) {
  return <Tag className={`v4-eyebrow m-0 ${EYEBROW[tone]} ${className}`}>{children}</Tag>;
}

export function Avatar({ src, alt = "", size = 44, className = "" }: { src: string; alt?: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={size} height={size} className={`v4-avatar ${className}`} style={{ width: size, height: size }} />;
}

export function SpeechBubble({ avatar, children, className = "" }: { /** an <Avatar> (or any face); omit for the bubble alone */ avatar?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-end gap-2.5 ${className}`}>
      {avatar}
      <div className="v4-bubble min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ListGroup({ label, children, className = "" }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      {label && <h2 className="v4-group-label">{label}</h2>}
      <div className="v4-group">{children}</div>
    </section>
  );
}

export function ListRow({ icon, title, subtitle, right, href, onClick, chevron }: { icon?: IconName | ReactNode; title: ReactNode; subtitle?: ReactNode; /** a Switch, a Stepper, a value… */ right?: ReactNode; href?: string; onClick?: () => void; /** default: on for links */ chevron?: boolean }) {
  const glyph = typeof icon === "string" ? <Icon name={icon as IconName} size={22} strokeWidth={2.4} /> : icon;
  const showChev = chevron ?? !!(href || onClick);
  const inner = (
    <>
      {glyph && <span className="v4-row-icon">{glyph}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug font-black">{title}</span>
        {subtitle && <span className="block text-caption font-bold text-mut">{subtitle}</span>}
      </span>
      {right}
      {showChev && (
        <span className="flex-none text-faint" aria-hidden>
          <Icon name="chev" size={20} />
        </span>
      )}
    </>
  );
  if (href)
    return (
      <Link href={href} className="v4-row ui-ring no-underline">
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className="v4-row ui-ring">
        {inner}
      </button>
    );
  return <div className="v4-row">{inner}</div>;
}

export function OptionRow({ selected, onClick, label, meta, icon, layout = "row", disabled, className = "" }: { selected: boolean; onClick: () => void; label: ReactNode; /** right-aligned detail ("10–11 yosh", "10 daqiqa · 20 XP") */ meta?: ReactNode; icon?: IconName | ReactNode; /** "tile" = a 92 px square-ish tile with the icon on top (report reasons) */ layout?: "row" | "tile"; disabled?: boolean; /** extra classes (e.g. a taller row: "min-h-[60px]!" — .v4-option is unlayered, so overrides need !) */ className?: string }) {
  const glyph = typeof icon === "string" ? <Icon name={icon as IconName} size={layout === "tile" ? 30 : 22} strokeWidth={2.8} /> : icon;
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} disabled={disabled} className={`v4-option v4-press ui-ring ${layout === "tile" ? "tall" : ""} disabled:cursor-not-allowed disabled:opacity-55 ${className}`}>
      {glyph}
      <span className={`text-[17px] font-black ${layout === "row" ? "flex-1" : "text-[15px]"}`}>{label}</span>
      {meta && <span className="v4-option-meta">{meta}</span>}
    </button>
  );
}

export function Stepper({ value, label, onDecrease, onIncrease, canDecrease = true, canIncrease = true, decreaseLabel = ui.v4.decrease, increaseLabel = ui.v4.increase }: { value: ReactNode; /** what is being changed ("Yozuv o‘lchami") */ label: string; onDecrease: () => void; onIncrease: () => void; canDecrease?: boolean; canIncrease?: boolean; decreaseLabel?: string; increaseLabel?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-none items-center gap-1.5">
      <button type="button" className="v4-step-btn v4-press ui-ring" aria-label={decreaseLabel} title={decreaseLabel} onClick={onDecrease} disabled={!canDecrease}>
        <Icon name="minus" size={18} />
      </button>
      <span className="w-12 text-center text-[15px] font-black" aria-live="polite">
        {value}
      </span>
      <button type="button" className="v4-step-btn v4-press ui-ring" aria-label={increaseLabel} title={increaseLabel} onClick={onIncrease} disabled={!canIncrease}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

/** a settings row that is one on/off switch (role="switch"): icon · title + subtitle · the track (v3ds settings()) */
export function SwitchRow({ icon, title, subtitle, checked, onChange, disabled }: { icon?: IconName | ReactNode; title: string; subtitle?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const glyph = typeof icon === "string" ? <Icon name={icon as IconName} size={22} strokeWidth={2.4} /> : icon;
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={subtitle ? `${title}. ${subtitle}` : title} disabled={disabled} onClick={() => onChange(!checked)} className="v4-row ui-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-55">
      {glyph && <span className="v4-row-icon">{glyph}</span>}
      <span className="min-w-0 flex-1" aria-hidden>
        <span className="block text-[15px] leading-snug font-black">{title}</span>
        {subtitle && <span className="block text-caption font-bold text-mut">{subtitle}</span>}
      </span>
      <span className="switch flex-none" data-on={checked} aria-hidden />
    </button>
  );
}
