// The real container of a recording, read from its first bytes. A MediaRecorder may report an empty mimeType (old
// WebViews, Safari when no type was asked for): then an mp4 / ogg clip must not be labelled "audio/webm".

/** "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/wav", or null when the bytes are not one of them */
export function sniffAudioMime(head: Uint8Array): string | null {
  const at = (i: number, ...b: number[]) => b.every((x, k) => head[i + k] === x);
  if (at(0, 0x1a, 0x45, 0xdf, 0xa3)) return "audio/webm"; // EBML (webm / matroska)
  if (at(0, 0x4f, 0x67, 0x67, 0x53)) return "audio/ogg"; // "OggS"
  if (at(4, 0x66, 0x74, 0x79, 0x70)) return "audio/mp4"; // "....ftyp"
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x41, 0x56, 0x45)) return "audio/wav"; // "RIFF....WAVE"
  return null;
}

/** the file name extension VoiceLab expects for a mime type */
export function audioExt(mime: string): string {
  const m = mime.toLowerCase();
  return m.includes("mp4") || m.includes("m4a") || m.includes("aac") ? "m4a" : m.includes("ogg") ? "ogg" : m.includes("wav") ? "wav" : "webm";
}

/** the container type without codec parameters ("audio/webm;codecs=opus" → "audio/webm") */
export const baseMime = (mime: string) => mime.split(";")[0].trim().toLowerCase();
