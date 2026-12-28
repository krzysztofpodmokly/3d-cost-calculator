import "server-only";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const databasePath = process.env.DATABASE_URL ?? "data.db";

type Db = ReturnType<typeof drizzle<typeof schema>>;

/** What a `getDb().transaction()` callback receives. */
export type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

// Cache on globalThis so Next.js hot reloads in dev reuse a single connection
// instead of opening a new one on every module re-evaluation.
const globalForDb = globalThis as unknown as {
  sqlite?: Database.Database;
  db?: Db;
};

export function getSqlite(): Database.Database {
  if (!globalForDb.sqlite) {
    const sqlite = new Database(databasePath);
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    globalForDb.sqlite = sqlite;
  }
  return globalForDb.sqlite;
}

// The connection is opened lazily on first use, not at import time.
export function getDb(): Db {
  if (!globalForDb.db) {
    globalForDb.db = drizzle(getSqlite(), { schema });
  }
  return globalForDb.db;
}
