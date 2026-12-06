import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirectAfterPost } from "./redirect";
import { getUser, type User } from "./store";

const COOKIE = "ketchup_session";
const GUEST_COOKIE = "ketchup_guest";
const YEAR = 60 * 60 * 24 * 365;

const secret = () => process.env.SESSION_SECRET ?? "dev-only-secret-change-me";
const sign = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");

function signSession(userId: number): string {
  const v = String(userId);
  return `${v}.${sign(v)}`;
}

function verifySession(token: string | undefined): number | null {
  if (!token) return null;
  const [v, sig] = token.split(".");
  if (!v || !sig) return null;
  const expected = sign(v);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const id = Number(v);
  return Number.isInteger(id) ? id : null;
}

/** Redirects after sign-in or sign-up with the session cookie set. */
export function redirectSignedIn(userId: number, next: string) {
  const res = redirectAfterPost(next);
  res.cookies.set(COOKIE, signSession(userId), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: YEAR, secure: process.env.NODE_ENV === "production",
  });
  return res;
}

export function redirectSignedOut() {
  const res = redirectAfterPost("/");
  res.cookies.delete(COOKIE);
  return res;
}

export async function currentUser(): Promise<User | null> {
  const id = verifySession((await cookies()).get(COOKIE)?.value);
  return id ? getUser(id) : null;
}

/** Identify the viewer for per-event responses: signed-in user, else an anonymous browser token. */
export async function viewer(opts: { create?: boolean } = {}) {
  const jar = await cookies();
  const user = await currentUser();
  let guest = jar.get(GUEST_COOKIE)?.value ?? null;
  if (!user && !guest && opts.create) {
    guest = crypto.randomBytes(12).toString("base64url");
    jar.set(GUEST_COOKIE, guest, { httpOnly: true, sameSite: "lax", path: "/", maxAge: YEAR });
  }
  const ownerKey = user ? `u:${user.id}` : guest ? `g:${guest}` : null;
  return { user, ownerKey };
}
