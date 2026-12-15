// Tells the server that a lesson was opened / finished (POST /api/lesson): the "lessons finished" count, the badges
// «Birinchi dars» and «Bilimdon», the finish bonus and the daily activity all come from it. Never throws: a lost
// network must not break a lesson.

async function post(skillId: string, finished: boolean): Promise<{ ok: boolean; xp?: number } | null> {
  try {
    const r = await fetch("/api/lesson", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ skillId, finished }),
      keepalive: true, // the learner may leave the page right away
    });
    return r.ok ? ((await r.json()) as { ok: boolean; xp?: number }) : null;
  } catch {
    return null;
  }
}

/** A bundled lesson was opened (a generated one is recorded by /api/tutor when its steps are fetched). */
export const logLessonStart = (skillId: string) => post(skillId, false);

/** The lesson was played to its end → the finish bonus the server gave; null = the server didn't answer. */
export async function logLessonFinish(skillId: string): Promise<number | null> {
  return (await post(skillId, true))?.xp ?? null;
}
