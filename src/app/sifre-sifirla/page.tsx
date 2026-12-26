"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Şifreler birbiriyle uyuşmuyor.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) setError(data?.error || "Şifre sıfırlanamadı.");
      else setDone(true);
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-lg border border-up/40 bg-up/10 px-3 py-3 text-sm text-up">
          Şifren başarıyla değiştirildi. Yeni şifrenle giriş yapabilirsin.
        </p>
        <Link href="/giris" className="btn-gold w-full">
          Giriş Yap
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-3 text-sm text-down">
          Sıfırlama bağlantısı eksik veya geçersiz.
        </p>
        <Link href="/sifre-unuttum" className="btn-ghost w-full">
          Yeni bağlantı iste
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label-gfx" htmlFor="password">Yeni şifre</label>
        <input
          id="password"
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="En az 6 karakter"
          className="input-gfx"
        />
      </div>
      <div>
        <label className="label-gfx" htmlFor="confirm">Yeni şifre (tekrar)</label>
        <input
          id="confirm"
          type="password"
          required
          minLength={6}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="••••••••"
          className="input-gfx"
        />
      </div>
      {error && (
        <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
      )}
      <button type="submit" disabled={busy} className="btn-gold w-full py-3">
        {busy ? "Kaydediliyor..." : "Şifreyi sıfırla"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="relative mx-auto max-w-md pt-12">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-96 -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />
      <h1 className="relative mb-2 text-center text-3xl font-black tracking-tight">Yeni şifre belirle</h1>
      <p className="relative mb-6 text-center text-sm text-muted">
        Hesabın için yeni bir şifre oluştur.
      </p>
      <div className="card-gfx relative p-6 sm:p-8">
        <Suspense fallback={<p className="text-center text-muted">Yükleniyor...</p>}>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}
