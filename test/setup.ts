import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "@/db/schema";

const migrationsFolder = path.resolve(import.meta.dirname, "../drizzle");

/**
 * Creates a fresh, isolated in-memory SQLite database for a test.
 *
 * Applies the same Drizzle migrations as the real database, so the test
 * schema cannot drift from production. Mock the app database in a test with:
 *
 *   vi.mock("@/db", () => ({ getDb: () => testDb }));
 */
export function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");

  const testDb = drizzle(sqlite, { schema });
  migrate(testDb, { migrationsFolder });

  return testDb;
}

export type TestDb = ReturnType<typeof createTestDb>;
