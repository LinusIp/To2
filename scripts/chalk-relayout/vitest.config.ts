// Runs the chalk re-layout script (relayout.run.ts) with the app's "@/" alias. See README.md here.
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "../../src") } },
  test: { include: ["scripts/chalk-relayout/*.run.ts"], root: path.resolve(import.meta.dirname, "../.."), environment: "node", testTimeout: 600_000 },
});
