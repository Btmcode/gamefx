"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminVerifySeller() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/verify-seller", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) setErr(data?.error || "Doğrulama başarısız.");
      else {
        setMsg(`${email.trim()} doğrulandı olarak işaretlendi.`);
        setEmail("");
        router.refresh();
      }
    } catch {
      setErr("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Satıcı e-postası"
        className="input-gfx min-w-[220px] flex-1"
      />
      <button type="submit" disabled={busy} className="btn-gold">
        {busy ? "..." : "Doğrula"}
      </button>
      {msg && <p className="w-full text-sm text-up">{msg}</p>}
      {err && <p className="w-full text-sm text-down">{err}</p>}
    </form>
  );
}
