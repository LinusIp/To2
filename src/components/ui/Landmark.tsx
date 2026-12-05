"use client";
// ONE <main> per page. The app chrome (TabShell's Chrome: sidebar / tab bar routes) already wraps the page in <main>,
// while full-screen frames (StepFrame, StateScreen, the system screens, a few pages) need their own on routes with no
// chrome (onboarding, practice, qulaylik). <Main> renders a <main> only when it is not inside one already, otherwise a
// plain <div> with the same props, so a frame never nests a main in a main (axe landmark-main-is-top-level).
import { createContext, useContext, type HTMLAttributes } from "react";

const InMain = createContext(false);

export function Main({ children, ...rest }: HTMLAttributes<HTMLElement> & { "data-testid"?: string }) {
  const inside = useContext(InMain);
  if (inside) return <div {...rest}>{children}</div>;
  return (
    <main {...rest}>
      <InMain.Provider value={true}>{children}</InMain.Provider>
    </main>
  );
}
