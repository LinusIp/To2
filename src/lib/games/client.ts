"use client";
// O'yinlar client helpers: calm-mode detection, screen-reader announcements, answer reporting, best scores.
import { useEffect, useState } from "react";
import type { GameAnswerBody, GameId } from "./answer";
import type { GameQuestion } from "./questions";
import { mergeRecords, type RaceFinishBody, type RaceRecord } from "./raceRecord";

/** Settings a game can be given from outside (the inclusive-mode panel), see useGameSettings. */
export interface GameSettings {
  /** no shaking, falling, confetti */
  calm?: boolean;
  /** no timers (inclusive-mode motor profile → <html data-untimed>) */
  untimed?: boolean;
}

/**
 * a11y-hook: calm = explicit prop || inclusive-mode "calm" (feat/inclusive mirrors it onto
 * <html data-calm>, see its src/lib/a11y/settings.ts) || OS prefers-reduced-motion. Read live, so
 * toggling calm mode mid-game takes effect at once. When src/lib/a11y is merged this can read
 * useA11y() directly; the data attribute keeps it working without a compile-time dependency.
 */
export function useGameSettings(override?: GameSettings): Required<GameSettings> {
  const [calm, setCalm] = useState(false);
  const [untimed, setUntimed] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setCalm(html.hasAttribute("data-calm") || !!mq?.matches);
      setUntimed(html.hasAttribute("data-untimed")); // a11y-hook: motor profile = no time limits
    };
    sync();
    mq?.addEventListener?.("change", sync);
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["data-calm", "data-untimed"] });
    return () => {
      mq?.removeEventListener?.("change", sync);
      mo.disconnect();
    };
  }, []);
  return { calm: override?.calm ?? calm, untimed: override?.untimed ?? untimed };
}

/** Report an answer: server re-checks and updates mastery + XP like a lesson. Fire-and-forget. */
export async function reportAnswer(body: GameAnswerBody): Promise<{ xp: number } | null> {
  try {
    const r = await fetch("/api/games/answer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    return (await r.json()) as { xp: number };
  } catch {
    return null;
  }
}

export const reportQuestion = (game: GameId, q: GameQuestion, given: string, msTaken?: number) =>
  reportAnswer({ game, kind: "q", skillId: q.skillId, expect: q.expect, given, question: q.q.slice(0, 300), msTaken });

export async function fetchQuestions(game: "tower" | "speed", skills: string[]): Promise<GameQuestion[]> {
  const r = await fetch(`/api/games?game=${game}&skills=${encodeURIComponent(skills.join(","))}`, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { questions: GameQuestion[] }).questions;
}

const LS = (g: GameId) => `to2:games:best:${g}`;
function lsGet(g: GameId): number {
  try {
    return Number(localStorage.getItem(LS(g)) ?? 0) || 0;
  } catch {
    return 0;
  }
}
function lsSet(g: GameId, v: number) {
  try {
    localStorage.setItem(LS(g), String(v));
  } catch {
    /* blocked storage: the D1 copy still works */
  }
}

/** Best scores: D1 (per learner) merged with the localStorage fallback. */
export async function loadBest(): Promise<Partial<Record<GameId, number>>> {
  const local = { tower: lsGet("tower"), speed: lsGet("speed"), memory: lsGet("memory"), mission: lsGet("mission"), bus: lsGet("bus") };
  try {
    const r = await fetch("/api/games/best", { cache: "no-store" });
    const j = (await r.json()) as { best: Partial<Record<GameId, number>> };
    return { tower: Math.max(local.tower, j.best.tower ?? 0), speed: Math.max(local.speed, j.best.speed ?? 0), memory: Math.max(local.memory, j.best.memory ?? 0), mission: Math.max(local.mission, j.best.mission ?? 0), bus: Math.max(local.bus, j.best.bus ?? 0) };
  } catch {
    return local;
  }
}

/** Save a finished round; returns the best score and whether this round set a new record. */
export async function saveBest(game: GameId, score: number): Promise<{ best: number; record: boolean }> {
  countPlayed();
  const prev = lsGet(game);
  if (score > prev) lsSet(game, score);
  let best = Math.max(prev, score);
  let record = score > prev;
  try {
    const r = await fetch("/api/games/best", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game, score }) });
    const j = (await r.json()) as { best: Partial<Record<GameId, number>>; record?: boolean };
    const server = j.best[game] ?? 0;
    record = record && score >= server;
    best = Math.max(best, server);
  } catch {
    /* offline → local only */
  }
  return { best, record };
}

