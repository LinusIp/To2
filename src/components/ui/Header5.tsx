// v5 header atoms shared by several screens (values 1:1 from the mockups' stylesheet; CSS: globals.css .v5-*).
//   <ScreenTitle>   the screen title row (.title): 52 px, h1 Outfit 700 32 / -.02em, 20 px left / 16 px right, one action
//                   on the right (a <RoundButton tone="line"> circle or an <InfoPill>/<FilterPill>). Darslar, Ustoz, Profil.
//                   The mockups put it 54 px from the top (47 px status bar + 7): pages add their own top offset
//                   (env(safe-area-inset-top) on a phone).
//   <SectionHeader> .sec: "Dunyolar" (Outfit 600 21) + an optional teal-ink link / note on the right.
//   <LetterAvatar>  .ava: 50 px cyan circle, the first letter in Outfit 700 22, a 3 px white + 1 px line ring; size="lg"
//                   = 68 px / 30 (Profil). An `img` replaces the letter.
//   <Highlight>     .hl: the mint highlighter behind a word in a headline (Welcome).
import Link from "next/link";
import type { ReactNode } from "react";

export function ScreenTitle({ children, action, className = "" }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={`v5-title ${className}`.trim()}>
      <h1>{children}</h1>
      {action}
    </header>
  );
}

export function SectionHeader({ title, link, href, as: H = "h2", className = "" }: { title: ReactNode; /** right-hand text (a link when `href` is set) */ link?: ReactNode; href?: string; as?: "h2" | "h3"; className?: string }) {
  return (
    <div className={`v5-sec ${className}`.trim()}>
      <H className="v5-sec-title">{title}</H>
      {link != null &&
        (href ? (
          <Link href={href} className="v5-sec-link ui-ring">
            {link}
          </Link>
        ) : (
          <span className="v5-sec-link">{link}</span>
        ))}
    </div>
  );
}

export function LetterAvatar({ name, img, size = "md", className = "" }: { name: string; img?: string; size?: "md" | "lg"; className?: string }) {
  const letter = Array.from(name.trim())[0]?.toLocaleUpperCase("uz") ?? "";
  return (
    <span className={`v5-ava ${size === "lg" ? "lg" : ""} ${className}`.trim()} aria-hidden>
      {img ? <img src={img} alt="" /> : letter}
    </span>
  );
}

export function Highlight({ children }: { children: ReactNode }) {
  return <span className="v5-hl">{children}</span>;
}
