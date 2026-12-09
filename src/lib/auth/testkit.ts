// Test helper (imported by *.test.ts only): an in-memory SQLite (node:sqlite) built from the real migration files, behind the
// same prepare/bind/first/all/run/batch surface D1 has — the pattern of src/lib/progress/server.test.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { SqlDb, SqlStmt } from "@/lib/progress/server";

const root = path.resolve(__dirname, "../../..");
export const migration = (f: string) => readFileSync(path.join(root, "drizzle", f), "utf8");

export type TestDb = SqlDb & { raw: DatabaseSync };

export function sqlite(): TestDb {
  const raw = new DatabaseSync(":memory:");
  const stmt = (sql: string, args: unknown[] = []): SqlStmt => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async <T,>() => ((raw.prepare(sql).get(...(args as never[])) as T | undefined) ?? null),
    all: async <T,>() => ({ results: raw.prepare(sql).all(...(args as never[])) as T[] }),
    run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...(args as never[])).changes) } }),
  });
  return {
    raw,
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => {
      raw.exec("BEGIN");
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

/** A database with every migration applied (0000 … 0004). */
export function migratedDb(): TestDb {
  const db = sqlite();
  for (const f of ["0000_init.sql", "0001_ai_reports.sql", "0002_progress_v4.sql", "0003_drop_games.sql", "0004_accounts.sql"]) db.raw.exec(migration(f));
  // answer_log + credits_log exist only in the bootstrap (src/db/client.ts), not in a migration
  db.raw.exec("CREATE TABLE IF NOT EXISTS answer_log (id integer PRIMARY KEY AUTOINCREMENT, at integer NOT NULL, user_id text NOT NULL, skill text NOT NULL, tutor text NOT NULL, step integer NOT NULL, question text NOT NULL, cache_key text NOT NULL, source text NOT NULL, reason text NOT NULL, display text NOT NULL, segments integer NOT NULL, ms integer NOT NULL)");
  return db;
}

export function addUser(db: TestDb, id: string, o: { xp?: number; nickname?: string; character?: string; grade?: number; streak?: number; lastActive?: number; created?: number } = {}) {
  db.raw
    .prepare("INSERT INTO users (id, nickname, grade, character_id, xp, streak_days, last_active_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, o.nickname ?? "Mehmon", o.grade ?? 6, o.character ?? "blokbek", o.xp ?? 0, o.streak ?? 0, o.lastActive ?? 0, o.created ?? 0);
}
