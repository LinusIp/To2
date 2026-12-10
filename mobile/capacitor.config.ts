// To2 Android shell: loads the production site. The URL lives ONCE in ../production.json (the release
// script reads the same file); CI checks that <url>/version answers before building.
import type { CapacitorConfig } from "@capacitor/cli";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const { url } = JSON.parse(readFileSync(join(__dirname, "..", "production.json"), "utf8")) as { url: string };

const config: CapacitorConfig = {
  appId: "uz.to2.app",
  appName: "Buddy",
  webDir: "www",
  server: {
    url,
    // shown when the site can't be loaded (no internet): bundled page in www/
    errorPath: "offline.html",
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#fbf8f2", // v5 paper: behind the site until it paints (status bar follows theme-color)
  },
};

export default config;
