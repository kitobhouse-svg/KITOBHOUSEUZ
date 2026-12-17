"use client";

import { useState } from "react";

/** Kodni ko'rsatadi va bir bosishda nusxalaydi. */
export default function CopyCode({ label, code }: { label: string; code: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const t = document.createElement("textarea");
      t.value = code;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <div className="card spread" style={{ alignItems: "center" }}>
      <div>
        <div className="small muted">{label}</div>
        <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 18, fontWeight: 700, letterSpacing: 0.5 }}>{code}</div>
      </div>
      <button type="button" onClick={copy}>{done ? "✓ Nusxalandi" : "📋 Nusxalash"}</button>
    </div>
  );
}
