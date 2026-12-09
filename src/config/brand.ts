// The product name lives ONLY here and in src/i18n/uz.ts — the team will rename it.
// (Code identifiers, URLs, package names, the worker, D1 bindings and the x-to2-commit header keep "to2".)
export const brand = {
  name: "Buddy",
  shortName: "Buddy",
  /** wordmark split: "Bud" + "dy" (v5: the second part in teal-ink) */
  wordmark: ["Bud", "dy"] as const,
  tagline: "Har bir fan — bir shahar. Har bir topshiriq — bir bino.",
  /** header of the towns picker (feat/roadmap reads it on merge) */
  townsHeader: "Buddy — shaharni o'qib quring!",
  /** nickname stored when the learner leaves it empty (never shown as "Salom, Mehmon!") */
  guestName: "Mehmon",
  themeColor: "#fbf8f2", // = paper (tokens.ts color.paper)
} as const;

export const GUEST_NAME = brand.guestName;
