// Which flat topic picture (TopicArt) a skill section gets. Pure, so vitest can check it without JSX.
// Order matters: "O'nli kasrlar" before "kasr", "Manfiy sonlar" / "Bo'linish" before plain "son".

export type Kind = "fraction" | "decimal" | "percent" | "negative" | "division" | "expression" | "equation" | "geometry" | "coordinates" | "number" | "physics" | "english" | "book";

export function topicKind(text: string): Kind {
  const s = text.toLowerCase();
  if (/o'nli|o‘nli|decimal/.test(s)) return "decimal";
  if (/kasr/.test(s)) return "fraction";
  if (/foiz/.test(s)) return "percent";
  if (/manfiy|butun son/.test(s)) return "negative";
  if (/bo'linish|bo‘linish|ekuk|ekub|bo'luvchi|bo‘luvchi|karrali/.test(s)) return "division";
  if (/koordinat|grafik/.test(s)) return "coordinates";
  if (/tenglama|tengsizlik/.test(s)) return "equation";
  if (/ifoda|harfiy|algebra/.test(s)) return "expression";
  if (/geometr|perimetr|yuz|burchak|shakl/.test(s)) return "geometry";
  if (/son/.test(s)) return "number";
  if (/tezlik|kuch|harakat|fizik|energiya|massa|modda|bosim|quvvat/.test(s)) return "physics";
  if (/ingliz|english|to be|present|past|verb/.test(s)) return "english";
  return "book";
}
