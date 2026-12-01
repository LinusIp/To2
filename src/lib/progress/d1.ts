// Production database handle for src/lib/progress/server.ts: the D1 binding, after src/db/client.ts has bootstrapped
// the tables. Server-only (imports cloudflare:workers through getEnv).
import { getDb } from "@/db/client";
import { getEnv } from "@/lib/env";
import type { SqlDb } from "./server";

export async function progressDb(): Promise<SqlDb> {
  await getDb();
  return getEnv().DB as unknown as SqlDb;
}

/**
 * Run a progress hook after the main write succeeded. Progress is secondary to the answer itself:
 * a failure is logged and the request carries on (same rule as src/lib/server/store.ts).
 */
export async function safely<T>(what: string, fn: (db: SqlDb) => Promise<T>): Promise<T | null> {
  try {
    return await fn(await progressDb());
  } catch (e) {
    console.warn(`[progress] ${what} failed`, (e as Error).message);
    return null;
  }
}
