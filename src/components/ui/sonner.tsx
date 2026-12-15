"use client";
// shadcn/ui's Sonner component (https://ui.shadcn.com/docs/components/sonner) in Buddy's tokens. Mounted once, in
// <TabShell>. Call toast() from ./Toast, not from "sonner", so tone, length and screen-reader roles stay the same.
// Place: above the dock on phones; bottom right from 600 px; a screen with its own bottom bar raises it with --toast-bottom.
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="toaster group"
      visibleToasts={3}
      offset={{ bottom: "var(--toast-bottom, 24px)", right: 24 }}
      mobileOffset={{ bottom: "calc(var(--tabbar-h, 104px) + 12px)", left: 16, right: 16 }}
      icons={{
        success: <CircleCheckIcon className="size-5 text-success" aria-hidden />,
        info: <InfoIcon className="size-5 text-ink-2" aria-hidden />,
        // amber, never red (Buddy-DESIGN.md)
        error: <TriangleAlertIcon className="size-5 text-wrong" aria-hidden />,
      }}
      style={
        {
          "--normal-bg": "var(--color-card)",
          "--normal-text": "var(--color-ink)",
          "--normal-border": "var(--color-edge)",
          "--border-radius": "18px",
          fontFamily: "var(--font-text)",
        } as CSSProperties
      }
      toastOptions={{ classNames: { toast: "gap-2.5! px-4! py-3.5!", title: "text-small! font-extrabold! leading-snug!" } }}
      {...props}
    />
  );
}
