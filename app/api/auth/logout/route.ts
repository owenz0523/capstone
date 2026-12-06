import { redirectSignedOut } from "@/lib/session";

export async function POST() {
  return redirectSignedOut();
}
