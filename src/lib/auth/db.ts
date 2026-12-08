// Production database handle for src/lib/auth/**: the D1 binding after src/db/client.ts has bootstrapped the tables
// (including AUTH_DDL). Tests pass an in-memory SQLite with the same surface instead. Server-only.
import { getDb } from "@/db/client";
import { getEnv } from "@/lib/env";
import type { SqlDb } from "@/lib/progress/server";

export async function authDb(): Promise<SqlDb> {
  await getDb();
  return getEnv().DB as unknown as SqlDb;
}
