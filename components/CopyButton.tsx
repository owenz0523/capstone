"use client";
import { useState } from "react";

/** Copies a link (made absolute) to the clipboard, optionally after a short message. */
export default function CopyButton({ path, label = "Copy link", message }: {
  path: string; label?: string; message?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        const text = message ? `${message} ${url}` : url;
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this text:", text);
        }
      }}
    >
      {copied ? <span className="free">✓ Copied</span> : label}
    </button>
  );
}
