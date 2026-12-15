import { describe, expect, it } from "vitest";
import { androidBrowserLink, inAppBrowser } from "./inAppBrowser";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A155F Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";

describe("in-app browsers", () => {
  it("knows Instagram and Facebook on Android and iPhone", () => {
    expect(inAppBrowser(`${ANDROID} Instagram 360.0.0.30.109 Android`, 5)).toEqual({ app: "meta", ios: false });
    expect(inAppBrowser(`${IPHONE} Mobile/22B83 Instagram 360.0.0.30.109 (iPhone15,2; iOS 18_1)`, 5)).toEqual({ app: "meta", ios: true });
    expect(inAppBrowser(`${IPHONE} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.0.0]`, 5)).toEqual({ app: "meta", ios: true });
  });
  it("knows any other Android app's built-in browser", () => {
    expect(inAppBrowser(ANDROID, 5)).toEqual({ app: "other", ios: false });
  });
  it("leaves real browsers and the installed iPhone web app alone", () => {
    expect(inAppBrowser(ANDROID.replace("; wv", "").replace("Version/4.0 ", ""), 5)).toBeNull();
    expect(inAppBrowser(`${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`, 5)).toBeNull();
    expect(inAppBrowser(`${IPHONE} Mobile/15E148`, 5)).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBeNull();
  });
  it("builds the Android link to the phone's own browser", () => {
    const l = androidBrowserLink("https://buddyapp.uz/kirish");
    expect(l.startsWith("intent://buddyapp.uz/kirish#Intent;scheme=https;")).toBe(true);
    expect(l).toContain("S.browser_fallback_url=https%3A%2F%2Fbuddyapp.uz%2Fkirish;end");
  });
});
