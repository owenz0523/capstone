import { redirectAfterPost } from "@/lib/redirect";

export async function POST() {
  const res = redirectAfterPost("/");
  res.cookies.delete("ketchup_session");
  return res;
}
