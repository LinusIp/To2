"use client";
// "Buddy'ni telefoningizga o'rnating" on Dunyo (home), under today's lesson. A white card with a small teal button, so the
// hero's black pill stays the screen's one main action. Chrome: opens the browser's install dialog. iPhone: how to add it
// from Safari's share menu. Hidden in the Android app, once installed, and for 7 days after «Keyinroq». Logic: lib/client/install.ts
import { useEffect, useState } from "react";
import { currentInstallMode, INSTALL_EVENT, promptInstall, snoozeInstall, type InstallMode } from "@/lib/client/install";
import { home as S } from "@/i18n/uz-v5-home";

export default function InstallCard() {
  const [mode, setMode] = useState<InstallMode>("none");
  useEffect(() => {
    const sync = () => setMode(currentInstallMode());
    sync();
    addEventListener(INSTALL_EVENT, sync);
    return () => removeEventListener(INSTALL_EVENT, sync);
  }, []);
  if (mode === "none") return null;
  const later = () => {
    snoozeInstall();
    setMode("none");
  };
  return (
    <section className="v5-bento h5-install" data-tone="white" aria-labelledby="h5-install-t" data-testid="install-card">
      <img src="/app/icon-192.png" width={56} height={56} alt="" className="h5-install-icon" />
      <div className="h5-install-body">
        <h2 id="h5-install-t">{S.install.title}</h2>
        <p>{mode === "ios" ? S.install.ios : S.install.text}</p>
        <div className="h5-install-acts">
          {mode === "prompt" && (
            <button
              type="button"
              className="h5-install-go ui-ring"
              onClick={() => void promptInstall().then(() => setMode(currentInstallMode()))}
              data-testid="install-go"
            >
              {S.install.cta}
            </button>
          )}
          <button type="button" className="h5-install-later ui-ring" onClick={later} data-testid="install-later">
            {S.install.later}
          </button>
        </div>
      </div>
    </section>
  );
}
