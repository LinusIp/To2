// Pure keyboard / focus rules shared by the UI primitives (tested in keys.test.ts, no DOM needed).

/** the parts of a KeyboardEvent the choice-key rule looks at */
export interface KeyLike {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
}

/** is the user typing in a field? (then number keys are text, not answers) */
export function isTypingTarget(target: KeyLike["target"]): boolean {
  if (!target) return false;
  const tag = (target.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable === true;
}

/**
 * ChoiceTiles: which answer does this key pick (0-based), or null to ignore it.
 * Ignored while disabled, with a modifier, while typing in a field, and while a modal dialog is open that does NOT
 * contain the tiles (e.g. a "quit?" sheet over the game).
 */
export function choiceKey(e: KeyLike, o: { count: number; disabled?: boolean; modalOpen?: boolean; insideModal?: boolean }): number | null {
  if (o.disabled || e.altKey || e.ctrlKey || e.metaKey) return null;
  if (isTypingTarget(e.target)) return null;
  if (o.modalOpen && !o.insideModal) return null;
  if (!/^[1-9]$/.test(e.key)) return null;
  const i = Number(e.key) - 1;
  return i < Math.min(o.count, 4) ? i : null;
}

/** selector for an open modal dialog (BottomSheet renders role="dialog" aria-modal="true") */
export const MODAL_SELECTOR = '[aria-modal="true"], dialog[open]';

/**
 * BottomSheet focus: what to do when `open` is (re)evaluated. Focus moves in ONLY on the false → true edge and is
 * restored ONLY on true → false — a parent re-render while open must never steal focus back to the first button.
 */
export function openEdge(): (open: boolean) => "focus" | "restore" | null {
  let prev = false;
  return (open) => {
    const out = open && !prev ? "focus" : !open && prev ? "restore" : null;
    prev = open;
    return out;
  };
}

/** SegmentedControl (radiogroup): the option index an arrow / Home / End key moves to (wraps), or null */
export function segmentKey(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** Tab inside a focus trap: the index to move to, or null to let the browser move normally */
export function trapTab(count: number, current: number, shift: boolean): number | null {
  if (count <= 0) return null;
  if (current < 0) return shift ? count - 1 : 0;
  if (shift && current === 0) return count - 1;
  if (!shift && current === count - 1) return 0;
  return null;
}
