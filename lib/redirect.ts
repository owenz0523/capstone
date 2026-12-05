import { NextResponse } from "next/server";

export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\u0000-\u001f\u007f]/.test(value)) return "/home";

  const url = new URL(value, "https://app.invalid");
  // Dot segments can normalize a local path into one beginning with "//".
  if (url.pathname.startsWith("//")) return "/home";
  return url.pathname + url.search + url.hash;
}

export function redirectAfterPost(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: safeNext(path) } });
}
