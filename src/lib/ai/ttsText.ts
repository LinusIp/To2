// The text the voice gets (TTS) and the audio cache is keyed by. Lesson text uses the typographic apostrophe ‘
// (o‘, g‘ — script v4.1); TTS and every cache key use the ASCII ' so a ‘ line and its ASCII twin are ONE cache entry
// (no new VoiceLab credits, the same pronunciation). Captions keep the original text.
// Same mapping as speechText() in src/lib/lesson/script.ts (ttsText.test.ts keeps them equal); kept here without
// that import so the browser's audio player doesn't pull the lesson-script schema in.
export function ttsText(text: string): string {
  return text.replace(/[‘’ʻʼ`]/g, "'").trim();
}
