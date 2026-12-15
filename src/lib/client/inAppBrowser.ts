// Apps like Instagram open links in their own built-in browser. Google refuses to sign in there ("disallowed_useragent"),
// so the sign-in screen offers the way out instead of a Google button that fails (Instagram ad, 15 Dec 2026).
// Not the Capacitor Android app: that one is isNativeApp() in ./auth and has no sign-in at all.
import { isIosUA } from "./install";

/** meta = Instagram / Facebook / Messenger / Threads; other = any other app's built-in browser; null = a real browser */
export type InAppBrowser = { app: "meta" | "other"; ios: boolean } | null;

const META = /Instagram|FBAN|FBAV|FB_IAB|Barcelona/;
/** named apps, plus every Android WebView ("; wv)"). An iPhone WebView can't be told from an installed web app: names only. */
const OTHER = /BytedanceWebview|musical_ly|TikTok|Telegram-|\bLine\/|Snapchat|; wv\)/;

/** pure: which built-in browser this user agent is */
export function inAppBrowser(ua: string, touchPoints = 0): InAppBrowser {
  const app = META.test(ua) ? "meta" : OTHER.test(ua) ? "other" : null;
  return app && { app, ios: isIosUA(ua, touchPoints) };
}

export function inAppBrowserNow(): InAppBrowser {
  return typeof navigator === "undefined" ? null : inAppBrowser(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}

/** pure: an Android link that hands `url` (https) to the phone's own browser */
export function androidBrowserLink(url: string): string {
  const u = new URL(url);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}
