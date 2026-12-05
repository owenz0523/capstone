// Run after npm run build with node --test tests/auth.mjs.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import next from "next";

test("production auth and invitation flow behind a proxy", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "ketchup-auth-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  process.env.NODE_ENV = "production";
  process.env.SESSION_SECRET = randomBytes(32).toString("hex");
  process.env.DATABASE_PATH = join(dir, "test.db");
  const db = new DatabaseSync(process.env.DATABASE_PATH);
  t.after(() => db.close());
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, password TEXT, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE)");
  const password = "fixture password";
  db.prepare("INSERT INTO users VALUES (1, ?, 'Host', '+15195550100')").run(password);

  const app = next({ dev: false });
  await app.prepare();
  t.after(() => app.close());
  const server = createServer(app.getRequestHandler());
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-forwarded-host": "ketchupapp.up.railway.app", "x-forwarded-proto": "https" };
  const post = async (route, fields, location, cookie = "") => {
    const res = await fetch(origin + "/api/auth/" + route, {
      method: "POST", headers: { ...headers, cookie }, body: new URLSearchParams(fields), redirect: "manual",
    });
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), location);
    return res.headers.get("set-cookie") ?? "";
  };
  const host = { phone: "5195550100", password };
  const session = await post("login", host, "/home");
  assert.match(session, /ketchup_session=/);
  db.prepare(`INSERT INTO events (code, host_id, title, duration_min, date_start, date_end, day_start_min, day_end_min)
              VALUES ('abc123', 1, 'Invitation fixture', 30, '2026-12-01', '2026-12-02', 540, 720)`).run();
  const path = "/e/abc123";
  const page = async (path, cookie = "") => {
    const res = await fetch(origin + path, { headers: { ...headers, cookie }, redirect: "manual" });
    assert.equal(res.status, 200);
    return res.text();
  };
  assert.match(await page("/home", session.split(";")[0]), /Invitation fixture/);
  assert.match(await page(path), /href="\/login\?next=%2Fe%2Fabc123"/);
  assert.match(await page(path, session.split(";")[0]), /href="\/e\/abc123"/);
  const guest = { name: "Guest", phone: "5195550101", password, next: path };
  const signedUp = await post("signup", guest, path);
  assert.match(signedUp, /HttpOnly/i);
  assert.match(signedUp, /Secure/i);
  assert.match(signedUp, /SameSite=lax/i);
  assert.match(await page(path, signedUp.split(";")[0]), /Invitation fixture/);
  const hashes = db.prepare("SELECT password_hash FROM users").all().map(row => row.password_hash);
  assert.equal(hashes.length, 2);
  assert.ok(hashes.every(hash => hash.startsWith("scrypt-v1$") && !hash.includes(password)));
  assert.notEqual(hashes[0], hashes[1]);
  await post("signup", guest, "/login?mode=signup&error=exists&next=%2Fe%2Fabc123");
  await post("signup", {}, "/login?mode=signup&error=missing&next=%2Fhome");
  assert.equal(await post("login", { ...guest, password: "incorrect" }, "/login?error=bad&next=%2Fe%2Fabc123"), "");
  assert.match(await post("logout", {}, "/", signedUp.split(";")[0]), /ketchup_session=;/);
  assert.match(await post("login", guest, path), /ketchup_session=/);
  for (const dest of ["https://other.invalid", "//other.invalid", "/\\other.invalid", "/..//other.invalid"]) {
    await post("login", { ...guest, next: dest }, "/home");
  }
});
