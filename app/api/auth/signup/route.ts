import type { NextRequest } from "next/server";
import { redirectAfterPost, safeNext } from "@/lib/redirect";
import { normalizePhone } from "@/lib/phone";
import { sessionCookie } from "@/lib/session";
import { createUser } from "@/lib/store";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const name = String(form.get("name") ?? "").trim();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));
  const back = (error: string) =>
    redirectAfterPost(`/login?mode=signup&error=${error}&next=${encodeURIComponent(next)}`);

  if (!name || !phone || !password) return back("missing");
  const user = await createUser(name, phone, password);
  if (!user) return back("exists");

  const res = redirectAfterPost(next);
  const c = sessionCookie(user.id);
  res.cookies.set(c.name, c.value, c.options);
  return res;
}
