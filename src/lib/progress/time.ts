// Calendar days in Asia/Tashkent. Pure.
//
// Every "day" in the progress layer (streak, daily goal, week chart, review due dates) is a Tashkent calendar day,
// computed on the SERVER from the server clock. The device's time zone and clock are never used, so a learner whose
// phone switches time zone (travel, wrong settings) keeps the same day boundaries and cannot lose or fake a streak.
// Uzbekistan has had a fixed UTC+5 offset with no daylight saving since 1992, so a constant is exact and costs no Intl.

export const TASHKENT_OFFSET_MS = 5 * 3600_000;
export const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" */
export type DayKey = string;

/** Days since 1970-01-01 in Tashkent. */
export const dayNumber = (ms: number): number => Math.floor((ms + TASHKENT_OFFSET_MS) / DAY_MS);

export const keyOfNumber = (n: number): DayKey => new Date(n * DAY_MS).toISOString().slice(0, 10);

export const numberOfKey = (k: DayKey): number => Math.round(Date.parse(`${k}T00:00:00Z`) / DAY_MS);

/** Tashkent calendar day of a timestamp. */
export const dayKey = (ms: number): DayKey => keyOfNumber(dayNumber(ms));

/** UTC ms of 00:00 Tashkent on that day. */
export const dayStartMs = (k: DayKey): number => numberOfKey(k) * DAY_MS - TASHKENT_OFFSET_MS;

export const addDays = (k: DayKey, n: number): DayKey => keyOfNumber(numberOfKey(k) + n);

/** b − a in whole days. */
export const diffDays = (a: DayKey, b: DayKey): number => numberOfKey(b) - numberOfKey(a);

/** 0 = Monday … 6 = Sunday (the mockups' "Du Se Ch Pa Ju Sh Ya"). */
export const weekdayIndex = (k: DayKey): number => (new Date(`${k}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Monday of the week that contains `k`. */
export const weekStart = (k: DayKey): DayKey => addDays(k, -weekdayIndex(k));

/** The 7 days Mon..Sun of the week that contains `k`. */
export const weekDays = (k: DayKey): DayKey[] => {
  const mon = weekStart(k);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
};
