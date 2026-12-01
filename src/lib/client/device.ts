"use client";
// The two device-local helpers left after the v4 progress data moved to the server (src/lib/progress/client.ts):
//   joinedAt()        when this learner started on this device (Profil "Noyabr 2026 dan beri"; not stored server-side yet)
//   checkForUpdate()  a newer app build — To2-native fills it (store / version endpoint); null today
import { readPref, writePref } from "./prefs";

export function joinedAt(): Date {
  let v = readPref("joined", "");
  if (!v) {
    v = new Date().toISOString();
    writePref("joined", v);
  }
  return new Date(v);
}

export async function checkForUpdate(): Promise<{ version: string; url?: string } | null> {
  return null;
}
