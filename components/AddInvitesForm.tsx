"use client";

import { useActionState } from "react";
import { addInvitesAction } from "@/app/actions";

export default function AddInvitesForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(addInvitesAction, null);

  return (
    <form action={action} style={{ display: "grid", gap: 8 }}>
      <input type="hidden" name="code" value={code} />
      <div className="row" style={{ justifyContent: "flex-start", flexWrap: "wrap", alignItems: "flex-end" }}>
        <label className="field">
          Guest name (optional)
          <input className="input" name="guestName" maxLength={60} />
        </label>
        <label className="field">
          Phone number
          <input className="input" name="phones" type="tel" required />
        </label>
        <button className="btn" disabled={pending}>{pending ? "Adding…" : "Add invite"}</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>To add several phone numbers at once, separate them with commas and leave the name blank.</p>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
