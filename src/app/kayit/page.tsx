"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kayıt başarısız.");
      } else {
        router.push("/portfoy");
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-edge bg-bg px-3 py-2.5 text-white placeholder:text-muted focus:border-brand focus:outline-none";

  return (
    <div className="mx-auto max-w-md pt-10">
      <h1 className="mb-2 text-center text-2xl font-black">Kayıt Ol</h1>
      <p className="mb-6 text-center text-sm text-muted">
        100.000 ₺ sanal bakiye ile borsaya başla.
      </p>
      <div className="rounded-2xl border border-edge bg-panel p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">Kullanıcı adı</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Oyuncu adı"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">E-posta</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@mail.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">Şifre</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className={inputCls}
            />
          </div>
          {error && (
            <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-brand py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Hesap oluşturuluyor..." : "Hesabı Oluştur"}
          </button>
          <p className="text-center text-sm text-muted">
            Zaten hesabınız var mı?{" "}
            <Link href="/giris" className="text-brand hover:underline">
              Giriş yap
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
