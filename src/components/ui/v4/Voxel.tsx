// v4 voxel world pieces (v5.py block(), v6.py path()):
//   <VoxelBlock>  a game block button: flat top face, a thick side edge (size/7) + a soft drop, optional grass lip,
//                 an icon in the middle. Sinks into its edge on press. Colours are token vars.
//   <PathNode>    a lesson stop on the unit path (design v5 island): done (gold ★ + green ✓ badge) · now (big green ★
//                 with grass and a pulsing white ring, aria-current) · next (open, dirt ★ with grass) · locked (the
//                 next locked one: orange 🔒) · later (locked further on: brown stone ★) · boss (the unit test: slate
//                 🏆 + lock badge; `open` = green 🏆 with grass and the ring) · chest.
//   <ChestNode>   the reward chest on the path (wood, gold latch); `open` once collected.
//   <TrailStone>  one dirt stepping stone between nodes (place them yourself; they are decoration).
import Link from "next/link";
import type { CSSProperties, MouseEventHandler, ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { Icon, type IconName } from "../icons";

export function VoxelBlock({
  size = 64,
  top,
  side,
  icon,
  iconColor = "var(--color-white)",
  grass,
  label,
  href,
  onClick,
  current,
  className = "",
  style,
  children,
}: {
  size?: number;
  /** top face colour (a token var) */
  top: string;
  /** side / edge colour */
  side: string;
  icon?: IconName | ReactNode;
  iconColor?: string;
  /** a grass lip on top (colour) */
  grass?: string;
  /** the accessible name ("3-dars, hozirgi dars") */
  label: string;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  /** marks the current step (aria-current="step") */
  current?: boolean;
  className?: string;
  style?: CSSProperties;
  /** extras drawn on the block after the icon (a badge, a ring); decorative */
  children?: ReactNode;
}) {
  const press = Math.round(size / 7);
  const css = {
    width: size,
    height: size,
    borderRadius: Math.round(size / 5),
    ["--top" as string]: top,
    ["--side" as string]: side,
    ["--icon" as string]: iconColor,
    ["--press" as string]: `${press}px`,
    ...(grass ? { ["--grass" as string]: grass, ["--grass-h" as string]: `${Math.max(6, Math.round(size / 9))}px` } : {}),
    ...style,
  } as CSSProperties;
  const glyph = typeof icon === "string" ? <Icon name={icon as IconName} size={Math.round(size * 0.42)} strokeWidth={3} /> : icon;
  const c = `v4-block ${href || onClick ? "v4-press ui-ring" : ""} no-underline ${className}`;
  const common = { className: c, style: css, "aria-label": label, title: label, "aria-current": current ? ("step" as const) : undefined, "data-grass": grass ? "" : undefined };
  if (href)
    return (
      <Link href={href} onClick={onClick} {...common}>
        {glyph}
        {children}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} {...common}>
        {glyph}
        {children}
      </button>
    );
  return (
    <span role="img" {...common}>
      {glyph}
      {children}
    </span>
  );
}

export type PathNodeState = "done" | "now" | "next" | "locked" | "later" | "boss" | "chest";

type NodeLook = { size: number; top: string; side: string; icon: IconName | "star-gold"; iconColor?: string; grass?: string; badge?: "check" | "lock"; ring?: boolean };
const NODE: Record<Exclude<PathNodeState, "chest">, NodeLook> = {
  done: { size: 60, top: "var(--color-xp)", side: "var(--color-xp-pressed)", icon: "star-gold", badge: "check" },
  now: { size: 76, top: "var(--color-node-now)", side: "var(--color-node-now-edge)", icon: "star", grass: "var(--color-node-now-grass)", ring: true },
  next: { size: 60, top: "var(--color-node-next)", side: "var(--color-node-next-edge)", icon: "star", iconColor: "var(--color-node-next-icon)", grass: "var(--color-node-next-grass)" },
  locked: { size: 60, top: "var(--color-block-orange)", side: "var(--color-block-orange-edge)", icon: "lock" },
  later: { size: 60, top: "var(--color-node-next)", side: "var(--color-node-next-edge)", icon: "star", iconColor: "var(--color-node-next-icon)" },
  boss: { size: 56, top: "var(--color-node-boss)", side: "var(--color-node-boss-edge)", icon: "trophy", iconColor: "var(--color-node-boss-icon)", badge: "lock" },
};
/** the unit test once every lesson is done: green, grass, the pulsing ring */
const BOSS_OPEN: NodeLook = { size: 68, top: "var(--color-node-now)", side: "var(--color-node-now-edge)", icon: "trophy", grass: "var(--color-node-now-grass)", ring: true };

const look = (state: Exclude<PathNodeState, "chest">, open?: boolean) => (state === "boss" && open ? BOSS_OPEN : NODE[state]);
/** the words for a state in "3-dars, <state>" (later = locked too) */
const stateWord = (state: Exclude<PathNodeState, "chest">) => ui.v4.nodeState[state === "later" ? "locked" : state];

/** the node's size in px (for laying out a path); `open` = the unit test once it is open */
export const pathNodeSize = (state: PathNodeState, open?: boolean) => (state === "chest" ? 64 : look(state, open).size);

/** a white star with a dark-gold outline (on the gold "done" block, where plain white would be 1.8:1) */
function GoldStar({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.5 1.1 6.3L12 17.3l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="var(--color-white)" stroke="var(--color-xp-ink)" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

export function PathNode({ state, index, href, onClick, label, open, className = "" }: { state: PathNodeState; /** 1-based lesson number (for the label) */ index: number; href?: string; onClick?: MouseEventHandler<HTMLElement>; /** overrides "3-dars, hozirgi dars" */ label?: string; /** chest: already collected · boss: the unit test is open */ open?: boolean; className?: string }) {
  if (state === "chest") return <ChestNode href={href} onClick={onClick} label={label} open={open} className={className} />;
  const n = look(state, open);
  const icon = n.icon === "star-gold" ? <GoldStar size={Math.round(n.size * 0.5)} /> : n.icon;
  return (
    <VoxelBlock size={n.size} top={n.top} side={n.side} icon={icon} iconColor={n.iconColor} grass={n.grass} label={label ?? ui.v4.node(index, stateWord(state))} href={href} onClick={onClick} current={state === "now"} className={className}>
      {n.ring && <span aria-hidden className="v4-island-ring" />}
      {n.badge && (
        <span aria-hidden className="v4-node-badge" data-kind={n.badge}>
          <Icon name={n.badge} size={n.badge === "check" ? 15 : 13} strokeWidth={n.badge === "check" ? 3.4 : 2.8} />
        </span>
      )}
    </VoxelBlock>
  );
}

export function ChestNode({ href, onClick, label, open, className = "" }: { href?: string; onClick?: MouseEventHandler<HTMLElement>; label?: string; open?: boolean; className?: string }) {
  const name = label ?? (open ? ui.v4.chestOpen : ui.v4.chest);
  const common = { className: `v4-chest ${href || onClick ? "v4-press ui-ring" : ""} no-underline ${className}`, "aria-label": name, title: name, "data-open": open ? "" : undefined };
  if (href) return <Link href={href} onClick={onClick} {...common} />;
  if (onClick) return <button type="button" onClick={onClick} {...common} />;
  return <span role="img" {...common} />;
}

export function TrailStone({ x, y, className = "" }: { /** centre, px in the path's box */ x: number; y: number; className?: string }) {
  return <span aria-hidden className={`v4-trail absolute ${className}`} style={{ left: x - 13, top: y - 9 }} />;
}
