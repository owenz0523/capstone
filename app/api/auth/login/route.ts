import type { NextRequest } from "next/server";
import { redirectAfterPost, safeNext } from "@/lib/redirect";
import { normalizePhone } from "@/lib/phone";
import { sessionCookie } from "@/lib/session";
import { authenticate } from "@/lib/store";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const next = safeNext(String(form.get("next") ?? ""));
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const user = phone ? await authenticate(phone, String(form.get("password") ?? "")) : null;
  if (!user) {
    return redirectAfterPost(`/login?error=bad&next=${encodeURIComponent(next)}`);
  }
  const res = redirectAfterPost(next);
  const c = sessionCookie(user.id);
  res.cookies.set(c.name, c.value, c.options);
  return res;
}