/** Skills for a round: ?skill=… (roadmap node button) or the learner's current path. */
export function roundSkills(param: string | null, roadmap: { currentId?: string | null; path?: string[]; nodes: { id: string; status: string }[] } | null): string[] {
  if (param) return [param];
  if (!roadmap) return [];
  const open = new Set(roadmap.nodes.filter((n) => n.status !== "locked").map((n) => n.id));
  const path = (roadmap.path ?? []).filter((id) => open.has(id));
  const cur = roadmap.currentId && open.has(roadmap.currentId) ? [roadmap.currentId] : [];
  const mastered = roadmap.nodes.filter((n) => n.status === "mastered").map((n) => n.id);
  return [...new Set([...cur, ...path, ...mastered])].slice(0, 4);
}

// ---------- v4: hub counters + Tezkor hisob race ----------

function lsJson<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function lsPut(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* blocked storage */
  }
}

const PLAYED = "to2:games:played";
/** finished game rounds on this device (Vulqon sirri opens at VOLCANO_GOAL) */
export const playedCount = () => lsJson<number>(PLAYED, 0) || 0;
export const countPlayed = () => lsPut(PLAYED, playedCount() + 1);

const RACE = "to2:race:record";
const RACE_HIST = "to2:race:history";
/** the child's last race answers (timed mode only), for their usual answer time */
export const raceHistory = () => lsJson<{ ms: number; right: boolean }[]>(RACE_HIST, []);
export const pushRaceHistory = (xs: { ms: number; right: boolean }[]) => lsPut(RACE_HIST, [...raceHistory(), ...xs].slice(-20));

/** this device's copy (instant, before the server answers) */
export const localRace = (): RaceRecord => mergeRecords(lsJson<RaceRecord | null>(RACE, null), null);

export async function loadRace(): Promise<RaceRecord> {
  const local = lsJson<RaceRecord | null>(RACE, null);
  try {
    const r = await fetch("/api/games/race", { cache: "no-store" });
    const j = (await r.json()) as { record: RaceRecord | null };
    return mergeRecords(local, j.record);
  } catch {
    return mergeRecords(local, null);
  }
}

/** The finish line: the server settles record + XP; offline, the local copy still keeps the record. */
export async function finishRace(body: RaceFinishBody, local: { rec: RaceRecord; record: boolean; xp: number; prevBestMs: number | null }) {
  countPlayed();
  lsPut(RACE, mergeRecords(lsJson<RaceRecord | null>(RACE, null), local.rec));
  try {
    const r = await fetch("/api/games/race", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) return local;
    const j = (await r.json()) as { rec: RaceRecord; record: boolean; xp: number; prevBestMs: number | null; saved?: boolean };
    if (j.saved === false) return local; // guest: no server copy
    return { rec: mergeRecords(local.rec, j.rec), record: j.record || local.record, xp: j.xp, prevBestMs: local.prevBestMs ?? j.prevBestMs };
  } catch {
    return local;
  }
}

/** Race questions come from the child's weak skills: the current node + path, never mastered ones unless that is all. */
export function weakSkills(roadmap: { currentId?: string | null; path?: string[]; nodes: { id: string; status: string }[] } | null, param?: string | null): string[] {
  if (param) return [param];
  if (!roadmap) return [];
  const status = new Map(roadmap.nodes.map((n) => [n.id, n.status]));
  const weak = (id: string) => status.has(id) && status.get(id) !== "locked" && status.get(id) !== "mastered";
  const ids = [roadmap.currentId ?? "", ...(roadmap.path ?? []), ...roadmap.nodes.map((n) => n.id)].filter((id) => id && weak(id));
  const out = [...new Set(ids)].slice(0, 4);
  return out.length ? out : roundSkills(null, roadmap);
}
