"use client";
import { useState } from "react";

export default function CopyButton({ path, label = "Copy link", message }: { path: string; label?: string; message?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn"
      aria-label={done ? `${label} (copied)` : label}
      onBlur={() => setDone(false)}
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        const text = message ? `${message} ${url}` : url;
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
        } catch {
          window.prompt("Copy this text:", text);
        }
      }}
    >
      <span style={{ display: "inline-grid", placeItems: "center" }}>
        <span style={{ gridArea: "1 / 1", visibility: done ? "hidden" : "visible" }}>{label}</span>
        <span className="t-free" style={{ gridArea: "1 / 1", visibility: done ? "visible" : "hidden" }}>
          <span aria-hidden="true">✓ </span>Copied
        </span>
      </span>
    </button>
  );
}
