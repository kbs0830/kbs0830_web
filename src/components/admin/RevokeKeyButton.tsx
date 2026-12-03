"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// 後台撤銷一把雷達 API 金鑰（POST /api/admin/radar-keys {id}）
export default function RevokeKeyButton({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  async function revoke() {
    if (!confirm("撤銷這把金鑰？立刻失效。")) return;
    setBusy(true);
    setErr(false);
    try {
      const r = await fetch("/api/admin/radar-keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      if (!r.ok) throw new Error(String(r.status));
      router.refresh();
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" disabled={busy} onClick={() => void revoke()} className="inline-flex min-h-11 items-center px-2 text-xs text-(--warn) underline-offset-4 hover:underline disabled:opacity-50">
      {err ? "失敗，再按一次" : "撤銷"}
    </button>
  );
}
