"use client";
// v4 system screens (canvas page "system") + the lesson Loading card (page "learn"):
//   <LessonLoading tutorId/>  the lesson's own classroom painting (/stage/classroom-941.webp), blurred, behind a white card: tutor face, "Ziyo sinfxonaga kelyapti…",
//                             a "Bilasanmi?" fact and a green bar. To2-scene shows it while the stage loads.
//   <OfflineScreen/>          no internet: globe, the promise that downloaded lessons still work.
//   <AIErrorScreen/>          the tutor didn't hear: speak again / type the answer (for the lesson runner).
//   <AllDoneScreen/>          today's plan is done: review mistakes / back to the lessons.
//   <UpdateScreen/>           a newer app version is ready.
// All are full-screen, one primary (blue) button + one text button, art from public/ui.
import type { StageCast } from "@/components/stage/types";
import { useEffect, useState } from "react";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Progress";
import { Icon } from "@/components/ui/icons";
import { StateScreen, waveFull } from "./Frame";
import { tutorArt, v4Tutor } from "./art";
import { brand } from "@/config/brand";
import { getCharacter } from "@/config/characters";
import { sx } from "@/i18n/uz-screens";
import { Main } from "@/components/ui/Landmark";

type Act = { label: string; href?: string; onClick?: () => void };
const primary = (a?: Act) => a && <MainButton tone="blue" href={a.href} onClick={a.onClick}>{a.label}</MainButton>;
const secondary = (a?: Act) =>
  a && (
    <GhostButton tone="text" block href={a.href} onClick={a.onClick}>
      {a.label}
    </GhostButton>
  );

export function LessonLoading({ tutorId, cast, progress }: { tutorId?: string | null; /** a fixed lesson tutor (speaking-buddy): his name + face */ cast?: StageCast; /** 0–100; omit for a slow fake fill */ progress?: number }) {
  const id = v4Tutor(tutorId);
  const name = cast?.name ?? getCharacter(id).name;
  const [fake, setFake] = useState(15);
  const [fact] = useState(() => sx.loading.facts[Math.floor(Math.random() * sx.loading.facts.length)]);
  useEffect(() => {
    if (progress != null) return;
    const t = setInterval(() => setFake((v) => Math.min(92, v + (95 - v) * 0.12)), 300);
    return () => clearInterval(t);
  }, [progress]);
  return (
    <Main className="fixed inset-0 z-40 grid place-items-center overflow-hidden bg-ground-2 px-6" data-testid="lesson-loading" aria-busy="true">
      <img src="/stage/classroom-941.webp" alt="" width={941} height={1672} className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl" />
      <div className="relative w-full max-w-[340px] rounded-[24px] border-2 border-line bg-card px-5 pt-6 pb-5 text-center shadow-[0_6px_0_var(--color-line)]">
        <img src={cast?.art.face ?? tutorArt(id, "idle_face")} alt="" width={72} height={72} className="v4-avatar mx-auto" style={{ width: 72, height: 72 }} />
        <h1 className="m-0 mt-3 text-[20px] font-black" role="status">
          {sx.loading.coming(name)}
        </h1>
        <p className="m-0 mt-1.5 text-[13px] font-bold text-mut">{fact}</p>
        <ProgressBar value={progress ?? fake} label={sx.loading.coming(name)} height={12} className="mt-4" />
      </div>
    </Main>
  );
}

export function OfflineScreen({ lessons, retry }: { lessons?: Act; retry?: Act }) {
  return (
    <StateScreen
      testId="offline"
      art={
        <span className="grid h-[150px] w-[150px] place-items-center rounded-pill bg-ground-2 text-ink-2" aria-hidden>
          <Icon name="globe" size={72} strokeWidth={2.2} />
        </span>
      }
      title={sx.system.offlineTitle}
      text={sx.system.offlineText}
      primary={primary(lessons ?? { label: sx.system.offlineLessons, href: "/fan/matematika" })}
      secondary={secondary(retry ?? { label: sx.system.retry, onClick: () => window.location.reload() })}
    />
  );
}

/**
 * The tutor couldn't hear / answer. `title` / `text` override the default "didn't hear" copy (the lesson says why:
 * STT, timeout, offline, LLM); `back` adds a third action ("Darsga qaytish": the lesson goes on where it paused).
 */
export function AIErrorScreen({ tutorId, cast, speak, type, back, title, text }: { tutorId?: string | null; cast?: StageCast; speak: Act; type: Act; back?: Act; title?: string; text?: string }) {
  const id = v4Tutor(tutorId);
  return (
    <StateScreen
      testId="ai-error"
      art={<img src={cast?.art.think ?? tutorArt(id, "think1")} alt="" width={200} height={200} className="h-[200px] w-auto" />}
      title={title ?? sx.system.aiTitle(cast?.name ?? getCharacter(id).name)}
      text={text ?? sx.system.aiText}
      primary={primary(speak)}
      secondary={
        back ? (
          <>
            {secondary(type)}
            <GhostButton tone="text" block href={back.href} onClick={back.onClick} data-testid="ai-error-back">
              {back.label}
            </GhostButton>
          </>
        ) : (
          secondary(type)
        )
      }
    />
  );
}

export function AllDoneScreen({ tutorId, review, lessons }: { tutorId?: string | null; review?: Act; lessons?: Act }) {
  return (
    <StateScreen
      testId="all-done"
      art={<img src={tutorArt(v4Tutor(tutorId), "thumbs_half")} alt="" width={200} height={200} className="h-[200px] w-auto" />}
      title={sx.system.doneTitle}
      text={sx.system.doneText}
      primary={primary(review ?? { label: sx.system.toReview, href: "/review" })}
      secondary={secondary(lessons ?? { label: sx.system.toLessons, href: "/fan/matematika" })}
    />
  );
}

export function UpdateScreen({ tutorId, update }: { tutorId?: string | null; update: Act }) {
  return (
    <StateScreen
      testId="update"
      art={<img src={waveFull(v4Tutor(tutorId))} alt="" width={150} height={200} className="h-[200px] w-auto" />}
      title={sx.system.updateTitle}
      text={sx.system.updateText(brand.name)}
      primary={primary(update)}
    />
  );
}
