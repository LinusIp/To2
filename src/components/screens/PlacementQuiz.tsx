"use client";
// v4 OnbPlacementQ — the short placement test ("Qisqa test", /api/diagnostic, 8 adaptive questions). Measurement, not
// an exam: no right/wrong marks, no timer, "Bilmayman" always there and counted like an answer. ✕ + a blue progress
// bar + "3/8", the eyebrow, the question, a picture card, the answer area (2×2 tiles or the keypad) and the blue
// "Davom etish". Used inside onboarding and by /diagnostic (the re-check).
import { useEffect, useRef, useState } from "react";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { ExitButton } from "@/components/ui/ExitButton";
import { ProgressBar } from "@/components/ui/Progress";
import { Eyebrow } from "@/components/ui/v4";
import PracticeAnswer, { answerMode } from "@/components/practice/PracticeAnswer";
import PracticePicture, { hasPicture } from "@/components/practice/PracticePicture";
import { canSubmit } from "@/components/practice/keypad";
import { getSkill } from "@/data/skills";
import { uzDecimal } from "@/lib/format/uzNum";
import type { Expect } from "@/lib/ai/schema";
import { sx } from "@/i18n/uz-screens";
import { t } from "@/i18n/uz";
import { Main } from "@/components/ui/Landmark";

interface DProblem {
  index: number;
  total: number;
  skillId: string;
  q: string;
  kind: Expect["kind"];
  choices?: string[];
  prompt?: string;
}
export interface PlacementResult {
  weakCount: number;
  currentId: string | null;
  correct: number;
  total: number;
}

const post = (body: object) => fetch("/api/diagnostic", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export default function PlacementQuiz({ onDone, onExit }: { onDone: (r: PlacementResult) => void; onExit: () => void }) {
  const [p, setP] = useState<DProblem | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const started = useRef(false);

  const take = async (r: Response) => {
    if (!r.ok) return setErr(true);
    const j = (await r.json()) as { problem?: DProblem; done?: boolean } & Partial<PlacementResult>;
    if (j.done) return onDone({ weakCount: j.weakCount ?? 0, currentId: j.currentId ?? null, correct: j.correct ?? 0, total: j.total ?? 0 });
    if (j.problem) {
      setValue("");
      setP(j.problem);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void post({ action: "start" }).then(take, () => setErr(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async (answer: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await take(await post({ action: "answer", answer }));
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  const expect: Expect | null = p ? { kind: p.kind, answer: "?", choices: p.choices, prompt: p.prompt } : null;
  const mode = expect ? answerMode(expect) : null;
  const filled = mode === "keypad" ? canSubmit(value) : !!value.trim();
  const n = p?.total ?? 8;
  const i = p ? p.index + 1 : 1;

  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="placement">
      <header className="v4s-top">
        <ExitButton label={sx.placement.exit} onClick={onExit} tone="plain" />
        <ProgressBar value={p ? p.index : 0} max={n} tone="brand" label={sx.placement.progress} className="min-w-0 flex-1" />
        <span className="text-[15px] font-black text-mut" aria-hidden>
          {sx.placement.count(i, n)}
        </span>
      </header>
      <form
        className="v4s-body flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (filled) void send(value.trim());
        }}
      >
        <Eyebrow>{sx.placement.eyebrow}</Eyebrow>
        <h1 className="m-0 text-[24px] leading-tight font-black" data-testid="placement-q">
          {p ? uzDecimal(p.q) : err ? t.common.error : t.common.loading}
        </h1>
        {p && (
          <>
            {hasPicture(p.skillId, getSkill(p.skillId)?.section ?? "", p.q) && (
              <div className="v4s-card overflow-hidden p-2 shadow-none!">
                <PracticePicture skillId={p.skillId} section={getSkill(p.skillId)?.section ?? ""} q={p.q} compact />
              </div>
            )}
            {expect && <PracticeAnswer key={p.index} expect={expect} value={value} onChange={setValue} wrongs={[]} right={null} locked={busy} shake={false} onEnter={() => filled && void send(value)} />}
            <GhostButton tone="text" className="mx-auto" disabled={busy} onClick={() => void send("")} data-testid="placement-dont-know">
              {sx.placement.dontKnow}
            </GhostButton>
          </>
        )}
        <div className="v4s-foot -mx-5 mt-auto -mb-6">
          <MainButton tone="blue" type="submit" disabled={!p || busy || !filled}>
            {sx.onb.next}
          </MainButton>
        </div>
      </form>
    </Main>
  );
}
