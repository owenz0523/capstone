import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, vi } from "vitest";
import { db } from "./db";

const connection = globalThis as typeof globalThis & { __ketchupDb?: ReturnType<typeof db> };

/** Close the shared connection so the next db() call reopens the file. */
export function reopen() {
  connection.__ketchupDb?.close();
  delete connection.__ketchupDb;
}

/** Point the app at a throwaway database for the current test file, with a host user (id 1). */
export function useTestDb() {
  const dir = mkdtempSync(join(tmpdir(), "ketchup-test-"));
  beforeAll(() => {
    vi.stubEnv("DATABASE_PATH", join(dir, "test.db"));
    db().prepare("INSERT INTO users (id, name, phone, password_hash) VALUES (1, 'Host', '123', 'x')").run();
  });
  afterAll(() => {
    reopen();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });
}
