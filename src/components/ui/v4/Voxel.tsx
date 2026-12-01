// v4 voxel world pieces (v5.py block(), v6.py path()):
//   <VoxelBlock>  a game block button: flat top face, a thick side edge (size/7) + a soft drop, optional grass lip,
//                 an icon in the middle. Sinks into its edge on press. Colours are token vars.
//   <PathNode>    a lesson stop on the unit path: done (gold ✓) · now (big green ★ with grass, aria-current) ·
//                 next (dirt ★ with grass) · locked (grey 🔒) · boss (the castle / unit test: slate 🏆) · chest.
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
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} {...common}>
        {glyph}
      </button>
    );
  return (
    <span role="img" {...common}>
      {glyph}
    </span>
  );
}

export type PathNodeState = "done" | "now" | "next" | "locked" | "boss" | "chest";

const NODE: Record<Exclude<PathNodeState, "chest">, { size: number; top: string; side: string; icon: IconName; iconColor?: string; grass?: string }> = {
  done: { size: 60, top: "var(--color-xp)", side: "var(--color-xp-pressed)", icon: "check" },
  now: { size: 80, top: "var(--color-node-now)", side: "var(--color-node-now-edge)", icon: "star", grass: "var(--color-node-now-grass)" },
  next: { size: 60, top: "var(--color-node-next)", side: "var(--color-node-next-edge)", icon: "star", iconColor: "var(--color-node-next-icon)", grass: "var(--color-node-next-grass)" },
  locked: { size: 60, top: "var(--color-node-lock)", side: "var(--color-node-lock-edge)", icon: "lock", iconColor: "var(--color-node-lock-icon)" },
  boss: { size: 76, top: "var(--color-node-boss)", side: "var(--color-node-boss-edge)", icon: "trophy", iconColor: "var(--color-node-boss-icon)" },
};

/** the node's size in px (for laying out a path) */
export const pathNodeSize = (state: PathNodeState) => (state === "chest" ? 64 : NODE[state].size);

export function PathNode({ state, index, href, onClick, label, open, className = "" }: { state: PathNodeState; /** 1-based lesson number (for the label) */ index: number; href?: string; onClick?: MouseEventHandler<HTMLElement>; /** overrides "3-dars, hozirgi dars" */ label?: string; /** chest only: already collected */ open?: boolean; className?: string }) {
  if (state === "chest") return <ChestNode href={href} onClick={onClick} label={label} open={open} className={className} />;
  const n = NODE[state];
  return <VoxelBlock size={n.size} top={n.top} side={n.side} icon={n.icon} iconColor={n.iconColor} grass={n.grass} label={label ?? ui.v4.node(index, ui.v4.nodeState[state])} href={href} onClick={onClick} current={state === "now"} className={className} />;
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
