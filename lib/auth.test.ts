import { expect, it } from "vitest";
import { hashPassword, matchesPassword } from "./password";
import { redirectAfterPost, safeNext } from "./redirect";
import { authenticate, createUser } from "./store";
import { useTestDb } from "./test-db";

useTestDb();

it("stores salted hashes and checks passwords", async () => {
  const [a, b] = [await hashPassword("secret"), await hashPassword("secret")];
  expect(a).toMatch(/^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  expect(a).not.toContain("secret");
  expect(a).not.toBe(b);
  expect(await matchesPassword("secret", a)).toBe(true);
  expect(await matchesPassword("wrong", a)).toBe(false);
  expect(await matchesPassword("secret", "secret")).toBe(false);
});

it("signs people up once per phone number and logs them in", async () => {
  const user = await createUser("Guest", "+15195550101", "pw");
  expect(user).toMatchObject({ name: "Guest", phone: "+15195550101" });
  expect(await createUser("Again", "+15195550101", "pw")).toBeNull();
  expect(await authenticate("+15195550101", "pw")).toMatchObject({ id: user!.id });
  expect(await authenticate("+15195550101", "nope")).toBeNull();
  expect(await authenticate("+15195550999", "pw")).toBeNull();
});

it("only redirects to local paths, using relative locations that survive proxies", () => {
  for (const bad of ["https://other.invalid", "//other.invalid", "/\\other.invalid", "/..//other.invalid", "", undefined]) {
    expect(safeNext(bad)).toBe("/home");
  }
  expect(safeNext("/e/abc?invite=x#top")).toBe("/e/abc?invite=x#top");
  const res = redirectAfterPost("/e/abc");
  expect(res.status).toBe(303);
  expect(res.headers.get("location")).toBe("/e/abc");
});
