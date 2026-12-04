"use client";
// "Takrorlash" (design v4 Review). The queue is on the server (src/lib/progress: every missed /api/answer with its
// question is queued; a miss comes back in 10 min, then +1/+3/+7 days). The list: the tutor's bubble, the questions due
// today (what you said · the right answer) and the amber "Takrorlashni boshlash". The run happens here: each question
// with the keypad / a text field, checked by answerReview() (server, mathjs) → a green or amber sheet → the next one →
// "Takrorlash tugadi!". Loading → skeleton; nothing due → when the next ones come back; offline → a friendly line.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MainButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { Eyebrow, FeedbackSheet, LessonHeader, ScreenHeader } from "@/components/ui/v4";
import PracticeAnswer, { answerMode } from "@/components/practice/PracticeAnswer";
import { canSubmit } from "@/components/practice/keypad";
import { StateScreen, TutorSays } from "@/components/screens/Frame";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { answerReview, getReview, type ReviewAnswerResult, type ReviewItemView, type ReviewList } from "@/lib/progress/client";
import { uzDecimal } from "@/lib/format/uzNum";
import type { Expect } from "@/lib/ai/schema";
import { sx } from "@/i18n/uz-screens";

/** the answer area for a stored answer: a number or a fraction → the keypad, anything else → a text field */
function expectOf(answer: string): Expect {
  const a = answer.trim();
  if (/^[−-]?\d+([.,]\d+)?$/.test(a)) return { kind: "number", answer: a };
  if (/^[−-]?\d+\s*\/\s*\d+$/.test(a)) return { kind: "fraction", answer: a };
  return { kind: "expression", answer: a };
}
const showQ = (q: string) => uzDecimal(q.replace(/\s*=\s*\?$/, ""));

export default function ReviewPage() {
  const router = useRouter();
  const { user, load } = useMe();
  const [list, setList] = useState<ReviewList | null | undefined>(undefined);
  const [run, setRun] = useState<ReviewItemView[] | null>(null);
  useEffect(() => {
    void load();
    void getReview().then(setList);
  }, [load]);
  const tutor = v4Tutor(user?.characterId);
  const back = () => (history.length > 1 ? router.back() : router.push("/profile"));

  if (run) return <ReviewRun items={run} tutor={tutor} onExit={() => setRun(null)} onDone={() => router.replace("/home")} />;

  const items = list?.today ?? [];
  const bubble = list === undefined ? sx.review.loading : list === null ? sx.review.offline : items.length ? sx.review.intro(items.length) : list.later ? sx.review.later(list.later) : sx.review.empty;
  return (
    <div className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="review">
      <ScreenHeader title={sx.review.title} back={back} className="sticky top-0 z-20 bg-ground" />
      <div className="v4s-body">
        <TutorSays face={tutorArt(tutor, "idle_face")} name={getCharacter(tutor).name} size={60}>
          {bubble}
        </TutorSays>
        <ul className="m-0 mt-6 flex list-none flex-col gap-3 p-0" aria-busy={list === undefined}>
          {list === undefined && [0, 1, 2].map((i) => <li key={i}><Skeleton className="h-[72px] w-full rounded-tile" /></li>)}
          {items.map((it) => (
            <li key={it.id} className="v4s-card flex items-center gap-3.5 px-4 py-3.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-wrong-soft text-wrong-ink" aria-hidden>
                <Icon name="back" size={18} strokeWidth={3} />
              </span>
              <span className="min-w-0">
                <b className="block truncate text-[17px] font-black">{showQ(it.q)}</b>
                <span className="block text-[13px] font-extrabold text-wrong-ink">{sx.review.said(uzDecimal(it.given || "—"), uzDecimal(it.answer))}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {items.length > 0 ? (
        <footer className="v4s-foot plain">
          <MainButton tone="amber" icon={<Icon name="target" size={20} />} onClick={() => setRun(items)} data-testid="review-start">
            {sx.review.start}
          </MainButton>
        </footer>
      ) : (
        list !== undefined && (
          // nothing to review (or offline): never a dead end — the one primary action goes on to the lessons (B P1-4)
          <footer className="v4s-foot plain">
            <MainButton href="/fan/matematika" data-testid="review-to-lessons">
              {sx.review.toLessons}
            </MainButton>
          </footer>
        )
      )}
    </div>
  );
}

function ReviewRun({ items, tutor, onExit, onDone }: { items: ReviewItemView[]; tutor: string; onExit: () => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ReviewAnswerResult | null>(null);
  const [right, setRight] = useState(0);
  const [err, setErr] = useState(false);
  const it = items[i];

  if (!it)
    return (
      <StateScreen
        testId="review-done"
        art={<img src={tutorArt(tutor, "cheer_half")} alt="" width={220} height={210} className="h-[210px] w-auto" />}
        title={sx.review.doneTitle}
        text={sx.review.doneText(right, items.length)}
        primary={<MainButton onClick={onDone}>{sx.practice.next}</MainButton>}
      />
    );

  const expect = expectOf(it.answer);
  const mode = answerMode(expect);
  const filled = mode === "keypad" ? canSubmit(value) : !!value.trim();
  const check = async () => {
    if (!filled || busy || res) return;
    setBusy(true);
    setErr(false);
    const r = await answerReview(it.id, value.trim(), crypto.randomUUID());
    setBusy(false);
    if (!r) return setErr(true); // offline: the answer stays, try again
    if (r.unreadable) return;
    setRes(r);
    if (r.correct) setRight((n) => n + 1);
  };
  const next = () => {
    setRes(null);
    setValue("");
    setI((n) => n + 1);
  };

  return (
    <div className="v4s-screen mx-auto w-full max-w-2xl" data-testid="review-run">
      <LessonHeader value={((i + (res ? 1 : 0)) / items.length) * 100} label={sx.review.title} onExit={onExit} exitLabel={sx.review.exit} />
      <form
        className="v4s-body flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <Eyebrow tone="purple">
          {sx.review.title} · {sx.review.count(i + 1, items.length)}
        </Eyebrow>
        <h1 className="m-0 text-[26px] font-black" data-testid="review-q">
          {uzDecimal(it.q)}
        </h1>
        <p className="m-0 text-[13px] font-extrabold text-mut">{it.skillTitle}</p>
        <PracticeAnswer key={it.id} expect={expect} value={value} onChange={setValue} wrongs={res && !res.correct ? [value] : []} right={res ? uzDecimal(res.answer) : null} locked={busy || !!res} shake={!!res && !res.correct} onEnter={() => void check()} />
        {err && (
          <p role="alert" className="m-0 text-[14px] font-extrabold text-wrong-ink">
            {sx.review.offline}
          </p>
        )}
      </form>
      <div className="sticky bottom-0 z-10">
        {res ? (
          res.correct ? (
            <FeedbackSheet kind="right" title={sx.review.right} detail={res.done ? sx.review.rightDone : sx.review.rightLater} action={{ label: sx.practice.next, onClick: next }} />
          ) : (
            <FeedbackSheet kind="wrong" avatar={<img src={tutorArt(tutor, "idle_face")} alt="" width={44} height={44} className="h-11 w-11 object-cover" />} title={sx.review.wrong(uzDecimal(res.answer))} detail={sx.review.wrongLater} action={{ label: sx.practice.gotIt, onClick: next }} />
          )
        ) : (
          <footer className="v4s-foot">
            <MainButton onClick={() => void check()} disabled={!filled || busy}>
              {sx.review.check}
            </MainButton>
          </footer>
        )}
      </div>
    </div>
  );
}
